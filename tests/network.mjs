import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyze } from "../extension/analyze.js";
import { verify } from "../extension/http.js";
const origin = "https://www.o2.cz";
const foreign = [
  "https://outside.invalid/a",
  "https://o2.cz/a",
  "https://www.o2.cz.example.org/a",
  "https://www.o2.cz@other.example/a",
  "ftp://www.o2.cz/a",
  "https://www.o2.cz:8443/a",
  "http://user@www.o2.cz/a",
];
const blocked = [
  ...foreign,
  origin + "/logout",
  origin + "/?q=test",
  origin + "/reset/private",
  origin + "/%256Cogout",
];
test("N13 only exact O2 permissions and link targets", () => {
  const manifest = JSON.parse(readFileSync("extension/manifest.json"));
  assert.deepEqual(manifest.optional_host_permissions.sort(), [
    "http://www.o2.cz/*",
    "https://www.o2.cz/*",
  ]);
  const links = [...blocked, origin + "/ok"].map((raw) => ({ raw, url: raw }));
  const d = analyze({
    url: origin,
    meta: [],
    headings: [],
    blocks: [],
    links,
    images: [],
  });
  assert.deepEqual(
    d.links.filter((l) => l.target).map((x) => x.target),
    [origin + "/ok"],
  );
  assert.equal(d.links[0].kind, "Externí");
  assert.equal(d.links[0].url, foreign[0]);
});
test("N13 direct calls, every redirect, opaque redirects and loops fail closed", async (t) => {
  const log = [],
    results = new Map();
  const next = {
    "/safe": "/ok",
    "/unsafe": "/jump",
    "/jump": foreign[0],
    "/secret": "/logout",
    "/cycle": "/cycle",
  };
  t.mock.method(globalThis, "fetch", async (url, options) => {
    log.push([url, options]);
    const path = new URL(url).pathname;
    if (path === "/opaque")
      return { type: "opaqueredirect", status: 0, headers: new Headers() };
    if (next[path])
      return new Response(null, {
        status: 302,
        headers: { Location: next[path] },
      });
    return new Response(null, { status: 200 });
  });
  await verify(
    [
      ...blocked,
      ...["safe", "unsafe", "secret", "cycle", "opaque"].map(
        (x) => origin + "/" + x,
      ),
    ],
    new AbortController().signal,
    (u, r) => results.set(u, r),
  );
  assert.ok(
    log.every(
      ([u, o]) =>
        u.startsWith(origin + "/") &&
        !blocked.includes(u) &&
        o.redirect === "manual" &&
        o.credentials === "omit" &&
        o.referrerPolicy === "no-referrer",
    ),
  );
  assert.ok(log.length < 15 && log.some(([u]) => u === origin + "/jump"));
  assert.match(results.get(origin + "/safe"), /Přesměrováno → 200/);
  for (const path of ["unsafe", "cycle", "opaque", "secret"])
    assert.match(results.get(origin + "/" + path), /Neověřeno/);
});
