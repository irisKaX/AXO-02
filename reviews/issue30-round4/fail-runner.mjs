// Real orchestration, substitutes ONLY the child tests, outside the project.
import { spawnSync } from 'node:child_process';
import { readFileSync as get, writeFileSync as put, mkdirSync, copyFileSync, mkdtempSync } from 'node:fs';
import { D, sum, save, sha } from './chrome.mjs';
import assert from 'node:assert/strict';
const dir = mkdtempSync(D + '/isolated-runner-');
for (const part of ['extension-ui', 'tests/phase2', 'tests/ui']) mkdirSync(dir + '/' + part, { recursive: true });
const runner = 'tests/phase2/all.mjs',
  manifest = 'extension-ui/manifest.json';
for (const path of [runner, manifest]) copyFileSync(D + '/b/' + path, dir + '/' + path);
const original = sum(get(D + '/b/' + runner));
assert.equal(sum(get(dir + '/' + runner)), original);
const archive = D + '/pkg/AXO-1.5.3-test.1.zip';
assert.equal(sum(get(archive)), sha);
const child = `
import {writeFileSync as put} from 'node:fs';
const arg=k=>process.argv[process.argv.indexOf('--'+k)+1];
const name=process.argv[1].endsWith('native.mjs')?'navrat':process.argv[1].endsWith('25.mjs')?'25':'30-'+arg('round');
put(arg('out'), JSON.stringify({name,from:arg('from')}));
if(name===process.env.INJECT)process.exitCode=7;
`;
for (const script of ['phase2/replay30', 'phase2/replay25', 'ui/native'])
  put(dir + '/tests/' + script + '.mjs', child);
for (const script of ['thresholds', 'review30', 'review30b', 'review30c', 'all.test'])
  put(
    dir + '/tests/phase2/' + script + '.mjs',
    script === 'thresholds' ? 'if(process.env.INJECT==="testy")process.exitCode=7;' : '',
  );
const rows = [];
for (const inject of ['clean', 'testy', '25', '30-1', '30-2', '30-3', 'navrat']) {
  const out = dir + '/' + inject;
  const r = spawnSync(process.execPath, [runner, '--from', archive, '--out', out], {
    cwd: dir,
    env: { ...process.env, INJECT: inject },
    encoding: 'utf8',
  });
  const { results, failed } = JSON.parse(get(out + '/souhrn.json'));
  const markers = ['replay25', 'replay30-1', 'replay30-2', 'replay30-3', 'navrat'].map((file) => {
    const m = JSON.parse(get(out + '/' + file + '.json'));
    assert.equal(m.from, archive);
    return m.name;
  });
  assert.deepEqual(markers, ['25', '30-1', '30-2', '30-3', 'navrat']);
  assert.deepEqual(
    results.map((x) => x.name),
    ['testy', ...markers],
  );
  assert.deepEqual(failed, inject === 'clean' ? [] : [inject]);
  assert.equal(r.status, inject === 'clean' ? 0 : 1);
  assert(results.every((x) => (x.name === inject ? x.code === (inject === 'testy' ? 1 : 7) : x.code === 0)));
  rows.push({ inject, markers, failed, results, exit: r.status });
}
save('fault', { original, synthetic: true, rows });
