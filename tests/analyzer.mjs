import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/analyzer/index.js";
import { snapshot } from "./analyzer/fixture.mjs";

const run = (raw, options = {}) => analyze({ inputVersion: "1.0", snapshot: raw, ...options });
const product = (count, name = "Oneplay tarif Extra Zábava s HBO Max") => ({
  "@type": "Product",
  name,
  additionalProperty:
    count === null
      ? []
      : [
          {
            "@type": "PropertyValue",
            name: "Počet kanálů",
            value: "Tarif zahrnuje " + count + " televizních kanálů.",
          },
        ],
});
function page(html = 110, sd = 110) {
  const areas = { main: "body", product: "card" },
    scope = { areas, headingId: "title" };
  return snapshot({
    nodes: {
      card: { tag: "article", parentId: "body" },
      total: { tag: "div", parentId: "card" },
      number: { tag: "span", parentId: "total" },
      label: { tag: "span", parentId: "total" },
    },
    meta: [{ key: "title", value: "Extra Zábava + HBO Max – " + html + " kanálů" }],
    headings: [
      { level: 1, text: "Oneplay" },
      { level: 3, text: "Extra Zábava + HBO Max", nodeId: "title", areas },
    ],
    images: [{ kind: "src", alt: "Logo" }],
    visible: [
      {
        ...scope,
        nodeId: "total",
        value: html + "\nTelevizních kanálů",
        aggregates: ["visible:3", "visible:2"],
      },
      { ...scope, nodeId: "number", value: String(html) },
      { ...scope, nodeId: "label", value: "Televizních kanálů" },
    ],
    blocks: [
      {
        kind: "JSON-LD",
        raw: JSON.stringify({
          "@context": "https://schema.org/",
          "@type": "ProductGroup",
          hasVariant: [product(sd)],
        }),
      },
    ],
  });
}
function select(report, rule) {
  return report.results.filter((x) => x.ruleId === rule);
}
function one(report, rule) {
  const rows = select(report, rule);
  assert.equal(rows.length, 1, rule + " " + JSON.stringify(rows));
  return rows[0];
}
for (const [html, sd] of [
  [110, 110],
  [110, 108],
  [150, 140],
  [108, 110],
]) {
  test("one snapshot from HTML to product and editorial results " + html + "/" + sd, () => {
    const data = page(html, sd);
    const original = structuredClone(data);
    const report = run(data);
    assert.deepEqual(data, original);
    assert.deepEqual(run(data), report);
    assert.equal(report.outputVersion, "1.0");
    assert.equal(report.snapshotId, "s");
    assert.ok(select(report, "META.PRESENT").length);
    assert.equal(one(report, "H1.PRESENT").status, "PASS");
    assert.equal(one(report, "IMG.ALT_ATTRIBUTE").status, "PASS");
    const check = one(report, "PROPERTY.MATCH");
    assert.equal(check.status, html === sd ? "PASS" : "FAIL");
    assert.equal(check.expected.normalized, String(html));
    assert.equal(check.actual.normalized, String(sd));
    assert.ok(check.productId);
    const refs = report.evidence.filter((e) => check.evidenceIds.includes(e.id));
    assert.ok(refs.some((e) => e.pointer === "/hasVariant/0/additionalProperty/0/value"));
    assert.ok(refs.some((e) => e.nodeId === "number"));
    assert.ok(refs.some((e) => e.nodeId === "label"));
    assert.equal(one(report, "META.MATCH").status, "PASS");
    assert.equal(
      report.results.length,
      Object.values(report.totals).reduce((a, b) => a + b, 0),
    );
    for (const r of report.results) {
      assert.ok(r.evidenceIds.length, r.ruleId);
      for (const id of r.evidenceIds) assert.ok(report.evidence.some((e) => e.id === id));
      for (const section of r.sections) assert.ok(report.sections[section].includes(r.id));
    }
  });
}
test("missing is distinct from optional, required and incomplete", () => {
  const d = page(110, null);
  const optional = one(run(d), "PROPERTY.MATCH");
  assert.equal(optional.actual.state, "absent");
  assert.equal(optional.status, "NOT_APPLICABLE");
  const opts = { policy: { requiredProperties: ["channels.total"] } };
  assert.equal(one(run(d, opts), "PROPERTY.MATCH").status, "FAIL");
  d.errors.push({ stage: "markup", message: "TypeError", nodeId: "title", path: "test" });
  assert.equal(one(run(d, opts), "PROPERTY.MATCH").status, "UNKNOWN");
});
test("hidden or collapsed sole HTML and parent copies do not prove a discrepancy", () => {
  for (const visibility of [
    { collapsed: true },
    { hidden: true },
    { clip: "full" },
    { clip: "partial" },
    { state: "unknown" },
    { state: "offscreen", rect: [-900, 0, 20, 20] },
  ]) {
    const d = page(110, 108);
    Object.assign(d.visible[1].visibility, visibility);
    assert.equal(one(run(d), "PROPERTY.MATCH").status, "UNKNOWN");
  }
});
test("ordinary vertical scrolling is not exclusion", () => {
  const d = page(110, 108);
  for (const t of d.visible)
    Object.assign(t.visibility, { state: "offscreen", viewport: false, rect: [200, 1500, 32, 28] });
  assert.equal(one(run(d), "PROPERTY.MATCH").status, "FAIL");
});
test("metadata is compared against HTML independently from JSON-LD", () => {
  const d = page(110, 108);
  d.meta[0].value = "Oneplay Extra Zábava + HBO Max – 108 televizních kanálů";
  const r = one(run(d), "META.MATCH");
  assert.equal(r.status, "FAIL");
  assert.equal(r.expected.normalized, "110");
  assert.equal(r.actual.normalized, "108");
});

function changeSchema(d, edit) {
  const sd = JSON.parse(d.blocks[0].raw);
  edit(sd, sd.hasVariant[0]);
  d.blocks[0].raw = JSON.stringify(sd);
}
function specPair(label, html, value, unitText) {
  const d = page();
  d.visible = d.visible.slice(0, 1);
  d.visible[0].aggregates = [];
  d.visible[0].value = label + ": " + html;
  changeSchema(
    d,
    (_, p) => (p.additionalProperty = [{ "@type": "PropertyValue", name: label, value, unitText }]),
  );
  return d;
}
test("a claim about another period, service or sentence is not a mismatch", () => {
  for (const title of [
    "Extra Zábava + HBO Max měla v roce 2024 celkem 108 televizních kanálů",
    "Extra Zábava + HBO Max je dostupná. Tarif Sport má 108 televizních kanálů.",
    "Tarif Sport má 108 kanálů",
    "Extra Zábava + HBO Max – až 108 televizních kanálů",
    "Extra Zábava + HBO Max – 8 sportovních kanálů",
  ]) {
    const d = page();
    d.meta[0].value = title;
    assert.equal(one(run(d), "META.MATCH").status, "UNKNOWN", title);
  }
});
test("equal suffixes across two families do not prove identity", () => {
  const d = page(110, 108);
  d.headings[0].text = "Oneplay a Netflix";
  d.headings[1].text = "Oneplay tarif Standard";
  changeSchema(d, (_, p) => (p.name = "Netflix tarif Standard"));
  const r = run(d);
  assert.ok(select(r, "PRODUCT.IDENTITY").every((x) => x.status === "UNKNOWN"));
  assert.ok(!select(r, "PROPERTY.MATCH").some((x) => x.status === "FAIL"));
});
test("a group marketing description and variation dimension do not supply a variant value", () => {
  const d = page(110, null);
  changeSchema(d, (group) => {
    group.description = "Nejvyšší varianta má 200 televizních kanálů.";
    group.variesBy = "https://schema.org/additionalProperty";
    group.additionalProperty = product(200).additionalProperty;
  });
  assert.equal(one(run(d), "PROPERTY.MATCH").status, "NOT_APPLICABLE");
});
test("redaction or conflicting structured readings cannot establish absence", () => {
  for (const kind of ["unknown-label", "masked", "conflict"]) {
    const d = page();
    changeSchema(d, (_, p) => {
      const [v] = p.additionalProperty;
      if (kind === "conflict") p.additionalProperty.push({ ...v, value: 108 });
      else v[kind === "masked" ? "value" : "name"] = d.redaction.marker;
    });
    const result = one(
      run(d, { policy: { requiredProperties: ["channels.total"] } }),
      "PROPERTY.MATCH",
    );
    assert.equal(result.status, "UNKNOWN", kind);
  }
});
test("internet: distinguish speed, bytes, ceilings, and units", () => {
  for (const [html, sd, expected] of [
    ["8 MB/s", "64 Mbit/s", "UNKNOWN"],
    ["8 MB/s", "8 Mb/s", "UNKNOWN"],
    ["8 Mb/s", "8 Mbit/s", "PASS"],
    ["až 8 Mb/s", "8 Mb/s", "UNKNOWN"],
    ["až 8 Mb/s", "až 5 Mb/s", "FAIL"],
    ["8 Mb/s", "5 Gb/s", "UNKNOWN"],
  ]) {
    const d = specPair("Stahování", html, sd);
    assert.equal(one(run(d), "PROPERTY.MATCH").status, expected, html + " vs " + sd);
  }
});
test("mobile: domestic, roaming, non-numeric and unfamiliar properties", () => {
  for (const [label, html, sd, status] of [
    ["Data", "5 GB", "10 GB", "FAIL"],
    ["Data", "5 GB", "5 GB v EU", "UNKNOWN"],
    ["Data", "5 GB", "neomezeně", "UNKNOWN"],
    ["Data v EU", "8 GB", "8 GB", "PASS"],
    ["Data", "0 GB", "0 GB", "PASS"],
    ["Převod dat", "Ano", true, "UNKNOWN"],
    ["Vlastní údaj", "4", 5, "FAIL"],
    ["Barva", "Bílá", "bílá", "PASS"],
  ]) {
    const d = specPair(label, html, sd);
    assert.equal(one(run(d), "PROPERTY.MATCH").status, status, label + " " + html + " vs " + sd);
  }
});
test("a second visible HTML value conflicts; a hidden copy does not", () => {
  const d = page();
  d.visible.push({
    ...d.visible[0],
    nodeId: "other",
    occurrenceId: "visible:4",
    aggregates: [],
    value: "108 kanálů",
  });
  d.nodes.other = { tag: "p", parentId: "card" };
  assert.equal(one(run(d), "PROPERTY.MATCH").reasonCode, "CONFLICTING_HTML");
  d.visible[3].visibility = { ...d.visible[3].visibility, hidden: true };
  assert.equal(one(run(d), "PROPERTY.MATCH").status, "PASS");
});
test("multiple schema candidates cannot be chosen by amount or position", () => {
  const d = page(110, 108);
  changeSchema(d, (group) => group.hasVariant.push(product(110)));
  const report = run(d);
  assert.ok(select(report, "PRODUCT.IDENTITY").every((r) => r.status === "UNKNOWN"));
  assert.ok(select(report, "PROPERTY.MATCH").every((r) => r.status === "UNKNOWN"));
});

function tariffTable() {
  const name = "Internet Plus";
  return snapshot({
    nodes: {
      grid: { tag: "table", parentId: "body" },
      th1: { tag: "th", parentId: "grid" },
      th2: { tag: "th", parentId: "grid" },
      cell: { tag: "td", parentId: "grid" },
    },
    blocks: [
      {
        kind: "JSON-LD",
        raw: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Product",
          name,
          offers: { "@type": "Offer", name: "Měsíčně", price: "549", priceCurrency: "CZK" },
        }),
      },
    ],
    additionalTexts: [
      { nodeId: "th1", value: name },
      { nodeId: "th2", value: "Měsíčně" },
    ],
    priceSources: [
      {
        nodeId: "cell",
        amount: "499",
        currency: "CZK",
        raw: "499 Kč",
        via: "textNode",
        offer: { name: "", nameStatus: "unknown", role: "unknown", label: "", period: "" },
        table: {
          tableId: "grid",
          cellId: "cell",
          rowId: "th1",
          row: name,
          columnId: "th2",
          column: "Měsíčně",
        },
        contextStatus: "known",
      },
    ],
  });
}
test("internet table: require visible, unambiguous product and price headers", () => {
  const d = tariffTable();
  const r = one(run(d), "OFFER.AMOUNT");
  assert.equal(r.status, "FAIL");
  assert.equal(r.expected.normalized, "499");
  assert.equal(r.actual.normalized, "549");
  for (const edit of [
    (d) => (d.priceSources[0].table.columnId = null),
    (d) => (d.priceSources[0].contextStatus = "unknown"),
    (d) => (d.additionalTexts[0].visibility.hidden = true),
    (d) => (d.priceSources[0].table.row = "Another product"),
    (d) => (d.priceSources[0].amountStatus = "ambiguous"),
  ]) {
    const data = tariffTable();
    edit(data);
    assert.ok(!select(run(data), "OFFER.AMOUNT").some((x) => x.status === "FAIL"));
  }
});
test("an explicit case-sensitive SKU can identify a card, DOM IDs and conflicting codes cannot", () => {
  const d = page(110, 108);
  d.visible.push({
    ...d.visible[0],
    nodeId: "sku",
    occurrenceId: "visible:4",
    aggregates: [],
    value: "SKU: 001Ax",
  });
  d.nodes.sku = { tag: "p", parentId: "card" };
  changeSchema(d, (_, p) => {
    p.sku = "001Ax";
    p.name = "Alternative marketing name";
  });
  const r = run(d);
  assert.ok(r.relations.some((x) => x.resolution === "explicit-sku"));
  assert.equal(one(r, "PROPERTY.MATCH").status, "FAIL");
  changeSchema(d, (_, p) => {
    p.sku = "001ax";
    p.name = product().name;
  });
  const conflict = run(d);
  assert.equal(one(conflict, "PRODUCT.IDENTITY").status, "UNKNOWN");
  assert.ok(!select(conflict, "PROPERTY.MATCH").some((x) => x.status === "FAIL"));
  d.visible.pop();
  d.nodes.card.domId = "001ax";
  changeSchema(d, (_, p) => {
    p.name = "Unrelated";
  });
  assert.ok(!run(d).relations.some((x) => x.relation === "sameProduct"));
});
test("metadata: compare only explicit activation dates, never supply a missing year", () => {
  const d = page();
  d.visible = d.visible.slice(0, 1);
  d.visible[0].aggregates = [];
  d.visible[0].value = "Aktivace od 1. 12. 2026 do 27. 12. 2026";
  for (const [interval, status] of [
    ["1. prosince 2026 do 27. prosince 2026", "PASS"],
    ["1. 12. 2026 do 28. 12. 2026", "FAIL"],
    ["1. 12. do 28. 12. 2026", "UNKNOWN"],
    ["1. 12. 2026 do 32. 12. 2026", "UNKNOWN"],
  ]) {
    d.meta[0].value = "Extra Zábava + HBO Max – aktivace od " + interval;
    const r = one(run(d), "META.MATCH");
    assert.equal(r.status, status, interval);
    assert.equal(r.propertyKey, "activation.interval");
    assert.equal(r.expected.normalized, "2026-12-01/2026-12-27");
  }
  d.meta[0].value = "Zábava bez omezení";
  assert.equal(one(run(d), "META.MATCH").status, "NOT_APPLICABLE");
  d.meta[0].value = d.redaction.marker;
  assert.equal(one(run(d), "META.MATCH").status, "UNKNOWN");
});
test("a nearby heading alone does not extend the card to subsequent content", () => {
  const d = page();
  d.nodes.after = { tag: "p", parentId: "body" };
  d.visible.push({
    ...d.visible[0],
    nodeId: "after",
    occurrenceId: "visible:4",
    areas: { main: "body" },
    aggregates: [],
    value: "108 kanálů",
  });
  assert.equal(one(run(d), "PROPERTY.MATCH").status, "PASS");
});
test("only the newly expanded product detail can supply the reference", () => {
  const d = page(110, 108);
  for (const row of d.visible) {
    row.areas.faq = "faq";
    row.visibility.disclosures = [{ collapsed: true }];
    row.visibility.collapsed = true;
  }
  assert.equal(one(run(d), "PROPERTY.MATCH").status, "UNKNOWN");
  const next = structuredClone(d);
  next.snapshot.id = "expanded";
  for (const row of next.visible) {
    row.visibility.disclosures[0].collapsed = false;
    row.visibility.collapsed = false;
  }
  const result = run(next);
  assert.equal(one(result, "PROPERTY.MATCH").status, "FAIL");
  assert.ok(result.evidence.every((e) => e.snapshotId === "expanded"));
});
test("Microdata textContent cannot corroborate itself, an explicit value can", () => {
  const d = page();
  d.nodes.pv = { tag: "div", parentId: "card" };
  const block = d.blocks[0];
  Object.assign(block, {
    kind: "Microdata",
    type: "https://schema.org/Product",
    nodeId: "card",
    scopeId: "card",
    raw: "",
    evidence: [
      { property: "name", nodeId: "title", value: d.headings[1].text, via: "textContent" },
      { property: "additionalProperty", nodeId: "pv", scopeId: "pv", via: "itemscope" },
    ],
  });
  const value = { property: "value", nodeId: "number", value: "110", via: "textContent" };
  d.blocks.push({
    ...block,
    nodeId: "pv",
    scopeId: "pv",
    occurrenceId: "blocks:2",
    type: "https://schema.org/PropertyValue",
    evidence: [{ property: "name", nodeId: "pv", value: "Počet kanálů", via: "content" }, value],
  });
  assert.equal(one(run(d), "PROPERTY.MATCH").reasonCode, "SHARED_TEXT_SOURCE");
  value.via = "value";
  assert.equal(one(run(d), "PROPERTY.MATCH").status, "PASS");
  value.value = "108";
  assert.equal(one(run(d), "PROPERTY.MATCH").status, "FAIL");
});
