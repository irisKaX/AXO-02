import fs from 'node:fs';
import assert from 'node:assert/strict';
import { root, validate, save } from './common.mjs';
import { analyze } from '../../src/analyzer/index.js';
import { buildData } from '../../src/inspector/model.js';
import { createInspector } from '../../src/inspector/index.js';
const snapshot = JSON.parse(fs.readFileSync(root + '/tests/inspector/fixture.json'));
const report = analyze({ inputVersion: '1.0', snapshot });
const examples = fs.readdirSync(root + '/interface/examples').map((file) => {
  const sample = JSON.parse(fs.readFileSync(root + '/interface/examples/' + file));
  assert(sample.example === true && validate(sample));
  return [file, sample.status, sample.display, !!sample.data];
});
const checks = {};
for (const [id, mutate] of Object.entries({
  snapshot: (s, r) => (r.snapshotId += 'x'),
  document: (s, r) => (r.documentId += 'x'),
  time: (s, r) => (r.scope.time = '2028-07-14T00:00:00Z'),
  collector: (s, r) => (r.collectorVersion = '1.1.0'),
  output: (s, r) => (r.outputVersion = '9.0'),
  orphan: (s, r) => (r.results[0].evidenceIds = ['e404']),
  analyzer: (s, r) => (r.analyzerVersion = '0.1.0'),
  foreignAmount: (s, r) => (r.visiblePrices[0].amount = r.visiblePrices[1].amount),
  foreignProof: (s, r) =>
    (r.evidence.find((e) => e.occurrenceId === s.priceSources[0].occurrenceId).nodeId = s.priceSources[1].nodeId),
  foreignResult: (s, r) =>
    (r.visiblePrices[0].comparisons[0].resultId = r.visiblePrices[1].comparisons[0].resultId),
  missingOffer: (s, r) => (r.visiblePrices[0].comparisons[0].offerId = 'sd:99999'),
  duplicateId: (s, r) => r.results.push({ ...r.results[0], status: 'FAIL' }),
  sectionOrphan: (s, r) => r.sections.metadata.push('r90000'),
  linkOmitted: (s) => {
    delete s.links;
  },
})) {
  const s = structuredClone(snapshot),
    r = structuredClone(report);
  mutate(s, r);
  try {
    const data = buildData(s, r);
    const item = data.sections.prices.items[0];
    const comparison = item.comparisons[0];
    const model = {
      amount: item.amount,
      raw: item.raw,
      verdict: item.verdict.state,
      comparison: comparison.resultId,
      comparisonStatus: comparison.status,
      linkedStatus: data.findings[comparison.resultId]?.status,
      offer: comparison.offerId,
      links: data.sections.links.count,
      cover: data.sections.links.coverage.status,
    };
    checks[id] = { accepted: true, ...model };
  } catch (err) {
    checks[id] = { accepted: false, code: err.code ?? err.name };
  }
}
for (const key of ['snapshot', 'document', 'time', 'collector', 'output', 'orphan']) assert(!checks[key].accepted);
const event = () => {
  const listeners = new Set();
  return {
    addListener: (f) => listeners.add(f),
    removeListener: (f) => listeners.delete(f),
    emit: (...args) => {
      for (const f of listeners) f(...args);
    },
  };
};
const next = () => new Promise((r) => setImmediate(r));
const states = [],
  errors = [],
  queued = [];
let port,
  blocked = false;
const fake = {
  runtime: { id: 'axo', onMessage: event() },
  permissions: { onRemoved: event() },
  tabs: {
    onRemoved: event(),
    onUpdated: event(),
    onReplaced: event(),
    get: async () => ({ id: 42, url: snapshot.url }),
    connect() {
      port = { onMessage: event(), onDisconnect: event(), postMessage() {}, disconnect() {} };
      return port;
    },
  },
  scripting: {
    executeScript: async ({ files }) => {
      if (blocked) throw Error('Cannot access contents of url');
      if (!files) return [{ result: true }];
      return new Promise((resolve) => queued.push((s) => resolve([{ result: s, documentId: 'D' }])));
    },
  },
};
const inspector = createInspector({ tabId: 42, chrome: fake, limits: { answerMs: 250 } });
inspector.subscribe((s) => {
  states.push({
    id: s.requestId,
    sequence: s.sequence,
    status: s.status,
    display: s.display,
    reason: s.reason?.code ?? s.freshness.reason,
    data: s.data?.page.title ?? null,
    source: s.source?.title ?? null,
  });
  if (!validate(s)) errors.push(s.sequence);
});
const older = inspector.start();
await next();
const recent = inspector.refresh();
await next();
const other = structuredClone(snapshot);
other.meta[0].value = 'Aktuální obsah';
other.snapshot.id = 'novysnimekbbbbbbbbbb';
queued[1](other);
await recent;
port.onMessage.emit({ type: 'same' });
queued[0](snapshot);
await older;
const latest = inspector.getState();
assert.equal(latest.source.title, 'Aktuální obsah');
assert(!states.some((s) => s.id === 1 && s.data));
const firstPort = port;
const nextRead = inspector.refresh();
await next();
firstPort.onMessage.emit({ type: 'changed', areas: ['prices'] });
queued[2](snapshot);
await nextRead;
port.onMessage.emit({ type: 'same' });
assert.equal(inspector.getState().display, 'current');
blocked = true;
fake.permissions.onRemoved.emit({ origins: ['https://www.o2.cz/*'] });
await next();
const revoked = inspector.getState().display;
port.onMessage.emit({ type: 'same' });
const afterLateSame = inspector.getState().display;
await inspector.refresh();
const absent = inspector.getState();
assert(absent.status === 'unavailable' && absent.data === null && absent.reason.code === 'PERMISSION_REQUIRED');
blocked = false;
const failing = inspector.refresh();
await next();
queued[3](null);
await failing;
assert(inspector.getState().status === 'error' && !inspector.getState().data);
const pending = inspector.refresh();
await next();
fake.tabs.onRemoved.emit(42);
queued[4](snapshot);
await pending;
assert(inspector.getState().status === 'unavailable' && !inspector.getState().data);
inspector.stop();
assert.deepEqual(errors, []);
save('contract.json', {
  examples,
  checks,
  simulated: { states, revoked, afterLateSame, lateDiscarded: true, errors },
});
console.log(
  examples.length,
  Object.keys(checks).filter((k) => checks[k].accepted),
  revoked,
  afterLateSame,
);
if (afterLateSame === 'current' || checks.foreignProof.accepted || checks.foreignAmount.accepted)
  process.exitCode = 1;
