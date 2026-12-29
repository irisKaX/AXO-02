// 01 · P0. An invented value that a sentence assigns to a password never leaves
// the page: not in any copy, not split across elements, not in a verdict.
import assert from "node:assert/strict";
import { test } from "node:test";
import { card, box, current, data, open, page, read, VIEWS } from "./lib.mjs";
import { privacy } from "../../src/collector/privacy.js";

const VALUES = ["Tajnyxylomer", "Bezpecnyxylomer", "xylomer", "Tajny-xylomer", "Dlouhyxylomer", "vxylomer", "povinnexylomer", "platnyxylomerkod", "Xylomer tarif"];
export const SENTENCES = `Heslo je #|Heslo je #.|Vaše heslo je „#“.|Heslo–#|Heslo—#|Heslo – #|Heslo - #|Heslo-#|Heslo zní #|Heslo bude #|Heslem je #
Heslo máte #|Přihlaste se heslem #|Přihlaste se heslem # a změňte si ho.|Přihlaste se do aplikace jménem jan a heslem #.|Zadejte heslo #|Zadejte heslo „#“
Pro přihlášení použijte heslo #, potom ho změňte.|Heslo #|Heslo „#“|Heslo (#)|Heslo bylo nastaveno na #.|Heslo jsme vám změnili na #|Jako heslo použijte #
# je vaše heslo|Heslo je vždy #|Heslo je jen #|Heslo je tajné #|Heslo je na #|Heslo: #|Heslo: # zadejte při přihlášení do aplikace
Heslo: #, použijte ho při přihlášení do aplikace Moje O2 a potom si ho změňte v nastavení.|Heslo, které jste dostali, je #|Heslo z dopisu je #
Login jan, heslo #|Your password is #|Use password # to log in|Password set to #|Heslo je Dlouhé #|Přístupový kód je #|Bezpečnostní kód – #|HESLO JE #
Zapomenuté heslo: # zadejte|Vaše nové heslo do samoobsluhy Moje O2 je #|Heslo je teď #|Heslo: Vaše nové heslo je #.|Heslo je uvedeno jako #`.split(/[|\n]/);
const PUBLIC = `Heslo je povinné|Heslo je tajné|Heslo je uvedeno ve smlouvě|Heslo je na štítku modemu|Heslo – jak ho změnit|Zapomenuté heslo – obnovení přístupu
Heslo je zasláno e-mailem|Heslo roku je svoboda|Password is required|Kód - 199 Kč|PIN - 1234 Kč|Token je platný 30 dní|Heslo není nutné|Heslo je 8místné
Heslo je dlouhé 12 znaků|Zadejte heslo a klikněte na tlačítko Přihlásit.|Přihlaste se heslem do Moje O2.|Vyhráváme pod heslem Rychle a levně|Zadejte ověřovací kód z SMS
Heslo je možné změnit v aplikaci Moje O2.|Zapomněli jste heslo? Obnovte ho v aplikaci.|Zadejte uživatelské jméno a heslo.|Heslo si můžete změnit na webu.
Heslo musí mít alespoň 8 znaků a jednu číslici.|Přihlaste se jménem a heslem, které jste dostali e-mailem.|Heslo najdete na zadní straně modemu.
Zadejte heslo k Wi-Fi|Heslo k e-mailu změníte v nastavení účtu|Bez hesla se nepřihlásíte. Tarif Komfort 199 Kč|Heslo nikomu nesdělujte. Cena 317 Kč
Přihlášení heslem nebo přes SMS|Použijte kód LETO25 a získejte slevu 200 Kč|Změna hesla je zdarma|S heslem se přihlásíte i do O2 TV`.split(/[|\n]/);

const sealed = (text) => {
  const d = { blocks: [], links: [], meta: [{ value: text }], rows: [{ text }] };
  privacy().seal(d);
  return d;
};
test("01-a every phrasing with every value is hidden", () => {
  const leaks = SENTENCES.flatMap((s) => VALUES.map((v) => s.replace("#", v))).filter((s) => /xylomer/i.test(JSON.stringify(sealed(s))));
  assert.deepEqual(leaks, []);
});
test("01-b instructions about passwords and offers stay word for word", () => {
  for (const s of PUBLIC) {
    const d = sealed(s);
    assert.deepEqual([d.meta[0].value, d.rows[0].text], [s, s]);
  }
});

// Every way a page can spread one sentence over nodes.
const V = "Tajnyxylomer";
const SPLITS = {
  "one text": (s) => `<p>${s.replace("#", V)}</p>`,
  "value in bold": (s) => `<p>${s.replace("#", `<b>${V}</b>`)}</p>`,
  "value in two elements": (s) => `<p>${s.replace("#", "Tajny<b>xylo</b><i>mer</i>")}</p>`,
  "value with a soft break": (s) => `<p>${s.replace("#", "Tajny<wbr>xylomer")}</p>`,
  "value in nested spans": (s) => `<p>${s.replace("#", "<span><span>Taj</span></span>nyxy<span>lomer</span>")}</p>`,
  "every word its own element": (s) => `<p>${s.replace("#", V).split(" ").map((w) => `<span>${w}</span>`).join(" ")}</p>`,
  "after a line break": (s) => `<p>${s.replace(" #", `<br>${V}`).replace("#", V)}</p>`,
  "source wrapped": (s) => `<p>${s.replace("#", V).replaceAll(" ", "\n    ")}</p>`,
  "hard spaces": (s) => `<p>${s.replace("#", V).replaceAll(" ", "&nbsp;")}</p>`,
  "list item, cell and heading": (s) => `<ul><li>${s.replace("#", V)}</li></ul><table><tr><td>${s.replace("#", V)}</td></tr></table><h2>${s.replace("#", V)}</h2>`,
};
const CASES = SENTENCES.filter((s) => s !== "Heslo: # zadejte při přihlášení do aplikace" || true);
const clean = ({ snapshot, report }, id) => {
  const text = JSON.stringify([snapshot, report]);
  assert.ok(!/xylo|lomer/i.test(text), id + ": " + text.match(/.{0,80}(?:xylo|lomer).{0,40}/i)?.[0]);
};
for (const [name, split] of Object.entries(SPLITS))
  test(`01-c ${name}: no part of the value in the snapshot or the report, the price stays`, async () => {
    // One sentence per page: a value learnt from one must not hide another one.
    const bad = [];
    for (const s of CASES) {
      const r = await read(page(card(box("317 Kč / měsíc")) + split(s)));
      try {
        clean(r, s);
        assert.deepEqual(current(r.report), [317]);
      } catch (error) {
        bad.push(s + " · " + error.message.split("\n")[0]);
      }
    }
    assert.deepEqual(bad, []);
  });

const PAIRS = [
  `<div>Heslo je</div><div>${V}</div>`,
  `<p>Vaše heslo je</p><p><b>${V}</b></p>`,
  `<div><span>Heslo je </span><div>${V}</div></div>`,
  `<div><p>Heslo</p><p>${V}</p></div>`,
  `<dl><dt>Heslo</dt><dd>${V}</dd></dl>`,
  `<table><tr><td>Heslo je</td><td>${V}</td></tr></table>`,
  `<div><div>Heslo –</div><div>${V}</div></div>`,
  `<label>Heslo</label><div>${V}</div>`,
  `<div style="display:flex"><span>Heslo</span><span>${V}</span></div>`,
  `<details><summary>Heslo</summary><p>${V}</p></details>`,
  `<h3>Heslo</h3><p>${V}</p>`,
];
test("01-d label and value in separate blocks", async () => {
  const bad = [];
  for (const body of PAIRS) {
    const r = await read(page(card(box("317 Kč / měsíc")) + `<section>${body}</section>`));
    try {
      clean(r, body);
      assert.deepEqual(current(r.report), [317]);
    } catch (error) {
      bad.push(error.message.split("\n")[0]);
    }
  }
  assert.deepEqual(bad, []);
});
for (const view of VIEWS)
  test(`01-e metadata, structured data, alt, links and attributes, ${view}`, async () => {
    const bad = [];
    for (const s of CASES) {
      const text = s.replace("#", V);
      const attr = text.replaceAll('"', "&quot;");
      const head =
        `<meta name="description" content="${attr}"><meta property="og:title" content="${attr}">` +
        data(["Jantar", 317, { description: text }]) +
        `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [{ "@type": "Question", name: "Heslo", acceptedAnswer: { "@type": "Answer", text: `<p>${text}</p>` } }] })}</script>`;
      const r = await read(
        page(card(box("317 Kč / měsíc")) + `<img alt="${attr}" src="/a.png"><a href="/x" title="${attr}" aria-label="${attr}">Detail</a><figure aria-label="${attr}"></figure>`, head),
        { view },
      );
      try {
        clean(r, s);
        assert.deepEqual(current(r.report), [317]);
      } catch (error) {
        bad.push(error.message.split("\n")[0]);
      }
    }
    assert.deepEqual(bad, []);
  });
test("01-f public sentences keep their words and prices on the page", async () => {
  const r = await read(page(card(box("317 Kč / měsíc")) + PUBLIC.map((s) => `<p>${s}</p>`).join("")));
  const texts = new Set(r.snapshot.visible.map((x) => x.value));
  assert.deepEqual(PUBLIC.filter((s) => !texts.has(s)), []);
  assert.equal(r.snapshot.redaction.applied, false);
});
