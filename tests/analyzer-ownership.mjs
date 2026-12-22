import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/analyzer/index.js";
import { snapshot } from "./analyzer/fixture.mjs";

// Deliberately overlapping names, shared numeric prices, distinct entity IDs.
// Build the HTML side independently of all changes to the declaration.
function run(
  edit,
  { names = ["Linka 5", "Linka 50", "Linka 50 Pro"], reverse = false, joint = false } = {},
) {
  const headings = [{ level: 1, text: "Připojení Síť" }],
    visible = [],
    priceSources = [],
    nodes = {};
  const variants = names.map((name, i) => {
    const cardId = "card" + i,
      headingId = "heading" + i;
    nodes[cardId] = { tag: "article", parentId: "body" };
    headings.push({ level: 2, text: name, nodeId: headingId, areas: { product: cardId } });
    const offers = [];
    function add(box, role, amount, label, title) {
      const boxId = cardId + box,
        areas = { product: cardId, priceBox: boxId };
      const term = {
        label,
        labelId: "label" + boxId,
        period: "na první měsíc",
        periodId: "period" + boxId,
      };
      if (role === "regular")
        visible.push(
          { nodeId: term.labelId, areas, value: label },
          { nodeId: term.periodId, areas, value: term.period },
        );
      priceSources.push({
        nodeId: role + boxId,
        areas,
        raw: amount + " Kč",
        amount: String(amount),
        currency: "CZK",
        via: "textNode",
        contextStatus: "known",
        offer: {
          cardId,
          headingId,
          boxId,
          name,
          nameStatus: "known",
          role,
          ...(joint ? term : {}),
          ...(role === "regular"
            ? { basis: "struck/old-price" }
            : role === "promotional"
              ? { basis: "emphasis-with-old-price", previousId: "regular" + boxId }
              : {}),
        },
      });
      offers.push({
        "@type": "Offer",
        name: "Síť " + name + " – " + title,
        price: amount,
        priceCurrency: "CZK",
      });
    }
    if (joint) {
      for (const [box, label, regular, mode] of [
        ["a", "Samostatně", "Běžná cena", ""],
        ["b", "V O₂ Spolu", "Cena v balíčku O₂ Spolu", "O₂ Spolu "],
      ]) {
        add(box, "regular", 450 + i, label, regular);
        add(
          box,
          "promotional",
          300 + i,
          label,
          "Akční cena na první měsíc (sleva z běžné ceny " + mode + "500 Kč)",
        );
      }
    } else add("x", "unknown", 210, null, "Akční cena");
    return { "@type": "Product", "@id": "#p" + i, name: "Síť tarif " + name, sku: "A" + i, offers };
  });
  edit(variants, visible, headings);
  if (reverse) {
    for (const v of variants) v.offers.reverse();
    variants.reverse();
    headings.reverse();
    priceSources.reverse();
    visible.reverse();
  }
  const doc = { "@context": "https://schema.org", "@type": "ProductGroup", hasVariant: variants };
  const data = snapshot({
    visible,
    headings,
    priceSources,
    nodes,
    blocks: [{ kind: "JSON-LD", raw: JSON.stringify(doc) }],
  });
  const result = analyze({ inputVersion: "1.0", snapshot: data });
  const amounts = result.results.filter((r) => r.ruleId === "OFFER.AMOUNT");
  const forName = (name) => amounts.filter((r) => r.context.productName === "Síť tarif " + name);
  return { result, amounts, forName };
}

const conflict = (r) => {
  assert.equal(r.status, "UNKNOWN");
  assert.equal(r.context.paired, false);
  assert.equal(r.reasonCode, "OFFER_IDENTITY_CONFLICT");
};
for (const reverse of [false, true]) {
  for (const price of [210, 211])
    test(
      "one foreign variant in ordinary pairing, price " + price + ", reversed " + reverse,
      () => {
        const { forName, result } = run(
          ([p]) => Object.assign(p.offers[0], { name: "Síť Linka 50 Pro – Akční cena", price }),
          { reverse },
        );
        const [item] = forName("Linka 5");
        conflict(item);
        assert.equal(item.expected.normalized, "210");
        assert.equal(item.actual.normalized, String(price));
        const refs = result.evidence.filter((e) => item.evidenceIds.includes(e.id));
        for (const text of [
          "Linka 5",
          "Síť tarif Linka 5",
          "Síť tarif Linka 50 Pro",
          "Síť Linka 50 Pro – Akční cena",
        ])
          assert.ok(
            refs.some((e) => e.excerpt === text),
            text,
          );
        assert.ok(refs.some((e) => e.pointer?.endsWith("/offers/0")));
        assert.equal(forName("Linka 50")[0].status, "PASS");
        assert.equal(forName("Linka 50 Pro")[0].status, "PASS");
        assert.equal(
          result.results.find((r) => r.ruleId === "OFFER.CURRENCY" && r.offerId === item.offerId)
            .status,
          "UNKNOWN",
        );
      },
    );
  for (const mode of ["rename", "swap", "one"])
    test("joint discounts reject " + mode + " of variants, reversed " + reverse, () => {
      const names = [
        "Extra Zábava + HBO Max",
        "Extra Sport + HBO Max",
        "Extra Sport Plus + HBO Max",
      ];
      const { forName, amounts } = run(
        ([p, q]) => {
          if (mode === "swap") [p.offers, q.offers] = [q.offers, p.offers];
          else
            for (const o of mode === "one" ? p.offers.slice(3) : p.offers)
              o.name = o.name.replace("Extra Zábava +", "Extra Sport s");
        },
        { names, reverse, joint: true },
      );
      const affected = amounts.filter((x) => x.reasonCode === "OFFER_IDENTITY_CONFLICT");
      assert.equal(affected.length, mode === "swap" ? 8 : mode === "one" ? 1 : 4);
      affected.forEach(conflict);
      assert.ok(!amounts.some((x) => x.status === "FAIL"));
      assert.equal(forName(names[2]).filter((x) => x.status === "PASS").length, 4);
      if (mode !== "swap")
        assert.equal(forName(names[1]).filter((x) => x.status === "PASS").length, 4);
    });
}
test("a private offer label, a legitimate short name and a generic role are not conflicting owners", () => {
  for (const name of [
    "Akční cena",
    "Jarní nabídka – Akční cena",
    "Linka 50 Pro",
    "Síť tarif Linka 50 Pro",
    "Linka 50 Pro – Akční cena",
    undefined,
  ]) {
    for (const price of [210, 242]) {
      const { forName } = run(([, , p]) => Object.assign(p.offers[0], { name, price }));
      assert.equal(forName("Linka 50 Pro")[0].status, price === 210 ? "PASS" : "FAIL", name);
    }
  }
});
test("variant names are complete token sequences, not number prefixes or campaign text", () => {
  const names = ["Modem 5", "Modem 5 Plus", "Modem 50"];
  for (const name of [
    "Modem 5 Plus",
    "Akční cena – Modem 5 Plus",
    "Modem 5 Plus: běžná cena",
    "Tarif Modem 5 Plus akční cena",
  ]) {
    const { forName } = run(([p]) => (p.offers[0].name = name), { names });
    conflict(forName(names[0])[0]);
    assert.equal(forName(names[1])[0].status, "PASS");
  }
  assert.equal(
    run(([p]) => (p.offers[0].name = "Modem 5 – Akční cena s doplňkem Modem 50"), {
      names,
    }).forName(names[0])[0].status,
    "PASS",
  );
});
test("multiple names or two explicit owners cannot prove one offer by order or amount", () => {
  for (const reverse of [false, true]) {
    const names = ["Linka 5", "Linka 50"];
    if (reverse) names.reverse();
    conflict(run(([p]) => (p.offers[0].name = names)).forName("Linka 5")[0]);
    const { amounts } = run(([p]) => (p.offers[0].itemOffered = { "@id": "#p1" }), { reverse });
    assert.ok(
      amounts
        .filter(
          (a) =>
            a.actual.normalized === "210" && a.context.productName !== "Síť tarif Linka 50 Pro",
        )
        .every((a) => a.status !== "FAIL"),
    );
    const shared = amounts.filter((a) => a.reasonCode === "OFFER_IDENTITY_CONFLICT");
    assert.equal(shared.length, 2);
    shared.forEach(conflict);
  }
});
test("a competing heading alone still blocks a conflict after removal of its declaration", () => {
  const { forName } = run((variants) => {
    variants[0].offers[0].name = "Linka 50 – Akční cena";
    variants.splice(1, 1);
  });
  conflict(forName("Linka 5")[0]);
});
test("a missing discriminating suffix is ambiguous for an incomplete shared name", () => {
  const { forName } = run(([p]) => (p.offers[0].name = "Optika – Akční cena"), {
    names: ["Optika Plus", "Optika Start"],
  });
  assert.equal(forName("Optika Plus")[0].status, "UNKNOWN");
  assert.equal(forName("Optika Plus")[0].reasonCode, "AMBIGUOUS_OFFER_IDENTITY");
});
test("an explicit competing SKU is a veto, not an instruction to reassign an offer", () => {
  const { forName } = run(([p]) => (p.offers[0].sku = "A1"));
  conflict(forName("Linka 5")[0]);
  assert.equal(forName("Linka 50")[0].status, "PASS");
});
test("a name conflict blocks page validity matching, while the independent clock still works", () => {
  const { result } = run(([p], visible) => {
    Object.assign(p.offers[0], { name: "Linka 50", validThrough: "2025-11-18" });
    visible.push({
      value: "Nabídka platí do 18. 11. 2025",
      areas: { product: "card0", priceBox: "card0x" },
      headingId: "heading0",
    });
  });
  assert.equal(result.results.find((r) => r.ruleId === "VALIDITY.MATCH").status, "UNKNOWN");
  assert.equal(result.results.find((r) => r.ruleId === "VALIDITY.ACTIVE").reasonCode, "EXPIRED");
});

test("commercial clauses do not swallow an explicit variant or a model number", () => {
  for (const name of [
    "Akční cena pro tarif Linka 50 – první měsíc",
    "Tarif: Linka 50 – Akční cena",
    "Síť – Linka 50 – Akční cena",
    "Linka 50 (běžná cena)",
    "Linka 50 samostatně",
  ]) {
    const { forName } = run(([p]) => (p.offers[0].name = name));
    conflict(forName("Linka 5")[0]);
  }
  for (const name of ["Linka 50 – Akční cena", "Tarif Neznámý – Akční cena"]) {
    const { forName } = run(([p]) => (p.offers[0].name = name), { names: ["Linka 5"] });
    assert.equal(forName("Linka 5")[0].status, "UNKNOWN");
  }
});
test("distinguish a full product from the shortened heading of its bundle", () => {
  const names = ["Klasik", "Klasik + TV"];
  const { forName } = run(
    ([p, q]) => {
      p.offers[0].name = "Klasik – běžná cena";
      q.offers[0].name = "Klasik – běžná cena";
    },
    { names },
  );
  assert.equal(forName("Klasik")[0].status, "PASS");
  assert.equal(forName("Klasik + TV")[0].status, "UNKNOWN");
});
test("repeating a SKU cannot increase certainty, missing or conflicting codes are distinct", () => {
  for (const sku of ["A0", ["A0", "A0"]]) {
    const { forName } = run(([p]) => {
      p.sku = sku;
      p.offers[0].sku = "other";
    });
    conflict(forName("Linka 5")[0]);
  }
  const { forName } = run(([p]) => {
    delete p.sku;
    p.offers[0].sku = ["A", "B"];
  });
  assert.equal(forName("Linka 5")[0].status, "UNKNOWN");
});
test("explicit variants include declared alternative names, but never names of price specifications", () => {
  const alias = "Cestovní sada";
  const { forName } = run(([p, q, r]) => {
    q.alternateName = alias;
    p.offers[0].name = alias + " – standardní cena";
    r.offers[0].priceSpecification = { "@type": "PriceSpecification", name: "Linka 5" };
  });
  conflict(forName("Linka 5")[0]);
  assert.equal(forName("Linka 50 Pro")[0].status, "PASS");
});

test("failed joint proof preserves a separately identifiable offer on the same card", () => {
  for (const reverse of [true, false]) {
    for (const index of [0, 1, 2]) {
      for (const price of [300, 499]) {
        const { forName } = run(
          ([p, q]) => {
            p.offers[index].name = q.offers[index].name;
            p.offers[3].price = price;
          },
          { reverse, joint: true },
        );
        const rows = forName("Linka 5");
        assert.equal(rows.filter((r) => r.reasonCode === "OFFER_IDENTITY_CONFLICT").length, 1);
        assert.equal(rows.filter((r) => r.status !== "UNKNOWN").length, 1);
        const independent = rows.find(
          (r) => r.context.sourceId === "priceSources:" + (reverse ? 9 : 4),
        );
        assert.equal(independent?.context.resolution, "explicit-context");
        assert.equal(independent.status, price === 300 ? "PASS" : "FAIL");
      }
    }
  }
});
test("an explicit SKU for a different visible variant cannot overrule the matching name", () => {
  for (const reverse of [true, false]) {
    const { result } = run(
      (variants, visible) => {
        variants.splice(1, 1);
        visible.push({
          nodeId: "sku",
          value: "SKU: A0",
          headingId: "heading1",
          areas: { product: "card1" },
        });
      },
      { reverse },
    );
    const owner = result.entities.find((e) => e.fields?.sku?.[0]?.value === "A0");
    const identity = result.results.find(
      (r) => r.ruleId === "PRODUCT.IDENTITY" && r.productId === owner.id,
    );
    assert.equal(identity.status, "UNKNOWN");
    assert.equal(identity.reasonCode, "PRODUCT_IDENTITY_CONFLICT");
    const proof = result.evidence.filter((e) => identity.evidenceIds.includes(e.id));
    for (const text of ["SKU: A0", "Linka 5", "Linka 50", "Síť tarif Linka 5"])
      assert.ok(
        proof.some((e) => e.excerpt === text),
        text,
      );
    assert.ok(
      !result.results.some(
        (r) => r.productId === owner.id && r.ruleId === "OFFER.AMOUNT" && r.status !== "UNKNOWN",
      ),
    );
  }
});
test("model names in scoped offer titles remain distinct from beneficiaries and price clauses", () => {
  for (const name of [
    "Akční cena pro Linka 50",
    "Cena pro tarif Linka 50 na první měsíc",
    "Linka 50 pro nové zákazníky",
    "Linka 50 (samostatně)",
  ]) {
    const { forName } = run(([p]) => (p.offers[0].name = name));
    conflict(forName("Linka 5")[0]);
  }
  for (const name of [
    "Akční cena pro nové zákazníky",
    "Síť Linka 5 pro nové zákazníky",
    "Cena samostatně",
  ]) {
    const { forName } = run(([p]) => (p.offers[0].name = name));
    assert.equal(forName("Linka 5")[0].context.ownership.state, "present", name);
  }
});
