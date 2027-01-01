// The examples of interface/ are what the core gives today, and both obey the schema.
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";
import Ajv from "ajv/dist/2020.js";
import { analyze } from "../../src/analyzer/index.js";
import { buildData, INTERFACE_VERSION, pair, SECTIONS } from "../../src/inspector/model.js";
import { makeState, REASONS, STATUSES } from "../../src/inspector/states.js";
import { createInspector, examples } from "../../interface/sample.js";
import { launch } from "../reference/lib/browser.mjs";
import { folder, make } from "./examples.mjs";

const json = async (at) => JSON.parse(await readFile(at, "utf8"));
const schema = await json(new URL("../state.schema.json", folder));
const valid = new Ajv.default({ strict: true, allowUnionTypes: true }).compile(schema);
const obeys = (state, name) => assert.ok(valid(state), name + " " + JSON.stringify(valid.errors?.slice(0, 3)));
const stored = Object.fromEntries(await Promise.all(examples.map(async (n) => [n, await json(new URL(n + ".json", folder))])));

test("every example obeys the schema and every status has one", async () => {
  for (const [name, state] of Object.entries(stored)) {
    obeys(state, name);
    assert.equal(state.example, true);
    assert.equal(state.interfaceVersion, INTERFACE_VERSION);
    assert.equal(state.data === null, state.display === "none", name);
  }
  assert.deepEqual([...new Set(Object.values(stored).map((s) => s.status))].sort(), [...STATUSES].sort());
  assert.deepEqual((await readdir(folder)).sort(), examples.map((n) => n + ".json").sort());
  assert.deepEqual(schema.properties.reason.anyOf[0].properties.code.enum, Object.keys(REASONS));
  assert.deepEqual(Object.keys(stored.done.data.sections), SECTIONS);
});
test("the examples are the output of today's Collector and Analyzer", async () => {
  assert.deepEqual(JSON.parse(JSON.stringify(await make())), stored);
});
test("a reader of interface 1.0 finds everything where it was", async () => {
  // The old schema without its ban on additions and without the three constants that
  // said "not collected yet" for the robots.
  const old = await json(new URL("./state-1.0.schema.json", import.meta.url));
  (function open(x) {
    if (!x || typeof x !== "object") return;
    delete x.additionalProperties;
    Object.values(x).forEach(open);
  })(old);
  old.properties.interfaceVersion = {};
  const sections = old.$defs.data.properties.sections.properties;
  const { indexed } = sections.robots.properties;
  sections.robots.properties = { indexed };
  const reads = new Ajv.default({ strict: false }).compile(old);
  for (const [name, state] of Object.entries(stored)) assert.ok(reads(state), name + " " + JSON.stringify(reads.errors?.slice(0, 2)));
});
test("the examples show every colour, sizes with reasons and pictures of every kind", () => {
  const { sections } = stored.done.data;
  assert.equal(sections.robots.signal.color, "red");
  assert.equal(stored["search-unverified"].data.sections.robots.signal.color, "orange");
  assert.equal(stored["search-allowed"].data.sections.robots.signal.color, "green");
  const { images } = stored["search-unverified"].data.sections;
  assert.deepEqual(images.files.map((f) => [f.bytes, f.usedBy.length]), [[68, 2]]);
  assert.ok(images.items.some((i) => i.file.reason === "LOAD_FAILED" && i.file.bytes === null));
  assert.deepEqual(Object.values(stored["previews-problems"].previews.profiles).map((p) => p.state), ["error", "cancelled", "partial"]);
  assert.equal(stored.done.previews.reason.code, "NEEDS_PREVIEW_PACKAGE");
});
test("the example shows a difference with both amounts and the way to both sources", () => {
  const { sections, evidence, findings } = stored.done.data;
  const [alfa, beta, gama] = sections.prices.items;
  assert.deepEqual([alfa.amount, alfa.verdict.state, beta.verdict.state, gama.verdict.state], ["317", "mismatch", "match", "unverified"]);
  const c = alfa.comparisons.find((x) => x.field === "price");
  assert.deepEqual([c.declared, c.visible, c.difference], ["324", "317", 7]);
  const offer = sections.prices.declared.find((o) => o.offerId === c.offerId);
  assert.equal(evidence[offer.priceEvidenceId].pointer, "/@graph/0/offers/0/price");
  assert.ok(findings[c.resultId].evidenceIds.some((id) => evidence[id].occurrenceId === alfa.id));
  assert.deepEqual(offer.comparedWith, [alfa.priceId]);
  assert.ok(findings[c.resultId].evidenceIds.includes(offer.priceEvidenceId));
});
test("every link between items, findings and evidence leads somewhere", () => {
  for (const name of ["done", "empty", "partial"]) {
    const { sections, evidence, findings } = stored[name].data;
    const known = (map, ids) => ids.forEach((id) => assert.ok(map[id], `${name} ${id}`));
    for (const f of Object.values(findings)) known(evidence, f.evidenceIds);
    for (const s of Object.values(sections)) {
      known(findings, s.findingIds);
      for (const item of s.items) known(findings, item.findingIds ?? []);
    }
  }
});
test("no example carries a script, an e-mail or a web that is not made up", () => {
  const text = JSON.stringify(stored);
  assert.doesNotMatch(text, /@(?!type|context|graph)[a-z]+\.[a-z]|<script/i);
  for (const [, host] of text.matchAll(/https?:\/\/([^/"\\]+)/g)) assert.match(host, /^(?:www\.o2\.cz|example\.com|schema\.org)$/);
});

test("a snapshot and a report that do not belong together are refused", async () => {
  const source = await json(new URL("./fixture.json", import.meta.url));
  const report = () => structuredClone(analyze({ inputVersion: "1.0", snapshot: structuredClone(source) }));
  assert.ok(buildData(source, report()));
  const cases = {
    "another snapshot": (s) => (s.snapshot.id = "jinysnimekaaaaaaaaaa"),
    "another document": (s) => (s.snapshot.documentId = "jinydokumentaaaaaaaa"),
    "another time": (s) => (s.time = "2027-01-15T09:00:01.000Z"),
    "another producer": (s) => (s.version = "1.1.6"),
    "a lost price": (s) => s.priceSources.shift(),
    "a lost node": (s, r) => delete s.nodes[r.evidence.find((e) => e.nodeId).nodeId],
  };
  for (const [name, change] of Object.entries(cases)) {
    const [s, r] = [structuredClone(source), report()];
    change(s, r);
    assert.throws(() => pair(s, r), { code: "INCONSISTENT_RESULT" }, name);
  }
  const changed = {
    "an orphan evidence": (r) => r.results[0].evidenceIds.push("e99999"),
    "an evidence of another snapshot": (r) => (r.evidence[0].snapshotId = "x"),
    "a price of another place": (r) => (r.visiblePrices[0].sourceId = r.visiblePrices[1].sourceId),
    "an unknown comparison": (r) => (r.visiblePrices[0].comparisons[0].resultId = "r99999"),
  };
  for (const [name, change] of Object.entries(changed)) {
    const r = report();
    change(r);
    assert.throws(() => pair(source, r), { code: "INCONSISTENT_RESULT" }, name);
  }
  assert.throws(() => pair(source, { ...source, results: [] }), { code: "UNSUPPORTED_REPORT" });
  assert.throws(() => pair(source, analyze({ inputVersion: "1.0", snapshot: { ...source, url: "https://example.com/" } })), { code: "UNSUPPORTED_INPUT" });
});
test("a state cannot say one thing and carry another", () => {
  const { data } = stored.done;
  assert.throws(() => makeState({ status: "loading", data }));
  assert.throws(() => makeState({ status: "stale", data }));
  assert.throws(() => makeState({ status: "done", reason: "TIMEOUT", data }));
  assert.equal(makeState({ status: "done", data }).display, "unconfirmed");
  assert.equal(makeState({ status: "stale", reason: "CONTENT_CHANGED", data, freshness: {} }).display, "outdated");
});
test("the sample inspector has the calls of the real one", async () => {
  const inspector = createInspector({ load: "done", delay: 5 });
  const seen = [];
  const leave = inspector.subscribe((s) => seen.push([s.status, s.requestId]));
  await Promise.all([inspector.start(), inspector.refresh()]);
  await inspector.show("stale-content");
  leave();
  await inspector.refresh();
  inspector.stop();
  assert.deepEqual(seen, [["loading", 2], ["done", 2], ["stale", 3]]);
  obeys(inspector.getState(), "sample");
});

// The mistakes of a future producer that the review #19 (I1) let in on purpose.
test("a report whose links contradict each other is refused", async () => {
  const snapshot = await json(new URL("./fixture.json", import.meta.url));
  const report = analyze({ inputVersion: "1.0", snapshot });
  buildData(snapshot, report);
  const priced = (r) => r.visiblePrices.filter((v) => v.comparisons.some((c) => c.resultId));
  for (const [name, spoil] of Object.entries({
    "amount of another price": (s, r) => (r.visiblePrices[0].amount = r.visiblePrices[1].amount),
    "node of another price": (s, r) => (r.evidence.find((e) => e.occurrenceId === s.priceSources[0].occurrenceId).nodeId = s.priceSources[1].nodeId),
    "result of another price": (s, r) => (priced(r)[0].comparisons[0].resultId = priced(r)[1].comparisons[0].resultId),
    "another status": (s, r) => (priced(r)[0].comparisons[0].status = "PASS"),
    "another declared amount": (s, r) => (priced(r)[0].comparisons[0].declared = "1"),
    "verdict without a finding": (s, r) => delete priced(r)[0].comparisons[0].resultId,
    "unknown offer": (s, r) => (priced(r)[0].comparisons[0].offerId = "sd:99999"),
    "finding twice": (s, r) => r.results.push({ ...r.results[0], status: "FAIL" }),
    "evidence twice": (s, r) => r.evidence.push({ ...r.evidence[0] }),
    "orphan in a section": (s, r) => r.sections.metadata.push("r90000"),
    "a collection is missing": (s) => delete s.links,
    "another Analyzer": (s, r) => (r.analyzerVersion = "0.1.0"),
  })) {
    const [s, r] = [structuredClone(snapshot), structuredClone(report)];
    spoil(s, r);
    assert.throws(() => buildData(s, r), (e) => ["INCONSISTENT_RESULT", "UNSUPPORTED_REPORT"].includes(e.code), name);
  }
});

// Both were refused by mistake while the checks above were written.
test("microdata, RDFa and the labels of a link with an image are not a contradiction", async () => {
  const browser = await launch();
  const page = await browser.newPage();
  await page.route(/^https?:/, (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `<!doctype html><html lang=cs><title>Atlas</title><h1>Atlas</h1>
        <a href="/a"><img src="/a.png" alt="Atlas Alfa"><span>Více</span></a>
        <div itemscope itemtype="https://schema.org/Product"><span itemprop=name>Alfa</span>
          <div itemprop=offers itemscope itemtype="https://schema.org/Offer"><b itemprop=price>317</b><meta itemprop=priceCurrency content=CZK></div></div>
        <div vocab="https://schema.org/" typeof=Product><span property=name>Beta</span></div>`,
    }),
  );
  await page.goto("https://www.o2.cz/osobni/mikrodata");
  const snapshot = await page.evaluate(await readFile(new URL("../../extension/collect.js", import.meta.url), "utf8"));
  await browser.close();
  const report = analyze({ inputVersion: "1.0", snapshot });
  assert.ok(report.evidence.some((e) => e.field === "evidence" && e.nodeId !== snapshot.blocks.find((b) => b.occurrenceId === e.occurrenceId).nodeId));
  assert.ok(report.evidence.some((e) => e.field === "labels"));
  buildData(snapshot, report);
});
