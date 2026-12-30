import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import os from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import { args, dir, engines, inputs, root, base, signature, identify, number } from './lib.mjs';
import { stats } from './perf.mjs';
import { cases } from './panel.mjs';
import { readCases, replay } from './replay.mjs';
import { pathFor, live } from './fixtures.mjs';

const folder = args.replay ?? path.join(dir, 'evidence');
const read = (f) => JSON.parse(fs.readFileSync(path.join(folder, f + '.json')));
const run = read('run');
const input = inputs();
assert.equal(run.base, base);
assert.equal(run.mode, 'native');
assert(run.environment.cft && run.environment.browser.includes('Chrome for Testing'));
assert.equal(run.digest, input.digest);
assert.deepEqual(run.files, input.files);
assert.equal(run.current.analyzerHash, identify(root).analyzerHash);
assert.equal(run.distinct, false);
assert.equal(run.current.version, '1.3.0');
const git = (...words) => execFileSync('git', ['-C', root, ...words], { encoding: 'utf8' }).trim();
assert.equal(git('diff', '--name-only', base, '--', '.', ':(exclude)tests/issue16'), '');
const kinds = ['source', 'zip'];
for (const kind of kinds) {
  const panel = read(kind + '-panel');
  const originals = readCases(path.join(folder, 'synthetic'), kind);
  const observed = read(kind + '-replay');
  const repeat = replay(originals, await engines(input[kind]));
  assert.deepEqual(JSON.parse(JSON.stringify(repeat)), observed);
  assert.deepEqual(panel.permissions, panel.after);
  assert.equal(panel.after.origins.length, 0);
  assert.deepEqual(
    Object.keys(panel.tests)
      .filter((k) => panel.tests[k] !== 'PASS')
      .sort(),
    ['freshness', 'newEngineInPanel'],
  );
  assert.equal(panel.tests.newEngineInPanel, 'FAIL');
  assert.equal(panel.tests.freshness, 'FAIL');
  for (const key of cases) {
    const s = originals[key],
      trace = panel.records[key].trace;
    assert.equal(
      s.url,
      pathFor(['a', 'changed'].includes(key) ? 'a' : ['c', 'narrow'].includes(key) ? 'c' : 'b'),
    );
    assert.equal(panel.records[key].input, signature(s));
    assert.equal(observed.checks[key].input, signature(s));
    assert.equal(trace.transport.identical, s.snapshot.id);
    assert.equal(trace.returnValue.id, s.snapshot.id);
    assert(!trace.returnValue.keys.includes('results'));
    assert.equal(trace.calls, 1);
    assert.deepEqual(trace.stack, [
      ['analyze', 'analyze.js', 161],
      ['scan', 'ui.js', 234],
    ]);
    for (const name of ['ui.js', 'analyze.js', 'http.js']) assert.equal(trace.hashes[name], input.files[name]);
    assert(!/Axotest|sentinel|authorization:|cookie:|bearer /i.test(JSON.stringify(s)));
  }
  assert.equal(panel.records.changed.trace.received, 2);
  assert(Object.values(panel.staleStates).every((x) => x.oldTitle && x.stillComplete && x.statusUnchanged));
  console.log(kind, 'verified', cases.length, 'snapshots, hashes, panel calls and full replay records');
}

const { results, n, cold } = read('performance');
assert.deepEqual(
  results.map((r) => r.url),
  [pathFor('a'), pathFor('heavy'), ...live],
);
for (const r of results) {
  assert.equal(r.status, 'PASS', r.url);
  assert.equal(r.cold.rows.length, cold);
  assert(r.attempts.every((a) => a.stage === 'done' && a.http === 200));
  const { plain, marked, isolated, replay: timing, heap, states } = r.warm;
  assert.equal(states.length, 2 * n);
  assert(states.every((state) => state === 'complete'));
  assert.equal(r.warm.size.errors, 0);
  assert.deepEqual(
    heap.map((x) => x.after),
    [0, Math.ceil(n / 2), n],
  );
  for (const data of [r.cold, plain, marked, isolated, timing]) {
    assert.equal(data.rows.length, data === r.cold ? cold : n);
    assert.deepEqual(stats(data.rows), data.stats);
  }
  for (const row of marked.rows) {
    assert.equal(number(row.collect + row.dispatchAndReturn), row.collectTransfer);
    assert(row.collectTransfer <= row.clickToDOM && row.clickToDOM <= row.clickToFrames);
  }
  console.log(r.url, r.cold.rows.length, 'cold', n, 'plain', n, 'marked', heap.length, 'GC checkpoints');
}
assert.equal(read('strict-exit'), 2);
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'axo16-controls-'));
try {
  const argsForCases = ['--replay', path.join(folder, 'synthetic'), '--out', temp];
  execFileSync(process.execPath, [path.join(dir, 'boundaries.mjs'), ...argsForCases]);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(temp, 'boundaries.json'))), read('boundaries'));
  const negative = spawnSync(process.execPath, [path.join(dir, 'run.mjs'), ...argsForCases, '--negative'], {
    encoding: 'utf8',
  });
  assert.equal(negative.status, 1);
  assert.match(negative.stderr, /AssertionError .*new report required/);
  console.log('Boundary records verified. Legacy substitution rejected with exit 1.');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
console.log('Archived evidence reproduced. Integration FAIL. No release approval.');
