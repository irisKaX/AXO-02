// The unmodified UI is the only observer. Use keyboard navigation, time, counts, DOM and browser focus.
import { begin, board, until, save, pause } from './chrome.mjs';
import { scenario, plan, documentFor } from './matrix.mjs';
import assert from 'node:assert/strict';
const seven = () =>
  documentFor(
    Array.from({ length: 7 }, (_, i) => plan(533 + i * 11, 'Sada ' + 'MNPQRST'[i])).join(''),
    '',
    'Sedm nabídek',
  );
const tests = [
  ['seven'],
  ['coupon-swapnum', 583, 'structured'],
  ['coupon-swapnum', 617, 'faq'],
  ['coupon-punct', 583, 'faq'],
  ['coupon-punct', 617, 'structured'],
  ['label-two', 583, 'faq'],
  ['label-two', 617, 'structured'],
  ['two', 583, 'faq'],
  ['two', 617, 'structured'],
  ['threshold', 583, 'structured'],
];
let body = seven();
const env = await begin({
  serve: ({ path }) => (path.startsWith('/osobni/') ? { body, headers: { 'cache-control': 'no-store' } } : null),
});
const out = { ...env.info, trials: [], sizes: [] };
async function viaTab(p, sel) {
  for (let i = 0; i < 80; i++) {
    if (await p.evaluate((sel) => document.activeElement?.matches(sel), sel)) {
      await p.keyboard.press('Enter');
      return i;
    }
    await p.keyboard.press('Tab');
  }
  throw Error('Not reachable ' + sel);
}
async function size(p) {
  return p.evaluate(() => {
    const metric = (sel) => {
      const e = document.querySelector(sel);
      if (!e) return null;
      const r = e.getBoundingClientRect();
      return [
        Math.round(r.x),
        Math.round(r.y),
        Math.round(r.width),
        Math.round(r.height),
        e.scrollWidth - e.clientWidth,
        getComputedStyle(e).fontSize,
      ];
    };
    return {
      width: innerWidth,
      height: innerHeight,
      overflow: document.documentElement.scrollWidth - innerWidth,
      cols: [
        '#source',
        '#scan-action',
        '#overview',
        '.content',
        '#detail',
        '#detail-close',
        '#detail .fold-head',
        '#detail .fold-head small',
        '#refresh',
      ].map(metric),
    };
  });
}
try {
  for (const [id, q, source] of tests) {
    body = id === 'seven' ? seven() : scenario(id, q, source).html;
    const tab = await env.load('/osobni/zefir');
    const p = await env.icon(tab);
    const item = {
      id,
      q,
      source,
      first: await board(p),
      article: await tab.locator('article').first().innerText(),
    };
    out.trials.push(item);
    assert.equal(item.first.phase, 'idle');
    const keys = id === 'seven';
    const nav = async (sel) => (keys ? viaTab(p, sel) : p.click(sel));
    const t = Date.now();
    item.tabToScan = await nav('#scan-action');
    await until(p, ['ready']);
    item.scanMs = Date.now() - t;
    item.home = await board(p);
    item.tabToShow = await nav('#scan-action');
    await p.waitForSelector('#work:visible');
    await pause(380);
    item.card = (await p.innerText('[data-card="prices"]')).replace(/\s+/g, ' ');
    item.caption = (await p.innerText('.content-head')).replace(/\s+/g, ' ');
    item.time = await p.locator('.taken time').getAttribute('datetime');
    item.tabToDetail = await nav('[data-card="prices"]');
    await p.waitForSelector('#detail:visible');
    await pause(250);
    item.detail = (await p.innerText('#detail')).replace(/\s+/g, ' ');
    item.folds = await p.locator('#detail .fold-head small').allInnerTexts();
    item.focal = await p.evaluate(() => document.activeElement?.id);
    save('editor', out);
    if (keys) {
      item.tabToFold = await nav('#detail .fold-head');
      for (const [width, height] of [
        [1366, 768],
        [1280, 720],
        [1440, 900],
      ]) {
        await p.setViewportSize({ width, height });
        await pause(350);
        out.sizes.push(await size(p));
        if (width === 1280) await p.screenshot({ path: process.argv[2] + '/readability.png' });
      }
      await p.keyboard.press('Escape');
      item.returnFocus = await p.evaluate(() => document.activeElement?.dataset.key);
      item.tabToHome = await nav('.nav-item[data-view-to=home]');
      await p.waitForSelector('#home:visible');
      item.homeAgain = await board(p);
      item.tabToReturn = await nav('#scan-action');
      await p.waitForSelector('#work:visible');
      item.sameTime = (await p.locator('.taken time').getAttribute('datetime')) === item.time;
      item.returned = await board(p);
      await tab
        .locator('article strong')
        .first()
        .evaluate((e) => (e.textContent = '689 Kč / měsíc'));
      await until(p, ['old']);
      item.stale = await board(p);
      item.tabToRefresh = await nav('[data-key=again]');
      await until(p, ['ready']);
      item.fresh = await board(p);
      item.newTime = (await p.locator('.taken time').getAttribute('datetime')) !== item.time;
      await nav('[data-card="prices"]');
      item.after = await p.locator('#detail .fold-head small').allInnerTexts();
      await p.setViewportSize({ width: 1366, height: 768 });
    } else await p.click('#detail-close');
    item.final = await board(p);
    console.log(
      id,
      q,
      source,
      item.folds.map((s) => s.slice(0, 55)),
    );
    save('editor', out);
    await p.close();
    await tab.close();
  }
} finally {
  out.observed = env.info;
  save('editor', out);
  await env.close();
}
