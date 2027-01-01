import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/analyzer/index.js";
import { snapshot } from "./analyzer/fixture.mjs";
const run = (raw, options = {}) => analyze({ inputVersion: "1.0", snapshot: raw, ...options });
test("unsupported versions, source, address and missing identity fail closed", () => {
  for (const data of [
    null,
    {},
    snapshot({ version: "1.1.1" }),
    snapshot({ snapshot: {} }),
    snapshot({ url: "https://www.o2.cz.example.org/" }),
    snapshot({ url: "https://www.o2.cz:8443/" }),
  ]) {
    const report = run(data);
    assert.deepEqual(report.diagnostics, [{ code: "UNSUPPORTED_INPUT" }]);
    assert.deepEqual(report.results, []);
  }
  for (const opts of [
    { inputVersion: "2.0" },
    { policy: { version: "2" } },
    { rulesetVersion: "2" },
  ])
    assert.equal(run(snapshot(), opts).diagnostics[0].code, "UNSUPPORTED_INPUT");
});

test("incomplete evidence is not proof of absence and does not erase unrelated checks", () => {
  const d = snapshot({
    meta: [{ key: "title", value: "Page" }],
    headings: [{ level: 1, text: "Example" }],
  });
  delete d.meta;
  let report = run(d);
  assert.ok(report.diagnostics.some((x) => x.code === "MISSING_COLLECTION"));
  assert.ok(
    report.results.filter((x) => x.ruleId === "META.PRESENT").every((x) => x.status === "UNKNOWN"),
  );
  assert.ok(report.results.some((x) => x.ruleId === "H1.TEXT" && x.status === "PASS"));
  d.headings[0].nodeId = "other-document";
  report = run(d);
  assert.equal(report.coverage.headings.skipped, 1);
  assert.ok(!report.results.some((x) => x.ruleId === "H1.PRESENT" && x.status === "FAIL"));
});
test("isolated image transport issues, index zero, broken price links and traces", () => {
  const d = snapshot({
    images: [{ kind: "src", urlRef: 0, alt: "Logo" }],
    imageValues: ["data:image/png;base64,abc"],
    meta: [{ key: "title", value: "Test" }],
    visible: [{ value: "499 Kč", priceRefs: [{ sourceId: "priceSources:999" }] }],
  });
  let r = run(d);
  assert.equal(r.coverage.images.status, "complete");
  assert.equal(r.diagnostics[0].code, "INVALID_PRICE_REFERENCE");
  d.images[0].urlRef = 1;
  r = run(d);
  assert.equal(r.coverage.images.status, "partial");
  assert.ok(r.results.some((x) => x.ruleId === "META.TEXT" && x.status === "PASS"));
  assert.ok(!JSON.stringify(r).includes("data:image/"));
});
test("all evidence and section ids are resolvable without mutating frozen input or accessing IO", (t) => {
  const d = snapshot({
    meta: [{ key: "description", value: "Example" }],
    blocks: [
      {
        kind: "JSON-LD",
        raw: JSON.stringify({
          "@context": "https://untrusted.invalid/context",
          "@type": "Product",
          name: "Example",
        }),
      },
    ],
  });
  function freeze(v) {
    if (v && typeof v === "object") {
      Object.values(v).forEach(freeze);
      Object.freeze(v);
    }
  }
  freeze(d);
  const fetch = t.mock.method(globalThis, "fetch", () => assert.fail("no network"));
  const r = run(d);
  assert.equal(fetch.mock.callCount(), 0);
  assert.ok(!Object.hasOwn(r, "score"));
  const seen = new Set(r.results.map((v) => v.id));
  assert.equal(seen.size, r.results.length);
  assert.deepEqual(new Set(Object.values(r.sections).flat()), seen);
  const proofs = new Set(r.evidence.map((v) => v.id));
  assert.ok(
    r.results.every((x) => x.evidenceIds.length > 0 && x.evidenceIds.every((id) => proofs.has(id))),
  );
  assert.equal(
    r.diagnostics.some((d) => d.code === "UNSUPPORTED_CONTEXT"),
    true,
  );
});
test("two incomplete stages retain separate evidence on the same collection", () => {
  const d = snapshot({
    errors: ["a", "b"].map((nodeId) => ({
      stage: "markup",
      message: "TypeError",
      nodeId,
      path: "html",
    })),
  });
  const r = run(d);
  const ids = r.diagnostics.filter((d) => d.collection === "meta").map((d) => d.evidenceId);
  assert.equal(new Set(ids).size, 2);
});

test("a document still loading does not establish missing metadata or H1", () => {
  const d = snapshot();
  d.snapshot.readyState = "loading";
  const report = run(d);
  assert.ok(report.diagnostics.some((x) => x.code === "DOCUMENT_LOADING"));
  assert.ok(
    report.results
      .filter((x) => x.ruleId.endsWith(".PRESENT"))
      .every((x) => x.status === "UNKNOWN"),
  );
});
test("an occurrence from a different Collector document stays invalid even with an injected node", () => {
  const d = snapshot({ meta: [{ key: "title", value: "Page", nodeId: "a".repeat(20) + "-n2" }] });
  d.snapshot.documentId = "b".repeat(20);
  const report = run(d);
  assert.equal(report.coverage.meta.skipped, 1);
  assert.ok(
    report.results.filter((x) => x.ruleId === "META.PRESENT").every((x) => x.status === "UNKNOWN"),
  );
});
