import { CASES } from "./cases.mjs";
import { launch, openFixture, collect } from "./lib/browser.mjs";
import { loadCollector, loadAnalyzer, analyzeSnapshot } from "./lib/candidate.mjs";
import { evaluate } from "./lib/evaluate.mjs";
import assert from "node:assert/strict";
import { test, after } from "node:test";
const b = await launch(),
  c = await loadCollector("git:5007156"),
  a = await loadAnalyzer(".");
const ref = (await loadPages(new URL("./pages/", import.meta.url))).find(
  (x) => x.page === "hbo-max",
);
after(() => b.close());
async function capture(html, collector = c, v = "desktop") {
  const o = await openFixture(b, v, html, "/osobni/test");
  try {
    return await collect(o.page, collector.script);
  } finally {
    await o.context.close();
  }
}
const run = (s) => analyzeSnapshot(a, s);
const sample = (id) => CASES.find((x) => x.page === id);
const amounts = (s) => run(s).results.filter((x) => x.ruleId === "OFFER.AMOUNT");
for (const id of [
  "n1-running-counter",
  "n2-before-wrapper-25",
  "n2-increment-list-110",
  "n3-brand-prefix-210",
  "n6-optional-199",
  "n10-contradiction",
  "n5-family-alias-changed",
  "n5-subheading-name",
  "n7-future-price-table",
  "n8-open-panel-below-fold",
  "n4-valid-for-249",
  "n9-unit-price-changed",
]) {
  test(id, async () => {
    const item = sample(id),
      s = await capture(item.html);
    for (const x of evaluate(item, "offline", s, run(s)).rows)
      assert.equal(x.outcome, x.expected === "uncertain" ? "justifiedUnknown" : "correct", x.id);
  });
}
test("a counter can pass through the declared value", async () => {
  const s = await capture(sample("n1-running-counter").html.replace(">58<", ">110<"));
  assert.equal(run(s).results.find((r) => r.ruleId === "PROPERTY.MATCH").status, "UNKNOWN");
});
test("version and range with masked context", async () => {
  const s = await capture(
    '<div class="d3-tariff"><h3>Komfort</h3><h4>Podmínky platby</h4><p>od 200 do 400 Kč</p><p>test@example.com</p></div>',
    await loadCollector("git:45f0251"),
  );
  assert.equal(s.priceSources[0].kind, "range");
  assert.equal(s.priceSources[0].offer.nameStatus, "unknown");
  assert.equal(run(s).collectorVersion, "1.1.3");
  assert.ok(run(s).results.length);
  assert.ok(!JSON.stringify(run(s)).includes("test@example.com"));
  assert.ok(!amounts(s).some((x) => x.status === "PASS"));
  assert.equal(run({ ...s, version: "9.9.9" }).results.length, 0);
});
test("future table cannot establish current discrepancy", async () => {
  const s = await capture(sample("n7-future-price-table").html.replaceAll("2099", "2027"));
  const at = (time) => amounts({ ...s, time }).find((x) => x.offerId);
  assert.equal(at("2027-01-31T22:59:59Z").status, "UNKNOWN");
  assert.equal(at("2027-01-31T23:00:00Z").status, "FAIL");
});
test("missing price owner invalidates the dependent group", async () => {
  const s = await capture(sample("control-campaign").html);
  s.priceSources[0].offer.cardId = "nonexistent";
  assert.ok(run(s).diagnostics.some((d) => d.code === "INVALID_PRICE_REFERENCE"));
  assert.ok(!amounts(s).some((x) => x.status === "PASS"));
});
test("voucher benefits do not compete with plan price", async () => {
  const html = sample("n9-unit-price-changed").html.replace("1,90 Kč za SMS", "Poukaz za 1 Kč");
  const s = await capture(html);
  assert.equal(amounts(s).find((x) => x.offerId).status, "FAIL");
});
test("standalone and bundle survive equal amounts and reversed declarations", async () => {
  const html = sample("n5-family-alias").html.replaceAll("349", "399");
  const s = await capture(html);
  const block = s.blocks.find((b) => b.kind === "JSON-LD");
  const data = JSON.parse(block.raw);
  data.hasVariant[0].offers.reverse();
  block.raw = JSON.stringify(data);
  assert.equal(amounts(s).filter((x) => x.status === "PASS").length, 2);
  data.hasVariant[0].offers[0].price = "359";
  block.raw = JSON.stringify(data);
  assert.equal(amounts(s).find((x) => x.status === "FAIL").context.mode, "o2-spolu");
});
import { loadPages } from "./lib/reference.mjs";
const edit = (s, f) => {
  let r = structuredClone(s),
    block = r.blocks.find((x) => x.kind === "JSON-LD"),
    data = JSON.parse(block.raw);
  f(data.hasVariant);
  block.raw = JSON.stringify(data);
  return r;
};
for (const gap of ["", " "]) {
  const campaign = true;
  let markup = "",
    products = [];
  for (const p of ref.products.values()) {
    const claims = ref.claims.filter((x) => x.product === p.id && x.kind === "amount");
    let offers = claims.map((x) => ({
      "@type": "Offer",
      name: x.sd.offer,
      price: x.sd.value,
      priceCurrency: "CZK",
      ...(!x.html ? { validThrough: "2026-04-30" } : {}),
    }));
    products.push({ "@type": "Product", name: p.sd, offers });
    let boxes = "";
    for (const normal of claims.filter((x) => x.html)) {
      const mode = normal.id.split(".").at(-2),
        promo = claims.find((x) => x.id.endsWith("promo-" + mode + ".amount"));
      boxes +=
        '<div class="d3-tariff__price-comparison__box"><s>' +
        (campaign ? normal.html.value + " Kč" : "") +
        "</s>" +
        gap +
        "<strong>" +
        (campaign ? promo.sd.value : normal.html.value) +
        ' Kč</strong><div class="d3-text"><p>' +
        (mode === "spolu" ? "v O₂ Spolu" : "samostatně") +
        "</p></div></div>";
    }
    markup +=
      '<div class="d3-tariff"><h3>' +
      p.html +
      '</h3><div class="d3-tariff__price-container">' +
      boxes +
      (campaign ? '<div class="d3-tariff__price-comparison__legal">na první měsíc</div>' : "") +
      "</div></div>";
  }
  const html =
    '<script type="application/ld+json">' +
    JSON.stringify({
      "@type": "ProductGroup",
      "@context": "https://schema.org",
      hasVariant: products,
    }) +
    "</script><main><h1>Oneplay tarif HBO Max</h1>" +
    markup +
    "</main>";

  for (const v of ["desktop", "mobile"])
    test("HBO " + v + " gap " + gap.length, async () => {
      const s = await capture(html, c, v);
      s.time = "2026-03-15T12:00:00Z";
      assert.equal(amounts(s).filter((x) => x.status === "PASS").length, 14);
      for (let i = 0; i < products.length; i++)
        for (let j = 0; j < products[i].offers.length; j++) {
          const variant = edit(
            s,
            (vs) => (vs[i].offers[j].price = String(Number(vs[i].offers[j].price) + 1)),
          );
          const results = amounts(variant);
          assert.equal(results.filter((x) => x.status === "PASS").length, 13);
          const diff = results.filter((x) => x.status === "FAIL");
          assert.equal(diff.length, 1);
          assert.equal(diff[0].context.ownership.offerNames[0], products[i].offers[j].name);
        }
    });
}
test("two phases require consecutive terms and independent source roles", async () => {
  const item = sample("n5-price-after-discount");
  const s = await capture(item.html);
  assert.equal(amounts(s).filter((x) => x.status === "PASS").length, 2);
  const changed = edit(s, (v) => (v[0].offers[1].price = "600"));
  assert.equal(amounts(changed).filter((x) => x.status === "FAIL").length, 1);
  const gap = edit(s, (v) => (v[0].offers[1].name = "Maxi – běžná cena od 9. měsíce"));
  assert.ok(!amounts(gap).some((x) => x.status === "PASS" && x.actual.normalized === "599"));
});
test("an arbitrary wrapper cannot detach an HD qualifier", async () => {
  const page = sample("n2-after-wrapper-25").html.replace(
    "<div><span>25</span><span>kanálů</span></div>",
    "<div><div><div><span>25</span><span>kanálů</span></div></div></div>",
  );
  const s = await capture(page);
  assert.equal(run(s).results.find((r) => r.ruleId === "PROPERTY.MATCH").status, "UNKNOWN");
});
test("optional use is not a requirement", async () => {
  const s = await capture(
    sample("n6-required-199").html.replace(">v O₂ Spolu<", ">lze také v O₂ Spolu<"),
  );
  assert.equal(amounts(s).find((x) => x.offerId).status, "UNKNOWN");
});
test("local candidate limit and repeated offer names", async () => {
  const s = await capture(sample("n9-no-other-amount").html);
  for (const count of [64, 65]) {
    const r = run(
      // Offers with a number of their own. Identical ones are one declaration (#15, P2-2).
      edit(s, (v) => (v[0].offers = Array.from({ length: count }, (_, i) => ({ ...v[0].offers[0], sku: "n" + i })))),
    );
    const rows = r.results.filter((x) => x.ruleId === "OFFER.AMOUNT");
    assert.equal(rows.length, count === 64 ? 64 : 1);
    assert.ok(rows.every((x) => x.status === "UNKNOWN"));
    assert.equal(
      r.diagnostics.some((x) => x.code === "LIMIT_REACHED"),
      count === 65,
    );
  }
  const same = run(edit(s, (v) => (v[0].offers = Array.from({ length: 64 }, () => ({ ...v[0].offers[0] })))));
  const [row, ...more] = same.results.filter((x) => x.ruleId === "OFFER.AMOUNT");
  assert.deepEqual([row.status, more.length, row.context.duplicates.length], ["PASS", 0, 63]);
});
test("an independently named family works without the word tarif, not another variant", async () => {
  const html = sample("n5-family-alias-changed").html.replaceAll(
    "Vyberte si Oneplay tarif",
    "Sport živě na Oneplay",
  );
  const s = await capture(html);
  assert.equal(amounts(s).filter((x) => x.status === "FAIL").length, 1);
  const variant = await capture(html.replace(">Maxi</h3>", ">Maxi Plus</h3>"));
  assert.ok(amounts(variant).every((x) => x.status === "UNKNOWN"));
});
test("a conflicting end date blocks amount too", async () => {
  const s = await capture(sample("n10-contradiction").html);
  assert.equal(amounts(s).find((x) => x.offerId).reasonCode, "CONFLICTING_VALIDITY");
});
test("phase linkage cannot itself prove the commercial meaning of regular", async () => {
  const snapshot = await capture(sample("n5-price-after-discount").html);
  const roles = run(snapshot).results.filter((r) => r.ruleId === "OFFER.ROLE");
  assert.equal(roles.length, 2);
  assert.ok(roles.every((r) => r.status === "UNKNOWN"));
});
