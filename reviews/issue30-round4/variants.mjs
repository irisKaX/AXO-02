// New inputs, not from either handoff. Explicit per-row oracle was committed before execution.
import { D, save, sum } from './chrome.mjs';
import { plan, documentFor, faq, off, ld } from './matrix.mjs';
import assert from 'node:assert/strict';
const { collect, views, locale, browser, host } = await import(D + '/rb/reviews/issue19/common.mjs');
const { assess } = await import(D + '/rb/reviews/issue19/assess.mjs');
const { analyze } = await import(D + '/b/src/analyzer/index.js');
const { buildData } = await import(D + '/b/src/inspector/model.js');

// Independent fourth-round oracle. Each pair changes one fact on the counterparty.
const name = 'Severka',
  p = 753;
const terms = [];
function pair(id, term, from, to) {
  const left = 'Cena platí jen ' + term + '.';
  const right = left.replace(from, to);
  assert.notEqual(left, right);
  terms.push([id + '-equal', left, left, true], [id + '-change', left, right, false]);
}
pair('currency', 'při odběru služeb za 364 Kč a 982 Kč', '982 Kč', '982 EUR');
pair('tax', 'při odběru internetu za 364 Kč s DPH a televize za 982 Kč s DPH', '982 Kč s', '982 Kč bez');
pair('bracket', 'při odběru dvou služeb (za 364 Kč a 982 Kč)', '982', '928');
pair('alternative', 'při odběru služeb za 364 Kč nebo 982 Kč', 'nebo', 'a');
pair('cents', 'při odběru služeb za 364,20 Kč a 982,30 Kč', '982,30', '982,03');
pair(
  'cross',
  'při odběru internetu za 364 Kč a televize za 982 Kč',
  'internetu za 364 Kč a televize za 982',
  'internetu za 982 Kč a televize za 364',
);
pair('min', 'při měsíční útratě nejméně 364 Kč a nejvýše 982 Kč', '364', '365');
pair('interval', 'při měsíční útratě od 364 Kč bez DPH do 982 Kč bez DPH', '982 Kč bez', '982 Kč s');
pair('edge', 'při měsíční útratě vyšší než 364 Kč', 'vyšší než', 'nejméně');
pair('slash', 'se slevovým kódem NOC/42-ALFA', '42-', '42_');
pair('coupons', 's kupóny PAPRSEK-117 a LED-220', ' a ', ' nebo ');
pair('lower', 'se slevovým kódem Noc-48', 'Noc', 'NOC');
assert.equal(terms.length, 24);
export const items = [];
for (const [id, left, right, same] of terms) {
  for (const format of ['plain', 'pieces']) {
    const text =
      format === 'pieces'
        ? left.replace('platí', 'pla<em>tí</em>').replace(/(\d)(\d+)/g, '$1<span>$2</span>')
        : left;
    let card = plan(p, name);
    card = card.replace('</article>', '<p>' + text + '</p></article>');
    for (const source of ['structured', 'faq'])
      for (const q of [p, 791]) {
        const html = documentFor(
          card +
            (source === 'faq'
              ? faq('<p>' + name + ' – ' + q + ' Kč měsíčně.</p><p>' + right + '</p>', false)
              : ''),
          source === 'structured' ? ld([off(q, { description: right })], name) : '',
        );
        items.push({
          id,
          format,
          source,
          p,
          q,
          left,
          right,
          want: !same ? 'NONE' : q === p ? 'PASS' : 'FAIL',
          html,
        });
      }
  }
}
async function run() {
  const c = await browser(),
    rows = [];
  try {
    for (const [view, viewport] of Object.entries(views)) {
      const ctx = await c.newContext({ ...locale, viewport }),
        tab = await ctx.newPage();
      await tab.route('**/*', (r) =>
        r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html>' }),
      );
      await tab.goto(host + '/osobni/overeni-nabidky');
      for (const item of items) {
        const { html, ...meta } = item;
        await tab.setContent(html);
        const sourceRead = await tab.evaluate(({ source, right, q }) => {
          if (source === 'structured') {
            const data = Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((s) =>
              JSON.parse(s.textContent),
            );
            return JSON.stringify(data).includes(right) && JSON.stringify(data).includes(String(q));
          }
          return Array.from(document.querySelectorAll('[hidden]')).some(
            (e) =>
              e.textContent.includes(right) &&
              e.textContent.includes(String(q)) &&
              e.getClientRects().length === 0,
          );
        }, meta);
        assert(sourceRead, 'counterpart not present: ' + item.id + ' ' + item.source);
        const main = tab.locator('article strong');
        assert((await main.isVisible()) && (await main.innerText()) === p + ' Kč / měsíc');
        const article = await tab.locator('article').innerText();
        assert(article.includes(item.left));
        if (item.format === 'pieces') assert((await tab.locator('article em').count()) > 0);
        const s = { ...(await collect(tab)), time: '2027-01-03T11:24:00+01:00' };
        assert.deepEqual(s.errors, []);
        const r = analyze({ inputVersion: '1.0', snapshot: s });
        const { got, errors, reasons, details } = assess(buildData, s, r, item, item.want);
        const current = buildData(s, r)
          .sections.prices.items.filter((x) => x.current)
          .map((x) => [x.amount, x.verdict.state]);
        const roles = buildData(s, r).sections.prices.items.map((x) => [
          x.amount,
          x.current,
          x.role,
          x.verdict.state,
          x.verdict.reasonCode,
        ]);
        const ok =
          roles.filter((x) => x[1]).every((x) => x[2] === 'current') &&
          current.length === 1 &&
          current[0][0] === String(p) &&
          got === item.want &&
          !errors.length;
        rows.push({
          ...meta,
          sourceRead,
          explanation: buildData(s, r)
            .sections.prices.items.filter((x) => x.current)
            .map((x) => x.verdict.explanation),
          offerRead: r.entities
            .filter((x) => x.kind === 'Offer')
            .map((x) => [x.fields.price?.[0]?.value, x.fields.description?.[0]?.value]),
          view,
          sha: sum(html),
          visible: sum(article),
          got,
          errors,
          reasons,
          current,
          roles,
          ok,
          pairs: details.map((x) => [x.result, x.priceProof, x.claimProof, x.claimPath]),
        });
        if (rows.length % 64 === 0) {
          save('variants', rows);
          console.log(rows.length, rows.filter((x) => !x.ok).length);
        }
      }
      await ctx.close();
    }
  } finally {
    await c.close();
  }
  assert.equal(rows.length, 384);
  assert.equal(new Set(rows.map((r) => r.sha + r.view)).size, rows.length);
  save('variants', rows);
  if (rows.some((r) => !r.ok)) process.exitCode = 1;
}
if (process.argv[3] === 'variants') await run();
