// Additional controlled interface probes. No browser, no page requests.
import assert from 'node:assert/strict';
import { analyze } from '../../src/analyzer/index.js';
import { args, dir, inputs, engines, save } from './lib.mjs';
import { readCases } from './replay.mjs';
const { a, broken, empty } = readCases(args.replay ?? dir + '/evidence/synthetic', 'zip');
const legacy = (await engines(inputs().zip)).legacy;
const call = (snapshot, params = {}) => analyze({ inputVersion: '1.0', snapshot, ...params });
const rejected = [
  analyze(a),
  call({ ...a, url: 'https://example.invalid/' }),
  call(a, { policy: { version: '2.0' } }),
  call(a, { rulesetVersion: '2.0' }),
  call({ ...a, snapshot: { ...a.snapshot, documentId: '' } }),
];
for (const r of rejected) {
  assert.equal(r.snapshotId, null);
  assert.equal(r.diagnostics[0].code, 'UNSUPPORTED_INPUT');
  assert.equal(r.results.length, 0);
}
assert.throws(() => legacy(call(a)), TypeError);
const width = [[], [600], [601], [300, 601], [596.5]].map((widths) => {
  const measurements = widths.map((widthPx) => ({
    widthPx,
    profile: 'AXO-editorial-1',
    occurrenceId: a.meta[0].occurrenceId,
  }));
  const r = call(a, { measurements });
  const title = r.results.find((x) => x.ruleId === 'META.LENGTH' && x.propertyKey === 'title');
  const description = r.results.find((x) => x.ruleId === 'META.LENGTH' && x.propertyKey === 'description');
  assert.equal(title.expected.unit, 'CSS px');
  assert.equal(description.expected.unit, 'UTF-16');
  return { widths, status: title.status, reason: title.reasonCode };
});
assert.deepEqual(
  width.map((x) => x.status),
  ['UNKNOWN', 'PASS', 'FAIL', 'UNKNOWN', 'UNKNOWN'],
);
const compact = structuredClone(a);
const url = 'https://www.o2.cz/axo-local/' + 'a'.repeat(4096) + '.png';
compact.imageValues = [url];
Object.assign(compact.images[0], { url: '', urlRef: 0 });
assert.equal(legacy(compact).images[0].url, url);
const incomplete = structuredClone(a);
delete incomplete.links;
const missing = call(incomplete).coverage.links;
assert.equal(missing.status, 'partial');
assert.throws(() => legacy(incomplete), TypeError);
const noLinks = call(empty).coverage.links;
assert.equal(noLinks.status, 'complete');
const omitted = call(broken);
assert.equal(omitted.coverage.blocks.status, 'partial');
const item = omitted.results.find((x) => x.ruleId === 'SD.READABLE');
assert.equal(item.status, 'UNKNOWN');
const errors = [{ stage: 'link' }];
const linkError = call({ ...a, errors });
assert.equal(linkError.coverage.links.status, 'partial');
assert.equal(linkError.coverage.images.status, 'complete');
const title = a.meta.find((x) => x.key === 'title');
assert.equal(a.meta.length, 2);
assert(!JSON.stringify(a).includes('noindex') && !JSON.stringify(a).includes('kanonicka'));
assert.equal(title.value, 'Přehled Alfa');
const isolated = {
  rejected: rejected.length,
  legacyCannotReadReport: true,
  width,
  legacyResolvesUrlRefZero: true,
  missingLinks: missing,
  emptyLinks: noLinks,
  brokenBlock: item.reasonCode,
  legacyNeedsLinks: true,
  collectorLinkError: linkError.diagnostics.map((d) => d.code),
  absentMetadata: ['canonical', 'robots'],
};
save('boundaries.json', isolated);
console.log(isolated);
