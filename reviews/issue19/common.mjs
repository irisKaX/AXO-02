import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import Ajv from 'ajv/dist/2020.js';
export const dir = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(dir, '../..');
export const out = process.env.OUT || '/tmp/axo19/results';
export const expectedZip = 'e3722879c014029182f7b1e0f7bf6a64511ca7a4071b3676428b0ef88de6e80a';
export const pin = '237e7672df1552c5ea138b19d565a223e3c56520',
  base = '4d05b1e058a04bb07325a1a5e21c6bc3a7f69a4c';
export const hash = (s) => createHash('sha256').update(s).digest('hex');
export const save = (file, data) => {
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, file), JSON.stringify(data, null, 2) + '\n');
};
export const validate = new Ajv({ strict: false }).compile(
  JSON.parse(fs.readFileSync(root + '/interface/state.schema.json')),
);
export const parse = async () => {
  const folder = path.resolve(process.env.BASE || '/tmp/axo19/base');
  assert.equal(execFileSync('git', ['-C', folder, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), base);
  execFileSync('git', ['-C', folder, 'diff', '--exit-code', base, '--', 'src/analyzer']);
  execFileSync('git', ['-C', root, 'diff', '--exit-code', pin, '--', 'src', 'extension-core', 'interface']);
  const load = async (p) => (await import(pathToFileURL(p + '/src/analyzer/index.js'))).analyze;
  const versions = [await load(folder), await load(root)];
  assert.deepEqual(
    versions.map((f) => f({}).analyzerVersion),
    ['1.4.0', '1.4.1'],
  );
  return (snapshot) => {
    const wire = JSON.stringify(snapshot);
    return versions.map((analyze) => {
      const copy = JSON.parse(wire);
      const r = analyze({ inputVersion: '1.0', snapshot: copy });
      assert.equal(JSON.stringify(copy), wire);
      assert.equal(r.snapshotId, snapshot.snapshot.id);
      assert.equal(r.documentId, snapshot.snapshot.documentId);
      return r;
    });
  };
};
export const options = {
  executablePath: process.env.AXO_CHROMIUM,
  headless: true,
  ...(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {}),
};
export const browser = () => chromium.launch(options);
export const locale = { locale: 'cs-CZ', timezoneId: 'Europe/Prague', serviceWorkers: 'block' };
export const views = { desktop: { width: 1048, height: 900 }, mobile: { width: 390, height: 844 } };
export const host = 'https://www.o2.cz';
export const inject = fs.readFileSync(root + '/extension-core/collect.js', 'utf8');
export async function collect(page) {
  return page.evaluate(inject);
}
export const amount = (c) => (c.field ?? 'price') === 'price';
export const final = (c) => ['PASS', 'FAIL'].includes(c.status);
export function verdict(v, source) {
  if (!v) return 'MISSING';
  const decided = v.comparisons.filter((c) => amount(c) && (!source || c.source === source) && final(c));
  return decided.some((c) => c.status === 'FAIL') ? 'FAIL' : decided.length ? 'PASS' : 'NONE';
}
export function trace(r, price, c) {
  const result = r.results.find((x) => x.id === c.resultId);
  const proofs = (result?.evidenceIds ?? []).map((id) => r.evidence.find((e) => e.id === id)).filter(Boolean);
  const a = proofs.find(
    (e) =>
      e.occurrenceId === price.sourceId && e.field === 'amount' && result.expected?.evidenceIds?.includes(e.id),
  );
  const b = proofs.find(
    (e) =>
      result.actual?.evidenceIds?.includes(e.id) &&
      e.occurrenceId !== price.sourceId &&
      (c.source === 'structured'
        ? e.collection === 'blocks' && String(e.excerpt) === String(c.declared)
        : e.collection === 'priceSources' && e.excerpt?.includes(c.declared)),
  );
  return {
    rule: result?.ruleId,
    result: c.resultId,
    status: result?.status,
    priceProof: a?.id ?? null,
    claimProof: b?.id ?? null,
    claimPath: b?.pointer ?? b?.occurrenceId ?? null,
    duplicates: result?.context.duplicates?.length ?? 0,
  };
}
