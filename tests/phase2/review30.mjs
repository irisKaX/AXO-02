// The findings of Issue #30 as regression tests: coupons, amounts of a condition in the label of a price,
// and what may be said about a tab. The pages are read by the real Collector in a browser.
//   AXO_ANALYZER=git:d27a503 node --test tests/phase2/review30.mjs   the Analyzer before the repair
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { browser } from "../issue13/lib.mjs";
import { analyze, card, consistent, ld, monthly, offer, said, snapshot, VIEWS } from "../issue14/lib.mjs";
import { conditionsIn, sameCondition } from "../../src/analyzer/same-condition.js";
import { undated } from "../../src/analyzer/stated-validity.js";
import { publicTab } from "../../src/inspector/index.js";

after(() => browser.close());
const P = 583, NAME = "Zefír", NOON = "2027-01-03T10:00:00.000Z";
const faq = (q, t) => `<div class="d3-faq"><div class="d3-faq__question"><button aria-controls="ans" aria-expanded="false">Jaký je ceník?</button><div id="ans" hidden><p>${NAME} – ${q} Kč měsíčně.</p><p>${t}</p></div></div></div>`;
async function verdict(left, right, q, source, view, { label = false, markup = (x) => x, p = P } = {}) {
  let price = monthly(p);
  if (label) { assert.ok(price.includes("s DPH"), "popisek ceny"); price = price.replace("s DPH", label === "before" ? `s DPH</p><p>${left}</p><p>` : `s DPH. ${left}`); }
  const html = card(label ? price : `${price}<p>${markup(left)}</p>`, NAME) + (source === "faq" ? faq(q, right) : "");
  const report = analyze(await snapshot(html, source === "faq" ? "" : ld(NAME, offer("měsíčně", q, { description: right })), view), NOON);
  consistent(assert, report);
  const current = report.visiblePrices.filter((v) => v.current);
  const got = [...new Set(said(report, p, source).verdicts.map(([s]) => s))].join("+") || "UNKNOWN";
  return { current: current.map((v) => Number(v.amount)), got };
}
const code = (c) => `Cena platí jen se slevovým kódem ${c}.`;

// ---- coupons
const PAIRS = [
  // [card, other source, the same?]
  ["VLNA-29", "VLNA-29", true], ["VLNA-29", "VLNA-39", false], ["VLNA-29", "VLNA_29", false], ["VLNA-29", "VLNA.29", false], ["VLNA-29", "VLNA 29", false],
  ["LETO-PLUS", "PLUS-LETO", false], ["LETO PLUS", "PLUS LETO", false], ["NORD-21-76", "NORD-76-21", false], ["NORD-21-21", "NORD-21", false],
  ["21-76", "76-21", false], ["LETO", "Leto", false], ["A-1 a B-2", "B-2 a A-1", true], ["A-1 a B-2", "A-2 a B-1", false], ["A-1 a B-2", "A-1 nebo B-2", false],
];
for (const [a, b, same] of PAIRS)
  for (const source of ["structured", "faq"])
    test(`kód ${a} × ${b} (${source})`, async () => {
      for (const view of VIEWS)
        for (const q of [P, P + 34]) for (const [x, y] of [[a, b], [b, a]]) {
          const r = await verdict(code(x), code(y), q, source, view);
          assert.deepEqual(r.current, [P], "cena zůstává");
          assert.equal(r.got, same ? (q === P ? "PASS" : "FAIL") : "UNKNOWN", `${x} × ${y} ${q}`);
        }
    });
for (const [a, b, same] of [["VLNA-29", "VLNA_29", false], ["NORD-21-76", "NORD-76-21", false], ["VLNA-29", "VLNA-29", true]])
  test(`kód rozdělený značkami ${a} × ${b}`, async () => {
    for (const markup of [(t) => t.replace(a, a.replace("-", "-<em>") + "</em>"), (t) => t.replace(a, `<b>${a[0]}</b>${a.slice(1)}`), (t) => t.replace(a, a.replace("-", "<span>-</span>"))])
      for (const source of ["structured", "faq"]) for (const q of [P, P + 34]) {
        const r = await verdict(code(a), code(b), q, source, "desktop", { markup });
        assert.deepEqual(r.current, [P]);
        assert.equal(r.got, same ? (q === P ? "PASS" : "FAIL") : "UNKNOWN");
      }
  });
test("kód je jeden celek i s neobvyklými znaky", () => {
  const same = (a, b) => conditionsIn(undated(a), NAME).some((x) => conditionsIn(undated(b), NAME).some((y) => sameCondition(x, y, NAME)));
  for (const [a, b, want] of [
    [code("NORD-"), code("NORD-"), false], [code("NORD…"), code("NORD…"), false], [code("⟦AXO-skryto⟧"), code("⟦AXO-skryto⟧"), false],
    [code("„LETO-1“"), code("LETO-1"), true], [code("VLNA\u201129"), code("VLNA-29"), true], [code("VL\u00adNA-29"), code("VLNA-29"), true],
    [code("3.1.X"), code("3.1.Y"), false], [code("LETO!X"), code("LETO!Y"), false], [code("1-3-2027"), code("3-1-2027"), false], [code("LETO50%"), code("LETO50"), false],
    ["Platí jen s promokódem LETO-1.", "Platí jen s promokódem 1-LETO.", false],
    ["Platí jen s kódem ALFA pro nové a kódem BETA pro stávající.", "Platí jen s kódem BETA pro nové a kódem ALFA pro stávající.", false],
    ["Platí jen při odběru internetu za 300 Kč a televize za 900 Kč.", "Platí jen při odběru internetu za 900 Kč a televize za 300 Kč.", false],
    ["Platí jen při odběru služeb za 300 Kč a 900 Kč.", "Platí jen při odběru služeb za 900 Kč a 300 Kč.", true],
    ["Cena platí od 1. 3. 2027 jen s kódem LETO.", "Cena platí jen s kódem LETO.", true], ["Cena platí od 1. 3. 2027 jen s kódem LETO.", "Cena platí jen s kódem Leto.", false],
  ]) for (const [x, y] of [[a, b], [b, a]]) assert.equal(same(x, y), want, `${x} × ${y}`);
});

// ---- amounts of a condition beside the price in one box
const list = (a, b) => `Cena platí jen při odběru služeb za ${a} Kč a ${b} Kč.`;
for (const [name, left, right, same] of [
  ["300 a 900", list(300, 900), list(300, 900), true],
  ["opačné pořadí", list(900, 300), list(900, 300), true],
  ["jiné částky", list(450, 1200), list(450, 1200), true],
  ["jiná podmínka", list(300, 900), list(300, 700), false],
  ["tři částky", "Cena platí jen při odběru služeb za 300 Kč, 500 Kč a 900 Kč.", "Cena platí jen při odběru služeb za 300 Kč, 500 Kč a 900 Kč.", true],
  ["útrata", "Cena platí jen při útratě nad 1 500 Kč.", "Cena platí jen při útratě nad 1 500 Kč.", true],
  ["částka podmínky jako cena", list(583, 900), list(583, 900), true],
])
  for (const label of ["after", "before"])
    test(`popisek ceny, ${name} (${label})`, async () => {
      for (const view of VIEWS) for (const source of ["structured", "faq"]) for (const q of [P, P + 34]) {
        const r = await verdict(left, right, q, source, view, { label });
        assert.deepEqual(r.current, [P], `${source} ${q}: jediná cena`);
        assert.equal(r.got, same ? (q === P ? "PASS" : "FAIL") : "UNKNOWN", `${source} ${q}`);
      }
    });
test("cena hned za podmínkou zůstane cenou", async () => {
  for (const view of VIEWS) {
    const report = analyze(await snapshot(card(`<p>Při útratě nad 1 000 Kč, ${P} Kč měsíčně</p>`, NAME), "", view), NOON);
    assert.ok(report.visiblePrices.some((v) => v.current && Number(v.amount) === P), JSON.stringify(report.visiblePrices.map((v) => [v.amount, v.role, v.current])));
  }
});

// ---- the title of a tab
test("o kartě se řekne jen bezpečný název nebo adresa", () => {
  const url = "https://www.o2.cz/osobni/x?token=abc";
  for (const title of ["O2 | Oneplay – až 156 TV kanálů, filmy, seriály", "iPhone 15 Pro 256GB | O2", "5G na doma za 499 Kč", "Internet 250 Mb/s", "Změna hesla"]) assert.equal(publicTab({ url, title }).title, title);
  for (const title of ["Heslo je f3a9c1", "Heslo je slunce", "HESLO: slunce", "Váš kód: 4821", "PIN 4821", "Účet jan.novak@example.cz", "Volejte 777 123 456", "Vítejte f3a9c1b2aa", "ahoj a_b_c_d", "www.o2.cz/osobni/x?token=abc", "https://www.o2.cz/?token=abc", "", undefined])
    assert.deepEqual(publicTab({ url, title }), { url: "https://www.o2.cz/osobni/x", title: null }, String(title));
  assert.ok(!publicTab({ url: "https://www.o2.cz/reset/f3a9c1b2aa77", title: "Nové" }).url.includes("f3a9"));
});
