// Distinguish the second actual tariff or payment from the numeric terms of the first tariff.
import { D, sum, save } from './chrome.mjs';
import { plan, documentFor, faq, off, ld } from './matrix.mjs';
import assert from 'node:assert/strict';
const { collect, views, locale, browser, host } = await import(D + '/rb/reviews/issue19/common.mjs');
const { analyze } = await import(D + '/b/src/analyzer/index.js');
const { buildData } = await import(D + '/b/src/inspector/model.js');
const p = 753,
  name = 'Severka';
const base = plan(p, name),
  intro = 'Cena platí jen při odběru těchto služeb:';
const condition = (v = 982) => intro + ' internet za 364 Kč, televize za ' + v + ' Kč.';
const add = (s) => base.replace('</article>', s + '</article>');
const layouts = {
  one: (v) => '<p>' + condition(v) + '</p>',
  line: (v) => '<p>' + intro + '<br>internet za 364 Kč,<br>televize za ' + v + ' Kč.</p>',
  list: (v) => '<p>' + intro + '</p><ul><li>internet za 364 Kč,</li><li>televize za ' + v + ' Kč.</li></ul>',
  inline: (v) => '<p>' + intro + ' <em>internet</em> za <b>36</b>4 Kč, televize za ' + v + ' Kč.</p>',
  blocks: (v) => '<div>' + intro + '</div><div>internet za 364 Kč,</div><div>televize za ' + v + ' Kč.</div>',
};
const monthly = plan(865, name)
  .split('<div class="d3-tariff__price-comparison">')[1]
  .split('</article>')[0]
  .replace('samostatně s DPH', 's televizí s DPH')
  .replace(/<\/div><\/div>$/, '');
const other = plan(865, 'Polárka');
const withCharge = base.replace('</article>', '<p>' + condition() + '</p></article>');
const pairs = {
  next: withCharge + other,
  first: other + withCharge,
  double: base.replace('</div></div></div></article>', '</div>' + monthly + '</div></div></article>'),
  separate: add(
    '<p>' +
      condition() +
      '</p><div class="d3-tariff__price-container"><div class="d3-tariff__price-comparison">' +
      monthly +
      '</div></div>',
  ),
};
export const cases = [];
function append(id, card, source, right, q, want, raw = '') {
  const claim = source === 'structured' ? ld([off(q, right ? { description: right } : {})], name) : '';
  const hidden =
    source === 'faq'
      ? faq('<p>' + name + ' – ' + q + ' Kč měsíčně.</p>' + (raw || (right ? '<p>' + right + '</p>' : '')), false)
      : '';
  cases.push({ id, source, q, want, right, html: documentFor(card + hidden, claim) });
}
for (const source of ['structured', 'faq']) {
  for (const [id, layout] of Object.entries(layouts))
    for (const v of [982, 928])
      for (const q of [753, 791]) {
        append(
          id + (v === 982 ? '-same' : '-other'),
          add(layout(982)),
          source,
          condition(v),
          q,
          v !== 982 ? 'unverified' : q === p ? 'match' : 'mismatch',
          source === 'faq' ? layout(v) : '',
        );
      }
  append('absent-source', withCharge, source, '', 753, 'unverified');
  append('absent-card', base, source, condition(), 753, 'unverified');
  append('unrelated', withCharge, source, 'Cena platí jen pro studenty.', 753, 'unverified');
}
for (const [id, html] of Object.entries(pairs)) append(id, html, 'none', '', null, 'two');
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
      for (const { html, ...meta } of cases) {
        await tab.setContent(html);
        const strong = await tab.locator('article strong').allInnerTexts();
        const text = await tab.locator('article').allInnerTexts();
        const ref = await tab.evaluate(() =>
          Array.from(document.querySelectorAll('script[type="application/ld+json"],[hidden]')).map(
            (el) => el.textContent,
          ),
        );
        const two = meta.want === 'two';
        const expected = two ? [753, 865] : [753];
        assert.deepEqual(strong.map((x) => parseInt(x)).sort(), expected);
        if (!two) assert(ref.some((t) => t.includes(String(meta.q))));
        const s = { ...(await collect(tab)), time: '2027-01-03T11:24:00+01:00' };
        assert.deepEqual(s.errors, []);
        const data = buildData(s, analyze({ inputVersion: '1.0', snapshot: s }));
        const current = data.sections.prices.items
          .filter((x) => x.current)
          .map((x) => [Number(x.amount), x.role, x.verdict.state, x.verdict.reasonCode, x.verdict.explanation]);
        const ok =
          JSON.stringify(current.map((x) => x[0]).sort()) === JSON.stringify(expected) &&
          current.every((x) => x[1] === 'current' && (two ? x[2] === 'unverified' : x[2] === meta.want));
        rows.push({ ...meta, view, sha: sum(html), text, ref, current, ok });
      }
      await ctx.close();
    }
  } finally {
    await c.close();
  }
  assert.equal(rows.length, 100);
  save('multiple', rows);
  if (rows.some((x) => !x.ok)) process.exitCode = 1;
}
if (process.argv[3] === 'multiple') await run();
