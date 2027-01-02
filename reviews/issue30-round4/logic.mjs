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
  intro = 'Cena platí jen při odběru:';
const flat = (link) => intro + ' internetu za 364 Kč ' + link + ' televize za 982 Kč.';
const layout = (mode, link) => {
  if (mode === 'plain') return '<p>' + flat(link) + '</p>';
  const end = mode === 'end' ? ' ' + link : '';
  const first = mode === 'start' ? link + ' ' : '';
  return (
    '<p>' + intro + '</p><ul><li>internetu za 364 Kč' + end + '</li><li>' + first + 'televize za 982 Kč.</li></ul>'
  );
};
export const cases = [];
for (const mode of ['plain', 'end', 'start'])
  for (const source of ['structured', 'faq'])
    for (const left of ['a', 'nebo'])
      for (const right of ['a', 'nebo'])
        for (const q of [753, 791]) {
          const card = base.replace('</article>', layout(mode, left) + '</article>');
          const claim = source === 'structured' ? ld([off(q, { description: flat(right) })], name) : '';
          const hidden =
            source === 'faq'
              ? faq('<p>' + name + ' – ' + q + ' Kč měsíčně.</p>' + layout(mode, right), false)
              : '';
          cases.push({
            id: mode + '-' + left + '-' + right,
            mode,
            source,
            q,
            left,
            right,
            want: left !== right ? 'unverified' : q === p ? 'match' : 'mismatch',
            html: documentFor(card + hidden, claim),
          });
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
        assert(text[0].replace(/\s+/gu, ' ').includes(flat(meta.left)));
        const rhs = await tab.evaluate(() =>
          Array.from(document.querySelectorAll('[hidden] p,[hidden] li,script[type="application/ld+json"]'))
            .map((el) => el.textContent)
            .join(' '),
        );
        assert(rhs.includes(flat(meta.right)));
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
  assert.equal(rows.length, 96);
  save('logic', rows);
  if (rows.some((x) => !x.ok)) process.exitCode = 1;
}
if (process.argv[3] === 'logic') await run();
