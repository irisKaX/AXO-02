// Compare the previous and current source analyzers on the SAME newly collected snapshot.
// The previous package is not loaded. Content is synthetic.
import { D, sum, save } from './chrome.mjs';
import { scenario } from './matrix.mjs';
import { items } from './novel.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { collect, views, locale, browser, host } = await import(D + '/rb/reviews/issue19/common.mjs');
const { assess } = await import(D + '/rb/reviews/issue19/assess.mjs');
const { onlyMeasures } = await import(D + '/b/src/analyzer/thresholds.js');
const { statedValidity } = await import(D + '/b/src/analyzer/stated-validity.js');
const versions = await Promise.all(
  ['previous', 'b'].map(async (v) => ({
    analyze: (await import(D + '/' + v + '/src/analyzer/index.js')).analyze,
    build: (await import(D + '/' + v + '/src/inspector/model.js')).buildData,
  })),
);
const initial = JSON.parse(fs.readFileSync(D + '/new-prices.json'));
const groups = {};
for (const x of initial) {
  const s = scenario(x.id, x.q, x.source);
  assert.equal(s.want, x.want);
  const sha = sum(s.html);
  (groups[sha] ??= []).push([x.id, x.view, x.source, x.q, x.want]);
}
save('inputs', groups);
const rows = [],
  c = await browser();
try {
  const ctx = await c.newContext({ ...locale, viewport: Object.values(views)[0] }),
    tab = await ctx.newPage();
  await tab.route('**/*', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html>' }));
  await tab.goto(host + '/osobni/overeni-nabidky');
  for (const [id, format, from, to] of [
    ['pair', 'label'],
    ['pair', 'label', 'kupóny', 'kódy'],
    ['pair', 'plain'],
    ['pair', 'first'],
    ['pair', 'label', 'kupóny', 'kupony'],
    ['joined', 'label'],
    ['joined', 'label', 'ALBA8.', 'ALBAX.'],
    ['joined', 'label', 'ALBA8.', 'ALBA8!'],
    ['joined', 'plain'],
    ['joined', 'plain', 'ALBA8.', 'ALBA8!'],
    ['joined', 'plain', 'ALBA8.', 'ALBAX.'],
    ['range', 'plain'],
    ['range', 'plain', '1 800', '1800'],
    ['range', 'plain', 'od 800 Kč do 1 800 Kč', 'nad 800 Kč'],
    ['range', 'label'],
    ['range', 'plain', 'od 800 Kč do 1 800 Kč', 'od 800 Kč'],
    ['range', 'plain', 'od 800 Kč do 1 800 Kč', 'do 1 800 Kč'],
  ]) {
    const item = items.find((i) => i.id === id && i.format === format && i.source === 'structured' && i.q === 647);
    const replace = (x) => (from ? x.replaceAll(from, to) : x);
    const html = replace(item.html),
      condition = replace(item.left);
    await tab.setContent(html);
    const article = await tab.locator('article').innerText();
    assert(article.includes(condition) && article.includes('647 Kč / měsíc'));
    const s = { ...(await collect(tab)), time: '2027-01-03T11:24:00+01:00' };
    assert.deepEqual(s.errors, []);
    const row = {
      id,
      format,
      condition,
      claim: replace(item.right),
      sha: sum(html),
      visible: sum(article),
      measures: onlyMeasures(condition),
      calendar: statedValidity(condition),
    };
    for (const [i, { analyze, build }] of versions.entries()) {
      const snap = structuredClone(s);
      const report = analyze({ inputVersion: '1.0', snapshot: snap });
      const { got, reasons } = assess(build, snap, report, item, item.want);
      const current = build(snap, report)
        .sections.prices.items.filter((x) => x.current)
        .map((x) => [x.amount, x.verdict.state]);
      row[i ? 'after' : 'before'] = { current, got, reasons };
      if (i && id === 'range' && !from && format === 'plain')
        fs.writeFileSync(D + '/inspect.tmp', JSON.stringify({ s, report }));
    }
    rows.push(row);
    console.log(
      id,
      format,
      to || 'initial',
      row.measures,
      [row.before, row.after].map((r) => r.current.map((x) => x[0]).join('/') + '-' + r.got).join(' → '),
    );
  }
  save('diagnosis', rows);
} finally {
  await c.close();
}
