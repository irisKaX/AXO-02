// 07 and 09 · P2. A name needs a reference that can be followed, and a
// contradiction is found and counted wherever it comes from.
import assert from "node:assert/strict";
import { test } from "node:test";
import { analyze, box, card, current, data, decided, faq, page, read } from "./lib.mjs";

const mon = card(box("317 Kč / měsíc"));
const table = `<table><tr><th>Tarif</th><th>Samostatně</th></tr><tr><th>Jantar</th><td>317 Kč</td></tr></table>`;
const block = `<section><h2>Jantar</h2><p><strong>317 Kč</strong> měsíčně</p></section>`;
// The fixture has no description and skips a heading level; only prices matter.
const wrong = (report) => report.results.filter((r) => r.status === "FAIL" && /^(OFFER|PRICE)\./.test(r.ruleId)).map((r) => r.id);
const change = (snapshot, edit) => {
  const copy = structuredClone(snapshot);
  for (const s of copy.priceSources) edit(s, copy);
  return analyze(copy);
};
const unnamed = (report, why) => {
  assert.ok(report.visiblePrices.length, "the amount stays");
  for (const v of report.visiblePrices)
    assert.deepEqual([Number(v.amount), v.status, v.product.name], [317, "UNASSIGNED", null], why);
  assert.deepEqual(decided(report), [], why);
  assert.ok(report.diagnostics.some((d) => d.code === "INVALID_PRICE_REFERENCE"), why);
  assert.equal(report.coverage.priceSources.status, "partial", why);
  assert.deepEqual(wrong(report), [], why);
};
const BROKEN = {
  card: [mon, {
    "missing card": (s) => (s.offer.cardId = "bad-card"),
    "missing heading": (s) => (s.offer.headingId = "bad-heading"),
    "no heading at all": (s) => (s.offer.headingId = null),
    "missing box": (s) => (s.offer.boxId = "bad-box"),
    "another name": (s) => (s.offer.name = "Cizí výrobek"),
    "a heading that is no heading": (s) => (s.offer.headingId = s.nodeId),
    "a heading outside the card": (s, d) => (s.offer.headingId = d.headings.find((h) => h.level === 1).nodeId),
    "a card that does not hold the price": (s, d) => (s.offer.cardId = d.headings.find((h) => h.level === 1).nodeId),
    "everything replaced": (s) => Object.assign(s.offer, { cardId: null, headingId: null, name: "", nameStatus: "unknown", block: { name: "Cizí výrobek", id: "bad-card", headingId: "bad-heading" } }),
  }],
  table: [table, {
    "missing table": (s) => (s.table.tableId = "bad-table"),
    "missing row": (s) => (s.table.rowId = "bad-row"),
    "missing column": (s) => (s.table.columnId = "bad-column"),
    "missing cell": (s) => (s.table.cellId = "bad-cell"),
    "another row name": (s) => (s.table.row = "Jiný výrobek"),
    "another column name": (s) => (s.table.column = "S O₂ Spolu"),
    "row and column swapped": (s) => ([s.table.rowId, s.table.columnId] = [s.table.columnId, s.table.rowId]),
    "all of them": (s) => (s.table = { row: "Jiný výrobek", column: "cena", rowId: "bad-row", columnId: "bad-column", tableId: "bad-table" }),
  }],
  block: [block, {
    "missing block": (s) => (s.offer.block.id = "bad-card"),
    "missing block heading": (s) => (s.offer.block.headingId = "bad-heading"),
    "another block name": (s) => (s.offer.block.name = "Cizí výrobek"),
  }],
};
for (const [kind, [html, edits]] of Object.entries(BROKEN))
  test(`07 ${kind}: a reference that leads nowhere names nothing`, async () => {
    const { snapshot, report } = await read(page(html, data(["Jantar", 317])));
    assert.deepEqual(report.visiblePrices.map((v) => [v.status, v.product.name]), [["READ", "Jantar"]]);
    assert.ok(!report.diagnostics.length, JSON.stringify(report.diagnostics));
    for (const [why, edit] of Object.entries(edits)) unnamed(change(snapshot, edit), why);
  });
test("07 a table inside a card cannot borrow a foreign row", async () => {
  const { snapshot } = await read(page(mon, data(["Jantar", 317])));
  unnamed(change(snapshot, (s) => (s.table = { row: "Jiný výrobek", column: "cena", rowId: "bad-row", columnId: "bad-column", tableId: "bad-table" })), "table on a card");
});
test("07 an unusable rectangle decides nowhere", async () => {
  const { snapshot } = await read(page(mon, data(["Jantar", 317])));
  const report = change(snapshot, (s) => (s.visibility.rect = []));
  assert.deepEqual([current(report), decided(report)], [[], []]);
});
test("07 an unknown producer version is refused", async () => {
  const { snapshot } = await read(page(mon));
  assert.deepEqual(analyze({ ...snapshot, version: "9.9.9" }).diagnostics, [{ code: "UNSUPPORTED_INPUT" }]);
});

const say = (...lines) => faq(lines.map((s) => `<p>Jantar – ${s}</p>`).join(""));
const stated = (report, status = "FAIL") => report.results.filter((r) => r.ruleId === "PRICE.STATED" && r.status === status);
const count = (report) => report.results.reduce((all, r) => ({ ...all, [r.status]: (all[r.status] ?? 0) + 1 }), { PASS: 0, FAIL: 0, UNKNOWN: 0, NOT_APPLICABLE: 0 });
test("09 one contradiction of the FAQ is one result, counted and traceable", async () => {
  const { report } = await read(page(mon + say("327 Kč měsíčně")));
  const [found, ...more] = stated(report);
  assert.deepEqual([more.length, found.expected.normalized, found.actual.normalized, found.context.difference], [0, "317", "327", 10]);
  assert.deepEqual(report.totals, count(report));
  assert.deepEqual(wrong(report), [found.id]);
  assert.ok(report.sections.offers.includes(found.id));
  const [item] = report.visiblePrices;
  assert.equal(found.context.visibleId, item.id);
  assert.deepEqual(item.comparisons.filter((c) => c.source === "faq").map((c) => c.resultId), [found.id]);
  for (const id of found.evidenceIds) assert.ok(report.evidence.some((e) => e.id === id));
  assert.deepEqual(report.priceSummary, { version: "1.0", visible: 1, current: 1, read: 1, compared: 1, confirmed: 0, contradicted: 1, contradictions: [{ visibleIds: [item.id], resultIds: [found.id] }], bySource: { structured: 0, faq: 1 } });
});
test("09 two independent sources are two contradictions of one price", async () => {
  const { report } = await read(page(mon + say("327 Kč měsíčně"), data(["Jantar", 327])));
  assert.equal(stated(report).length, 1);
  assert.equal(decided(report).filter((r) => r.status === "FAIL").length, 1);
  assert.deepEqual([report.priceSummary.contradicted, report.priceSummary.bySource], [1, { structured: 1, faq: 1 }]);
  assert.equal(report.priceSummary.contradictions[0].resultIds.length, 2);
});
test("09 a repeated statement is one finding with all its evidence", async () => {
  const { report } = await read(page(mon + say("327 Kč měsíčně", "327 Kč měsíčně", "327 Kč / měsíc")));
  const [found, ...more] = stated(report);
  assert.equal(more.length, 0);
  assert.equal(found.context.statements.length, 3);
  assert.equal(report.priceSummary.bySource.faq, 1);
});
test("09 an offer shown in a card and in a table is contradicted once", async () => {
  const { report } = await read(page(mon + table + say("327 Kč měsíčně")));
  assert.equal(report.visiblePrices.filter((v) => v.status === "READ").length, 2);
  const [one, ...more] = report.priceSummary.contradictions;
  assert.deepEqual([more.length, one.visibleIds.length, report.priceSummary.contradicted, report.priceSummary.bySource.faq], [0, 2, 1, 1]);
});
test("09 statements that disagree with each other are no contradiction of the card", async () => {
  const { report } = await read(page(mon + say("327 Kč měsíčně", "337 Kč měsíčně")));
  assert.deepEqual([stated(report).length, stated(report, "UNKNOWN").length, report.priceSummary.contradicted], [0, 2, 0]);
});
test("09 a confirmation and an announcement are results as well", async () => {
  const { report } = await read(page(mon + say("317 Kč měsíčně", "349 Kč od 1. 2. 2027")));
  assert.deepEqual([stated(report, "PASS").length, stated(report, "NOT_APPLICABLE").map((r) => r.reasonCode)], [1, ["ANNOUNCED_PRICE"]]);
  assert.deepEqual(report.totals, count(report));
  assert.deepEqual([report.priceSummary.confirmed, report.priceSummary.contradicted], [1, 0]);
});
test("09 the state of the answer changes no count", async () => {
  const html = page(mon + say("327 Kč měsíčně"), data(["Jantar", 327]));
  const closed = (await read(html)).report.priceSummary;
  const opened = (await read(html, { act: (tab) => tab.evaluate(() => (document.getElementById("a").hidden = false)) })).report.priceSummary;
  assert.deepEqual(opened.bySource, closed.bySource);
});
