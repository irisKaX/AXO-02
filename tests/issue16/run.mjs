import { args, base, inputs, engines, env, save, root, identify } from './lib.mjs';
import { inspect } from './panel.mjs';
import { readCases, replay } from './replay.mjs';
import { bench } from './perf.mjs';
import assert from 'node:assert/strict';

const { source, zip, manifest, digest, files } = inputs();
assert.equal(manifest.manifest_version, 3);
assert.equal(manifest.version, '1.1.7');
const execution = identify(root);
assert.equal(execution.analyzerHash, '0a2d4bb3373bf8358291d989b6a7f7a87c1f400ccebeb44fb358daf778849a61');
const environment = args.replay ? { node: process.version } : env();
const info = {
  base,
  execution,
  environment,
  when: new Date().toISOString(),
  manifest,
  digest,
  files,
  run: process.env.GITHUB_RUN_ID ?? null,
};
const versions = await engines(source);
const { legacy, ...contracts } = versions;
save('run.json', { ...info, ...contracts, mode: args.replay ? 'replay' : 'native' });
if (args.replay && (args.perf || args.live || args.strict))
  throw Error('Replay cannot establish panel or performance results');
let blocked = false,
  failed = false,
  ready = true;
for (const [kind, ext] of Object.entries({ source, zip })) {
  const e = await engines(ext);
  let snapshots;
  if (args.replay) snapshots = readCases(args.replay, kind);
  else {
    const result = await inspect(ext, kind, e);
    save(kind + '-panel.json', result.report);
    console.log(kind, 'MV3', result.report.tests);
    snapshots = result.snapshots;
    ready &&= Object.values(result.report.tests).every((x) => x === 'PASS');
  }
  const record = replay(snapshots, e);
  save(kind + '-replay.json', record);
  console.log(
    kind,
    'replay',
    Object.keys(record.checks).length,
    'cases',
    record.rejected.length,
    'negative controls',
  );
}
if (args.perf || args.live) {
  const report = await bench(args.source ? source : zip, versions);
  save('performance.json', { input: args.source ? 'source' : 'zip', ...report });
  blocked = report.results.some((r) => r.status === 'BLOCKED');
  failed = report.results.some((r) => r.status === 'FAIL');
}
if (failed) process.exitCode = 1;
else if (blocked) process.exitCode = 3;
else if (!ready && args.strict) process.exitCode = 2;
