// New inputs, not from either handoff. Explicit per-row oracle was committed before execution.
import { D, save, sum } from './chrome.mjs';
import { plan, documentFor, faq, off, ld } from './matrix.mjs';
import assert from 'node:assert/strict';
const { collect, views, locale, browser, host } = await import(D + '/rb/reviews/issue19/common.mjs');
const { assess } = await import(D + '/rb/reviews/issue19/assess.mjs');
const { analyze } = await import(D + '/b/src/analyzer/index.js');
const { buildData } = await import(D + '/b/src/inspector/model.js');
const code = (x) => 'Cena platí jen se slevovým kódem ' + x + '.';
const group = (x, y) => 'Cena platí jen při odběru služeb za ' + x + ' Kč a ' + y + ' Kč.';
const coupon = (x, y, op = 'a') => 'Cena platí jen s kupóny ' + x + ' ' + op + ' ' + y + '.';
const name = 'Vánek';
const p = 647;
const choices = [
  ['equal', code('VLNA-74-M'), code('VLNA-74-M'), true],
  ['reverse', code('VLNA-74-M'), code('M-74-VLNA'), false],
  ['dash', code('SNEH-75-BR'), code('SNEH_75-BR'), false],
  ['case', code('NERO-44'), code('nero-44'), false],
  ['amount-code', code('BALIK-647'), code('BALIK-712'), false],
  ['compact', code('777888'), code('888777'), false],
  ['slashes', code('SR/19-36'), code('SR/36-19'), false],
  ['plus', code('T+31+B'), code('T+31+B'), true],
  ['pair', coupon('VELA-44', 'RAK-23'), coupon('VELA-44', 'RAK-23'), true],
  ['pair-other', coupon('VELA-44', 'RAK-23'), coupon('VELA-44', 'RAK-32'), false],
  ['pair-or', coupon('VELA-44', 'RAK-23'), coupon('VELA-44', 'RAK-23', 'nebo'), false],
  ['joined', code('ALBA8') + ' ' + group(460, 945), code('ALBA8') + ' ' + group(460, 972), false],
  ['prices', group(460, 945), group(460, 945), true],
  ['prices-back', group(945, 460), group(945, 460), true],
  ['change', group(460, 945), group(460, 946), false],
  ['overlap', group(460, 647), group(460, 647), true],
  ['thousands', group('1 240', '2 810'), group('1 240', '2 810'), true],
  ['three', 'Cena platí jen při odběru služeb za 450 Kč, 750 Kč a 950 Kč.', null, true],
  ['two-services', 'Cena platí jen při odběru služeb za 460 Kč a za 945 Kč.', null, true],
  ['range', 'Cena platí jen při měsíční útratě od 800 Kč do 1 800 Kč.', null, true],
  ['two-clauses', 'Cena platí jen při odběru internetu za 460 Kč a televize za 945 Kč.', null, true],
  ['separate', 'Cena platí jen při odběru služeb za 460 Kč a při útratě nad 945 Kč.', null, true],
  ['comment', 'Tato cena platí při nákupu vybavení za 460 Kč a 945 Kč.', null, true],
  ['remote', 'Tato cena platí při útratě nad 960 Kč.', null, true],
];
export const items = [];
for (const [id, left, other, same] of choices) {
  const right = other ?? left;
  for (const format of ['plain', 'inline', 'label', 'first']) {
    const text = format === 'inline' ? left.replace(/(\d+)/g, '<em>$1</em>') : left;
    let card = plan(p, name);
    if (format === 'label') card = card.replace('s DPH', 's DPH. ' + text);
    else if (format === 'first') card = card.replace('samostatně s DPH', text + '</p><p>samostatně s DPH');
    else card = card.replace('</article>', '<p>' + text + '</p></article>');
    for (const source of ['structured', 'faq'])
      for (const q of [p, 713]) {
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
        if (item.format === 'inline') assert((await tab.locator('article em').count()) > 0);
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
          save('novel', rows);
          console.log(rows.length, rows.filter((x) => !x.ok).length);
        }
      }
      await ctx.close();
    }
  } finally {
    await c.close();
  }
  assert.equal(rows.length, 768);
  assert.equal(new Set(rows.map((r) => r.sha + r.view)).size, rows.length);
  save('novel', rows);
  if (rows.some((r) => !r.ok)) process.exitCode = 1;
}
if (process.argv[3] === 'novel') await run();
