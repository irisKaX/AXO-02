// Does the evaluation itself notice what it must notice? Deliberate damage to
// the page or to the report, judged by the same code as the real runs.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { CASES } from "./cases.mjs";
import { collect, launch, openFixture } from "./lib/browser.mjs";
import { ROOT, analyzeSnapshot, loadAnalyzer, loadCollector } from "./lib/candidate.mjs";
import { classify, compareRows, evaluate, ratio, summarize } from "./lib/evaluate.mjs";
import { probe } from "./lib/probe.mjs";
import { loadPages } from "./lib/reference.mjs";
import { renderMarkdown, uniqueOffers } from "./lib/render.mjs";

const BASE = process.env.AXO_REFERENCE_BASE ?? "git:0745cf2418ae9b0798190bdc8e7e9548221633e1";
const item = CASES.find((c) => c.page === "control-campaign");
const target = "control-campaign.bezna";
let browser, collector, analyzer, snapshot, report;

async function open(html, run) {
  const opened = await openFixture(browser, "desktop", html, "/osobni/reference/selftest");
  try {
    return await run(opened.page);
  } finally {
    await opened.context.close();
  }
}
const rowOf = (result, id = target) => result.rows.find((row) => row.id === id);

before(async () => {
  browser = await launch();
  collector = await loadCollector(BASE);
  analyzer = await loadAnalyzer(BASE);
  snapshot = await open(item.html, (page) => collect(page, collector.script));
  report = analyzeSnapshot(analyzer, snapshot);
});
after(() => browser?.close());

test("undamaged control is fully correct", () => {
  const summary = summarize(evaluate(item, "offline", snapshot, report).rows);
  assert.deepEqual(summary.coverage, { numerator: 5, denominator: 5 });
  assert.equal(summary.falseMatch + summary.falseError + summary.duplicates, 0);
});

test("a changed price is reported as a changed page, or as a false error without the probe", async () => {
  const html = item.html.replace('"price":"600"', '"price":"590"');
  assert.notEqual(html, item.html);
  const [probes, changed] = await open(html, async (page) => [
    await probe(page, item, item.claims),
    await collect(page, collector.script),
  ]);
  const next = analyzeSnapshot(analyzer, changed);
  assert.equal(rowOf(evaluate(item, "offline", changed, next, probes)).outcome, "pageChanged");
  assert.equal(rowOf(evaluate(item, "offline", changed, next)).outcome, "falseError");
});

test("a changed visible price is noticed by the probe", async () => {
  const probes = await open(item.html.replace("600 Kč</s>", "610 Kč</s>"), (page) =>
    probe(page, item, item.claims),
  );
  assert.deepEqual(
    probes.filter((p) => !p.html).map((p) => p.id),
    [target],
  );
});

test("a dropped pair stays in the denominator", () => {
  const amount = rowOf(evaluate(item, "offline", snapshot, report));
  assert.equal(amount.outcome, "correct");
  const offer = report.entities.find(
    (e) => e.kind === "Offer" && e.fields.name[0].value.endsWith("– běžná cena"),
  );
  const damaged = {
    ...report,
    results: report.results.filter((r) => !(r.ruleId === "OFFER.AMOUNT" && r.offerId === offer.id)),
  };
  const result = evaluate(item, "offline", snapshot, damaged);
  assert.equal(rowOf(result).outcome, "omitted");
  assert.deepEqual(summarize(result.rows).coverage, { numerator: 4, denominator: 5 });
});

test("a duplicated result is counted", () => {
  const extra = report.results.find((r) => r.ruleId === "OFFER.AMOUNT" && r.expected.normalized === "600");
  const damaged = { ...report, results: [...report.results, { ...extra, id: "copy" }] };
  assert.equal(rowOf(evaluate(item, "offline", snapshot, damaged)).duplicates, 1);
});

test("PASS reached from other values is a false match", () => {
  const damaged = structuredClone(report);
  const result = damaged.results.find((r) => r.ruleId === "OFFER.AMOUNT" && r.expected.normalized === "600");
  result.expected.normalized = result.actual.normalized = "400";
  assert.equal(rowOf(evaluate(item, "offline", snapshot, damaged)).outcome, "falseMatch");
});

test("an empty report is zero coverage and never 100 %", () => {
  const rejected = analyzeSnapshot(analyzer, { ...snapshot, version: "9.9.9" });
  const result = evaluate(item, "offline", snapshot, rejected);
  const summary = summarize(result.rows);
  assert.equal(result.unsupported, true);
  assert.deepEqual(summary.coverage, { numerator: 0, denominator: 5 });
  assert.equal(ratio(summary.precision), "nepoužitelné (0/0)");
  // The explicit version alias is the only way to measure such a Collector.
  assert.equal(
    analyzeSnapshot(analyzer, { ...snapshot, version: "9.9.9" }, "1.1.2").results.length,
    report.results.length,
  );
});

test("outcomes follow the reference, not the status alone", () => {
  assert.equal(classify("mismatch", "PASS"), "falseMatch");
  assert.equal(classify("mismatch", "FAIL"), "correct");
  assert.equal(classify("uncertain", "UNKNOWN"), "justifiedUnknown");
  assert.equal(classify("uncertain", null), "silent");
  assert.equal(classify("uncertain", "FAIL"), "falseError");
  assert.equal(classify("missing", "UNKNOWN", "MISSING_OFFER"), "correct");
  assert.equal(classify("missing", "UNKNOWN", "AMBIGUOUS_OFFER"), "needlessUnknown");
  assert.equal(classify("not-applicable", "NOT_APPLICABLE"), "notApplicable");
});

test("comparison lists new errors, fixes and losses by ID even when totals agree", () => {
  const row = (id, outcome) => ({ id, outcome, duplicates: 0 });
  const change = compareRows(
    [row("a", "correct"), row("b", "omitted"), row("c", "correct")],
    [row("a", "omitted"), row("b", "correct"), row("c", "falseError")],
  );
  assert.deepEqual(
    [change.lost, change.fixed, change.newErrors].map((list) => list.map((x) => x.id)),
    [["a"], ["b"], ["c"]],
  );
});

test("a documented change hides neither another reason nor a false result", () => {
  const known = [{ id: "a", reasonCode: "PAST_PRICE" }];
  const run = (outcome, reasonCode, id = "a") => compareRows([{ id, outcome: "correct" }], [{ id, outcome, reasonCode }], known);
  assert.equal(run("needlessUnknown", "PAST_PRICE").documented.length, 1);
  assert.equal(run("needlessUnknown", "OTHER").lost.length, 1);
  assert.equal(run("needlessUnknown", "PAST_PRICE", "b").lost.length, 1);
  assert.equal(run("falseError", "PAST_PRICE").newErrors.length, 1);
});

test("a tool failure is separate from AXO results", () => {
  const candidate = { name: "x", collector: { version: "1" }, analyzer: { version: "1" } };
  const markdown = renderMarkdown({
    mode: "offline",
    startedAt: "",
    tool: {},
    candidates: [candidate],
    runs: [{ page: "broken", toolError: "HTTP 503" }],
  });
  assert.match(markdown, /Selhání nástroje nebo načtení[\s\S]*HTTP 503/);
});

test("every stored page reference is valid and holds out at least one page", async () => {
  const pages = await loadPages(new URL("./pages/", import.meta.url));
  assert.ok(pages.length >= 15);
  assert.ok(pages.some((page) => page.holdout));
  assert.ok(ROOT);
});

test("the same tariff offer on two pages counts as one offer with the worse outcome", () => {
  const row = (id, offerKey, outcome) => ({
    id,
    kind: "amount",
    offerKey,
    outcome,
    expected: "match",
    duplicates: 0,
  });
  const offers = uniqueOffers([
    row("a.x", "Tarif · běžná cena", "correct"),
    row("b.x", "Tarif · běžná cena", "omitted"),
    row("a.y", "Tarif · cena v balíčku", "correct"),
  ]);
  assert.deepEqual(
    offers.map((o) => [o.shown, o.outcome]),
    [
      [2, "omitted"],
      [1, "correct"],
    ],
  );
  assert.deepEqual(summarize(offers).coverage, { numerator: 1, denominator: 2 });
});

test("strict measurement binds money to the card, currency and evidence", () => {
  for (const change of [
    (s, r, p) => (p.currency = "EUR"),
    (s, r, p) => (p.areas.product = "neighbour"),
    (s, r, p) => (p.amount = "601"),
    (s, r, p) => {
      s.priceSources.push({ ...p, occurrenceId: "other", areas: { product: "neighbour" } });
      p.amount = "601";
    },
    (s, r, p, x) => (x.actual.evidenceIds = []),
    (s, r, p, x) => (x.context.sourceId = "priceSources:2"),
    (s, r, p, x) => (x.expected.normalized = null),
    (s, r, p, x) => r.results.push({ ...x, id: "other", status: "FAIL" }),
    (s, r, p, x) => (r.entities.find((e) => e.id === x.offerId).fields.priceCurrency[0].value = "EUR"),
  ]) {
    const s = structuredClone(snapshot),
      r = structuredClone(report);
    change(
      s,
      r,
      s.priceSources[0],
      r.results.find((x) => x.ruleId === "OFFER.AMOUNT"),
    );
    assert.notEqual(rowOf(evaluate(item, "offline", s, r)).outcome, "correct", String(change));
  }
});
test("one result cannot satisfy two claims and uncertainty cannot replace coverage", () => {
  const alt = { ...item, claims: [...item.claims, { ...item.claims[0], id: "second" }] };
  const check = (r) => summarize(evaluate(alt, "offline", snapshot, r).rows);
  assert.ok(check(report).correct < 6);
  assert.equal(
    check({ ...report, results: report.results.map((x) => ({ ...x, status: "UNKNOWN" })) }).correct,
    0,
  );
  assert.notEqual(classify("uncertain", "NOT_APPLICABLE"), "justifiedUnknown");
});
test("equal amounts with swapped card ownership and altered SD are caught", () => {
  const s = structuredClone(snapshot);
  const p = s.priceSources[0],
    q = s.priceSources[1];
  q.amount = p.amount;
  q.areas.product = "other";
  [p.areas.product, q.areas.product] = [q.areas.product, p.areas.product];
  assert.equal(rowOf(evaluate(item, "offline", s, report)).outcome, "falseMatch");
  const other = structuredClone(snapshot);
  const block = other.blocks.find((b) => b.kind === "JSON-LD");
  block.raw = block.raw.replace('"priceCurrency":"CZK"', '"priceCurrency":"EUR"');
  assert.equal(rowOf(evaluate(item, "offline", other, report)).outcome, "falseMatch");
});
