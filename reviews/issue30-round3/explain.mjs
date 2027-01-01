// Check whether the UI is justified in declaring the *absence* of a priced offer.
// Desktop only, all 192 structured inputs. Recheck the archived price states separately.
import { D, sum, save } from './chrome.mjs';
import { items } from './novel.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { collect, views, locale, browser, host } = await import(D + '/rb/reviews/issue19/common.mjs');
const { analyze } = await import(D + '/b/src/analyzer/index.js');
const { buildData } = await import(D + '/b/src/inspector/model.js');
const originals = JSON.parse(fs.readFileSync(D + '/novel.json')).filter((x) => x.view === 'desktop');
const rows = [],
  c = await browser();
try {
  const ctx = await c.newContext({ ...locale, viewport: views.desktop }),
    tab = await ctx.newPage();
  await tab.route('**/*', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html>' }));
  await tab.goto(host + '/osobni/overeni-nabidky');
  for (const { id, format, html, q, right } of items.filter((x) => x.source === 'structured')) {
    await tab.setContent(html);
    const sha = sum(html);
    const s = { ...(await collect(tab)), time: '2027-01-03T11:24:00+01:00' };
    assert.deepEqual(s.errors, []);
    const report = analyze({ inputVersion: '1.0', snapshot: s });
    const offers = report.entities
      .filter((x) => x.kind === 'Offer')
      .map((x) => [x.fields.price[0].value, x.fields.priceCurrency[0].value, x.fields.description[0].value]);
    assert.deepEqual(offers, [[String(q), 'CZK', right]]);
    const prices = buildData(s, report).sections.prices.items.filter((x) => x.current);
    assert.deepEqual(
      prices.map((x) => [x.amount, x.verdict.state]),
      originals.find((x) => x.sha === sha).current,
    );
    const reasons = prices.map((x) => [x.amount, x.verdict.state, x.verdict.reasonCode]);
    const comparison = report.visiblePrices.map((x) => [
      x.amount,
      x.comparisons.map((y) => [y.field, y.status, y.reasonCode]),
    ]);
    rows.push({
      id,
      format,
      q,
      sha,
      offers,
      reasons,
      comparison,
      incorrect: reasons.some((x) => x[2] === 'NO_DECLARED_OFFER'),
    });
  }
  assert.equal(rows.length, 192);
  save('explain', rows);
  console.log(rows.length, rows.filter((x) => x.incorrect).length);
  if (rows.some((x) => x.incorrect)) process.exitCode = 1;
} finally {
  await c.close();
}
