import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/analyzer/index.js";
import { snapshot } from "./analyzer/fixture.mjs";

const sources = ["title", "description", "Product.description", "additionalProperty"];
const total = (n) => n + " televizních kanálů celkem";
const family = "Obraz",
  variant = "Rodinná televize";
function inspect(html, declaration, source, options = {}) {
  const name = options.name ?? variant;
  const product = { "@type": "Product", name };
  const meta = [];
  if (source === "Product.description") product.description = declaration;
  else if (source === "additionalProperty")
    product.additionalProperty = [
      { "@type": "PropertyValue", name: options.label ?? "Počet kanálů", value: declaration },
    ];
  else meta.push({ key: source, value: name + " – " + declaration });
  const areas = { main: "body", product: "card" };
  const scope = { areas, headingId: "heading" };
  const nodes = { card: { tag: "article", parentId: "body" } };
  const visible = (typeof html === "string" ? [{ value: html }] : html).map(
    ({ parentId = "card", ...data }, i) => {
      const nodeId = "text" + (i + 1);
      nodes[nodeId] = { tag: "span", parentId };
      return { ...scope, nodeId, ...data };
    },
  );
  const raw = snapshot({
    nodes,
    meta,
    headings: [
      { level: 1, text: family },
      { level: 2, text: name, areas, nodeId: "heading" },
    ],
    visible,
    blocks: [
      {
        kind: "JSON-LD",
        raw: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "ProductGroup",
          hasVariant: [product],
        }),
      },
    ],
  });
  const report = analyze({ inputVersion: "1.0", snapshot: raw });
  const rule = meta.length ? "META.MATCH" : "PROPERTY.MATCH";
  const checks = report.results.filter(
    (r) => r.ruleId === rule && r.propertyKey?.startsWith("channels."),
  );
  for (const item of checks) {
    assert.ok(item.reasonCode && item.explanation && item.evidenceIds.length);
    assert.ok(item.evidenceIds.every((id) => report.evidence.some((e) => e.id === id)));
  }
  return checks;
}

function uncertain(rows) {
  return (
    rows.some((r) => r.status === "UNKNOWN") &&
    !rows.some((r) => r.status === "PASS" || r.status === "FAIL")
  );
}
function decisive(rows, key, expected, actual) {
  const findings = rows.filter((r) => r.propertyKey === key);
  assert.equal(findings.length, 1, key);
  const [r] = findings;
  assert.equal(r.status, expected === actual ? "PASS" : "FAIL", key + " " + r.reasonCode);
  assert.equal(r.expected.normalized, String(expected));
  assert.equal(r.actual.normalized, String(actual));
  assert.ok(r.actual.evidenceIds.length && r.expected.evidenceIds.length);
}

// Aggregate failures across the entire matrix so one error cannot hide the
// opposite direction, a second source or a coincidental numerical match.
for (const phrase of [
  "# kanálů (HD)",
  "# kanálů dostupných v HD",
  "# kanálů s českým dabingem",
  "# kanálů navíc",
  "o # kanálů více",
]) {
  test("Review: total is not comparable to " + phrase, () => {
    const failures = [];
    for (const n of [25, 110])
      for (const source of sources) {
        const altered = phrase.replace("#", n);
        for (const [html, text] of [
          [total(110), altered],
          [altered, total(110)],
        ]) {
          const rows = inspect(html, text, source);
          if (!uncertain(rows)) failures.push([html, text, source, rows.map((r) => r.status)]);
        }
      }
    assert.deepEqual(failures, []);
  });
}

test("Unclassified restrictions and changes in either direction are not totals", () => {
  for (const phrase of [
    "17 kanálů určených pouze pro školy",
    "17 kanálů bez reklam",
    "17 kanálů (pouze pro předplatitele)",
    "17 kanálů s možností nahrávání",
    "17 kanálů vysílaných ve znakovém jazyce",
    "17 kanálů, které mají titulky",
    "Pro klienty z Prahy je dostupných 17 kanálů",
    "V němčině nabízíme 17 kanálů",
    "Přidáváme dalších 17 kanálů",
    "Přibylo 17 kanálů",
    "Nabídka se rozšíří o 17 kanálů",
    "O 17 kanálů méně",
    "17 kanálů ubylo",
    "Vyřadíme 17 kanálů",
    "Přibližně 17 kanálů",
    "17 kanálů (odhadem)",
    "17 kanálů nebo více",
  ])
    for (const source of sources)
      for (const number of [17, 43]) {
        const other = total(number);
        for (const [html, text] of [
          [phrase, other],
          [other, phrase],
        ])
          assert.ok(
            uncertain(inspect(html, text, source, { name: "Vzdušná televize" })),
            phrase + " " + source,
          );
      }
});

test("Scope can be stated before or after a count, in parentheses or by a matching field label", () => {
  for (const source of sources)
    for (const n of [18, 26]) {
      for (const text of [
        "18 kanálů (HD)",
        "V HD je dostupných 18 kanálů",
        "18 kanálů dostupných v rozlišení HD",
        "18 televizních kanálů (v HD)",
      ]) {
        decisive(inspect(text, n + " HD kanálů", source), "channels.hd", 18, n);
        decisive(inspect(n + " HD kanálů", text, source), "channels.hd", n, 18);
      }
      decisive(
        inspect("V rozlišení 4K nabízíme 18 kanálů", n + " kanálů (4K)", source),
        "channels.4k",
        18,
        n,
      );
      decisive(
        inspect("18 kanálů s českým dabingem", n + " kanálů s českým dabingem", source),
        "channels.dubbing.cs",
        18,
        n,
      );
    }
  decisive(
    inspect("18 HD kanálů", 22, "additionalProperty", { label: "Počet kanálů (HD)" }),
    "channels.hd",
    18,
    22,
  );
});

test("A change of the subtotal, total or word order changes only the relevant result", () => {
  const text = (all, hd, reverse) => {
    const facts = [total(all), hd + " kanálů (HD)", "o 9 kanálů více"];
    return (reverse ? facts.reverse() : facts).join(", ");
  };
  for (const source of sources)
    for (const reverse of [false, true])
      for (const [a, b, x, y] of [
        [110, 110, 25, 25],
        [110, 108, 25, 25],
        [150, 140, 38, 38],
        [71, 71, 22, 17],
      ]) {
        const rows = inspect(text(a, x, reverse), text(b, y, !reverse), source);
        decisive(rows, "channels.total", a, b);
        decisive(rows, "channels.hd", x, y);
        assert.equal(rows.filter((r) => r.status === "FAIL").length, a === b && x === y ? 0 : 1);
      }
});

test("Total controls survive distinct positive wording without requiring the word celkem", () => {
  for (const source of sources)
    for (const [a, b] of [
      [110, 110],
      [110, 108],
      [150, 140],
      [64, 72],
    ]) {
      const rows = inspect(
        "Součástí tarifu je " + a + " televizních kanálů",
        "Tarif zahrnuje " + b + " televizních kanálů.",
        source,
      );
      decisive(rows, "channels.total", a, b);
    }
});

test("Split HTML proof is required even if a different leaf contains the entire number and noun", () => {
  for (const source of sources)
    for (const [main, restriction, combined] of [
      ["23", "kanálů (HD)", "23 kanálů (HD)"],
      ["23", "kanálů", "23 kanálů navíc"],
      ["23 kanálů", "navíc", "23 kanálů navíc"],
      ["23 kanálů", "s českým dabingem", "23 kanálů s českým dabingem"],
      ["23 kanálů", "o", "o 23 kanálů více"],
    ]) {
      const html = [
        { value: combined, aggregates: ["visible:3", "visible:2"] },
        { value: main, parentId: "text1" },
        { value: restriction, parentId: "text1" },
      ];
      assert.ok(uncertain(inspect(html, total(23), source)), source + " " + combined);
    }
});

test("Removing the distinguishing proof cannot strengthen a match with a different subtotal", () => {
  for (const source of sources) {
    const html = "32 kanálů dostupných v HD";
    decisive(inspect(html, "32 kanálů (HD)", source), "channels.hd", 32, 32);
    for (const text of [
      "32 kanálů",
      "32 kanálů (4K)",
      "32 kanálů (HD i 4K)",
      "32 kanálů (vybraná kvalita)",
    ]) {
      assert.ok(uncertain(inspect(html, text, source)), text);
    }
  }
});
