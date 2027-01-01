// What the screen may show and offer for every sample state of the interface 1.1.
// The samples in interface/examples are test data only, the package does not contain them.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { accepts, agrees, findingsOf, present, priceNote, searchNote, summary, toneOf } from "../../extension-ui/state.js";
import { plain, readAddress } from "../../extension-ui/source.js";

const folder = new URL("../../interface/examples/", import.meta.url);
const samples = Object.fromEntries(readdirSync(folder).map((f) => [f.replace(".json", ""), JSON.parse(readFileSync(new URL(f, folder), "utf8"))]));
const copy = (name, change = () => {}) => { const s = structuredClone(samples[name]); change(s); return s; };

test("každý ukázkový stav má svou obrazovku", () => {
  const expected = {
    idle: ["idle", "scan"], loading: ["busy", undefined], done: ["ready", "show"], partial: ["ready", "show"], empty: ["ready", "show"],
    "previews-ready": ["ready", "show"], "previews-running": ["ready", "show"], "previews-problems": ["ready", "show"],
    "search-allowed": ["ready", "show"], "search-unverified": ["ready", "show"],
    unconfirmed: ["unsure", "show"], "stale-content": ["old", "refresh"], "stale-document": ["gone", "refresh"], error: ["failed", "refresh"],
    "unavailable-closed": ["blocked", "choose"], "unavailable-permission": ["blocked", "go"],
  };
  for (const [name, [phase, action]] of Object.entries(expected)) {
    const view = present(samples[name]);
    assert.deepEqual([view.phase, view.action?.kind], [phase, action], name);
    assert.ok(view.title, name);
  }
  const other = present(samples["unavailable-page"], { state: "unsupported" });
  assert.deepEqual([other.phase, other.action.kind], ["blocked", "choose"]);
  assert.match(other.text, /www\.o2\.cz/);
});

test("hodnocení patří jen aktuálnímu výsledku", () => {
  for (const [name, state] of Object.entries(samples)) {
    const view = present(state);
    assert.equal(view.verdicts, state.display === "current" && !!state.data, name);
    assert.equal(!!view.data, state.display !== "none" && !!state.data, name);
    if (!view.data) assert.equal(view.snapshotId, null, name);
    else if (!view.verdicts) {
      const s = summary(view);
      assert.deepEqual([s.title.tone, s.description.tone, s.h1.tone, s.prices.suspect, s.prices.same, s.prices.open], [null, null, null, null, null, null], name);
    }
  }
});

test("data jiné stránky nebo bez přístupu se skryjí, i kdyby je stav ještě nesl", () => {
  for (const code of ["ADDRESS_CHANGED", "DOCUMENT_REPLACED", "PERMISSION_LOST"]) {
    const view = present(copy("stale-content", (s) => { s.reason.code = code; s.freshness.reason = code; }));
    assert.deepEqual([view.data, view.verdicts, view.snapshotId], [null, false, null], code);
    const doubt = present(copy("unconfirmed", (s) => { s.freshness.reason = code; }));
    assert.deepEqual([doubt.data, doubt.verdicts], [null, false], code);
  }
});

test("změna platnosti a neznámý kód", () => {
  const valid = present(copy("stale-content", (s) => { s.reason.code = s.freshness.reason = "VALIDITY_CHANGED"; }));
  assert.deepEqual([valid.phase, valid.verdicts, valid.action.kind, valid.title], ["old", false, "refresh", "Platnost údajů se změnila"]);
  const odd = present(copy("error", (s) => { s.reason = { code: "NOVY_KOD", message: "Věta jádra." }; }));
  assert.equal(odd.title, "Věta jádra.");
});

test("bez možnosti obnovit se obnovení nenabízí", () => {
  const view = present(copy("stale-content", (s) => { s.can.refresh = false; }));
  assert.equal(view.action.kind, "go");
  for (const state of ["none", "closed", "locked", "asleep", "unsupported"]) {
    const idle = present(samples.idle, { state });
    assert.equal(idle.phase, "blocked", state);
    assert.notEqual(idle.action.kind, "scan", state);
  }
});

test("pozdní odpověď ani stav jiné karty nenahradí novější", () => {
  const state = (requestId, sequence, tabId = 7) => ({ requestId, sequence, source: { tabId } });
  assert.ok(accepts(null, state(1, 1), 7));
  assert.ok(accepts(state(1, 4), state(1, 5), 7));
  assert.ok(accepts(state(1, 9), state(2, 10), 7));
  assert.ok(!accepts(state(2, 3), state(1, 9), 7));
  assert.ok(!accepts(state(2, 3), state(2, 2), 7));
  assert.ok(!accepts(state(1, 1), state(5, 5, 8), 7), "jiná karta");
});

test("nezjištěno není nula", () => {
  const view = (change) => present(copy("done", change));
  const known = summary(view());
  assert.equal(typeof known.links.all, "number");
  const none = summary(view((s) => { for (const k of ["links", "images", "prices", "actions"]) s.data.sections[k].state = "unavailable"; }));
  assert.deepEqual([none.links.all, none.links.internal, none.links.actions, none.images.all, none.images.missing, none.prices.current, none.prices.suspect, none.prices.same, none.prices.open], Array(9).fill(null));
  // A half read area may say what it found, never that there is nothing.
  const half = summary(view((s) => { const l = s.data.sections.links; l.state = "partial"; l.count = 3; l.items = []; }));
  assert.deepEqual([half.links.all, half.links.internal], [3, null]);
  const empty = summary(present(samples.empty));
  assert.equal(empty.links.all, 0);
  const unread = summary(view((s) => { const m = s.data.sections.metadata; m.items = []; m.missing = []; const h = s.data.sections.headings; h.items = []; h.missingH1 = false; }));
  assert.deepEqual([unread.title.state, unread.title.length, unread.h1.state], ["unknown", null, "unknown"]);
});

test("zelená jen když prošlo všechno", () => {
  const f = (status, severity = "warning") => ({ status, severity });
  assert.equal(toneOf([f("PASS"), f("PASS")]), "ok");
  assert.equal(toneOf([f("PASS"), f("UNKNOWN")]), null);
  assert.equal(toneOf([f("PASS"), f("FAIL")]), "warn");
  assert.equal(toneOf([f("FAIL", "error")]), "bad");
  assert.equal(toneOf([f("INFO")]), null);
  assert.equal(toneOf([]), null);
});

test("Issue #25: cena ani indexace se nepotvrzují", () => {
  const { prices } = summary(present(samples.done));
  const items = samples.done.data.sections.prices.items.filter((p) => p.current);
  // A match has a name of its own since the repaired core (#29). It is no confirmation of the amount,
  // it must not hide among the prices without a conclusion and every price is in exactly one group.
  assert.ok(items.some((p) => p.verdict.state === "match"));
  assert.equal(prices.suspect + prices.same + prices.open, items.length);
  assert.equal(prices.same, items.filter(agrees).length);
  assert.equal(prices.suspect, items.filter((p) => p.verdict.state === "mismatch").length);
  const signal = samples["search-allowed"].data.sections.robots.signal;
  assert.equal(signal.color, "green");
  assert.equal(searchNote(signal).tone, "");
  assert.match(searchNote(signal).message, /nepotvrzuje/);
  assert.equal(searchNote({ color: "red", message: "Zákaz" }).tone, "red");
});

test("Issue #25: ani údaj v titulku se nepotvrzuje", () => {
  const data = { findings: { a: { ruleId: "META.MATCH", status: "PASS", severity: "info" }, b: { ruleId: "META.MATCH", status: "FAIL", severity: "error" }, c: { ruleId: "META.PRESENT", status: "PASS" } } };
  const [a, b, c] = findingsOf(data, ["a", "b", "c", "chybí"]);
  assert.deepEqual([a.status, b.status, b.severity, c.status], ["UNKNOWN", "FAIL", "warning", "PASS"]);
  assert.equal(toneOf([a, c]), null);
});

test("Issue #29: nalezená cena není ověřená cena", () => {
  const view = (verdicts) => present(copy("done", (s) => {
    const p = s.data.sections.prices, one = p.items.find((x) => x.current);
    p.items = verdicts.map((state, i) => ({ ...structuredClone(one), priceId: "v" + (i + 1), verdict: { ...one.verdict, state } }));
    p.count = p.summary.current = verdicts.length;
  }));
  const open = summary(view(Array(7).fill("unverified"))).prices;
  assert.deepEqual(open, { current: 7, suspect: 0, same: 0, open: 7 });
  assert.match(priceNote(open), /není ověřená/);
  const same = summary(view(Array(7).fill("match"))).prices;
  assert.deepEqual(same, { current: 7, suspect: 0, same: 7, open: 0 });
  assert.match(priceNote(same), /není potvrzená/);
  const mixed = summary(view(["mismatch", "match", "unverified", "unverified"])).prices;
  assert.deepEqual(mixed, { current: 4, suspect: 1, same: 1, open: 2 });
  // Nothing found, nothing known and an old result are three different sentences.
  const notes = [{ current: 0, suspect: 0, same: 0, open: 0 }, { current: null, suspect: null, same: null, open: null }, { current: 7, suspect: null, same: null, open: null }].map(priceNote);
  assert.equal(new Set(notes).size, 3);
  for (const note of notes) assert.doesNotMatch(note, /v pořádku|souhlas|platn/i);
});

test("vlastní adresa", () => {
  assert.deepEqual(readAddress(" www.o2.cz/osobni/oneplay "), { url: "https://www.o2.cz/osobni/oneplay", supported: true });
  for (const bad of ["https://example.com/", "http://www.o2.cz.example.com/", "https://o2.cz.evil.example/", "chrome://settings", "javascript:alert(1)", "file:///etc/hosts"])
    assert.ok(!readAddress(bad)?.supported, bad);
  for (const text of ["", "  ", "oneplay", "dvě slova.cz"]) assert.equal(readAddress(text), null, text);
  assert.equal(plain("https://www.o2.cz/osobni?token=tajne#x"), "https://www.o2.cz/osobni");
});
