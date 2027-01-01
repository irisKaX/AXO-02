// Issue 14, part 2 and 3. A price is compared where both sides prove the same
// offer. Where a proof is missing the report says which one and what was found.
import assert from "node:assert/strict";
import { test } from "node:test";
import { analyze, box, card, consistent, faq, ld, monthly, offer, said, snapshot, VIEWS } from "./lib.mjs";

const NOW = "2026-12-30T10:00:00Z";
const of = async (body, head, amount, time = NOW, view) => {
  const report = analyze(await snapshot(body, head, view), time);
  consistent(assert, report);
  return { report, ...said(report, amount) };
};
const b = "d3-tariff__price-comparison__box";
const reduced = (old, now, note) => `<div><s>${old} Kč</s> <strong>${now} Kč</strong><div><p>${note}</p></div></div>`;

for (const view of VIEWS) {
  test(`savings in the text of a card are no second price, ${view}`, async () => {
    const body = (price) => `<div class="d3-tariff"><h3>Opál 3 GB</h3><p>120 minut volání</p><p>S Unity můžete ušetřit 300 Kč</p><p>${price} Kč / měsíčně</p></div>`;
    const data = ld("Opál 3 GB", offer("Opál 3 GB – běžná cena na měsíc", 349));
    assert.deepEqual((await of(body(349), data, 349, NOW, view)).verdicts, [["PASS", 349, 0]]);
    assert.deepEqual((await of(body(350), data, 350, NOW, view)).verdicts, [["FAIL", 349, -1]]);
    // The declared amount equals the savings only. That is still a mismatch.
    assert.deepEqual((await of(body(349), ld("Opál 3 GB", offer("Opál 3 GB – běžná cena na měsíc", 300)), 349, NOW, view)).verdicts, [["FAIL", 300, -49]]);
  });
  test(`a term stated by the card only is a missing proof, ${view}`, async () => {
    const list = (promo, term = "") => ld("Opál 10 GB", offer("Opál 10 GB – běžná cena", 499), offer(`Opál 10 GB – akční cena${term} (sleva z ceny 499 Kč)`, promo));
    const body = card(reduced(499, 349, "na 12 měsíců"), "Opál 10 GB");
    for (const amount of [349, 348]) {
      const x = await of(body, list(amount), 349, NOW, view);
      assert.deepEqual(x.verdicts, []);
      assert.deepEqual(x.reasons, ["MISSING_OFFER_PERIOD"]);
      assert.equal(Number(x.list[0].declared), amount);
      assert.match(x.list[0].explanation, /neuvádí deklarace.*na 12 měsíců/u);
    }
    // With the term on both sides the same page is compared.
    assert.deepEqual((await of(body, list(349, " na 12 měsíců"), 349, NOW, view)).verdicts, [["PASS", 349, 0]]);
    assert.deepEqual((await of(body, list(348, " na 12 měsíců"), 349, NOW, view)).verdicts, [["FAIL", 348, -1]]);
  });
}
test("two discounted prices, or a different term, leave the place open", async () => {
  const body = card(reduced(499, 349, "na 12 měsíců"), "Opál 10 GB");
  const base = offer("Opál 10 GB – běžná cena", 499);
  for (const list of [
    [base, offer("Opál 10 GB – akční cena", 349), offer("Opál 10 GB – akční cena", 339)],
    [base, offer("Opál 10 GB – akční cena na 6 měsíců", 349)],
  ])
    assert.deepEqual((await of(body, ld("Opál 10 GB", ...list), 349)).verdicts, []);
});

const licence = (amount) => card(`<div class="${b}"><strong>od ${amount} Kč / měsíc</strong><p>cena bez DPH</p></div>`, "Kancelář Basic");
test("a lowest monthly price and a price without a period stay open with both values", async () => {
  for (const amount of [132, 149]) {
    const x = await of(licence(149), ld("Kancelář Basic", offer("Kancelář Basic - cena bez DPH", amount)), 149);
    assert.deepEqual(x.verdicts, []);
    assert.deepEqual(x.reasons, ["MISSING_OFFER_PERIOD"]);
    assert.equal(Number(x.list[0].declared), amount);
    assert.match(x.list[0].explanation, /neuvádí deklarace.*„od“/u);
  }
});
test("another declaration with the name of the product is shown, not chosen", async () => {
  const data = ld("Kancelář Basic", offer("Kancelář Basic - cena bez DPH", 395)) + ld("Kancelář Pro", offer("Kancelář Basic - cena bez DPH", 635));
  const x = await of(licence(399) + licence(635).replaceAll("Basic", "Pro"), data, 399);
  assert.deepEqual(x.verdicts, []);
  assert.deepEqual(x.list[0].candidates.map((c) => c.price), ["635"]);
  assert.deepEqual(said(x.report, 635).verdicts, []);
});
test("a price without a counterpart lists the offers nobody claimed, even at the same amount", async () => {
  const x = await of(card(monthly(749), "Neomezená data"), ld("Opál 30", offer("Opál 30 – běžná cena na měsíc", 749)), 749);
  assert.deepEqual(x.verdicts, []);
  assert.deepEqual(x.reasons, ["NO_CONFIRMED_COUNTERPART"]);
  assert.deepEqual(x.list[0].candidates.map((c) => [c.name, c.price]), [["Opál 30 – běžná cena na měsíc", "749"]]);
});

// Oneplay Komfort: 199 today, 249 announced for 1 February 2027.
const eve = "2027-01-31T22:59:59.999Z",
  midnight = "2027-01-31T23:00:00Z";
const komfort = (amount) => `<div class="d3-tariff"><h3>Komfort</h3><div class="d3-tariff__price-container"><div class="d3-tariff__price-comparison">${monthly(amount)}<div class="${b}"><strong>Výhodněji</strong><p>v O₂ Spolu</p></div></div></div></div>`;
const answer = faq("<p>Od 1. 2. 2027 se změní ceny:</p><p>Komfort – 249 Kč měsíčně</p>");
const old = (more) => offer("Komfort – běžná cena na měsíc" + (more ?? ""), 199);
const announced = offer("Komfort – běžná cena na měsíc od 1. února 2027", 249);
const DATA = { "without data": "", "today's price only": ld("Komfort", old()), "both prices": ld("Komfort", old(" do 31. 1. 2027"), announced), "both prices, reversed": ld("Komfort", announced, old(" do 31. 1. 2027")) };
for (const [id, data] of Object.entries(DATA))
  for (const [state, text] of Object.entries({ closed: answer, open: answer.replace(" hidden", "").replace('"false"', '"true"'), missing: "" }))
    test(`Oneplay, ${id}, FAQ ${state}`, async () => {
      const both = id.startsWith("both");
      const structured = (time, shown) => (!data ? [] : (() => {
        const declared = both && time === midnight ? 249 : 199;
        return [declared === shown ? ["PASS", declared, 0] : ["FAIL", declared, declared - shown]];
      })());
      for (const shown of [199, 249]) {
        const snap = await snapshot(komfort(shown) + text, data);
        for (const time of [eve, midnight]) {
          const report = analyze(snap, time);
          consistent(assert, report);
          assert.deepEqual(report.visiblePrices.filter((v) => v.current && v.kind === "card").map((v) => Number(v.amount)), [shown]);
          assert.deepEqual(said(report, shown).verdicts, structured(time, shown));
          const spoken = said(report, shown, "faq");
          assert.deepEqual(spoken.verdicts, text && time === midnight ? [[shown === 249 ? "PASS" : "FAIL", 249, shown === 249 ? 0 : 50]] : []);
          assert.deepEqual(spoken.reasons, text && time === eve ? ["ANNOUNCED_PRICE"] : []);
          assert.equal(report.priceSummary.contradicted, [...structured(time, shown), ...spoken.verdicts].some((v) => v[0] === "FAIL") ? 1 : 0);
          // The bundle has no amount and none is supplied.
          assert.deepEqual(report.visibleWithoutAmount.map((w) => w.amount), [null]);
        }
      }
    });
test("a folded answer keeps the date of the paragraph above the price", async () => {
  for (const lead of ["<p>Od 1. 2. 2027 se změní ceny:</p>", "<h4>Od 1. 2. 2027</h4>", "<p>Ceny od 1. února 2027</p>"])
    for (const text of ["Komfort – 249 Kč měsíčně", "Komfort – <b>249 Kč</b> měsíčně"]) {
      const snap = await snapshot(card(monthly(199), "Komfort") + faq(`${lead}<p>${text}</p>`));
      assert.deepEqual(said(analyze(snap, eve), 199, "faq").reasons, ["ANNOUNCED_PRICE"], lead + text);
      assert.deepEqual(said(analyze(snap, midnight), 199, "faq").verdicts, [["FAIL", 249, 50]], lead + text);
    }
});
test("a folded answer keeps the variant of the line above the prices", async () => {
  const snap = await snapshot(card(monthly(199) + box("149 Kč / měsíc", "v balíčku O₂ Spolu"), "Komfort") + faq("<p>Tarify se slevou O₂ Spolu:</p><p>Komfort – 149 Kč měsíčně</p>"));
  assert.deepEqual(said(analyze(snap, eve), 199, "faq").list, []);
  assert.deepEqual(said(analyze(snap, eve), 149, "faq").verdicts, [["PASS", 149, 0]]);
});
