import assert from 'node:assert/strict';
import { matrix, supplemental } from './matrix.mjs';
import {
  browser,
  collect,
  host,
  locale,
  views,
  parse,
  save,
  amount,
  final,
  trace,
  verdict,
  hash,
} from './common.mjs';
import { buildData } from '../../src/inspector/model.js';
const analyze = await parse(),
  chrome = await browser(),
  cases = process.argv.includes('--extra') ? supplemental() : matrix(),
  rows = [],
  records = {};
const equal = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
function assess(s, r, item, want) {
  const { p, q, source, id } = item;
  const all = r.visiblePrices.filter((v) => v.current && v.amount === String(p));
  const v = all[0],
    links = (v?.comparisons ?? []).filter((c) => c.source === source && amount(c));
  const decided = links.filter(final);
  const classification = verdict(v, source);
  const errors = [];
  const counted = r.priceSummary.contradictions.flatMap((x) => x.resultIds).sort();
  const fails = r.results
    .filter((x) => ['PRICE.STATED', 'OFFER.AMOUNT'].includes(x.ruleId) && x.status === 'FAIL')
    .map((x) => x.id)
    .sort();
  if (!equal(counted, fails)) errors.push('summary');
  if (all.length > 1) errors.push('duplicate-current-target');
  if (decided.length > 1) errors.push('multiple-decisive');
  if (
    decided.some(
      (c) => Number(c.declared) !== q || Number(c.difference ?? 0) !== q - p || Number(c.visible ?? p) !== p,
    )
  )
    errors.push('wrong-claim');
  const details = decided.map((c) => trace(r, v, c));
  if (details.some((t, i) => !t.priceProof || !t.claimProof || t.status !== decided[i].status))
    errors.push('check-evidence');
  if (id.startsWith('copies') && details[0]?.duplicates !== 63) errors.push('copy-count');
  const data = buildData(s, r);
  const ui = data.sections.prices.items.find((i) => i.priceId === v?.id);
  if (
    v &&
    (!ui ||
      ui.amount !== v.amount ||
      ui.verdict.state !== { PASS: 'match', FAIL: 'mismatch', NONE: 'unverified' }[verdict(v)])
  )
    errors.push('projection');
  return {
    got: classification,
    declared: decided.map((c) => c.declared),
    reasons: links.map((c) => c.reasonCode),
    errors,
    correct: classification === want && !errors.some((k) => k !== 'check-evidence'),
    details,
  };
}
try {
  for (const [view, viewport] of Object.entries(views)) {
    const context = await chrome.newContext({ ...locale, viewport });
    const tab = await context.newPage();
    await tab.route('**/*', (r) =>
      r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html>' }),
    );
    await tab.goto(host + '/osobni/nezavisla-kontrola');
    for (const item of cases) {
      const { html, id, p, q, source, tests } = item;
      await tab.setContent(html);
      const card = await tab.locator('article strong').first().innerText();
      assert(card.startsWith(p + ' Kč'));
      const input = await collect(tab);
      assert.equal(input.version, '1.1.7');
      assert.deepEqual(input.errors, []);
      const raw = input.priceSources.filter(
        (x) => x.amount === String(p) && x.offer?.name === (id.startsWith('oneplay') ? 'Komfort' : 'Severka'),
      );
      for (const { time, want } of tests) {
        const s = { ...input, time };
        const [before, after] = analyze(s).map((r) => assess(s, r, item, want));
        const row = {
          view,
          id,
          p,
          q,
          source,
          time,
          want,
          input: hash(JSON.stringify(s)),
          raw: raw.length,
          before,
          after,
        };
        rows.push(row);
        const exampleKey = id.split('-')[0];
        if (view === 'desktop' && !after.correct && !records[exampleKey]) records[exampleKey] = { html, row };
      }
    }
    await context.close();
  }
} finally {
  await chrome.close();
}
function tally(k) {
  const n = (f) => rows.filter((r) => f(r[k], r)).length;
  return {
    total: rows.length,
    correct: n((x) => x.correct),
    falseMatch: n((x, r) => x.got === 'PASS' && r.want !== 'PASS'),
    falseMismatch: n((x, r) => x.got === 'FAIL' && r.want !== 'FAIL'),
    missedMismatch: n((x, r) => r.want === 'FAIL' && x.got !== 'FAIL'),
    justifiedNoVerdict: n((x, r) => r.want === 'NONE' && x.got === 'NONE'),
    wrongNoVerdict: n((x, r) => r.want !== 'NONE' && x.got === 'NONE'),
    missing: n((x) => x.got === 'MISSING'),
    integrity: n((x) => x.errors.some((e) => e !== 'check-evidence')),
    proofReview: n((x) => x.errors.includes('check-evidence')),
  };
}
const summary = {
  pages: cases.length,
  views: Object.keys(views),
  inputs: rows.length,
  missingCardSource: rows.filter((r) => !r.raw).length,
  before: tally('before'),
  after: tally('after'),
  newFailures: rows.filter((x) => x.before.correct && !x.after.correct).length,
  fixed: rows.filter((x) => !x.before.correct && x.after.correct).length,
  failed: [...new Set(rows.filter((r) => !r.after.correct).map((r) => r.id))],
};
save('matrix.json', summary);
save('examples.json', records);
save(
  'checks.json',
  rows.map((r) => [
    r.view,
    r.id,
    r.p,
    r.q,
    r.source,
    r.time,
    r.want,
    r.raw,
    r.input,
    ...[r.before, r.after].map((x) => [x.got, x.declared, x.reasons, x.errors, x.details]),
  ]),
);
console.log(summary);
if (summary.after.correct !== rows.length || summary.missingCardSource) process.exitCode = 1;
