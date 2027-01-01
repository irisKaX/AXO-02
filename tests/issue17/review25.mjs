// The finding of the review #25: conditions were compared as a set of shortened
// words, so that "do 26 let" was "od 26 let" and one code was another. Written
// before the repair.
//   AXO_ANALYZER=git:a29d83a node --test tests/issue17/review25.mjs
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { browser } from "../issue13/lib.mjs";
import { analyze, card, consistent, ld, monthly, offer, said, snapshot, VIEWS } from "../issue14/lib.mjs";

after(() => browser.close());
const P = 619;
const NAME = "Jantar";
const NOON = "2027-05-04T10:00:00.000Z";
const body = (t) => card(monthly(P) + (t ? `<p>${t}</p>` : ""), NAME);
const faq = (q, t) =>
  `<div class="d3-faq"><div class="d3-faq__question"><button aria-controls="ans" aria-expanded="false">Jaký je ceník?</button><div id="ans" hidden><p>${NAME} – ${q} Kč měsíčně.</p>${t ? `<p>${t}</p>` : ""}</div></div></div>`;
function pair(id, a, b, same) {
  for (const [way, left, right] of a === b ? [["", a, b]] : [["", a, b], [", other way round", b, a]])
    for (const source of ["structured", "faq"])
      test(`${id}${way}, ${source}`, async () => {
        for (const view of VIEWS)
          for (const q of [P, P + 22]) {
            const html = body(left) + (source === "faq" ? faq(q, right) : "");
            const data = source === "faq" ? "" : ld(NAME, offer("měsíčně", q, right ? { description: right } : {}));
            const report = analyze(await snapshot(html, data, view), NOON);
            consistent(assert, report);
            const s = said(report, P, source);
            assert.ok(s, "the visible price is kept");
            const got = [...new Set(s.verdicts.map(([status]) => status))].join("+") || "UNKNOWN";
            assert.equal(got, same ? (q === P ? "PASS" : "FAIL") : "UNKNOWN", `${view} ${q}`);
          }
      });
}
const ISIC = "Pouze pro držitele průkazu ISIC.";
const DIRECT = "Cena platí při úhradě inkasem.";
const code = (c) => `Cena platí jen se slevovým kódem ${c}.`;
const people = (t) => `Nabídka pouze pro zákazníky ${t}.`;

pair("age: limit turned round", people("do 26 let"), people("od 26 let"), false);
pair("age: another limit", people("do 23 let"), people("do 29 let"), false);
pair("age: younger and older", people("mladší 26 let"), people("starší 26 let"), false);
pair("another unit", "Cena platí jen při smlouvě na 12 měsíců.", "Cena platí jen při smlouvě na 12 let.", false);
pair("at least and at most", "Cena platí jen při odběru nejméně 3 licencí.", "Cena platí jen při odběru nejvýše 3 licencí.", false);
pair("amount above and below", "Cena platí jen při útratě nad 500 Kč.", "Cena platí jen při útratě pod 500 Kč.", false);
pair("another amount", "Cena platí jen při útratě nad 500 Kč.", "Cena platí jen při útratě nad 900 Kč.", false);
pair("another percentage", "Cena platí jen se slevou 10 % pro partnery.", "Cena platí jen se slevou 20 % pro partnery.", false);
pair("other code, same beginning", code("PRAMENJARO"), code("PRAMENZIMA"), false);
pair("other code, short", code("AB"), code("CD"), false);
pair("other code, last letter", code("JARO A"), code("JARO B"), false);
pair("other code, like a grammatical ending", code("LETOA"), code("LETOU"), false);
pair("other code, usual words", code("CENA"), code("AKCE"), false);
pair("any code and one code", "Cena platí jen se slevovým kódem.", code("JARO"), false);
pair("and, or", "Pouze pro držitele průkazu ISIC a předplatitele.", "Pouze pro držitele průkazu ISIC nebo předplatitele.", false);
pair("allowed and denied", ISIC, "Tato cena neplatí pro držitele průkazu ISIC.", false);
pair("denied for the other one", "Cena platí pro studenty, neplatí pro seniory.", "Cena neplatí pro studenty, platí pro seniory.", false);
pair("with and without", "Cena platí jen s inkasem.", "Cena platí jen bez inkasa.", false);
pair("before and after", "Cena platí jen před převodem čísla.", "Cena platí jen po převodu čísla.", false);
pair("from and to", "Cena platí jen při přechodu z předplacené karty.", "Cena platí jen při přechodu na předplacené karty.", false);
pair("employees and employers", "Pouze pro zaměstnance partnerů.", "Pouze pro zaměstnavatele partnerů.", false);
pair("what is bought", "Cena platí jen při koupi tarifu.", "Cena platí jen při koupi zařízení.", false);
pair("paid monthly and yearly", "Cena platí jen při roční platbě.", "Cena platí jen při měsíční platbě.", false);
pair("paid monthly and yearly, adverbs", "Cena platí jen při placení ročně.", "Cena platí jen při placení měsíčně.", false);
pair("one condition more, in one sentence", ISIC, "Pouze pro držitele průkazu ISIC při úhradě inkasem.", false);
pair("one condition more, in front", ISIC, `${DIRECT} ${ISIC}`, false);
pair("one condition more, behind", ISIC, `${ISIC} ${DIRECT}`, false);
pair("one side only", ISIC, "", false);

for (const t of [ISIC, DIRECT, people("do 26 let"), people("od 26 let"), code("PRAMENJARO"), code("AB"), `${ISIC} ${DIRECT}`, "Cena platí jen při roční platbě.", "Tato cena neplatí pro studenty.", "Pouze pro studenty nebo seniory."])
  pair("the same: " + t, t, t, true);
pair("the same, other grammar", "Pouze pro studenty.", "Cena platí pouze pro studenty.", true);
pair("the same, other case", "Nabídka jen pro držitele průkazu ISIC.", "Cena je určena pouze držitelům průkazu ISIC.", true);
pair("the same, other order of sentences", `${ISIC} ${DIRECT}`, `${DIRECT} ${ISIC}`, true);
pair("no condition beside", "Neomezené volání a SMS.", "", true);

// The expectation from before the repair of #25. Analyzer 1.4.4 took the amount inside
// the condition for another price and left the offer unverified, 1.4.6 reads it (#29).
pair("the same: Cena platí jen při útratě nad 1 500 Kč.", "Cena platí jen při útratě nad 1 500 Kč.", "Cena platí jen při útratě nad 1 500 Kč.", true);

test("an end at the very moment of the snapshot still has to end", async () => {
  const at = "2027-06-02T16:15:00.000Z";
  const shot = async (end) =>
    analyze(await snapshot(body(""), ld(NAME, offer("měsíčně", P, { validThrough: end })), "desktop"), at);
  for (const [end, next] of [
    [at, "2027-06-02T16:15:00.001Z"],
    ["2027-06-02T18:15:00+02:00", "2027-06-02T16:15:00.001Z"],
    ["2027-06-02T16:15:01Z", "2027-06-02T16:15:01.000Z"],
  ]) {
    const report = await shot(end);
    assert.equal(report.scope.nextMoment, next, end);
    assert.equal(said(report, P, "structured").verdicts[0][0], "PASS");
  }
  assert.equal((await shot(undefined)).scope.nextMoment, null);
});
