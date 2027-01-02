// Separate the title, form, body, and query probes. Never serialize their values.
import { begin, board, until, save, pause } from './chrome.mjs';
import { randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';
const key = () => randomBytes(10).toString('hex');
const keys = { title: key(), body: key(), form: key(), query: key() };
const env = await begin({
  serve: ({ path }) => ({
    body:
      '<!doctype html><html lang="cs"><head><title>' +
      (path === '/osobni/vyber-a' ? 'Heslo je ' + keys.title : 'Veřejná nabídka') +
      '</title></head><body><h1>Test</h1><p>Heslo je ' +
      keys.body +
      '</p><input type="password" value="' +
      keys.form +
      '"><article><h2>Tarif</h2><strong>539 Kč / měsíc</strong></article></body></html>',
  }),
});
const { info, ctx, load, icon, server } = env;
const report = { info, rows: [], consoleHits: 0 };
ctx.on('console', (e) => {
  if (Object.values(keys).some((k) => e.text().includes(k))) report.consoleHits++;
});
try {
  const tab = await load('/osobni/vyber-a?token=' + keys.query);
  const p = await icon(tab);
  async function observe(step) {
    const found = await p.evaluate((keys) => {
      const scan = (s) => Object.keys(keys).filter((k) => s.includes(keys[k]));
      return Object.fromEntries(
        Object.entries({
          title: document.title,
          source: document.querySelector('#source').innerText,
          access: document.querySelector('#source').getAttribute('aria-label') || '',
          list: document.querySelector('#address-list').innerText,
          visible: document.body.innerText,
          html: document.documentElement.outerHTML,
          storage: JSON.stringify([localStorage, sessionStorage]),
        }).map(([k, s]) => [k, scan(s)]),
      );
    }, keys);
    report.rows.push({ step, ...(await board(p)), found });
    save('privacy30', report);
  }
  await observe('idle');
  await p.click('#scan-action');
  await until(p, ['ready']);
  await observe('scanned');
  await p.click('#source');
  await p.waitForSelector('#address-list [role=option]');
  await observe('choices');
  await p.keyboard.press('Escape');
  await p.click('#scan-action');
  await pause(320);
  await observe('overview');
  await p.click('#custom');
  await p.fill('#address-input', 'https://example.com/neco');
  assert(await p.isDisabled('#use'));
  await p.fill('#address-input', 'www.o2.cz/axo-ui/vyber-a');
  const pre = server.seen.length;
  const next = ctx.waitForEvent('page');
  await p.click('#use');
  const fresh = await next;
  await fresh.waitForLoadState();
  await pause(250);
  const url = 'https://www.o2.cz/axo-ui/vyber-a';
  report.manual = {
    rightPage: fresh.url() === url,
    request: await board(p),
    actual: server.seen
      .slice(pre)
      .filter((r) => r.path === '/axo-ui/vyber-a')
      .map((r) => [r.method, !!r.search]),
    notice: /ikonu AXO/.test(await p.innerText('#notice')),
  };
  await observe('manual');
  report.changed = await p.evaluate(() => document.querySelector('#board').dataset.request !== '1');
  await fresh.close();
  await tab.close();
  await until(p, ['blocked']);
  await observe('closed');
  save('privacy30', report);
  assert(report.manual.rightPage && report.manual.notice && !report.changed);
  if (report.consoleHits || report.rows.some((x) => Object.values(x.found).some((h) => h.length)))
    process.exitCode = 1;
} finally {
  await env.close();
}
