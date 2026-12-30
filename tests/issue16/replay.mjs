import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { signature, sha, args } from './lib.mjs';
import { cases, expected } from './panel.mjs';

export const readCases = (folder, kind) =>
  Object.fromEntries(
    cases.map((key) => [key, JSON.parse(fs.readFileSync(path.join(folder, kind, key + '.json')))]),
  );
const index = (rows) => {
  const out = new Map(rows.map((r) => [r.id, r]));
  assert.equal(out.size, rows.length);
  assert(!out.has(undefined));
  return out;
};
const uiKeys = [
  'url',
  'time',
  'source',
  'frames',
  'version',
  'snapshot',
  'errors',
  'redaction',
  'nodes',
  'meta',
  'blocks',
  'headings',
  'links',
  'images',
  'missing',
  'unique',
  'visible',
  'priceSources',
  'hiddenTexts',
  'answers',
];

// Test projection only. Neither loaded by the extension nor a fallback renderer.
export function join(s, r) {
  assert.equal(r.outputVersion, '1.0', 'new report required');
  assert.equal(r.snapshotId, s.snapshot.id, 'wrong snapshot');
  assert.equal(r.documentId, s.snapshot.documentId, 'wrong document');
  assert.equal(r.collectorVersion, s.version);
  assert.deepEqual(r.scope.viewport, s.snapshot.viewport);
  assert.equal(r.scope.time, s.time);
  assert.equal(r.scope.redactionApplied, s.redaction.applied);
  const proof = index(r.evidence),
    results = index(r.results),
    prices = index(r.visiblePrices),
    entities = index(r.entities);
  const occurrences = new Map();
  for (const [group, coverage] of Object.entries(r.coverage)) {
    assert.equal(coverage.observed, s[group].length);
    for (const row of s[group]) {
      assert(!occurrences.has(row.occurrenceId));
      occurrences.set(row.occurrenceId, { group, row });
    }
  }
  for (const e of r.evidence) {
    assert.equal(e.snapshotId, r.snapshotId);
    if (!e.occurrenceId) {
      assert(Number.isInteger(e.observed));
      continue;
    }
    const record = occurrences.get(e.occurrenceId);
    assert(record && record.group === e.collection, 'unknown occurrence');
    assert(s.nodes[e.nodeId]);
    // A sub-property in microdata may have its own element, distinct from the block owner.
    const source = record.row.evidence?.[e.evidenceIndex] ?? record.row;
    assert.equal(e.nodeId, source.nodeId);
    assert.equal(e.path, source.path);
  }
  function references(obj) {
    if (!obj || typeof obj !== 'object') return;
    if (obj.evidenceId) assert(proof.has(obj.evidenceId), 'orphan proof');
    for (const id of obj.evidenceIds ?? []) assert(proof.has(id), 'orphan proof');
    if (obj.resultId) assert(results.has(obj.resultId), 'orphan result');
    for (const id of obj.resultIds ?? []) assert(results.has(id), 'orphan result');
    for (const id of obj.visibleIds ?? []) assert(prices.has(id), 'orphan price');
    for (const child of Object.values(obj)) references(child);
  }
  references(r);
  const totals = { PASS: 0, FAIL: 0, UNKNOWN: 0, NOT_APPLICABLE: 0 };
  for (const row of r.results) {
    assert(Object.hasOwn(totals, row.status) && row.ruleId && row.reasonCode);
    totals[row.status]++;
    for (const section of row.sections) assert(r.sections[section].includes(row.id));
  }
  assert.deepEqual(totals, r.totals);
  for (const [key, ids] of Object.entries(r.sections)) {
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ids) assert(results.get(id)?.sections.includes(key));
  }
  const resolves = (id) => entities.has(id) || (id.startsWith('html:') && !!s.nodes[id.slice(5)]);
  for (const relation of r.relations) assert(resolves(relation.from) && resolves(relation.to));
  const amounts = r.visiblePrices.map((p) => {
    const ref = occurrences.get(p.sourceId);
    assert(ref?.group === 'priceSources', 'orphan price source');
    assert.equal(p.nodeId, ref.row.nodeId);
    assert.equal(p.amount, ref.row.amount);
    assert.equal(p.currency, ref.row.currency);
    return {
      visibleId: p.id,
      source: p.sourceId,
      amount: p.amount,
      currency: p.currency,
      role: p.role,
      product: p.product?.name,
      period: p.period?.normalized,
      tax: p.variant?.tax,
      comparisons: p.comparisons
        .filter((c) => c.field === 'price')
        .map((c) => ({
          resultId: c.resultId,
          status: c.status,
          reason: c.reasonCode,
          declared: c.declared,
          visible: c.visible,
        })),
    };
  });
  return {
    version: r.analyzerVersion,
    hash: signature(r),
    totals,
    diagnostics: r.diagnostics.map((d) => d.code),
    absentFromReport: uiKeys.filter((k) => !Object.hasOwn(r, k)),
    references: proof.size,
    sections: Object.fromEntries(Object.entries(r.sections).map(([k, ids]) => [k, ids.length])),
    partial: Object.keys(r.coverage).filter((k) => r.coverage[k].status !== 'complete'),
    amountSources: amounts,
    priceSummary: r.priceSummary,
    og: r.entities.find((e) => e.kind === 'OpenGraph')?.fields['og:title']?.[0],
    evidenceCollections: [...new Set(r.evidence.map((e) => e.collection))],
    titleWidth: r.results.find((x) => x.propertyKey === 'title' && x.ruleId === 'META.LENGTH')?.reasonCode,
    linksFromInput: s.links.map((l) => [l.occurrenceId, l.text, l.action]),
    viewport: r.scope.viewport,
    fields: r.results
      .filter((x) => ['META.TEXT', 'HEADING.TEXT', 'IMG.ALT_ATTRIBUTE', 'SD.READABLE'].includes(x.ruleId))
      .map((x) => [x.ruleId, x.actual?.original ?? null, x.reasonCode, x.evidenceIds]),
  };
}
function project(key, s, r) {
  const summary = join(s, r),
    t = expected(key);
  if (t) {
    assert(r.evidence.some((p) => p.collection === 'meta' && p.excerpt === t.title));
    assert(r.evidence.some((p) => p.collection === 'headings' && p.excerpt === t.heading));
    assert(r.evidence.some((p) => p.collection === 'images' && p.excerpt === t.alt));
    assert.equal(summary.og.value, t.social);
    assert.equal(summary.amountSources.length, 1);
    assert.equal(summary.amountSources[0].amount, String(t.price));
    assert(r.entities.some((e) => e.kind === 'Offer' && e.fields.price[0].value === String(t.declared)));
  } else if (key === 'empty') {
    assert(r.results.some((x) => x.reasonCode === 'MISSING_H1'));
    assert.equal(r.coverage.meta.observed, 0);
    assert.equal(r.coverage.meta.status, 'complete');
  } else {
    for (const reason of ['MISSING_CONTENT', 'EMPTY_TEXT', 'MISSING_ALT', 'INVALID_JSON_OMITTED'])
      assert(
        r.results.some((x) => x.reasonCode === reason),
        reason,
      );
  }
  return summary;
}
function faults(s, run) {
  const probe = (mutate, code, group) => {
    const x = structuredClone(s);
    mutate(x);
    const r = run(x);
    assert(r.diagnostics.some((d) => d.code === code && (!group || d.collection === group)));
    if (group) assert.equal(r.coverage[group].status, 'partial');
    else {
      assert.equal(r.snapshotId, null);
      assert.equal(r.results.length, 0);
    }
    return { code, group, status: group ? r.coverage[group].status : 'rejected', results: r.results.length };
  };
  return [
    probe((x) => {
      x.version = '0.0.0';
    }, 'UNSUPPORTED_INPUT'),
    probe(
      (x) => {
        delete x.links;
      },
      'MISSING_COLLECTION',
      'links',
    ),
    probe(
      (x) => {
        x.headings[0].nodeId = 'outside';
      },
      'INVALID_OCCURRENCE',
      'headings',
    ),
    probe(
      (x) => {
        x.errors = [{ stage: 'images' }];
      },
      'COLLECTOR_ERROR',
      'images',
    ),
    probe(
      (x) => {
        x.snapshot.readyState = 'loading';
      },
      'DOCUMENT_LOADING',
      'meta',
    ),
  ];
}
export function replay(snapshots, e) {
  const checks = {};
  for (const key of cases) {
    const s = snapshots[key],
      wire = JSON.stringify(s);
    const one = JSON.parse(wire),
      two = JSON.parse(wire),
      three = JSON.parse(wire);
    const legacy = e.legacy(one),
      r = e.current.run(two),
      candidate = e.candidate.run(three);
    assert.equal(JSON.stringify(two), wire);
    assert.equal(JSON.stringify(three), wire);
    assert(uiKeys.every((k) => Object.hasOwn(legacy, k)));
    const current = project(key, s, r),
      other = project(key, s, candidate);
    const same = current.hash === other.hash;
    if (!e.distinct) assert(same);
    const t = expected(key);
    if (t) {
      assert.equal(legacy.meta[0].value, t.title);
      assert.equal(legacy.headings[0].text, t.heading);
      assert.equal(legacy.blocks.flatMap((b) => b.offers)[0].price, String(t.declared));
      assert.equal(legacy.images[0].alt, t.alt);
      assert.equal(legacy.links[0].text, t.link);
    }
    checks[key] = {
      input: sha(wire),
      bytes: Buffer.byteLength(wire),
      id: s.snapshot.id,
      legacy: {
        hash: signature(legacy),
        mutated: JSON.stringify(one) !== wire,
        title: legacy.meta[0].value ?? null,
        missing: legacy.missing,
        unique: legacy.unique,
        offers: legacy.blocks.flatMap((b) => b.offers).map((x) => [x.price, x.currency, x.path]),
        labels: legacy.images.map((x) => x.altStatus),
        links: legacy.links.map((x) => x.kind),
      },
      current,
      candidate: same ? { identicalReport: true, hash: other.hash } : other,
    };
  }
  const { a, b, changed } = snapshots,
    r = e.current.run(a);
  assert.throws(() => join(a, e.legacy(structuredClone(a))), /new report required/);
  assert.throws(() => join(a, e.current.run(changed)), /wrong snapshot/);
  assert.throws(() => join(a, { ...r, documentId: b.snapshot.documentId }), /wrong document/);
  const bad = structuredClone(r);
  bad.results[0].evidenceIds = ['missing'];
  assert.throws(() => join(a, bad), /orphan proof/);
  const swapped = structuredClone(r);
  swapped.visiblePrices[0].sourceId = 'priceSources:999';
  assert.throws(() => join(a, swapped), /orphan price source/);
  if (args.negative) join(a, e.legacy(structuredClone(a))); // Must fail, even if the UI looks healthy.
  return {
    checks,
    errors: { current: faults(a, e.current.run), candidate: faults(a, e.candidate.run) },
    rejected: ['legacy-as-report', 'previous-snapshot', 'wrong-document', 'orphan-proof', 'orphan-source'],
  };
}
