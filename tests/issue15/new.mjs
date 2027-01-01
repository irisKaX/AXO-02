// Cases written for this round. None of them comes from the review #15. The
// expectations follow from the assignment, not from the output of any version:
//   AXO_ANALYZER=git:4bf61ec node --test tests/issue15/new.mjs
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { browser } from "../issue13/lib.mjs";
import { analyze, box, card, consistent, ld, monthly, offer, said, snapshot, spec, VIEWS } from "../issue14/lib.mjs";

after(() => browser.close());
const T = {
  jan: "2027-01-31T22:59:59.999Z", // the last instant of January in Prague
  feb: "2027-01-31T23:00:00.000Z", // the first one of February
  mid: "2027-02-15T11:00:00.000Z",
  feb28: "2027-02-28T22:59:59.999Z",
  mar: "2027-02-28T23:00:00.000Z",
  apr: "2027-03-31T22:00:00.000Z",
};
const P = 611;
function verdict(report, source) {
  consistent(assert, report);
  const s = said(report, P, source);
  if (!s) return "MISSING";
  const found = [...new Set(s.verdicts.map(([status]) => status))];
  if (found.length) return found.join("+");
  if (s.reasons.includes("ANNOUNCED_PRICE")) return "FUTURE";
  if (s.reasons.includes("PAST_PRICE")) return "PAST";
  return "UNKNOWN";
}
/** `make(q)` is a page for the declared amount q, `want` maps times to NOW, FUTURE, PAST or UNKNOWN. */
function check(id, make, want, source = "structured") {
  test(id, async () => {
    for (const view of VIEWS)
      for (const q of [P, P + 1]) {
        const s = await snapshot(...make(q), view);
        for (const [time, expected] of Object.entries(want)) {
          const report = analyze(s, T[time]);
          assert.equal(
            verdict(report, source),
            expected === "NOW" ? (q === P ? "PASS" : "FAIL") : expected,
            `${view} ${time} ${q}`,
          );
          if (expected === "NOW" && q !== P) assert.equal(said(report, P, source).verdicts[0][2], 1);
        }
      }
  });
}
const fjord = (inner = monthly(P)) => card(inner, "Fjord");
const text = (id, description, want, more = {}) =>
  check(id, (q) => [fjord(), ld("Fjord", offer("měsíčně", q, { description, ...more }))], want);

// Several intervals of one price.
text("two closed intervals", "Cena platí od 5. 2. 2027 do 15. 2. 2027 a dále od 1. 3. 2027 do 31. 3. 2027.", { jan: "FUTURE", feb: "FUTURE", mid: "NOW", feb28: "FUTURE", mar: "NOW", apr: "PAST" });
text("intervals in the reverse order", "Cena platí od 1. 3. 2027 do 31. 3. 2027 nebo od 5. 2. 2027 do 15. 2. 2027.", { jan: "FUTURE", mid: "NOW", feb28: "FUTURE", mar: "NOW", apr: "PAST" });
text("three intervals", "Cena platí od 1. 1. 2027 do 31. 1. 2027, od 10. 2. 2027 do 20. 2. 2027 a od 1. 3. 2027 do 31. 3. 2027.", { jan: "NOW", feb: "FUTURE", mid: "NOW", feb28: "FUTURE", mar: "NOW", apr: "PAST" });
text("a pause", "Cena platí do 31. 1. 2027 a znovu od 1. 3. 2027.", { jan: "NOW", feb: "FUTURE", feb28: "FUTURE", mar: "NOW", apr: "NOW" });
text("the year once per interval", "Cena platí od 1. 1. do 31. 1. 2027 nebo od 1. 3. do 31. 3. 2027.", { jan: "NOW", feb: "FUTURE", mar: "NOW" });
text("in two sentences", "Cena platí od 1. 1. 2027 do 31. 1. 2027. Znovu platí od 1. 3. 2027 do 31. 3. 2027.", { jan: "NOW", feb: "FUTURE", mar: "NOW" });
text("the second interval has another price", "Cena platí od 1. 1. 2027 do 31. 1. 2027 a od 1. 3. 2027 do 31. 3. 2027 bude vyšší.", { mar: "UNKNOWN" });
text("fields repeat the outer edges", "Cena platí od 1. 1. 2027 do 31. 1. 2027 nebo od 1. 3. 2027 do 31. 3. 2027.", { jan: "NOW", feb: "FUTURE", mar: "NOW", apr: "PAST" }, { validFrom: "2027-01-01", validThrough: "2027-03-31" });
text("a field cuts the second interval off", "Cena platí od 1. 1. 2027 do 31. 1. 2027 nebo od 1. 3. 2027 do 31. 3. 2027.", { jan: "UNKNOWN", mar: "UNKNOWN" }, { priceValidUntil: "2027-01-31" });
// Precision within a day.
text("two different ends in one day", "Cena platí do 2027-02-28T12:00:00+01:00.", { mid: "UNKNOWN" }, { priceValidUntil: "2027-02-28T18:00:00+01:00" });
text("the last second and the bare day", "Cena platí do 28. 2. 2027.", { mid: "NOW", mar: "PAST" }, { priceValidUntil: "2027-02-28T23:59:59+01:00" });
// The stated instant itself still belongs to the interval, as validThrough says.
text("one midnight in three notations", "Cena platí do 2027-03-01T00:00:00+01:00.", { mid: "NOW", mar: "NOW", apr: "PAST" }, { priceValidUntil: "2027-02-28T23:00:00Z" });
check("a specification after the end of the offer", (q) => [fjord(), ld("Fjord", { ...offer("měsíčně", q, { validThrough: "2027-01-31", priceSpecification: spec(q, { validFrom: "2027-03-01" }) }) })], { jan: "UNKNOWN", feb: "UNKNOWN", mar: "UNKNOWN" });
// Whose time it is.
text("a gift in front of the price", "Do 4. 1. 2027 k ceně získáte bonus 200 Kč.", { feb: "NOW" });
text("a gift without a date", "Bonus 300 Kč obdržíte k prvnímu vyúčtování.", { feb: "NOW" });
text("the price and a gift share the end", "Cena a bonus platí do 31. 1. 2027.", { jan: "NOW", feb: "PAST" });
text("a price after the gift is taken away", "Cena po odečtení bonusu 100 Kč.", { feb: "UNKNOWN" });
text("a price for orders only", "Cena platí pro objednávky do 31. 1. 2027.", { jan: "NOW", feb: "UNKNOWN" });
text("počínaje and a permanent price", "Cena platí počínaje 1. 3. 2027.", { feb: "FUTURE", mar: "NOW" });

// What one amount pays for.
const units = (id, left, right, want) =>
  check("units: " + id, (q) => [fjord(box(`${P} Kč / měsíc`, `samostatně s DPH${left}`)), ld("Fjord", offer(`měsíčně s DPH${right}`, q))], { feb: want });
units("words and digits", " za pět licencí", " za 5 licencí", "NOW");
units("ten on both sides", " za 10 licencí", " za 10 licencí", "NOW");
units("without za", ", 5 licencí", " za 1 licenci", "UNKNOWN");
units("only the card", " za 3 licence", "", "UNKNOWN");
units("a licence and a user", " za licenci", " za uživatele", "UNKNOWN");
units("every user", " za každého uživatele", " za 1 uživatele", "NOW");
units("the highest number of users", " pro 300 uživatelů", "", "NOW");
units("up to five licences", " až 5 licencí", "", "NOW");
units("pieces", " za 3 kusy", " za kus", "UNKNOWN");
units("two counts at once", " za 1 licenci", " za 1 licenci nebo za 5 licencí", "UNKNOWN");

// Repeated declarations.
const many = (id, offers, want) => check("repeated: " + id, (q) => [fjord(), ld("Fjord", ...offers(q))], { feb: want });
many("three copies", (q) => [offer("měsíčně", q), offer("měsíčně", q), offer("měsíčně", q)], "NOW");
many("copies with a time", (q) => Array(2).fill(offer("měsíčně", q, { validFrom: "2027-02-01" })), "NOW");
many("two copies and a contradiction", (q) => [offer("měsíčně", q), offer("měsíčně", q), offer("měsíčně", 777)], "UNKNOWN");
many("a different number", (q) => [offer("měsíčně", q, { sku: "a" }), offer("měsíčně", q, { sku: "b" })], "UNKNOWN");
test("a repeated declaration keeps both proofs and one verdict", async () => {
  const r = analyze(await snapshot(fjord(), ld("Fjord", offer("měsíčně", 612), offer("měsíčně", 612))), T.feb);
  const rows = r.results.filter((x) => x.ruleId === "OFFER.AMOUNT");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].context.duplicates.length, 1);
  const offers = r.entities.filter((e) => e.kind === "Offer");
  assert.equal(offers.length, 2);
  for (const o of offers) assert.ok(o.evidenceIds.some((id) => rows[0].evidenceIds.includes(id)));
  assert.equal(r.priceSummary.contradicted, 1);
});

// Lowest prices and terms of a discount.
const floor = (id, amount, name, want) =>
  check("lowest: " + id, (q) => [fjord(box(amount, "samostatně s DPH")), ld("Fjord", offer(name(q), q))], { feb: want });
floor("both", "od 611 Kč / měsíc", (q) => `měsíčně s DPH od ${q} Kč`, "NOW");
floor("only the declaration", "611 Kč / měsíc", (q) => `měsíčně s DPH od ${q} Kč`, "UNKNOWN");
floor("only the card", "od 611 Kč / měsíc", () => "měsíčně s DPH", "UNKNOWN");
floor("the text names another amount", "od 611 Kč / měsíc", () => "měsíčně s DPH od 99 Kč", "UNKNOWN");
const reduced = (term) => `<div class="d3-tariff__price-comparison__box"><s>777 Kč</s> <strong>611 Kč</strong>${term.map((t) => `<div><p>${t}</p></div>`).join("")}</div>`;
const discount = (id, term, name, want) =>
  check("discount: " + id, (q) => [fjord(reduced(term)), ld("Fjord", offer("Fjord – běžná cena", 777), offer(`Fjord – akční cena${name} (sleva z ceny 777 Kč)`, q))], { feb: want });
discount("the same term", ["na 24 měsíců"], " na 24 měsíců", "NOW");
discount("another term", ["na 24 měsíců"], " na 12 měsíců", "UNKNOWN");
discount("the declaration is silent", ["na 24 měsíců"], "", "UNKNOWN");
discount("two terms in the box", ["na 24 měsíců", "na 6 měsíců"], " na 24 měsíců", "UNKNOWN");

// Paragraphs of an answer, folded and opened, in various markup.
const line = (q, name = "Fjord") => `${name} – ${q} Kč měsíčně`;
const answer = (id, content, want) => {
  for (const open of [false, true])
    check(`answer ${open ? "opened" : "folded"}: ${id}`, (q) => [
      fjord() + card(monthly(500), "Skála") +
        `<div class="d3-faq"><div class="d3-faq__question"><button aria-controls="q0" aria-expanded="false">Co stojí tarify dříve?</button><div id="q0" hidden><p>Cena platí od 1. 1. 2030.</p></div></div><div class="d3-faq__question"><button aria-controls="q" aria-expanded="${open}">Kolik stojí tarify?</button><div id="q"${open ? "" : " hidden"}>${content(q)}</div></div></div>`,
      "",
    ], want, "faq");
};
const APR = { jan: "FUTURE", mar: "FUTURE", apr: "NOW" };
answer("an earlier question has a date", (q) => `<p>${line(q)}</p>`, { feb: "NOW" });
answer("a verb between two prices", (q) => `<p>Tarif Fjord stojí ${q} Kč měsíčně, od 1. 4. 2027 bude stát 640 Kč měsíčně.</p>`, { jan: "NOW", mar: "NOW", apr: "FAIL" }); // 640 is not what the card says
answer("another tariff behind a verb", (q) => `<p>Tarif Fjord stojí ${q} Kč měsíčně, od 1. 4. 2027 bude stát Skála 640 Kč měsíčně.</p>`, { jan: "NOW", apr: "NOW" });
answer("the price of a tariff", (q) => `<p>Od 1. 4. 2027 bude cena tarifu Fjord ${q} Kč měsíčně.</p>`, APR);
answer("a list below a paragraph", (q) => `<p>Od 1. 4. 2027 platí:</p><ul><li>${line(499, "Skála")}</li><li>${line(q)}</li></ul>`, APR);
answer("a nested list", (q) => `<ul><li>Od 1. 4. 2027:<ul><li>${line(q)}</li></ul></li><li>${line(500, "Skála")}</li></ul>`, APR);
answer("line breaks in one paragraph", (q) => `<p>Od 1. 4. 2027:<br>${line(499, "Skála")}<br>${line(q)}</p>`, APR);
answer("a date behind a line break belongs to the next line", (q) => `<p>${line(q)}<br>Od 1. 4. 2027 platí:<br>${line(499, "Skála")}</p>`, { feb: "NOW", apr: "NOW" });
answer("text without a paragraph", (q) => `Od 1. 4. 2027 platí nová cena:<div>${line(q)}</div>`, APR);
answer("a date in parts", (q) => `<p>Od <b>1. 4.</b> <i>2027</i> platí nová cena:</p><p>${line(q)}</p>`, APR);
answer("a date in a heading", (q) => `<h4>Ceny od 1. 4. 2027</h4><p>${line(q)}</p>`, APR);
answer("two sentences", (q) => `<p>Od 1. 4. 2027 zdražujeme. Fjord stojí ${q} Kč měsíčně.</p>`, APR);
answer("two dated lists", (q) => `<p>Do 31. 3. 2027 platí:</p><p>${line(500, "Skála")}</p><p>${line(q)}</p><p>Od 1. 4. 2027 platí:</p><p>${line(530, "Skála")}</p>`, { jan: "NOW", mar: "NOW", apr: "PAST" });
answer("the lists the other way round", (q) => `<p>Od 1. 4. 2027 platí:</p><p>${line(530, "Skála")}</p><p>Do 31. 3. 2027 platí:</p><p>${line(500, "Skála")}</p><p>${line(q)}</p>`, { jan: "NOW", mar: "NOW", apr: "PAST" });
answer("a beginning and an end in two paragraphs", (q) => `<p>Cena platí od 1. 2. 2027.</p><p>Cena platí do 28. 2. 2027.</p><p>${line(q)}</p>`, { jan: "FUTURE", feb: "NOW", feb28: "NOW", mar: "PAST" });
answer("another list without a date", (q) => `<p>Od 1. 4. 2027 platí:</p><p>${line(499, "Skála")}</p><p>Ostatní tarify:</p><p>${line(q)}</p>`, { feb: "UNKNOWN", apr: "UNKNOWN" });
answer("the date below the price", (q) => `<p>${line(q)}</p><p>Cena platí od 1. 4. 2027.</p>`, APR);
answer("a change below the price", (q) => `<p>${line(q)}</p><p>Od 1. 4. 2027 se ceny změní.</p>`, { feb: "NOW", mar: "NOW", apr: "PAST" });
answer("a date between two prices", (q) => `<p>${line(q)}</p><p>Cena platí od 1. 4. 2027.</p><p>${line(499, "Skála")}</p>`, { feb: "UNKNOWN" });
answer("a gift above the price", (q) => `<p>Dárek získáte do 4. 1. 2027.</p><p>${line(q)}</p>`, { feb: "NOW" });
answer("time for orders between the date and the price", (q) => `<p>Od 1. 4. 2027 platí nová cena.</p><p>Objednejte do 30. 6. 2027.</p><p>${line(q)}</p>`, APR);
answer("no year", (q) => `<p>Cena platí od 1. 4.</p><p>${line(q)}</p>`, { feb: "UNKNOWN", apr: "UNKNOWN" });
answer("two intervals", (q) => `<p>Cena platí do 31. 1. 2027 a znovu od 1. 3. 2027.</p><p>${line(q)}</p>`, { jan: "NOW", feb: "FUTURE", mar: "NOW" });
answer("a table below a dated line", (q) => `<p>Od 1. 4. 2027 platí nové ceny.</p><table><tr><th>Tarif</th><th>Cena měsíčně</th></tr><tr><td>Skála</td><td>499 Kč</td></tr><tr><td>Fjord</td><td>${q} Kč</td></tr></table>`, APR);

// Found by probing the first version of this round.
answer("two prices in one line", (q) => `<p>Fjord – ${q} Kč měsíčně, od 1. 4. 2027 900 Kč měsíčně</p>`, { jan: "NOW", mar: "NOW" });
answer("a following price without a date", (q) => `<p>Fjord – ${q} Kč měsíčně do 31. 3. 2027, poté 900 Kč měsíčně</p>`, { jan: "NOW", mar: "NOW" });
answer("the second price has begun", (q) => `<p>Fjord – 499 Kč měsíčně, od 1. 4. 2027 ${q} Kč měsíčně</p>`, { apr: "NOW" });
answer("a date in brackets behind the name", (q) => `<p>Fjord (od 1. 4. 2027) – ${q} Kč měsíčně</p>`, APR);
answer("an old and a new list below one date", (q) => `<p>Od 1. 4. 2027 měníme ceny.</p><p>Původní cena:</p><p>${line(q)}</p><p>Nová cena:</p><p>${line(900)}</p>`, { jan: "NOW", mar: "NOW" });
answer("the new list below one date", (q) => `<p>Od 1. 4. 2027 měníme ceny.</p><p>Původní cena:</p><p>${line(499)}</p><p>Nová cena:</p><p>${line(q)}</p>`, { apr: "NOW" });
answer("two columns below one date", (q) => `<p>Od 1. 4. 2027 měníme ceny.</p><table><tr><th>Tarif</th><th>Stávající cena</th><th>Nová cena</th></tr><tr><td>Fjord</td><td>${q} Kč</td><td>900 Kč</td></tr></table>`, { jan: "NOW", mar: "NOW" });
answer("a heading for today", (q) => `<h4>Od 1. 4. 2027</h4><p>${line(499, "Skála")}</p><h4>Dnes</h4><p>${line(q)}</p>`, { feb: "NOW" });
answer("prices until then", (q) => `<p>Nové ceny platí od 1. 4. 2027, do té doby platí:</p><p>${line(q)}</p>`, { feb: "UNKNOWN" });
answer("the date of the article", (q) => `<p>Článek jsme aktualizovali 5. 1. 2027.</p><p>${line(q)}</p>`, { feb: "NOW" });
answer("five licences", (q) => `<p>${line(q)} za 5 licencí</p>`, { feb: "UNKNOWN" });
answer("without tax", (q) => `<p>${line(q)} bez DPH</p>`, { feb: "UNKNOWN" });
const field = (id, more, want) => text("field: " + id, undefined, { feb: want }, more);
field("five pieces", { eligibleQuantity: { "@type": "QuantitativeValue", value: 5 } }, "UNKNOWN");
field("one piece", { eligibleQuantity: { "@type": "QuantitativeValue", value: 1 } }, "NOW");
text("only for students", "Platí pouze pro studenty.", { feb: "UNKNOWN" });
text("only at weekends", "Cena platí o víkendech.", { feb: "UNKNOWN" });
text("only for a few months", "Cena platí jen na 12 měsíců.", { feb: "UNKNOWN" });
check("restriction: only with O2 Spolu on both sides", (q) => [fjord(box(`${P} Kč / měsíc`, "v O₂ Spolu")), ld("Fjord", offer("měsíčně", q, { description: "Cena platí pouze v O2 Spolu." }))], { feb: "NOW" });
check("restriction: the card repeats it", (q) => [card("<p>Platí pouze pro studenty</p>" + monthly(P), "Fjord"), ld("Fjord", offer("měsíčně", q, { description: "Platí pouze pro studenty." }))], { feb: "NOW" });
text("except for a time", "Cena platí trvale kromě období od 1. 2. 2027 do 28. 2. 2027.", { feb: "UNKNOWN" });

check("repeated: the whole product", (q) => [fjord(), ld("Fjord", offer("měsíčně", q)) + ld("Fjord", offer("měsíčně", q))], { feb: "NOW" });
check("repeated: two products contradict each other", (q) => [fjord(), ld("Fjord", offer("měsíčně", q)) + ld("Fjord", offer("měsíčně", 777))], { feb: "UNKNOWN" });
check("repeated: today's and tomorrow's price twice", (q) => [fjord(), ld("Fjord", ...[1, 2].flatMap(() => [offer("měsíčně", q, { validThrough: "2027-01-31" }), offer("měsíčně", 900, { validFrom: "2027-02-01" })]))], { jan: "NOW" });
check("units: the declaration for the same count", (q) => [fjord(box(`${P} Kč / měsíc`, "samostatně s DPH za 5 licencí")), ld("Fjord", offer("měsíčně s DPH za 1 licenci", P), offer("měsíčně s DPH za 5 licencí", q))], { feb: "NOW" });
check("units: the count in the name of the product", (q) => [card(monthly(P), "Fjord 5 licencí"), ld("Fjord 5 licencí", offer("měsíčně", q))], { feb: "NOW" });
check("card: a gift beside the terms", (q) => [fjord(box(`${P} Kč / měsíc`, "samostatně s DPH, bonus do 31. 12. 2026")), ld("Fjord", offer("měsíčně", q))], { feb: "NOW" });
check("card: the end of orders does not end the shown price", (q) => [fjord(box(`${P} Kč / měsíc`, "samostatně s DPH, při objednání do 31. 12. 2026")), ld("Fjord", offer("měsíčně", q))], { feb: "NOW" });
check("card: an unreadable time", (q) => [fjord(box(`${P} Kč / měsíc`, "samostatně s DPH, cena platí od února 2027")), ld("Fjord", offer("měsíčně", q))], { feb: "UNKNOWN" });
text("markup in the description", "<p>Cena platí od 1. 3. 2027.</p><p>Bonus do 1. 1. 2027.</p>", { feb: "FUTURE", mar: "NOW" });

// A card that shows one of two variants.
const switched = (active, more = "") => `<div class="d3-tariff"><h3>Neomezená data</h3><div class="d3-tariff__switcher">${["10 Mb/s", "Max"].map((t, i) => `<button class="d3-tariff__switch${i === active ? " d3-tariff__switch--active" : ""}">rychlost ${t}</button>`).join("")}</div><div class="d3-tariff__price-container"><div class="d3-tariff__price-comparison">${monthly(P)}</div></div></div>${more}`;
const group = (...variants) => '<script type="application/ld+json">' + JSON.stringify({ "@context": "https://schema.org", "@type": "ProductGroup", name: "Tarify", hasVariant: variants.map(([name, price]) => ({ "@type": "Product", name, offers: [offer(name + " – běžná cena na měsíc", price)] })) }) + "</script>";
const third = card(monthly(500), "FREE 5 GB dat");
check("switch: the pressed variant", (q) => [switched(0, third), group(["FREE 5 GB dat", 500], ["FREE NEO 10 Mb/s", q], ["FREE NEO Max", 999])], { feb: "NOW" });
check("switch: the other one", (q) => [switched(1, third), group(["FREE NEO Max", q], ["FREE NEO 10 Mb/s", P], ["FREE 5 GB dat", 500])], { feb: "NOW" });
check("switch: nothing pressed", (q) => [switched(-1, third), group(["FREE 5 GB dat", 500], ["FREE NEO 10 Mb/s", q], ["FREE NEO Max", 999])], { feb: "UNKNOWN" });
check("switch: a variant without a button", (q) => [switched(0, third), group(["FREE 5 GB dat", 500], ["FREE NEO 10 Mb/s", q], ["FREE NEO Max", 999], ["FREE NEO Ultra", 1200])], { feb: "UNKNOWN" });
// The condition of an add-on has to be on both sides.
const addon = (id, words, want) => check("add-on: " + id, (q) => [card(`<p>${words}</p>` + monthly(P), "Fjord"), ld("Fjord", offer("Fjord – cena doplňku k licencím Kancelář 7", q))], { feb: want });
addon("another subject", "Zahrnuto v ceně tarifu Skála", "UNKNOWN");
addon("not mentioned", "Rychlá podpora", "UNKNOWN");
