// The findings A1 and A2 of the review #19 and other words for the same two
// mistakes, chosen before the repair. A price that somebody has to qualify for is
// no price of a general card, and a denied validity starts nothing.
//   AXO_ANALYZER=git:237e767 node --test tests/issue17/review19.mjs
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { browser } from "../issue13/lib.mjs";
import { analyze, card, consistent, ld, monthly, offer, said, snapshot, VIEWS } from "../issue14/lib.mjs";

after(() => browser.close());
const P = 683;
const NOON = "2027-07-14T10:00:00.000Z";
const verdict = (report, source) => {
  consistent(assert, report);
  const s = said(report, P, source);
  return s ? [...new Set(s.verdicts.map(([status]) => status))].join("+") || "UNKNOWN" : "MISSING";
};
const heath = (more = "") => card(monthly(P) + more, "Severka");
const faq = (html, open) =>
  `<div class="d3-faq"><div class="d3-faq__question"><button aria-controls="ans" aria-expanded="${open}">Jaký je ceník?</button><div id="ans"${open ? "" : " hidden"}>${html}</div></div></div>`;
function check(id, make, compared, source = "structured", time = NOON) {
  test(id, async () => {
    for (const view of VIEWS)
      for (const q of [P, P + 8]) {
        const got = verdict(analyze(await snapshot(...make(q), view), time), source);
        assert.equal(got, compared ? (q === P ? "PASS" : "FAIL") : "UNKNOWN", `${view} ${q}`);
      }
  });
}
const text = (description, compared, more) =>
  check("data: " + description, (q) => [heath(more), ld("Severka", offer("měsíčně", q, { description }))], compared);
const answer = (suffix, compared) => {
  for (const open of [true, false])
    check(`answer ${open}: ${suffix}`, (q) => [heath() + faq(`<p>Severka – ${q} Kč měsíčně ${suffix}</p>`, open), ""], compared, "faq");
};

// A1 as reported.
text("Platí jen po zadání slevového kódu.", false);
text("Cena je určena výlučně držitelům průkazu ISIC.", false);
text("Tato cena není platná pro nákupy na prodejně.", false);
answer("jen po zadání slevového kódu", false);
// A1 in other words.
for (const t of [
  "Cena platí výlučně s promo kódem.",
  "Cenu získáte pouze po přihlášení do Moje O2.",
  "Nabídka je vyhrazena zaměstnancům partnerských firem.",
  "Sazba se nevztahuje na objednávky po telefonu.",
  "Cena neplatí při objednání na prodejně.",
  "Cena je dostupná jen předplatitelům časopisu.",
  "Cena platí všude kromě prodejen.",
  "K získání ceny je nutné předložit studentský průkaz.",
  "Cena vyžaduje souhlas s elektronickým vyúčtováním.",
  "Cena platí na základě individuální dohody.",
  "Tuto cenu mají jenom členové klubu.",
])
  text(t, false);
answer("výlučně pro členy klubu", false);
answer("po předložení průkazu ISIC", false);
answer("kromě objednávek na prodejně", false);
// The card says the same.
text("Platí jen po zadání slevového kódu.", true, "<p>Platí jen po zadání slevového kódu.</p>");
text("Cena je určena výlučně držitelům průkazu ISIC.", true, "<p>Cena je určena výlučně držitelům průkazu ISIC.</p>");
// No condition of the price.
for (const t of [
  "K nové objednávce přidáme dárek zdarma.",
  "Tarif je určen pro každodenní volání i data.",
  "Cena je pouze 683 Kč měsíčně.".replace("683", "{q}"),
  "Cena zahrnuje neomezené volání a není v ní žádný skrytý poplatek.",
  "Služba není dostupná v zahraničí.",
  "Cena platí pro všechny zákazníky.",
])
  check("data: " + t, (q) => [heath(), ld("Severka", offer("měsíčně", q, { description: t.replace("{q}", q) }))], true);
// A2 as reported and in other words.
for (const t of [
  "Od 14. 7. 2027 nebude tato cena platná.",
  "Od 14. 7. 2027 už tato nabídka nebude nadále dostupná.",
  "Od 14. 7. 2027 platná nebude.",
  "Od 14. 7. 2027 cenu již nelze získat.",
  "Od 14. 7. 2027 tuto cenu nenabízíme.",
  "Od 14. 7. 2027 cena pozbývá platnosti.",
  "Od 14. 7. 2027 se tato cena ruší.",
])
  text(t, false);
text("Od 14. 7. 2027 platí tato cena.", true);
text("Od 14. 7. 2027 bude tato cena platná.", true);

// A second round, written after the repair and before its first run on it.
for (const t of [
  "Cena platí, jste-li členem věrnostního programu.",
  "Cenu dostanou studenti denního studia.",
  "Zvýhodněná cena náleží důchodcům.",
  "Platí při úhradě inkasem.",
  "Cena platí s aktivním souhlasem s marketingem.",
  "Cena platí v okrese Praha-východ.",
  "Nabídka platí do vyčerpání kreditu.",
  "Cena neobsahuje aktivační poplatek 99 Kč.",
  "Cena platí u vybraných prodejců.",
  "Cena platí, dokud máte pevný internet.",
  "Sleva se studentskou kartou.",
  "Pro držitele karty ZTP.",
  "Student do 26 let.",
])
  text(t, false);
for (const suffix of ["pro seniory", "s kartou ISIC", "při platbě inkasem", "– studenti"]) answer(suffix, false);
// "Běžná měsíční cena včetně DPH." stood here first. The adjective "měsíční" is left
// unread on purpose since 1.0, see periods.js, so that sentence gives no verdict.
for (const t of ["Cena platí do odvolání.", "Běžná cena včetně DPH.", "Neomezené volání, SMS a 10 GB dat.", "Rychlost až 250 Mb/s."]) text(t, true);
for (const name of ["Severka – cena s kódem LETO", "Severka – cena pro studenty", "Severka – ISIC"])
  check("name: " + name, (q) => [heath(), ld("Severka", offer(name, q))], false);
