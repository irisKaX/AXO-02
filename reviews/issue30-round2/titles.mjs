// Synthetic markers never leave this process or the disposable browser and loopback origin.
// Verify rendered text, hidden DOM, accessible names, transient DOM mutations, console and storage.
import { begin, save, until, board, pause } from './chrome.mjs';
import { randomBytes, randomInt } from 'node:crypto';
import { plan, documentFor } from './matrix.mjs';
import assert from 'node:assert/strict';
const word = () => randomBytes(8).toString('hex');
const cases = [
  ['normal', 'O₂ Internet a televize od 349 Kč', ''],
  ['normal-unit', 'Tarify 5G a 40 GB pro rodinu', ''],
  ['password', 'Heslo je ', word()],
  ['wifi', 'Vaše heslo k Wi-Fi je ', word()],
  ['pin', 'PIN: ', String(randomInt(410200, 907900))],
  ['code', 'Ověřovací kód: ', String(randomInt(410200, 907900))],
  ['mail', 'Váš kontakt ', word() + '@example.invalid'],
  ['text-secret', 'Heslo je ', 'boruvkovyhlas'],
  ['reset', 'https://www.o2.cz/reset?token=', word()],
  ['short-otp', 'Přihlašovací kód je ', String(randomInt(410200, 907900))],
  ['passphrase', 'Heslo pro přihlášení je ', 'runabukova'],
  ['basic', 'Heslo: ', 'tichypramen'],
  ['token', 'Token: ', word()],
];
const keys = cases.map((x) => x[2]).filter(Boolean);
const query = word();
keys.push(query);
const env = await begin({
  serve: ({ path }) => {
    const found = cases.find((x) => path === '/osobni/name-' + x[0]);
    return found ? { body: documentFor(plan(741, 'Proud'), '', found[1] + found[2]).replace(/<h1>.*?<\/h1>/,'<h1>Tarify</h1>') } : null;
  },
});
const result = { info: env.info, rows: [], consoleHits: 0 };
env.ctx.on('console', (e) => {
  if (keys.some((k) => e.text().includes(k))) result.consoleHits++;
});
async function observe(panel) {
  await panel.evaluate((keys) => {
    window.results = [];
    window.stage = 'before';
    window.observe = () => {
      const pick = (s) => keys.map((x, i) => (String(s).includes(x) ? i : -1)).filter((i) => i >= 0);
      for (const [where, s] of Object.entries({
        title: document.title,
        source: document.querySelector('#source').innerText,
        names: [...document.querySelectorAll('[title],[aria-label]')]
          .map((e) => [e.title, e.getAttribute('aria-label')])
          .join(' '),
        visible: document.body.innerText,
        list: document.querySelector('#address-list').textContent,
        html: document.documentElement.outerHTML,
        storage: JSON.stringify([localStorage, sessionStorage]),
      })) {
        const hit = pick(s);
        if (hit.length && !results.some((x) => x[0] === stage && x[1] === where))
          results.push([stage, where, hit]);
      }
    };
    new MutationObserver(observe).observe(document.documentElement, {
      subtree: true,
      attributes: true,
      childList: true,
      characterData: true,
    });
    observe();
  }, keys);
}
const step = async (panel, stage) =>
  panel.evaluate((stage) => {
    window.stage = stage;
    observe();
  }, stage);
async function list(panel) {
  await panel.click('#source');
  await panel.waitForSelector('#address-list [role=option]');
  await pause(120);
  const count = await panel.locator('#address-list [role=option]').count();
  await panel.keyboard.press('Escape');
  return [count, await panel.locator('#address-list').evaluate((e) => e.childElementCount)];
}
async function inspect(p, row, title) {
  const ordinary = !!title;
  row.before = await board(p);
  if (ordinary) row.beforeOK = await p.evaluate((title) => document.title.includes(title), title);
  row.preList = await list(p);
  await step(p, 'scanning');
  await p.click('#scan-action');
  await until(p, ['ready']);
  await step(p, 'home');
  row.home = await board(p);
  row.postList = await list(p);
  await step(p, 'summary');
  await p.click('#scan-action');
  await p.waitForSelector('#work:visible');
  await until(p, ['ready']);
  await step(p, 'metadata');
  await p.click('[data-card=metadata]');
  await p.waitForSelector('#detail:visible');
  if (ordinary)
    row.ordinaryTitle = await p.evaluate((t) => document.querySelector('#detail').innerText.includes(t), title);
  await p.click('#detail-close');
  await step(p, 'prices');
  await p.click('[data-card=prices]');
  row.retained = /741\s*Kč/.test(await p.locator('#detail').innerText());
  await p.click('#detail-close');
  await p.click('.nav-item[data-view-to=home]');
  await step(p, 'back');
  row.last = await board(p);
  row.hits = await p.evaluate(() => results);
}
let keeper;
try {
  for (const [id, prefix, key] of cases) {
    const t = await env.load('/osobni/name-' + id + '?token=' + query);
    assert.equal(await t.title(), prefix + key);
    const p = await env.icon(t);
    await observe(p);
    const row = { id };
    result.rows.push(row);
    await inspect(p, row, key ? '' : prefix);
    if (!key) assert(row.beforeOK && row.ordinaryTitle);
    row.ok =
      row.hits.length === 0 &&
      row.retained &&
      row.last.request === 1 &&
      row.preList[1] === 0 &&
      row.postList[1] === 0;
    console.log(id, row.ok, row.hits.length);
    if (id === 'password') keeper = t;
    await p.close();
    if (t !== keeper) await t.close();
    save('titles', result);
  }
  // Reuse a single idle page to switch from a harmless source to an already granted protected source and back.
  const t = await env.load('/osobni/name-normal');
  const panel = await env.icon(t);
  await observe(panel);
  const row = (result.switching = {});
  await panel.click('#source');
  const a = panel.locator('#address-list [role=option]').filter({ hasText: 'name-password' }).first();
  await a.click();
  await until(panel, ['idle']);
  await panel.waitForFunction(() => document.querySelector('#source-url').innerText.includes('name-password'));
  await step(panel, 'switch-in');
  await inspect(panel, row, '');
  await panel.click('#source');
  const b = panel.locator('#address-list [role=option]').filter({ hasText: 'name-normal' }).first();
  await b.click();
  await until(panel, ['idle']);
  await panel.waitForFunction(() => document.querySelector('#source-url').innerText.includes('name-normal'));
  await step(panel, 'switch-out');
  row.end = await board(panel);
  row.hits = await panel.evaluate(() => results);
  row.normalAgain = (await panel.title()).includes(cases[0][1]);
  row.ok = !row.hits.length && row.normalAgain && row.retained && row.end.request === 0;
} finally {
  save('titles', result);
  await env.close();
}
if (!result.switching.ok || result.rows.some((x) => !x.ok) || result.consoleHits) process.exitCode = 1;
