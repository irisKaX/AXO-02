// 04 and 05 · P1. A declaration decides only about the same offer at the same
// time, and one sentence means the same whatever elements carry it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { analyze, box, card, current, data, decided, faq, page, priced, read, verdicts, VIEWS } from "./lib.mjs";

const mon = card(box("317 Kč / měsíc"));
const say = (s) => faq(`<p>Jantar – ${s}</p>`);
const open = (tab) => tab.evaluate(() => (document.getElementById("a").hidden = false));
const reasons = (report, amount) =>
  report.visiblePrices.filter((v) => Number(v.amount) === amount).flatMap((v) => v.comparisons.filter((c) => c.status !== "PASS" && c.status !== "FAIL").map((c) => c.reasonCode));

/** id: [body, structured data, verdicts on the visible price] */
const COMPARED = {
  "FAQ per month": [mon + say("317 Kč / měsíc"), "", [[317, "faq", "PASS", 317]]],
  "FAQ per month, one more": [mon + say("318 Kč / měsíc"), "", [[317, "faq", "FAIL", 318]]],
  "FAQ without a period": [mon + say("317 Kč"), "", [[317, "faq", "PASS", 317]]],
  "FAQ per year, same number": [mon + say("317 Kč / rok"), "", []],
  "FAQ per year, twelve times": [mon + say("3804 Kč / rok"), "", []],
  "FAQ for a message": [card(box("317 Kč")) + say("50 Kč za SMS"), "", []],
  "FAQ from another tax basis": [card(box("317 Kč", "bez DPH")) + say("383,57 Kč s DPH"), "", []],
  "FAQ of the same tax basis": [card(box("317 Kč", "bez DPH")) + say("318 Kč bez DPH"), "", [[317, "faq", "FAIL", 318]]],
  "FAQ in another currency": [card(box("317 Kč")) + say("317 EUR"), "", [[317, "faq", "FAIL", 317]]],
  "FAQ starting price": [card(box("od 317 Kč")) + say("317 Kč"), "", []],
  "FAQ from a day to come, day first": [mon + say("od 1. 2. 2027 za 349 Kč"), "", []],
  "FAQ from a day to come, day last": [mon + say("349 Kč od 1. 2. 2027"), "", []],
  "month and year side by side": [card(box("317 Kč / měsíc", "měsíčně") + box("3804 Kč / rok", "ročně")) + say("317 Kč měsíčně"), "", [[317, "faq", "PASS", 317]]],
  "data per month": [mon, data(["Jantar", 317]), [[317, "structured", "PASS", 317]]],
  "data per month, one more": [mon, data(["Jantar", 318]), [[317, "structured", "FAIL", 318]]],
  "data per year": [mon, data(["Jantar", 317, {}, "běžná cena na rok"]), []],
  "data for the whole, card per GB": [card(box("317 Kč / GB")), data(["Jantar", 317]), []],
  "data for the whole, card per SMS": [card(box("317 Kč za SMS")), data(["Jantar", 327]), []],
  "data per month, card once": [card(box("Jednorázově 317 Kč")), data(["Jantar", 317]), []],
  "data from a day to come": [mon, data(["Jantar", 390, { validFrom: "2027-02-01" }]), []],
  "data to a past day": [mon, data(["Jantar", 390, { validThrough: "2025-02-01" }]), []],
  "the same amount from a day to come": [mon, data(["Jantar", 317, { validFrom: "2027-02-01" }]), []],
  "data from a past day": [mon, data(["Jantar", 390, { validFrom: "2026-02-01" }]), [[317, "structured", "FAIL", 390]]],
  "data of another service": [mon, data(["Opál", 317]), []],
  "card from a day to come": [card(box("317 Kč od 1. 2. 2027")), data(["Jantar", 317]), []],
  "card to a past day": [card(box("317 Kč do 1. 1. 2026")), data(["Jantar", 317]), []],
};
for (const view of VIEWS)
  for (const [id, [body, sd, expected]] of Object.entries(COMPARED))
    test(`04 ${id}, ${view}`, async () => {
      for (const act of body.includes("d3-faq") ? [undefined, open] : [undefined]) {
        const { report } = await read(page(body, sd), { view, act });
        assert.deepEqual(verdicts(report), expected, JSON.stringify(report.visiblePrices.map((v) => [v.amount, v.role, v.current, v.comparisons])));
        const amounts = decided(report).map((r) => [r.status, r.actual.normalized]);
        assert.deepEqual(amounts, expected.filter((v) => v[1] === "structured").map((v) => [v[2], String(v[3])]), "OFFER.AMOUNT");
        if (!expected.length) assert.ok(report.visiblePrices.length);
      }
    });
test("04 every statement that decides nothing keeps its reason", async () => {
  const of = async (body, sd = "") => reasons((await read(page(body, sd))).report, 317);
  assert.ok((await of(mon + say("3804 Kč / rok"))).includes("DIFFERENT_PERIOD"));
  assert.ok((await of(mon + say("50 Kč za SMS"))).includes("DIFFERENT_SUBJECT"));
  assert.ok((await of(mon + say("od 1. 2. 2027 za 349 Kč"))).includes("ANNOUNCED_PRICE"));
  assert.ok((await of(mon + say("349 Kč od 1. 2. 2027"))).includes("ANNOUNCED_PRICE"));
  assert.ok((await of(card(box("317 Kč", "bez DPH")) + say("383,57 Kč s DPH"))).includes("DIFFERENT_TAX_BASIS"));
  assert.ok((await of(mon, data(["Jantar", 390, { validFrom: "2027-02-01" }]))).includes("ANNOUNCED_PRICE"));
  assert.ok((await of(mon, data(["Jantar", 390, { validThrough: "2025-02-01" }]))).includes("PAST_PRICE"));
  assert.ok((await of(card(box("317 Kč / GB")), data(["Jantar", 317]))).length);
});
test("04 a declared price decides from midnight in Prague", async () => {
  const { snapshot } = await read(page(mon, data(["Jantar", 390, { validFrom: "2027-02-01" }])));
  assert.deepEqual(verdicts(analyze(snapshot, "2027-01-31T22:59:59Z")), []);
  assert.deepEqual(verdicts(analyze(snapshot, "2027-01-31T23:00:00Z")), [[317, "structured", "FAIL", 390]]);
});

const boxes = (...list) => `<div class="d3-tariff"><h3>Jantar</h3><div class="d3-tariff__price-container"><div class="d3-tariff__price-comparison">${list.join("")}</div></div></div>`;
const b = "d3-tariff__price-comparison__box";
const PHASES = {
  "one line": card(box("317 Kč první 3 měsíce, poté 490 Kč měsíčně")),
  "one line, no comma": card(box("317 Kč první 3 měsíce poté 490 Kč měsíčně")),
  "one line, a pak": card(box("317 Kč první 3 měsíce a pak 490 Kč měsíčně")),
  "line break": card(box("317 Kč první 3 měsíce<br>poté 490 Kč měsíčně")),
  "spans": card(box("<span>317 Kč</span> <span>první 3 měsíce,</span> <span>poté</span> <span>490 Kč</span> <span>měsíčně</span>")),
  "paragraphs": `<div class="d3-tariff"><h3>Jantar</h3><p>317 Kč první 3 měsíce</p><p>poté 490 Kč měsíčně</p></div>`,
  "paragraphs in one box": boxes(`<div class="${b}"><p>317 Kč první 3 měsíce</p><p>poté 490 Kč měsíčně</p></div>`),
  "bold amounts": `<div class="d3-tariff"><h3>Jantar</h3><p><b>317 Kč</b> první 3 měsíce, poté <b>490 Kč</b> měsíčně</p></div>`,
  "two boxes": card(box("317 Kč první 3 měsíce") + box("poté 490 Kč měsíčně")),
  "two boxes, words in labels": card(box("317 Kč", "první 3 měsíce") + box("490 Kč", "poté měsíčně")),
  "two boxes, from a month": card(box("317 Kč", "první 3 měsíce") + box("490 Kč", "od 4. měsíce")),
};
const DATED = {
  "date in the line": card(box("317 Kč") + box("399 Kč od 1. 2. 2027")),
  "date in the label": card(box("317 Kč") + box("399 Kč", "od 1. 2. 2027")),
  "date in the label with words": card(box("317 Kč") + box("399 Kč", "nová cena od 1. února 2027")),
  "date below": card(box("317 Kč") + `<div class="${b}"><strong>399 Kč</strong><div>od 1. 2. 2027</div></div>`),
  "date above": card(box("317 Kč") + `<div class="${b}"><div>Od 1. 2. 2027</div><strong>399 Kč</strong></div>`),
  "paragraphs": `<div class="d3-tariff"><h3>Jantar</h3><p>317 Kč</p><p>399 Kč od 1. 2. 2027</p></div>`,
};
for (const view of VIEWS) {
  for (const [id, body] of Object.entries(PHASES))
    test(`05 first 317, then 490: ${id}, ${view}`, async () => {
      const { report } = await read(page(body), { view });
      assert.deepEqual(priced(report).map(([a, r, c]) => [a, c ? "now" : r, c]), [[317, "now", true], [490, "following", false]]);
      assert.deepEqual(report.visiblePrices.map((v) => v.status), ["READ", "READ"]);
    });
  for (const [id, body] of Object.entries(DATED))
    test(`05 399 from February: ${id}, ${view}`, async () => {
      const { snapshot, report } = await read(page(body + say("317 Kč měsíčně"), data(["Jantar", 317])), { view });
      assert.deepEqual(current(report), [317]);
      assert.deepEqual(priced(report).filter(([a]) => a === 399), [[399, "following", false]]);
      assert.deepEqual(verdicts(report, "faq"), [[317, "faq", "PASS", 317]]);
      // The day comes and nobody changed the page: 399 is a current price then.
      assert.ok(current(analyze(snapshot, "2027-01-31T23:00:00Z")).includes(399) || analyze(snapshot, "2027-01-31T23:00:00Z").visiblePrices.some((v) => Number(v.amount) === 399 && v.role !== "following"));
    });
}
test("05 a table keeps its meaning under a group header", async () => {
  const rows = "<tr><th>Jantar</th><td>317 Kč</td><td>275 Kč</td></tr><tr><th>Opál</th><td>417 Kč</td><td>375 Kč</td></tr>";
  const plain = `<table><tr><th>Tarif</th><th>Samostatně</th><th>S O₂ Spolu</th></tr>${rows}</table>`;
  const grouped = [
    `<table><tr><td></td><th colspan="2">Cena</th></tr><tr><th>Tarif</th><th>Samostatně</th><th>S O₂ Spolu</th></tr>${rows}</table>`,
    `<table><thead><tr><th rowspan="2">Tarif</th><th colspan="2" scope="colgroup">Cena</th></tr><tr><th scope="col">Samostatně</th><th scope="col">S O₂ Spolu</th></tr></thead><tbody>${rows}</tbody></table>`,
    plain.replaceAll("<th>Jantar", '<th scope="rowgroup">Jantar').replaceAll("<th>Samostatně", '<th scope="colgroup">Samostatně'),
  ];
  const of = async (html) => (await read(page(html))).report.visiblePrices.map((v) => [v.product.name, v.variant.mode, Number(v.amount), v.status]);
  const expected = await of(plain);
  assert.deepEqual(expected.map((x) => x[3]), Array(4).fill("READ"));
  for (const html of grouped) assert.deepEqual(await of(html), expected);
});
test("05 a group header with a date keeps the whole group for later", async () => {
  const html = `<table><tr><th>Tarif</th><th>Cena nyní</th><th colspan="2">Od 1. 2. 2027</th></tr><tr><th></th><th></th><th>Samostatně</th><th>S O₂ Spolu</th></tr><tr><th>Jantar</th><td>317 Kč</td><td>349 Kč</td><td>299 Kč</td></tr></table>`;
  assert.deepEqual(current((await read(page(html))).report), [317]);
});
test("05 a heading that explains something is no product", async () => {
  const { report } = await read(page(`<article><h2>Jak platit</h2><p>317 Kč měsíčně</p></article>`));
  assert.ok(!report.visiblePrices.some((v) => v.product.name === "Jak platit" && v.status === "READ"));
});
test("04 a number of messages in the name of a tariff is no unit", async () => {
  const { report } = await read(page(`<div class="d3-tariff"><h3>Machine 120 SMS</h3><p>69 Kč měsíčně</p></div>`, data(["Machine 120 SMS", 69])));
  assert.deepEqual(verdicts(report), [[69, "structured", "PASS", 69]]);
});
const rates = (rows, heads = ["Položka", "Cena"]) => `<table><tr>${heads.map((h) => `<th>${h}</th>`).join("")}</tr>${rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join("")}</table>`;
test("04 two amounts of one cell explain each other's tax, but only at a rate of VAT", async () => {
  const taxes = async (cell) => (await read(page(rates([["Hovory", cell]])))).report.visiblePrices.map((v) => [Number(v.amount), v.variant.tax, v.unit ?? null]);
  assert.deepEqual(await taxes("35 Kč/min. (42,35 Kč s DPH)"), [[35, "without", "min"], [42.35, "included", "min"]]);
  assert.deepEqual(await taxes("3,23 Kč/MB (3,90 Kč/MB s DPH)"), [[3.23, "without", "MB"], [3.9, "included", "MB"]]);
  assert.deepEqual((await taxes("121 Kč (100 Kč bez DPH)")).map((x) => x[1]), ["included", "without"]);
  assert.deepEqual((await taxes("35 Kč/min. (49 Kč s DPH)"))[0][1], null);
  assert.deepEqual((await taxes("35 Kč/min."))[0][1], null);
});
test("05 a prize in a table of results is no price of an offer", async () => {
  const facts = rates([["Vítěz", "Filip"], ["Výhra", "2 000 000 Kč"]], ["Soutěž", "Výsledky"]);
  assert.deepEqual(current((await read(page(facts))).report), []);
  assert.deepEqual(current((await read(page(rates([["Jantar", "317 Kč"]])))).report), [317]);
  assert.deepEqual(current((await read(page(rates([["Jantar", "317 Kč"], ["Onyx", "489 Kč"]], ["Název", "Základ"])))).report), [317, 489]);
});
test("04 a trial next to a monthly price without tax does not block the comparison", async () => {
  const cloud = `<div class="d3-tariff"><h3>Jantar</h3><p>Nyní na 30 dní zdarma</p><p>317 Kč / měsíc</p><p>cena je bez DPH</p></div>`;
  for (const [price, status] of [[317, "PASS"], [318, "FAIL"]]) {
    const { report } = await read(page(cloud, data(["Jantar", price, {}, "běžná cena na měsíc bez DPH"])));
    assert.deepEqual(verdicts(report), [[317, "structured", status, price]]);
  }
});
test("05 the contents of a tariff named by its card title stay its price", async () => {
  const card = (title) => `<div class="d3-tariff"><h3>${title}</h3><p>499 Kč měsíčně</p></div>`;
  for (const [title, product] of [["Co získáte v tarifu pro seniory", "Co získáte v tarifu pro seniory"], ["Co je potřeba k objednávce", null]]) {
    const { report } = await read(page(card(title)));
    assert.deepEqual(report.visiblePrices.map((v) => v.product.name), [product]);
  }
});
test("05 both ends of a range in words", async () => {
  const { snapshot } = await read(page(card(box("317 až 480 Kč"))));
  assert.deepEqual(snapshot.priceSources.map((s) => [s.kind, s.amount, s.endAmount]), [["range", "317", "480"]]);
});
