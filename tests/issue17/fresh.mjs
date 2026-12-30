// Wording that no earlier set uses. The expectations were written and committed
// before the first run, see the history of this file:
//   AXO_ANALYZER=git:4bf61ec node --test tests/issue17/fresh.mjs
// NOW: compared, equal or one crown apart. FUTURE, PAST: announced or over.
// UNKNOWN: no verdict. OPEN: anything but a verdict, because the text leaves it open.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { browser } from "../issue13/lib.mjs";
import { analyze, box, card, consistent, ld, monthly, offer, said, snapshot, spec, VIEWS } from "../issue14/lib.mjs";

after(() => browser.close());
const T = {
  jan: "2027-01-31T22:59:59.999Z",
  feb: "2027-01-31T23:00:00.000Z",
  feb7: "2027-02-07T22:59:59.999Z",
  mid: "2027-02-15T11:00:00.000Z",
  feb28: "2027-02-28T22:59:59.999Z",
  mar: "2027-02-28T23:00:00.000Z",
  apr: "2027-03-31T22:00:00.000Z",
};
const P = 437;
const verdict = (report, source) => {
  consistent(assert, report);
  const s = said(report, P, source);
  if (!s) return "MISSING";
  const found = [...new Set(s.verdicts.map(([status]) => status))];
  if (found.length) return found.join("+");
  return s.reasons.includes("ANNOUNCED_PRICE") ? "FUTURE" : s.reasons.includes("PAST_PRICE") ? "PAST" : "UNKNOWN";
};
function check(id, make, want, source = "structured") {
  test(id, async () => {
    for (const view of VIEWS)
      for (const q of [P, P + 1]) {
        const s = await snapshot(...make(q), view);
        for (const [time, expected] of Object.entries(want)) {
          const got = verdict(analyze(s, T[time] ?? time), source);
          const at = `${view} ${time} ${q}`;
          if (expected === "OPEN") assert.ok(["FUTURE", "PAST", "UNKNOWN"].includes(got), `${at}: ${got}`);
          else assert.equal(got, expected === "NOW" ? (q === P ? "PASS" : "FAIL") : expected, at);
        }
      }
  });
}
const heath = (inner = monthly(P)) => card(inner, "Vřes");
const data = (id, make, want, inner) => check(id, (q) => [heath(inner), ld("Vřes", ...[make(q)].flat())], want);
const text = (id, description, want) => data(id, (q) => offer("měsíčně", q, { description }), want);

// Validity from and to, with hours.
data("hours: from eight to twenty", (q) => offer("měsíčně", q, { validFrom: "2027-02-01T08:00:00+01:00", validThrough: "2027-02-28T20:00:00+01:00" }), {
  "2027-02-01T06:59:59.999Z": "FUTURE", "2027-02-01T07:00:00.000Z": "NOW", "2027-02-28T19:00:00.000Z": "NOW", "2027-02-28T19:00:01.000Z": "PAST",
});
data("hours: another zone for the same instants", (q) => offer("měsíčně", q, { validFrom: "2027-02-01T02:00:00-05:00", validThrough: "2027-03-01T03:00:00+08:00" }), {
  "2027-02-01T06:59:59.000Z": "FUTURE", "2027-02-01T07:00:00.000Z": "NOW", "2027-02-28T19:00:00.000Z": "NOW", "2027-02-28T19:00:01.000Z": "PAST",
});
// First written as UNKNOWN for the middle of February. That was wrong: no zone
// moves the 15th out of the interval. Only the two days of the edges stay open.
text("hours: written without a zone", "Cena platí od 1. 2. 2027 8:00 do 28. 2. 2027 20:00.", { jan: "FUTURE", feb: "UNKNOWN", mid: "NOW", feb28: "UNKNOWN", mar: "PAST" });
data("a last day in the field", (q) => offer("měsíčně", q, { priceValidUntil: "2027-02-28" }), { feb28: "NOW", mar: "PAST" });
text("a named weekday and včetně", "Tato cena je platná do neděle 28. 2. 2027 včetně.", { feb: "NOW", feb28: "NOW", mar: "PAST" });
text("a month without days", "Cena platí v únoru 2027.", { jan: "UNKNOWN", mid: "UNKNOWN" });
text("an end by a denial", "Od 1. 2. 2027 už tato cena neplatí.", { jan: "UNKNOWN", feb: "UNKNOWN" });
data("two specifications, one for each month", (q) => offer("měsíčně", q, { price: undefined, priceCurrency: undefined, priceSpecification: [spec(q, { validFrom: "2027-02-01", validThrough: "2027-02-28" }), spec(999, { validFrom: "2027-03-01", validThrough: "2027-03-31" })] }), { mid: "NOW", feb28: "NOW", mar: "FAIL" });

// Several periods.
text("periods: two short ranges", "Cena platí 1.–7. 2. 2027 a 1.–7. 3. 2027.", { jan: "FUTURE", feb: "NOW", feb7: "NOW", mid: "FUTURE", mar: "NOW", apr: "PAST" });
text("periods: joined by i", "Cena platí od 1. 2. 2027 do 7. 2. 2027 i od 1. 3. 2027 do 7. 3. 2027.", { feb: "NOW", mid: "FUTURE", mar: "NOW", apr: "PAST" });
text("periods: a price and an order", "Cena platí od 1. 2. 2027 do 31. 3. 2027. Objednat lze do 28. 2. 2027.", { jan: "OPEN", mid: "NOW", mar: "UNKNOWN", apr: "OPEN" });

// Paragraphs of an answer, folded and opened.
const answer = (id, content, want, cards = "") => {
  for (const open of [false, true])
    check(`answer ${open ? "opened" : "folded"}: ${id}`, (q) => [
      heath() + card(monthly(520), "Skála") + cards +
        `<div class="d3-faq"><div class="d3-faq__question"><button aria-controls="f" aria-expanded="${open}">Kolik zaplatím?</button><div id="f"${open ? "" : " hidden"}>${content(q)}</div></div></div>`, "",
    ], want, "faq");
};
const line = (q, name = "Vřes") => `${name} – ${q} Kč měsíčně`;
answer("a price list valid from", (q) => `<p>Ceník platný od 1. 3. 2027:</p><ul><li>${line(q)}</li></ul>`, { feb: "FUTURE", feb28: "FUTURE", mar: "NOW" });
answer("two headings with days", (q) => `<h4>Ceny od 1. 3. 2027</h4><p>${line(q)}</p><h4>Ceny do 28. 2. 2027</h4><p>${line(515, "Skála")}</p>`, { feb28: "FUTURE", mar: "NOW" });
answer("a guarantee below", (q) => `<p>${line(q)}</p><p>Tuto cenu garantujeme do 28. 2. 2027.</p>`, { mar: "OPEN" });
answer("the end of a month", (q) => `<p>Do konce února 2027:</p><p>${line(q)}</p>`, { feb: "OPEN", mar: "OPEN" });
answer("it gets cheaper on a day", (q) => `<p>Tarif Vřes zlevní 1. 3. 2027 na ${q} Kč měsíčně.</p>`, { feb: "OPEN" });
answer("once it cost", (q) => `<p>Dříve stál tarif Vřes ${q} Kč měsíčně.</p>`, { feb: "OPEN" });
answer("hard spaces and line breaks", (q) => `<p>Od&nbsp;1.&nbsp;3.&nbsp;2027:<br>${line(q).replaceAll(" ", "&nbsp;")}</p>`, { feb28: "FUTURE", mar: "NOW" });
answer("a day of another question", (q) => `<p>${line(q)}</p></div></div><div class="d3-faq__question"><button aria-controls="g" aria-expanded="false">Kdy začne akce?</button><div id="g" hidden><p>Začíná 1. 3. 2027.</p>`, { feb: "NOW", mar: "NOW" });
answer("a condition in the same line", (q) => `<p>${line(q)} jen při online objednávce</p>`, { feb: "OPEN" });

// Licences.
const users = (label, declared, want) =>
  check(`licences: ${label} against ${declared}`, (q) => [heath(box(`${P} Kč / měsíc`, label)), ld("Vřes", offer(`měsíčně ${declared}`, q))], { feb: want });
users("za uživatele bez DPH", "za 1 uživatele bez DPH", "NOW");
users("za uživatele bez DPH", "za 10 uživatelů bez DPH", "UNKNOWN");
users("za 3 licence bez DPH", "za 3 licence bez DPH", "NOW");
users("za 3 licence bez DPH", "za licenci bez DPH", "UNKNOWN");

// Discounts and conditions that one side does not mention.
const sale = (term) => `<div class="d3-tariff__price-comparison__box"><s>590 Kč</s> <strong>${P} Kč</strong><div><p>${term}</p></div></div>`;
for (const [term, want] of [["na 6 měsíců", "NOW"], ["na 12 měsíců", "UNKNOWN"]])
  data(`discount: six months against ${term}`, (q) => [offer("Vřes – běžná cena", 590), offer(`Vřes – akční cena ${term} (sleva z ceny 590 Kč)`, q)], { feb: want }, sale("na 6 měsíců"));
for (const [id, description] of Object.entries({
  "bought online": "Platí pouze při objednání online.",
  "up to an age": "Pouze pro zákazníky do 26 let.",
  "with another service": "Cena platí jen s pevným internetem.",
  "for a new number": "Cena platí za podmínky převodu čísla.",
}))
  text("condition: " + id, description, { feb: "UNKNOWN" });

// Different offers with one amount.
data("same amount: two offers that differ in their number", (q) => [offer("měsíčně", q, { sku: "a1" }), offer("měsíčně", q, { sku: "b2" })], { feb: "UNKNOWN" });
data("same amount: one of them for students", (q) => [offer("měsíčně", q), offer("měsíčně", q, { description: "Pouze pro studenty." })], { feb: "NOW" });
data("same amount: a fee once", (q) => [offer("měsíčně", q), offer("jednorázový aktivační poplatek", P)], { feb: "NOW" });
// First written as NOW. The page of that case declares "Skála" among the offers of
// "Vřes", so its data contradict themselves and nothing can be said. The case that
// was meant has a product of its own for each name.
data("same amount: a foreign offer in the same product", (q) => [offer("Skála – měsíčně", P), offer("Vřes – měsíčně", q)], { feb: "UNKNOWN" });
check("same amount: another product", (q) => [heath(), ld("Skála", offer("Skála – měsíčně", P)) + ld("Vřes", offer("Vřes – měsíčně", q))], { feb: "NOW" });
data("same amount: a copy of the same offer", (q) => [offer("měsíčně", q), offer("měsíčně", q)], { feb: "NOW" });

// Oneplay: the card says 199, 249 is announced for February.
for (const place of ["an answer", "the data", "both"])
  test("Oneplay: 249 from 1. 2. 2027 in " + place, async () => {
    const said249 = `<div class="d3-faq"><div class="d3-faq__question"><button aria-controls="o" aria-expanded="false">Jak se mění cena?</button><div id="o" hidden><p>Od 1. února 2027 platí nové ceny:</p><p>Komfort – 249 Kč měsíčně</p></div></div></div>`;
    const declared = ld("Komfort", offer("měsíčně", 249, { validFrom: "2027-02-01" }));
    for (const view of VIEWS) {
      const s = await snapshot(card(monthly(199), "Komfort") + (place === "the data" ? "" : said249), place === "an answer" ? "" : declared, view);
      for (const [time, wrong] of [["jan", 0], ["feb", 1]]) {
        const report = analyze(s, T[time]);
        consistent(assert, report);
        const now = report.visiblePrices.filter((v) => v.current);
        assert.deepEqual(now.map((v) => v.amount), ["199"], "platná cena je vždy ta z karty");
        assert.equal(report.priceSummary.contradicted, wrong, `${view} ${time}`);
        const differences = now[0].comparisons.filter((c) => c.status === "FAIL" && (c.field ?? "price") === "price").map((c) => c.difference);
        assert.deepEqual([...new Set(differences)], wrong ? [50] : []);
      }
    }
  });

// Second round, written after the first run, around the errors that it found.
text("an end by a denial: skončí", "Od 1. 2. 2027 tato nabídka končí.", { jan: "UNKNOWN", feb: "UNKNOWN" });
text("an end by a denial: přestane platit", "Od 1. 2. 2027 cena přestane platit.", { feb: "UNKNOWN" });
text("an end and what follows", "Cena platí do 28. 2. 2027, poté končí.", { feb: "NOW", feb28: "NOW", mar: "PAST" });
text("a named weekday at the start", "Cena platí od pondělí 1. 2. 2027.", { jan: "FUTURE", feb: "NOW" });
text("a weekday alone", "Cena platí do neděle.", { feb: "UNKNOWN" });
text("condition: in the case of", "Cena platí v případě sjednání na dva roky.", { feb: "UNKNOWN" });
text("condition: with an order", "Cena platí při objednání přes aplikaci.", { feb: "UNKNOWN" });
text("condition: from an age", "Pouze pro zákazníky od 60 let.", { feb: "UNKNOWN" });
text("no condition: how it is ordered", "Cena platí při objednání.", { feb: "NOW" });
text("no condition: a gift with an activation", "Při aktivaci získáte dárek.", { feb: "NOW" });
text("no condition: what the service offers", "Tarif při cestách funguje v celé EU.", { feb: "NOW" });
check("condition: the card repeats it", (q) => [card("<p>Platí pouze pro zákazníky do 26 let</p>" + monthly(P), "Vřes"), ld("Vřes", offer("měsíčně", q, { description: "Pouze pro zákazníky do 26 let." }))], { feb: "NOW" });
answer("a condition above the list", (q) => `<p>Pouze pro studenty:</p><p>${line(q)}</p>`, { feb: "OPEN" });
answer("a condition of another list", (q) => `<p>Pouze pro studenty:</p><p>${line(400, "Skála")}</p><p>Pro všechny:</p><p>${line(q)}</p>`, { feb: "NOW" });
answer("a condition of another tariff", (q) => `<p>${line(400, "Skála")} jen pro studenty</p><p>${line(q)}</p>`, { feb: "NOW" });
data("a restricted offer is the only one", (q) => offer("měsíčně", q, { description: "Pouze pro studenty." }), { feb: "UNKNOWN" });
check("a fee on both sides", (q) => [card(box(`${P} Kč`, "jednorázově za aktivaci"), "Vřes"), ld("Vřes", offer("měsíčně", 999), offer("jednorázový aktivační poplatek", q))], { feb: "MISSING" }); // a single payment is no current price of the card
check("tax: only the card says bez DPH", (q) => [heath(box(`${P} Kč / měsíc`, "bez DPH")), ld("Vřes", offer("měsíčně", q))], { feb: "UNKNOWN" });
check("tax: both say bez DPH", (q) => [heath(box(`${P} Kč / měsíc`, "bez DPH")), ld("Vřes", offer("měsíčně bez DPH", q))], { feb: "NOW" });
check("tax: with and without", (q) => [heath(box(`${P} Kč / měsíc`, "bez DPH")), ld("Vřes", offer("měsíčně s DPH", q))], { feb: "UNKNOWN" });
