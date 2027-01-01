// Characterise an intermittent activeTab grant in automation at the end of navigation.
import { begin, pause, board, save } from './chrome.mjs';
const env = await begin({ serve: () => ({ body: '<!doctype html><title>Nabití</title><h1>Test</h1>' }) });
const { ctx, cdp, worker } = env,
  id = new URL(worker.url()).hostname;
const report = { info: env.info, rows: [] };
try {
  for (let i = 0; i < 12; i++) {
    const t = await ctx.newPage(),
      path = '/osobni/early-' + i;
    const delay = [0, 50, 450][i % 3];
    const row = { delay };
    report.rows.push(row);
    await t.goto('https://www.o2.cz' + path, { waitUntil: 'domcontentloaded' });
    const start = Date.now();
    if (delay) await pause(delay);
    await t.bringToFront();
    const target = (await cdp.send('Target.getTargets', { filter: [{ type: 'tab' }] })).targetInfos.find(
      (x) => x.url === t.url(),
    );
    if (!target) {
      row.result = 'target unavailable';
      await t.close();
      continue;
    }
    const ready = ctx.waitForEvent('page', { timeout: 14000 });
    row.at = Date.now() - start;
    const press = () => cdp.send('Extensions.triggerAction', { id, targetId: target.targetId });
    await press();
    if (!(await Promise.race([ready, pause(6000)]))) {
      row.repeated = true;
      await press();
    }
    const p = await ready;
    await p.waitForURL('chrome-extension://' + id + '/index.html*');
    await p.waitForFunction(() => ['idle', 'blocked'].includes(document.querySelector('#board')?.dataset.phase));
    const read = async () => [
      (await board(p)).phase,
      await p.evaluate(async (url) => (await chrome.tabs.get(+location.hash.slice(1))).url === url, t.url()),
    ];
    row.initial = await read();
    await pause(650);
    row.stable = await read();
    if (!row.stable[1]) {
      await t.bringToFront();
      await press();
      await pause(950);
      row.retry = await read();
    }
    console.log(i, row.at, row.initial, row.stable, row.retry);
    save('early', report);
    await p.close();
    await t.close();
  }
} finally {
  await env.close();
}
