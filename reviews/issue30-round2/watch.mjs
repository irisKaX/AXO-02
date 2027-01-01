// Compare the visible DOM and the actual rendered panel. All artificial contents.
import { begin, board, until, save, pause, D } from './chrome.mjs';
import { plan, documentFor, ld, off } from './matrix.mjs';
import assert from 'node:assert/strict';
const name = 'Řeka';
const doc = (count = 0) =>
  documentFor(
    '<section id="one">' +
      plan(537, name) +
      '</section><section id="two">' +
      plan(591, name) +
      '</section>' +
      '<div>' +
      Array.from({ length: count }, (_, i) => '<p>Výhoda číslo ' + i + ' pro naše zákazníky.</p>').join('') +
      '</div>',
    '<style>#two{opacity:0}</style><style id="rule"></style>' + ld([off(537)], name),
    'Voda',
  );
const env = await begin({
  serve: ({ path }) => (path.startsWith('/osobni/') ? { body: doc(path.endsWith('large') ? 550 : 0) } : null),
});
const { load, icon, ctx } = env;
const report = { info: env.info, rows: [] };
async function setSource(tab, pauseMs) {
  return tab.evaluate((pauseMs) => {
    const sheet = document.getElementById('rule').sheet;
    const before = document.documentElement.outerHTML;
    sheet.insertRule('#one{opacity:0}', 0);
    sheet.insertRule('#two{opacity:1}', 1);
    const same = before === document.documentElement.outerHTML;
    const visible = [...document.querySelectorAll('section')]
      .filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      .map((e) => e.querySelector('strong').innerText);
    const now = () => performance.timeOrigin + performance.now(),
      start = now();
    return new Promise((resolve) =>
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const rendered = now();
          if (pauseMs > 0)
            setTimeout(() => {
              const end = performance.now() + pauseMs;
              while (performance.now() < end) {}
            }, 0);
          resolve({ start, rendered, same, visible });
        }),
      ),
    );
  }, pauseMs);
}
async function track(p) {
  await p.evaluate(() => {
    window.timeline = [];
    window.measuring = true;
    const log = (type) => {
      const d = document.querySelector('#board').dataset;
      const visible = !document.querySelector('#work').hidden;
      const word = document.querySelector('[data-card=prices]')?.innerText ?? '';
      const current =
        visible &&
        /Stejnou částku|stejnou částku|stejná částka|stejná částka|stejnou|shod|také|stejné|jiném zdroji|další zdroj/i.test(
          word,
        );
      const signature = [
        d.request,
        d.phase,
        d.display,
        document.visibilityState,
        visible,
        current,
        visible ? word.replace(/\s+/g, ' ') : null,
      ];
      if (type === 'event' || JSON.stringify(signature) !== JSON.stringify(timeline.at(-1)?.slice(2)))
        timeline.push([performance.timeOrigin + performance.now(), type, ...signature]);
    };
    window.sampler = () => {
      if (measuring) {
        log('frame');
        requestAnimationFrame(sampler);
      }
    };
    document.addEventListener('visibilitychange', () => log('event'));
    document.getElementById('scan-action').addEventListener('click', () => log('show'));
    sampler();
  });
}
async function busy(tab) {
  const client = await ctx.newCDPSession(tab);
  await client.send('Performance.enable');
  const read = async () =>
    Object.fromEntries((await client.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
  const a = await read();
  await pause(10000);
  const b = await read();
  await client.detach();
  return {
    ms: Math.round((b.Timestamp - a.Timestamp) * 1000),
    taskMs: Math.round((b.TaskDuration - a.TaskDuration) * 1000),
    scriptMs: Math.round((b.ScriptDuration - a.ScriptDuration) * 1000),
    cpuPct: +((100 * (b.TaskDuration - a.TaskDuration)) / (b.Timestamp - a.Timestamp)).toFixed(2),
  };
}
try {
  for (const mode of process.argv[3] === 'quiet'
    ? ['poll', 'large', 'poll', 'large']
    : ['show', 'show2', 'background', 'silent', 'poll', 'large']) {
    const tab = await load('/osobni/' + mode);
    const p = await icon(tab);
    const row = { mode };
    report.rows.push(row);
    const measure = ['poll', 'large'].includes(mode);
    if (measure) row.before = await busy(tab);
    const start = Date.now();
    await p.click('#scan-action');
    await until(p, ['ready']);
    row.scanMs = Date.now() - start;
    if (measure) row.watched = await busy(tab);
    const show = () => p.evaluate(() => document.querySelector('#scan-action').click());
    const direct = mode.startsWith('show');
    if (!direct) {
      await show();
      await pause(350);
    }
    await track(p);
    if (mode === 'background') {
      await tab.bringToFront();
      await pause(3100);
    }
    let at;
    if (mode === 'silent') {
      at = await tab.evaluate(() => {
        const now = performance.timeOrigin + performance.now();
        setTimeout(() => {
          const end = performance.now() + 5300;
          while (performance.now() < end) {}
        }, 0);
        return now;
      });
      await pause(3700);
      row.duringSilence = await board(p);
      row.card = await p.innerText('[data-card=prices]');
      await pause(4200);
      row.recovered = await board(p);
    } else {
      const change = await setSource(tab, direct ? 1250 : mode === 'background' ? 950 : 0);
      assert.deepEqual(change.visible, ['591 Kč / měsíc']);
      at = change.start;
      row.sameHtml = change.same;
      row.visible = change.visible;
      row.afterTwoFrames = Math.round(change.rendered - at);
      if (direct) await show();
      if (mode === 'background') await p.bringToFront();
      await until(p, ['old']);
      await pause(160);
      row.old = await board(p);
    }
    const frames = await p.evaluate(() => {
      window.measuring = false;
      return timeline;
    });
    row.frames = frames.map(([t, ...rest]) => [Math.round(t - at), ...rest]);
    if (mode !== 'silent') {
      await p.locator('[data-key=again]').click();
      await until(p, ['ready']);
      await p.locator('[data-card=prices]').click();
      row.fresh = await p.locator('#detail .fold-head small').allInnerTexts();
    }
    save(process.argv[3] === 'quiet' ? 'quiet' : 'watch', report);
    console.log(
      mode,
      row.frames.map((a) => [a[0], a[3], a[5], a[6]]),
      row.fresh,
    );
    await p.close();
    await tab.close();
  }
} finally {
  save(process.argv[3] === 'quiet' ? 'quiet' : 'watch', report);
  await env.close();
}
