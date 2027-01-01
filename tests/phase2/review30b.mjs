// The findings of the second round of Issue #30 as regression tests: conditions of use beside a price,
// the ends of sentences, ranges of spending, the reason of "Bez závěru" and login codes in a title.
// Every name, amount and code is made up here and differs from the ones of the review.
//   AXO_ANALYZER=git:cbabbc2 node --test tests/phase2/review30b.mjs   the Analyzer before the repair
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { browser, page, read } from "../issue13/lib.mjs";
import { analyze, card, consistent, ld, monthly, offer, said, snapshot, VIEWS } from "../issue14/lib.mjs";
import { sentencesOf } from "../../src/analyzer/sentences.js";
import { labelOf, offerText, onlyMeasures } from "../../src/analyzer/thresholds.js";
import { privacy } from "../../src/collector/privacy.js";
import { buildData } from "../../src/inspector/model.js";
import { publicTab } from "../../src/inspector/index.js";

after(() => browser.close());
const P = 538, Q = 594, NAME = "Modřín", NEXT = "Jasan", NOON = "2027-03-09T10:00:00.000Z";
const faq = (q, t) => `<div class="d3-faq"><div class="d3-faq__question"><button aria-controls="ans" aria-expanded="false">Jaký je ceník?</button><div id="ans" hidden><p>${NAME} – ${q} Kč měsíčně.</p><p>${t}</p></div></div></div>`;
const only = "Cena platí jen ";

/** Where the sentence may stand on a card. */
const FORMS = {
  "pod cenou": (t) => card(monthly(P) + `<p>${t}</p>`, NAME),
  "v popisku": (t) => card(monthly(P).replace("s DPH", "s DPH. " + t), NAME),
  "před popiskem": (t) => card(monthly(P).replace("s DPH", `s DPH</p><p>${t}</p><p>`), NAME),
  "samotný popisek": (t) => card(monthly(P).replace("samostatně s DPH", t || "samostatně"), NAME),
  "v seznamu": (t) => card(monthly(P) + `<ul><li>${t}</li><li>Neomezené volání</li></ul>`, NAME),
  "nad cenou": (t) => card(`<p>${t}</p>` + monthly(P), NAME),
  "odstavce": (t) => card(monthly(P) + t.split(/(?<=[.!]) (?=C)/).map((x) => `<p>${x}</p>`).join(""), NAME),
  "zalomení": (t) => card(monthly(P) + `<p>${t.replace(/(?<=[.!]) (?=C)/, "<br>")}</p>`, NAME),
  "zvýrazněné částky": (t) => card(monthly(P) + `<p>${t.replace(/(\d[\d ,]*) Kč/g, "<strong>$1&nbsp;Kč</strong>")}</p>`, NAME),
  "vedle skutečné ceny": (t) => card(monthly(P) + `<p>${t}</p>`, NAME) + card(monthly(945), NEXT),
};
const forms = Object.keys(FORMS);
async function look(left, right, q, source, form, view = "desktop") {
  const html = FORMS[form](left) + (source === "faq" ? faq(q, right) : "");
  const taken = await snapshot(html, source === "faq" ? "" : ld(NAME, offer("měsíčně", q, right ? { description: right } : {})), view);
  const report = analyze(taken, NOON);
  consistent(assert, report);
  const seen = report.visiblePrices.filter((v) => v.current);
  return {
    report, taken,
    main: seen.filter((v) => v.product.name !== NEXT).map((v) => Number(v.amount)),
    next: seen.filter((v) => v.product.name === NEXT).map((v) => Number(v.amount)),
    got: [...new Set(said(report, P, source)?.verdicts.map(([s]) => s))].join("+") || "UNKNOWN",
  };
}

// ---- one condition on both sides: the price stays, both verdicts are possible
const SAME = [
  // the customer brings something
  only + "s kupóny LIPA-5 a DUB-71.", only + "s kupónem LIPA-5.", only + "s vouchery LIPA5 a DUB71.", only + "po zadání kupónu LIPA5.",
  only + "při použití slevového kupónu LIPA5.", "Nabídka platí výhradně s dárkovým poukazem LIPA5.", "Sleva platí jen s kupónem LIPA5.", only + "s kupónem v hodnotě 300 Kč.",
  // a code with a digit at the end of the sentence and amounts behind it
  only + "s kódem BUK7. " + only + "při odběru služeb za 410 Kč a 870 Kč.", only + "s kódem 778899. " + only + "při útratě nad 870 Kč.",
  only + "s kódem BUK7! " + only + "při útratě nad 870 Kč.", only + "s kódem „BUK7“. " + only + "při odběru služeb za 410 Kč a 870 Kč.",
  only + "při odběru služeb za 410 Kč a 870 Kč. " + only + "s kódem BUK7.",
  // ranges
  only + "při útratě od 410 Kč.", only + "při útratě do 870 Kč.", only + "při útratě od 410 Kč do 870 Kč.", only + "při měsíční útratě mezi 410 Kč a 870 Kč.",
  only + "při útratě v rozmezí 410 až 870 Kč.", only + "při útratě 410–870 Kč.", only + "při útratě od 410,50 Kč do 870,90 Kč.", only + "při útratě min. 410 Kč.",
  "Cena platí, pokud měsíčně utratíte alespoň 410 Kč.", "Podmínkou ceny je minimální útrata 410 Kč.", only + "s kupóny LIPA-5 a DUB-71 při útratě od 410 Kč do 870 Kč.",
  // a date or an ordinal in front
  only + "do 31. 12. 2027. " + only + "při odběru služeb za 410 Kč a 870 Kč.", only + "do 31. 12. 2027. " + only + "s kupónem LIPA5.",
  only + "pro 2. SIM kartu. " + only + "při útratě od 410 Kč do 870 Kč.",
];
// Every sentence in four places of ten, so that every place meets every kind of sentence.
SAME.forEach((text, i) =>
  test(`stejná podmínka: ${text}`, async () => {
    for (const k of [0, 3, 6, 9]) {
      const form = forms[(i + k) % forms.length], view = VIEWS[(i + k) % 2];
      for (const source of ["structured", "faq"])
        for (const [q, want] of [[P, "PASS"], [Q, "FAIL"]]) {
          const { main, next, got } = await look(text, text, q, source, form, view);
          const at = `${form}, ${source}, ${q}`;
          assert.deepEqual(main, [P], "jediná hlavní cena: " + at);
          assert.deepEqual(next, form === "vedle skutečné ceny" ? [945] : [], "sousední cena: " + at);
          assert.equal(got, want, at);
        }
    }
  }),
);

// ---- two different conditions: the price stays and nobody decides
const OTHER = [
  ["s kupóny LIPA-5 a DUB-71.", "s kupóny LIPA-5 a DUB-17."], ["s kupónem v hodnotě 300 Kč.", "s kupónem v hodnotě 400 Kč."],
  ["s kupónem LIPA-5.", ""], ["", "s kupónem LIPA-5."],
  ["při útratě od 410 Kč do 870 Kč.", "při útratě od 410 Kč do 880 Kč."], ["při útratě od 410 Kč.", "při útratě do 410 Kč."],
  ["při útratě od 410 Kč do 870 Kč.", ""], ["", "při útratě od 410 Kč do 870 Kč."],
  ["při odběru služeb za 410,50 Kč a 870,90 Kč.", "při odběru služeb za 410,50 Kč a 870,80 Kč."],
  ["s kupóny LIPA-5 a DUB-71 při útratě od 410 Kč do 870 Kč.", "s kupóny LIPA-5 a DUB-71 při útratě od 410 Kč do 880 Kč."],
].map((pair) => pair.map((t) => t && only + t));
OTHER.forEach(([left, right], i) =>
  test(`jiná podmínka: ${left || "nic"} × ${right || "nic"}`, async () => {
    for (const k of [0, 5]) for (const source of ["structured", "faq"]) for (const q of [P, Q]) {
      const form = forms[(i + k) % forms.length];
      const { report, taken, main, got } = await look(left, right, q, source, form, VIEWS[k % 2]);
      assert.deepEqual(main, [P], form);
      assert.equal(got, "UNKNOWN", `${form}, ${source}, ${q}`);
      // The reason is true in the overview and in the detail: the other source was read.
      const { verdict } = buildData({ ...taken, time: NOON }, report).sections.prices.items.find((p) => p.current && Number(p.amount) === P);
      assert.equal(verdict.state, "unverified");
      assert.ok(verdict.explanation?.length > 20, "chybí důvod");
      assert.notEqual(verdict.reasonCode, "NO_DECLARED_OFFER", `${source}: ${verdict.explanation}`);
    }
  }),
);

test("důvod: nabídka opravdu chybí, nebo je a nejde přiřadit", async () => {
  const reason = async (head) => {
    const taken = await snapshot(card(monthly(P), NAME), head, "desktop");
    return buildData({ ...taken, time: NOON }, analyze(taken, NOON)).sections.prices.items.find((p) => p.current).verdict;
  };
  assert.equal((await reason("")).reasonCode, "NO_DECLARED_OFFER");
  assert.notEqual((await reason(ld("Borovice", offer("měsíčně", P)))).reasonCode, "NO_DECLARED_OFFER");
  assert.equal((await reason(ld(NAME, offer("měsíčně", P)))).state, "match");
});

// ---- savings and real prices are not conditions
test("skutečná úspora zůstává úsporou a skutečná cena cenou", async () => {
  const roles = async (html) => analyze(await snapshot(html, "", "desktop"), NOON).visiblePrices.map((v) => [Number(v.amount), v.role, v.current]);
  for (const text of ["Ušetříte 120 Kč měsíčně.", "S kupónem ušetříte 120 Kč.", "Sleva 120 Kč."]) {
    const found = await roles(card(monthly(P) + `<p>${text}</p>`, NAME));
    assert.deepEqual(found.filter(([, , current]) => current).map(([a]) => a), [P], text);
  }
  for (const text of ["Při objednávce online za 299 Kč", "Cena s kupónem 538 Kč", "Internet za 410 Kč a 870 Kč"]) assert.equal(onlyMeasures(text), false, text);
  for (const text of ["Ušetříte 120 Kč", "Kupón 300 Kč na první nákup", "Aktivace za 99 Kč"]) assert.match(offerText(text), /\d/, text);
});

// ---- where a sentence ends
test("konce vět", () => {
  for (const [text, count] of [
    ["Platí s kódem BUK7. Cena je stálá.", 2], ["Platí s kódem č. 778899. Cena je stálá.", 2], ["Platí do 31. 12. Cena je stálá.", 2], ["Platí do 31. 12. 2027. Cena je stálá.", 2],
    ["Platí od 1. února 2027.", 1], ["Od 7. měsíce platíte více.", 1], ["Pro 2. SIM kartu.", 1], ["Cena 410,50 Kč. Jiná věta.", 2], ["Při útratě min. 410 Kč.", 1],
    ["Služby za 410 Kč\na 870 Kč", 1], ["První řádek\nDruhý řádek", 2], ["Kód LETO!B platí.", 1],
  ]) assert.equal(sentencesOf(text).length, count, JSON.stringify(sentencesOf(text).map((s) => s.text)));
  assert.equal(typeof labelOf, "function");
});

// ---- login codes in the title
const six = () => String(Math.floor(1e5 + Math.random() * 9e5)).replace(/^(19|20)/, "31");
const TELLING = [
  (k) => `Přihlašovací kód je ${k}`, (k) => `Přihlašovací kód: ${k}`, (k) => `Váš jednorázový kód je ${k}`, (k) => `${k} je váš přihlašovací kód`, (k) => `${k} – ověřovací kód O2`,
  (k) => `Kód pro přihlášení ${k}`, (k) => `Kód z SMS: ${k}`, (k) => `Ověřovací kód (platí 5 minut): ${k.match(/../g).join("-")}`, (k) => `Přihlašovacím kódem ${k} se přihlásíte`,
  (k) => `PŘIHLAŠOVACÍ KÓD: ${k}`, (k) => `G-${k} is your verification code`, (k) => `One-time code ${k}`, (k) => `Váš kód pro vstup do Moje O2 je ${k}`, (k) => `Jednorázové heslo ${k} | O2`,
];
const ORDINARY = [
  "O₂ Internet a televize od 349 Kč", "Tarify 5G a 40 GB pro rodinu", "iPhone 15 Pro 256GB | O2", "PlayStation5 Slim", "Jak změnit heslo k Wi-Fi | O2", "Zapomenuté heslo – Moje O2", "PIN a PUK – kde je najdu?",
  "Slevový kód LETO10 | O2", "Přihlašovací kód – jak ho získat", "Ověřovací kód – co dělat, když nepřijde", "Jak funguje ověřovací kód?", "Ověřovací kód nedorazil – O2 podpora", "Kód produktu: 12345", "Modem HS8145V5 | O2",
  "Přihlášení | Moje O2", "Aktivační kód eSIM | O2", "Volací kódy zemí 2027",
];
const readable = (text, key) => text.replace(/[\s-]/gu, "").includes(key);
test("kód v titulku: karta, snímek i všechny kopie na stránce", async () => {
  for (const [i, make] of TELLING.entries()) {
    const key = six(), title = make(key), form = `podoba ${i + 1}`;
    // The code itself never gets into a message of a failed test.
    assert.ok(!readable(privacy().title(title), key), form + ": titulek");
    assert.ok(!readable(JSON.stringify(publicTab({ url: "https://www.o2.cz/x", title })), key), form + ": karta");
    if (i % 2) continue;
    const head = `<title>${title}</title><meta property="og:title" content="${title}"><meta name="twitter:title" content="${title}">`;
    const html = page(`<h1>${title}</h1><p hidden>${title}</p><button aria-label="${title}">x</button>` + card(monthly(P), NAME), head);
    const taken = (await read(html, { view: "desktop" })).snapshot;
    const report = analyze(taken, NOON);
    for (const [name, value] of Object.entries({ snímek: taken, zpráva: report, rozhraní: buildData({ ...taken, time: NOON }, report) }))
      assert.ok(!readable(JSON.stringify(value), key), `${form}: ${name}`);
  }
});
test("běžný titulek zůstane čitelný", () => {
  for (const title of ORDINARY) {
    assert.equal(privacy().title(title), title);
    assert.equal(publicTab({ url: "https://www.o2.cz/x", title }).title, title);
  }
});
