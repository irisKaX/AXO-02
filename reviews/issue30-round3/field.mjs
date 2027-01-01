// Public, signed-out O2 only. No raw HTML, screenshots, page titles, storage or browser log text.
import { begin, board, until, save, sha, pause } from './chrome.mjs';
import assert from 'node:assert/strict';
import os from 'node:os';
const pages = [
  '/osobni/oneplay',
  '/osobni/oneplay/hbo-a-max',
  '/osobni/volani/mobilni-tarify',
  '/osobni/internet',
];
const report = {
  sha,
  platform: os.platform() + ' ' + os.release() + ' ' + os.arch(),
  node: process.version,
  run: process.env.GITHUB_RUN_ID ?? null,
  when: new Date().toISOString(),
  rows: [],
};
const narrow = process.argv[3] === 'narrow';
// Independent, DOM-only reference. Find the smallest rendered block with a complete monetary amount.
// Do not look at the analyzer, structured data or answer text. Count strikeouts separately.
function reference() {
  const norm = (x) => x.replace(/\s+/g, ' ').trim();
  const cash = /(?:^|[^\d])(\d{1,3}(?: \d{3})+|\d+)(?:[,.]00)?\s*Kč/gi;
  const amount = (x) => Array.from(norm(x).matchAll(cash), (m) => Number(m[1].replace(/\s/g, '')));
  const belongs = (e) =>
    !!e.closest(
      'header,footer,nav,dialog,script,style,noscript,template,form,[role=dialog],details:not([open]),[class*="faq" i],[id*="faq" i]',
    );
  const shown = (e) =>
    e.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true }) &&
    e.getClientRects().length > 0;
  const marks = (e) => {
    const style = getComputedStyle(e);
    return e.matches('del,s,strike') || style.textDecorationLine.includes('line-through');
  };
  const heads =
    /Komfort|Extra\s+Zábava|Extra\s+Sport|Maximum|Neomezeně\s+s\s+(?:MAX\s+5G|\d+\s*Mb\/s)|\d+\s*GB\s+dat|Rychlost až [\d ]+ Mb\/s/i;
  const seen = [],
    nodes = new Set();
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    if (!/Kč/i.test(walk.currentNode.nodeValue)) continue;
    let e = walk.currentNode.parentElement;
    if (!e || belongs(e) || !shown(e)) continue;
    let numbers = [];
    const range = document.createRange();
    range.selectNodeContents(walk.currentNode);
    if (![...range.getClientRects()].some((r) => r.width > 0 && r.height > 0)) continue;
    for (let i = 0; i < 5 && e && e !== document.body; i++, e = e.parentElement) {
      if (norm(e.innerText).length > 260) break;
      numbers = amount(e.innerText);
      if (numbers.length) break;
    }
    if (!numbers.length || nodes.has(e) || !shown(e)) continue;
    nodes.add(e);
    let name = null,
      near = [],
      spolu = false,
      strike = false,
      hbo = false,
      len = null;
    for (let f = e; f && f !== document.body; f = f.parentElement) {
      const t = norm(f.innerText);
      if (t.length > 1600) break;
      strike ||= marks(f);
      const label = t.match(heads)?.[0];
      if (label) {
        name = label;
        near = amount(t);
        spolu = /spolu/i.test(t);
        hbo = /HBO Max/i.test(t);
        len = t.length;
        break;
      }
    }
    const r = e.getBoundingClientRect();
    seen.push({
      numbers,
      name,
      near,
      spolu,
      hbo,
      strike,
      len,
      box: [r.x, r.y, r.width, r.height].map(Math.round),
      inWidth: r.right > 0 && r.left < innerWidth,
    });
  }
  return {
    seen: seen.slice(0, 100),
    cut: seen.length > 100,
    bodyMoney: amount(document.body.innerText).slice(0, 110),
  };
}
const text = async (p, q) => (await p.locator(q).innerText()).replace(/\s+/g, ' ').trim();
const verdicts = ['ready', 'old', 'unsure'];
const tag = narrow ? 'narrow' : 'field';
for (const path of pages.slice(0, narrow ? 2 : 4)) {
  const row = { path, stage: 'start' };
  report.rows.push(row);
  let env;
  try {
    env = await begin({ width: 1440, height: 900, headless: true });
    row.info = env.info;
    row.stage = 'load';
    const tab = await env.load(path);
    row.http = 200;
    if (narrow) await tab.setViewportSize({ width: 390, height: 844 });
    await pause(3300);
    assert(new URL(tab.url()).origin === 'https://www.o2.cz');
    row.samePath = new URL(tab.url()).pathname === path;
    row.viewport = await tab.evaluate(() => [innerWidth, innerHeight]);
    row.reference = await tab.evaluate(reference);
    row.stage = 'icon';
    const p = await env.icon(tab);
    row.idle = await board(p);
    assert(row.idle.phase === 'idle' && row.idle.request === 0);
    row.stage = 'scan';
    const start = Date.now();
    await p.click('#scan-action');
    await until(p, verdicts);
    row.scanMs = Date.now() - start;
    row.first = await board(p);
    if (row.first.phase === 'unsure') await pause(2800);
    row.stage = 'overview';
    if ((await board(p)).phase === 'ready') await p.locator('#scan-action').press('Enter');
    else await p.click('.nav-item[data-view-to=inspector]');
    await p.waitForSelector('#work:visible');
    await pause(700);
    if ((await board(p)).phase === 'old') {
      await p.click('[data-key=again]');
      await until(p, verdicts);
      await pause(750);
    }
    row.overview = await board(p);
    assert.equal(row.overview.phase, 'ready');
    row.prices = await text(p, '[data-card=prices]');
    row.stage = 'title';
    await p.click('[data-card=metadata]');
    row.titleMatches = (await p.locator('.fold.open .value').first().textContent()) === (await tab.title()).trim();
    await p.click('#detail-close');
    row.stage = 'detail';
    await p.click('[data-card=prices]');
    row.found = await p.evaluate(() =>
      Array.from(document.querySelectorAll('#detail .fold-head'), (b) => {
        const label = b.querySelector('b').innerText.replace(/\s+/g, ' ').trim(),
          desc = b.querySelector('small').innerText.replace(/\s+/g, ' ').trim();
        const amount = Number((desc.match(/^([\d ]+)\s*Kč/)?.[1] ?? '').replaceAll(' ', ''));
        if (!amount || !label || /[@?=:]|https|[0-9]{7}/i.test(label) || desc.length > 130 || label.length > 92)
          throw Error('guard');
        return { label, amount, desc };
      }),
    );
    row.after = await tab.evaluate(reference);
    for (const item of row.found) {
      const norm = (x) => x.toLowerCase().replace(/[\s+]+/g, '');
      const pool = row.after.seen;
      item.sameAmount = pool.filter((x) => x.numbers.includes(item.amount) && !x.strike).length;
      item.sameGroup = pool.filter(
        (x) => x.numbers.includes(item.amount) && x.name && norm(item.label).includes(norm(x.name)) && !x.strike,
      ).length;
    }
    row.stage = 'back';
    await p.click('#detail-close');
    await p.click('.nav-item[data-view-to=home]');
    await p.click('#scan-action');
    await p.waitForSelector('#work:visible');
    await pause(650);
    row.back = await board(p);
    row.stage = 'refresh';
    await p.click('#refresh');
    await p.waitForFunction(
      (old) => Number(document.querySelector('#board').dataset.request) > old,
      row.back.request,
    );
    await until(p, verdicts);
    row.again = await board(p);
    if (row.again.phase === 'ready') row.updatedPrices = await text(p, '[data-card=prices]');
    row.stage = 'done';
    row.passed =
      row.titleMatches &&
      row.back.request === row.overview.request &&
      row.again.request === row.back.request + 1 &&
      row.again.phase === 'ready' &&
      row.found.length > 0 &&
      row.found.every((x) => x.sameAmount > 0);
  } catch (e) {
    row.error = e.message.match(/net::ERR_[A-Z_]+|[Tt]imeout|guard/)?.[0] ?? e.name;
  } finally {
    await env?.close().catch(() => {});
  }
  const json = JSON.stringify(report);
  assert(!/authorization:|cookie:|bearer |<html|data:image|[?&][a-z]+=|https?:|@/i.test(json));
  save(tag, report);
  console.log(path, row.stage, row.found?.length, row.passed);
}
if (report.rows.some((r) => !r.passed)) process.exitCode = 1;
