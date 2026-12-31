import fs from 'node:fs';
import { chromium } from 'playwright';
import path from 'node:path';
import assert from 'node:assert/strict';
export const D = path.resolve(process.argv[2]),
  k = process.argv[3],
  source = process.argv[4] === 'source',
  seed = D + '/r' + k + '/reviews/issue19/';
export const { lead, serve, image } = await import(D + '/b/tests/issue20/server.mjs');
const { trigger, verifyPackage } = await import(seed + 'mv3.mjs');
const { validate } = await import(seed + 'common.mjs');
export const save = (tag, row) =>
  fs.writeFileSync(
    D + '/' + tag + '-' + k + (source ? '-source' : '-zip') + '.json',
    JSON.stringify(row, null, 2) + '\n',
  );
export async function setup(answer) {
  const hashes = verifyPackage();
  const server = await serve(answer);
  let ctx;
  try {
    const ext = source
      ? D + '/' + (k === 'a' ? 'a' : 'b') + '/' + (k === 'c' ? 'extension-previews' : 'extension-core')
      : D + '/pkg/' + k;
    ctx = await chromium.launchPersistentContext('', {
      executablePath: process.env.AXO_CHROMIUM,
      headless: false,
      locale: 'cs-CZ',
      timezoneId: 'Europe/Prague',
      viewport: null,
      args: ['--enable-unsafe-extension-debugging', '--window-size=1280,920', ...lead(server.port)],
      ignoreDefaultArgs: ['--disable-extensions'],
    });
    const cdp = await ctx.browser().newBrowserCDPSession();
    const { id } = await cdp.send('Extensions.loadUnpacked', { path: ext });
    const origin = 'chrome-extension://' + id + '/';
    const worker = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent('serviceworker'));
    const perm = await worker.evaluate(async () => ({
      perms: await chrome.permissions.getAll(),
      manifest: chrome.runtime.getManifest().version_name,
    }));
    assert.deepEqual(
      perm.perms.permissions.sort(),
      k === 'c' ? ['activeTab', 'debugger', 'scripting'] : ['activeTab', 'scripting'],
    );
    assert(!perm.perms.origins?.length);
    const app = { context: ctx, id, origin, cdp };
    async function open(pathname) {
      const tab = await ctx.newPage();
      await tab.goto('https://www.o2.cz/osobni/' + pathname);
      await tab.waitForTimeout(300);
      const t = await trigger(app, tab),
        p = t.panel;
      assert.equal(t.state.display, 'current');
      await p.evaluate(async () => {
        const { createInspector } = await import('./inspector.js');
        window.rows = [];
        window.api = createInspector();
        api.subscribe((s) => rows.push(s));
        await api.start();
      });
      const ready = async () =>
        await p.waitForFunction(
          () =>
            api.getState().display === 'current' &&
            api.getState().data.sections.images.fileSummary?.state !== 'pending',
          null,
          { timeout: 45000 },
        );
      await ready();
      const state = () => p.evaluate(() => api.getState());
      const check = async () => {
        const events = await p.evaluate(() => rows);
        let r = -1,
          seq = -1;
        for (const s of events) {
          assert(validate(s), JSON.stringify(validate.errors?.slice(0, 1)));
          assert(s.sequence > seq && s.requestId >= r);
          seq = s.sequence;
          r = s.requestId;
          if (s.data) assert.equal(s.source.tabId, t.tabId);
        }
        const last = events.at(-1);
        return {
          n: events.length,
          versions: last.versions,
          iface: last.interfaceVersion,
          flow: events.map((x) => [x.requestId, x.status, x.display, x.freshness.reason, x.previews?.state]),
        };
      };
      return {
        tab,
        p,
        check,
        ready,
        state,
        id: t.tabId,
        ms: Math.round(t.full),
        close: async () => {
          await p.close();
          await tab.close();
        },
      };
    }
    return {
      ctx,
      server,
      open,
      origin,
      worker,
      app,
      info: { ...perm, version: ctx.browser().version(), files: Object.keys(hashes) },
      close: async () => {
        await ctx.close();
        await server.close();
      },
    };
  } catch (e) {
    await ctx?.close();
    await server.close();
    throw e;
  }
}
