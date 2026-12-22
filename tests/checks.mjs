import { test } from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../extension/analyze.js";
import { verify } from "../extension/http.js";
const base = {
  url: "https://www.o2.cz/",
  meta: [],
  blocks: [],
  links: [],
  images: [],
  headings: [],
};

test("return from H3 to H2 and empty/missing metadata", () => {
  const d = analyze({
    ...base,
    meta: [{ key: "title", value: " " }],
    headings: [1, 2, 3, 2].map((level) => ({ level })),
  });
  assert.equal(d.missing, false);
  assert.ok(d.headings.every((x) => !x.warning));
  assert.deepEqual(
    d.meta.map((x) => x.warning),
    ["Prázdné", "Chybí"],
  );
});
test("untrusted, external, and action URLs", () => {
  const links = [
    "https://other.example/",
    "javascript:void(0)",
    "https://www.o2.cz/%6Cogout",
    "https://www.o2.cz/?action=delete",
    "https://www.o2.cz/doc",
  ].map((url) => ({ url, raw: url }));
  const d = analyze({ ...base, links });
  assert.deepEqual(
    d.links.map((x) => x.target),
    [null, null, null, null, links[4].url],
  );
  assert.equal(d.links[0].kind, "Externí");
});
test("bounded requests, deduplication, timeout and blocked status", async (t) => {
  let running = 0,
    peak = 0;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(opts.credentials, "omit");
    assert.equal(opts.method, "HEAD");
    peak = Math.max(peak, ++running);
    await new Promise((resolve) => setTimeout(resolve, 10));
    running--;
    opts.signal.throwIfAborted();
    return { status: 403 };
  });
  const results = [];
  await verify(
    [1, 2, 3, 4, 5, 5].map((i) => base.url + i),
    new AbortController().signal,
    (_, r) => results.push(r),
  );
  assert.equal(peak, 4);
  assert.deepEqual(results, Array(5).fill("Neověřeno · 403"));
  await verify(
    [base.url + "6"],
    new AbortController().signal,
    (_, r) => results.push(r),
    1,
  );
  assert.match(results.at(-1), /timeout/);
});
test("activation opens the inspector for the clicked tab", async () => {
  let listener, opened;
  globalThis.chrome = {
    action: { onClicked: { addListener: (fn) => (listener = fn) } },
    runtime: { getURL: (x) => x },
    tabs: { create: (x) => (opened = x) },
  };
  await import("../extension/worker.js");
  listener({ id: 42 });
  assert.equal(opened.url, "index.html#42");
});
