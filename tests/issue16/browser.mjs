import fs from 'node:fs';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { args, sha, fileHash, number } from './lib.mjs';
import { limitNetwork } from './fixtures.mjs';

export const wait = (panel) =>
  panel.waitForFunction(
    () => /Hotovo|Částečně|selhala/.test(document.querySelector('#status')?.innerText ?? ''),
    null,
    { timeout: 45000, polling: 10 },
  );
export const ok = async (panel, url) => {
  const status = await panel.locator('#status').innerText();
  assert(status.includes('Hotovo') || status.includes('Částečně'));
  assert((await panel.locator('#status h2').innerText()).replace(/\/$/, '') === url.replace(/\/$/, ''));
  return status.includes('Hotovo') ? 'complete' : 'partial';
};

export async function start(ext, online = false) {
  const begin = performance.now();
  const context = await chromium.launchPersistentContext('', {
    executablePath: args.browser,
    headless: true,
    locale: 'cs-CZ',
    timezoneId: 'Europe/Prague',
    viewport: { width: 1048, height: 900 },
    args: ['--enable-unsafe-extension-debugging'],
    ignoreDefaultArgs: ['--disable-extensions'],
    ...(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {}),
  });
  context.setDefaultTimeout(15000);
  try {
    await limitNetwork(context, online);
    const cdp = await context.browser().newBrowserCDPSession();
    const { id } = await cdp.send('Extensions.loadUnpacked', { path: ext });
    const base = 'chrome-extension://' + id + '/';
    const worker =
      context.serviceWorkers().find((w) => w.url() === base + 'worker.js') ??
      (await context.waitForEvent('serviceworker', (w) => w.url() === base + 'worker.js'));
    const grants = async () => {
      const p = await worker.evaluate(() => chrome.permissions.getAll());
      assert.deepEqual(p.permissions.sort(), ['activeTab', 'scripting']);
      assert(!p.origins?.length);
      return p;
    };
    const permissions = await grants();
    const launchMs = number(performance.now() - begin);
    const open = async (tab) => {
      await tab.bringToFront();
      const targets = (await cdp.send('Target.getTargets', { filter: [{ type: 'tab' }] })).targetInfos.filter(
        (t) => t.url === tab.url(),
      );
      assert.equal(targets.length, 1);
      const created = context.waitForEvent('page');
      created.catch(() => {});
      const t = performance.now();
      await cdp.send('Extensions.triggerAction', { id, targetId: targets[0].targetId });
      const panel = await created;
      const opened = performance.now();
      await wait(panel);
      const ready = performance.now();
      const u = new URL(panel.url());
      assert.equal(u.href.split('#')[0], base + 'index.html');
      const tabId = Number(u.hash.slice(1));
      assert(Number.isInteger(tabId) && tabId > 0);
      assert(
        await worker.evaluate(async ({ tabId, url }) => (await chrome.tabs.get(tabId)).url === url, {
          tabId,
          url: tab.url(),
        }),
      );
      const state = await ok(panel, tab.url());
      const nav = await panel.evaluate(() => ({
        origin: performance.timeOrigin,
        load: performance.getEntriesByType('navigation')[0].loadEventEnd,
      }));
      return {
        tabId,
        panel,
        state,
        times: {
          launchMs,
          actionToPage: number(opened - t),
          actionToStatus: number(ready - t),
          navigationLoad: number(nav.load),
        },
      };
    };
    return { base, context, open, permissions, grants, ext, close: () => context.close() };
  } catch (e) {
    await context.close();
    throw e;
  }
}

export function line(file, needle, after = 0) {
  const index = fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .findIndex((s, i) => i >= after && s.includes(needle));
  assert(index >= 0, 'Unknown script layout at ' + needle);
  return index;
}

// Observe the argument before restoreDefaults mutates it. No API interception or patched extension.
export async function capture(app, opened, twice = false) {
  const { panel, tabId } = opened,
    debug = await app.context.newCDPSession(panel);
  const scripts = new Map();
  debug.on('Debugger.scriptParsed', (s) => scripts.set(s.scriptId, s.url));
  let timer;
  try {
    await debug.send('Debugger.enable');
    const hashes = {};
    for (const [scriptId, url] of scripts)
      if (url.startsWith(app.base) && url.endsWith('.js')) {
        const file = url.slice(app.base.length);
        const source = (await debug.send('Debugger.getScriptSource', { scriptId })).scriptSource;
        hashes[file] = sha(source);
        assert.equal(hashes[file], fileHash(app.ext + '/' + file));
      }
    assert.deepEqual(Object.keys(hashes).sort(), ['analyze.js', 'http.js', 'ui.js']);
    const lineNumber = line(app.ext + '/analyze.js', 'restoreDefaults(data);');
    const bp = await debug.send('Debugger.setBreakpointByUrl', { url: app.base + 'analyze.js', lineNumber });
    assert.equal(bp.locations.length, 1);
    const resultLine = line(app.ext + '/ui.js', 'status.replaceChildren()');
    const shape = await debug.send('Debugger.setBreakpointByUrl', {
      url: app.base + 'ui.js',
      lineNumber: resultLine,
      condition:
        "(performance.mark('axo16-shape',{detail:{keys:Object.keys(d).sort(),id:d.snapshot?.id??d.snapshotId}}),false)",
    });
    assert.equal(shape.locations.length, 1);
    const check = 'axo-received';
    if (twice) {
      const start = line(app.ext + '/ui.js', 'const [frame]');
      const after = line(app.ext + '/ui.js', 'if (current !== session)', start);
      const mark = await debug.send('Debugger.setBreakpointByUrl', {
        url: app.base + 'ui.js',
        lineNumber: after,
        condition: "(performance.mark('axo-received'),false)",
      });
      assert.equal(mark.locations.length, 1);
    }
    let calls = 0;
    const captured = new Promise((resolve, reject) => {
      debug.on('Debugger.paused', async (e) => {
        try {
          calls++;
          const read = async (frame, expression) =>
            (
              await debug.send('Debugger.evaluateOnCallFrame', {
                callFrameId: frame.callFrameId,
                expression,
                returnByValue: true,
              })
            ).result.value;
          const stack = e.callFrames
            .slice(0, 2)
            .map((f) => [
              f.functionName,
              scripts.get(f.location.scriptId)?.slice(app.base.length),
              f.location.lineNumber + 1,
            ]);
          const snapshot = await read(e.callFrames[0], 'data');
          const transport = await read(
            e.callFrames[1],
            '({tabId,frameId:frame.frameId,nativeDocument:frame.documentId,identical:frame.result.snapshot.id})',
          );
          resolve({ snapshot, trace: { hashes, stack, transport } });
        } catch (e) {
          reject(e);
        } finally {
          await debug.send('Debugger.resume').catch(() => {});
        }
      });
    });
    const deadline = new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error('No legacy call')), 40000);
    });
    await panel.bringToFront();
    const cleared = await panel.evaluate((twice) => {
      const load = () => document.querySelector('#reload').click();
      load();
      if (twice) load();
      return (
        document.querySelectorAll('nav button,section article').length === 0 &&
        document.querySelector('#status').innerText.includes('Probíhá')
      );
    }, twice);
    assert(cleared);
    const { snapshot, trace } = await Promise.race([captured, deadline]);
    await wait(panel);
    assert.equal(snapshot.version, '1.1.7');
    assert.equal(trace.transport.tabId, tabId);
    assert.equal(trace.transport.frameId, 0);
    assert(trace.transport.nativeDocument);
    assert.equal(trace.transport.identical, snapshot.snapshot.id);
    assert.deepEqual(
      trace.stack.map((x) => x[0]),
      ['analyze', 'scan'],
    );
    if (twice) {
      await panel.waitForFunction((k) => performance.getEntriesByName(k).length === 2, check);
      trace.received = 2;
    }
    trace.returnValue = await panel.evaluate(() => {
      const entries = performance.getEntriesByName('axo16-shape');
      performance.clearMarks('axo16-shape');
      return entries.length === 1 ? entries[0].detail : null;
    });
    assert.equal(trace.returnValue.id, snapshot.snapshot.id);
    assert.equal(calls, 1);
    return { snapshot, trace: { ...trace, cleared, calls } };
  } finally {
    clearTimeout(timer);
    await debug.detach();
  }
}
