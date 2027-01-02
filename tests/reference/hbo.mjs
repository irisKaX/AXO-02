// Own reconstruction of the April HBO Max campaign from the public matrix in
// tests/analyzer_snapshot.py. The live page still declares the ended campaign, so there
// only the seven regular prices can be confirmed. The original private inputs are not used.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { collect, launch, openFixture } from "./lib/browser.mjs";
import { analyzeSnapshot, loadAnalyzer, loadCollector } from "./lib/candidate.mjs";

const CAMPAIGN = [
  ["Komfort", [399, 199], null],
  ["Extra Zábava", [599, 399], [549, 349]],
  ["Extra Sport", [799, 599], [699, 499]],
  ["Maximum", [999, 799], [899, 699]],
];
const browser = await launch();
const [collector, analyzer] = [await loadCollector("."), await loadAnalyzer(".")];
after(() => browser.close());

const page = (gap) => {
  const box = (label, pair) =>
    `<div class="d3-tariff__price-comparison__box"><s class="d3-tariff__price-comparison__box__old-price">${pair ? pair[0] + gap + "Kč" : ""}</s><strong>${pair ? pair[1] + gap + "Kč" : "Výhodněji"}</strong><div class="d3-text"><p>${label}</p></div></div>`;
  const cards = CAMPAIGN.map(
    ([name, alone, bundle]) =>
      `<div class="d3-tariff"><h3 class="d3-tariff__title">${name} + HBO Max</h3><div class="d3-tariff__price-container"><div>${box("samostatně", alone)}${box("v O₂ Spolu", bundle)}</div><div class="d3-tariff__price-comparison__legal">na první měsíc</div></div></div>`,
  ).join("");
  const offer = (name, price, more) => ({
    "@type": "Offer",
    name,
    price: String(price),
    priceCurrency: "CZK",
    ...more,
  });
  const mode = ([regular, promo], title, words) => [
    offer(title, regular),
    offer(
      `akční cena HBO Max za 0 Kč na první měsíc (sleva z běžné ceny ${words}${regular} Kč)`,
      promo,
      { validThrough: "2026-04-30" },
    ),
  ];
  const hasVariant = CAMPAIGN.map(([name, alone, bundle]) => {
    const offers = [
      ...mode(alone, "běžná cena", ""),
      ...(bundle ? mode(bundle, "cena v rámci balíčku O2 Spolu", "O2 Spolu ") : []),
    ];
    for (const o of offers) o.name = `Oneplay ${name} s HBO Max – ${o.name}`;
    return { "@type": "Product", name: `Oneplay tarif ${name} s HBO Max`, offers };
  });
  const data = {
    "@context": "https://schema.org",
    "@type": "ProductGroup",
    name: "Oneplay s HBO Max",
    hasVariant,
  };
  return `<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>Oneplay a HBO Max</title><script type="application/ld+json">${JSON.stringify(data)}</script></head><body><main><h1>Oneplay s HBO Max</h1>${cards}</main></body></html>`;
};

const judge = (snapshot) =>
  analyzeSnapshot(analyzer, snapshot).results.filter(
    (row) => row.ruleId === "OFFER.AMOUNT" && row.offerId,
  );
const edit = (snapshot, change) => {
  const copy = structuredClone(snapshot);
  const block = copy.blocks.find((item) => item.kind === "JSON-LD");
  const data = JSON.parse(block.raw);
  change(data.hasVariant.flatMap((variant) => variant.offers));
  block.raw = JSON.stringify(data);
  return copy;
};

for (const viewport of ["desktop", "mobile"])
  for (const gap of [" ", ""])
    test(`HBO Max 14/14, ${viewport}, "199${gap}Kč", and 14 isolated changes`, async () => {
      const opened = await openFixture(browser, viewport, page(gap), "/osobni/test");
      const snapshot = await collect(opened.page, collector.script);
      await opened.context.close();
      snapshot.time = "2026-04-15T10:00:00Z";
      const before = judge(snapshot);
      assert.deepEqual(
        before.map((row) => row.status),
        Array(14).fill("PASS"),
        before.map((row) => row.reasonCode).join(),
      );
      for (let i = 0; i < 14; i++) {
        const after = judge(
          edit(snapshot, (offers) => (offers[i].price = String(Number(offers[i].price) + 1))),
        );
        assert.deepEqual(
          after.map((row) => row.status),
          before.map((_, j) => (j === i ? "FAIL" : "PASS")),
        );
      }
      // A page that still shows the ended campaign keeps its amounts, but every
      // discounted offer is reported as expired. (The live page dropped the visible
      // discount: there the seven ended offers stay UNKNOWN, INACTIVE_OFFER.)
      snapshot.time = "2026-12-29T10:00:00Z";
      const expired = analyzeSnapshot(analyzer, snapshot).results.filter(
        (row) => row.reasonCode === "EXPIRED",
      );
      assert.equal(new Set(expired.map((row) => row.offerId)).size, 7);
    });
