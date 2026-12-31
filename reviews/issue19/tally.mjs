import fs from 'node:fs';
import { dir, save } from './common.mjs';
import assert from 'node:assert/strict';
const evidence = process.env.INPUT || dir + '/evidence';
const read = (name) => JSON.parse(fs.readFileSync(evidence + '/' + name + '.json'));
const input = read('checks'),
  extra = read('extra/checks');
const plan = [];
for (const name of ['plan', 'focus', 'controls'])
  plan.push(...(await import('../../tests/issue15/review/' + name + '.mjs')).plan);
const places = new Map();
for (const x of plan) {
  if (places.has(x.key)) assert.equal(places.get(x.key), x.html);
  places.set(x.key, x.html);
}
const review15 = {
  cases: plan.length,
  views: 2,
  cacheKeys: places.size,
  uniqueHTML: new Set(places.values()).size,
  byTimeAndView: plan.length * 2,
};
function count(data, adjust = false) {
  const out = {
    checks: data.length,
    correct: 0,
    falseMatch: 0,
    falseMismatch: 0,
    correctNone: 0,
    wrongNone: 0,
    missedMismatch: 0,
    missing: 0,
    broken: 0,
    decisions: 0,
  };
  return [9, 10].map((i) => {
    const result = { ...out };
    for (const row of data) {
      const [, id, p, q, , time, want, raw] = row;
      const amended = adjust && id.startsWith('conflict-') && time === '2027-07-15T10:00:00.000Z';
      const expect = amended ? (p === q ? 'PASS' : 'FAIL') : want;
      const [got, , , errors, details] = row[i];
      if (got === expect && !errors.length) result.correct++;
      if (got === 'PASS' && expect !== 'PASS') result.falseMatch++;
      if (got === 'FAIL' && expect !== 'FAIL') result.falseMismatch++;
      if (got === 'NONE') result[expect === 'NONE' ? 'correctNone' : 'wrongNone']++;
      if (got !== 'FAIL' && expect === 'FAIL') result.missedMismatch++;
      if (got === 'MISSING' || raw === 0) result.missing++;
      if (errors.length || details.some((x) => !x.claimProof || !x.priceProof || x.priceProof === x.claimProof))
        result.broken++;
      if (['PASS', 'FAIL'].includes(got)) result.decisions++;
    }
    return result;
  });
}
const raw = count(input),
  adjusted = count(input, true);
assert.equal(raw[1].correct, read('matrix').after.correct);
const report = {
  review15,
  views: 2,
  raw,
  adjusted,
  extra: count(extra),
  byFamily: Object.fromEntries(
    [
      'oneplay',
      'faq',
      'licenses',
      'promotion',
      'day',
      'period',
      'separate',
      'excluded',
      'idcard',
      'same-condition',
      'port',
      'gift',
      'direct',
      'copies',
      'sku',
      'foreign',
      'no-zone',
      'zone',
      'two-ranges',
      'denied',
      'futureNegative',
      'voucher',
    ].map((prefix) => [prefix, count(input.filter((r) => r[1].replace(/[0-9]+-/, '-').startsWith(prefix + '-')))]),
  ),
};
save('totals.json', report);
console.log(
  review15,
  adjusted,
  Object.entries(report.byFamily).map(([k, v]) => [k, v[1].checks]),
);
