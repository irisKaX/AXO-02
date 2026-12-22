import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/analyzer/index.js";
import { snapshot } from "./analyzer/fixture.mjs";

// Exercise the public API with one product, one reference and one independent
// source at a time. An unrelated declaration cannot hide a false positive.
const name = "Extra Zábava + HBO Max";
const areas = { main: "body", product: "card" };
const scope = { areas, headingId: "title" };
const sources = ["title", "description", "Product.description", "additionalProperty"];
const total = (n) => n + " televizních kanálů";
function compare(html, text, source, label = "Počet kanálů") {
  const product = { "@type": "Product", name: "Oneplay tarif Extra Zábava s HBO Max" };
  const meta = [];
  if (source === "Product.description") product.description = text;
  else if (source === "additionalProperty")
    product.additionalProperty = [{ "@type": "PropertyValue", name: label, value: text }];
  else meta.push({ key: source, value: name + " – " + text });
  const visible =
    typeof html === "string"
      ? [{ ...scope, value: html }]
      : [
          {
            ...scope,
            nodeId: "total",
            value: html[2] ?? html.join("\n"),
            aggregates: ["visible:3", "visible:2"],
          },
          { ...scope, nodeId: "number", value: html[0] },
          { ...scope, nodeId: "label", value: html[1] },
        ];
  const data = snapshot({
    nodes: {
      card: { tag: "article", parentId: "body" },
      total: { tag: "div", parentId: "card" },
      number: { tag: "span", parentId: "total" },
      label: { tag: "span", parentId: "total" },
    },
    meta,
    headings: [
      { level: 1, text: "Oneplay" },
      { level: 3, text: name, nodeId: "title", areas },
    ],
    visible,
    blocks: [
      {
        kind: "JSON-LD",
        raw: JSON.stringify({
          "@context": "https://schema.org/",
          "@type": "ProductGroup",
          hasVariant: [product],
        }),
      },
    ],
  });
  const report = analyze({ inputVersion: "1.0", snapshot: data });
  const rule = meta.length ? "META.MATCH" : "PROPERTY.MATCH";
  const checks = report.results.filter(
    (r) => r.ruleId === rule && r.propertyKey.startsWith("channels."),
  );
  for (const r of checks) {
    assert.ok(
      r.evidenceIds.length && r.evidenceIds.every((id) => report.evidence.some((e) => e.id === id)),
    );
    for (const section of r.sections) assert.ok(report.sections[section].includes(r.id));
  }
  return checks;
}

function unknown(results, clue) {
  assert.ok(
    results.some((r) => r.status === "UNKNOWN" && r.reasonCode),
    clue + " expected UNKNOWN",
  );
  assert.ok(
    !results.some((r) => r.status === "PASS" || r.status === "FAIL"),
    clue + " compared incompatible claims",
  );
}
function check(results, key, html, declared, clue) {
  const found = results.filter((r) => r.propertyKey === key);
  assert.equal(found.length, 1, clue);
  const [r] = found;
  assert.equal(r.status, html === declared ? "PASS" : "FAIL", clue);
  assert.equal(r.expected.normalized, String(html), clue);
  assert.equal(r.actual.normalized, String(declared), clue);
  assert.ok(r.expected.evidenceIds.length && r.actual.evidenceIds.length, clue);
}

const scopes = [
  ["channels.hd", 25, (n) => n + " kanálů v HD", (n) => n + " HD kanálů"],
  ["channels.4k", 30, (n) => n + " kanálů ve 4K", (n) => n + " 4K kanálů"],
  ["channels.children", 30, (n) => n + " kanálů pro děti", (n) => n + " dětských kanálů"],
  ["channels.total", 100, (n) => "alespoň " + n + " kanálů", (n) => "nejméně " + n + " kanálů"],
];
for (const [key, n, phrase, equivalent] of scopes) {
  for (const value of [n, 110]) {
    test("Total 110 never proves " + phrase(value) + " in either direction", () => {
      const failures = [];
      for (const source of sources) {
        for (const [html, text] of [
          [total(110), phrase(value)],
          [phrase(value), total(110)],
        ]) {
          const results = compare(html, text, source);
          try {
            unknown(results, source);
          } catch {
            failures.push([source, html, text, results.map((r) => r.status + " " + r.reasonCode)]);
          }
        }
      }
      assert.deepEqual(failures, []);
    });
  }
  test("Equal or changed " + phrase(n) + " can only match its own scope", () => {
    for (const source of sources)
      for (const value of [n, n + 1]) {
        const checks = compare(phrase(n), equivalent(value), source);
        check(checks, key, n, value, source);
      }
  });
}
for (const [before, after] of [
  [110, 110],
  [110, 108],
  [150, 140],
]) {
  test(
    "Exact totals " + before + "/" + after + " retain direction and one result per change",
    () => {
      for (const source of sources) {
        const simple = compare([String(before), "Televizních kanálů"], total(after), source);
        check(simple, "channels.total", before, after, source);
        const mixed = compare(
          total(before) + ", z toho 25 kanálů v HD",
          total(after) + ", z toho 25 HD kanálů",
          source,
        );
        check(mixed, "channels.total", before, after, source);
        check(mixed, "channels.hd", 25, 25, source);
        for (const results of [simple, mixed])
          assert.equal(
            results.filter((r) => r.status === "FAIL").length,
            before === after ? 0 : 1,
            source,
          );
      }
    },
  );
}
test("A change to the subset alone cannot obscure or change the total", () => {
  for (const source of sources) {
    const checks = compare(
      "110 kanálů, z toho 30 pro děti",
      "110 kanálů, z toho 25 kanálů pro děti",
      source,
    );
    check(checks, "channels.total", 110, 110, source);
    assert.ok(!checks.some((r) => r.status === "FAIL" && r.propertyKey === "channels.total"));
    unknown(
      checks.filter((r) => r.propertyKey === "channels.children"),
      source,
    );
  }
});
test("A split HTML label, a structured label and a prose qualifier agree on scope", () => {
  for (const [label, phrase, key] of [
    ["Kanálů v HD", "25 kanálů v HD", "channels.hd"],
    ["Televizních kanálů ve 4K", "25 kanálů ve 4K", "channels.4k"],
    ["Počet dětských kanálů", "25 kanálů pro děti", "channels.children"],
    ["Počet sportovních kanálů", "25 sportovních kanálů", "channels.sports"],
  ]) {
    check(compare(["25", label], phrase, "Product.description"), key, 25, 25, label);
    check(compare(phrase, 24, "additionalProperty", label), key, 25, 24, label);
  }
});
test("Unresolved subsets and bounds cannot establish exact channel counts", () => {
  for (const phrase of [
    "25 kanálů ve Full HD",
    "25 kanálů ve formátu 4K",
    "25 kanálů pro sportovní fanoušky",
    "25 kanálů v němčině",
    "25 kanálů z toho v HD",
    "minimálně 25 kanálů",
    "25+ kanálů",
    "25 kanálů a více",
    "≥25 kanálů",
    "25 sportovních kanálů v HD",
    "25 kanálů v HD pro děti",
    "V HD: 25 kanálů",
  ]) {
    for (const source of sources)
      unknown(compare(total(25), phrase, source), phrase + " / " + source);
  }
});

test("Split leaves cannot erase a bound or a subset stated by the aggregate", () => {
  for (const source of sources)
    for (const parent of ["alespoň 110 televizních kanálů", "110 televizních kanálů v HD"]) {
      unknown(
        compare(["110", "Televizních kanálů", parent], total(110), source),
        source + " " + parent,
      );
    }
});
test("A labelled sentence can contain both a total and a changed subset", () => {
  for (const source of sources) {
    const rows = compare(
      "Počet kanálů: 110 kanálů, z toho 30 kanálů pro děti",
      "110 kanálů, z toho 25 dětských kanálů",
      source,
    );
    check(rows, "channels.total", 110, 110, source);
    check(rows, "channels.children", 30, 25, source);
    assert.equal(rows.filter((row) => row.status === "FAIL").length, 1);
  }
});
