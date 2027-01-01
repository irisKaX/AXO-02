import { test } from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/analyzer/index.js";
import { snapshot } from "./analyzer/fixture.mjs";

const marker = "⟦AXO-skryto⟧";
const hidden = { state: "hidden", check: false, hidden: true };
const profile = "AXO-editorial-1";
const title = (value) => ({ key: "title", value, visibility: hidden });
const description = (value) => ({ key: "description", value, visibility: hidden });
const img = (alt, nodeId = "i", kind = "currentSrc") => ({ nodeId, kind, alt });
function run(data, measurements = []) {
  return analyze({ inputVersion: "1.0", snapshot: snapshot(data), measurements });
}
function matches(report, id, key) {
  return report.results.filter(
    (result) => result.ruleId === id && (!key || result.propertyKey === key),
  );
}
function one(report, id, key) {
  const found = matches(report, id, key);
  assert.equal(found.length, 1, id + " " + (key ?? ""));
  return found[0];
}
function statuses(report, id, key) {
  return matches(report, id, key).map((result) => result.status);
}

test("Main head, hidden H1 and responsive IMG are checked in one pass with traceable evidence", () => {
  const report = run(
    {
      meta: [title("O₂"), description("D".repeat(145))],
      headings: [{ level: 1, text: "O₂", visibility: hidden }],
      images: [img("Logo"), img("Logo", "i", "picture srcset"), { nodeId: "i", kind: "CSS" }],
    },
    [{ occurrenceId: "meta:1", widthPx: 48, profile }],
  );
  for (const id of ["META.PRESENT", "META.UNIQUE", "META.TEXT", "META.LENGTH"]) {
    assert.deepEqual(statuses(report, id), ["PASS", "PASS"]);
  }
  for (const id of ["H1.PRESENT", "H1.TEXT", "IMG.ALT_ATTRIBUTE", "IMG.ALT_USE"]) {
    const result = one(report, id);
    assert.equal(result.status, "PASS");
    assert.ok(result.evidenceIds.length > 0);
    for (const ref of result.evidenceIds) assert.ok(report.evidence.some((e) => e.id === ref));
  }
  assert.deepEqual(one(report, "H1.PRESENT").context.states, ["hidden"]);
  assert.equal(one(report, "IMG.ALT_ATTRIBUTE").evidenceIds.length, 2);
});

test("Absence requires complete scope, no invented occurrences for missing values", () => {
  const empty = run({});
  for (const [key, basis] of [
    ["title", "html"],
    ["description", "axo"],
  ]) {
    const r = one(empty, "META.PRESENT", key);
    assert.equal(r.status, "FAIL");
    assert.equal(r.basis, basis);
    assert.equal(r.actual.state, "absent");
    assert.equal(empty.evidence.find((e) => e.id === r.evidenceIds[0]).occurrenceId ?? null, null);
    for (const id of ["META.UNIQUE", "META.LENGTH", "META.TEXT"])
      assert.equal(one(empty, id, key).status, "NOT_APPLICABLE");
  }
  assert.equal(one(empty, "H1.PRESENT").status, "FAIL");
  assert.equal(one(empty, "H1.TEXT").status, "NOT_APPLICABLE");
  const broken = run({
    errors: [
      { stage: "markup", nodeId: "head", message: "TypeError" },
      { stage: "markup", nodeId: "body", message: "TypeError" },
    ],
  });
  assert.equal(one(broken, "META.PRESENT", "title").status, "UNKNOWN");
  assert.equal(one(broken, "H1.PRESENT").status, "UNKNOWN");
  const maskedHead = run({
    nodes: { head: { tag: "head", parentId: "html", omitted: 1 } },
    meta: [title("Obsah")],
  });
  assert.equal(one(maskedHead, "META.PRESENT", "title").status, "PASS");
  assert.equal(one(maskedHead, "META.UNIQUE", "title").status, "UNKNOWN");
  assert.equal(one(maskedHead, "META.PRESENT", "description").status, "UNKNOWN");
});

test("Out-of-scope metadata cannot prove document presence or duplicates", () => {
  const report = run({
    nodes: { outside: { tag: "title", parentId: "body" } },
    meta: [
      { ...title("Mimo"), nodeId: "outside" },
      description("Text"),
      { ...description("Stín"), path: "> x-box:nth-child(1) › shadow > meta:nth-child(1)" },
    ],
  });
  assert.deepEqual(statuses(report, "META.PRESENT", "title").sort(), ["FAIL", "NOT_APPLICABLE"]);
  assert.equal(one(report, "META.UNIQUE", "description").status, "PASS");
  assert.equal(one(report, "META.TEXT", "description").actual.original, "Text");
});

test("Preserve all metadata values, exact duplicate equality, null, empty and whitespace", () => {
  const report = run({
    meta: [
      title("Stejný"),
      title("Stejný"),
      description(null),
      description(""),
      description("   "),
    ],
  });
  const t = one(report, "META.UNIQUE", "title");
  const d = one(report, "META.UNIQUE", "description");
  assert.equal(t.status, "FAIL");
  assert.equal(t.context.identical, true);
  assert.equal(d.status, "FAIL");
  assert.equal(d.context.identical, false);
  const invalid = matches(report, "META.TEXT", "description");
  assert.deepEqual(
    invalid.map((r) => r.reasonCode),
    ["MISSING_CONTENT", "EMPTY_TEXT", "WHITESPACE"],
  );
  assert.ok(invalid.every((r) => r.status === "FAIL"));
  assert.deepEqual(statuses(report, "META.LENGTH", "description"), Array(3).fill("NOT_APPLICABLE"));
});

test("Only affected fields are redacted; a remaining fragment proves presence but no length", () => {
  const report = run(
    {
      redaction: { marker, applied: true, omitted: 1 },
      meta: [title(marker), title("O₂ " + marker), description("B".repeat(125))],
      headings: [
        { nodeId: "h", level: 1, text: "" },
        { level: 2, text: marker },
        { level: 3, text: "O₂ " + marker },
      ],
      nodes: { h: { tag: "h1", parentId: "body", omitted: 1 } },
    },
    [{ occurrenceId: "meta:2", profile, widthPx: 12 }],
  );
  assert.deepEqual(statuses(report, "META.TEXT", "title"), ["UNKNOWN", "PASS"]);
  assert.deepEqual(statuses(report, "META.LENGTH", "title"), ["UNKNOWN", "UNKNOWN"]);
  assert.equal(one(report, "META.LENGTH", "description").status, "PASS");
  assert.equal(one(report, "H1.TEXT").status, "UNKNOWN");
  assert.deepEqual(statuses(report, "HEADING.TEXT"), ["UNKNOWN", "PASS"]);
});

test("Title measurement is external, integer CSS px, matching profile and occurrence only", () => {
  const data = { meta: [title("  🚀e\u0301 ")] };
  for (const widthPx of [599, 600, 601]) {
    const r = one(
      run(data, [{ occurrenceId: "meta:1", widthPx, profile }]),
      "META.LENGTH",
      "title",
    );
    assert.equal(r.status, widthPx <= 600 ? "PASS" : "FAIL");
    assert.equal(r.severity, widthPx <= 600 ? "info" : "warning");
    assert.equal(r.basis, "recommendation");
    assert.equal(r.actual.length, 4);
    assert.equal(r.actual.widthPx, widthPx);
    assert.equal(r.expected.max, 600);
    assert.equal(r.expected.unit, "CSS px");
  }
  const m = { occurrenceId: "meta:1", widthPx: 400, profile };
  for (const measurements of [
    [],
    [{ ...m, occurrenceId: "meta:99" }],
    [{ ...m, profile: "unknown" }],
    [{ ...m, widthPx: -1 }],
    [{ ...m, widthPx: 599.4 }],
    [m, { ...m, widthPx: 601 }],
  ]) {
    const r = one(run(data, measurements), "META.LENGTH", "title");
    assert.equal(r.status, "UNKNOWN");
    assert.equal(r.actual.length, 4);
    assert.equal(r.expected.max, 600);
  }
});

test("Description recommendation uses trimmed UTF-16 units with inclusive boundaries", () => {
  for (const n of [0, 1, 120, 121, 156, 157]) {
    const value = n >= 4 ? "  🚀e\u0301" + "ž".repeat(n - 4) + " " : "ž".repeat(n);
    const r = one(run({ meta: [description(value)] }), "META.LENGTH", "description");
    assert.equal(r.actual.length, n);
    assert.equal(r.expected.min, 121);
    assert.equal(r.expected.max, 156);
    assert.equal(r.expected.unit, "UTF-16");
    assert.equal(r.basis, "recommendation");
    assert.equal(r.status, !n ? "NOT_APPLICABLE" : n >= 121 && n <= 156 ? "PASS" : "FAIL");
    assert.notEqual(r.severity, "error");
    if (n === 157) assert.equal(r.severity, "warning");
    if (n === 1 || n === 120) {
      assert.equal(r.reasonCode, "SHORT_DESCRIPTION");
      assert.equal(r.severity, "info");
    }
  }
});

test("H1 presence is independent of text, one result per tag even for empty H1", () => {
  const report = run({
    headings: [
      { level: 1, text: "" },
      { level: 1, text: "Druhý" },
      { level: 2, text: "" },
    ],
  });
  const h1 = one(report, "H1.PRESENT");
  assert.equal(h1.status, "PASS");
  assert.equal(h1.actual.count, 2);
  assert.equal(h1.severity, "info");
  assert.deepEqual(statuses(report, "H1.TEXT"), ["FAIL", "PASS"]);
  assert.deepEqual(statuses(report, "HEADING.TEXT"), ["FAIL"]);
  const text = one(report, "HEADING.TEXT");
  assert.equal(text.basis, "axo");
  assert.equal(text.context.accessibleName, "unknown");
});

test("Recorded order is local to each tree, retains clipped neighbors and both evidence IDs", () => {
  const report = run({
    headings: [
      { level: 2, text: "První" },
      { level: 4, text: "Samostatný", path: "> box:nth-child(1) › shadow > h4:nth-child(1)" },
      { level: 4, text: "Další", visibility: { state: "clipped", clip: "full" } },
      { level: 2, text: "Zpět" },
      { level: 2, text: "Stejně" },
      { level: 3, text: "Hlouběji" },
    ],
  });
  const order = matches(report, "HEADING.ORDER");
  assert.deepEqual(
    order.map((r) => r.status),
    ["NOT_APPLICABLE", "NOT_APPLICABLE", "FAIL", "PASS", "PASS", "PASS"],
  );
  assert.equal(order[2].severity, "warning");
  assert.deepEqual(order[2].context.states, ["in-viewport", "clipped"]);
  assert.deepEqual(
    order[2].evidenceIds.map((id) => report.evidence.find((e) => e.id === id).occurrenceId),
    ["headings:1", "headings:3"],
  );
});

test("Image source alternatives do not inflate IMG results; disputed or missing fields stay unknown", () => {
  const report = run({
    images: [
      img("Popis", "a"),
      img("Popis", "a", "srcset"),
      img("Popis", "a", "srcset"),
      { kind: "CSS", nodeId: "a" },
      img("X", "b"),
      img("Y", "b", "data-src"),
      { kind: "src", nodeId: "c" },
      img(null, "d"),
      img("", "e"),
      img("   ", "f"),
      img(marker, "g"),
      img(marker + " Čitelný", "h"),
    ],
  });
  assert.deepEqual(statuses(report, "IMG.ALT_ATTRIBUTE"), [
    "PASS",
    "UNKNOWN",
    "UNKNOWN",
    "FAIL",
    "PASS",
    "PASS",
    "PASS",
    "PASS",
  ]);
  assert.deepEqual(statuses(report, "IMG.ALT_USE"), [
    "PASS",
    "UNKNOWN",
    "UNKNOWN",
    "NOT_APPLICABLE",
    "UNKNOWN",
    "FAIL",
    "UNKNOWN",
    "PASS",
  ]);
  assert.equal(matches(report, "IMG.ALT_USE")[5].severity, "warning");
  assert.equal(matches(report, "IMG.ALT_ATTRIBUTE")[0].evidenceIds.length, 3);
  assert.equal(matches(report, "IMG.ALT_ATTRIBUTE")[3].actual.state, "absent");
});

test("CSS, data backgrounds, SVG, poster and object are outside IMG rules", () => {
  const images = ["CSS", "data-bg", "SVG", "SVG image", "video poster", "object"].map(
    (kind, i) => ({
      kind,
      nodeId: "x" + i,
    }),
  );
  const nodes = Object.fromEntries(
    ["div", "p", "svg", "image", "video", "object"].map((tag, i) => [
      "x" + i,
      { tag, parentId: "body" },
    ]),
  );
  const report = run({ images, nodes });
  for (const id of ["IMG.ALT_ATTRIBUTE", "IMG.ALT_USE"])
    assert.deepEqual(statuses(report, id), Array(6).fill("NOT_APPLICABLE"));
});

test("Interactive labels and presentation role are clues, not conclusive decoration", () => {
  const data = snapshot({
    nodes: { i: { tag: "img", role: "presentation", parentId: "link" } },
    links: [
      {
        nodeId: "link",
        text: "Domů",
        labels: [{ via: "aria-label", text: "Domů", nodeId: "link" }],
      },
    ],
    images: [img("")],
  });
  const result = (policy) =>
    one(analyze({ inputVersion: "1.0", snapshot: data, policy }), "IMG.ALT_USE");
  const auto = result({});
  assert.equal(auto.status, "UNKNOWN");
  assert.equal(auto.context.role, "presentation");
  assert.equal(auto.context.interactive.nodeId, "link");
  assert.equal(auto.context.interactive.labels[0].via, "aria-label");
  const confirmed = result({ decorativeImages: ["i"] });
  assert.equal(confirmed.status, "PASS");
  assert.equal(confirmed.context.purpose, "decorative");
});

test("Disabling editorial recommendations preserves presence and text checks", () => {
  const report = analyze({
    inputVersion: "1.0",
    snapshot: snapshot({ meta: [title("O2"), description("Krátký")] }),
    policy: { editorialProfile: false },
  });
  assert.deepEqual(statuses(report, "META.LENGTH"), ["NOT_APPLICABLE", "NOT_APPLICABLE"]);
  assert.deepEqual(statuses(report, "META.TEXT"), ["PASS", "PASS"]);
});

test("Only explicit, unambiguous human review requires text for an empty alt", () => {
  const data = snapshot({ images: [img(""), img("", "j"), img(null, "k")] });
  const policy = { decorativeImages: ["j", "k"], requiresAltText: ["i", "j"] };
  const report = analyze({ inputVersion: "1.0", snapshot: data, policy });
  const [required, conflict, missing] = matches(report, "IMG.ALT_USE");
  assert.equal(required.status, "FAIL");
  assert.equal(required.severity, "error");
  assert.equal(conflict.status, "UNKNOWN");
  assert.equal(conflict.context.purpose, "conflict");
  assert.equal(missing.status, "NOT_APPLICABLE");
  assert.equal(matches(report, "IMG.ALT_ATTRIBUTE")[2].status, "FAIL");
});

test("An interrupted pass preserves observed positives and never fabricates adjacent headings", () => {
  const data = {
    errors: [{ stage: "markup", nodeId: "gap", message: "TypeError", path: "body > h2" }],
    nodes: { gap: { tag: "h2", parentId: "body" } },
    headings: [
      { level: 1, text: "První" },
      { level: 3, text: "Další" },
    ],
    meta: [title("Stránka")],
  };
  const report = run(data);
  assert.equal(one(report, "H1.PRESENT").status, "PASS");
  assert.equal(one(report, "H1.TEXT").status, "PASS");
  assert.equal(one(report, "META.PRESENT", "title").status, "PASS");
  assert.equal(one(report, "META.TEXT", "title").status, "PASS");
  assert.equal(matches(report, "HEADING.ORDER")[1].status, "UNKNOWN");
});

test("Attributes do not lose their value because unrelated child text was omitted", () => {
  const report = run({
    nodes: {
      i: { tag: "img", parentId: "body", omitted: 1 },
      d: { tag: "meta", parentId: "head", omitted: 1 },
    },
    images: [img(" ")],
    meta: [{ ...description("D".repeat(130)), nodeId: "d" }],
  });
  assert.equal(one(report, "IMG.ALT_USE").status, "FAIL");
  assert.equal(one(report, "META.LENGTH", "description").status, "PASS");
});

test("Missing owner information and incomplete IMG capture do not prove absence", () => {
  const report = run({
    nodes: {
      t: { tag: "title", parentId: "not-in-snapshot" },
      i: { tag: "img", parentId: "body" },
    },
    meta: [{ ...title("Obsah"), nodeId: "t" }],
    images: [img("Popis", "j")],
    errors: [{ stage: "images", nodeId: "i", message: "TypeError" }],
  });
  assert.ok(statuses(report, "META.PRESENT", "title").every((s) => s === "UNKNOWN"));
  assert.deepEqual(statuses(report, "IMG.ALT_ATTRIBUTE").sort(), ["PASS", "UNKNOWN"]);
  assert.deepEqual(statuses(report, "IMG.ALT_USE").sort(), ["PASS", "UNKNOWN"]);
});

test("An omitted body subtree does not prove a missing H1 or affect the head", () => {
  const report = run({
    nodes: { body: { tag: "body", parentId: "html", omitted: 1 } },
    redaction: { marker, applied: true, omitted: 1 },
    meta: [title("Nadpis")],
  });
  assert.equal(one(report, "H1.PRESENT").status, "UNKNOWN");
  assert.equal(one(report, "META.UNIQUE", "title").status, "PASS");
  assert.equal(one(report, "META.PRESENT", "description").status, "FAIL");
});

test("An unavailable IMG record retains its actual node ID without inventing an occurrence", () => {
  const report = run({
    nodes: { a: { tag: "img", parentId: "body" }, b: { tag: "img", parentId: "body" } },
  });
  const checks = matches(report, "IMG.ALT_ATTRIBUTE");
  assert.equal(checks.length, 2);
  for (const check of checks) {
    const ref = report.evidence.find((e) => e.id === check.evidenceIds[0]);
    assert.equal(check.status, "UNKNOWN");
    assert.equal(ref.nodeId, check.subjectId);
    assert.equal(ref.occurrenceId, undefined);
    assert.equal(ref.observed, 0);
  }
});
