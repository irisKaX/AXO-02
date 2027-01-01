// The finding of the review #23: a condition of a price was only looked for in the
// declaration and in the line of the answer itself. The card may state one too, and
// an answer may state it in the sentence next to the amount. Chosen before the repair.
//   AXO_ANALYZER=git:39a78fb node --test tests/issue17/review23.mjs
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { browser } from "../issue13/lib.mjs";
import { analyze, box, card, consistent, ld, monthly, offer, said, snapshot, VIEWS } from "../issue14/lib.mjs";

after(() => browser.close());
const P = 827;
const NOON = "2027-07-14T10:00:00.000Z";
const verdict = (report, source) => {
  consistent(assert, report);
  const s = said(report, P, source);
  return s ? [...new Set(s.verdicts.map(([status]) => status))].join("+") || "UNKNOWN" : "MISSING";
};
function check(id, make, compared, source = "structured", time = NOON) {
  test(id, async () => {
    for (const view of VIEWS)
      for (const q of [P, P + 27]) {
        const got = verdict(analyze(await snapshot(...make(q), view), time), source);
        assert.equal(got, compared ? (q === P ? "PASS" : "FAIL") : "UNKNOWN", `${view} ${q}`);
      }
  });
}
const NAME = "Jiskra";
const places = {
  label: (t) => card(box(`${P} Kč / měsíc`, "samostatně s DPH. " + t), NAME),
  above: (t) => card(`<p>${t}</p>` + monthly(P), NAME),
  after: (t) => card(monthly(P) + `<p>${t}</p>`, NAME),
};
const plain = card(monthly(P), NAME);
const decl = (q, description) => ld(NAME, offer("měsíčně", q, description ? { description } : {}));
const faq = (html, open) =>
  `<div class="d3-faq"><div class="d3-faq__question"><button aria-controls="ans" aria-expanded="${open}">Jaký je ceník?</button><div id="ans"${open ? "" : " hidden"}>${html}</div></div></div>`;
const CODE = "Platí jen po zadání slevového kódu.";
const ISIC = "Pouze pro držitele průkazu ISIC.";
const OVER = "Od 14. 7. 2027 už tato cena nebude v platnosti.";
const conditions = [
  CODE,
  ISIC,
  OVER,
  "Tuto cenu získáte výhradně při současném nákupu tabletu.",
  "Nabídka jen pro studenty do 26 let.",
  "Cena platí při úhradě inkasem.",
  "Cena je určena zaměstnancům partnerských firem.",
];
for (const t of conditions) {
  for (const [place, make] of Object.entries(places)) check(`card ${place}: ${t}`, (q) => [make(t), decl(q)], false);
  check(`card and data: ${t}`, (q) => [places.after(t), decl(q, t)], t !== OVER);
}
check("card and data say the opposite", (q) => [places.after("Tato cena neplatí pro držitele průkazu ISIC."), decl(q, ISIC)], false);
check("card and data have different conditions", (q) => [places.after(CODE), decl(q, ISIC)], false);
check("the conditioned offer is the counterpart of the conditioned card", (q) => [places.after(ISIC), ld(NAME, offer("měsíčně", q, { description: ISIC }), offer("měsíčně", 990))], true);
check("the general offer is the counterpart of the general card", (q) => [plain, ld(NAME, offer("měsíčně", 611, { description: ISIC }), offer("měsíčně", q))], true);
check("the condition of another card", (q) => [plain + card(monthly(555) + `<p>${ISIC}</p>`, "Vlna"), decl(q)], true);
for (const t of [
  "Neomezené volání a SMS do všech sítí.",
  "Cena platí pro všechny zákazníky.",
  "K objednávce přidáme dárek zdarma.",
  "Roaming v EU máte v ceně.",
  "Data můžete sdílet s rodinou.",
  "Služba není dostupná v zahraničí.",
])
  for (const [place, make] of Object.entries(places)) check(`no condition, card ${place}: ${t}`, (q) => [make(t), decl(q)], true);

for (const open of [true, false]) {
  const line = (q) => `${NAME} – ${q} Kč měsíčně`;
  const answer = (id, html, compared, body = plain) => check(`answer ${open}, ${id}`, (q) => [body + faq(html(q), open), ""], compared, "faq");
  for (const t of conditions) {
    answer("next paragraph: " + t, (q) => `<p>${line(q)}</p><p>${t}</p>`, false);
    answer("paragraph above: " + t, (q) => `<p>${t}</p><p>${line(q)}</p>`, false);
    answer("same paragraph: " + t, (q) => `<p>${line(q)}. <span>${t}</span></p>`, false);
    answer("same paragraph, in front: " + t, (q) => `<p><span>${t}</span> ${line(q)}</p>`, false);
    answer("only the card: " + t, (q) => `<p>${line(q)}</p>`, false, places.after(t));
  }
  answer("both", (q) => `<p>${line(q)}. <span>${ISIC}</span></p>`, true, places.after(ISIC));
  answer("below a list", (q) => `<p>${line(q)}</p><p>Vlna – 555 Kč měsíčně</p><p>${CODE}</p>`, false);
  answer("behind another item", (q) => `<p>${line(q)}</p><p>Vlna – 555 Kč měsíčně. <span>${CODE}</span></p>`, true);
  answer("another question", (q) => `<p>${line(q)}</p>` + `</div></div><div class="d3-faq__question"><button aria-controls="b" aria-expanded="${open}">Co je akce Vlna?</button><div id="b"${open ? "" : " hidden"}><p>${CODE}</p>`, true);
  answer("a step with a code", (q) => `<p>${line(q)}</p><p>Zadejte slevový kód LETO.</p>`, false);
  for (const t of ["Zaplaťte svou platební kartou.", "Tarif si objednáte v e-shopu.", "Cena platí pro všechny zákazníky.", "Neomezené volání a SMS do všech sítí."]) {
    answer("no condition next: " + t, (q) => `<p>${line(q)}</p><p>${t}</p>`, true);
    answer("no condition behind: " + t, (q) => `<p>${line(q)}. <span>${t}</span></p>`, true);
  }
}
