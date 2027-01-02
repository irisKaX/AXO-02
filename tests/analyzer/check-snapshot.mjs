// Called from analyzer_snapshot.py. Only aggregate counts go to stdout.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { evidenceIndex } from "../../src/analyzer/evidence.js";
import { prepareValidity, checkValidity } from "../../src/analyzer/validity.js";
import { reReview } from "./re-review.mjs";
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
  if (name !== "HBO-source")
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
    AMOUNT: 14,
    CURRENCY: 14,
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
  assert.equal(new Set(offers.map((o) => o.context.sourceId)).size, 14);
  assert.equal(offers.filter((o) => o.context.resolution === "paired-discounts").length, 12);
  const validity = select("VALIDITY.MATCH"),
    clock = select("VALIDITY.ACTIVE");
  assert.equal(validity.length, 7);
  assert.equal(clock.length, 7);
  const expectedPaths = new Set();
  for (const [i, p] of JSON.parse(
    raw.blocks.find((b) => b.occurrenceId === block.occurrenceId).raw,
  ).hasVariant.entries()) {
    for (const [j, o] of p.offers.entries())
      if (o.validThrough) expectedPaths.add("/hasVariant/" + i + "/offers/" + j + "/validThrough");
  }
  for (const item of validity) {
    assert.equal(item.status, "UNKNOWN");
    assert.equal(item.reasonCode, "DIFFERENT_TIME_CONDITION");
    assert.equal(item.actual.normalized, "2026-04-30");
    const refs = item.context.references;
    assert.ok(
      refs.some(
        (t) =>
          t.kind === "activation" && t.eligibility === "eligible" && t.normalized === "2026-12-27",
      ),
    );
    assert.ok(
      refs.some(
        (t) => t.eligibility === "eligible" && t.reason === "MISSING_YEAR" && !t.normalized,
      ),
    );
    assert.ok(refs.some((t) => t.eligibility === "metadata" && t.normalized === "2026-12-27"));
    const faq = refs.find(
      (t) =>
        t.eligibility !== "metadata" &&
        raw.visible.some(
          (r) =>
            r.areas.answer &&
            r.occurrenceId === report.evidence.find((e) => e.id === t.evidenceId)?.occurrenceId,
        ),
    );
    assert.equal(faq?.eligibility, name === "HBO-open" ? "eligible" : "excluded");
    const path = report.evidence.find((e) => e.id === item.actual.evidenceIds[0]).pointer;
    assert.ok(expectedPaths.delete(path));
    const timer = clock.find((r) => r.offerId === item.offerId);
    assert.ok(timer.evidenceIds.includes(item.actual.evidenceIds[0]));
    assert.equal(timer.expected.original, raw.time);
    assert.equal(timer.context.sourceId, item.context.sourceId);
    assert.ok(
      offers.some(
        (o) => o.offerId === item.offerId && o.context.sourceId === timer.context.sourceId,
      ),
    );
    for (const r of [timer, item])
      for (const section of ["offers", "structuredData"])
        assert.equal(report.sections[section].filter((id) => id === r.id).length, 1);
  }
  assert.equal(expectedPaths.size, 0);

  // Same-input regression check against the immediately preceding core.
  const audit = name === "HBO-closed" && raw.snapshot.viewport.width === 1048;
  if (process.env.AXO_REVIEW_MODULE) {
    const baseline = await import(pathToFileURL(process.env.AXO_REVIEW_MODULE));
    const before = baseline.analyze(input);
    assert.equal(before.analyzerVersion, "1.0.1");
    assert.deepEqual(offerSummary(before), offerSummary(report));
    assert.deepEqual(before.totals, report.totals);
    if (audit) reReview(input, block.occurrenceId, baseline.analyze, true);
  }
  if (audit) reReview(input, block.occurrenceId, analyze);
  // Optional comparison with an exported, trusted baseline module. Both
  // implementations see this exact same in-memory 1.1.2 transport.
  if (process.env.AXO_BASELINE_MODULE) {
    const baseline = await import(pathToFileURL(process.env.AXO_BASELINE_MODULE));
    const before = baseline.analyze(input);
    const amounts = before.results.filter((r) => r.ruleId === "OFFER.AMOUNT");
    assert.equal(amounts.length, 14);
    for (const old of amounts) {
      const path = before.evidence.find((e) => e.id === old.actual.evidenceIds[0]).pointer;
      const next = offers.find(
        (x) => report.evidence.find((e) => e.id === x.actual.evidenceIds[0]).pointer === path,
      );
      assert.equal(
        old.status,
        /^\/hasVariant\/[123]\/offers\/[012]\/price$/.test(path) ? "UNKNOWN" : "PASS",
      );
      if (old.status === "UNKNOWN") {
        assert.equal(old.reasonCode, "AMBIGUOUS_OFFER");
        assert.ok(old.candidateIds.includes(next.context.sourceId));
      } else assert.equal(old.context.sourceId, next.context.sourceId);
    }
    console.log("same snapshot baseline verified", before.totals);
  }
  // Perturb every field individually with no change to the original document.
  if (name === "HBO-closed" && raw.snapshot.viewport.width === 1048) {
    const probe = structuredClone(input);
    probe.snapshot.time = "2026-12-15T12:00:00Z";
    const script = probe.snapshot.blocks.find((b) => b.occurrenceId === block.occurrenceId);
    const originalGroup = JSON.parse(script.raw);
    let priceChanges = 0,
      timeChanges = 0;
    for (const product of originalGroup.hasVariant)
      for (const o of product.offers) {
        const saved = o.price;
        o.price = "12345.67";
        script.raw = JSON.stringify(originalGroup);
        const changed = analyze(probe).results.filter((x) => x.ruleId === "OFFER.AMOUNT");
        const differences = changed.filter((x) => x.status === "FAIL");
        assert.equal(differences.length, 1);
        assert.equal(differences[0].expected.normalized, saved);
        assert.equal(differences[0].actual.normalized, "12345.67");
        assert.equal(changed.filter((x) => x.status === "PASS").length, 13);
        o.price = saved;
        priceChanges++;
        if (!o.validThrough) continue;
        o.validThrough = "2026-12-27";
        script.raw = JSON.stringify(originalGroup);
        const changedTime = analyze(probe);
        assert.deepEqual(offerSummary(changedTime), offerSummary(report));
        assert.equal(changedTime.results.filter((x) => x.reasonCode === "EXPIRED").length, 6);
        assert.equal(
          changedTime.results.filter((x) => x.ruleId === "VALIDITY.ACTIVE" && x.status === "PASS")
            .length,
          1,
        );
        assert.equal(
          changedTime.results.filter((x) => x.ruleId === "VALIDITY.MATCH" && x.status === "UNKNOWN")
            .length,
          7,
        );
        o.validThrough = "2026-04-30";
        timeChanges++;
      }
    assert.equal(priceChanges, 14);
    assert.equal(timeChanges, 7);
    console.log("controlled changes PASS", priceChanges, "prices", timeChanges, "dates");
  }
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
  console.log(name, "report bytes", Buffer.byteLength(JSON.stringify(report)));
  // Run independent component measurements outside of the public, clock-free
  // API. They exclude the final projection and need not sum to elapsed time.
  const phases = ["adapter", "editorial", "graph", "productsAndOffers", "metadata", "validity"];
  function profile() {
    const t = [performance.now()];
    const ctx = context(input);
    ctx.proofs = evidenceIndex(ctx);
    t.push(performance.now());
    editorial(ctx);
    t.push(performance.now());
    const entities = graph(ctx);
    prepareValidity(ctx, entities);
    t.push(performance.now());
    const cards = compareProducts(ctx, entities);
    t.push(performance.now());
    compareMetadata(ctx, cards);
    t.push(performance.now());
    checkValidity(ctx, entities);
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

// Separate runs on a shared host can be noisy. Alternate the order of the
// two trusted modules over the same in-memory input and exclude warm-up.
if (process.argv.includes("--measure") && process.env.AXO_REVIEW_MODULE) {
  const { analyze: previous } = await import(pathToFileURL(process.env.AXO_REVIEW_MODULE));
  const versions = [previous, analyze];
  const samples = [[], []];
  const before = previous(input);
  assert.equal(before.analyzerVersion, "1.0.1");
  assert.deepEqual(before.totals, report.totals);
  global.gc();
  for (let i = 0; i < 24; i++) {
    for (const index of i % 2 ? [1, 0] : [0, 1]) {
      const start = performance.now();
      versions[index](input);
      const time = performance.now() - start;
      if (i >= 4) samples[index].push(time);
    }
  }
  const metrics = samples.map((list) => {
    list.sort((a, b) => a - b);
    return { median: ((list[9] + list[10]) / 2).toFixed(2), p95: list[18].toFixed(2) };
  });
  assert.equal(JSON.stringify(raw), original, "benchmark input changed");
  console.log(name, "alternating ms", JSON.stringify({ before: metrics[0], after: metrics[1] }));
}
