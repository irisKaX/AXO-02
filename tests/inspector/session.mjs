// Situations that a test cannot bring about in a real Chrome, over a made-up one:
// a withdrawn access, a discarded tab, a failed collection, a foreign result.
// Everything else runs in a real browser, see tests/native/core.mjs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import Ajv from "ajv/dist/2020.js";
import { createInspector, supportedPage, tabFromAddress } from "../../src/inspector/index.js";

const read = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8"));
const validate = new Ajv({ strict: false }).compile(read("../../interface/state.schema.json"));
const snapshot = read("fixture.json");
const event = () => {
  const set = new Set();
  return { addListener: (f) => set.add(f), removeListener: (f) => set.delete(f), fire: (...a) => [...set].forEach((f) => f(...a)), size: () => set.size };
};
function world() {
  const w = {
    tab: { id: 7, url: "https://www.o2.cz/osobni/ukazka" },
    collect: async () => [{ result: structuredClone(snapshot), documentId: "D1" }],
    probe: async () => [{ result: true }],
    answer: { type: "same" },
    injections: 0,
  };
  w.chrome = {
    runtime: { id: "axo", onMessage: event() },
    permissions: { onRemoved: event() },
    scripting: {
      executeScript: ({ files }) => {
        if (!files) return w.probe();
        w.injections++;
        return w.collect();
      },
    },
    tabs: {
      get: async () => (w.tab ? w.tab : Promise.reject(new Error("No tab with id: 7."))),
      onRemoved: event(),
      onReplaced: event(),
      onUpdated: event(),
      connect: () => {
        const port = { onMessage: event(), onDisconnect: event(), postMessage: () => w.answer && queueMicrotask(() => port.onMessage.fire(w.answer)), disconnect() {} };
        return (w.port = port);
      },
    },
  };
  w.states = [];
  w.inspector = createInspector({ tabId: 7, chrome: w.chrome, limits: { collectMs: 40, answerMs: 30 } });
  w.inspector.subscribe((s) => {
    assert.ok(validate(s), JSON.stringify(validate.errors));
    w.states.push(s);
  });
  w.last = () => w.states.at(-1);
  return w;
}
const pause = (ms = 10) => new Promise((r) => setTimeout(r, ms));
const denied = () => Promise.reject(new Error("Cannot access contents of the page. Extension manifest must request permission to access the respective host."));

test("a result is current only after the page confirmed it", async () => {
  const w = world();
  w.answer = null;
  await w.inspector.start();
  assert.equal(w.last().display, "unconfirmed");
  assert.equal(w.last().freshness.reason, "CHECKING");
  await pause(50);
  assert.equal(w.last().freshness.reason, "SOURCE_NOT_RESPONDING");
  w.port.onMessage.fire({ type: "same" });
  assert.equal(w.last().display, "current");
});
test("access withdrawn: the data are no longer shown as current, a refresh asks for the icon", async () => {
  const w = world();
  await w.inspector.start();
  await pause();
  assert.equal(w.last().display, "current");
  w.probe = denied;
  w.collect = denied;
  w.chrome.permissions.onRemoved.fire({ origins: ["https://www.o2.cz/*"] });
  await pause();
  assert.deepEqual([w.last().display, w.last().freshness.reason], ["unconfirmed", "PERMISSION_LOST"]);
  await w.inspector.refresh();
  assert.deepEqual([w.last().status, w.last().reason.code, w.last().can.reopenFromIcon], ["unavailable", "PERMISSION_REQUIRED", true]);
});
test("a late confirmation does not outweigh the lost access", async () => {
  const w = world();
  await w.inspector.start();
  await pause();
  const { port } = w;
  w.probe = denied;
  w.chrome.permissions.onRemoved.fire({});
  await pause();
  port.onMessage.fire({ type: "same" });
  await pause();
  assert.deepEqual([w.last().display, w.last().freshness.reason], ["unconfirmed", "PERMISSION_LOST"]);
  // The access is back: Chrome and the page are asked again.
  w.probe = async () => [{ result: true }];
  await w.inspector.checkFreshness();
  await pause();
  assert.equal(w.last().display, "current");
});
test("a change nobody has examined yet ends the confirmation at once", async () => {
  const w = world();
  await w.inspector.start();
  await pause();
  w.answer = null;
  w.port.onMessage.fire({ type: "maybe", pause: 5 });
  assert.deepEqual([w.last().display, w.last().freshness.reason], ["unconfirmed", "CHECKING"]);
  await pause(60);
  assert.equal(w.last().freshness.reason, "SOURCE_NOT_RESPONDING");
  w.port.onMessage.fire({ type: "same" });
  assert.equal(w.last().display, "current");
  w.port.onMessage.fire({ type: "maybe", pause: 5 });
  w.port.onMessage.fire({ type: "changed", areas: ["prices"] });
  await pause(60);
  assert.equal(w.last().display, "outdated");
});
test("the end of a declared validity ends the confirmation, also after a sleep of the computer", async () => {
  const w = world();
  const at = new Date(Date.now() + 3600e3).toISOString();
  w.collect = async () => {
    const s = structuredClone(snapshot);
    s.time = new Date().toISOString();
    for (const b of s.blocks) b.raw = b.raw.replace('"price":"324"', `"validThrough":"${at}","price":"324"`);
    return [{ result: s, documentId: "D1" }];
  };
  await w.inspector.start();
  await pause();
  assert.equal(w.last().display, "current");
  const { now } = Date;
  try {
    // No timer has run, the page only answers late.
    Date.now = () => now() + 7200e3;
    w.port.onMessage.fire({ type: "same" });
    assert.deepEqual([w.last().status, w.last().display, w.last().reason.code], ["stale", "outdated", "VALIDITY_CHANGED"]);
  } finally {
    Date.now = now;
  }
  await w.inspector.refresh();
  await pause();
  assert.equal(w.last().display, "current");
  w.inspector.stop();
});
test("a tab that Chrome discarded, before and during the watch", async () => {
  const w = world();
  await w.inspector.start();
  await pause();
  w.tab.discarded = true;
  w.port.onDisconnect.fire();
  await pause();
  assert.deepEqual([w.last().status, w.last().reason.code, w.last().data], ["unavailable", "TAB_DISCARDED", null]);
  await w.inspector.refresh();
  assert.equal(w.last().reason.code, "TAB_DISCARDED");
  assert.equal(w.injections, 1);
});
test("a disconnected page that nobody can ask about is not the page we read", async () => {
  const w = world();
  await w.inspector.start();
  await pause();
  w.probe = denied;
  w.port.onDisconnect.fire();
  await pause();
  assert.deepEqual([w.last().reason.code, w.last().data], ["DOCUMENT_REPLACED", null]);
});
test("another page after a content change removes the outdated data as well", async () => {
  const w = world();
  await w.inspector.start();
  await pause();
  w.port.onMessage.fire({ type: "changed", areas: ["prices", "text"] });
  assert.deepEqual([w.last().display, w.last().freshness.areas], ["outdated", ["prices", "text"]]);
  w.probe = async () => Promise.reject(new Error("No document with id D1 in tab 7"));
  w.chrome.tabs.onUpdated.fire(7, { status: "complete" });
  await pause();
  assert.deepEqual([w.last().display, w.last().reason.code], ["none", "DOCUMENT_REPLACED"]);
});
test("nothing late, nothing foreign", async () => {
  const w = world();
  const waiting = [];
  w.collect = () => new Promise((done) => waiting.push(done));
  const first = w.inspector.start();
  await pause(1);
  const second = w.inspector.refresh();
  await pause(1);
  const other = structuredClone(snapshot);
  other.title = "Druhá";
  waiting[1]([{ result: other, documentId: "D1" }]);
  await second;
  waiting[0]([{ result: structuredClone(snapshot), documentId: "D1" }]);
  await first;
  await pause();
  assert.equal(w.states.filter((s) => s.data && s.requestId === 1).length, 0);
  assert.equal(w.last().requestId, 2);
  // The port of a former run says something after the new run began.
  const old = w.port;
  w.collect = async () => [{ result: structuredClone(snapshot), documentId: "D1" }];
  await w.inspector.refresh();
  old.onMessage.fire({ type: "changed", areas: ["prices"] });
  await pause();
  assert.equal(w.last().display, "current");
  w.chrome.tabs.onRemoved.fire(8);
  assert.equal(w.last().display, "current");
});
test("failures have a code, no data, and allow a new attempt", async () => {
  const w = world();
  const error = console.error;
  const logged = [];
  console.error = (...a) => logged.push(a.join(" "));
  for (const [collect, code] of [
    [async () => [{ result: null }], "COLLECTION_FAILED"],
    [async () => Promise.reject(new Error("tajné heslo")), "COLLECTION_FAILED"],
    [() => new Promise(() => {}), "TIMEOUT"],
    [async () => [{ result: { ...structuredClone(snapshot), nodes: 5, visible: 5, blocks: 5 } }], "ANALYSIS_FAILED"],
    [async () => [{ result: { ...structuredClone(snapshot), version: "0.9.0" } }], "ANALYSIS_FAILED"],
  ]) {
    w.collect = collect;
    await w.inspector.refresh();
    assert.deepEqual([w.last().status, w.last().reason.code, w.last().data, w.last().can.refresh], ["error", code, null, true]);
  }
  console.error = error;
  assert.ok(!logged.join().includes("tajné"));
  w.collect = async () => [{ result: structuredClone(snapshot), documentId: "D1" }];
  await w.inspector.refresh();
  await pause();
  assert.equal(w.last().display, "current");
});
test("a foreign page is not collected at all", async () => {
  const w = world();
  w.tab.url = "https://example.com/";
  await w.inspector.start();
  assert.deepEqual([w.last().reason.code, w.injections], ["UNSUPPORTED_PAGE", 0]);
});
test("stop ends everything", async () => {
  const w = world();
  await w.inspector.start();
  await pause();
  const count = w.states.length;
  w.inspector.stop();
  w.port.onMessage.fire({ type: "changed", areas: ["prices"] });
  w.chrome.tabs.onRemoved.fire(7);
  await w.inspector.refresh();
  assert.equal(w.states.length, count);
  assert.equal(w.chrome.tabs.onRemoved.size() + w.chrome.runtime.onMessage.size(), 0);
});
test("addresses", () => {
  assert.equal(tabFromAddress("#12"), 12);
  assert.equal(tabFromAddress("#x"), null);
  for (const good of ["https://www.o2.cz/osobni", "http://www.o2.cz/"]) assert.ok(supportedPage(good));
  for (const bad of ["https://o2.cz/", "https://www.o2.cz.example.com/", "https://a@www.o2.cz/", "https://www.o2.cz:8443/", "chrome://newtab/", undefined])
    assert.ok(!supportedPage(bad));
});
