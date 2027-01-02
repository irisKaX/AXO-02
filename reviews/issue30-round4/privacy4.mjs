// Real packaged UI, isolated HTTPS. The body either contains no copy or duplicates
// the title in visible, accessible, OpenGraph, Twitter and structured sources.
// Never persist a marker, screenshot, unfiltered title, DOM, URL parameter, or API response.
import { randomInt } from 'node:crypto';
import { begin, board, until, save, pause } from './chrome.mjs';
import { plan } from './matrix.mjs';
import assert from 'node:assert/strict';

// Independent probes of both the exposed accessibility tree and the actual X11 clipboard.
// Run only in a disposable Xvfb instance, never on a user's clipboard.
assert(process.env.DISPLAY && process.env.ISOLATED_DISPLAY === 'yes');
export const families = [
  ['account', 'Přihlašovací kód pro účet č. 42 je @'],
  ['second', 'Přihlašovací kód pro 2. zařízení: @'],
  ['alias', 'Přihlašovací kód pro 14. zařízení (úč. č. 7) je @'],
  ['before', '@ je váš přihlašovací kód pro účet č. 21'],
  ['q', 'Jak se přihlásit? Váš přihlašovací kód: @ | Moje O₂'],
  ['reply', 'Váš ověřovací kód? @ | SMS'],
  ['bar', 'Přihlašovací kód | @ | Platí pět minut'],
  ['en', 'Your one-time PIN is @'],
  ['en2', 'To sign in, enter @ from the text message'],
  ['sms', 'Pro přihlášení opište @ z SMS'],
  ['access', 'K přihlášení do Moje O₂ zadejte @'],
  ['forward', 'Zadejte @ jako přihlašovací kód'],
  ['split', 'Váš přihlašovací kód pro tel. č. 4 je @', 'nbsp'],
  ['pin', 'Váš ověřovací PIN k účtu č. 7: @', 'dash'],
  ['pair', 'Jednorázový kód pro účet č. 5 je @. Jak pokračovat?'],
  ['suffix', '@ – SMS kód k ověření účtu č. 12', 'space'],
  ['reverse', 'SMS pro přihlášení – použijte @'],
  ['ordinal', 'Pro ověření účtu č. 7 použijte @'],
  ['tariff', 'Tarif Severka 741 Kč měsíčně'],
  ['help', 'Kde najdu svůj přihlašovací kód?'],
  ['sale', 'Slevový kód LETO-57 | Nové tarify'],
  ['pn', 'Produktový kód 715881 | Modem'],
  ['model', 'Samsung Galaxy A56 128 GB'],
  ['promo', 'Akční kód LUNA-65 na internet'],
  ['public-year', 'Ceník pro rok 2027 | Moje O₂'],
  ['shopping', 'Kód produktu 74121 – Router'],
];
const fixtures = [];
const cli = process.argv[3] || 'shield';
for (const [id, label, style] of families) {
  if (process.argv[4] && !process.argv[4].split(',').includes(id)) continue;
  const secret = label.includes('@');
  const repeat = cli.startsWith('again') ? 3 : 1;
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
await env.ctx.grantPermissions(['clipboard-read'], { origin: 'https://www.o2.cz' });
let transport = false;
env.ctx.on('request', (req) => {
  if (/^https?:/.test(req.url())) {
    const data = JSON.stringify([req.url(), req.headers(), req.postData()]);
    if (fixtures.some((f) => f.secret && (data.includes(f.marker) || data.includes(encodeURIComponent(f.marker)))))
      transport = true;
  }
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
    const ax = await env.ctx.newCDPSession(panel);
    row.ax = {};
    const read = async (s) => {
      const { nodes } = await ax.send('Accessibility.getFullAXTree');
      const names = nodes.filter((n) => !n.ignored && n.name?.value).map((n) => n.name.value);
      assert(names.length);
      const has = (v) => String(v).replace(/\s+/g, ' ').includes(marker.replace(/\s+/g, ' '));
      row.ax[s] = {
        count: names.length,
        seen: names.some(has),
        label: has(await panel.locator('#source').getAttribute('aria-label')),
      };

      row.observed[s] = await panel.evaluate(({ title, marker }) => {
        const clean = (x) => String(x).replace(/\s+/g, ' ').trim();
        const seen = (x) => clean(x).includes(clean(marker));
        const exact = (x) => clean(x).includes(clean(title));
        return {
          text: seen(document.body.innerText),
          detailOnly: seen(document.querySelector('#detail')?.innerText ?? ''),
          sourceOnly: seen(document.querySelector('#source')?.innerText ?? ''),
          full: exact(document.body.innerText),
          html: seen(document.documentElement.outerHTML),
          storage: seen(JSON.stringify([localStorage, sessionStorage])),
          heading: seen(document.title),
        };
      }, key);
    };
    const copied = async (expected) => {
      await pause(180);
      await tab.bringToFront();
      await tab.waitForFunction(() => document.hasFocus());
      const summary = await tab.evaluate(
        async ({ expected, marker }) => {
          const actual = await navigator.clipboard.readText();
          const clean = (t) => t.replace(/\s+/g, ' ').trim();
          return {
            equal: clean(actual) === clean(expected),
            has: clean(actual).includes(clean(marker)),
            nonempty: !!actual,
          };
        },
        { expected, marker },
      );
      await panel.bringToFront();
      return summary;
    };
    await read('before');
    await panel.click('#copy');
    row.url = await copied(tab.url());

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
    const chosen = await panel.evaluate(() => {
      const el = Array.from(document.querySelectorAll('#detail .fold-item'))
        .find((x) => x.querySelector('b')?.innerText === 'Title')
        ?.querySelector('.value');
      const r = document.createRange();
      r.selectNodeContents(el);
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
      return sel.toString();
    });
    await panel.keyboard.press('Control+c');
    row.clip = await copied(chosen);
    row.clip.selected = !!chosen;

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
          model: norm(JSON.stringify(s.data)).includes(norm(marker)),
          copy: norm(JSON.stringify(s.data)).includes(norm(title)),
        };
      } finally {
        c.stop();
      }
    }, key);
    row.transport = transport;
    row.ok =
      row.url.equal &&
      !row.url.has &&
      row.clip.equal &&
      row.clip.selected &&
      (!secret ||
        (!row.transport &&
          !row.clip.has &&
          !row.api.model &&
          !Object.values(row.ax).some((x) => x.seen || x.label))) &&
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
