// Parts that need no browser: the text of a size, inline data, and pictures over a
// made-up Chrome for what a real one does not do on request.
import assert from "node:assert/strict";
import { test } from "node:test";
import { formatBytes } from "../../src/inspector/extras.js";
import { createPreviews } from "../../src/inspector/previews.js";

test("velikost: desítkové jednotky, neznámé není nula", () => {
  const plain = (n) => formatBytes(n).replace(/\s/g, " ");
  for (const [bytes, text] of [[null, "Nezjištěno"], [undefined, "Nezjištěno"], [999, "999 B"], [1000, "1 kB"], [12345, "12,3 kB"], [143992, "144 kB"], [999499, "999 kB"], [999500, "1 MB"], [1234567, "1,23 MB"]]) assert.equal(plain(bytes), text);
});
const event = () => { const set = new Set(); return { addListener: (f) => set.add(f), removeListener: (f) => set.delete(f), fire: (...a) => [...set].forEach((f) => f(...a)), size: () => set.size }; };
function world({ attach = async () => {}, send = () => new Promise(() => {}), allowed = true, windows = [], incognito = true } = {}) {
  const w = { removed: [], states: [], opened: 0 };
  w.chrome = {
    runtime: { connect: () => ({ onDisconnect: event(), postMessage() {}, disconnect() {} }) },
    extension: { isAllowedIncognitoAccess: async () => allowed },
    windows: { getAll: async () => windows, create: async () => (w.opened++, { incognito, tabs: [{ id: 9, incognito }] }) },
    tabs: { onCreated: event(), remove: async (id) => void w.removed.push(id) },
    debugger: { attach, detach: async () => {}, sendCommand: send, onEvent: event(), onDetach: event() },
  };
  w.previews = createPreviews({ chrome: w.chrome, seal: (a) => a, allowed: () => true, changed: (p) => w.states.push(p), limits: { stepMs: 40 }, source: async () => ({ address: "https://www.o2.cz/", snapshotId: "s" }) });
  w.clean = () => w.removed.join() === "9" && !w.chrome.debugger.onEvent.size() && !w.chrome.debugger.onDetach.size() && !w.chrome.tabs.onCreated.size();
  return w;
}
test("Chrome připojení odmítne, neodpoví nebo ho uživatel ukončí: důvod a úklid", async () => {
  const refused = world({ attach: async () => { throw new Error("Another debugger is already attached"); } });
  await refused.previews.capture("mobile");
  assert.equal(refused.previews.get().profiles.mobile.reason.code, "DEBUGGER_REFUSED");
  const silent = world();
  await silent.previews.capture("mobile");
  assert.equal(silent.previews.get().profiles.mobile.reason.code, "TIMEOUT");
  const closed = world();
  const running = closed.previews.capture("mobile");
  await new Promise((r) => setTimeout(r, 10));
  closed.chrome.debugger.onDetach.fire({ tabId: 9 }, "canceled_by_user");
  await running;
  assert.equal(closed.previews.get().profiles.mobile.reason.code, "DEBUGGER_DETACHED");
  for (const w of [refused, silent, closed]) assert.ok(w.clean());
});
test("bez odděleného anonymního okna žádné načtení ani snímek", async () => {
  for (const [how, code, opened] of [[{ allowed: false }, "ANONYMOUS_NOT_ALLOWED", 0], [{ windows: [{ incognito: true }] }, "ANONYMOUS_IN_USE", 0], [{ incognito: false }, "NOT_ISOLATED", 1]]) {
    let sent = 0;
    const w = world({ ...how, attach: async () => void sent++ });
    await w.previews.capture("mobile");
    const p = w.previews.get().profiles.mobile;
    assert.deepEqual([p.reason.code, p.image, w.opened, sent, w.removed.length], [code, null, opened, 0, opened]);
  }
  const w = world();
  const running = w.previews.capture("mobile");
  await new Promise((r) => setTimeout(r, 10));
  w.chrome.tabs.onCreated.fire({ id: 5, incognito: false });
  w.chrome.tabs.onCreated.fire({ id: 6, incognito: true });
  await running;
  assert.equal(w.previews.get().profiles.mobile.reason.code, "ANONYMOUS_IN_USE");
  assert.ok(w.clean());
});
test("bez oprávnění se nic nespustí", async () => {
  const w = world();
  delete w.chrome.debugger;
  const previews = createPreviews({ chrome: w.chrome, changed: () => assert.fail("změna") });
  await previews.capture();
  assert.equal(previews.get().state, "unavailable");
});
test("zahozené snímání už nic nezveřejní a jde spustit nové", async () => {
  const w = world();
  const old = w.previews.capture("mobile");
  await new Promise((r) => setTimeout(r, 5));
  w.previews.discard();
  const count = w.states.length;
  await old;
  assert.equal(w.states.length, count);
  assert.equal(w.previews.get().state, "idle");
  await w.previews.capture("tablet");
  assert.equal(w.previews.get().profiles.mobile.state, "idle");
});
