import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/analyzer/index.js";
import { snapshot } from "./analyzer/fixture.mjs";

function run(edit = () => {}) {
  const name = "Síť pro domácnost";
  const product = { name, "@type": "Service", offers: [] };
  const headings = [{ nodeId: "heading", level: 1, text: name, areas: { product: "card" } }];
  const visible = [],
    priceSources = [];
  for (const [boxId, label, prices, base, mode] of [
    ["single", "Samostatně", [81, 51], "Běžná cena", ""],
    ["bundle", "V O₂ Spolu", [51, 31], "Cena v rámci balíčku O2 Spolu", "O2 Spolu "],
  ]) {
    const areas = { product: "card", priceBox: boxId };
    const labelId = "label" + boxId,
      periodId = "period" + boxId;
    const period = "na první měsíc";
    visible.push(
      { value: label, nodeId: labelId, areas },
      { value: period, nodeId: periodId, areas },
    );
    for (const [i, role] of ["regular", "promotional"].entries()) {
      const amount = String(prices[i]);
      priceSources.push({
        nodeId: role + boxId,
        occurrenceId: "priceSources:" + role + boxId,
        areas,
        amount,
        raw: amount + " Kč",
        currency: "CZK",
        via: "textNode",
        contextStatus: "known",
        offer: {
          name,
          role,
          boxId,
          labelId,
          label,
          periodId,
          period,
          cardId: "card",
          headingId: "heading",
          nameStatus: "known",
          basis: i ? "emphasis-with-old-price" : "struck/old-price",
          previousId: "regular" + boxId,
        },
      });
      // Explanatory numbers deliberately disagree with the actual base prices.
      const action =
        "Akční cena zabezpečení za 0 Kč na první měsíc (sleva z běžné ceny " + mode + "123 Kč)";
      product.offers.push({
        "@type": "Offer",
        name: name + " – " + (i ? action : base),
        price: amount,
        priceCurrency: "CZK",
      });
    }
  }
  edit(product.offers, priceSources, visible);
  const raw = snapshot({
    visible,
    headings,
    priceSources,
    nodes: { card: { tag: "article", parentId: "body" } },
    blocks: [
      { kind: "JSON-LD", raw: JSON.stringify({ "@context": "https://schema.org", ...product }) },
    ],
  });
  const r = analyze({ inputVersion: "1.0", snapshot: raw });
  return { r, amounts: r.results.filter((x) => x.ruleId === "OFFER.AMOUNT") };
}

test("complete regular/discount pairs carry proof independent of all amounts and ordering", () => {
  for (const index of [-1, 0, 1, 2, 3]) {
    const { amounts, r } = run((offers, sources) => {
      if (index >= 0) offers[index].price = "777";
      offers.reverse();
      sources.reverse();
    });
    assert.equal(amounts.length, 4);
    assert.equal(amounts.filter((a) => a.status === "PASS").length, index < 0 ? 4 : 3);
    assert.equal(amounts.filter((a) => a.status === "FAIL").length, index < 0 ? 0 : 1);
    for (const x of amounts) {
      assert.equal(x.context.resolution, "paired-discounts");
      assert.equal(
        x.context.sourceId,
        [
          "priceSources:regularsingle",
          "priceSources:promotionalsingle",
          "priceSources:regularbundle",
          "priceSources:promotionalbundle",
        ][3 - amounts.indexOf(x)],
      );
      const proof = r.evidence.filter((e) => x.evidenceIds.includes(e.id));
      assert.equal(
        proof.filter((e) => e.pointer?.endsWith("/name") && e.pointer.includes("/offers/")).length,
        4,
      );
      assert.ok(proof.some((e) => e.field === "offer.previousId"));
      assert.ok(proof.some((e) => e.excerpt === "Samostatně"));
    }
  }
});
test("no conjecture from role, a missing label, an unrelated campaign or a lone strong", () => {
  for (const edit of [
    (o, s, v) => (v[0].visibility = { hidden: true }),
    (o, s, v) => v.splice(0, 1),
    (o, s) => {
      s[1].offer.previousId = null;
    },
    (o, s) => {
      s[1].offer.basis = null;
      s[1].offer.role = "unknown";
    },
    (o) => {
      o[2].name = "Cena pro jinou nabídku v O2 Spolu";
    },
    (o) => {
      o[1].name = o[1].name.replace("zabezpečení", "letní výhodu");
    },
    (o) => {
      o[1].name = o[1].name.split("(")[0];
    },
    (o) => {
      o[1].name = o[1].name.replace("sleva", "odměna");
    },
    (o) => {
      o[0].description = "pouze pro stávající zákazníky";
    },
    (o) => o.push({ ...o[1] }),
  ]) {
    const { amounts } = run(edit);
    assert.ok(!amounts.some((x) => x.context.resolution === "paired-discounts"));
    assert.ok(!amounts.some((x) => x.status === "FAIL"));
  }
});
test("an empty old-price and a text-only benefit are not numeric sources", () => {
  const { amounts } = run((offers, prices, visible) => {
    offers.splice(2, 2);
    prices.splice(2, 2);
    visible.push({
      nodeId: "empty",
      areas: { product: "card", priceBox: "bundle" },
      value: "Výhodněji",
    });
  });
  assert.equal(amounts.length, 2);
  assert.ok(amounts.every((r) => r.status === "PASS" && r.actual.normalized !== "0"));
});
test("weak or contradictory box, negation or period evidence cannot justify a mismatch", () => {
  for (const edit of [
    (o, s, v) => {
      v[2].value = "Bez využití O₂ Spolu";
      s[2].offer.label = s[3].offer.label = v[2].value;
    },
    (o, s, v) => {
      v[2].value = "Neplatí pro O₂ Spolu";
      s[2].offer.label = s[3].offer.label = v[2].value;
    },
    (o) => {
      for (const r of o) r.name = r.name.replace("na první měsíc", "na prvních šest měsíců");
    },
    (o, s, v) => {
      for (const x of s) {
        const label = v[x.offer.boxId === "single" ? 2 : 0];
        x.offer.labelId = label.nodeId;
        x.offer.label = label.value;
      }
    },
  ]) {
    const { amounts } = run((o, s, v) => {
      edit(o, s, v);
      o[3].price = "777";
      o[1].price = "777";
    });
    assert.ok(
      !amounts.some((x) => x.context.resolution === "paired-discounts" || x.status === "FAIL"),
      String(edit),
    );
  }
});
