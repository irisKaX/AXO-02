// Called from analyzer_snapshot.py. Only aggregate counts go to stdout.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyze } from "../../src/analyzer/index.js";
import { context } from "../../src/analyzer/report.js";
import { editorial } from "../../src/analyzer/editorial.js";
import { graph } from "../../src/analyzer/graph.js";
import { compareProducts } from "../../src/analyzer/products.js";
import { compareMetadata } from "../../src/analyzer/metadata.js";

const raw = JSON.parse(readFileSync(0, "utf8"));
const input = { inputVersion: "1.0", snapshot: raw };
const name = process.argv[2];
const original = JSON.stringify(raw);
const report = analyze(input);
assert.ok(original === JSON.stringify(raw), "transport must remain unchanged");
assert.equal(report.snapshotId, raw.snapshot.id);
const ids = new Set(report.evidence.map((e) => e.id));
for (const item of [...report.results, ...report.claims, ...report.relations]) {
  assert.ok(
    item.evidenceIds.length && item.evidenceIds.every((id) => ids.has(id)),
    "missing evidence",
  );
}
const select = (rule) => report.results.filter((r) => r.ruleId === rule);
if (name === "synthetic") {
  assert.equal(select("H1.PRESENT")[0].status, "FAIL");
  assert.ok(select("META.UNIQUE").every((r) => r.status === "FAIL"));
  assert.ok(select("IMG.ALT_ATTRIBUTE").some((r) => r.status === "FAIL"));
  assert.ok(report.diagnostics.some((d) => d.code === "INVALID_JSON_OMITTED"));
  assert.ok(report.entities.some((e) => e.kind === "Offer"));
  assert.ok(!JSON.stringify(report).includes("SECRET"));
}
if (name.startsWith("table-")) {
  const count = Number(name.split("-")[1]);
  const amounts = select("OFFER.AMOUNT");
  assert.equal(amounts.length, count);
  assert.equal(amounts.filter((r) => r.status === "PASS").length, count - 1);
  const mismatch = amounts.filter((r) => r.status === "FAIL");
  assert.equal(mismatch.length, 1);
  assert.equal(mismatch[0].context.productName, "Plan " + (count - 1));
  assert.equal(mismatch[0].expected.normalized, String(count));
  assert.equal(mismatch[0].actual.normalized, String(count + 1));
}
if (name.startsWith("HBO")) {
  assert.equal(report.diagnostics.length, 0);
  assert.equal(select("H1.PRESENT")[0].status, "PASS");
  assert.equal(select("META.PRESENT").filter((x) => x.status === "PASS").length, 2);
  assert.equal(select("IMG.ALT_ATTRIBUTE").filter((r) => r.status === "PASS").length, 192);
  assert.equal(select("PRODUCT.IDENTITY").filter((x) => x.status === "PASS").length, 4);
  assert.equal(report.entities.filter((e) => e.kind === "Offer").length, 14);
  assert.equal(
    raw.visible.filter((r) => r.areas.answer && r.visibility.collapsed).length,
    name === "HBO-closed" ? 67 : 0,
  );
  assert.equal(report.entities.filter((e) => e.kind === "PropertyValue").length, 55);
  const rows = report.claims.filter(
    (c) => c.sourceKind === "html" && c.propertyKey === "price" && c.context.boxId,
  );
  assert.equal(rows.length, 14);
  assert.equal(new Set(rows.map((c) => c.context.boxId)).size, 7);
  assert.equal(new Set(rows.map((c) => c.context.cardId)).size, 4);
  assert.equal(
    new Set(rows.filter((c) => c.value.normalized === "399").map((c) => c.context.cardId)).size,
    2,
  );
  assert.ok(rows.every((c) => c.value.normalized !== "0"));
  const channel = (r) => r.ruleId === "PROPERTY.MATCH" && r.propertyKey === "channels.total";
  const totals = report.results.filter(channel);
  assert.equal(totals.length, 4);
  assert.ok(totals.every((r) => r.status === "PASS"));
  assert.deepEqual(totals.map((r) => r.actual.normalized).sort(), ["106", "110", "156", "69"]);
  assert.equal(
    report.results.filter((r) => r.status === "FAIL" && r.severity === "error").length,
    0,
  );
  const altered = structuredClone(input);
  const block = altered.snapshot.blocks.find(
    (b) => b.kind === "JSON-LD" && JSON.parse(b.raw)["@type"] === "ProductGroup",
  );
  const group = JSON.parse(block.raw);
  const variant = group.hasVariant.find((t) => t.name.includes("Extra Zábava"));
  const prop = variant.additionalProperty.find((v) => v.name === "Počet kanálů");
  assert.ok(prop.value.includes("110"));
  prop.value = prop.value.replace("110", "108");
  group.hasVariant.reverse();
  for (const product of group.hasVariant) {
    product.offers.reverse();
    product.additionalProperty.reverse();
  }
  block.raw = JSON.stringify(group);
  const after = analyze(altered);
  const mismatches = after.results.filter((r) => channel(r) && r.status === "FAIL");
  assert.equal(mismatches.length, 1);
  assert.equal(mismatches[0].expected.normalized, "110");
  assert.equal(mismatches[0].actual.normalized, "108");
  const offerSummary = (d) =>
    d.results
      .filter((r) => r.ruleId.startsWith("OFFER."))
      .map((r) => [r.ruleId, r.status, r.context.sourceId, r.actual.normalized].join(":"))
      .sort();
  assert.ok(
    JSON.stringify(offerSummary(report)) === JSON.stringify(offerSummary(after)),
    "offers changed on permutation",
  );
  for (const [axis, pass] of Object.entries({
    AMOUNT: 5,
    CURRENCY: 5,
    ROLE: 3,
    PERIOD: 4,
    CONDITIONS: 0,
  })) {
    const results = select("OFFER." + axis);
    assert.equal(results.length, 14);
    assert.equal(results.filter((x) => x.status === "PASS").length, pass);
    assert.equal(results.filter((x) => x.status === "UNKNOWN").length, 14 - pass);
  }
  const offers = select("OFFER.AMOUNT");
  console.log(
    name,
    raw.snapshot.viewport.width,
    "channels 4/4 + one controlled mismatch",
    "offer amounts",
    Object.fromEntries(
      ["PASS", "FAIL", "UNKNOWN", "NOT_APPLICABLE"].map((s) => [
        s,
        offers.filter((x) => x.status === s).length,
      ]),
    ),
  );
}
console.log(name, "PASS", report.totals);
if (process.argv.includes("--measure")) {
  // Run independent component measurements outside of the public, clock-free
  // API. They exclude the final projection and need not sum to elapsed time.
  const phases = ["adapter", "editorial", "graph", "productsAndOffers", "metadata"];
  function profile() {
    const t = [performance.now()];
    const ctx = context(input);
    t.push(performance.now());
    editorial(ctx);
    t.push(performance.now());
    const entities = graph(ctx);
    t.push(performance.now());
    const cards = compareProducts(ctx, entities);
    t.push(performance.now());
    compareMetadata(ctx, cards);
    t.push(performance.now());
    return phases.map((_, i) => t[i + 1] - t[i]);
  }
  for (let i = 0; i < 3; i++) profile();
  const runs = Array.from({ length: 20 }, profile);
  const median = (values) => {
    values.sort((a, b) => a - b);
    return ((values[9] + values[10]) / 2).toFixed(2);
  };
  console.log(
    name,
    "phase medians ms",
    phases.map((key, i) => key + "=" + median(runs.map((r) => r[i]))).join(" "),
  );
  for (let i = 0; i < 3; i++) analyze(input);
  global.gc();
  const heap = process.memoryUsage().heapUsed;
  const times = [];
  for (let i = 0; i < 20; i++) {
    const start = performance.now();
    analyze(input);
    times.push(performance.now() - start);
  }
  global.gc();
  console.log(
    name,
    "ms median",
    median(times),
    "p95",
    times[18].toFixed(2),
    "heap delta after GC KiB",
    Math.round((process.memoryUsage().heapUsed - heap) / 1024),
  );
}
