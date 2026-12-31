// The declarations for search engines, read by the built module in a browser and
// judged by the inspector. The expectations are in seo-cases.mjs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { launch } from "../reference/lib/browser.mjs";
import { readHeaders, withHeaders, withSignals } from "../../src/inspector/extras.js";
import { headers, pages } from "./seo-cases.mjs";

const script = readFileSync(new URL("../../extension-core/signals.js", import.meta.url), "utf8");
const bare = () => ({ page: {}, sections: { metadata: { unavailable: ["canonical", "keywords", "viewport", "hreflang", "twitter"].map((key) => ({ key })) }, robots: {} } });
const html = ({ head = "", body = "" }) => `<!doctype html><html><head><title>x</title>${head}</head><body><p>x</p>${body}</body></html>`;
let browser, page, served;
before(async () => {
  browser = await launch();
  page = await browser.newPage();
  await page.route("**/*", (route) => (route.request().isNavigationRequest() ? route.fulfill({ contentType: "text/html", body: served }) : route.abort()));
});
after(() => browser.close());
async function read(c) {
  served = html(c);
  await page.goto("https://www.o2.cz/osobni/test");
  if (c.then) await page.evaluate(c.then);
  return page.evaluate(`${script};__axoSignals1.take(new Date().toISOString())`);
}
const part = (actual, expected, name) => assert.deepEqual(Object.fromEntries(Object.keys(expected).map((k) => [k, actual[k]])), expected, name);

test("očekávání nad živým dokumentem", async (t) => {
  for (const c of pages)
    await t.test(c.name, async () => {
      const signals = await read(c);
      const data = withSignals(bare(), signals);
      const { metadata, robots } = data.sections;
      if (c.canonical) part(metadata.canonical, c.canonical, c.name);
      if (c.url) assert.equal(metadata.canonical.items[0].url, c.url);
      if ("raw" in c) assert.equal(metadata.canonical.items[0].raw, c.raw);
      if (c.hidden) assert.ok(!JSON.stringify(data).includes(c.hidden) && metadata.canonical.items[0].masked);
      if (c.viewport) part(metadata.viewport, c.viewport, c.name);
      if (c.robots) {
        const [all, google] = robots.effective;
        assert.deepEqual([all.index, all.follow], c.robots);
        assert.deepEqual([google.index, google.follow], c.google);
        assert.equal(robots.signal.code, c.code);
        assert.notEqual(robots.signal.color, "green", "bez hlaviček nesmí být zelená");
        if (c.conflict) assert.equal(google.conflict, true);
        if (c.decided) assert.deepEqual(robots.signal.decidedBy, c.decided);
        if (c.sectionState) assert.deepEqual([robots.state, robots.directive.reason], [c.sectionState, c.reason]);
      }
    });
});
test("hlavičky ze samostatného dotazu", async (t) => {
  for (const c of headers)
    await t.test(c.name, async () => {
      const data = withSignals(bare(), await read({ head: c.head }));
      if (c.response) data.page.response = c.response;
      const { signal, headers } = withHeaders(data, readHeaders({ ...c.answer, checkedAt: "2027-01-01T00:00:00.000Z" }, (a) => a)).sections.robots;
      assert.deepEqual([signal.color, signal.code], [c.color, c.code]);
      if ("robots" in c) assert.equal(headers.robots.length, c.robots);
      if (c.canonical) assert.deepEqual(headers.canonical.map((x) => x.url), c.canonical);
    });
});
test("nepřečtený dokument není stránka bez značky", () => {
  for (const signals of [null, { error: "TypeError" }]) {
    const { metadata, robots } = withSignals(bare(), signals).sections;
    assert.deepEqual([metadata.canonical.state, metadata.viewport.state, robots.state, robots.signal.code, robots.signal.color], ["unavailable", "unavailable", "unavailable", "NOT_READ", "orange"]);
  }
});
