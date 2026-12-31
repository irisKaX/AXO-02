import assert from 'node:assert/strict';
import { root, save } from './common.mjs';
import { original, verifyPackage, launch, delay } from './mv3.mjs';
import { pathFor, limitNetwork } from '../../tests/issue17/perf-pages.mjs';
const ms = (x) => Math.round(x * 10) / 10;
const stats = (rows) => {
  const sorted = rows.slice().sort((a, b) => a - b),
    n = sorted.length;
  const avg = sorted.reduce((s, x) => s + x, 0) / n;
  return {
    n,
    min: sorted[0],
    median: ms((sorted[(n - 1) >> 1] + sorted[n >> 1]) / 2),
    p95: sorted[Math.ceil(n * 0.95) - 1],
    max: sorted[n - 1],
    variance: ms(sorted.reduce((s, x) => s + (x - avg) ** 2, 0) / n),
  };
};
async function memory(context, page) {
  const c = await context.newCDPSession(page);
  for (let i = 0; i < 3; i++) await c.send('HeapProfiler.collectGarbage');
  const { usedSize } = await c.send('Runtime.getHeapUsage');
  const { nodes, documents, jsEventListeners } = await c.send('Memory.getDOMCounters');
  await c.detach();
  return { KiB: Math.round(usedSize / 1024), nodes, documents, jsEventListeners };
}
async function scan(panel, modern) {
  return panel.evaluate(
    (modern) =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(Error('refresh timeout')), 60000);
        let draw,
          loading = false;
        const observer = new MutationObserver(() => {
          const time = performance.now();
          if (modern) {
            const { status, display } = document.body.dataset;
            if (status === 'loading') loading = true;
            if (!loading || !['done', 'partial'].includes(status)) return;
            draw ??= time;
            if (display !== 'current') return;
          } else if (!/Hotovo|Částečně/.test(document.querySelector('#status').textContent)) return;
          clearTimeout(timer);
          observer.disconnect();
          resolve([draw ? draw - t : time - t, time - t]);
        });
        observer.observe(document.body, { attributes: true, childList: true, subtree: true, characterData: true });
        const t = performance.now();
        document.querySelector(modern ? '#refresh' : '#reload').click();
      }),
    modern,
  );
}
async function change(tab, panel, wait) {
  if (wait) await delay(wait);
  await panel.evaluate(() => {
    globalThis.measuring = [];
    const observer = new MutationObserver(() => {
      const d = document.body.dataset.display;
      if (globalThis.measuring.at(-1)?.[0] !== d)
        globalThis.measuring.push([d, performance.timeOrigin + performance.now()]);
      if (d === 'outdated') observer.disconnect();
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ['data-display'] });
  });
  const edit = await tab.evaluate(() => {
    const el = document.querySelector('article strong');
    const start = performance.timeOrigin + performance.now();
    el.textContent = el.textContent.replace(/\d+/, (x) => Number(x) + 1);
    return start;
  });
  const initial = await panel.evaluate(() => document.body.dataset.display);
  await panel.waitForFunction(() => globalThis.measuring.at(-1)?.[0] === 'outdated', null, {
    polling: 10,
    timeout: 6000,
  });
  const log = await panel.evaluate(() => globalThis.measuring);
  return { delay: wait, initial, log: log.map(([d, t]) => [d, ms(t - edit)]) };
}
verifyPackage();
const res = { utc: new Date().toISOString(), rows: {} };
for (const key of ['a', 'heavy']) {
  const pair = (res.rows[key] = {});
  for (let cold = 0; cold < 3; cold++)
    for (const modern of cold === 1 ? [true, false] : [false, true]) {
      const row = (pair[modern ? 'zip' : 'old'] ??= { cold: [], refresh: [], memory: {}, changes: [] });
      const app = await launch(modern ? original : root + '/extension');
      try {
        res.browser = app.version;
        assert(app.real);
        const { context, cdp, id } = app;
        await limitNetwork(context, false);
        const tab = await context.newPage();
        await tab.goto(pathFor(key));
        await tab.bringToFront();
        const targetId = (await cdp.send('Target.getTargets', { filter: [{ type: 'tab' }] })).targetInfos.find(
          (t) => t.url === tab.url(),
        ).targetId;
        const opened = context.waitForEvent('page');
        const start = performance.now();
        await cdp.send('Extensions.triggerAction', { id, targetId });
        const panel = await opened;
        await panel.waitForFunction(
          (modern) =>
            modern
              ? document.body?.dataset.display === 'current'
              : /Hotovo|Částečně/.test(document.querySelector('#status')?.textContent || ''),
          modern,
          { polling: 10, timeout: 60000 },
        );
        row.cold.push(ms(performance.now() - start));
        assert(panel.url().startsWith(app.origin));
        if (!cold) {
          for (let i = 0; i <= 20; i++) {
            if (i) row.refresh.push((await scan(panel, modern)).map(ms));
            if (i % 10 === 0)
              row.memory[i] = { panel: await memory(context, panel), tab: await memory(context, tab) };
          }
          if (modern)
            for (const wait of [0, 100, 450, 1250, 0]) {
              await scan(panel, modern);
              row.changes.push(await change(tab, panel, wait));
            }
        }
        row.stats = {
          cold: stats(row.cold),
          draw: stats(row.refresh.map((r) => r[0])),
          full: stats(row.refresh.map((r) => r[1])),
        };
        console.log(
          key,
          modern,
          cold,
          row.stats.full.median,
          row.changes.map((c) => c.log.at(-1)[1]),
        );
        save('perf.json', res);
      } finally {
        await app.context.close();
      }
    }
}
