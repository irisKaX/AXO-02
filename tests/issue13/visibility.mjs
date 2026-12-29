// 03 · P1. One picture, one answer. Only what the customer sees is a price or
// decides about a declaration.
import assert from "node:assert/strict";
import { test } from "node:test";
import { box, browser, current, data, decided, open, page, read, verdicts, VIEWS } from "./lib.mjs";

const tariff = (name, price, attrs = "", cls = "") =>
  `<div class="${cls} d3-tariff" ${attrs}><h3>${name}</h3><div class="d3-tariff__price-container"><div class="d3-tariff__price-comparison">${box(price + " Kč")}</div></div></div>`;
const css = `<style>.stack{position:relative;height:220px}.stack>*{position:absolute;inset:0;background:#fff;margin:0}</style>`;
const stack = (a, b) => `${css}<div class="stack">${a}${b}</div>`;
const J = "Jantar",
  O = "Onyx";
const both = (jantar = 317) => data([J, jantar], [O, 489]);
/** Only Onyx 489 can be seen on every one of these pages. */
const COVERED = {
  "z-index 1 and 2": stack(tariff(J, 317, 'style="z-index:1"', "slide"), tariff(O, 489, 'style="z-index:2"', "slide")),
  "another first class": stack(tariff(J, 317, 'style="z-index:1"', "slide"), tariff(O, 489, 'style="z-index:2"', "front slide")),
  "z-index auto": stack(tariff(J, 317, "", "slide"), tariff(O, 489, "", "slide")),
  "reversed in the DOM": stack(tariff(O, 489, 'style="z-index:2"'), tariff(J, 317, 'style="z-index:1"')),
  "no class in common": stack(tariff(J, 317, "", "a"), tariff(O, 489, "", "b")),
  "background on a child": stack(
    tariff(J, 317),
    `<div style="background:none"><div style="background:#fff;height:100%">${tariff(O, 489)}</div></div>`,
  ),
  "wrapped twice": stack(`<div><div>${tariff(J, 317)}</div></div>`, `<div><div>${tariff(O, 489)}</div></div>`),
  "one grid cell": `<div style="display:grid"><div style="grid-area:1/1;background:#fff;height:220px">${tariff(J, 317)}</div><div style="grid-area:1/1;background:#fff;height:220px">${tariff(O, 489)}</div></div>`,
  "pulled up by a margin": `<div style="height:220px">${tariff(J, 317)}</div><div style="margin-top:-220px;height:220px;background:#fff;position:relative">${tariff(O, 489)}</div>`,
  "pointer-events none": stack(tariff(J, 317), tariff(O, 489, 'style="pointer-events:none"')),
  "opacity zero": stack(tariff(J, 317, 'style="opacity:0;z-index:2"'), tariff(O, 489)),
  "almost transparent": stack(tariff(J, 317, 'style="opacity:.01;z-index:2"'), tariff(O, 489)),
  "transparent ink": `<div style="height:220px;-webkit-text-fill-color:transparent">${tariff(J, 317)}</div>${tariff(O, 489)}`,
  "transparent colour": `<div style="height:220px;color:rgba(0,0,0,0)">${tariff(J, 317)}</div>${tariff(O, 489)}`,
};
/** Both are seen. */
const SEEN = {
  "an empty transparent layer on top": `<div style="position:relative">${tariff(J, 317)}<div style="position:absolute;inset:0;z-index:5"></div></div>${tariff(O, 489)}`,
  "a transparent slide on top": `<div style="position:relative">${tariff(J, 317, 'style="z-index:1;position:relative"', "slide")}<div class="slide" style="position:absolute;inset:0;z-index:5;background:transparent"></div></div>${tariff(O, 489)}`,
  // The highlighted prices of O2: a transparent colour over a clipped gradient.
  "gradient ink": tariff(J, '<span style="background:linear-gradient(90deg,#faff40,#d7aa28);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent">317</span>') + tariff(O, 489),
  "gradient ink of the box": `<div style="background:linear-gradient(90deg,#faff40,#d7aa28);-webkit-background-clip:text;background-clip:text;color:transparent">${tariff(J, 317)}</div>${tariff(O, 489)}`,
  "outlined letters": tariff(J, '<span style="color:transparent;-webkit-text-stroke:1px #000">317</span>') + tariff(O, 489),
  "aria-hidden": tariff(J, "<span aria-hidden=true>317</span>") + tariff(O, 489),
  "aria-hidden card": tariff(J, 317, "aria-hidden=true") + tariff(O, 489),
  "a background below": `<div style="position:relative"><div style="position:absolute;inset:0;background:#eee"></div><div style="position:relative">${tariff(J, 317)}</div></div>${tariff(O, 489)}`,
  "a negative layer": `<div style="position:relative;z-index:0"><div style="position:absolute;inset:0;background:#eee;z-index:-1"></div>${tariff(J, 317)}</div>${tariff(O, 489)}`,
  "side by side": `<div style="position:relative;height:460px"><div style="position:absolute;top:0;background:#fff">${tariff(J, 317)}</div><div style="position:absolute;top:230px;background:#fff">${tariff(O, 489)}</div></div>`,
  "a badge over the corner": `<div style="position:relative">${tariff(J, 317)}<b style="position:absolute;top:0;right:0;background:red">Tip</b></div>${tariff(O, 489)}`,
  "a fixed bar": `<div style="position:fixed;top:0;left:0;right:0;height:220px;background:#fff">Lišta</div>${tariff(J, 317)}${tariff(O, 489)}<div style="height:3000px"></div>`,
};
const far = '<div style="height:2600px">Úvod</div>';
for (const view of VIEWS) {
  for (const [id, html] of Object.entries(COVERED))
    test(`03 covered: ${id}, ${view}`, async () => {
      for (const [where, before] of [["first screen", ""], ["below", far]])
        for (const jantar of [317, 327]) {
          const { report } = await read(page(before + html, both(jantar)), { view });
          assert.deepEqual(current(report), [489], where);
          assert.deepEqual(verdicts(report), [[489, "structured", "PASS", 489]], where);
          assert.deepEqual(decided(report).map((r) => [r.status, r.actual?.normalized]), [["PASS", "489"]], where);
        }
    });
  for (const [id, html] of Object.entries(SEEN))
    test(`03 seen: ${id}, ${view}`, async () => {
      for (const [where, before] of [["first screen", ""], ["below", far]]) {
        const { report } = await read(page(before + html, both(327)), { view });
        assert.deepEqual(current(report).sort((a, b) => a - b), [317, 489], where);
        assert.deepEqual(verdicts(report).map((v) => v[2]).sort(), ["FAIL", "PASS"], where);
        assert.deepEqual(decided(report).map((r) => r.status).sort(), ["FAIL", "PASS"], where);
      }
    });
  test(`03 scrolling changes nothing, ${view}`, async () => {
    const body = COVERED["z-index auto"] + '<div style="height:1500px"></div>' + tariff("Opál", 555) + '<div style="height:3000px"></div>';
    const seen = [];
    for (const y of [0, 700, 1600, 9999])
      seen.push(current((await read(page(body, both()), { view, act: (tab) => tab.evaluate((y) => scrollTo(0, y), y) })).report));
    assert.deepEqual(seen, Array(4).fill([489, 555]));
  });
  test(`03 the active variant decides, ${view}`, async () => {
    const tabs = `<div role="tablist"><button role="tab" id="t1" aria-controls="p1" aria-selected="true" onclick="show(1)">A</button><button role="tab" id="t2" aria-controls="p2" onclick="show(2)">B</button></div>
      <div role="tabpanel" id="p1">${tariff(J, 317)}</div><div role="tabpanel" id="p2" hidden>${tariff(O, 489)}</div><script>function show(n){p1.hidden=n!==1;p2.hidden=n!==2}</script>`;
    const first = (await read(page(tabs, both()), { view })).report;
    const second = (await read(page(tabs, both()), { view, act: (tab) => tab.click("#t2") })).report;
    assert.deepEqual([current(first), current(second)], [[317], [489]]);
    assert.deepEqual([decided(first).length, decided(second).length], [1, 1]);
  });
  test(`03 a sheet over the whole screen, ${view}`, async () => {
    const sheet = '<div style="position:fixed;inset:0;background:#fff;z-index:9">Načítáme</div>';
    assert.deepEqual(current((await read(page(tariff(J, 317) + sheet), { view })).report), []);
  });
}
test("03 pages that differ only in classes and z-index are one picture", async () => {
  const shots = [];
  for (const id of ["z-index 1 and 2", "another first class", "z-index auto"])
    shots.push(await open(page(COVERED[id]), async (tab) => (await tab.screenshot()).toString("base64")));
  assert.equal(new Set(shots).size, 1);
});
