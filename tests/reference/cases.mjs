// Minimal offline pages. The element nesting and class names that lead to the
// observed result follow the live O₂ markup. All texts are our own.
//   origin "observed"  = the structure was seen on a live page on 2026-12-29
//   origin "synthetic" = a deliberate change that was not seen live
// `expected` says what is true for a reader, not what AXO returns today.

const esc = (text) => String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;");
const box = ({ old = "", price, label }) =>
  `<div class="d3-tariff__price-comparison__box"><s class="d3-tariff__price-comparison__box__old-price">${old}</s><strong>${price}</strong><div class="d3-text"><p>${label}</p></div></div>`;
const boxes = (list, legal = "") =>
  `<div class="d3-tariff__price d3-tariff__price-container"><div class="d3-tariff__price-comparison">${list.map(box).join("")}</div>${legal ? `<div class="d3-tariff__price-comparison__legal">${legal}</div>` : ""}</div>`;
const block = (inner) => `<div class="d3-tariff__price"><div class="d3-tariff__price-block">${inner}</div></div>`;
const counter = (value, animated = true, noun = "Televizních kanálů") =>
  `<div class="d3-tariff__feature__item"><span class="d3-tariff__feature__item__number${animated ? " d3-show--number" : ""}">${value}</span>\n<span class="d3-tariff__feature__item__title">${noun}</span></div>`;
const card = (title, ...parts) =>
  `<div class="d3-tariff" role="listitem"><div class="d3-tariff__row"><h3 class="d3-tariff__title">${title}</h3>${parts.join("")}</div></div>`;
const product = (name, { description, properties = [], offers = [] } = {}) => ({
  "@type": "Product",
  name,
  ...(description ? { description } : {}),
  additionalProperty: properties.map(([key, value]) => ({ "@type": "PropertyValue", name: key, value })),
  offers: offers.map(([label, price, more]) => ({ "@type": "Offer", name: label, price: String(price), priceCurrency: "CZK", ...more })),
});
const html = (h1, body, products) => `<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>${esc(h1)}</title>
<meta name="description" content="Zkušební stránka"><style>body{margin:0;font:16px sans-serif}.d3-tariff{padding:8px;max-width:360px}[hidden]{display:none}</style>
<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "ProductGroup", name: "Tarify", hasVariant: products }).replaceAll("<", "\\u003c")}</script>
</head><body><main><h1>${esc(h1)}</h1>${body}</main></body></html>`;

const all = [];
/** items: { html card name, SD name, claims } */
function add(id, finding, origin, title, page, products, claims) {
  all.push({
    page: id, finding, origin, title, html: page,
    products: new Map(products.map((p) => [p.id, { cardText: p.html, ...p }])),
    claims: claims.map((claim) => ({ difficulty: "direct", ...claim, id: `${id}.${claim.id}` })),
  });
}
const amount = (id, productId, text, value, offer, sdValue, expected, reason) => ({
  id, kind: "amount", product: productId, html: { text, value: String(value), unit: "CZK" },
  sd: { offer, field: "price", value: String(sdValue) }, expected, reason,
});
const property = (id, productId, key, text, value, sdText, sdValue, expected, reason) => ({
  id, kind: "property", key, product: productId, html: { text, value: String(value) },
  sd: { field: "additionalProperty", text: sdText, value: String(sdValue) }, expected, reason,
});
const period = (id, productId, text, offer, sdText, expected, reason) => ({
  id, kind: "period", product: productId, html: { text }, sd: { offer, field: "name", text: sdText }, expected, reason,
});
const conditions = (id, productId, text, offer, sdText, expected, reason) => ({
  id, kind: "conditions", product: productId, html: { text }, sd: { offer, field: "name", text: sdText }, expected, reason,
});

// ---------------------------------------------------------------- control
{
  const p = { id: "p", html: "Extra Zábava", sd: "Oneplay tarif Extra Zábava" };
  const n = ["běžná cena", "akční cena na první měsíc (sleva z běžné ceny 600 Kč)", "cena v balíčku O2 Spolu", "akční cena na první měsíc (sleva z běžné ceny O2 Spolu 550 Kč)"].map((t) => "Oneplay Extra Zábava – " + t);
  const page = (channels, first) =>
    html("Oneplay tarify", card("Extra Zábava", boxes([{ old: "600 Kč", price: "400 Kč", label: "samostatně" }, { old: "550 Kč", price: "350 Kč", label: "v O₂ Spolu" }], "na první měsíc"), counter(110)), [
      product(p.sd, { properties: [["Počet kanálů", `Tarif zahrnuje ${channels} televizních kanálů`]], offers: [[n[0], first], [n[1], 400], [n[2], 550], [n[3], 350]] }),
    ]);
  const claims = (channels, first) => [
    amount("bezna", "p", "600 Kč", 600, n[0], first, first === 600 ? "match" : "mismatch", "Přeškrtnutá samostatná cena je běžná cena."),
    amount("akcni", "p", "400 Kč", 400, n[1], 400, "match", "Akční samostatná cena na první měsíc."),
    amount("spolu", "p", "550 Kč", 550, n[2], 550, "match", "Přeškrtnutá cena v O₂ Spolu."),
    amount("spolu-akcni", "p", "350 Kč", 350, n[3], 350, "match", "Akční cena v O₂ Spolu na první měsíc."),
    property("kanaly", "p", "channels.total", "110 Televizních kanálů", 110, `${channels} televizních kanálů`, channels, channels === 110 ? "match" : "mismatch", "Celkový počet kanálů na obou stranách."),
  ];
  add("control-campaign", "kontrola", "observed", "Rekonstrukce akce se čtyřmi cenami", page(110, 600), [p], claims(110, 600));
  add("control-campaign-changed", "kontrola", "synthetic", "Tatáž akce se změněnou cenou a počtem kanálů", page(108, 590), [p], claims(108, 590));
}

// ---------------------------------------------------------------- N1
for (const [id, origin, shown, animated, declared, expected, reason] of [
  ["n1-idle-counter", "observed", 0, true, 110, "uncertain", "Animace ještě nezačala, stránka skutečný počet neukazuje."],
  ["n1-running-counter", "observed", 58, true, 110, "uncertain", "Animace právě běží, 58 je mezihodnota."],
  ["n1-finished-counter", "observed", 110, true, 110, "match", "Dokončené počítadlo mimo výřez ukazuje platný počet."],
  ["n1-finished-counter-changed", "synthetic", 110, true, 108, "mismatch", "Dokončené počítadlo se od deklarace liší."],
  ["n1-real-zero", "synthetic", 0, false, 0, "match", "Skutečná nula bez animace na obou stranách."],
  ["n1-real-zero-changed", "synthetic", 0, false, 5, "mismatch", "Skutečná nula bez animace proti pěti."],
])
  add(id, "N1", origin, reason, html("Oneplay tarify", `<div style="height:2500px"></div>` + card("Maxi", counter(shown, animated)), [product("Oneplay tarif Maxi", { properties: [["Počet kanálů", `Tarif zahrnuje ${declared} televizních kanálů`]] })]),
    [{ id: "p", html: "Maxi", sd: "Oneplay tarif Maxi" }], [property("kanaly", "p", "channels.total", `${shown} Televizních kanálů`, shown, `${declared} televizních kanálů`, declared, expected, reason)]);

// ---------------------------------------------------------------- N2
{
  const number = "<div><span>25</span><span>kanálů</span></div>";
  const shapes = {
    "after-wrapper": [`<div>${number}<div>v HD</div></div>`, "Omezení „v HD“ je v sousedním prvku."],
    "before-wrapper": [`<div><div>V HD kvalitě</div>${number}</div>`, "Omezení předchází číslu v jiném prvku."],
    "definition-list": ["<dl><dt>Sportovní nabídka</dt><dd>25 kanálů</dd></dl>", "Popisek seznamu omezuje počet na sport."],
    "increment-list": ["<div>Navíc získáte:<ul><li>25 kanálů</li></ul></div>", "Jde o přídavek, ne o celkový počet."],
  };
  for (const [name, [markup, reason]] of Object.entries(shapes))
    for (const declared of [110, 25])
      add(`n2-${name}-${declared}`, "N2", "synthetic", reason, html("Oneplay tarify", card("Maxi", markup), [product("Oneplay tarif Maxi", { properties: [["Počet kanálů", `Tarif zahrnuje ${declared} televizních kanálů`]] })]),
        [{ id: "p", html: "Maxi", sd: "Oneplay tarif Maxi" }], [property("kanaly", "p", "channels.total", "25", 25, `${declared} televizních kanálů`, declared, "uncertain", reason)]);
  for (const declared of [25, 30])
    add(`n2-plain-${declared}`, "N2", "synthetic", "Celkový počet vedle karty s omezením", html("Oneplay tarify", card("Maxi", number) + card("Mini", `<div>${number}<div>v HD</div></div>`), [
      product("Oneplay tarif Maxi", { properties: [["Počet kanálů", `Tarif zahrnuje ${declared} televizních kanálů`]] }), product("Oneplay tarif Mini"),
    ]), [{ id: "p", html: "Maxi", sd: "Oneplay tarif Maxi" }], [property("kanaly", "p", "channels.total", "25", 25, `${declared} televizních kanálů`, declared, declared === 25 ? "match" : "mismatch", "Omezení patří sousední kartě a nesmí se přenést.")]);
}

// ---------------------------------------------------------------- N3
{
  const names = {
    "price-of-tariff": ["Akční cena tarifu Extra Sport", "uncertain"],
    "plain-genitive": ["Cena tarifu Extra Sport", "uncertain"],
    "offer-word": ["Akční nabídka Extra Sport", "uncertain"],
    "brand-prefix": ["Oneplay Extra Sport – cena", "uncertain"],
    "switch-mention": ["Extra Zábava – cena při přechodu z tarifu Extra Sport", "match"],
    "own-name": ["Cena tarifu Extra Zábava", "match"],
  };
  for (const [id, [name, expected]] of Object.entries(names))
    for (const declared of [210, 310]) {
      const reason = expected === "match" ? "Nabídka patří tomuto tarifu, jiný tarif je jen zmíněn nebo chybí." : "Název nabídky výslovně jmenuje jiný tarif.";
      add(`n3-${id}-${declared}`, "N3", "synthetic", reason, html("Tarify", card("Extra Zábava", block("<strong>210 Kč</strong>")) + card("Extra Sport", block("<strong>310 Kč</strong>")), [
        product("Extra Zábava", { offers: [[name, declared]] }), product("Extra Sport", { offers: [["Extra Sport – cena", 310]] }),
      ]), [{ id: "p", html: "Extra Zábava", sd: "Extra Zábava" }], [amount("cena", "p", "210 Kč", 210, name, declared, expected === "match" && declared !== 210 ? "mismatch" : expected, reason)]);
    }
}

// ---------------------------------------------------------------- N4
{
  const priced = (id, origin, legal, sdText, htmlText, expectedPeriod, expectedSame, expectedDifferent, reason) => {
    for (const declared of [199, 249]) {
      const offer = `Maxi – ${sdText}`;
      add(`n4-${id}-${declared}`, "N4", origin, reason, html("Tarify", card("Maxi", boxes([{ price: "199 Kč", label: "samostatně" }], legal)), [product("Maxi", { offers: [[offer, declared]] })]),
        [{ id: "p", html: "Maxi", sd: "Maxi" }], [
          amount("cena", "p", "199 Kč", 199, offer, declared, declared === 199 ? expectedSame : expectedDifferent, reason),
          ...(expectedPeriod ? [period("obdobi", "p", htmlText, offer, sdText, expectedPeriod, reason)] : []),
        ]);
    }
  };
  priced("valid-for", "observed", "sleva platí na prvních 6 měsíců", "cena na prvních 6 měsíců", "na prvních 6 měsíců", "match", "match", "mismatch", "Obě strany mluví o prvních 6 měsících.");
  priced("valid-for-other", "synthetic", "sleva platí na prvních 6 měsíců", "cena na prvních 12 měsíců", "na prvních 6 měsíců", "mismatch", "uncertain", "uncertain", "Různá délka výhody.");
  priced("valid-until", "synthetic", "nabídka platí do konce měsíce", "cena na první měsíc", "do konce měsíce", "uncertain", "uncertain", "uncertain", "Konec platnosti není délka výhody.");
  priced("per-month", "observed", "", "běžná cena na měsíc", "199 Kč", null, "match", "mismatch", "„Na měsíc“ u běžné ceny je účtovací období měsíčního tarifu.");
  const fact = (id, origin, key, text, value, sdText, sdValue, expected, reason) =>
    add(`n4-${id}`, "N4", origin, reason, html("Tarify", card("Maxi", `<div class="d3-tariff__point"><div class="d3-text">${text}</div></div>`), [product("Maxi", { description: sdText })]),
      [{ id: "p", html: "Maxi", sd: "Maxi" }], [{ ...property("udaj", "p", key, text, value, sdText, sdValue, expected, reason), sd: { field: "description", text: sdText, value: String(sdValue) } }]);
  fact("data-same", "observed", "data.domestic", "10 GB dat", 10, "Tarif nabízí 10 GB mobilních dat na měsíc.", 10, "match", "Stejný měsíční objem dat.");
  fact("data-other", "synthetic", "data.domestic", "10 GB dat", 10, "Tarif nabízí 8 GB mobilních dat na měsíc.", 8, "mismatch", "Různý měsíční objem dat.");
  fact("data-roaming", "synthetic", "data.domestic", "10 GB dat", 10, "Tarif nabízí 8 GB dat v EU.", 8, "uncertain", "Objem v EU není celkový objem.");
  fact("channels-context", "observed", "channels.total", "110 kanálů", 110, "Internetová televize v ČR se 108 kanály.", 108, "mismatch", "„V ČR“ popisuje službu, ne omezení počtu.");
}

// ---------------------------------------------------------------- N5
{
  const spolu = "Oneplay Maxi – cena v balíčku O2 Spolu", base = "Oneplay Maxi – běžná cena";
  const two = boxes([{ price: "399 Kč", label: "samostatně" }, { price: "349 Kč", label: "v O₂ Spolu" }]);
  const table = (head, rows) => `<table><thead><tr>${head.map((x) => `<th scope="col">${x}</th>`).join("")}</tr></thead><tbody>${rows.map(([first, ...rest]) => `<tr><th scope="row">${first}</th>${rest.map((x) => `<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  const p = { id: "p", html: "Maxi", sd: "Oneplay Maxi", cardText: "399 Kč" };
  const both = (other = {}) => [
    amount("samostatne", "p", "399 Kč", 399, base, other.base ?? 399, other.base ? "mismatch" : "match", "Jediná cena „samostatně“ a jediná deklarovaná běžná cena mimo balíček."),
    amount("spolu", "p", "349 Kč", 349, spolu, other.spolu ?? 349, other.spolu ? "mismatch" : "match", "O₂ Spolu je výslovně na obou stranách."),
  ];
  const make = (sd, extra = "", b = 399, s = 349, more = []) => html("Vyberte si Oneplay tarif", card("Maxi", two) + extra, [product(sd, { offers: [[base, b], [spolu, s], ...more] })]);
  add("n5-family-alias", "N5", "observed", "Rodina „Oneplay“ je v H1, karta uvádí jen variantu", make("Oneplay Maxi"), [p], both());
  add("n5-family-alias-changed", "N5", "synthetic", "Tatáž karta se změněnou cenou v O₂ Spolu", make("Oneplay Maxi", "", 399, 359), [p], both({ spolu: 359 }));
  add("n5-standalone-remainder", "N5", "observed", "Identita je jistá, zbývá spárovat cenu „samostatně“", make("Oneplay tarif Maxi"), [{ ...p, sd: "Oneplay tarif Maxi" }], both());
  add("n5-savings-table", "N5", "observed", "Tabulka úspor opakuje jméno varianty z karty", make("Oneplay tarif Maxi", table(["Tarif", "Samostatně", "S O₂ Spolu", "Úspora"], [["Maxi", "399 Kč", "349 Kč", "50 Kč / měsíc"]])), [{ ...p, sd: "Oneplay tarif Maxi" }], both());
  add("n5-expired-competitor", "N5", "observed", "Skončená akční nabídka soutěží s platnou běžnou cenou", make("Oneplay tarif Maxi", "", 399, 349, [["Oneplay Maxi – akční cena na první měsíc (sleva z běžné ceny O2 Spolu 349 Kč)", 149, { validThrough: "2026-04-30" }]]), [{ ...p, sd: "Oneplay tarif Maxi" }], both());
  add("n5-other-variant", "N5", "synthetic", "Podobné jméno jiné varianty nesmí vytvořit pár", html("Vyberte si Oneplay tarif", card("Maxi Sport", boxes([{ price: "399 Kč", label: "samostatně" }])), [product("Oneplay Maxi", { offers: [[base, 499]] })]), [{ id: "p", html: "Maxi Sport", sd: "Oneplay Maxi" }],
    [amount("cena", "p", "399 Kč", 399, base, 499, "uncertain", "Maxi a Maxi Sport jsou různé varianty.")]);
  add("n5-subheading-name", "N5", "observed", "Nadpis karty je objem dat, jméno tarifu je v podnadpisu", html("Mobilní tarify", card("6 GB dat", '<div class="d3-text">Tarif NEO+ Modrý</div>', boxes([{ price: "529 Kč", label: "v balíčku O₂ Spolu" }, { price: "629 Kč", label: "samostatně" }])), [product("NEO+ Modrý", { offers: [["NEO+ Modrý – běžná cena", 629], ["NEO+ Modrý – cena v balíčku O2 Spolu (sleva z ceny 629 Kč)", 529]] })]), [{ id: "p", html: "6 GB dat", sd: "NEO+ Modrý" }], [
    amount("spolu", "p", "529 Kč", 529, "NEO+ Modrý – cena v balíčku O2 Spolu (sleva z ceny 629 Kč)", 529, "match", "Podnadpis uvádí celé jméno, režim je na obou stranách."),
    amount("samostatne", "p", "629 Kč", 629, "NEO+ Modrý – běžná cena", 629, "match", "Podnadpis uvádí celé jméno a jde o jedinou zbývající cenu."),
  ]);
  const later = "Maxi – běžná cena od 7. měsíce", first = "Maxi – běžná cena na prvních 6 měsíců";
  add("n5-price-after-discount", "N5", "observed", "Cena po skončení slevy na prvních 6 měsíců", html("Internet", card("Maxi", boxes([{ old: "599 Kč", price: "399 Kč", label: "samostatně" }], "sleva platí na prvních 6 měsíců")), [product("Maxi", { offers: [[first, 399], [later, 599]] })]), [{ id: "p", html: "Maxi", sd: "Maxi" }], [
    amount("sleva", "p", "399 Kč", 399, first, 399, "match", "Zvýhodněná cena na prvních 6 měsíců."),
    { ...amount("potom", "p", "599 Kč", 599, later, 599, "match", "Po slevě na prvních 6 měsíců platí přeškrtnutá cena od 7. měsíce."), difficulty: "inference" },
  ]);

  // N7: tables announcing a future price
  const future = table(["Tarif", "Stávající cena", "Nová cena od 1. 2. 2099", "Cena v O2 Spolu"], [["Maxi", "399 Kč", "449 Kč", "399 Kč"]]);
  add("n7-future-price-table", "N7", "observed", "Tabulka oznamuje budoucí ceny. Poslední sloupec patří k nové ceně.", html("Oneplay tarify", future, [product("Oneplay tarif Maxi", { offers: [[spolu, 349]] })]), [{ id: "p", html: "Maxi", sd: "Oneplay tarif Maxi", cardText: undefined }], [
    { ...amount("spolu", undefined, "399 Kč", 399, spolu, 349, "uncertain", "399 Kč je budoucí cena v O₂ Spolu. Dnešní deklarace 349 Kč není doloženě chybná."), product: "p" },
  ]);
  add("n7-current-price-table", "N7", "synthetic", "Tabulka dnešních cen se má dál porovnávat", html("Oneplay tarify", table(["Tarif", "Samostatně", "Cena v O2 Spolu"], [["Maxi", "399 Kč", "349 Kč"]]), [product("Oneplay tarif Maxi", { offers: [[spolu, 349]] })]), [{ id: "p", html: "Maxi", sd: "Oneplay tarif Maxi", cardText: undefined }], [
    amount("spolu", "p", "349 Kč", 349, spolu, 349, "match", "Dnešní cena v O₂ Spolu je na obou stranách."),
  ]);
}

// ---------------------------------------------------------------- N6
for (const [id, text, expected] of [
  ["required", "v O₂ Spolu", "match"],
  ["excluded-bez", "bez O₂ Spolu", "mismatch"],
  ["excluded-nevyzaduje", "Nevyžaduje O₂ Spolu", "uncertain"],
  ["excluded-nezahrnuje", "Nezahrnuje O₂ Spolu", "uncertain"],
  ["excluded-nelze", "Nelze v O₂ Spolu", "uncertain"],
  ["optional", "i mimo balíček, výhodněji v O₂ Spolu", "uncertain"],
  ["none", "cena tarifu", "uncertain"],
])
  for (const declared of [199, 299]) {
    const offer = "Maxi – cena v O2 Spolu";
    const reason = { match: "Balíček je povinný na obou stranách.", mismatch: "HTML balíček výslovně vylučuje.", uncertain: "Text balíček nevyžaduje, nebo to neříká jednoznačně." }[expected];
    add(`n6-${id}-${declared}`, "N6", id === "required" ? "observed" : "synthetic", reason, html("Tarify", card("Maxi", boxes([{ price: "199 Kč", label: text }])), [product("Maxi", { offers: [[offer, declared]] })]), [{ id: "p", html: "Maxi", sd: "Maxi" }], [
      conditions("podminky", "p", text, offer, "O2 Spolu", expected, reason),
      amount("cena", "p", "199 Kč", 199, offer, declared, expected === "match" ? (declared === 199 ? "match" : "mismatch") : "uncertain", reason),
    ]);
  }

// ---------------------------------------------------------------- N8 to N10
{
  const offer = "Balíček Maxi – cena v O2 Spolu";
  const panel = (hidden, spacer = 2500) => html("Balíčky", `<div style="height:${spacer}px"></div><div role="tablist"><button role="tab" id="t1" aria-controls="p1" aria-selected="${!hidden}">Balíčky</button></div><div role="tabpanel" id="p1" aria-labelledby="t1"${hidden ? " hidden" : ""}>${card("Balíček Maxi", boxes([{ price: "199 Kč", label: "v O₂ Spolu" }]))}</div>`, [product("Balíček Maxi", { offers: [[offer, 199]] })]);
  const claim = (expected, reason) => [amount("cena", "p", "199 Kč", 199, offer, 199, expected, reason)];
  add("n8-open-panel-below-fold", "N8", "observed", "Karta v otevřené záložce níže na stránce", panel(false), [{ id: "p", html: "Balíček Maxi", sd: "Balíček Maxi" }], claim("match", "Záložka je otevřená, obsah stačí odrolovat."));
  add("n8-open-panel-in-view", "N8", "observed", "Tatáž karta přímo ve výřezu", panel(false, 0), [{ id: "p", html: "Balíček Maxi", sd: "Balíček Maxi" }], claim("match", "Stejný obsah, jen jiná poloha na stránce."));
  add("n8-closed-panel", "N8", "synthetic", "Karta v zavřené záložce", panel(true), [{ id: "p", html: "Balíček Maxi", sd: "Balíček Maxi", hiddenInFixture: true }], claim("uncertain", "Zavřená záložka se návštěvníkovi neukazuje."));

  const sms = "GO Maxi – běžná cena";
  for (const [id, origin, point, declared] of [["unit-price", "observed", "1,90 Kč za SMS", 199], ["unit-price-changed", "synthetic", "1,90 Kč za SMS", 209], ["credit", "observed", "100 Kč přednabitý kredit", 199], ["no-other-amount", "synthetic", "neomezené SMS", 199]])
    add(`n9-${id}`, "N9", origin, "Jiná částka na kartě než prodejní cena", html("Karty", card("GO Maxi", `<div class="d3-tariff__point"><div class="d3-text">${point}</div></div>`, block("<strong>199 Kč</strong>")), [product("GO Maxi", { offers: [[sms, declared]] })]), [{ id: "p", html: "GO Maxi", sd: "GO Maxi" }],
      [amount("cena", "p", "199 Kč", 199, sms, declared, declared === 199 ? "match" : "mismatch", "Jediná prodejní cena na kartě. Cena SMS ani kredit cenou karty nejsou.")]);

  for (const [id, origin, name, until, expected, reason] of [
    ["contradiction", "observed", "do 30.09.2026", "2099-09-30", "uncertain", "Název nabídky a validThrough uvádějí různý konec."],
    ["expired", "observed", "do 30.09.2026", "2026-09-30", "mismatch", "Obě data souhlasí, nabídka skončila."],
    ["active", "synthetic", "do 30.09.2099", "2099-09-30", "match", "Obě data souhlasí, nabídka platí."],
  ]) {
    const label = `Maxi – akční cena ${name}`;
    add(`n10-${id}`, "N10", origin, reason, html("Tarify", card("Maxi", block("<strong>249 Kč</strong>")), [product("Maxi", { offers: [[label, 249, { validThrough: until }]] })]), [{ id: "p", html: "Maxi", sd: "Maxi" }],
      [{ id: "platnost", kind: "validity", product: "p", html: { text: "249 Kč" }, sd: { offer: label, field: "validThrough", value: until }, expected, reason }]);
  }
}

export const CASES = all;
