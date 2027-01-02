// Part 3.1 of issue 13. The Oneplay page, reduced to the card of Komfort, the
// second line without an amount and the answer about the prices from February.
import assert from "node:assert/strict";
import { test } from "node:test";
import { current, data, page, read, VIEWS } from "./lib.mjs";

const EVE = "2027-01-31T22:59:59.999Z",
  MIDNIGHT = "2027-01-31T23:00:00Z"; // Europe/Prague
const komfort = (price = 199) =>
  `<div class="d3-tariff"><h3>Komfort</h3><div class="d3-tariff__price-comparison"><div class="d3-tariff__price-comparison__box"><strong>${price} Kč</strong><div class="d3-text"><p>samostatně</p></div></div><div class="d3-tariff__price-comparison__box"><strong>Výhodněji</strong><div class="d3-text"><p>v O₂ Spolu</p></div></div></div></div>`;
const answer = (now = 199, open = false) =>
  `<div class="d3-faq"><div class="d3-faq__question ${open ? "d3-faq__question--open" : ""}"><button aria-controls="a" aria-expanded="${open}">Kolik budou stát tarify Oneplay od 1. února 2027?</button><div id="a" class="d3-faq__question__content" aria-hidden="${!open}" ${open ? "" : "hidden"}><table><thead><tr><th scope="col">Tarif</th><th scope="col">Stávající cena</th><th scope="col">Nová cena od 1. 2. 2027</th></tr></thead><tbody><tr><td>Komfort</td><td>${now} Kč</td><td>249 Kč</td></tr></tbody></table></div></div></div>`;
const ld = (price) => data(["Komfort", price]);
const komfortOf = (report) => report.visiblePrices.find((v) => v.current);
const from = (item, source) => item.comparisons.filter((c) => c.source === source && (c.field ?? "price") === "price").map((c) => [c.status, c.reasonCode, c.declared ?? null, c.difference ?? null]);
const FAQ = { closed: answer(), open: answer(199, true), missing: "" };

for (const view of VIEWS)
  for (const [state, faq] of Object.entries(FAQ))
    for (const head of ["", ld(199)])
      test(`3.1 ${view}, FAQ ${state}, ${head ? "with" : "without"} structured data: 199 is valid and the bundle has no amount`, async () => {
        const { report } = await read(page(komfort() + faq, head), { view });
        assert.deepEqual(current(report), [199]);
        const item = komfortOf(report);
        assert.deepEqual([item.product.name, item.variant.mode], ["Komfort", "standalone"]);
        assert.deepEqual(report.visibleWithoutAmount.map((v) => [v.product?.name ?? v.product, v.mode ?? v.variant?.mode]), [["Komfort", "o2-spolu"]]);
        assert.deepEqual(from(item, "structured").filter((c) => c[0] !== "UNKNOWN").map((c) => c[0]), head ? ["PASS"] : []);
        // The announced price is information only.
        assert.deepEqual(from(item, "faq").filter((c) => c[1] === "ANNOUNCED_PRICE"), faq ? [["INFO", "ANNOUNCED_PRICE", "249", null]] : []);
        assert.equal(report.priceSummary.contradicted, 0);
      });
test("3.1 the announced price becomes a contradiction exactly at midnight in Prague", async () => {
  const html = page(komfort() + answer(), ld(199));
  const before = (await read(html, { time: EVE })).report;
  assert.deepEqual([current(before), before.priceSummary.contradicted], [[199], 0]);
  const after = (await read(html, { time: MIDNIGHT })).report;
  assert.deepEqual(current(after), [199], "the card is still what is valid");
  assert.deepEqual(from(komfortOf(after), "faq").filter((c) => c[0] === "FAIL"), [["FAIL", "STATED_PRICE", "249", 50]]);
  assert.deepEqual(after.priceSummary.bySource, { structured: 0, faq: 1 });
});
test("3.1 the card moved to 249 and the structured data stayed behind", async () => {
  const { report } = await read(page(komfort(249) + answer(), ld(199)), { time: MIDNIGHT });
  assert.deepEqual(current(report), [249]);
  assert.deepEqual(from(komfortOf(report), "structured").map((c) => [c[0], c[2]]), [["FAIL", "199"]]);
  assert.deepEqual(from(komfortOf(report), "faq").filter((c) => c[0] === "FAIL"), []);
  assert.deepEqual(report.priceSummary.bySource, { structured: 1, faq: 0 });
});
test("3.1 two wrong declarations at once are both found and change nothing on the card", async () => {
  const { report } = await read(page(komfort() + answer(209), ld(219)));
  assert.deepEqual(current(report), [199]);
  assert.deepEqual(from(komfortOf(report), "structured").map((c) => [c[0], c[2]]), [["FAIL", "219"]]);
  assert.deepEqual(from(komfortOf(report), "faq").filter((c) => c[0] === "FAIL"), [["FAIL", "STATED_PRICE", "209", 10]]);
  assert.deepEqual([report.priceSummary.contradicted, report.priceSummary.bySource], [1, { structured: 1, faq: 1 }]);
});
