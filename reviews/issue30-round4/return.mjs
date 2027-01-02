// Distinguish the current DOM at click from actual animation frames. No patch to application scripts.
import { begin, until, board, save, pause } from './chrome.mjs';
import { plan, documentFor, ld, off } from './matrix.mjs';
import assert from 'node:assert/strict';
const name = 'Řeka';
const doc = documentFor(
  '<section id="one">' + plan(537, name) + '</section><section id="two">' + plan(591, name) + '</section>',
  '<style>#two{opacity:0}</style><style id="rule"></style>' + ld([off(537)], name),
  'Voda',
);
const env = await begin({ serve: () => ({ body: doc }) });
const { load, icon, ctx } = env;
const report = { info: env.info, rows: [] };
async function naturalFocus(p) {
  const c = await ctx.newCDPSession(p);
  await c.send('Emulation.setFocusEmulationEnabled', { enabled: false });
  return c;
}
try {
  for (const mode of ['click', 'click-repeat', 'return', 'return-same', 'timeout']) {
    const tab = await load('/osobni/' + mode);
    const p = await icon(tab);
    const row = { mode };
    report.rows.push(row);
    await p.click('#scan-action');
    await until(p, ['ready']);
    const back = mode.startsWith('return');
    const same = mode === 'return-same';
    const client = await naturalFocus(p);
    if (back) {
      await p.click('#scan-action');
      await p.waitForSelector('#work:visible');
      await p.click('[data-card=prices]');
      await pause(450);
    }
    await p.evaluate(() => {
      window.readings = [];
      window.doneFrames = false;
      const take = (type) => {
        const d = document.querySelector('#board').dataset;
        const shown = !document.querySelector('#work').hidden;
        const text = shown ? document.querySelector('[data-card=prices]')?.innerText : '';
        const detail =
          shown && !document.querySelector('#detail').hidden ? document.querySelector('#detail').innerText : '';
        const current = /Stejná částka i v jiném zdroji:\s*1/i.test(text);
        const old = /537 Kč.*Stejná částka/i.test(detail.replace(/\s+/g, ' '));
        readings.push([
          Math.round(performance.timeOrigin + performance.now()),
          type,
          document.visibilityState,
          d.phase,
          d.display,
          shown,
          current,
          old,
          document.querySelector('[data-card=prices]')?.checkVisibility({ opacityProperty: true }) ?? false,
        ]);
      };
      document.addEventListener('visibilitychange', () => take('visibility'));
      document.querySelector('#scan-action').addEventListener('click', () => take('open'));
      const record = () => {
        if (!doneFrames) {
          take('frame');
          requestAnimationFrame(record);
        }
      };
      record();
    });
    if (back) {
      await tab.bringToFront();
      await pause(3600);
      row.hidden = await p.evaluate(() => document.visibilityState);
    }
    const action = await tab.evaluate(
      ({ same, ms }) => {
        if (!same) {
          const sh = document.getElementById('rule').sheet;
          sh.insertRule('#one{opacity:0}', 0);
          sh.insertRule('#two{opacity:1}', 1);
        }
        const now = () => Math.round(performance.timeOrigin + performance.now());
        const visible = [...document.querySelectorAll('section')]
          .filter((e) => e.checkVisibility({ opacityProperty: true }))
          .map((e) => e.querySelector('strong').innerText);
        const start = now();
        setTimeout(() => {
          window.busyAt = now();
          while (now() < busyAt + ms) {}
          window.freeAt = now();
        }, 0);
        return { start, visible };
      },
      { same, ms: mode === 'timeout' ? 3600 : 1250 },
    );
    await pause(40);
    if (back) await p.bringToFront();
    else await p.locator('#scan-action').press('Enter');
    await p.waitForSelector('#work:visible');
    await pause(mode === 'timeout' ? 5900 : 2600);
    row.visible = action.visible;
    row.sourceBusy = await tab.evaluate((t) => [busyAt - t, freeAt - t], action.start);
    row.after = await board(p);
    const seq = await p.evaluate(() => {
      window.doneFrames = true;
      return readings;
    });
    row.frames = seq
      .filter((a) => a[0] >= action.start - 160 || a[1] === 'visibility')
      .map(([t, ...r]) => [t - action.start, ...r]);
    row.paintedOld = row.frames
      .filter(
        (a) =>
          a[1] === 'frame' &&
          a[2] === 'visible' &&
          a[5] &&
          (a[6] || a[7]) &&
          a[8] &&
          a[0] >= 0 &&
          a[0] < row.sourceBusy[1],
      )
      .map((a) => a[0]);
    console.log(mode, row.hidden, row.sourceBusy, row.paintedOld, row.after.phase);
    save(process.argv[3] === 'quiet' ? 'return-quiet' : 'return', report);
    await client.detach();
    await p.close();
    await tab.close();
  }
} finally {
  save(process.argv[3] === 'quiet' ? 'return-quiet' : 'return', report);
  await env.close();
}
if (report.rows.some((x) => x.paintedOld.length && x.mode !== 'return-same')) process.exitCode = 1;
