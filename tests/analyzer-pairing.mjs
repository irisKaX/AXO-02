import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/analyzer/index.js";
import { snapshot } from "./analyzer/fixture.mjs";

// Exercise the public transport. Each source owns one rendered text fragment.
// Prices are deliberately reused across different modes.
function html(id, label, amount, visibility) {
  return {
    nodeId: id,
    occurrenceId: "priceSources:" + id,
    raw: amount + " Kč",
    amount: String(amount),
    currency: "CZK",
    via: "textNode",
    contextStatus: "known",
    visibility,
    offer: {
      cardId: "card",
      headingId: "heading",
      name: "Tarif",
      nameStatus: "known",
      role: "unknown",
    },
    text: label + " " + amount + " Kč",
  };
}
const offer = (name, price) => ({ "@type": "Offer", name, price, priceCurrency: "CZK" });

function analyzePrice(sources, offers, extra = {}) {
  const areas = { product: "card", main: "body" };
  const product = { "@type": "Product", name: "Tarif", offers };
  const data = snapshot({
    nodes: { card: { tag: "article", parentId: "body" } },
    headings: [{ level: 1, text: "Tarif", nodeId: "heading", areas }],
    priceSources: sources.map(({ text, ...row }) => ({ ...row, areas })),
    visible: sources.map((s) => ({
      nodeId: s.nodeId,
      value: s.text,
      areas,
      visibility: s.visibility,
      headingId: "heading",
      priceRefs: [{ sourceId: s.occurrenceId, relation: "own" }],
    })),
    blocks: [
      { kind: "JSON-LD", raw: JSON.stringify({ "@context": "https://schema.org", ...product }) },
    ],
    ...extra,
  });
  const result = analyze({ inputVersion: "1.0", snapshot: data });
  const checks = (rule) => result.results.filter((r) => r.ruleId === "OFFER." + rule);
  const amounts = checks("AMOUNT");
  for (const row of amounts) {
    for (const section of ["offers", "structuredData"])
      assert.equal(result.sections[section].filter((id) => id === row.id).length, 1);
    assert.ok(row.evidenceIds.every((id) => result.evidence.some((e) => e.id === id)));
  }
  assert.equal(new Set(result.results.map((r) => r.id)).size, result.results.length);
  assert.equal(
    Object.values(result.totals).reduce((a, b) => a + b),
    result.results.length,
  );
  return { ...result, amounts, conditions: checks("CONDITIONS") };
}

for (const brand of ["O2", "O₂"]) {
  const without = "Bez " + brand + " Spolu",
    withBundle = "V " + brand + " Spolu";
  for (const [left, right] of [
    [without, withBundle],
    [withBundle, without],
  ]) {
    for (const price of [199, 299])
      test(left + " 199 vs " + right + " " + price + " cannot be the same price context", () => {
        const { amounts, conditions } = analyzePrice([html("a", left, 199)], [offer(right, price)]);
        assert.deepEqual(
          {
            amount: amounts.map((r) => r.status),
            conditions: conditions.some((r) => r.status === "PASS"),
          },
          { amount: ["UNKNOWN"], conditions: false },
        );
        assert.equal(conditions.length, 1);
        assert.notEqual(conditions[0].status, "PASS");
      });
  }
}

test("opposite modes on one card pair independently of order and equal numeric values", () => {
  const sources = [html("a", "Bez O₂ Spolu", 199), html("b", "V O2 Spolu", 199)];
  for (const price of [199, 299]) {
    const offers = [offer("v O₂ Spolu", 199), offer("BEZ O2 Spolu", price)];
    for (const rows of [sources, [...sources].reverse()])
      for (const list of [offers, [...offers].reverse()]) {
        const { amounts } = analyzePrice(rows, list);
        assert.equal(amounts.length, 2);
        assert.equal(amounts.find((r) => r.context.sourceId === "priceSources:b")?.status, "PASS");
        const single = amounts.find((r) => r.context.sourceId === "priceSources:a");
        assert.equal(single?.status, price === 199 ? "PASS" : "FAIL");
        assert.equal(single.expected.normalized, "199");
        assert.equal(single.actual.normalized, String(price));
        assert.equal(amounts.filter((r) => r.status === "FAIL").length, price === 199 ? 0 : 1);
      }
  }
});

const bundle = html("b", "V O₂ Spolu", 199);
const solo = html("s", "Samostatně", 299);
const bundled = offer("V O2 Spolu", 199);

test("one absent declaration is explicit and evidenced alongside the matched offer", () => {
  for (const sources of [
    [bundle, solo],
    [solo, bundle],
  ]) {
    const { amounts, evidence } = analyzePrice(sources, [bundled]);
    assert.deepEqual(amounts.map((r) => r.status).sort(), ["PASS", "UNKNOWN"]);
    const matched = amounts.find((r) => r.status === "PASS");
    assert.equal(matched.expected.normalized, "199");
    assert.equal(matched.actual.normalized, "199");
    const missing = amounts.find((r) => r.reasonCode === "MISSING_OFFER");
    assert.equal(missing?.expected.normalized, "299");
    assert.equal(missing.actual.state, "absent");
    assert.equal(missing.productId, matched.productId);
    assert.equal(missing.context.productName, "Tarif");
    assert.equal(missing.context.mode, "standalone");
    assert.ok(
      evidence.some(
        (e) => missing.expected.evidenceIds.includes(e.id) && e.occurrenceId === solo.occurrenceId,
      ),
    );
    assert.ok(evidence.some((e) => missing.evidenceIds.includes(e.id) && e.excerpt === solo.text));
  }
});

test("adding the second declaration removes the missing finding", () => {
  const { amounts } = analyzePrice([solo, bundle], [offer("samostatně", 299), bundled]);
  assert.deepEqual(
    amounts.map((r) => r.status),
    ["PASS", "PASS"],
  );
});

test("hidden, partial, unresolved and ambiguous cases never prove a missing declaration", () => {
  for (const result of [
    analyzePrice([bundle, { ...solo, visibility: { hidden: true } }], [bundled]),
    analyzePrice([bundle, solo], [bundled], {
      errors: [{ stage: "markup", message: "TypeError", nodeId: "heading" }],
    }),
    analyzePrice([bundle, solo], [bundled, { "@id": "#unresolved" }]),
    analyzePrice([bundle, solo], [bundled, offer("Tarif", 299)]),
    analyzePrice([bundle, solo], [offer("Tarif", 199)]),
    analyzePrice([bundle, html("s", "V O₂ Spolu i bez O₂ Spolu", 299)], [bundled]),
  ]) {
    assert.ok(!result.amounts.some((r) => r.reasonCode === "MISSING_OFFER" || r.status === "FAIL"));
  }
});

test("no declarations produce only one missing finding per distinguishable visible price", () => {
  const result = analyzePrice([bundle, solo], []);
  const missing = result.results.filter((r) => r.reasonCode === "MISSING_OFFER");
  assert.deepEqual(missing.map((r) => r.context.mode).sort(), ["o2-spolu", "standalone"]);
  assert.ok(missing.every((r) => r.ruleId === "OFFER.AMOUNT" && r.actual.state === "absent"));
});

test("incomplete text coverage or a missing mode cannot establish absence", () => {
  // Omit a usable mode on one side, then exercise a genuinely failed collection.
  const unlabelled = analyzePrice([bundle, html("s", "Cena", 299)], [bundled]);
  const partial = analyzePrice([bundle, solo], [bundled], {
    errors: [{ stage: "collect", nodeId: "s", message: "TypeError" }],
  });
  for (const result of [unlabelled, partial]) {
    const second = result.amounts.find((r) => r.context.sourceId === "priceSources:s");
    assert.equal(second?.status, "UNKNOWN");
    assert.equal(second.actual.state, "unavailable");
    assert.notEqual(second.reasonCode, "MISSING_OFFER");
  }
});
