// 02 · P1. A crossed out price and the price beside it are two prices, whatever
// markup or style crosses it out and whether or not they share one currency.
import assert from "node:assert/strict";
import { test } from "node:test";
import { box, card, current, page, priced, read, VIEWS } from "./lib.mjs";

const raw = (html) => card(`<div class="d3-tariff__price-comparison__box">${html}<div class="d3-text"><p>samostatně</p></div></div>`);
const old = 'style="text-decoration:line-through"';
/** id: [html, valid price, old price] */
const CASES = {
  "s, own strong": ["<s>530</s> <strong>317 Kč</strong>", 317, 530],
  "del, own strong": ["<del>530</del> <strong>317 Kč</strong>", 317, 530],
  "class without a style": ['<span class="old-price">530</span> <strong>317 Kč</strong>', 317, 530],
  "one strong": ["<strong><s>530</s> <span>317</span> Kč</strong>", 317, 530],
  "one strong, no space": ["<strong><s>530</s><span>317</span> Kč</strong>", 317, 530],
  "one strong, del": ["<strong><del>530</del> <span>317</span> Kč</strong>", 317, 530],
  "hard space": ["<s>530</s>&nbsp;<b>317 Kč</b>", 317, 530],
  "both have a currency": ["<s>530 Kč</s> <strong>317 Kč</strong>", 317, 530],
  "block around the old one": ["<div><s>530</s></div> <strong>317 Kč</strong>", 317, 530],
  "two digits": ["<s>499</s> <b>99 Kč</b>", 99, 499],
  "thousands": ["<s>1 499</s> <b>999 Kč</b>", 999, 1499],
  "thousands, one strong": ["<strong><s>1 499</s> <span>999</span> Kč</strong>", 999, 1499],
  "thousands both": ["<strong><s>2 499</s> <span>1 999</span> Kč</strong>", 1999, 2499],
  "style only, own currencies": [`<span ${old}>530 Kč</span> <span>317 Kč</span>`, 317, 530],
  "style only, one currency": [`<strong><span ${old}>530</span> <span>317</span> Kč</strong>`, 317, 530],
  "style on a parent": [`<span ${old}><b>530</b></span> <strong>317 Kč</strong>`, 317, 530],
  "style from a class": ['<style>.x1{text-decoration:line-through}</style><em class="x1">530</em> <strong>317 Kč</strong>', 317, 530],
  "new price first": ["<strong>317 Kč</strong> <s>530 Kč</s>", 317, 530],
  "old number split": ["<strong><s>1 <b>499</b></s> <span>999</span> Kč</strong>", 999, 1499],
  "really one number": ["<strong>530 317 Kč</strong>", 530317, null],
  "one number in two elements": ["<strong><span>530</span> <span>317</span> Kč</strong>", 530317, null],
  "digits in two elements": ["<strong><span>3</span><span>17</span> Kč</strong>", 317, null],
};
for (const view of VIEWS)
  for (const [id, [html, now, before]] of Object.entries(CASES))
    test(`02 ${id}, ${view}`, async () => {
      const { snapshot, report } = await read(page(raw(html)), { view });
      const amounts = snapshot.priceSources.map((s) => Number(s.amount)).sort((a, b) => a - b);
      assert.deepEqual(amounts, before ? [now, before] : [now], "sources");
      assert.deepEqual(current(report), [now]);
      assert.deepEqual(
        report.visiblePrices.filter((v) => !v.current).map((v) => [Number(v.amount), v.role]),
        before ? [[before, "previous"]] : [],
        JSON.stringify(priced(report)),
      );
    });
test("02 an old price keeps its evidence in every text that repeats it", async () => {
  const { snapshot } = await read(page(raw("<strong><s>530</s> <span>317</span> Kč</strong>")));
  const ids = new Set(snapshot.priceSources.map((s) => s.occurrenceId));
  const refs = snapshot.visible.flatMap((r) => r.priceRefs);
  assert.ok(refs.length >= 4);
  for (const ref of refs) assert.ok(ids.has(ref.sourceId), JSON.stringify(ref));
});
