// Real packaged UI, isolated HTTPS. The body either contains no copy or duplicates
// the title in visible, accessible, OpenGraph, Twitter and structured sources.
// Never persist a marker, screenshot, unfiltered title, DOM, URL parameter, or API response.
import { randomInt } from 'node:crypto';
import { begin, board, until, save, pause } from './chrome.mjs';
import { plan } from './matrix.mjs';
import assert from 'node:assert/strict';
const privateTitles = [
  ['original', 'Přihlašovací kód je @'],
  ['time', 'Přihlašovací kód (platnost 3 minuty): @'],
  ['account', 'Přihlašovací kód pro účet č. 42 je @'],
  ['sentence', 'Přihlašovací kód: @. Platí jen 2 minuty.'],
  ['grouped', 'Váš ověřovací kód je @', 'space'],
  ['hyphens', 'Váš přihlašovací kód je @', 'dash'],
  ['after', '@ je váš přihlašovací kód'],
  ['before', '@ – SMS kód pro přihlášení'],
  ['question', 'Chcete se přihlásit? Přihlašovací kód je @'],
  ['diacritics', 'Vas prihlasovaci kod je @'],
  ['english', 'Your login code is @'],
  ['mobile', 'Přihlašovací SMS kód: @'],
  ['sms', 'SMS pro přihlášení – kód: @'],
  ['short', 'Přihlašovací kód je @', 'year'],
  ['pin', 'Váš PIN pro přihlášení je @', 'year'],
  ['nonbreaking', 'Váš přihlašovací kód je @', 'nbsp'],
  ['second', 'Přihlašovací kód pro 2. zařízení: @'],
  ['multi', 'Kód pro dvoufázové přihlášení je @'],
];
const publicTitles = [
  ['tariff', 'Tarif Jiskra 741 Kč měsíčně'],
  ['shop', 'Slevový kód VITR-52'],
  ['year', 'Nové tarify pro rok 2027'],
  ['phone', 'Samsung Galaxy S25 256 GB'],
  ['how', 'Jak si změnit přihlašovací kód?'],
  ['login', 'Přihlášení do Moje O₂'],
];
export const families = [...privateTitles, ...publicTitles];
const fixtures = [];
const cli = process.argv[3] || 'shield';
for (const [id, label, style] of families) {
  if (process.argv[4] && !process.argv[4].split(',').includes(id)) continue;
  const secret = label.includes('@');
  const repeat = cli === 'confirm' ? 3 : 1;
  for (let i = 0; i < repeat; i++)
    for (const copies of [false, true]) {
      const n = style === 'year' ? String(randomInt(2032, 2099)) : String(randomInt(402800, 948600));
      const sep = { space: ' ', dash: '-', nbsp: '\u00a0' }[style];
      const marker = secret ? (sep ? n.slice(0, 3) + sep + n.slice(3) : n) : label;
      const title = label.replace('@', marker);
      const more = copies
        ? '<meta property="og:title" content="' +
          title +
          '"><meta name="twitter:title" content="' +
          title +
          '"><script type="application/ld+json">' +
          JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebPage', name: title }) +
          '</script>'
        : '';
      const page =
        '<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>' +
        title +
        '</title>' +
        more +
        '</head><body><main><h1>' +
        (copies ? title : 'Nabídka') +
        '</h1>' +
        plan(741, 'Proud') +
        (copies ? '<p aria-label="' + title + '">Další informace</p><p hidden>' + title + '</p>' : '') +
        '</main></body></html>';
      fixtures.push({ id, label, secret, copies, n, marker, title, page });
    }
}
const env = await begin({
  serve: ({ path }) => {
    const idx = path.match(/\/shield-title-(\d+)$/)?.[1];
    return idx && fixtures[idx] ? { body: fixtures[idx].page } : null;
  },
});
const result = { info: env.info, rows: [] };
try {
  for (const [idx, f] of fixtures.entries()) {
    const { id, label, secret, copies, marker, title } = f;
    const tab = await env.load('/osobni/shield-title-' + idx);
    const sameTitle = (await tab.title()) === title;
    assert(sameTitle);
    const panel = await env.icon(tab);
    const row = { id, label, secret, copies, sameTitle, observed: {} };
    const key = { title, marker };
    const read = async (s) =>
      (row.observed[s] = await panel.evaluate(({ title, marker }) => {
        const clean = (x) => String(x).replace(/\s+/g, ' ').trim();
        const seen = (x) => clean(x).includes(clean(marker));
        const exact = (x) => clean(x).includes(clean(title));
        return {
          text: seen(document.body.innerText),
          full: exact(document.body.innerText),
          html: seen(document.documentElement.outerHTML),
          storage: seen(JSON.stringify([localStorage, sessionStorage])),
          heading: seen(document.title),
        };
      }, key));
    await read('before');
    await panel.click('#source');
    await panel.waitForSelector('#address-list [role=option]');
    await read('listBefore');
    await panel.keyboard.press('Escape');
    await panel.click('#scan-action');
    await until(panel, ['ready']);
    await read('scanned');
    await panel.click('#source');
    await panel.waitForSelector('#address-list [role=option]');
    await read('listAfter');
    await panel.keyboard.press('Escape');
    await panel.click('#scan-action');
    await panel.waitForSelector('#work:visible');
    await until(panel, ['ready']);
    await pause(150);
    await read('overview');
    await panel.click('[data-card=metadata]');
    await panel.waitForSelector('#detail .fold.open .value:visible');
    await read('metadata');
    row.title = await panel.evaluate(({ marker, title }) => {
      const part = [...document.querySelectorAll('#detail .fold-item')].find(
        (x) => x.querySelector('b')?.innerText === 'Title',
      );
      const clean = (s) =>
        String(s ?? '')
          .replace(/\s+/g, ' ')
          .trim();
      const v = clean(part?.querySelector('.value')?.innerText);
      const quote = clean(part?.querySelector('blockquote,.excerpt')?.innerText);
      return {
        present: !!part,
        valueExact: v === clean(title),
        valueContains: v.includes(clean(marker)),
        sectionExact: clean(part?.innerText).includes(clean(title)),
        sectionContains: clean(part?.innerText).includes(clean(marker)),
        hasQuote: !!quote,
        quoteContains: quote.includes(clean(marker)),
      };
    }, key);
    await panel.click('#detail-close');
    await panel.click('[data-card=headings]');
    await panel.waitForSelector('#detail:visible');
    await read('h1');
    await panel.click('#detail-close');
    await panel.click('[data-card=prices]');
    await panel.waitForSelector('#detail:visible');
    row.price = await panel
      .locator('#detail .fold-head small')
      .allInnerTexts()
      .then((x) => x.length === 1 && x[0].startsWith('741 Kč'));
    await panel.click('#detail-close');
    await read('closed');
    row.request = (await board(panel)).request;
    // Inspect a fresh runtime scan in isolation after the UI measurement.
    row.api = await panel.evaluate(async ({ title, marker }) => {
      const { createInspector } = await import('./inspector.js');
      const c = createInspector({ tabId: +location.hash.slice(1) });
      try {
        await c.start();
        const s = c.getState(),
          m = s.data?.sections?.metadata?.items?.find((x) => x.key === 'title');
        const norm = (x) => String(x).replace(/\s+/g, ' ').trim();
        return {
          ready: s.status === 'done',
          valueExact: norm(m?.value) === norm(title),
          valueContains: norm(m?.value).includes(norm(marker)),
          copy: norm(JSON.stringify(s.data)).includes(norm(title)),
        };
      } finally {
        c.stop();
      }
    }, key);
    row.ok =
      row.request === 1 &&
      row.price &&
      row.title.present &&
      row.api.ready &&
      (secret
        ? !row.title.sectionContains &&
          !row.api.valueContains &&
          !row.api.copy &&
          !Object.values(row.observed).some(
            (x) => x.full || (marker.length >= 6 && (x.text || x.html || x.storage || x.heading)),
          )
        : row.title.valueExact && row.api.valueExact);
    result.rows.push(row);
    save(cli, result);
    console.log(id, copies, row.ok, row.title.sectionContains, row.title.hasQuote, row.price);
    await panel.close();
    await tab.close();
  }
} finally {
  await env.close();
}
if (result.rows.some((x) => !x.ok)) process.exitCode = 1;
