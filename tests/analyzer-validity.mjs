import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/analyzer/index.js";
import { snapshot } from "./analyzer/fixture.mjs";

const name = "Připojení Plus";
const areas = { main: "body", product: "card", priceBox: "box" };
const end = "2026-04-30";
const offer = {
  "@type": "Offer",
  name: "Akční cena",
  price: 500,
  priceCurrency: "CZK",
  validThrough: end,
};
const row = (value, options = {}) => ({ value, headingId: "title", areas, ...options });
function check({
  offers = [offer],
  visible = [row("Nabídka platí do 30. 4. 2026")],
  time = "2026-04-02T03:00:00Z",
  meta = [],
  errors = [],
  price = true,
} = {}) {
  const data = snapshot({
    time,
    meta,
    errors,
    visible,
    nodes: { card: { tag: "article", parentId: "body" }, box: { tag: "div", parentId: "card" } },
    headings: [{ level: 2, text: name, nodeId: "title", areas: { product: "card" } }],
    priceSources: price
      ? [
          {
            areas,
            amount: "500",
            raw: "500 Kč",
            currency: "CZK",
            via: "textNode",
            contextStatus: "known",
            offer: {
              cardId: "card",
              boxId: "box",
              headingId: "title",
              name,
              nameStatus: "known",
              role: "unknown",
            },
          },
        ]
      : [],
    blocks: [
      {
        kind: "JSON-LD",
        raw: JSON.stringify({ "@context": "https://schema.org", "@type": "Service", name, offers }),
      },
    ],
  });
  const original = structuredClone(data);
  const run = () => analyze({ inputVersion: "1.0", snapshot: data });
  const r = run();
  assert.deepEqual(run(), r);
  assert.deepEqual(data, original);
  const results = r.results.filter((x) => x.ruleId.startsWith("VALIDITY."));
  const proofs = new Map(r.evidence.map((e) => [e.id, e]));
  for (const result of results) {
    assert.ok(result.offerId && result.evidenceIds.every((id) => proofs.has(id)));
    for (const section of ["structuredData", "offers"])
      assert.equal(r.sections[section].filter((id) => id === result.id).length, 1);
  }
  const one = (rule, key) => {
    const items = results.filter(
      (x) => x.ruleId === "VALIDITY." + rule && (!key || x.propertyKey === key),
    );
    assert.equal(items.length, 1, rule + " " + key);
    return items[0];
  };
  return {
    r,
    proofs,
    results,
    match: (key = "validThrough") => one("MATCH", key),
    active: (key = "offer") => one("ACTIVE", key),
    amount: r.results.filter((x) => x.ruleId === "OFFER.AMOUNT"),
  };
}

test("offer endpoints have independent references and one mismatch leaves price alone", () => {
  const visible = [row("Nabídka platí od 1. 4. 2026 do 30. dubna 2026.")];
  const base = { ...offer, validFrom: "2026-04-01" };
  const yes = check({ offers: [base], visible });
  assert.equal(yes.match().status, "PASS");
  assert.equal(yes.match("validFrom").status, "PASS");
  const changed = check({ offers: [{ ...base, validThrough: "2026-04-29" }], visible });
  const result = changed.match();
  assert.equal(result.status, "FAIL");
  assert.equal(result.expected.normalized, end);
  assert.equal(result.actual.normalized, "2026-04-29");
  assert.equal(result.actual.original, "2026-04-29");
  assert.match(result.expected.original, /30\. dubna/);
  const refs = result.evidenceIds.map((id) => changed.proofs.get(id));
  assert.ok(refs.some((e) => e.pointer === "/offers/0/validThrough"));
  assert.ok(refs.some((e) => e.occurrenceId === "visible:1"));
  assert.equal(changed.match("validFrom").status, "PASS");
  assert.equal(changed.amount[0].status, "PASS");
  assert.equal(changed.amount[0].context.sourceId, yes.amount[0].context.sourceId);
});
test("snapshot time uses Prague calendar day and explicit instants, independently of HTML", () => {
  const declared = { ...offer, validFrom: "2026-04-01" };
  for (const [time, reason] of [
    ["2026-03-31T21:59:59Z", "NOT_STARTED"],
    ["2026-03-31T22:00:00Z", "ACTIVE"],
    ["2026-04-30T21:59:59Z", "ACTIVE"],
    ["2026-04-30T22:00:00Z", "EXPIRED"],
    ["2026-05-01T00:01:00+02:00", "EXPIRED"],
    ["2026-04-30", "UNKNOWN_SNAPSHOT_TIME"],
    ["", "UNKNOWN_SNAPSHOT_TIME"],
  ]) {
    const data = check({ offers: [declared], time });
    assert.equal(data.active().reasonCode, reason, time);
    assert.equal(data.active().context.timeZone, "Europe/Prague");
    assert.equal(data.active().expected.original, time);
    assert.equal(data.match().status, "PASS");
  }
  const endInstant = "2026-04-30T13:00:00+02:00";
  for (const [time, reason] of [
    ["2026-04-30T11:00:00Z", "ACTIVE"],
    ["2026-04-30T11:00:00.001Z", "EXPIRED"],
  ]) {
    const data = check({ time, offers: [{ ...offer, validThrough: endInstant }] });
    assert.equal(data.active().reasonCode, reason);
    assert.equal(data.match().status, "UNKNOWN");
  }
});
test("activation in December is not the offer's end in April", () => {
  const data = check({
    visible: [row("Při aktivaci od 1. do 27. prosince 2026 získáte měsíc zdarma.")],
    time: "2026-12-10T12:00:00Z",
  });
  assert.equal(data.match().status, "UNKNOWN");
  assert.equal(data.match().reasonCode, "DIFFERENT_TIME_CONDITION");
  assert.equal(data.match().context.references[0].kind, "activation");
  assert.equal(data.match().context.references[0].normalized, "2026-12-27");
  assert.equal(data.active().reasonCode, "EXPIRED");
  assert.equal(data.active().severity, "warning");
  // Issue 13, 04–05: an expired declaration says nothing about the price of today.
  // The earlier expectation of PASS contradicted the EXPIRED result two lines above.
  assert.deepEqual([data.amount[0].status, data.amount[0].reasonCode], ["UNKNOWN", "PAST_PRICE"]);
  assert.equal(
    check({ visible: [row("Platnost nabídky do 27. 12. 2026")] }).match().status,
    "FAIL",
  );
});
test("no borrowing from metadata, collapsed FAQ or invalid date, expanded local proof may qualify", () => {
  const hint = row("Nabídka platí do 27. 12. 2026", {
    areas: { ...areas, faq: "faq", answer: "answer" },
    visibility: { collapsed: true },
  });
  const meta = [{ key: "description", value: "Nabídka platí do 27. 12. 2026" }];
  const hidden = check({ visible: [hint], meta });
  assert.equal(hidden.match().reasonCode, "HIDDEN_REFERENCE");
  assert.equal(hidden.match().status, "UNKNOWN");
  assert.equal(
    check({ visible: [row("Nabídka platí do 27. prosince"), hint], meta }).match().reasonCode,
    "MISSING_YEAR",
  );
  assert.equal(check({ visible: [row("Nabídka platí do 31. 2. 2026")] }).match().status, "UNKNOWN");
  hint.visibility = { collapsed: false };
  assert.equal(check({ visible: [hint], meta }).match().status, "FAIL");
  assert.equal(
    check({ visible: [hint, row("Nabídka platí do 30. 4. 2026")] }).match().status,
    "UNKNOWN",
  );
  assert.equal(
    check({ visible: [hint], errors: [{ stage: "collect" }] }).match().status,
    "UNKNOWN",
  );
});
test("invalid or reversed declarations and missing counterpart are not discrepancies", () => {
  for (const bad of [
    { validThrough: "2026-02-29" },
    { validThrough: "30.4.2026" },
    { validFrom: "2026-05-01" },
    { validThrough: [end, "2026-12-01"] },
    { validThrough: "⟦AXO-skryto⟧" },
  ]) {
    const data = check({ offers: [{ ...offer, ...bad }] });
    assert.equal(data.active().status, "UNKNOWN");
    assert.equal(data.match().status, "UNKNOWN");
  }
  const data = check({ offers: [{ ...offer, validThrough: undefined }] });
  assert.equal(data.match().actual.state, "absent");
  assert.equal(data.match().status, "UNKNOWN");
});
test("priceValidity is separate from Offer, duration, and linked UnitPriceSpecification limits", () => {
  const declaration = {
    ...offer,
    priceValidUntil: "2026-03-29",
    priceSpecification: {
      "@type": "UnitPriceSpecification",
      validThrough: "2026-03-29",
      billingDuration: "P24M",
    },
  };
  const data = check({
    offers: [declaration],
    visible: [row("Nabídka platí do 30. 4. 2026"), row("Akční cena platí do 29. 3. 2026")],
  });
  assert.equal(data.match().status, "PASS");
  assert.equal(data.match("priceValidUntil").status, "PASS");
  assert.equal(data.active().reasonCode, "ACTIVE");
  assert.equal(data.active("price").reasonCode, "EXPIRED");
  const refs = data.match("priceValidUntil").evidenceIds.map((id) => data.proofs.get(id));
  assert.ok(refs.some((e) => e.pointer === "/offers/0/priceSpecification/validThrough"));
  assert.ok(refs.some((e) => e.pointer === "/offers/0/priceValidUntil"));
  assert.equal(check({ offers: [declaration] }).match("priceValidUntil").status, "UNKNOWN");
  const conflict = { ...declaration, priceValidUntil: "2026-04-01" };
  assert.equal(check({ offers: [conflict] }).active("price").status, "UNKNOWN");
});
test("different campaigns, detached terms and multiple offers cannot substantiate a comparison", () => {
  const named = { ...offer, name: "Jarní nabídka – akční cena" };
  for (const props of [
    { offers: [named], visible: [row("Letní nabídka platí do 27. 12. 2026")] },
    { offers: [named, { ...offer, name: "Letní nabídka – akční cena" }] },
    {
      visible: [row("Nabídka platí do 27. 12. 2026", { areas: { main: "body" }, headingId: null })],
    },
    { price: false },
  ]) {
    const data = check(props);
    const items = data.results.filter((r) => r.ruleId === "VALIDITY.MATCH");
    assert.ok(items.length && items.every((r) => r.status === "UNKNOWN"));
    assert.ok(data.results.some((r) => r.ruleId === "VALIDITY.ACTIVE"));
  }
});
test("ordinary price with no date is not a missing promotion", () => {
  const regular = { ...offer, name: "Běžná cena", validThrough: undefined };
  assert.equal(check({ offers: [regular], visible: [] }).results.length, 0);
});

test("a time or condition after a date cannot corroborate a bare day", () => {
  for (const value of [
    "Nabídka platí do 30. 4. 2026, 12:00.",
    "Nabídka platí do 27. 12. 2026 v rámci letní kampaně.",
    "Nabídka platí do 27. 12. 2026 nebo do vyprodání zásob.",
    "Nabídka platí do 2026-04-29T12:00",
    "Nabídka platí do 30. 4. 2026 – pouze pro stávající zákazníky.",
  ]) {
    assert.equal(check({ visible: [row(value)] }).match().status, "UNKNOWN", value);
  }
});
test("never combine dates on unrelated specifications or select the first campaign name", () => {
  const spec = { "@type": "UnitPriceSpecification" };
  const declarations = [
    { ...spec, priceType: "SalePrice", validThrough: "2026-03-29" },
    { ...spec, priceType: "RegularPrice", validFrom: "2026-03-01" },
  ];
  const names = ["Jarní nabídka – akční cena", "Letní nabídka – akční cena"];
  for (let i = 0; i < 2; i++) {
    const data = check({ offers: [{ ...offer, priceSpecification: declarations.reverse() }] });
    assert.equal(data.active("price").status, "UNKNOWN");
    assert.equal(data.match("priceValidUntil").status, "UNKNOWN");
    const several = check({
      offers: [{ ...offer, name: names.reverse() }],
      visible: [row("Jarní nabídka platí do 27. 12. 2026")],
    });
    assert.equal(several.match().status, "UNKNOWN");
  }
});
test("campaign or heading mismatch within a card is unresolved", () => {
  for (const item of [
    row("Akce platí do 27. 12. 2026", { headingId: "other" }),
    row("Letní nabídka platí do 27. 12. 2026"),
  ]) {
    assert.equal(check({ visible: [item] }).match().status, "UNKNOWN");
  }
});
