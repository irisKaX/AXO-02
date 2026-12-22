import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/analyzer/index.js";
import { snapshot } from "./analyzer/fixture.mjs";

// A visible price note can be shared by both roles. Only the promotional
// price in the box receives the introductory benefit.
function check({ name = "Komfort + HBO Max", plans, reverse = false, reverseHTML = false }) {
  const areas = { product: "card", main: "body" };
  const visible = [],
    priceSources = [],
    offers = [];
  for (const [i, plan] of plans.entries()) {
    const { html, sd, amount = 199, price = 199, base = 399, hidden = false, extra = {} } = plan;
    const boxId = "box" + i;
    const periodId = html ? "period" + i : null;
    const scope = { ...areas, priceBox: boxId };
    visible.push({ nodeId: "label" + i, value: "Samostatně", areas: scope });
    if (html) visible.push({ nodeId: periodId, value: html, areas: scope, visibility: { hidden } });
    const source = (role, n, basis) => {
      const nodeId = role + i;
      priceSources.push({
        nodeId,
        occurrenceId: "priceSources:" + nodeId,
        areas: scope,
        amount: String(n),
        raw: n + " Kč",
        currency: "CZK",
        via: "textNode",
        contextStatus: "known",
        offer: {
          cardId: "card",
          headingId: "heading",
          name,
          nameStatus: "known",
          boxId,
          role,
          basis,
          previousId: base ? "regular" + i : null,
          label: "Samostatně",
          labelId: "label" + i,
          period: html,
          periodId,
        },
      });
    };
    if (base) {
      source("regular", base, "struck/old-price");
      offers.push({ "@type": "Offer", name: "Běžná cena", price: base, priceCurrency: "CZK" });
    }
    source(base ? "promotional" : "unknown", amount, base ? "emphasis-with-old-price" : null);
    const title =
      name === "Komfort + HBO Max"
        ? "Oneplay Komfort s HBO Max – akční cena HBO Max za 0 Kč"
        : "Cena samostatně";
    offers.push({
      "@type": "Offer",
      name: [title, sd, base ? "(sleva z běžné ceny " + base + " Kč)" : ""]
        .filter(Boolean)
        .join(" "),
      price,
      priceCurrency: "CZK",
      ...extra,
    });
  }
  if (reverse) offers.reverse();
  if (reverseHTML) {
    visible.reverse();
    priceSources.reverse();
  }
  const raw = snapshot({
    nodes: { card: { tag: "article", parentId: "body" } },
    visible,
    priceSources,
    headings: [{ nodeId: "heading", level: 1, text: name, areas }],
    blocks: [
      {
        kind: "JSON-LD",
        raw: JSON.stringify({ "@context": "https://schema.org", "@type": "Product", name, offers }),
      },
    ],
  });
  const result = analyze({ inputVersion: "1.0", snapshot: raw });
  const rows = (key) => result.results.filter((r) => r.ruleId === "OFFER." + key);
  const amounts = rows("AMOUNT");
  const regular = amounts.find((r) => r.context.role === "regular");
  const current = amounts.find((r) => r.offerId !== regular?.offerId);
  const period = rows("PERIOD").find((r) => r.offerId === current?.offerId);
  return { result, amounts, regular, current, period };
}

const first = "na první měsíc";
for (const other of ["na první rok", "na prvních šest měsíců"]) {
  for (const [html, sd] of [
    [other, first],
    [first, other],
  ]) {
    for (const price of [199, 249])
      test("independent period conflict " + html + " vs " + sd + " with SD price " + price, () => {
        const { amounts, regular, current, period, result } = check({
          plans: [{ html, sd, price }],
        });
        assert.equal(amounts.length, 2);
        assert.equal(regular.status, "PASS");
        assert.equal(current.status, "UNKNOWN");
        assert.match(current.explanation, /období|dob[auy]|časov/u);
        assert.equal(period.status, "FAIL");
        assert.equal(period.expected.original, html);
        assert.ok(period.actual.original.includes(sd));
        const evidence = result.evidence.filter((e) => current.evidenceIds.includes(e.id));
        assert.ok(evidence.some((e) => e.nodeId === "period0"));
        assert.ok(evidence.some((e) => e.pointer === "/offers/1/name"));
      });
  }
}

const family = "Datový balíček pro cesty";
for (const [html, sd] of [
  ["na prvních šest měsíců", "na prvních 6 měsíců"],
  ["na první rok", "na 1. rok"],
  ["na první 2 týdny", "na první dva týdny"],
  ["na prvních deset dnů", "na prvních 10 dní"],
  ["na prvních dvanáct měsíců", "na prvních 12 měsíců"],
  ["měsíčně", "za měsíc"],
]) {
  test("equivalent terms and a real isolated mismatch outside Oneplay: " + html, () => {
    for (const price of [67, 83]) {
      const { amounts, current, period } = check({
        name: family,
        plans: [{ html, sd, price, amount: 67, base: null }],
      });
      assert.equal(amounts.length, 1);
      assert.equal(period.status, "PASS");
      assert.equal(current.status, price === 67 ? "PASS" : "FAIL");
      assert.equal(current.expected.normalized, "67");
      assert.equal(current.actual.normalized, String(price));
    }
  });
}

test("missing, unreadable and contradictory terms on either side cannot authorise a price", () => {
  for (const term of [
    undefined,
    "na prvních několik měsíců",
    "na první měsíc nebo na první rok",
    "na první období",
  ]) {
    for (const [html, sd] of [
      [first, term],
      [term, first],
    ]) {
      const { current, regular, period } = check({ plans: [{ html, sd }] });
      assert.equal(current.status, "UNKNOWN", JSON.stringify({ html, sd }));
      assert.equal(regular.status, "PASS");
      assert.equal(period.status, "UNKNOWN");
      const side = html === first ? period.actual : period.expected;
      assert.equal(side.state, term ? "ambiguous" : "absent");
    }
  }
  const obscured = check({ plans: [{ html: first, sd: first, hidden: true }] });
  assert.equal(obscured.current.status, "UNKNOWN");
  assert.equal(obscured.regular.status, "PASS");
});

test("billing, commitment, activation and validity are not the duration of a benefit", () => {
  for (const sd of [
    "měsíčně",
    "se závazkem na 1 měsíc",
    "při aktivaci v prvním měsíci",
    "s platností na první měsíc",
    undefined,
  ]) {
    const { current, period } = check({
      plans: [{ html: first, sd, extra: { billingDuration: "P1M", validThrough: "2027-12-31" } }],
    });
    assert.equal(current.status, "UNKNOWN", sd);
    assert.equal(period.status, "UNKNOWN");
  }
  for (const date of ["2026-04-30", "2030-01-01"]) {
    const { current } = check({
      plans: [{ html: first, sd: first, extra: { validThrough: date, billingDuration: "P24M" } }],
    });
    assert.equal(current.status, "PASS");
  }
  assert.equal(check({ plans: [{}] }).current.status, "PASS");
});

test("duration separates equal-priced alternatives even after reordering, without elimination", () => {
  const short = {
    html: "na první tři týdny",
    sd: "na první 3 týdny",
    base: null,
    amount: 65,
    price: 65,
  };
  const long = {
    html: "na prvních osm týdnů",
    sd: "na prvních 8 týdnů",
    base: null,
    amount: 65,
    price: 65,
  };
  for (const reverse of [false, true])
    for (const reverseHTML of [false, true]) {
      const run = (edit) =>
        check({ name: family, reverse, reverseHTML, plans: [short, { ...long, ...edit }] }).amounts;
      for (const price of [65, 71]) {
        const amounts = run({ price });
        assert.equal(amounts.length, 2);
        assert.equal(
          amounts.find((r) => r.context.sourceId === "priceSources:unknown0")?.status,
          "PASS",
        );
        assert.equal(
          amounts.find((r) => r.context.sourceId === "priceSources:unknown1")?.status,
          price === 65 ? "PASS" : "FAIL",
        );
      }
      const partial = run({ html: undefined, price: 71 });
      assert.ok(!partial.some((r) => r.status === "FAIL"));
      assert.ok(partial.some((r) => r.status === "UNKNOWN"));
    }
});
