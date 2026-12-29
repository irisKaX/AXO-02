// 08 · P2. The evaluation itself is tested: a wrong product, variant, tax, role,
// period, unit, state or source has to fail even when the amount is the same.
import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluate, exitCode, observed, regressions, totals } from "../visible/evaluate.mjs";
import { box, card, data, faq, page as html, read } from "./lib.mjs";

const want = (id, product, amount, more = {}) => ({ id, product, variant: null, amount, currency: "CZK", role: "current", kind: "tariff", views: ["desktop"], ...more });
const got = (id, product, amount, more = {}) => ({ id, sourceId: "s" + id, linked: true, product, variant: null, label: null, mode: null, tax: null, role: "current", from: false, amount, currency: "CZK", current: true, kind: "card", period: null, unit: null, status: "READ", reason: "VISIBLE_PRICE", structured: [], faq: [], ...more });
const run = (prices, list, more = {}) => evaluate({ prices, ...more }, "desktop", list);
const outcome = (...args) => run(...args).rows.map((r) => [r.id, r.outcome, r.reason]);

const net = want("a", "Jantar 100 GB", 317, { tax: "without", period: "billing:1M", unit: null, from: false });
const right = { tax: "without", period: "billing:1M" };
test("08 the same price of another offer is not the expected one", () => {
  assert.deepEqual(outcome([net], [got("1", "Jantar 100 GB", 317, right)]), [["a", "read", "READ"]]);
  for (const [more, reason, name] of [
    [{ ...right, tax: "included" }, "PRODUCT+TAX", "Jantar"],
    [right, "PRODUCT", "Jantar"],
    [right, "PRODUCT", "Jantar 100 GB Pro"],
    [{ ...right, tax: null }, "TAX"],
    [{ ...right, mode: "o2-spolu" }, "MODE"],
    [{ ...right, role: "previous", current: false }, "ROLE+CURRENT"],
    [{ ...right, current: false }, "CURRENT"],
    [{ ...right, period: "billing:1Y" }, "PERIOD"],
    [{ ...right, unit: "sms" }, "UNIT"],
    [{ ...right, from: true }, "FROM"],
    [{ ...right, kind: "table" }, "TABLE"],
    [{ ...right, linked: false }, "SOURCE"],
  ])
    assert.deepEqual(outcome([net], [got("1", name ?? "Jantar 100 GB", 317, more)]), [["a", "wrong", reason]]);
  assert.deepEqual(outcome([net], [got("1", "Jantar 100 GB", 317, { ...right, currency: "EUR" })]), [["a", "lost", "NOT_FOUND"]]);
});
test("08 every offer is counted once and what nobody expected is reported", () => {
  const two = [want("a", "Jantar", 317), want("b", "Jantar", 317, { variant: "v O₂ Spolu" })];
  assert.deepEqual(outcome(two, [got("1", "Jantar", 317)]), [["a", "read", "READ"], ["b", "lost", "NOT_FOUND"]]);
  const more = run([two[0]], [got("1", "Jantar", 317), got("2", "Onyx", 489), got("3", "Jantar", 317)]);
  assert.deepEqual([more.extra.map((e) => e.id), more.noted.map((e) => [e.id, e.repeats])], [["2"], [["3", "1"]]]);
});
test("08 a missing label is listed, a foreign one fails", () => {
  const licence = want("a", "Jantar", 317, { variant: "Licence" });
  const row = (more) => run([licence], [got("1", "Jantar", 317, more)]).rows[0];
  assert.deepEqual([row({}).outcome, row({}).omitted, totals([row({})]).omitted], ["read", "Licence", 1]);
  assert.deepEqual([row({ label: "Licence" }).outcome, row({ label: "Licence" }).omitted], ["read", undefined]);
  assert.equal(row({ variant: "Pronájem" }).reason, "VARIANT");
});
const pass = (declared = 317) => [{ status: "PASS", declared: String(declared) }];
const fail = (declared) => [{ status: "FAIL", declared: String(declared) }];
test("08 the verdict is judged apart from the reading", () => {
  const errors = (w, structured, more) => {
    const r = run([w], [got("1", "Jantar", 317, { structured })], more);
    return [r.rows[0].outcome, r.rows[0].compared.structured.error ?? null, r.missed.length];
  };
  const j = want("a", "Jantar", 317);
  const known = { contradictions: [{ id: "a", source: "structured", amount: 317, declared: 327 }] };
  assert.deepEqual(errors({ ...j, declared: 317 }, pass()), ["read", null, 0]);
  assert.deepEqual(errors({ ...j, declared: 327 }, pass()), ["read", "FALSE_MATCH", 0]);
  assert.deepEqual(errors({ ...j, declared: null }, pass()), ["read", "FALSE_MATCH", 0]);
  assert.deepEqual(errors({ ...j, declared: 317 }, fail(327)), ["read", "FALSE_DIFFERENCE", 0]);
  assert.deepEqual(errors(j, fail(327)), ["read", "FALSE_DIFFERENCE", 0]);
  assert.deepEqual(errors(j, fail(327), known), ["read", null, 0]);
  assert.deepEqual(errors(j, fail(337), known), ["read", "FALSE_DIFFERENCE", 0]);
  assert.deepEqual(errors(j, [], known), ["read", null, 1]);
  assert.deepEqual(errors(j, pass(), known), ["read", "FALSE_MATCH", 1]);
});
test("08 a correct verdict that became unknown is a regression by ID", () => {
  const rows = (structured, more) => run([want("a", "Jantar", 317)], [got("1", "Jantar", 317, { structured, ...more })]).rows;
  const unknown = [{ status: "UNKNOWN", reasonCode: "UNSURE" }];
  assert.deepEqual(regressions(rows(pass()), rows(pass())), []);
  assert.deepEqual(regressions(rows(pass()), rows(unknown)), [{ id: "a", what: "structured: match → none UNSURE" }]);
  assert.deepEqual(regressions(rows(pass()), rows(pass(), { role: "limit" })).length, 1);
  assert.deepEqual(regressions(rows([]), []), [{ id: "a", what: "missing" }]);
  // A false difference that disappeared is a repair.
  assert.deepEqual(regressions(rows(fail(327)), rows([])), []);
});
test("08 an unmeasured page never ends like a success", () => {
  assert.deepEqual([exitCode({ blocked: 0, errors: 0 }), exitCode({ blocked: 1, errors: 0 }), exitCode({ blocked: 1, errors: 2 })], [0, 3, 1]);
});
test("08 two cards that swapped their equal prices are found by their place", async () => {
  const { snapshot, report } = await read(html(card(box("317 Kč")) + card(box("317 Kč"), "Onyx") + faq("<p>Jantar – 317 Kč měsíčně</p>"), data(["Jantar", 317], ["Onyx", 317])));
  const prices = [want("a", "Jantar", 317, { variant: "samostatně", declared: 317 }), want("b", "Onyx", 317, { variant: "samostatně", declared: 317 })];
  const list = observed(snapshot, report);
  const good = evaluate({ prices }, "desktop", list, snapshot);
  assert.deepEqual([good.rows.map((r) => r.outcome), good.extra, good.missed], [["read", "read"], [], []]);
  const [x, y] = list.filter((g) => g.kind === "card");
  [x.product, y.product] = [y.product, x.product];
  assert.deepEqual(evaluate({ prices }, "desktop", list, snapshot).rows.map((r) => r.reason), ["PLACE", "PLACE"]);
});
