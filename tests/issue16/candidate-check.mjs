// Confirm a genuinely different checkout was used and every input matched the baseline.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { args, dir, inputs, engines, save } from './lib.mjs';
import { readCases, replay } from './replay.mjs';
import { cases } from './panel.mjs';
const folder = args.replay ?? path.join(dir, 'evidence');
const packs = inputs(),
  report = {};
for (const kind of ['source', 'zip']) {
  const e = await engines(packs[kind]);
  assert(e.distinct, '--candidate must point to a different Analyzer checkout');
  assert(e.candidate.commit && e.candidate.dirty === false, 'Use a clean candidate checkout with Git history');
  const stored = JSON.parse(fs.readFileSync(path.join(folder, kind + '-replay.json')));
  const repeated = replay(readCases(path.join(folder, 'synthetic'), kind), e);
  report.candidate = e.candidate;
  report[kind] = {};
  for (const key of cases) {
    const test = repeated.checks[key],
      baseline = stored.checks[key];
    assert.equal(baseline.input, test.input);
    assert.deepEqual(baseline.legacy, test.legacy);
    assert.deepEqual(baseline.current, JSON.parse(JSON.stringify(test.current)));
    report[kind][key] = { input: test.input, current: test.current.hash, candidate: test.candidate.hash };
  }
}
save('external-candidate.json', report);
console.log(
  'Distinct candidate verified on both sets of archived inputs:',
  report.candidate.version,
  report.candidate.commit,
);
