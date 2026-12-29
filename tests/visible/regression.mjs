// The price in the card is the valid price. These pages use our own names and
// amounts. Each test changes one source and expects the others to stay as read.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { collect, launch, openFixture } from "../reference/lib/browser.mjs";
import { CASES } from "../reference/cases.mjs";
import { analyzeSnapshot, loadAnalyzer, loadCollector } from "../reference/lib/candidate.mjs";

const browser = await launch();
const collector = await loadCollector(".");
const analyzer = await loadAnalyzer(".");
after(() => browser.close());

const box = (now, label, old = "") =>
  `<div class="d3-tariff__price-comparison__box">${old && `<s>${old}</s>`}<strong>${now}</strong><div class="d3-text"><p>${label}</p></div></div>`;
const card = (title, body, attrs = "") => `<div class="d3-tariff" ${attrs}><h3>${title}</h3>${body}</div>`;
const prices = (...boxes) =>
  `<div class="d3-tariff__price-container"><div class="d3-tariff__price-comparison">${boxes.join("")}</div></div>`;
const faq = (answer) =>
  `<div class="d3-faq"><div class="d3-faq__question"><button aria-expanded="false" aria-controls="a1" onclick="const a=document.getElementById('a1');a.hidden=!a.hidden;this.setAttribute('aria-expanded',String(!a.hidden))">Kolik to stojí?</button><div id="a1" hidden>${answer}</div></div></div>`;
const product = (name, offers) => ({
  "@type": "Product",
  name,
  offers: offers.map(([label, price]) => ({ "@type": "Offer", name: label, price: String(price), priceCurrency: "CZK" })),
});
const page = (h1, body, products) =>
  `<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>${h1}</title><style>[hidden]{display:none}@media(max-width:600px){.wide{display:none}}@media(min-width:601px){.narrow{display:none}}</style>${
    products
      ? `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "ProductGroup", name: h1, hasVariant: products })}</script>`
      : ""
  }</head><body><main><h1>${h1}</h1>${body}</main></body></html>`;

const read = async (tab) => {
  const snapshot = await collect(tab, collector.script);
  return analyzeSnapshot(analyzer, snapshot);
};
async function open(html, use = read, view = "desktop") {
  const opened = await openFixture(browser, view, html, "/osobni/test");
  try {
    return await use(opened.page);
  } finally {
    await opened.context.close();
  }
}
const say = (v) => [v.product.name, v.variant.mode ?? v.variant.text, v.role, Number(v.amount), v.currency];
const current = (report) => report.visiblePrices.filter((v) => v.current && v.status === "READ").map(say);
const only = (report, amount) => {
  const found = report.visiblePrices.filter((v) => Number(v.amount) === amount);
  assert.equal(found.length, 1, `${amount}: ${JSON.stringify(report.visiblePrices.map(say))}`);
  return found[0];
};
const verdicts = (item, source) => item.comparisons.filter((c) => c.source === source && (!c.field || c.field === "price")).map((c) => c.status);

// One price, no period in the card, "za měsíc" only in data and in the FAQ.
const family = "Kinovka";
const single = ({ shown = 217, data = 217, stated = 217 } = {}) =>
  page(
    family,
    card("Základ", prices(box(`${shown} Kč`, "samostatně"))) +
      (stated === null ? "" : faq(`<p>Aktuální ceny:</p><p>Základ - ${stated} Kč / měsíčně</p>`)),
    data === null ? null : [product("Kinovka Základ", [["Kinovka Základ – běžná cena na měsíc", data]])],
  );

test("the card price is the same before, during and after an open FAQ", async () => {
  const states = await open(single(), async (tab) => {
    const list = [await read(tab)];
    await tab.click(".d3-faq button");
    list.push(await read(tab));
    await tab.click(".d3-faq button");
    list.push(await read(tab));
    return list;
  });
  for (const report of states) {
    assert.deepEqual(current(report), [["Základ", "standalone", "current", 217, "CZK"]]);
    const item = report.visiblePrices[0];
    // The missing period is admitted and invalidates nothing.
    assert.equal(item.period.state, "absent");
    assert.deepEqual(verdicts(item, "structured"), ["PASS"]);
    assert.deepEqual(verdicts(item, "faq"), ["PASS"]);
  }
  const period = states[0].results.find((r) => r.ruleId === "OFFER.PERIOD" && r.offerId);
  assert.equal(period?.status, "UNKNOWN");
});
test("without FAQ and without structured data the card price is still read", async () => {
  for (const missing of [{ stated: null }, { data: null }, { stated: null, data: null }])
    assert.deepEqual(current(await open(single(missing))), [["Základ", "standalone", "current", 217, "CZK"]]);
  const alone = await open(single({ stated: null, data: null }));
  assert.equal(alone.visiblePrices[0].comparisons[0].reasonCode, "NO_DECLARED_OFFER");
});
test("a change in the FAQ alone is one difference against the FAQ", async () => {
  const item = only(await open(single({ stated: 218 })), 217);
  assert.deepEqual([verdicts(item, "structured"), verdicts(item, "faq")], [["PASS"], ["FAIL"]]);
});
test("a change in structured data alone is one difference against the data", async () => {
  const item = only(await open(single({ data: 218 })), 217);
  assert.deepEqual([verdicts(item, "structured"), verdicts(item, "faq")], [["FAIL"], ["PASS"]]);
});
test("a change in the card alone is caught by both sources", async () => {
  const report = await open(single({ shown: 218 }));
  const item = only(report, 218);
  assert.deepEqual(current(report), [["Základ", "standalone", "current", 218, "CZK"]]);
  assert.deepEqual([verdicts(item, "structured"), verdicts(item, "faq")], [["FAIL"], ["FAIL"]]);
});

const pair = (a, b, extra = "") =>
  page(family, card("Rodina", prices(box(`${a} Kč`, "samostatně"), box(`${b} Kč`, "v O₂ Spolu"))) + extra, [
    product("Kinovka Rodina", [
      ["Kinovka Rodina – běžná cena", 431],
      ["Kinovka Rodina – cena v balíčku O2 Spolu (sleva z běžné ceny 431 Kč)", 377],
    ]),
  ]);
test("two modes stay apart and a swap is two differences", async () => {
  const right = await open(pair(431, 377));
  assert.deepEqual(current(right).map((x) => x.slice(1, 4)), [["standalone", "current", 431], ["o2-spolu", "current", 377]]);
  for (const amount of [431, 377]) assert.deepEqual(verdicts(only(right, amount), "structured"), ["PASS"]);
  const swapped = await open(pair(377, 431));
  assert.deepEqual(current(swapped).map((x) => x.slice(1, 4)), [["standalone", "current", 377], ["o2-spolu", "current", 431]]);
  for (const amount of [431, 377]) assert.ok(!verdicts(only(swapped, amount), "structured").includes("PASS"));
});
test("a hidden copy, a hidden mobile card and an inactive tab never speak for the card", async () => {
  const other = card("Rodina", prices(box("999 Kč", "samostatně")));
  for (const extra of [`<div hidden>${other}</div>`, `<div class="narrow">${other}</div>`, `<div role="tabpanel" style="display:none">${other}</div>`,
    `<div style="visibility:hidden">${other}</div>`]) {
    const report = await open(pair(431, 377, extra));
    assert.deepEqual(current(report).map((x) => x[3]), [431, 377], extra.slice(0, 40));
    assert.deepEqual(verdicts(only(report, 431), "structured"), ["PASS"]);
  }
});
test("the visible one of two responsive copies is read in both widths", async () => {
  const html = page(family, `<div class="wide">${card("Základ", prices(box("217 Kč", "samostatně")))}</div><div class="narrow">${card("Základ", prices(box("219 Kč", "samostatně")))}</div>`);
  assert.deepEqual(current(await open(html)).map((x) => x[3]), [217]);
  assert.deepEqual(current(await open(html, read, "mobile")).map((x) => x[3]), [219]);
});
test("switching a variant changes the read price", async () => {
  const html = page(family, card("Základ", `<button onclick="document.querySelector('strong').textContent='301 Kč'">24 měsíců</button>` + prices(box("217 Kč", "samostatně"))));
  const [before, later] = await open(html, async (tab) => {
    const first = await read(tab);
    await tab.click("button");
    return [first, await read(tab)];
  });
  assert.deepEqual([current(before)[0][3], current(later)[0][3]], [217, 301]);
});
test("struck, promotional, following, one-time, usage and savings amounts are not the current price", async () => {
  const html = page(family,
    card("Základ", `<p>Volání za 3 Kč/min a SMS za 2 Kč</p><p>Ušetříte 90 Kč</p>` + prices(box("147 Kč", "samostatně", "217 Kč"))) +
    card("Rodina", `<div class="d3-tariff__price-container"><strong>431 Kč</strong></div><p>Aktivace jednorázově 49 Kč</p>`));
  const report = await open(html);
  assert.deepEqual(current(report).map((x) => [x[2], x[3]]), [["promotional", 147], ["current", 431]]);
  assert.equal(only(report, 217).role, "previous");
  assert.equal(only(report, 90).role, "savings");
  assert.equal(only(report, 3).role, "usage");
  assert.equal(only(report, 49).role, "one-time");
});
test("the lowest price of a range is marked as a starting price", async () => {
  const report = await open(page(family, card("Základ", `<div class="d3-tariff__price-container"><strong>od 217 Kč</strong> měsíčně</div>`)));
  const item = only(report, 217);
  assert.equal(item.from, true);
  assert.equal(item.period.normalized, "billing:1M");
});
test("two amounts of one card without a word between them stay unassigned", async () => {
  const report = await open(page(family, card("Základ", `<div class="d3-tariff__price-container"><strong>217 Kč</strong><strong>317 Kč</strong></div>`)));
  assert.deepEqual(current(report), []);
  assert.ok(report.visiblePrices.every((v) => v.status !== "READ" && v.reasonCode));
});
test("a table names the product in one header and the variant in the other", async () => {
  const table = `<table><tr><th>Tarif</th><th>Samostatně</th><th>S O₂ Spolu</th></tr><tr><th>Základ</th><td>217 Kč</td><td>187 Kč</td></tr><tr><th>Rodina</th><td>431 Kč</td><td>377 Kč</td></tr></table>`;
  assert.deepEqual(current(await open(page(family, table))), [
    ["Základ", "standalone", "current", 217, "CZK"],
    ["Základ", "o2-spolu", "current", 187, "CZK"],
    ["Rodina", "standalone", "current", 431, "CZK"],
    ["Rodina", "o2-spolu", "current", 377, "CZK"],
  ]);
});
test("a price of a block without a card class belongs to its only heading", async () => {
  const block = `<section><div><div><h3>Druhá obrazovka</h3><div><p><b>83 Kč</b>/měsíc</p></div></div><div><h3>Dětský profil</h3><div><p><b>41 Kč</b>/měsíc</p></div></div></div></section>`;
  assert.deepEqual(current(await open(page(family, block))).map((x) => [x[0], x[3]]), [["Druhá obrazovka", 83], ["Dětský profil", 41]]);
});
test("a price without a heading of its own is not given a product", async () => {
  const report = await open(page(family, `<h2>Tarify</h2><p>Vyberte si.</p><h3>Základ</h3><h3>Rodina</h3><p><b>83 Kč</b></p>`));
  assert.ok(report.visiblePrices.every((v) => v.status !== "READ" || v.product.name !== "Základ"));
});

// ------------------------------------------------ causes of the nine prices
const spelled = (heading, line, price, name, label) => [
  card(heading, `<div><strong>${line}</strong> rychlá data</div><div class="d3-tariff__price-container"><strong>${price} Kč</strong> / měsíčně</div>`),
  product(name, [[label ?? name + " – běžná cena na měsíc", price]]),
];
const passes = (report) => report.visiblePrices.filter((v) => v.current).map((v) => verdicts(v, "structured").join());
test("a declared name split between the heading and the line beside it is one product", async () => {
  const cards = [
    spelled("3 GB", "Síťovka Zelená", 147, "Síťovka Zelená 3 GB"),
    spelled("12 GB", "Síťovka Rudá", 257, "Síťovka Rudá 12 GB"),
  ];
  const html = (products) => page("Internet na cesty", cards.map((c) => c[0]).join(""), products);
  assert.deepEqual(passes(await open(html(cards.map((c) => c[1])))), ["PASS", "PASS"]);
  // Swapped sizes contradict the cards. Nothing may be confirmed.
  const crossed = [product("Síťovka Zelená 12 GB", [["Síťovka Zelená 12 GB – cena", 147]]), product("Síťovka Rudá 3 GB", [["Síťovka Rudá 3 GB – cena", 257]])];
  assert.ok(!passes(await open(html(crossed))).includes("PASS"));
});
test("two cards that fit the same declared name are not paired by price", async () => {
  const cards = [spelled("3 GB", "Síťovka Zelená", 147, "Síťovka Zelená 3 GB"), spelled("3 GB", "Síťovka Zelená", 257, "x")];
  const report = await open(page("Internet na cesty", cards.map((c) => c[0]).join(""), [cards[0][1]]));
  assert.ok(!passes(report).some((x) => x.includes("PASS")));
});
test("a monthly rate equals a monthly rate, a yearly one does not", async () => {
  const [html, data] = spelled("Stroj 5 MB", "Základ", 63, "Stroj 5 MB");
  assert.deepEqual(passes(await open(page("Tarify pro stroje", html, [data]))), ["PASS"]);
  const yearly = product("Stroj 5 MB", [["Stroj 5 MB – běžná cena na rok", 63]]);
  assert.ok(!passes(await open(page("Tarify pro stroje", html, [yearly])))[0].includes("PASS"));
});
test("several offers that only a period tells apart stay undecided", async () => {
  const html = card("Základ", prices(box("217 Kč", "samostatně")));
  const data = product("Kinovka Základ", [["Kinovka Základ – cena na měsíc", 217], ["Kinovka Základ – cena na rok", 2170]]);
  const report = await open(page(family, html, [data]));
  assert.deepEqual(current(report).map((x) => x[3]), [217]);
  assert.ok(!verdicts(report.visiblePrices[0], "structured").some((s) => s === "FAIL"));
  assert.ok(!passes(report)[0].includes("PASS"));
});
test("contradictory validity keeps the card price and reports both sources", async () => {
  const data = product("Kinovka Základ", [["Kinovka Základ – akční cena do 31. 1. 2027", 217]]);
  data.offers[0].priceValidUntil = "2027-03-31";
  data.offers[0].validThrough = "2027-03-31";
  const report = await open(page(family, card("Základ", prices(box("217 Kč", "samostatně"))), [data]));
  assert.deepEqual(current(report).map((x) => x[3]), [217]);
  const conflict = report.results.find((r) => r.reasonCode === "CONFLICTING_VALIDITY");
  assert.equal(conflict?.status, "UNKNOWN");
});

// --------------------------------- found by the first control pages of #11
const block = (title, body) => `<div class="item"><div><h3>${title}</h3>${body}</div></div>`;
test("only the top one of stacked slides is shown", async () => {
  const slide = (z, name, amount) =>
    `<div class="slide" style="position:absolute;top:${8 - z}px;left:0;width:300px;height:200px;background:#fff;z-index:${z}">${card(name, prices(box(`${amount} Kč`, "samostatně")))}</div>`;
  const stack = (a, b) => page(family, `<div style="position:relative;height:260px">${slide(a, "Základ", 217)}${slide(b, "Rodina", 431)}</div>`);
  assert.deepEqual(current(await open(stack(2, 1))).map((x) => x[3]), [217]);
  assert.deepEqual(current(await open(stack(1, 2))).map((x) => x[3]), [431]);
  // Peers side by side do not cover each other.
  const beside = stack(2, 1).replace("left:0;width:300px;height:200px;background:#fff;z-index:1", "left:400px;width:300px;height:200px;z-index:1");
  assert.deepEqual(current(await open(beside)).map((x) => x[3]), [217, 431]);
});
test("a cell whose padding is cut is shown, a cell whose words are cut is not", async () => {
  const table = (width) => page(family, `<div style="overflow-x:scroll;width:${width}px"><table style="border-spacing:0"><tr><th style="width:120px;min-width:120px;padding:0">Tarif</th><th style="padding:0 80px 0 0;min-width:120px">Samostatně</th></tr><tr><th>Základ</th><td>217 Kč</td></tr></table></div>`);
  assert.deepEqual(current(await open(table(220))).map((x) => x[3]), [217]);
  assert.deepEqual(current(await open(table(130))), []);
});
test("an invitation to a bundle is not a condition of the price", async () => {
  const report = await open(page(family, card("Dvojbalení", `<div class="d3-tariff__price-container"><strong>od 617 Kč</strong></div><a href="/x">Chci O₂ Spolu balíček</a>`)));
  assert.equal(only(report, 617).variant.mode, null);
});
test("instalments, a deposit and an outright price of one device keep their roles", async () => {
  const report = await open(page(family, block("Televize 40", `<p>9 170 Kč / plná cena</p><p>8 230 Kč / akční cena</p><p>141 Kč / splátka po dobu 60 měsíců</p><p>pro naše 113 Kč měsíčně</p><p>1 000 Kč / akontace</p>`)));
  assert.deepEqual([141, 113, 1000].map((a) => only(report, a).role), ["instalment", "instalment", "one-time"]);
  assert.equal(only(report, 8230).role, "promotional");
  assert.deepEqual(current(report).map((x) => x[3]), [8230]);
});
test("a summary of savings offers nothing", async () => {
  const report = await open(page(family, block("Měsíční úspora s balíčkem", "<p>Rodina</p><p>431 Kč</p>")));
  assert.deepEqual(current(report), []);
});
test("a reduced price beside a struck one in a plain block is promotional", async () => {
  const report = await open(page(family, block("Rychlý drát", "<p><s>610 Kč</s> <b>410 Kč</b> / měsíc</p>")));
  assert.deepEqual(current(report).map((x) => x.slice(2, 4)), [["promotional", 410]]);
});
test("a heading can name a thing with its price, an appeal cannot", async () => {
  const text = "<p>Vyrobíme ji na počkání.</p>";
  assert.deepEqual(current(await open(page(family, card("Obal na míru jen za 163 Kč", text)))).map((x) => [x[0], x[3]]), [["Obal na míru", 163]]);
  for (const title of ["Pořiďte si obal za 163 Kč", "Obaly už od 163 Kč"])
    assert.deepEqual(current(await open(page(family, card(title, text)))), []);
});
test("a monthly fee without a price block is a price", async () => {
  const report = await open(page(family, card("Brána Extra", "<p>Bez volných zpráv</p><p>měsíční paušál za 7 Kč bez DPH</p>")));
  assert.deepEqual(current(report).map((x) => [x[0], x[3]]), [["Brána Extra", 7]]);
});

// -------------------------------- found by the second control pages of #11
test("two tax notes tell two amounts of one card apart", async () => {
  const report = await open(page(family, card("Podnik", `<p><strong>2 310 Kč</strong> / měsíc bez DPH</p><p>2 795 Kč / měsíc s DPH</p>`)));
  assert.deepEqual(report.visiblePrices.map((v) => [v.status, v.variant.tax, Number(v.amount)]), [["READ", "without", 2310], ["READ", "included", 2795]]);
});
test("the label of a neighbouring box is not borrowed", async () => {
  const report = await open(page(family, card("Podnik", prices(box("431 Kč", "v balíčku O₂ Spolu"), box("517 Kč", "bez DPH")))));
  assert.equal(only(report, 431).variant.mode, "o2-spolu");
  assert.deepEqual([only(report, 517).status, only(report, 517).variant.mode, only(report, 517).variant.tax], ["READ", null, "without"]);
});
test("a first payment and its rate are not the price of a device", async () => {
  const phone = card("Telefon Alfa", `<p>Cena telefonu</p><p><s>7 530 Kč</s></p><p>5 640 Kč</p><p>Splátky bez navýšení</p><p>teď 2 Kč</p><p>pak 157 Kč měsíčně</p>`);
  const report = await open(page(family, phone));
  assert.deepEqual([2, 157].map((a) => only(report, a).role), ["one-time", "instalment"]);
  assert.equal(only(report, 7530).role, "previous");
  assert.ok(!current(report).some((x) => x[3] === 2 || x[3] === 157));
  // Without instalments "nyní" only introduces today's price.
  assert.deepEqual(current(await open(page(family, card("Základ", `<div class="d3-tariff__price-container">nyní <strong>217 Kč</strong></div>`)))).map((x) => x[3]), [217]);
});
test("rates of calls and messages in a table are not tariff prices", async () => {
  const report = await open(page(family, `<table><tr><th>Položka</th><th>Cena</th></tr><tr><td>SMS</td><td>13 Kč</td></tr><tr><td>Volání - odchozí</td><td>67 Kč</td></tr></table>`));
  assert.deepEqual(report.visiblePrices.map((v) => v.role), ["usage", "usage"]);
});
test("a box that opens with the closing words of the only H1 is the offer of the page", async () => {
  const offer = (name) => `<div><div><p><b>${name}</b> je vhodný pro každého.</p></div><div><b>683 Kč</b> / měsíc</div></div>`;
  assert.deepEqual(current(await open(page("Tarif 13 GB Kinovka Rudá", offer("Kinovka Rudá")))).map((x) => [x[0], x[3]]), [["Tarif 13 GB Kinovka Rudá", 683]]);
  assert.deepEqual(current(await open(page("Tarif 13 GB Kinovka Rudá", offer("Kinovka Modrá")))), []);
});
test("a sentence can name the tariff of a following price", async () => {
  const report = await open(page(family, "<p>U tarifu Rychlý drát 900 je cena od 7. měsíce 893 Kč. Více v ceníku.</p>"));
  const item = only(report, 893);
  assert.deepEqual([item.product.name, item.role, item.current], ["Rychlý drát 900", "following", false]);
});

test("the first box of a detail page is sold under its only H1", async () => {
  const box = '<div><p>Popis služby.</p><div><div><b>413 Kč</b><p>Když nemáte tarif od O₂</p></div><div><b>367 Kč</b><p>V balíčku O₂ Spolu</p></div></div></div>';
  const names = async (title, body) => current(await open(page(title, body))).map((x) => [x[0], x[3]]);
  assert.deepEqual(await names("Kinovka Velká Zábava", box), [["Kinovka Velká Zábava", 413], ["Kinovka Velká Zábava", 367]]);
  assert.deepEqual(await names("Srovnejte a vyberte Kinovku", box), [], "an appeal names nothing");
  assert.deepEqual(await names("Kolik stojí Kinovka Velká?", box), [], "neither does a question");
  assert.ok((await names("Kinovka Velká Zábava", `<h2>Časté dotazy</h2>${box}`)).every((x) => x[0] !== "Kinovka Velká Zábava"));
});
test("a price tag stays a price when its line adds what it pays for", async () => {
  const report = await open(page(family, '<div class="card" id="c"><h3>Síť na cesty</h3><p>Router místo <s>1 813 Kč</s></p><p>100 GB dat měsíčně s maximální rychlostí dat</p><p>jednorázově 917 Kč za router +</p><p><b>353 Kč</b> / měsíc za datovou SIM</p><a href="#">Objednat</a></div>'));
  assert.deepEqual([only(report, 353).current, only(report, 353).period.normalized], [true, "billing:1M"]);
  assert.deepEqual([only(report, 917).role, only(report, 917).current], ["one-time", false]);
  assert.equal(only(report, 1813).period.normalized, null, "the data come monthly, not the price");
});

// ------------------------------- the example of 29 December 2026 and a notice
const HALVES = [
  ["Kinovka Klid", 199, null],
  ["Kinovka Velká Zábava", 399, 349],
  ["Kinovka Velký Sport", 599, 499],
  ["Kinovka Vše", 799, 699],
];
const halves = (over = {}) =>
  HALVES.map(([name, alone, together]) => {
    const [a, b] = over[name] ?? [alone, together];
    return card(name, prices(box(a + " Kč", "samostatně"), box(b ? b + " Kč" : "Výhodněji", "v O₂ Spolu")));
  }).join("");
const question = (q, a, opened) =>
  `<div class="faq d3-faq"><h3><button aria-expanded="${!!opened}" aria-controls="a1">${q}</button></h3><div id="a1" class="d3-faq__answer" ${opened ? "" : "hidden"}>${a}</div></div>`;
const notice = (opened) =>
  question(
    "Kolik bude stát Kinovka od 1. února 2027?",
    `<p>Od 1. února 2027 se mění běžné ceny.</p><table><thead><tr><th scope="col">Tarif</th><th scope="col">Stávající cena</th><th scope="col">Nová cena od 1. 2. 2027</th><th scope="col">Cena v O₂ Spolu</th></tr></thead><tbody><tr><td>Kinovka Klid</td><td>199 Kč</td><td>249 Kč</td><td>–</td></tr><tr><td>Kinovka Velká Zábava</td><td>399 Kč</td><td>449 Kč</td><td>399 Kč</td></tr></tbody></table>`,
    opened,
  );
const at = (time) => async (tab) => {
  const snapshot = await collect(tab, collector.script);
  snapshot.time = time;
  return analyzeSnapshot(analyzer, snapshot);
};
const DECEMBER = "2026-12-29T11:00:00Z",
  EVE = "2027-01-31T22:59:59.999Z",
  MIDNIGHT = "2027-01-31T23:00:00Z"; // Europe/Prague
const shownCard = (report, name, mode = "standalone") =>
  report.visiblePrices.find((v) => v.current && v.product.name === name && v.variant.mode === mode);
const faqOf = (item) => item.comparisons.filter((c) => c.source === "faq").map((c) => [c.status, c.reasonCode, Number(c.declared)]);

test("seven visible prices are read and the word instead of an eighth is kept", async () => {
  for (const extra of ["", notice(false), notice(true)]) {
    const report = await open(page("Kinovka", halves() + extra), at(DECEMBER));
    assert.deepEqual(
      current(report).map((x) => [x[0], x[1], x[3]]),
      HALVES.flatMap(([n, a, b]) => [[n, "standalone", a], ...(b ? [[n, "o2-spolu", b]] : [])]),
    );
    assert.deepEqual(
      report.visibleWithoutAmount.map((w) => [w.product.name, w.variant.mode, w.text, w.amount]),
      [["Kinovka Klid", "o2-spolu", "Výhodněji", null]],
    );
  }
});
test("a number for a variant without a visible amount is recorded apart", async () => {
  const faq = question("Kolik stojí Kinovka v balíčku?", "<p>S O₂ Spolu:</p><p>Kinovka Klid – 187 Kč</p>", true);
  const report = await open(page("Kinovka", halves() + faq), at(DECEMBER));
  assert.deepEqual(report.visibleWithoutAmount.map((w) => w.stated.map((s) => [s.source, Number(s.declared), s.reasonCode])), [[["faq", 187, "NO_VISIBLE_AMOUNT"]]]);
  assert.deepEqual(faqOf(shownCard(report, "Kinovka Klid")), [], "another variant is no difference");
});
for (const opened of [false, true]) {
  const state = opened ? "open" : "folded";
  test(`an announced price is no difference until its day comes (${state} FAQ)`, async () => {
    for (const time of [DECEMBER, EVE]) {
      const report = await open(page("Kinovka", halves() + notice(opened)), at(time));
      const klid = shownCard(report, "Kinovka Klid");
      assert.equal(Number(klid.amount), 199);
      assert.deepEqual(faqOf(klid), [["PASS", "STATED_PRICE", 199], ["INFO", "ANNOUNCED_PRICE", 249]]);
      const news = klid.comparisons.find((c) => c.reasonCode === "ANNOUNCED_PRICE");
      assert.deepEqual([news.validFrom, news.place], ["2027-02-01", "Nová cena od 1. 2. 2027"]);
      assert.deepEqual(faqOf(shownCard(report, "Kinovka Velká Zábava", "o2-spolu")), [["UNKNOWN", "UNCERTAIN_VALIDITY", 399]]);
      assert.ok(report.visiblePrices.every((v) => v.comparisons.every((c) => c.status !== "FAIL")));
    }
  });
  test(`from that midnight on the card is compared with the new price (${state} FAQ)`, async () => {
    const stale = shownCard(await open(page("Kinovka", halves() + notice(opened)), at(MIDNIGHT)), "Kinovka Klid");
    assert.equal(Number(stale.amount), 199, "the card stays the reference");
    assert.deepEqual(faqOf(stale), [["INFO", "PAST_PRICE", 199], ["FAIL", "STATED_PRICE", 249]]);
    assert.equal(stale.comparisons.find((c) => c.status === "FAIL").difference, 50);
    const raised = shownCard(await open(page("Kinovka", halves({ "Kinovka Klid": [249, null] }) + notice(opened)), at(MIDNIGHT)), "Kinovka Klid");
    assert.deepEqual([Number(raised.amount), faqOf(raised)], [249, [["INFO", "PAST_PRICE", 199], ["PASS", "STATED_PRICE", 249]]]);
  });
}
test("the date can stand in the question, above a list, beside the amount or nowhere", async () => {
  const say = async (q, a, time = DECEMBER) => faqOf(shownCard(await open(page("Kinovka", halves() + question(q, a, true)), at(time)), "Kinovka Klid"));
  const line = "<p>Kinovka Klid – 249 Kč měsíčně</p>";
  const news = [["INFO", "ANNOUNCED_PRICE", 249]];
  assert.deepEqual(await say("Kolik bude stát Kinovka od 1. února 2027?", line), news);
  assert.deepEqual(await say("Jaké jsou ceny?", "<p>Od 1. 2. 2027 platí tyto ceny:</p>" + line), news);
  assert.deepEqual(await say("Jaké jsou ceny?", "<p>Kinovka Klid – 249 Kč měsíčně od 1. 2. 2027</p>"), news);
  assert.deepEqual(await say("Jaké jsou ceny?", "<p>Od 1. 2. 2027 bude Kinovka Klid stát 249 Kč.</p>"), news);
  assert.deepEqual(await say("Kolik bude stát Kinovka od 1. února?", line), [["UNKNOWN", "UNCERTAIN_VALIDITY", 249]], "no year");
  assert.deepEqual(await say("Kolik stála Kinovka?", "<p>Původní ceny:</p>" + line), [["INFO", "PAST_PRICE", 249]]);
  assert.deepEqual(await say("Kolik stojí Kinovka?", line), [["FAIL", "STATED_PRICE", 249]]);
  assert.deepEqual(await say("Kolik stojí Kinovka?", "<p>Kinovka Klid stojí aktuálně 249 Kč měsíčně</p>"), [["FAIL", "STATED_PRICE", 249]]);
});
test("a true difference of today is 50 Kč against the FAQ, the data and both", async () => {
  const faq = question("Kolik stojí Kinovka?", "<table><thead><tr><th>Tarif</th><th>Původní cena</th><th>Aktuální cena</th><th>Úspora</th></tr></thead><tbody><tr><td>Kinovka Klid</td><td>299 Kč</td><td>249 Kč</td><td>50 Kč</td></tr></tbody></table>", false);
  const data = [product("Kinovka Klid", [["Kinovka Klid – samostatně", 249]])];
  for (const [html, sources] of [
    [page("Kinovka", halves() + faq), ["faq"]],
    [page("Kinovka", halves(), data), ["structured"]],
    [page("Kinovka", halves() + faq, data), ["structured", "faq"]],
  ]) {
    const report = await open(html, at(DECEMBER));
    const klid = shownCard(report, "Kinovka Klid");
    assert.equal(Number(klid.amount), 199);
    const failed = klid.comparisons.filter((c) => c.status === "FAIL");
    assert.deepEqual(failed.map((c) => [c.source, c.difference]), sources.map((x) => [x, 50]));
    assert.equal(report.visiblePrices.flatMap((v) => v.comparisons).filter((c) => c.status === "FAIL").length, sources.length);
  }
});
test("a declared price of the future does not contradict the card of today", async () => {
  const data = product("Kinovka Klid", [["Kinovka Klid – samostatně", 199], ["Kinovka Klid – samostatně", 249]]);
  data.offers[0].validThrough = "2027-01-31";
  data.offers[1].validFrom = "2027-02-01";
  const verdict = async (time) => {
    const klid = shownCard(await open(page("Kinovka", halves(), [data]), at(time)), "Kinovka Klid");
    return [Number(klid.amount), klid.comparisons.filter((c) => c.field === "price" && c.status !== "UNKNOWN").map((c) => [c.status, c.difference ?? 0])];
  };
  assert.deepEqual(await verdict(DECEMBER), [199, [["PASS", 0]]]);
  assert.deepEqual(await verdict(EVE), [199, [["PASS", 0]]]);
  assert.deepEqual(await verdict(MIDNIGHT), [199, [["FAIL", 50]]]);
});
test("an ordinary page without a notice and a FAQ reads the card at any time", async () => {
  for (const time of [DECEMBER, MIDNIGHT, "2030-06-01T00:00:00Z"])
    assert.equal(current(await open(page("Kinovka", halves()), at(time))).length, 7);
});
test("a price without tax is not held against one that does not say so", async () => {
  const seen = async (line) => {
    const body = card("Firemní Klid", prices('<strong>164,47 Kč</strong><div class="d3-text"><p>bez DPH</p></div>')) + question("Kolik stojí?", `<p>${line}</p>`, false);
    return faqOf(only(await open(page("Firemní tarify", body), at(DECEMBER)), 164.47));
  };
  assert.deepEqual(await seen("Firemní Klid – 199 Kč"), [["UNKNOWN", "DIFFERENT_TAX_BASIS", 199]]);
  assert.deepEqual(await seen("Firemní Klid – 199 Kč s DPH"), [["UNKNOWN", "DIFFERENT_TAX_BASIS", 199]]);
  assert.deepEqual(await seen("Firemní Klid – 164,47 Kč bez DPH"), [["PASS", "STATED_PRICE", 164.47]]);
  assert.deepEqual(await seen("Firemní Klid – 165,47 Kč bez DPH"), [["FAIL", "STATED_PRICE", 165.47]]);
});
test("an announced column on the page itself is not the price of today", async () => {
  const table = "<h2>Ceník</h2><table><thead><tr><th>Tarif</th><th>Cena</th><th>Nová cena od 1. 2. 2027</th></tr></thead><tbody><tr><td>Kinovka Klid</td><td>199 Kč</td><td>249 Kč</td></tr></tbody></table>";
  const roles = async (time) => (await open(page("Kinovka", table), at(time))).visiblePrices.map((v) => [Number(v.amount), v.role, v.current]);
  assert.deepEqual(await roles(DECEMBER), [[199, "current", true], [249, "following", false]]);
});

// ----------------------------- four static counters of #9, now with a motion
const animate = (tab, from, to) =>
  tab.evaluate(
    ([from, to]) =>
      new Promise((done) => {
        const el = document.querySelector(".d3-show--number");
        let i = 0;
        const step = () => {
          el.textContent = Math.round(from + ((to - from) * ++i) / 20);
          i < 20 ? requestAnimationFrame(step) : done();
        };
        requestAnimationFrame(step);
      }),
    [from, to],
  );
const rest = (tab, n = 45) =>
  tab.evaluate((n) => new Promise((done) => { const f = () => (n-- ? requestAnimationFrame(f) : done()); f(); }), n);
const channels = (report) => report.results.filter((r) => r.propertyKey === "channels.total" && r.status !== "INFO").map((r) => r.status);
for (const [id, expected] of [
  ["n1-finished-counter", "PASS"],
  ["n1-finished-counter-changed", "FAIL"],
  ["control-campaign", "PASS"],
  ["control-campaign-changed", "FAIL"],
])
  test(`the counter of ${id} is decided once its animation was seen to end`, async () => {
    const { html } = CASES.find((c) => c.page === id);
    await open(html, async (tab) => {
      const final = Number(await tab.textContent(".d3-show--number"));
      assert.deepEqual(channels(await read(tab)), ["UNKNOWN"], "a still picture proves nothing");
      await animate(tab, 0, final);
      assert.deepEqual(channels(await read(tab)), ["UNKNOWN"], "just written");
      await rest(tab);
      assert.deepEqual(channels(await read(tab)), [expected]);
    });
  });
test("an animation that ends at a real zero is decided as zero", async () => {
  const { html } = CASES.find((c) => c.page === "n1-finished-counter");
  await open(html, async (tab) => {
    await read(tab);
    await animate(tab, 40, 0);
    await rest(tab);
    assert.deepEqual(channels(await read(tab)), ["FAIL"], "0 against 110");
  });
  await open(html.replace("zahrnuje 110 ", "zahrnuje 0 "), async (tab) => {
    await read(tab);
    await animate(tab, 40, 0);
    await rest(tab);
    assert.deepEqual(channels(await read(tab)), ["PASS"], "0 against 0");
  });
});
