// An amount inside a condition is no price of the card (Issue #29, the limit of #18).
//   AXO_ANALYZER=git:773b813 node --test tests/phase2/thresholds.mjs   the former Analyzer
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { browser } from "../issue13/lib.mjs";
import { analyze, card, consistent, ld, monthly, offer, said, snapshot, VIEWS } from "../issue14/lib.mjs";

after(() => browser.close());
const P = 619, NAME = "Jantar", NOON = "2027-05-04T10:00:00.000Z";
const faq = (q, t) => `<div class="d3-faq"><div class="d3-faq__question"><button aria-controls="ans" aria-expanded="false">Jaký je ceník?</button><div id="ans" hidden><p>${NAME} – ${q} Kč měsíčně.</p><p>${t}</p></div></div></div>`;
async function verdict(left, right, q, source, view) {
  const html = card(monthly(P) + `<p>${left}</p>`, NAME) + (source === "faq" ? faq(q, right) : "");
  const report = analyze(await snapshot(html, source === "faq" ? "" : ld(NAME, offer("měsíčně", q, { description: right })), view), NOON);
  consistent(assert, report);
  const current = report.visiblePrices.filter((v) => v.current).map((v) => Number(v.amount));
  const got = [...new Set(said(report, P, source).verdicts.map(([s]) => s))].join("+") || "UNKNOWN";
  return { current, got };
}
// [condition of the card, the same one, another one]
const CASES = [
  ["Cena platí jen při útratě nad 1 500 Kč.", "Cena platí jen při útratě nad 2 500 Kč."],
  ["Cena platí jen při útratě nad 500 Kč.", "Cena platí jen při útratě pod 500 Kč."],
  ["Cena platí jen při odběru služeb za 300 Kč a 900 Kč.", "Cena platí jen při odběru služeb za 300 Kč a 700 Kč."],
  ["Cena platí jen při odběru služeb za 300 Kč a 900 Kč.", "Cena platí jen při odběru služeb za 300 Kč nebo 900 Kč."],
  ["Cena platí jen při měsíční útratě alespoň 500 Kč nebo 900 Kč.", "Cena platí jen při měsíční útratě alespoň 500 Kč nebo 700 Kč."],
];
for (const [same, other] of CASES)
  for (const source of ["structured", "faq"])
    test(`${same} × ${other} (${source})`, async () => {
      for (const view of VIEWS)
        for (const q of [P, P + 22]) {
          const a = await verdict(same, same, q, source, view);
          assert.deepEqual(a.current, [P], "a condition is no price");
          assert.equal(a.got, q === P ? "PASS" : "FAIL");
          for (const [x, y] of [[same, other], [other, same]]) {
            const b = await verdict(x, y, q, source, view);
            assert.deepEqual(b.current, [P], "a condition is no price");
            assert.equal(b.got, "UNKNOWN", `${x} × ${y}`);
          }
        }
    });
// The same meaning in other words is not recognized. It has to stay without a verdict.
for (const [a, b] of [
  ["Nabídka pouze pro zákazníky mladší 26 let.", "Nabídka pouze pro zákazníky do 26 let."],
  ["Cena platí jen se slevovým kódem JARO.", "Cena platí jen po zadání kupónu JARO."],
  // Read as a length of time beside structured data, so even the same words give no verdict there.
  ["Nabídka pouze pro zákazníky od 18 do 26 let.", "Nabídka pouze pro zákazníky od 18 do 29 let."],
  ["Nabídka pouze pro zákazníky ve věku 18–26 let.", "Nabídka pouze pro zákazníky ve věku 18 až 26 let."],
  ["Cena platí jen při útratě 500 až 900 Kč.", "Cena platí jen při útratě od 500 Kč do 900 Kč."],
])
  test(`other words stay unverified: ${a}`, async () => {
    for (const q of [P, P + 22]) for (const source of ["structured", "faq"]) assert.equal((await verdict(a, b, q, source, "desktop")).got, "UNKNOWN");
  });
// Coupons, ages and their combinations, none of them may look like another one.
const COMBINED = [
  ["Cena platí jen pro studenty do 26 let s kódem JARO.", "Cena platí jen pro studenty od 26 let s kódem JARO."],
  ["Cena platí jen pro studenty do 26 let s kódem JARO.", "Cena platí jen pro studenty do 26 let s kódem LETO."],
  ["Cena platí jen s kupónem LETO10.", "Cena platí jen s kupónem LETO20."],
  ["Cena platí jen se slevovým kódem JARO a kupónem LETO.", "Cena platí jen se slevovým kódem JARO nebo kupónem LETO."],
];
for (const [a, b] of COMBINED)
  test(`combined: ${a} × ${b}`, async () => {
    for (const q of [P, P + 22]) for (const source of ["structured", "faq"]) {
      assert.equal((await verdict(a, a, q, source, "desktop")).got, q === P ? "PASS" : "FAIL");
      for (const [x, y] of [[a, b], [b, a]]) assert.equal((await verdict(x, y, q, source, "desktop")).got, "UNKNOWN");
    }
  });
test("an amount that really is a price stays one", async () => {
  const t = "Samostatně za 299 Kč měsíčně.";
  const { current } = await verdict(t, t, P, "structured", "desktop");
  assert.ok(current.includes(P) && current.includes(299), t);
});
