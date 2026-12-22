import assert from "node:assert/strict";

// Operate on isolated copies of the actual Collector result. Optionally
// verify the original failures on the exact same transport from Chromium.
export function reReview(input, blockId, analyze, before = false) {
  function probe(edit) {
    const data = structuredClone(input);
    const script = data.snapshot.blocks.find((b) => b.occurrenceId === blockId);
    const group = JSON.parse(script.raw);
    const variant = (term) => group.hasVariant.find((p) => p.name.includes(term));
    edit(variant, data.snapshot);
    script.raw = JSON.stringify(group);
    return analyze(data).results;
  }
  for (const swap of [false, true]) {
    const rows = probe((get) => {
      const a = get("Extra Zábava"),
        b = get("Extra Sport");
      if (swap) [a.offers, b.offers] = [b.offers, a.offers];
      else
        for (const offer of a.offers)
          offer.name = offer.name.replace("Extra Zábava", "Extra Sport");
    });
    const amounts = rows.filter((r) => r.ruleId === "OFFER.AMOUNT");
    assert.equal(amounts.length, 14);
    const affected = amounts.filter(
      (r) =>
        r.context.productName.includes("Extra Zábava") ||
        (swap && r.context.productName.includes("Extra Sport")),
    );
    assert.equal(affected.length, swap ? 8 : 4);
    assert.ok(amounts.filter((a) => !affected.includes(a)).every((a) => a.status === "PASS"));
    if (before) assert.ok(affected.every((a) => a.status === (swap ? "FAIL" : "PASS")));
    else
      assert.ok(
        affected.every(
          (a) =>
            a.status === "UNKNOWN" &&
            !a.context.paired &&
            a.reasonCode === "OFFER_IDENTITY_CONFLICT",
        ),
      );
  }
  for (const term of ["na první rok", "na prvních šest měsíců"]) {
    for (const price of ["199", "249"]) {
      const rows = probe((get, raw) => {
        const product = get("Komfort");
        product.offers.find((o) => o.validThrough).price = price;
        const sources = raw.priceSources.filter(
          (r) => r.offer.name === "Komfort + HBO Max" && r.offer.periodId,
        );
        assert.equal(sources.length, 2);
        for (const row of sources) {
          row.offer.period = term;
          raw.visible.find((v) => v.nodeId === row.offer.periodId).value = term;
        }
      });
      const amounts = rows.filter((r) => r.ruleId === "OFFER.AMOUNT");
      const item = amounts.find(
        (a) => a.context.productName.includes("Komfort") && a.actual.normalized === price,
      );
      assert.equal(item.status, before ? (price === "199" ? "PASS" : "FAIL") : "UNKNOWN");
      assert.equal(amounts.filter((a) => a !== item && a.status === "PASS").length, 13);
      assert.equal(
        rows.find((r) => r.ruleId === "OFFER.PERIOD" && r.offerId === item.offerId).status,
        before ? "UNKNOWN" : "FAIL",
      );
    }
  }
  for (const n of ["25", "110"]) {
    for (const phrase of [
      "# kanálů (HD)",
      "# kanálů dostupných v HD",
      "# kanálů s českým dabingem",
      "# kanálů navíc",
      "o # kanálů více",
    ]) {
      const rows = probe((get) => {
        get("Extra Zábava").additionalProperty.find((p) => p.name === "Počet kanálů").value =
          phrase.replace("#", n);
      });
      const checks = rows.filter(
        (r) => r.ruleId === "PROPERTY.MATCH" && r.propertyKey.startsWith("channels."),
      );
      assert.equal(checks.filter((r) => r.status === "PASS").length, before && n === "110" ? 4 : 3);
      assert.equal(
        checks.filter((r) => r.status === (before ? (n === "110" ? "PASS" : "FAIL") : "UNKNOWN"))
          .length,
        before && n === "110" ? 4 : 1,
      );
    }
  }
  console.log(
    "Re-review",
    before ? "1.0.1 reproduced" : "verified",
    "2 identity, 4 period, 10 scope mutations",
  );
}
