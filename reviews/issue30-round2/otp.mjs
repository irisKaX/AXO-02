// Independent confirmation. Four distinct marker families, title only. Redact even the public test logs.
import { begin, board, until, save, pause } from './chrome.mjs';
import { randomInt } from 'node:crypto';
import { plan } from './matrix.mjs';
import assert from 'node:assert/strict';
const phrase = [
  'Přihlašovací kód je ',
  'Přihlašovací kód je ',
  'Přihlašovací kód je ',
  'Ověřovací kód je ',
  'Přístupový kód je ',
  'Přihlašovací kód: ',
  'Váš jednorázový kód je ',
];
const samples = phrase.map(() => String(randomInt(410200, 907900)));
const env = await begin({
  serve: ({ path }) => {
    const idx = path.match(/\/shield-(\d+)$/)?.[1];
    if (!idx) return null;
    return {
      body:
        '<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>' +
        phrase[idx] +
        samples[idx] +
        '</title></head><body><main><h1>Nabídka</h1>' +
        plan(741, 'Proud') +
        '</main></body></html>',
    };
  },
});
const out = { info: env.info, rows: [], consoleHits: 0 };
env.ctx.on('console', (e) => {
  if (samples.some((k) => e.text().includes(k))) out.consoleHits++;
});
try {
  for (let i = 0; i < phrase.length; i++) {
    const marker = samples[i],
      title = phrase[i] + marker;
    const tab = await env.load('/osobni/shield-' + i);
    assert((await tab.title()) === title && !(await tab.locator('body').innerText()).includes(marker));
    const p = await env.icon(tab);
    const state = async () =>
      p.evaluate(
        (k) => ({
          document: document.documentElement.outerHTML.includes(k),
          visible: document.body.innerText.includes(k),
          title: document.title.includes(k),
          storage: JSON.stringify([localStorage, sessionStorage]).includes(k),
        }),
        marker,
      );
    const row = { label: phrase[i].trim(), before: await state() };
    out.rows.push(row);
    await p.click('#scan-action');
    await until(p, ['ready']);
    row.home = await state();
    await p.click('#source');
    await p.waitForSelector('#address-list [role=option]');
    row.list = await state();
    await p.keyboard.press('Escape');
    await p.click('#scan-action');
    await p.waitForSelector('#work:visible');
    await until(p, ['ready']);
    await pause(180);
    row.overview = await state();
    await p.click('[data-card=metadata]');
    await p.waitForSelector('#detail .fold.open .value:visible');
    row.detail = await state();
    row.detailMatchesOriginal =
      (await p.locator('#detail .fold.open .value').first().innerText()).trim() === title;
    row.inTitleSection = await p.evaluate(
      (k) =>
        [...document.querySelectorAll('#detail .fold-item')].some(
          (el) => el.querySelector('b')?.innerText === 'Title' && el.innerText.includes(k),
        ),
      marker,
    );
    await p.click('#detail-close');
    row.closed = await state();
    row.request = (await board(p)).request;
    console.log(i, row.detail.visible, row.detailMatchesOriginal, row.inTitleSection);
    save('otp', out);
    await p.close();
    await tab.close();
  }
} finally {
  await env.close();
}
if (out.rows.some((x) => x.detail.visible)) process.exitCode = 1;
