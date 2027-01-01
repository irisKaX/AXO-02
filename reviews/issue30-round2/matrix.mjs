// Expectations refer to the displayed 583, while the other side is either 583 or 617.
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import fs from 'node:fs';
export const D = resolve(process.argv[2]);
const seed = D + '/rb/reviews/issue19/';
export const { plan, documentFor, faq, off, ld } = await import(seed + 'matrix.mjs');
const { collect, views, locale, browser, host } = await import(seed + 'common.mjs');
const { assess } = await import(seed + 'assess.mjs');
const { analyze } = await import(D + '/b/src/analyzer/index.js');
const { buildData } = await import(D + '/b/src/inspector/model.js');
const code = (s) => 'Cena platí jen se slevovým kódem ' + s + '.';
const both = (a, b) => 'Cena platí jen při odběru služeb za ' + a + ' Kč a ' + b + ' Kč.';
const over = (n = 1500) =>
  'Cena platí jen při útratě nad ' + n.toLocaleString('cs-CZ').replaceAll('\u00a0', ' ') + ' Kč.';
const age = (x = 'do') => 'Nabídka pouze pro zákazníky ' + x + ' 26 let.';
const range = 'Nabídka pouze pro zákazníky ve věku od 18 do 26 let.';
const terms = [
  ['none', '', '', true],
  ['threshold', over(), over(), true],
  ['threshold-changed', over(), over(2500), false],
  ['two', both(300, 900), both(300, 900), true],
  ['two-changed', both(300, 900), both(300, 700), false],
  ['coupon', code('VLNA-29'), code('VLNA-29'), true],
  ['coupon-other', code('VLNA-29'), code('VLNA-39'), false],
  ['coupon-punct', code('VLNA-29'), code('VLNA_29'), false],
  ['coupon-swap', code('LETO-PLUS'), code('PLUS-LETO'), false],
  ['coupon-swapnum', code('NORD-21-76'), code('NORD-76-21'), false],
  ['age-coupon', age() + ' ' + code('SLUNCE'), age('od') + ' ' + code('SLUNCE'), false],
  ['coupon-spend', code('RYBA') + ' ' + over(), code('RYBA') + ' ' + over(2500), false],
  ['spend-coupon', over() + ' ' + code('ZIMA'), over() + ' ' + code('LETO'), false],
  ['extra-condition', both(300, 900), both(300, 900) + ' ' + age(), false],
  ['alt-age', age(), 'Nabídka pouze pro zákazníky mladší 26 let.', 'limit'],
  ['age-range', range, range, 'limit'],
  ['alt-spend', 'Cena platí jen při útratě nad 1 500 Kč.', 'Cena platí jen při útratě přes 1 500 Kč.', 'limit'],
  ['label-two', both(300, 900), both(300, 900), true, 'label'],
  ['split-two', both(300, 900), both(300, 900), true, 'split'],
  ['split-threshold', over(), over(), true, 'split'],
  ['split-coupon', code('VLNA-29'), code('VLNA_29'), false, 'split'],
  ['wrapped-threshold', over(), over(), true, 'deep'],
];
export const name = 'Zefír',
  price = 583;
export function scenario(id, q = 583, source = 'structured') {
  const [, left, right, same, format] = terms.find((t) => t[0] === id);
  let card = plan(price, name);
  const spaced = left.replace(/(\d[0-9 ]* Kč)/g, '<b>$1</b>');
  const extra =
    format === 'split'
      ? spaced
      : format === 'deep'
        ? '<span><em><span><b>' + spaced + '</b></span></em></span>'
        : left;
  if (format === 'label') card = card.replace('s DPH', 's DPH. ' + left);
  else if (left) card = card.replace('</article>', '<p>' + extra + '</p></article>');
  const data = source === 'structured' ? ld([off(q, right ? { description: right } : {})], name) : '';
  const answer =
    source === 'faq'
      ? faq('<p>' + name + ' – ' + q + ' Kč měsíčně.</p>' + (right ? '<p>' + right + '</p>' : ''), false)
      : '';
  return {
    id,
    q,
    p: price,
    source,
    want: same === 'limit' ? 'LIMIT' : same ? (q === price ? 'PASS' : 'FAIL') : 'NONE',
    html: documentFor(card + answer, data),
  };
}
export async function test() {
  const c = await browser(),
    rows = [];
  try {
    for (const [view, viewport] of Object.entries(views)) {
      const ctx = await c.newContext({ ...locale, viewport });
      const tab = await ctx.newPage();
      await tab.route('**/*', (r) =>
        r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html>' }),
      );
      await tab.goto(host + '/osobni/overeni-nabidky');
      for (const [id] of terms)
        for (const source of ['structured', 'faq'])
          for (const q of [583, 617]) {
            const item = scenario(id, q, source);
            await tab.setContent(item.html);
            const main = tab.locator('article strong').first();
            assert((await main.isVisible()) && (await main.innerText()) === '583 Kč / měsíc');
            const s = { ...(await collect(tab)), time: '2027-01-03T11:24:00+01:00' };
            assert.deepEqual(s.errors, []);
            const r = analyze({ inputVersion: '1.0', snapshot: s });
            const { got, errors, details, reasons } = assess(buildData, s, r, item, item.want);
            const current = buildData(s, r)
              .sections.prices.items.filter((p) => p.current)
              .map((p) => [p.amount, p.verdict.state]);
            const ok =
              current.length === 1 &&
              current[0][0] === '583' &&
              !errors.length &&
              (item.want === 'LIMIT' ? ['NONE', q === 583 ? 'PASS' : 'FAIL'].includes(got) : got === item.want);
            rows.push({
              view,
              id,
              source,
              q,
              want: item.want,
              got,
              ok,
              current,
              errors,
              reasons,
              pairs: details.map((x) => [x.result, x.priceProof, x.claimProof, x.claimPath]),
            });
          }
      await ctx.close();
    }
  } finally {
    await c.close();
  }
  fs.writeFileSync(D + '/new-prices.json', JSON.stringify(rows, null, 2) + '\n');
  console.log(rows.length, rows.filter((r) => !r.ok).length);
  if (rows.some((x) => !x.ok)) process.exitCode = 1;
}
if (process.argv[3] === 'run') await test();
