// The findings of the third round of Issue #30 as regression tests: a login code behind another number,
// a condition read as a whole (lists, brackets, colons, sums, tax), the reason of "Bez závěru" and the cost of
// watching under load. Names, amounts and codes are made up here and differ from the ones of the review.
import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import test, { after } from "node:test";
import { browser, page, read } from "../issue13/lib.mjs";
import { analyze, card, consistent, ld, monthly, offer, said, snapshot, VIEWS } from "../issue14/lib.mjs";
import { sameCondition } from "../../src/analyzer/same-condition.js";
import { offerText, onlyMeasures, useIn } from "../../src/analyzer/thresholds.js";
import { codeSpans } from "../../src/collector/codes.js";
import { privacy } from "../../src/collector/privacy.js";
import { publicTab } from "../../src/inspector/index.js";
import { buildData } from "../../src/inspector/model.js";

after(() => browser.close());

// ---- login codes. A failure names the form only, never the code.
const HIDE = [
  "Přihlašovací kód pro účet č. 17 je @",
  "Přihlašovací kód pro 2. zařízení: @",
  "Přihlašovací kód pro tel. č. 7 je @",
  "Přihlašovací kód pro uživatele č. 1. Zadejte @",
  "Přihlašovací kód např. pro 3. osobu – @",
  "Přihlašovací kód pro smlouvu 12345678 je @",
  "Přihlašovací kód (účet č. 17, zařízení 2.) je @",
  "Přihlašovací kód pro účet č. 17, platný 5 min., je @",
  "Ověřovací kód pro zařízení č. 12 v domácnosti pana Nováka je @",
  "Váš kód pro přihlášení na 1. i 2. zařízení je @",
  "Jak se přihlásit: přihlašovací kód pro účet č. 17 je @",
  "PIN pro 2. SIM kartu: @",
  "PIN pro účet č. 17 je @",
  "Heslo pro 2. zařízení: @",
  "Kód pro ověření č. 3: @",
  "Login code for account no. 17 is @",
  "Your verification code for the 2nd device: @",
  "Verification code for acct. 17 is @",
  "Přihlašovací kód pro linku 17/7 je @",
  "Přihlašovací kód pro účet ID 17 je @",
  "@ je přihlašovací kód pro účet č. 17",
  "@ – přihlašovací kód pro 2. zařízení",
  "Účet č. 17 – přihlašovací kód @",
  "Pro účet č. 17 je přihlašovací kód @",
  "Pro účet č. 17 platí přihlašovací kód: @",
  "Přihlašovací kód platí 3 min. a zní @",
  "Přihlašovací kód k 1. 2. 2027: @",
  "Přihlašovací kód pro účet č. 17 dne 1. 2. 2027 v 10.30 je @",
  "Kód pro 2. zařízení je @",
  "SMS kód č. 3: @",
  "Přihlašovací kód v. 2 je @",
  "Přihlašovací kód pro dr. Nováka je @",
  "Přihlašovací kód pro Ing. Nováka je @",
  "Přihlašovací kód pro ing. J. Nováka: @",
  "Přihlašovací kód – verze 1.2: @",
  "Přihlašovací kód pro p. č. 12/2027 je @",
  "Přihlašovací kód z 5. 1. 2027 12:30: @",
  "Kód č. 1: 999111, kód č. 2: @",
  "Přihlašovací kód! Účet č. 17: @",
  "Přihlašovací kód pro účet č. 17? Je to @",
  "Přihlašovací kód pro účet č.17 je @",
  "Přihlašovací kód pro účet č. 17 = @",
  "Přihlašovací kód pro účet č. 17, zadejte @",
  "Přihlašovací kód pro účet č. 17 | @",
  "Přihlašovací kód pro 2. zařízení | @ | O2",
  "Přihlašovací kód pro 2 zařízení: @",
  "Přihlašovací kód účtu 1234: @",
  "Přihlašovací kód 2. zařízení @",
  "Jednorázové heslo pro účet č. 17 je @",
  "Heslo pro účet č. 17 je @",
  "Heslo k účtu č. 17: @",
  "PIN k 2. kartě – @",
  "Kód účtu č. 17 je @",
  "Č. 17: přihlašovací kód @",
  "Pro 2. zařízení použijte přihlašovací kód @",
  "Zadejte @ jako přihlašovací kód pro účet č. 17",
  "Použijte @ k přihlášení na 2. zařízení",
  "@ je kód pro účet č. 17",
  "Ověřte účet č. 17 kódem @",
  "Přihlaste se na 2. zařízení kódem @",
  "Přihlašovací kód pro účet čís. 17 je @",
  "Přihlašovací kód pro úč. Č. 17 JE @",
  "PŘIHLAŠOVACÍ KÓD PRO ÚČET Č. 17 JE @",
  "PŘIHLAŠOVACÍ KÓD PRO 2. ZAŘÍZENÍ: @",
  "Prihlasovaci kod pro ucet c. 17 je @",
  "Prihlasovaci kod pro 2. zarizeni: @",
  "Aktivační kód eSIM č. 2: @",
  "Your 2nd login code is @",
  "Login code no. 2: @",
  "Code for account No. 17: @",
];
const TEXT = 28;
const KEEP = [
  "Nejlepší telefony roku 2027",
  "Slevový kód LETO10 | O2",
  "Přihlašovací kód – jak ho získat",
  "Tarif Jiskra 741 Kč měsíčně",
  "Slevový kód VITR-52",
  "Nové tarify pro rok 2027",
  "Samsung Galaxy S25 256 GB",
  "Jak si změnit přihlašovací kód?",
  "Přihlášení do Moje O₂",
  "Jak změnit PIN na 2. zařízení",
  "Přihlašovací kód pro 2. zařízení",
  "Přihlašovací kód pro 2. zařízení – návod",
  "Přihlašovací kód nepřišel? | O2",
  "Ověřovací kód má 6 číslic",
  "Ověřovací kód platí 5 minut",
  "Tarify č. 42 a 43",
  "Přihlašovací kód pro rok 2027 – co se mění",
  "PIN k SIM kartě | O2",
  "Co je ověřovací kód a kde ho najdu",
  "Slevový kód pro 2. zařízení: JARO25",
  "Jak zadat přihlašovací kód ve 3. kroku | O2",
  "Kód produktu 482913",
];
const digits = (n) => String(randomInt(10 ** (n - 1), 10 ** n));
const values = () => { const d = digits(6); return [d, d.slice(0, 3) + " " + d.slice(3), d.slice(0, 3) + "-" + d.slice(3), d.slice(0, 3) + "\u00a0" + d.slice(3), digits(5), digits(8), String(randomInt(2030, 2099)), "k7f" + digits(3), digits(3), "QWRTZX"]; };
test("titulek: kód za jiným číslem, zkratkou, pořadím a poznámkou", () => {
  for (const [i, form] of HIDE.entries())
    for (const [k, value] of values().entries()) {
      const title = form.replace("@", value);
      assert.ok(!privacy().title(title).includes(value), `titulek ${i + 1} „${form}“, podoba ${k}`);
      assert.ok(publicTab({ title, url: "https://www.o2.cz/x" }).title !== title, `výběr karty ${i + 1} „${form}“, podoba ${k}`);
      // The same sentence in the text of the page. Without the word "kód" a text is read by other rules.
      if (k < 2 && i < TEXT) assert.ok(codeSpans(title).some(([a, b]) => title.slice(a, b).includes(value)), `text ${i + 1} „${form}“`);
    }
});
test("titulek: běžné názvy, roky, tarify a ceny zůstanou", () => {
  for (const title of KEEP) assert.equal(privacy().title(title), title);
});
test("titulek: všechny kopie na stránce", async () => {
  for (const form of HIDE.slice(0, 8)) {
    const code = digits(6), title = form.replace("@", code);
    const head = `<title>${title}</title><meta property="og:title" content="${title}"><script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "WebPage", name: title })}</script>`;
    const html = page(`<h1>${title}</h1><p aria-label="${title}">Další informace</p><p hidden>${title}</p>` + card(monthly(741), "Proud"), head);
    const taken = JSON.stringify((await read(html, { view: "desktop" })).snapshot);
    assert.ok(!taken.includes(code), `snímek „${form}“`);
    assert.ok(taken.includes("741 Kč"), "cena zůstává");
  }
});

// ---- a condition is read as a whole
const P = 538, Q = 594, NAME = "Modřín", NOON = "2027-03-09T10:00:00.000Z";
const faq = (q, t) => `<div class="d3-faq"><div class="d3-faq__question"><button aria-controls="ans" aria-expanded="false">Jaký je ceník?</button><div id="ans" hidden><p>${NAME} – ${q} Kč měsíčně.</p>${t}</div></div></div>`;
const CONDITIONS = [
  "Cena platí jen při odběru dvou služeb (za 415 Kč a 885 Kč).",
  "Cena platí jen při odběru služeb za tyto částky: 415 Kč a 885 Kč.",
  "Cena platí jen při odběru služeb za 415 Kč + 885 Kč.",
  "Cena platí jen při odběru internetu za 415 Kč včetně DPH a televize za 885 Kč včetně DPH.",
  "Cena platí jen při odběru služeb za 415 Kč, 885 Kč a 1 360 Kč.",
  "Cena platí jen při měsíční útratě od 730 Kč bez DPH do 1 940 Kč bez DPH.",
  "Cena platí jen při měsíční útratě nejméně 730 Kč a nejvýše 1 940 Kč.",
  "Cena platí jen při odběru služeb za 415,50 Kč a 885,50 Kč.",
  "Cena platí jen při odběru internetu (415 Kč) a televize (885 Kč).",
  "Cena platí jen při odběru služeb: internet za 415 Kč a televize za 885 Kč.",
  "Cena platí jen při odběru služeb v těchto hodnotách: 415 Kč, 885 Kč.",
  "Cena platí pouze při současném odběru dvou služeb, a to za 415 Kč a za 885 Kč.",
  "Cena platí jen při odběru internetu za 415 Kč / měsíc a televize za 885 Kč / měsíc.",
  "Cena platí jen při odběru internetu za 415 Kč měsíčně bez DPH i televize za 885 Kč měsíčně bez DPH.",
  "Cena platí jen při odběru služeb za 415 Kč; 885 Kč a 1 360 Kč.",
  "Cena platí jen při odběru služeb za 415 Kč & 885 Kč.",
  "Cena platí jen při odběru služeb za 415 Kč plus 885 Kč.",
  "Cena platí jen při odběru služeb za 415 Kč, respektive 885 Kč.",
  "Cena platí jen při odběru služeb za 415 Kč, popřípadě za 885 Kč.",
  "Cena platí jen při odběru jak internetu za 415 Kč, tak televize za 885 Kč.",
  "Cena platí jen pro zákazníky s odběrem internetu za 415 Kč a televize za 885 Kč.",
  "Cena platí jen, pokud odebíráte internet za 415 Kč a televizi za 885 Kč.",
  "Podmínkou je odběr internetu za 415 Kč a televize za 885 Kč.",
  "Podmínkou ceny je měsíční útrata (bez DPH) 730 Kč až 1 940 Kč.",
  "Cena platí jen při útratě v rozmezí 730 Kč bez DPH až 1 940 Kč bez DPH měsíčně.",
  "Cena platí jen při měsíční útratě vyšší než 730 Kč (bez DPH), ale nižší než 1 940 Kč (bez DPH).",
  "Cena platí jen při odběru služeb [415 Kč + 885 Kč].",
  "Cena platí jen při nákupu dvou zařízení – za 415 Kč a 885 Kč.",
  "Cena platí jen při odběru služeb za částky 415 Kč a 885 Kč.",
  "Cena platí výhradně při odběru služeb v celkové hodnotě 415 Kč + 885 Kč.",
  "Cena platí jen při odběru internetu za 415 Kč a k tomu televize za 885 Kč.",
];
const PRICES = [
  "Internet za 415 Kč a televize za 885 Kč.",
  "Internet stojí 415 Kč a televize 885 Kč.",
  "Při odběru obou služeb zaplatíte 415 Kč a 885 Kč.",
  "Cena platí jen při odběru dvou služeb, jinak zaplatíte 885 Kč.",
  "Cena platí jen při odběru dvou služeb: 538 Kč měsíčně.",
  "Cena platí jen při odběru dvou služeb – 538 Kč měsíčně.",
  "Cena při odběru služeb: 415 Kč + 885 Kč.",
  "Platí jen online: 415 Kč a 885 Kč.",
  "Cena 415 Kč platí jen při odběru televize.",
  "Při odběru internetu a televize získáte slevu 200 Kč.",
  "Cena platí jen při odběru televize a sleva činí 200 Kč.",
  "Tarif 538 Kč platí jen při odběru televize, bez ní stojí 885 Kč.",
  "Cena platí jen při odběru televize, bez odběru platíte 885 Kč.",
  "Při útratě nad 1 000 Kč, 538 Kč měsíčně.",
  "Cena platí jen při odběru televize, potom je 538 Kč.",
  "Cena platí jen při odběru televize a je 538 Kč.",
  "Cena platí jen při odběru televize. Internet 415 Kč a televize 885 Kč.",
  "Cena platí jen při odběru služeb a aktivace vyjde na 415 Kč.",
  "Cena platí jen při objednávce online a doprava je za 99 Kč.",
  "Cena platí jen při odběru televize a ušetříte 300 Kč.",
];
test("částky podmínky", () => {
  for (const t of CONDITIONS) {
    assert.ok(onlyMeasures(t), t);
    assert.equal(useIn(t), t, "celá věta je podmínka: " + t);
    assert.equal(offerText(t), "", t);
  }
});
test("opačně: skutečná cena, úspora a jiná platba podmínkou nejsou", () => {
  for (const t of PRICES) assert.ok(!onlyMeasures(t), t);
});

const changed = (t) => t.replace("885", "895").replace("1 940", "1 960");
const FORMS = [
  (t) => card(monthly(P) + `<p>${t}</p>`, NAME),
  (t) => card(monthly(P).replace("s DPH", "s DPH. " + t), NAME),
  (t) => card(monthly(P).replace("s DPH", `s DPH</p><p>${t}</p><p>`), NAME),
  (t) => card(monthly(P) + `<p>${t.replace("platí", "pla<em>tí</em>").replace(/(\d)(\d+)/g, "$1<span>$2</span>")}</p>`, NAME),
  (t) => card(monthly(P) + `<p>${t.replace(/(\d[\d ,]*) Kč/g, "<strong>$1&nbsp;Kč</strong>")}</p>`, NAME),
];
async function look(cardHtml, right, q, source, text = right, view = "desktop") {
  const taken = { ...(await snapshot(cardHtml + (source === "faq" ? faq(q, right) : ""), source === "faq" ? "" : ld(NAME, offer("měsíčně", q, text ? { description: text } : {})), view)), time: NOON };
  const report = analyze(taken, NOON);
  consistent(assert, report);
  const items = buildData(taken, report).sections.prices.items.filter((x) => x.current);
  return { prices: items.map((x) => Number(x.amount)), got: [...new Set(said(report, P, source)?.verdicts.map(([s]) => s))].join("+") || "UNKNOWN", state: items[0]?.verdict.state, reason: items[0]?.verdict.explanation ?? "" };
}
CONDITIONS.forEach((t, i) =>
  test("karta: " + t, async () => {
    const form = FORMS[i % FORMS.length], view = VIEWS[i % 2];
    for (const source of ["structured", "faq"]) {
      const right = (x) => (source === "faq" ? `<p>${x}</p>` : x);
      for (const [q, want] of [[P, "PASS"], [Q, "FAIL"]]) {
        const r = await look(form(t), right(t), q, source, t, view);
        assert.deepEqual([r.prices, r.got], [[P], want], `${source} ${q}`);
      }
      const r = await look(form(t), right(changed(t)), P, source, changed(t), view);
      assert.deepEqual([r.prices, r.got], [[P], "UNKNOWN"], source + " jiná částka");
      assert.match(r.reason, /karta uvádí jinou/, source);
      assert.ok(!/neuvádí/.test(r.reason), r.reason);
    }
  }),
);
test("daň částky v podmínce rozhoduje", async () => {
  const t = "Cena platí jen při měsíční útratě od 730 Kč bez DPH do 1 940 Kč bez DPH.", other = t.replaceAll("bez DPH", "včetně DPH");
  for (const source of ["structured", "faq"]) {
    const r = await look(FORMS[0](t), source === "faq" ? `<p>${other}</p>` : other, P, source, other);
    assert.deepEqual([r.prices, r.got], [[P], "UNKNOWN"], source);
  }
});

const WHEN = "Cena platí jen při ";
test("jiný význam se nepovažuje za stejnou podmínku", () => {
  for (const [a, b] of [["odběru internetu za 415 Kč a televize za 885 Kč.","odběru internetu za 885 Kč a televize za 415 Kč."],
["odběru internetu (415 Kč) a televize (885 Kč).","odběru internetu (885 Kč) a televize (415 Kč)."],
["měsíční útratě nejméně 730 Kč a nejvýše 1 940 Kč.","měsíční útratě nejvýše 730 Kč a nejméně 1 940 Kč."],
["útratě nad 730 Kč.","útratě pod 730 Kč."],["odběru dvou služeb za 415 Kč a 885 Kč.","odběru tří služeb za 415 Kč a 885 Kč."],
["měsíční útratě 730 Kč.","roční útratě 730 Kč."],["útratě 730 Kč měsíčně.","útratě 730 Kč ročně."],["odběru služeb za 415 Kč + 885 Kč.","odběru služeb za 415 Kč nebo 885 Kč."],
["odběru služeb za 415 Kč, respektive 885 Kč.","odběru služeb za 415 Kč a 885 Kč."],["útratě vyšší než 730 Kč.","útratě nižší než 730 Kč."],["útratě od 730 Kč bez DPH.","útratě od 730 Kč."],
["odběru služeb za 415 Kč až 885 Kč.","odběru služeb za 415 Kč a 885 Kč."],["odběru služeb za 415 Kč / 885 Kč.","odběru služeb za 415 Kč a 885 Kč."],["odběru služeb za 415 Kč − 885 Kč.","odběru služeb za 415 Kč a 885 Kč."],
["odběru internetu za 415 Kč bez DPH a televize za 885 Kč.","odběru internetu za 415 Kč a televize za 885 Kč bez DPH."],["odběru služeb do 885 Kč.","odběru služeb od 885 Kč."],["odběru služeb za 415 €.","odběru služeb za 415 Kč."],
["odběru internetu nebo televize za 885 Kč.","odběru internetu a televize za 885 Kč."],["odběru služeb za 415,50 Kč.","odběru služeb za 415,05 Kč."],["minimálním odběru 415 Kč.","maximálním odběru 415 Kč."],["útratě alespoň 730 Kč.","útratě maximálně 730 Kč."]]) assert.ok(!sameCondition(WHEN + a, WHEN + b), `${a} × ${b}`);
  for (const [a, b] of [["odběru služeb za 415 Kč + 885 Kč.","odběru služeb za 415 Kč a 885 Kč."],["odběru služeb za 415 Kč a 885 Kč.","odběru služeb za 885 Kč a 415 Kč."],["odběru služeb (za 415 Kč a 885 Kč).","odběru služeb za 415 Kč a 885 Kč."],["odběru služeb za 415 Kč, 885 Kč a 1 360 Kč.","odběru služeb za 415 Kč, 885 Kč, 1 360 Kč."],["odběru služeb za 415,- Kč.","odběru služeb za 415 Kč."],["odběru služeb za 1360 Kč.","odběru služeb za 1 360 Kč."]]) assert.ok(sameCondition(WHEN + a, WHEN + b), `${a} = ${b}`);
});

// ---- a list in HTML finishes the condition
const only = "Cena platí jen při odběru ";
const LISTS = {
  "odrážky za odstavcem": (b) => `<p>${only}těchto služeb:</p><ul><li>internet za 415 Kč</li><li>televize za ${b} Kč</li></ul>`,
  "jen částky": (b) => `<p>${only}služeb za tyto částky:</p><ul><li>415 Kč</li><li>${b} Kč</li></ul>`,
  "v jednom bloku": (b) => `<div>${only}<ul><li>internetu za 415 Kč</li><li>televize za ${b} Kč</li></ul></div>`.replace("odběru <ul>", "odběru:<ul>"),
  "číslovaný": (b) => `<p>Podmínkou ceny je odběr:</p><ol><li>internetu za 415 Kč,</li><li>televize za ${b} Kč.</li></ol>`,
  "zalomené řádky": (b) => `<p>${only}služeb:<br>internet za 415 Kč<br>televize za ${b} Kč</p>`,
  "zalomení ve větě": (b) => `<p>${only}služeb za<br>415 Kč a<br>${b} Kč.</p>`,
  "horní indexy": (b) => `<p>${only}služeb (za 415&nbsp;Kč<sup>1</sup> a ${b}&nbsp;Kč<sup>2</sup>).</p>`,
};
const flat = (html) => html.replace(/<\/li><li>/g, ", ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").replace(",,", ",").trim();
for (const [name, make] of Object.entries(LISTS))
  test("seznam: " + name, async () => {
    for (const source of ["structured", "faq"]) {
      for (const [q, want] of [[P, "PASS"], [Q, "FAIL"]]) {
        const r = await look(card(monthly(P) + make(885), NAME), make(885), q, source, flat(make(885)));
        assert.deepEqual([r.prices, r.got], [[P], want], `${source} ${q}`);
      }
      const r = await look(card(monthly(P) + make(885), NAME), make(895), P, source, flat(make(895)));
      assert.deepEqual([r.prices, r.got], [[P], "UNKNOWN"], source + " jiná položka");
      assert.match(r.reason, /karta uvádí jinou/, source);
    }
  });
test("opačně: dvě skutečné ceny zůstanou dvě", async () => {
  const two = card(monthly(P) + monthly(885).replace("samostatně", "s televizí"), NAME);
  assert.deepEqual((await look(two, "", P, "faq")).prices, [P, 885]);
});

// ---- three different reasons
test("důvod: zdroj podmínku neuvádí, uvádí jinou, nebo ji AXO nepřiřadilo", async () => {
  const t = only + "služeb za 415 Kč a 885 Kč.", p = (x) => (x ? `<p>${x}</p>` : "");
  for (const source of ["structured", "faq"]) {
    const ask = (left, right) => look(card(monthly(P) + p(left), NAME), source === "faq" ? p(right) : right, P, source, right);
    assert.match((await ask(t, "")).reason, /(?:odpověď ji|deklarace to) neuvádí/, source);
    assert.match((await ask("", t)).reason, /karta (?:ji|to) neuvádí/, source);
    const other = await ask(t, "Cena platí jen pro studenty.");
    assert.match(other.reason, /karta uvádí jinou (?:podmínku )?\(„Cena platí jen při odběru/, source);
    assert.equal(other.state, "unverified");
  }
  // The same sentence stands in the answer behind the price of something else.
  const far = await look(card(monthly(P) + p("Cena platí jen při odběru televize. Bez televize 885 Kč měsíčně."), NAME), p("Cena platí jen při odběru televize. Bez televize 885 Kč měsíčně."), P, "faq");
  assert.ok(!/neuvádí/.test(far.reason), far.reason);
});
