// Load only the original. The optional HTTPS fixture is isolated from the real website.
import { chromium } from 'playwright';
import fs from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
export const D = resolve(process.argv[2]);
export const sha = '58ed3484c10d306e0add9a33baffabc7bda888d4f0ac099987f206f16c36012a';
export const sum = (data) => createHash('sha256').update(data).digest('hex');
export const save = (tag, data) => fs.writeFileSync(D + '/' + tag + '.json', JSON.stringify(data, null, 2) + '\n');
export const pause = (ms) => new Promise((r) => setTimeout(r, ms));
export const board = (p) =>
  p.evaluate(() => {
    const { phase, status, display, request, view } = document.querySelector('#board').dataset;
    return { phase, status, display, request: +request, view };
  });
export const until = (p, states) =>
  p.waitForFunction((states) => states.includes(document.querySelector('#board')?.dataset.phase), states, {
    timeout: 35000,
  });
export async function begin({ serve, width = 1366, height = 768, headless = false } = {}) {
  const pkg = D + '/pkg/app';
  assert.equal(sum(fs.readFileSync(D + '/pkg/AXO-1.5.0-test.1.zip')), sha);
  const opts = {
    executablePath: process.env.AXO_CHROMIUM,
    headless,
    viewport: { width, height },
    locale: 'cs-CZ',
    timezoneId: 'Europe/Prague',
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--enable-unsafe-extension-debugging'],
  };
  let server;
  if (serve) {
    const helper = await import(D + '/b/tests/issue20/server.mjs');
    server = await helper.serve(serve);
    opts.args.push(...helper.lead(server.port));
  }
  const ctx = await chromium.launchPersistentContext('', opts);
  ctx.setDefaultTimeout(18000);
  const cdp = await ctx.browser().newBrowserCDPSession();
  const { id } = await cdp.send('Extensions.loadUnpacked', { path: pkg });
  const origin = 'chrome-extension://' + id + '/';
  const worker =
    ctx.serviceWorkers().find((x) => x.url().startsWith(origin)) ?? (await ctx.waitForEvent('serviceworker'));
  const perm = await worker.evaluate(async () => ({
    manifest: chrome.runtime.getManifest().version_name,
    granted: await chrome.permissions.getAll(),
  }));
  assert.deepEqual(perm.granted.permissions.sort(), ['activeTab', 'scripting']);
  assert.equal(perm.granted.origins.length, 0);
  assert.equal(perm.manifest, '1.5.0-test.1');
  const info = {
    sha,
    chrome: ctx.browser().version(),
    width,
    height,
    headless,
    fixture: !!server,
    ...perm,
    clicks: [],
    requestsFromPanel: 0,
    errors: 0,
  };
  ctx.on('request', (req) => {
    if (!/^https?:/.test(req.url())) return;
    try {
      if (req.frame().url().startsWith(origin)) info.requestsFromPanel++;
    } catch {}
  });
  async function load(path) {
    const tab = await ctx.newPage();
    const response = await tab.goto('https://www.o2.cz' + path, { timeout: 60000, waitUntil: 'domcontentloaded' });
    assert.equal(response.status(), 200);
    await tab.waitForLoadState('load');
    await pause(450);
    return tab;
  }
  async function icon(tab) {
    await tab.bringToFront();
    const list = (await cdp.send('Target.getTargets', { filter: [{ type: 'tab' }] })).targetInfos.filter(
      (t) => t.url === tab.url(),
    );
    assert.equal(list.length, 1, 'Trigger on a unique address first, then navigate to a shared address.');
    const press = () => cdp.send('Extensions.triggerAction', { id, targetId: list[0].targetId });
    const t = Date.now();
    const panelReady = ctx.waitForEvent('page', { timeout: 15000 });
    await press();
    let n = 1;
    if (!(await Promise.race([panelReady, pause(6000)]))) {
      await press();
      n++;
    }
    const p = await panelReady;
    p.on('pageerror', () => {
      info.errors++;
    });
    await p.waitForURL(origin + 'index.html*');
    await until(p, ['idle', 'blocked']);
    info.clicks.push([n, Date.now() - t]);
    const source = await p.evaluate(async () => {
      const t = await chrome.tabs.get(Number(location.hash.slice(1)));
      return t.url;
    });
    if (source !== tab.url())
      console.log(
        'source not matching',
        !!source,
        await board(p),
        await p.evaluate(() => document.querySelector('#scan-action').dataset.action),
      );
    assert(source === tab.url());
    return p;
  }
  return {
    ctx,
    server,
    cdp,
    worker,
    info,
    load,
    icon,
    close: async () => {
      await ctx.close();
      await server?.close();
    },
  };
}
