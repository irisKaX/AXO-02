import { test } from "node:test";
import assert from "node:assert/strict";
import { context } from "../src/analyzer/report.js";
import { graph } from "../src/analyzer/graph.js";
import { snapshot } from "./analyzer/fixture.mjs";

const schema = "https://schema.org/";
const json = (value) => ({ kind: "JSON-LD", raw: JSON.stringify(value) });
const typed = (kind, props = {}) => ({ "@context": schema, "@type": kind, ...props });
const ref = (id) => ({ "@id": id });
function read(blocks, nodes) {
  const raw = snapshot({ blocks, nodes });
  const copy = structuredClone(raw);
  const ctx = context({ inputVersion: "1.0", snapshot: raw });
  const entities = graph(ctx);
  assert.deepEqual(raw, copy);
  const { evidence, results, diagnostics } = ctx.report;
  const proofs = new Map(evidence.map((e) => [e.id, e]));
  for (const entity of entities) {
    assert.ok(entity.id.startsWith("sd:"));
    for (const id of entity.evidenceIds) assert.ok(proofs.has(id));
    for (const fields of Object.values(entity.fields))
      for (const item of fields) assert.ok(proofs.has(item.evidenceId));
    for (const edge of entity.relations) {
      assert.ok(proofs.has(edge.evidenceId));
      assert.ok(entities.some((e) => e.id === edge.to));
    }
  }
  for (const result of results) {
    assert.ok(result.evidenceIds.length);
    for (const id of result.evidenceIds) assert.ok(proofs.has(id));
  }
  return {
    entities,
    diagnostics,
    results,
    proofs,
    of: (kind) => entities.filter((e) => e.kind === kind),
    statuses: (rule) => results.filter((r) => r.ruleId === "SD." + rule).map((r) => r.status),
  };
}

test("ProductGroup keeps distinct variants, repeated properties and exact JSON pointers", () => {
  const props = [110, 108].map((value) => ({
    "@type": "PropertyValue",
    name: "Počet kanálů",
    value,
  }));
  const result = read([
    json(
      typed("ProductGroup", {
        additionalProperty: props[0],
        hasVariant: [
          {
            "@type": ["Thing", "Product"],
            name: "A",
            additionalProperty: props,
            offers: {
              "@type": "Offer",
              priceSpecification: [
                { price: "1.99" },
                { "@type": "UnitPriceSpecification", price: 0 },
              ],
            },
          },
        ],
      }),
    ),
  ]);
  assert.deepEqual(result.statuses("READABLE"), ["PASS"]);
  assert.equal(result.of("ProductGroup").length, 1);
  assert.equal(result.of("Product")[0].relations.length, 3);
  assert.equal(result.of("Offer")[0].relations.length, 2);
  assert.equal(result.of("UnitPriceSpecification")[0].fields.price[0].value, 0);
  assert.equal(result.of("PriceSpecification").length, 1);
  assert.deepEqual(
    result.of("PropertyValue").map((p) => p.fields.value[0].value),
    [110, 110, 108],
  );
  const field = result.of("PropertyValue").at(-1).fields.value[0];
  assert.equal(
    result.proofs.get(field.evidenceId).pointer,
    "/hasVariant/0/additionalProperty/1/value",
  );
  assert.ok(result.statuses("RELATION").every((status) => status === "PASS"));
});

test("IDs merge across blocks with @graph, inverse edges collapse and cycles terminate", () => {
  const p = "https://www.o2.cz/#p",
    g = "https://www.o2.cz/#g";
  const result = read([
    json({
      "@context": "http://schema.org",
      "@graph": [
        { ...ref(g), "@type": "ProductGroup", hasVariant: ref(p) },
        { ...ref(p), "@type": "Product", isVariantOf: ref(g), offers: ref("#o") },
        { ...ref("#o"), "@type": "Offer", itemOffered: ref(p), price: 199 },
      ],
    }),
    json([{ ...ref(p), "@type": schema + "Product", [schema + "name"]: "A" }]),
  ]);
  const [product] = result.of("Product"),
    [offer] = result.of("Offer");
  assert.equal(result.entities.length, 3);
  assert.equal(product.fields.name[0].value, "A");
  assert.equal(product.uncertain, false);
  assert.equal(product.relations.length, 1);
  assert.equal(product.relations[0].property, "offers");
  assert.equal(product.relations[0].to, offer.id);
  assert.equal(result.of("ProductGroup")[0].relations[0].to, product.id);
  assert.deepEqual(result.statuses("RELATION"), ["PASS", "PASS"]);
  assert.ok(
    result.results
      .filter((r) => r.ruleId === "SD.RELATION")
      .every((r) => r.evidenceIds.length >= 2),
  );
});

test("No product from a price, no invented binding by order or relative URL", () => {
  const result = read([
    json(typed("Service", { offers: ref("#offer") })),
    json(typed("Offer", { ...ref("#offer"), price: 199 })),
    json(typed("AggregateOffer", { lowPrice: 100, highPrice: 300 })),
    json({ "@context": schema, price: 123 }),
  ]);
  assert.equal(result.of("Product").length, 0);
  assert.equal(result.of("Offer").length, 1);
  assert.equal(result.of("AggregateOffer")[0].fields.highPrice[0].value, 300);
  assert.deepEqual(result.statuses("RELATION"), ["UNKNOWN"]);
  assert.equal(result.of("Service")[0].relations.length, 0);
});

test("Unsupported context, incompatible same-ID claims and invalid references never assert a match", () => {
  const id = "https://www.o2.cz/#identity";
  const result = read([
    json(typed("Product", { ...ref(id), name: "A" })),
    json(typed("Offer", { ...ref(id), price: 123 })),
    json(typed("ProductGroup", { hasVariant: ref(id) })),
    json({ "@context": "https://contexts.invalid/example", "@type": "Product", name: "B" }),
    json({ "@type": "Product", name: "No context" }),
    json(typed("Service", { offers: ref("relative") })),
  ]);
  assert.ok(result.of("Product").every((p) => p.uncertain));
  assert.ok(result.of("Offer").every((o) => o.uncertain));
  assert.ok(result.statuses("READABLE").includes("UNKNOWN"));
  assert.ok(result.statuses("RELATION").every((s) => s === "UNKNOWN"));
  assert.ok(result.diagnostics.length >= 3);
});

test("Unreadable Collector blocks, damaged JSON and shadowed keys are distinct", () => {
  const result = read([
    { kind: "JSON-LD", raw: "", diagnostic: "invalid-json-omitted" },
    { kind: "JSON-LD", raw: "{invalid" },
    { ...json(typed("Offer", { price: 2 })), diagnostic: "duplicate-json-keys" },
    {
      kind: "JSON-LD",
      raw: '{"@context":"https://schema.org","@type":"Offer","price":3,"price":4}',
    },
    json(typed("Offer", { price: 0 })),
  ]);
  assert.deepEqual(result.statuses("READABLE"), ["UNKNOWN", "FAIL", "UNKNOWN", "UNKNOWN", "PASS"]);
  assert.deepEqual(
    result.of("Offer").map((e) => e.uncertain),
    [true, true, false],
  );
  assert.equal(result.of("Offer").at(-1).fields.price[0].value, 0);
});

test("Microdata evidence, itemref and two offers are preserved independently of parentScopeId", () => {
  const scope = (id, type, evidence) => ({
    kind: "Microdata",
    nodeId: id,
    scopeId: id,
    type: schema + type,
    evidence,
    raw: "",
    fields: { price: "misleading" },
  });
  const edge = (scopeId) => ({ property: "offers", nodeId: scopeId, scopeId, via: "itemscope" });
  const price = (nodeId, value) => ({
    property: "price",
    nodeId,
    value,
    via: "value",
    text: value + " Kč",
  });
  const result = read(
    [
      scope("p", "Product", [
        edge("a"),
        edge("b"),
        {
          property: "description",
          via: "textContent",
          nodeId: "outside",
          value: "Popis",
          text: "Popis",
        },
      ]),
      scope("a", "Offer", [price("x", "199.00")]),
      scope("b", "Offer", [price("y", "299")]),
      { ...scope("c", "Offer", []), parentScopeId: "p" },
      {
        kind: "Microdata",
        nodeId: "outside",
        scopeId: null,
        type: null,
        raw: "",
        property: "description",
        evidence: [
          {
            property: "description",
            via: "textContent",
            nodeId: "outside",
            value: "Popis",
            text: "Popis",
          },
        ],
      },
    ],
    { x: { tag: "data" }, y: { tag: "data" }, outside: { tag: "span" } },
  );
  assert.deepEqual(result.diagnostics, []);
  const [product] = result.of("Product");
  assert.equal(product.relations.length, 2);
  const description = product.fields.description[0];
  assert.equal(description.value, "Popis");
  assert.equal(result.proofs.get(description.evidenceId).evidenceIndex, 2);
  assert.equal(result.proofs.get(description.evidenceId).scopeId, "p");
  assert.equal(result.proofs.get(description.evidenceId).nodeId, "outside");
  const field = result.of("Offer")[0].fields.price[0];
  assert.equal(field.value, "199.00");
  assert.equal(field.via, "value");
  assert.equal(field.text, "199.00 Kč");
  assert.deepEqual(result.statuses("RELATION"), ["PASS", "PASS"]);
});

test("RDFa vocabulary, repeated values, unsupported prefix and OG stay separate", () => {
  const item = (nodeId, property, value) => ({ nodeId, property, via: "content", value, text: "" });
  const result = read(
    [
      {
        kind: "RDFa",
        nodeId: "p",
        scopeId: "p",
        raw: '<div typeof="Product" vocab="https://schema.org/">',
        type: "Product",
        evidence: [item("a", "name", "A"), item("b", "name", "B")],
      },
      {
        kind: "RDFa",
        nodeId: "other",
        scopeId: "other",
        type: "x:Product",
        raw: "",
        evidence: [item("c", "x:name", "C")],
      },
      {
        kind: "RDFa",
        nodeId: "og",
        scopeId: null,
        type: null,
        raw: "",
        evidence: [item("og", "og:price", "299")],
      },
    ],
    { a: { tag: "meta" }, b: { tag: "meta" }, c: { tag: "meta" } },
  );
  assert.deepEqual(result.statuses("READABLE"), ["PASS", "UNKNOWN", "PASS"]);
  assert.deepEqual(
    result.of("Product").flatMap((e) => e.fields.name.map((v) => v.value)),
    ["A", "B"],
  );
  assert.equal(result.of("Offer").length, 0);
});

test("Bounded parsing, safe dictionaries, RFC 6901 escaping and exact decimal literals", () => {
  let deep = {};
  for (let i = 0; i < 150; i++) deep = { nested: deep };
  const result = read([
    json(typed("Product", deep)),
    {
      kind: "JSON-LD",
      raw: '{"@context":"https://schema.org","@type":"Offer","price":0.123456789012345679,"a~/b":false,"__proto__":"text"}',
    },
  ]);
  assert.ok(result.diagnostics.some((d) => d.code === "LIMIT_REACHED"));
  const fields = result.of("Offer")[0].fields;
  assert.equal(fields.price[0].value, "0.123456789012345679");
  assert.equal(fields["a~/b"][0].value, false);
  assert.equal(result.proofs.get(fields["a~/b"][0].evidenceId).pointer, "/a~0~1b");
  assert.equal(Object.getPrototypeOf(fields), null);
});

test("Explicitly wrong relation fails, dangling price specification only prevents an offer comparison", () => {
  const result = read([
    json(
      typed("ProductGroup", {
        hasVariant: [
          { "@type": "Offer" },
          {
            "@type": "Product",
            offers: {
              "@type": "Offer",
              price: 199,
              priceSpecification: ref("#missing"),
            },
          },
        ],
      }),
    ),
  ]);
  const group = result.of("ProductGroup")[0];
  assert.equal(group.relations.length, 1);
  assert.equal(result.of("Product")[0].uncertain, false);
  assert.equal(result.of("Offer").find((e) => e.fields.price).uncertain, true);
  assert.deepEqual(result.statuses("RELATION").sort(), ["FAIL", "PASS", "PASS", "UNKNOWN"]);
});

test("Cross-vocabulary scope collisions, foreign node IDs and bare nesting cannot add edges", () => {
  const result = read([
    {
      kind: "Microdata",
      nodeId: "p",
      scopeId: "p",
      type: schema + "Product",
      raw: "",
      evidence: [
        { property: "offers", via: "itemscope", nodeId: "r", scopeId: "r" },
        { property: "offers", via: "itemscope", nodeId: "r", scopeId: "m" },
        { property: "price", via: "value", nodeId: "foreign", value: "10" },
      ],
    },
    { kind: "RDFa", nodeId: "r", scopeId: "r", type: "schema:Offer", raw: "", evidence: [] },
    {
      kind: "Microdata",
      nodeId: "m",
      scopeId: "m",
      parentScopeId: "p",
      type: schema + "Offer",
      raw: "",
      evidence: [],
    },
  ]);
  assert.equal(result.of("Product")[0].relations.length, 0);
  assert.equal(result.of("Product")[0].fields.price, undefined);
  assert.deepEqual(result.statuses("RELATION"), ["UNKNOWN", "UNKNOWN"]);
});

test("RDFa explicit inverse offer edge with repeated properties, no parsing of arbitrary HTML", () => {
  const result = read(
    [
      {
        kind: "RDFa",
        scopeId: "o",
        nodeId: "o",
        type: "schema:Offer",
        raw: "",
        evidence: [
          { nodeId: "p", property: "schema:itemOffered", via: "typeof", scopeId: "p" },
          { nodeId: "a", property: schema + "price", via: "content", value: "99", text: "99 Kč" },
          { nodeId: "b", property: schema + "price", via: "content", value: "109", text: "109 Kč" },
        ],
      },
      { kind: "RDFa", scopeId: "p", nodeId: "p", type: schema + "Service", raw: "", evidence: [] },
      {
        kind: "RDFa",
        scopeId: "u",
        nodeId: "u",
        type: "Product",
        raw: '<div class="x" typeof="Product">',
        evidence: [],
      },
    ],
    { a: { tag: "span" }, b: { tag: "span" } },
  );
  assert.deepEqual(result.statuses("READABLE"), ["PASS", "PASS", "UNKNOWN"]);
  const service = result.of("Service")[0],
    offer = result.of("Offer")[0];
  assert.equal(service.relations[0].to, offer.id);
  assert.equal(service.relations[0].property, "offers");
  assert.deepEqual(
    offer.fields.price.map((item) => item.value),
    ["99", "109"],
  );
});

test("Unsupported or masked references stay isolated, no network context lookup", () => {
  const original = globalThis.fetch;
  let calls = 0;
  try {
    globalThis.fetch = () => {
      calls++;
      throw Error("unexpected network");
    };
    const result = read([
      json(typed("Offer", { ...ref("https://www.o2.cz/⟦AXO-skryto⟧"), price: 199 })),
      json(typed("Product", { offers: ref("https://www.o2.cz/⟦AXO-skryto⟧") })),
      json({ "@context": "https://contexts.invalid/example", "@type": "Product", price: "123" }),
      json({ "@context": { "@vocab": schema, item: "offers" }, "@type": "Offer", price: "123" }),
    ]);
    assert.ok(result.statuses("RELATION").every((status) => status === "UNKNOWN"));
    assert.equal(result.entities.flatMap((e) => e.relations).length, 0);
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = original;
  }
});

test("Duplicate forward and reversed links, repeated values and a genuine object graph cycle stay bounded", () => {
  const result = read([
    json({
      "@context": schema,
      "@graph": [
        {
          "@type": "Product",
          ...ref("#a"),
          offers: [ref("#o"), ref("#o")],
          isRelatedTo: ref("#b"),
        },
        { "@type": "Product", ...ref("#b"), isRelatedTo: ref("#a") },
        { "@type": "Offer", ...ref("#o"), price: [0, 0], "@reverse": { offers: ref("#a") } },
      ],
    }),
  ]);
  const [a, b] = result.of("Product");
  assert.equal(a.relations.length, 2);
  assert.equal(b.relations[0].to, a.id);
  assert.equal(a.relations.find((r) => r.property === "offers").evidenceIds.length, 3);
  assert.equal(result.of("Offer")[0].fields.price.length, 2);
  assert.deepEqual(result.statuses("RELATION"), ["PASS", "PASS", "PASS"]);
});

test("Malformed structural keywords cannot turn arbitrary data into an offer or a price", () => {
  const result = read([
    json(typed("Offer", { "@reverse": { price: 100 } })),
    json(typed("Product", { offers: {} })),
    json(typed("Product", { "@id": { "@type": "Offer", price: 999 } })),
    json(typed("Product", { "@unknown": { "@type": "Offer", price: 999 } })),
  ]);
  assert.ok(result.of("Offer").every((e) => !e.fields.price));
  assert.ok(result.of("Product").every((e) => !e.relations.length));
  assert.ok(!result.statuses("RELATION").includes("PASS"));
});

test("An unsupported named graph is inventory only, keeping language and nested values", () => {
  const result = read([
    json({
      "@context": schema,
      "@id": "#named",
      "@graph": [{ "@type": "Product", name: { "@value": "Produkt", "@language": "cs" } }],
    }),
  ]);
  assert.deepEqual(result.statuses("READABLE"), ["UNKNOWN"]);
  assert.equal(result.of("Product")[0].uncertain, true);
  const literal = result.entities.find((e) => e.fields["@value"]);
  assert.equal(literal.fields["@language"][0].value, "cs");
  assert.equal(literal.fields["@value"][0].value, "Produkt");
});

test("A global limit keeps earlier evidence and explicitly counts unexamined blocks", () => {
  const result = read([
    json(typed("Product", { name: "A" })),
    json(Array(100000).fill(null)),
    json(typed("Product", { name: "B" })),
    json(typed("Service")),
  ]);
  assert.deepEqual(
    result.of("Product").map((p) => p.fields.name[0].value),
    ["A"],
  );
  const skipped = result.results.find((r) => r.context.skipped);
  assert.equal(skipped.context.firstSkipped, "blocks:3");
  assert.equal(skipped.context.skipped, 2);
  assert.equal(skipped.status, "UNKNOWN");
  assert.equal(skipped.reasonCode, "LIMIT_REACHED");
});
