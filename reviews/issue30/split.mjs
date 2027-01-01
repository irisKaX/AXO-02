// Supplement to matrix.mjs. Guarantee a real markup change within each coupon.
import assert from 'node:assert/strict';
import { D, save } from './chrome.mjs';
import { scenario } from './matrix.mjs';
const seed = D + '/rb/reviews/issue19/';
const { collect, views, locale, browser, host } = await import(seed + 'common.mjs');
const { assess } = await import(seed + 'assess.mjs');
const { analyze } = await import(D + '/b/src/analyzer/index.js');
const { buildData } = await import(D + '/b/src/inspector/model.js');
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
    for (const id of ['coupon-punct', 'coupon-swapnum', 'coupon', 'coupon-other']) {
      for (const source of ['structured', 'faq'])
        for (const q of [583, 617]) {
          const item = scenario(id, q, source);
          const markup = item.html.replace(/<article[\s\S]*?<\/article>/, (x) =>
            x.replace('VLNA-29', 'VLNA-<em>29</em>').replace('NORD-21-76', 'NORD-<em>21</em>-76'),
          );
          assert.notEqual(markup, item.html);
          await tab.setContent(item.html);
          const before = await tab.locator('article').innerText();
          await tab.setContent(markup);
          assert.equal(before, await tab.locator('article').innerText());
          assert(await tab.locator('article em').isVisible());
          const s = { ...(await collect(tab)), time: '2027-01-03T11:24:00+01:00' };
          assert.deepEqual(s.errors, []);
          const a = analyze({ inputVersion: '1.0', snapshot: s });
          const { got, errors, reasons } = assess(buildData, s, a, item, item.want);
          const current = buildData(s, a)
            .sections.prices.items.filter((p) => p.current)
            .map((p) => [p.amount, p.verdict.state]);
          const ok = current.length === 1 && current[0][0] === '583' && !errors.length && got === item.want;
          rows.push({ view, id, source, q, want: item.want, got, ok, current, errors, reasons });
        }
    }
    await ctx.close();
  }
} finally {
  await c.close();
}
save('split', rows);
if (rows.some((x) => !x.ok)) process.exitCode = 1;
