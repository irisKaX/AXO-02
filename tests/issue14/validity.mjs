// Issue 14, part 1. A declared price speaks about today only within the time
// that its own offer states, whichever field or sentence states it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { analyze, box, card, consistent, faq, jantar, ld, monthly, offer, said, snapshot, spec, VIEWS } from "./lib.mjs";

const T = {
  before: "2027-01-31T22:59:59.999Z",
  first: "2027-01-31T23:00:00Z",
  last: "2027-03-31T21:59:59.999Z",
  after: "2027-03-31T22:00:00Z",
};
const NAME = "Jantar měsíčně – cena platí od 1. 2. 2027 do 31. 3. 2027";
/** verdicts at the four edges of February and March 2027 */
function edges(snap, amount = 273) {
  return Object.fromEntries(
    Object.entries(T).map(([key, time]) => {
      const report = analyze(snap, time);
      consistent(assert, report);
      assert.ok(report.visiblePrices.some((v) => Number(v.amount) === amount && v.current), "platí cena z karty");
      return [key, said(report, amount)];
    }),
  );
}
const verdict = (declared, shown = 273) => (declared === shown ? [["PASS", declared, 0]] : [["FAIL", declared, declared - shown]]);
function within(found, declared, shown = 273) {
  assert.deepEqual(found.before.verdicts, [], "před začátkem");
  assert.deepEqual(found.first.verdicts, verdict(declared, shown), "od půlnoci");
  assert.deepEqual(found.last.verdicts, verdict(declared, shown), "poslední den");
  assert.deepEqual(found.after.verdicts, [], "po skončení");
  assert.deepEqual(found.before.reasons, ["ANNOUNCED_PRICE"]);
  assert.deepEqual(found.after.reasons, ["PAST_PRICE"]);
}

for (const view of VIEWS)
  for (const declared of [274, 273])
    test(`P1 table of the issue: card 273, declared ${declared}, ${view}`, async () => {
      within(edges(await snapshot(card(monthly(273)), ld("Jantar", offer(NAME, declared)), view)), declared);
    });
for (const [name, shown, declared] of [["Onyx 7 GB", 418, 418], ["Onyx 7 GB", 418, 419], ["Rychlý drát", 1290, 1289], ["Malachit", 99.5, 99.5]])
  test(`P1 another name and amount: ${name}, card ${shown}, declared ${declared}`, async () => {
    const snap = await snapshot(card(monthly(String(shown).replace(".", ",")), name), ld(name, offer(`${name} – běžná cena na měsíc platí od 1. 2. 2027 do 31. 3. 2027`, declared)));
    within(edges(snap, shown), declared, shown);
  });

const both = "obojí";
/** wording: which edges it states */
const TEXTS = {
  "od 1. 2. 2027 do 31. 3. 2027": both,
  "od 1.2.2027 do 31.3.2027": both,
  "od 01. 02. 2027 do 31. 03. 2027": both,
  "od 1. února 2027 do 31. března 2027": both,
  "OD 1. ÚNORA 2027 DO 31. BŘEZNA 2027": both,
  "od\u00a01.\u00a02.\u00a02027\u00a0do\u00a031.\u00a03.\u00a02027": both,
  "od 1.\u202f2.\u202f2027 do 31.\u202f3.\u202f2027": both,
  "od 1.\u00a0února\u00a02027 do 31.\u00a0března\u00a02027": both,
  "od 1. 2. do 31. 3. 2027": both,
  "od 1. února do 31. března 2027": both,
  "1. 2. – 31. 3. 2027": both,
  "1. 2. 2027–31. 3. 2027": both,
  "v období od 1. 2. 2027 do 31. 3. 2027 včetně": both,
  "od 2027-02-01 do 2027-03-31": both,
  "od 2027-02-01T00:00:00+01:00 do 2027-03-31T23:59:59.999+02:00": both,
  "od 2027-01-31T23:00:00Z do 2027-03-31T21:59:59.999Z": both,
  "od 1. 2. 2027 0:00 do 31. 3. 2027 23:59": both,
  "od 1. 2. 2027": "start",
  "od 1. února 2027": "start",
  "počínaje 1. 2. 2027": "start",
  "ode dne 1. 2. 2027": "start",
  "od 2027-02-01": "start",
  "do 31. 3. 2027": "end",
  "až do 31. března 2027": "end",
  "do konce dne 31. 3. 2027": "end",
  "nejpozději do 31. 3. 2027": "end",
  "do 2027-03-31": "end",
};
const PLACES = {
  "name": (text) => offer(`Jantar – běžná cena na měsíc platí ${text}`, 274),
  "name in brackets": (text) => offer(`Jantar – běžná cena na měsíc (platí ${text})`, 274),
  "description": (text) => offer("Jantar – běžná cena na měsíc", 274, { description: `Cena platí ${text}.` }),
  "specification": (text) => offer("Jantar – běžná cena na měsíc", 274, { priceSpecification: spec(274, { description: `Cena platí ${text}` }) }),
};
for (const [place, build] of Object.entries(PLACES))
  for (const [text, stated] of Object.entries(TEXTS))
    test(`P1 ${place}: ${text}`, async () => {
      const found = edges(await jantar(273, build(text)));
      const now = verdict(274);
      assert.deepEqual(found.before.verdicts, stated === "end" ? now : [], "před začátkem");
      assert.deepEqual(found.first.verdicts, now);
      assert.deepEqual(found.last.verdicts, now);
      assert.deepEqual(found.after.verdicts, stated === "start" ? now : [], "po skončení");
      if (stated !== "end") assert.deepEqual(found.before.reasons, ["ANNOUNCED_PRICE"]);
      if (stated !== "start") assert.deepEqual(found.after.reasons, ["PAST_PRICE"]);
    });

const plain = "Jantar – běžná cena na měsíc";
const FIELDS = {
  "validFrom and validThrough": offer(plain, 274, { validFrom: "2027-02-01", validThrough: "2027-03-31" }),
  "instants with an offset": offer(plain, 274, { validFrom: "2027-02-01T00:00:00+01:00", validThrough: "2027-03-31T23:59:59.999+02:00" }),
  "validFrom and priceValidUntil": offer(plain, 274, { validFrom: "2027-02-01", priceValidUntil: "2027-03-31" }),
  "price specification": offer(plain, 274, { priceSpecification: spec(274, { validFrom: "2027-02-01", validThrough: "2027-03-31" }) }),
  "specification without a price": offer(plain, 274, { priceSpecification: spec(null, { validFrom: "2027-02-01", validThrough: "2027-03-31" }) }),
  "the same in the name and in fields": offer(NAME, 274, { validFrom: "2027-02-01", validThrough: "2027-03-31" }),
  "the same day and instant": offer(NAME, 274, { validFrom: "2027-01-31T23:00:00Z", validThrough: "2027-03-31T21:59:59.999Z" }),
  "start in the name, end in a field": offer(plain + " od 1. února 2027", 274, { validThrough: "2027-03-31" }),
  "start in a field, end in the name": offer(plain + " do 31. 3. 2027", 274, { validFrom: "2027-02-01" }),
  "start in the name, end in the description": offer(plain + " od 1. 2. 2027", 274, { description: "Nabídka platí do 31. března 2027." }),
  "end in priceValidUntil": offer(plain + " od 1. 2. 2027", 274, { priceValidUntil: "2027-03-31" }),
};
for (const [id, declared] of Object.entries(FIELDS)) test(`P1 fields: ${id}`, async () => within(edges(await jantar(273, declared)), 274));

const everyEdge = (found, code) => {
  for (const [key, x] of Object.entries(found)) {
    assert.deepEqual(x.verdicts, [], key);
    assert.deepEqual(x.reasons, [code], key);
  }
};
const CONFLICTS = {
  "name and validThrough": offer(plain + " do 31. 3. 2027", 273, { validThrough: "2027-06-30" }),
  "word date and validThrough": offer(plain + " do 31. března 2027", 273, { validThrough: "2027-06-30" }),
  "name and validFrom": offer(plain + " od 1. 1. 2026", 273, { validFrom: "2026-02-01" }),
  "name and priceValidUntil": offer(plain + " do 31. 3. 2027", 273, { priceValidUntil: "2027-12-31" }),
  "name and description": offer(plain + " do 31. 3. 2027", 273, { description: "Cena platí do 30. 6. 2027." }),
  "end before the start": offer(plain + " od 1. 4. 2027", 273, { validThrough: "2027-02-28" }),
};
for (const [id, declared] of Object.entries(CONFLICTS)) test(`P1 contradiction is not decided: ${id}`, async () => everyEdge(edges(await jantar(273, declared)), "CONFLICTING_VALIDITY"));

const UNCLEAR = {
  "31. 2. 2027": "INVALID_DATE",
  "30. února 2027": "INVALID_DATE",
  "2027-02-30": "INVALID_DATE",
  "2027-02-01T08:00": "INVALID_DATE",
  "1. 13. 2027": "INVALID_DATE",
  "1. 2.": "MISSING_YEAR",
  "1. února": "MISSING_YEAR",
  "února 2027": "UNREADABLE_DATE",
  "roku 2027": "UNREADABLE_DATE",
  "1/2/2027": "UNREADABLE_DATE",
};
for (const [text, reason] of Object.entries(UNCLEAR))
  for (const edge of ["od", "do"])
    test(`P1 unreadable limit has its reason: ${edge} ${text}`, async () => {
      const snap = await jantar(273, offer(`Jantar – běžná cena na měsíc platí ${edge} ${text}`, 273));
      everyEdge(edges(snap), "UNCERTAIN_VALIDITY");
      const [c] = said(analyze(snap, T.first), 273).list;
      assert.equal(c.timing.reason, reason);
      assert.ok(c.explanation.length > 60);
    });
for (const [id, text] of Object.entries({ negation: "neplatí od 1. 2. 2027 do 31. 3. 2027", exception: "platí kromě období od 1. 2. 2027 do 31. 3. 2027", "a bare day": "platí k 1. 2. 2027" }))
  test(`P1 ${id} is not read as an interval`, async () => everyEdge(edges(await jantar(273, offer(`Jantar – běžná cena na měsíc ${text}`, 273))), "UNCERTAIN_VALIDITY"));
test("P1 an hour decides every day but its own", async () => {
  const snap = await jantar(273, offer("Jantar – běžná cena na měsíc platí od 1. 2. 2027 8:00", 274));
  const at = (time) => said(analyze(snap, time), 273);
  assert.deepEqual(at(T.before).reasons, ["ANNOUNCED_PRICE"]);
  assert.deepEqual(at(T.first).reasons, ["UNCERTAIN_VALIDITY"]);
  assert.deepEqual(at("2027-02-01T23:00:00Z").verdicts, verdict(274));
});
test("P1 days change at midnight in Prague on both sides of the clock change", async () => {
  // Summer time: 28 March 2027 has 23 hours, 31 October 2027 has 25.
  for (const [day, start, next] of [["28. 3. 2027", "2027-03-27T23:00:00Z", "2027-03-28T22:00:00Z"], ["31. října 2027", "2027-10-30T22:00:00Z", "2027-10-31T23:00:00Z"]]) {
    const snap = await jantar(273, offer(`Jantar – běžná cena na měsíc platí od ${day} do ${day}`, 274));
    const at = (ms) => said(analyze(snap, new Date(ms).toISOString()), 273).verdicts;
    assert.deepEqual(at(Date.parse(start) - 1), []);
    assert.deepEqual(at(Date.parse(start)), verdict(274));
    assert.deepEqual(at(Date.parse(next) - 1), verdict(274));
    assert.deepEqual(at(Date.parse(next)), []);
  }
});

const HARMLESS = {
  "first six months": ["Jantar – běžná cena na prvních 6 měsíců", "na prvních 6 měsíců"],
  "from the seventh month": ["Jantar – běžná cena od 7. měsíce", "od 7. měsíce"],
};
for (const [id, [name, label]] of Object.entries(HARMLESS))
  test(`P1 length of a benefit is no calendar date: ${id}`, async () => {
    const snap = await snapshot(card(box("273 Kč", label)), ld("Jantar", offer(name, 273)));
    const reports = Object.values(T).map((time) => analyze(snap, time));
    const results = reports.map((r) => r.results.filter((x) => x.ruleId === "OFFER.AMOUNT").map((x) => [x.status, x.reasonCode, x.context.timing ?? null]));
    for (const r of results) assert.deepEqual(r, results[0]);
    assert.equal(results[0][0][2], null);
  });
for (const text of ["Cena platí do odvolání.", "Cena platí do vyčerpání zásob.", "Závazek trvá do 31. 1. 2027.", "Dárek navíc do 31. 1. 2027.", "Podle ceníku vydaného 1. 1. 2026.", "Nejrychlejší síť roku 2025.", "Síť jsme spustili 1. 1. 2026.", "Verze 1.2. a 5. generace."])
  test(`P1 "${text}" does not limit the price`, async () => {
    const found = edges(await jantar(273, offer(plain, 274, { description: text })));
    for (const x of Object.values(found)) assert.deepEqual(x.verdicts, verdict(274));
  });
for (const [id, more, reason] of [
  ["activation in the description", { description: "Aktivace je možná od 1. 2. 2027 do 31. 3. 2027." }, "OUTSIDE_ACTIVATION"],
  ["orders in the description", { description: "Cena platí při objednání od 1. února do 31. března 2027." }, "OUTSIDE_ACTIVATION"],
  ["availability in the description", { description: "Služba je dostupná od 1. 2. 2027 do 31. 3. 2027." }, "OUTSIDE_AVAILABILITY"],
  ["availabilityStarts and availabilityEnds", { availabilityStarts: "2027-02-01", availabilityEnds: "2027-03-31" }, "OUTSIDE_AVAILABILITY"],
  ["use of a discount", { description: "Zvýhodnění lze čerpat od 1. 2. 2027 do 31. 3. 2027." }, "OUTSIDE_BENEFIT"],
])
  test(`P1 not the validity of a price: ${id}`, async () => {
    const snap = await jantar(273, offer(plain, 274, more));
    const found = edges(snap);
    for (const key of ["first", "last"]) assert.deepEqual(found[key].verdicts, verdict(274), key);
    // Neither "announced" nor "over": the price itself says nothing about it.
    for (const key of ["before", "after"]) {
      assert.deepEqual(found[key].reasons, ["UNCERTAIN_VALIDITY"], key);
      assert.equal(found[key].list[0].timing.reason, reason);
    }
  });

const order = (reversed, ...list) => (reversed ? list.toReversed() : list);
for (const reversed of [false, true])
  for (const [id, build] of Object.entries({
    names: () => [offer(plain + " do 31. 1. 2027", 273), offer(plain + " od 1. února 2027", 299)],
    fields: () => [offer(plain, 273, { validThrough: "2027-01-31" }), offer(plain, 299, { validFrom: "2027-02-01" })],
    "one without a limit": () => [offer(plain, 273), offer(plain + " do 31. 12. 2026", 299)],
    specifications: () => [offer(plain, 273, { priceSpecification: order(reversed, spec(273, { validThrough: "2027-01-31" }), spec(299, { validFrom: "2027-02-01" })) })],
    "specifications without a price of the offer": () => [{ ...offer(plain, 0, { priceSpecification: order(reversed, spec(273, { validThrough: "2027-01-31" }), spec(299, { validFrom: "2027-02-01" })) }), price: undefined }],
  }))
    test(`P1 today's and another price side by side: ${id}${reversed ? ", reversed" : ""}`, async () => {
      const offers = build();
      const found = edges(await jantar(273, ...order(reversed, ...offers)));
      assert.deepEqual(found.before.verdicts, verdict(273));
      if (id !== "one without a limit") assert.deepEqual(found.first.verdicts, verdict(299));
      else assert.deepEqual(found.first.verdicts, verdict(273));
    });
test("P1 a discount of another day leaves today's ordinary price comparable", async () => {
  for (const reversed of [false, true])
    for (const promo of [offer("Jantar – akční cena na měsíc od 1. 2. 2028", 199), offer("Jantar – akční cena do 30. 11. 2026", 199)])
      for (const x of Object.values(edges(await jantar(273, ...order(reversed, offer(plain, 273), promo))))) assert.deepEqual(x.verdicts, verdict(273));
});
test("P1 three prices in a row, each in its own time", async () => {
  const [a, b, c] = [offer(plain + " do 31. 1. 2027", 273), offer(plain + " od 1. 2. 2027 do 31. 3. 2027", 274), offer(plain + " od 1. 4. 2027", 275)];
  for (const list of [[a, b, c], [c, b, a], [b, c, a]]) {
    const found = edges(await jantar(273, ...list));
    assert.deepEqual(Object.values(found).map((x) => x.verdicts), [verdict(273), verdict(274), verdict(274), verdict(275)]);
  }
});
test("P1 an unreadable limit of a second offer keeps both open", async () => {
  for (const x of Object.values(edges(await jantar(273, offer(plain, 273), offer(plain + " od února 2027", 274))))) assert.deepEqual(x.verdicts, []);
});
test("P1 two prices of one variant at the same time decide nothing", async () => {
  for (const x of Object.values(edges(await jantar(273, offer(plain, 273), offer(plain, 299))))) assert.deepEqual(x.verdicts, []);
});
test("P1 a limit stays with its own offer", async () => {
  const snap = await snapshot(card(monthly(273)) + card(monthly(418), "Onyx"), ld("Jantar", offer(NAME, 274)) + ld("Onyx", offer("Onyx – běžná cena na měsíc", 418)));
  within(edges(snap), 274);
  for (const x of Object.values(edges(snap, 418))) assert.deepEqual(x.verdicts, verdict(418, 418));
});
test("P1 a limit of another amount in the text does not move the declared price", async () => {
  const found = edges(await jantar(273, offer(plain, 274, { description: "Cena 274 Kč. Od 1. 2. 2027 bude cena 299 Kč." })));
  assert.deepEqual(found.before.verdicts, verdict(274));
  assert.deepEqual(found.first.verdicts, []);
  assert.equal(found.first.list[0].timing.reason, "OTHER_PRICE_APPLIES");
});
test("P1 bundle and standalone keep their own time", async () => {
  const boxes = monthly(273) + box("233 Kč / měsíc", "v balíčku O₂ Spolu");
  const snap = await snapshot(card(boxes), ld("Jantar", offer("Jantar – běžná cena měsíčně", 274), offer("Jantar – cena v balíčku O2 Spolu měsíčně od 1. 2. 2027", 234)));
  for (const x of Object.values(edges(snap))) assert.deepEqual(x.verdicts, verdict(274));
  const bundle = edges(snap, 233);
  assert.deepEqual(bundle.before.verdicts, []);
  assert.deepEqual(bundle.first.verdicts, verdict(234, 233));
});

test("P1 the report shows where the limit comes from and why it decided", async () => {
  const snap = await jantar(273, offer(NAME, 274, { validThrough: "2027-03-31" }));
  for (const [time, state, reason] of [[T.before, "inactive", "NOT_STARTED"], [T.first, "current", "ACTIVE"], [T.after, "inactive", "EXPIRED"]]) {
    const report = analyze(snap, time);
    const result = report.results.find((r) => r.ruleId === "OFFER.AMOUNT");
    const { timing } = result.context;
    assert.equal(timing.state, state);
    assert.equal(timing.reason, reason);
    assert.deepEqual(timing.limits.map((l) => [l.property, l.edge, l.normalized]), [["validThrough", "end", "2027-03-31"], ["name", "start", "2027-02-01"], ["name", "end", "2027-03-31"]]);
    for (const l of timing.limits) for (const id of l.evidenceIds) assert.ok(report.evidence.some((e) => e.id === id));
    assert.deepEqual(said(report, 273).list[0].timing, timing);
  }
});
test("P1 an announced price is no error, an offer past its stated end is a warning", async () => {
  const snap = await jantar(273, offer(NAME, 274));
  const of = (time) => analyze(snap, time).results.filter((r) => r.ruleId === "VALIDITY.ACTIVE").map((r) => [r.status, r.severity, r.reasonCode]);
  assert.deepEqual(of(T.before), [["NOT_APPLICABLE", "info", "NOT_STARTED"]]);
  assert.deepEqual(of(T.first), [["PASS", "info", "ACTIVE"]]);
  assert.deepEqual(of(T.after), [["FAIL", "warning", "EXPIRED"]]);
});
test("P1 a snapshot without a time decides nothing about a limited price", async () => {
  const snap = await jantar(273, offer(NAME, 273));
  for (const time of [undefined, "2027-02-10", "nesmysl"]) assert.deepEqual(said(analyze(snap, time), 273).verdicts, []);
});

for (const [text, stated] of Object.entries(TEXTS))
  test(`P1 the FAQ reads the same words: ${text}`, async () => {
    const snap = await snapshot(card(monthly(273)) + faq(`<p>Jantar – 274 Kč měsíčně ${text}</p>`));
    const at = (time) => said(analyze(snap, time), 273, "faq").verdicts;
    assert.deepEqual(at(T.before), stated === "end" ? verdict(274) : []);
    assert.deepEqual(at(T.first), verdict(274));
    assert.deepEqual(at(T.last), verdict(274));
    assert.deepEqual(at(T.after), stated === "start" ? verdict(274) : []);
  });
test("P1 two independent sources contradict one card once each", async () => {
  const snap = await snapshot(card(monthly(273)) + faq("<p>Jantar – 280 Kč měsíčně od 1. 2. 2027</p>"), ld("Jantar", offer(NAME, 274)));
  const before = analyze(snap, T.before),
    first = analyze(snap, T.first);
  consistent(assert, before);
  consistent(assert, first);
  assert.equal(before.priceSummary.contradicted, 0);
  assert.equal(first.priceSummary.contradicted, 1);
  assert.deepEqual(first.priceSummary.bySource, { structured: 1, faq: 1 });
});
