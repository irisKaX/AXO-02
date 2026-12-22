import test from "node:test";
import assert from "node:assert/strict";
import { compareOffers } from "../src/analyzer/offers.js";
import { analyze } from "../src/analyzer/index.js";
import { snapshot } from "./analyzer/fixture.mjs";

// Public synthetic transport only. Product identity has already been resolved.
function entity(id, fields = {}, kind = "Offer") {
  return {
    id,
    kind,
    evidenceIds: [id],
    relations: [],
    fields: Object.fromEntries(
      Object.entries(fields).map(([k, value]) => [k, [{ value, evidenceId: id + "/" + k }]]),
    ),
  };
}
function html(id, amount, offer = {}, extra = {}) {
  return {
    nodeId: id,
    occurrenceId: "priceSources:" + id,
    raw: amount + " Kč",
    amount,
    currency: "CZK",
    via: "textNode",
    contextStatus: "known",
    offer: { cardId: "card", name: "Tarif", nameStatus: "known", role: "unknown", ...offer },
    ...extra,
  };
}
function run(sources, offers, opts = {}) {
  const product = entity("product", { name: "Tarif" }, "Product");
  const byId = new Map([...offers, ...(opts.specs ?? [])].map((o) => [o.id, o]));
  const results = [],
    claims = [],
    byNode = new Map();
  for (const s of sources) {
    for (const k of ["label", "period"]) {
      const id = s.offer[k + "Id"];
      if (id)
        byNode.set(id, [
          {
            nodeId: id,
            occurrenceId: "visible:" + id,
            value: s.offer[k],
            excluded: opts.exclude === id,
          },
        ]);
    }
  }
  const ctx = {
    policy: { requiredOfferFields: opts.required ?? ["price", "priceCurrency"] },
    raw: { nodes: {} },
    byNode,
    sharedText: () => false,
    complete: () => !opts.partial,
    masked: (v) => String(v).includes("⟦AXO-skryto⟧"),
    visibility: (r) => (r.excluded ? "excluded" : "eligible"),
    evidence: (group, row, info) => row?.occurrenceId + "/" + info.field,
    result: (r) => results.push(r),
    claim: (c) => claims.push(c),
    diagnostic: () => {},
  };
  const input = structuredClone([sources, offers]);
  compareOffers(ctx, product, offers, sources, byId);
  assert.deepEqual([sources, offers], input);
  const get = (name, id) => {
    const rows = results.filter((r) => r.ruleId === "OFFER." + name && (!id || r.offerId === id));
    assert.equal(rows.length, 1, JSON.stringify(rows));
    assert.ok(rows[0].evidenceIds.length);
    return rows[0];
  };
  return { get, results, claims };
}
const sale = (price, fields = {}) => entity("sd", { price, priceCurrency: "CZK", ...fields });
test("HTML reference, exact decimals, zero, sign and same numeric amount in a different currency", () => {
  for (const [a, b] of [
    ["0", 0],
    ["-99.9", "-99,90"],
    ["199", "199.00"],
    ["199", "199,-"],
    ["1299", "1 299,00"],
  ]) {
    const { get } = run([html("a", a)], [sale(b)]);
    assert.equal(get("AMOUNT").status, "PASS");
    assert.equal(get("CURRENCY").status, "PASS");
  }
  const { get } = run([html("a", "199")], [sale(199, { priceCurrency: "EUR" })]);
  assert.equal(get("AMOUNT").status, "PASS");
  assert.equal(get("CURRENCY").status, "FAIL");
  assert.equal(get("CURRENCY").expected.normalized, "CZK");
  assert.equal(get("CURRENCY").actual.normalized, "EUR");
  const result = run([html("a", "200")], [sale("199")]).get("AMOUNT");
  assert.equal(result.status, "FAIL");
  assert.equal(result.expected.normalized, "200");
  assert.equal(result.actual.normalized, "199");
  assert.ok(result.evidenceIds.includes("sd/price"));
});
test("only policy-required and verifiably absent fields fail", () => {
  const rows = [html("a", "299")],
    offer = entity("a", { price: 299 });
  const required = run(rows, [offer]);
  assert.equal(required.get("CURRENCY").actual.state, "absent");
  assert.equal(required.get("CURRENCY").status, "FAIL");
  assert.equal(required.get("AMOUNT").status, "UNKNOWN");
  assert.equal(run(rows, [offer], { required: [] }).get("CURRENCY").status, "NOT_APPLICABLE");
  assert.equal(run(rows, [offer], { partial: true }).get("CURRENCY").status, "UNKNOWN");
  assert.equal(run(rows, [entity("a", { priceCurrency: "CZK" })]).get("AMOUNT").status, "FAIL");
  assert.equal(run(rows, []).get("AMOUNT").status, "UNKNOWN");
  assert.equal(run([], [offer]).get("AMOUNT").status, "UNKNOWN");
});
test("ranges are distinct from point prices and uncertain values", () => {
  const range = html("a", "199", {}, { kind: "range", endAmount: "299", raw: "199–299 Kč" });
  const offer = entity(
    "low",
    { lowPrice: 199, highPrice: 299, priceCurrency: "CZK" },
    "AggregateOffer",
  );
  assert.equal(run([range], [offer]).get("AMOUNT").status, "PASS");
  assert.equal(run([html("a", "199")], [offer]).get("AMOUNT").status, "UNKNOWN");
  assert.equal(run([range], [sale(299)]).get("AMOUNT").status, "UNKNOWN");
  offer.fields.highPrice[0].value = 300;
  assert.equal(run([range], [offer]).get("AMOUNT").status, "FAIL");
  const unsure = html("a", "5499", {}, { amountStatus: "ambiguous", alternatives: ["499"] });
  assert.equal(run([unsure], [sale(499)]).get("AMOUNT").status, "UNKNOWN");
});
function pair(mode, old, current) {
  const box = {
    boxId: mode,
    labelId: "label-" + mode,
    label: mode,
    periodId: "period",
    period: "na první měsíc",
  };
  return [
    html(mode + "-old", old, { ...box, role: "regular", basis: "struck/old-price" }),
    html(mode + "-now", current, {
      ...box,
      role: "promotional",
      basis: "emphasis-with-old-price",
      previousId: mode + "-old",
    }),
  ];
}
test("roles and modes disambiguate independently of price and order", () => {
  const sources = [
    ...pair("Samostatně", "599", "399"),
    ...pair("v O₂ Spolu", "549", "349"),
    html("supplement", "99", {}, { excluded: true }),
  ];
  const offers = [
    entity("ap", {
      name: "Akční cena samostatně na první měsíc",
      price: 399,
      priceCurrency: "CZK",
    }),
    entity("br", { name: "Běžná cena v O2 Spolu", price: 549, priceCurrency: "CZK" }),
    entity("ar", { name: "Samostatně běžná cena", price: 599, priceCurrency: "CZK" }),
    entity("bp", {
      name: "Akční cena v O₂ Spolu na první měsíc",
      price: 399,
      priceCurrency: "CZK",
    }),
  ];
  for (const list of [offers, [...offers].reverse()]) {
    const { get } = run(sources, list);
    for (const id of ["ar", "br", "ap"]) assert.equal(get("AMOUNT", id).status, "PASS");
    assert.equal(get("AMOUNT", "bp").status, "FAIL");
    assert.equal(get("AMOUNT", "bp").expected.normalized, "349");
    assert.equal(get("PERIOD", "bp").status, "PASS");
  }
  offers[0].fields.name[0].value = "Akční cena na první měsíc";
  assert.equal(run(sources, offers).get("AMOUNT", "ap").status, "UNKNOWN");
  assert.equal(run(sources, offers).get("AMOUNT", "bp").status, "FAIL");
});
test("single independent dimension mismatch, eligibility, no unsupported time equivalence", () => {
  const row = html("a", "100", {
    label: "v O₂ Spolu",
    labelId: "mode",
    period: "na první měsíc",
    periodId: "time",
  });
  assert.equal(run([row], [sale(100, { name: "Samostatně" })]).get("CONDITIONS").status, "FAIL");
  assert.equal(run([row], [sale(100, { name: "v O2 Spolu" })]).get("CONDITIONS").status, "PASS");
  assert.equal(
    run([row], [sale(100, { name: "v O2 Spolu" })], { exclude: "mode" }).get("CONDITIONS").status,
    "UNKNOWN",
  );
  const through = sale(100, { name: "v O2 Spolu", validThrough: "2026-04-30" });
  assert.equal(run([row], [through]).get("PERIOD").status, "UNKNOWN");
  const regular = html("a", "100", { role: "regular", basis: "struck/old-price" });
  assert.equal(run([regular], [sale(100, { name: "Akční cena" })]).get("ROLE").status, "FAIL");
  const savings = html("s", "100", { role: "savings", basis: "savings-label" });
  assert.equal(run([savings], []).get("AMOUNT").status, "NOT_APPLICABLE");
});
test("priceSpecification evidence, duplicates, invalid or masked counterparts", () => {
  const spec = entity("spec", { price: "199,90", priceCurrency: "CZK" }, "UnitPriceSpecification");
  const data = entity("sd");
  data.relations.push({ property: "priceSpecification", to: "spec", evidenceId: "rel" });
  const rows = [html("a", "199.9")];
  const check = run(rows, [data], { specs: [spec] }).get("AMOUNT");
  assert.equal(check.status, "PASS");
  assert.ok(check.evidenceIds.includes("spec/price"));
  data.fields.price = [{ value: 229, evidenceId: "other" }];
  assert.equal(run(rows, [data], { specs: [spec] }).get("AMOUNT").status, "UNKNOWN");
  assert.equal(run(rows, [data]).get("AMOUNT").status, "UNKNOWN");
  for (const value of ["⟦AXO-skryto⟧", "199 Kč dle varianty", false]) {
    assert.equal(run(rows, [sale(value)]).get("AMOUNT").status, "UNKNOWN");
  }
  assert.equal(run([...rows, html("b", "499")], [sale(499)]).get("AMOUNT").status, "UNKNOWN");
  assert.equal(run([{ ...rows[0], excluded: true }], [sale(499)]).get("AMOUNT").status, "UNKNOWN");
  assert.equal(run(rows, [{ ...sale(499), uncertain: true }]).get("AMOUNT").status, "UNKNOWN");
});

function analyzePrice(offers, { sources = [html("a", "199")], visible = [], others = [] } = {}) {
  const areas = { product: "card", main: "body" };
  const product = { "@type": "Product", name: "Tarif", offers };
  const data = snapshot({
    nodes: { card: { tag: "article", parentId: "body" } },
    headings: [{ level: 1, text: "Tarif", nodeId: "heading", areas }],
    priceSources: sources.map((row) => ({
      ...row,
      areas,
      offer: { ...row.offer, headingId: "heading" },
    })),
    visible: visible.map((t) => ({ ...t, headingId: "heading", areas })),
    blocks: [
      {
        kind: "JSON-LD",
        raw: JSON.stringify({ "@context": "https://schema.org", "@graph": [product, ...others] }),
      },
    ],
  });
  const result = analyze({ inputVersion: "1.0", snapshot: data });
  const checks = result.results.filter((r) => r.ruleId.startsWith("OFFER."));
  assert.equal(checks.length, 5);
  for (const finding of checks) {
    assert.ok(
      result.sections.offers.includes(finding.id) &&
        result.sections.structuredData.includes(finding.id),
    );
    for (const id of finding.evidenceIds) assert.ok(result.evidence.some((e) => e.id === id));
  }
  return { ...result, amount: checks.find((r) => r.ruleId === "OFFER.AMOUNT") };
}

test("actual graph references retain evidence through two matching specifications", () => {
  const spec = {
    "@type": "UnitPriceSpecification",
    "@id": "#tarif",
    price: "199,00",
    priceCurrency: "CZK",
  };
  const offer = {
    "@type": "Offer",
    priceSpecification: [{ "@id": "#tarif" }, { price: 199, priceCurrency: "CZK" }],
  };
  const data = analyzePrice(offer, { others: [spec] });
  assert.equal(data.amount.status, "PASS");
  const refs = data.evidence.filter((e) => data.amount.evidenceIds.includes(e.id));
  assert.ok(refs.some((e) => e.pointer === "/@graph/1/price"));
  assert.ok(refs.some((e) => e.pointer === "/@graph/0/offers/priceSpecification/1/price"));
  assert.equal(analyzePrice(offer).amount.status, "UNKNOWN");
  spec.price = 299;
  assert.equal(analyzePrice(offer, { others: [spec] }).amount.status, "UNKNOWN");
});

test("explicit lower and upper bounds stay separate from a single price", () => {
  const declaration = {
    "@type": "AggregateOffer",
    lowPrice: "199.00",
    highPrice: "299.00",
    priceCurrency: "CZK",
  };
  const source = html("a", "199", {}, { kind: "range", endAmount: "299", raw: "199–299 Kč" });
  assert.equal(analyzePrice(declaration, { sources: [source] }).amount.status, "PASS");
  assert.equal(analyzePrice(declaration).amount.status, "UNKNOWN");
});

test("do not treat a reward, add-on or a lower bound as the selling price", () => {
  const offer = { "@type": "Offer", price: 299, priceCurrency: "CZK" };
  for (const value of ["Odměna 199 Kč", "Doplněk za 199 Kč", "Cena od 199 Kč"]) {
    const visible = [
      { nodeId: "a", value, priceRefs: [{ sourceId: "priceSources:a", relation: "own" }] },
    ];
    assert.equal(analyzePrice(offer, { visible }).amount.status, "UNKNOWN");
  }
  const sources = [
    html(
      "a",
      "199",
      {},
      { visibility: { state: "offscreen", viewport: false, rect: [40, 2000, 110, 30] } },
    ),
  ];
  assert.equal(analyzePrice(offer, { sources }).amount.status, "FAIL");
  sources[0].visibility.collapsed = true;
  assert.equal(analyzePrice(offer, { sources }).amount.status, "UNKNOWN");
});

test("unsupported structures, unrelated units and dissimilar billing terms remain uncertain", () => {
  const row = html("a", "199", {
    label: "v O₂ Spolu",
    labelId: "mode",
    period: "na první měsíc",
    periodId: "t",
  });
  const offer = sale(199, { name: "v O2 Spolu pro nové zákazníky" });
  assert.equal(run([row], [offer]).get("CONDITIONS").status, "UNKNOWN");
  const subscription = sale(199, { billingDuration: "P24M" });
  assert.equal(run([row], [subscription]).get("PERIOD").status, "UNKNOWN");
  const longer = sale(199, { name: "na první 3 měsíce" });
  assert.equal(run([row], [longer]).get("PERIOD").status, "FAIL");
  const ambiguous = sale(199, { name: "Samostatně a v O₂ Spolu" });
  assert.equal(run([row], [ambiguous]).get("AMOUNT").status, "UNKNOWN");
  const nested = { "@type": "Offer", price: { value: 123 }, priceCurrency: "CZK" };
  assert.equal(analyzePrice(nested).amount.status, "UNKNOWN");
});

test("a local candidate budget returns a single unknown per dimension without choosing a subset", () => {
  const offers = Array.from({ length: 65 }, () => ({
    "@type": "Offer",
    price: 199,
    priceCurrency: "CZK",
  }));
  const result = analyzePrice(offers);
  assert.equal(result.amount.status, "UNKNOWN");
  assert.equal(result.amount.reasonCode, "LIMIT_REACHED");
  assert.ok(result.diagnostics.some((d) => d.code === "LIMIT_REACHED"));
});
test("a single referenced ancestor preserves a qualified price and mode", () => {
  const offer = { "@type": "Offer", name: "samostatně", price: 299, priceCurrency: "CZK" };
  const visible = [
    {
      nodeId: "card",
      value: "Cena od 199 Kč",
      priceRefs: [{ sourceId: "priceSources:a", relation: "descendant" }],
    },
  ];
  assert.equal(analyzePrice(offer, { visible }).amount.status, "UNKNOWN");
  visible[0].value = "V O₂ Spolu 199 Kč";
  const report = analyzePrice(offer, { visible });
  assert.equal(report.amount.status, "UNKNOWN");
  assert.equal(report.results.find((r) => r.ruleId === "OFFER.CONDITIONS").status, "FAIL");
});
