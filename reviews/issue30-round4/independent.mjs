// New inputs, not from either handoff. Explicit per-row oracle was committed before execution.
import { D, save, sum } from './chrome.mjs';
import { plan, documentFor, faq, off, ld } from './matrix.mjs';
import assert from 'node:assert/strict';
const { collect, views, locale, browser, host } = await import(D + '/rb/reviews/issue19/common.mjs');
const { assess } = await import(D + '/rb/reviews/issue19/assess.mjs');
const { analyze } = await import(D + '/b/src/analyzer/index.js');
const { buildData } = await import(D + '/b/src/inspector/model.js');
// Frozen before any third-round probes. Three presentations have a condition inside or
// outside the label. "pieces" contains actual intra-word and intra-number markup.
const name = 'Jiskra',
  p = 731;
const terms = [];
const aligned = (id, current) => terms.push([id, current, current, true]);
const changed = (id, current, other) => terms.push([id, current, other, false]);
const code = (v) => 'Cena platí jen se slevovým kódem ' + v + '.';
const both = (v, link = 'a') => 'Cena platí jen s kupóny ORBIT-51 ' + link + ' ' + v + '.';
const buy = (v, link = 'a') => 'Cena platí jen při odběru služeb za 385 Kč ' + link + ' ' + v + ' Kč.';
const range = (v) => 'Cena platí jen při měsíční útratě od 850 Kč do ' + v + ' Kč.';
const one = code('DELTA42'),
  two = both('NEON-85'),
  cost = buy('965');
aligned('pair', two);
changed('suffix', two, both('NEON-58'));
changed('operator', two, both('NEON-85', 'nebo'));
changed('prefix', two, two.replace('ORBIT-51', 'ORBIT_51'));
aligned('join-same', one + ' ' + cost);
changed('join-value', one + ' ' + cost, one + ' ' + buy('956'));
changed('join-code', one + ' ' + cost, code('DELTA24') + ' ' + cost);
aligned('join-reverse', cost + ' ' + one);
aligned('two-joined', two + ' ' + cost);
changed('two-joined-value', two + ' ' + cost, two + ' ' + buy('975'));
aligned('spend', range('2 100'));
changed('spend-value', range('2 100'), range('2 101'));
aligned('spend-code', one + ' ' + range('2 100'));
changed('spend-code-value', one + ' ' + range('2 100'), one + ' ' + range('2 150'));
aligned('alternatives', buy('965', 'nebo'));
changed('alternative-change', buy('965', 'nebo'), cost);
aligned('vat', one + ' Cena platí jen při odběru internetu za 385 Kč včetně DPH a televize za 965 Kč včetně DPH.');
aligned('three-services', one + ' Cena platí jen při odběru služeb za 385 Kč, 965 Kč a 1 270 Kč.');
aligned('parentheses', one + ' Cena platí jen při odběru dvou služeb (za 385 Kč a 965 Kč).');
aligned('colon', one + ' Cena platí jen při odběru služeb za tyto částky: 385 Kč a 965 Kč.');
aligned('respectively', one + ' Cena platí jen při odběru internetu a televize za 385 Kč a 965 Kč měsíčně.');
aligned('plus', one + ' Cena platí jen při odběru služeb za 385 Kč + 965 Kč.');
aligned('with-cent', one + ' Cena platí jen při odběru služeb za 385,50 Kč a 965,50 Kč.');
aligned('vat-excluded', one + ' Cena platí jen při měsíční útratě od 850 Kč bez DPH do 2 100 Kč bez DPH.');
aligned('plural-digits', 'Cena platí jen s kupóny 8172 a 9324.');
changed('digits-change', 'Cena platí jen s kupóny 8172 a 9324.', 'Cena platí jen s kupóny 8172 a 9325.');
aligned('slash', code('KR/58-A7') + ' ' + cost);
changed('slash-parts', code('KR/58-A7') + ' ' + cost, code('KR/85-A7') + ' ' + cost);
aligned('period-in-code', code('SADA.17.F7') + ' ' + cost);
changed('period-change', code('SADA.17.F7') + ' ' + cost, code('SADA.17.F9') + ' ' + cost);
aligned('budget', one + ' Cena platí jen při měsíční útratě nejméně 850 Kč a nejvýše 2 100 Kč.');
changed(
  'budget-change',
  one + ' Cena platí jen při měsíční útratě nejméně 850 Kč a nejvýše 2 100 Kč.',
  one + ' Cena platí jen při měsíční útratě nejméně 850 Kč a nejvýše 2 200 Kč.',
);
assert.equal(terms.length, 32);
export const items = [];
for (const [id, left, right, same] of terms) {
  for (const format of ['plain', 'pieces', 'label', 'first']) {
    const text =
      format === 'pieces'
        ? left.replace('platí', 'pla<em>tí</em>').replace(/(\d)(\d+)/g, '$1<span>$2</span>')
        : left;
    let card = plan(p, name);
    if (format === 'label') card = card.replace('s DPH', 's DPH. ' + left);
    else if (format === 'first') card = card.replace('samostatně s DPH', left + '</p><p>samostatně s DPH');
    else card = card.replace('</article>', '<p>' + text + '</p></article>');
    for (const source of ['structured', 'faq'])
      for (const q of [p, 769]) {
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
        const sourceRead=await tab.evaluate(({source,right,q})=>{
          if(source==='structured'){
            const data=Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map(s=>JSON.parse(s.textContent));
            return JSON.stringify(data).includes(right)&&JSON.stringify(data).includes(String(q));
          }
          return Array.from(document.querySelectorAll('[hidden]')).some(e=>e.textContent.includes(right)&&e.textContent.includes(String(q))&&e.getClientRects().length===0);
        },meta);
        assert(sourceRead,'counterpart not present: '+item.id+' '+item.source);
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
          explanation: buildData(s,r).sections.prices.items.filter(x=>x.current).map(x=>x.verdict.explanation),
          offerRead: r.entities.filter(x=>x.kind==='Offer').map(x=>[x.fields.price?.[0]?.value,x.fields.description?.[0]?.value]),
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
          save('independent', rows);
          console.log(rows.length, rows.filter((x) => !x.ok).length);
        }
      }
      await ctx.close();
    }
  } finally {
    await c.close();
  }
  assert.equal(rows.length, 1024);
  assert.equal(new Set(rows.map((r) => r.sha + r.view)).size, rows.length);
  save('independent', rows);
  if (rows.some((r) => !r.ok)) process.exitCode = 1;
}
if (process.argv[3] === 'independent') await run();
