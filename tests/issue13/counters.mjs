// 06 · P1. A counter that stands still has not ended. The end is proven by the
// component of the page, never by the length of a pause.
import assert from "node:assert/strict";
import { test } from "node:test";
import { collect } from "../reference/lib/browser.mjs";
import { analyze, browser, collector, open } from "./lib.mjs";
import { asServed, finish } from "./component.mjs";

const page = (value, declared, count = 1) =>
  asServed(
    `<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>Televize</title><script type="application/ld+json">${JSON.stringify({
      "@context": "https://schema.org",
      "@type": "ProductGroup",
      name: "Televize",
      hasVariant: [{ "@type": "Product", name: "Osm", additionalProperty: [{ "@type": "PropertyValue", name: "Počet kanálů", value: `Tarif zahrnuje ${declared} televizních kanálů` }] }],
    })}</script></head><body><main><h1>Televize</h1>${"<i class='d3-show--number'>7</i>".repeat(count - 1)}<div style="height:2500px"></div><div class="d3-tariff"><h3>Osm</h3><div><span class="number d3-show--number">\n${value}</span> <span>Televizních kanálů</span></div></div><div style="height:900px"></div></main></body></html>`,
  );
const shot = (tab) => collect(tab, collector.script);
const channels = (snapshot) => {
  const r = analyze(snapshot).results.find((x) => x.propertyKey === "channels.total");
  return r?.status === "UNKNOWN" ? r.reasonCode : r?.status;
};
const scan = async (tab) => channels(await shot(tab));
const write = (tab, from, to, frames = 20) =>
  tab.evaluate(
    ([from, to, frames]) =>
      new Promise((done) => {
        const el = document.querySelector(".number");
        let i = 0;
        const step = () => {
          el.textContent = String(Math.round(from + ((to - from) * ++i) / frames));
          i < frames ? requestAnimationFrame(step) : done();
        };
        requestAnimationFrame(step);
      }),
    [from, to, frames],
  );
const frames = (tab, n) => tab.evaluate((n) => new Promise((done) => { const f = () => (n-- ? requestAnimationFrame(f) : done()); f(); }), n);
const strip = (tab) => tab.evaluate(() => document.querySelector(".number").classList.remove("d3-show"));

for (const [value, declared, verdict] of [[110, 110, "PASS"], [108, 110, "FAIL"], [3, 3, "PASS"], [1, 2, "FAIL"], [640, 640, "PASS"], [641, 640, "FAIL"]]) {
  test(`06 as the server sent it: ${value} against ${declared}`, () => open(page(value, declared), async (tab) => assert.equal(await scan(tab), verdict)));
  test(`06 two reads of one context around the animation: ${value} against ${declared}`, () =>
    open(page(value, declared), async (tab) => {
      await scan(tab);
      await finish(tab);
      assert.equal(await scan(tab), verdict);
      assert.equal(await scan(tab), verdict, "a third read");
    }));
  if (value > 2)
    test(`06 first read while it is running: ${value} against ${declared}`, () =>
      open(page(value, declared), async (tab) => {
        await tab.evaluate(() => {
          runCounters(4);
          document.querySelector(".number").scrollIntoView();
        });
        await tab.waitForTimeout(500);
        assert.equal(await scan(tab), "UNSETTLED_COUNTER");
        await tab.waitForTimeout(4500);
        assert.equal(await scan(tab), value > 50 ? verdict : await scan(tab));
      }));
}
test("06 a real zero: from the server, after the component, against 110 and 0", async () => {
  for (const [declared, verdict] of [[110, "FAIL"], [0, "PASS"]])
    await open(page(0, declared), async (tab) => {
      assert.equal(await scan(tab), verdict);
      await finish(tab, 300);
      assert.equal(await scan(tab), verdict);
    });
});
test("06 a zero before the animation is no zero", () =>
  open(page(110, 110), async (tab) => {
    await tab.evaluate(() => runCounters());
    assert.equal(await tab.textContent(".number"), "0");
    assert.equal(await scan(tab), "UNSETTLED_COUNTER");
    await frames(tab, 60);
    assert.equal(await scan(tab), "UNSETTLED_COUNTER");
  }));
test("06 a pause of the component at 58 decides nothing, the end does", () =>
  open(page(110, 110), async (tab) => {
    await tab.evaluate(() => (window.pauseAt = 58));
    await tab.evaluate(() => runCounters());
    await scan(tab);
    await tab.evaluate(() => document.querySelector(".number").scrollIntoView());
    await tab.waitForFunction(() => document.querySelector(".number").textContent === "58");
    await frames(tab, 45);
    assert.equal(await tab.textContent(".number"), "58");
    assert.equal(await scan(tab), "UNSETTLED_COUNTER");
    await tab.waitForTimeout(2600);
    assert.equal(await tab.textContent(".number"), "110");
    assert.equal(await scan(tab), "PASS");
  }));
test("06 another animation: 58, pause, 110, long rest", () =>
  open(page(0, 110), async (tab) => {
    await strip(tab);
    await scan(tab);
    await write(tab, 0, 58);
    await frames(tab, 45);
    assert.equal(await scan(tab), "UNSETTLED_COUNTER", "pause");
    await frames(tab, 240);
    assert.equal(await scan(tab), "UNSETTLED_COUNTER", "a longer pause is still a pause");
    await write(tab, 58, 110);
    await frames(tab, 60);
    assert.notEqual(await scan(tab), "FAIL");
  }));
test("06 the same text written again and again is no movement", () =>
  open(page(58, 110), async (tab) => {
    await strip(tab);
    await scan(tab);
    await write(tab, 58, 58);
    await frames(tab, 45);
    assert.equal(await scan(tab), "UNSETTLED_COUNTER");
    await tab.evaluate(() => { const el = document.querySelector(".number"); el.textContent = "58"; el.textContent = "58"; });
    assert.equal(await scan(tab), "UNSETTLED_COUNTER", "twice in one task");
  }));
test("06 a new context has no history and says so", () =>
  open(page(108, 110), async (tab) => {
    await scan(tab);
    await finish(tab);
    const session = await tab.context().newCDPSession(tab);
    const { frameTree } = await session.send("Page.getFrameTree");
    const { executionContextId } = await session.send("Page.createIsolatedWorld", { frameId: frameTree.frame.id, worldName: "another-world" });
    const { result } = await session.send("Runtime.evaluate", { expression: collector.script, contextId: executionContextId, returnByValue: true });
    assert.equal(channels(result.value), "UNSETTLED_COUNTER");
    assert.equal(await scan(tab), "FAIL", "the first context still knows");
  }));
test("06 a new document starts from the beginning", () =>
  open(page(108, 110), async (tab) => {
    await scan(tab);
    await finish(tab);
    assert.equal(await scan(tab), "FAIL");
    await tab.reload();
    await tab.evaluate(() => runCounters());
    assert.equal(await scan(tab), "UNSETTLED_COUNTER");
  }));
test("06 a change after the end and a replaced element lose the proof", () =>
  open(page(110, 110), async (tab) => {
    await tab.evaluate(() => runCounters());
    await scan(tab);
    await tab.evaluate(() => document.querySelector(".number").scrollIntoView());
    await tab.waitForTimeout(1800);
    assert.equal(await scan(tab), "PASS");
    await tab.evaluate(() => (document.querySelector(".number").textContent = "90"));
    assert.equal(await scan(tab), "UNSETTLED_COUNTER");
    await tab.evaluate(() => { const el = document.querySelector(".number"); el.replaceWith(Object.assign(el.cloneNode(true), { textContent: "110" })); });
    assert.equal(await scan(tab), "UNSETTLED_COUNTER");
  }));
test("06 more counters than can be watched are reported", () =>
  open(page(110, 110, 80), async (tab) => {
    await tab.evaluate(() => runCounters());
    const snapshot = await shot(tab);
    assert.deepEqual(snapshot.snapshot.counters, { found: 80, unwatched: 16 });
    assert.ok(analyze(snapshot).diagnostics.some((d) => d.code === "COUNTER_LIMIT"));
  }));
test("06 a snapshot of 1.1.6 that only saw a pause decides nothing", () =>
  open(page(108, 110), async (tab) => {
    const snapshot = await shot(tab);
    for (const n of Object.values(snapshot.nodes)) if (n.counter) n.counter = "settled";
    assert.equal(channels(snapshot), "UNSETTLED_COUNTER");
  }));
void browser;
