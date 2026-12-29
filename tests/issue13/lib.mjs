// Shared by the regressions of issue 13. Local pages, invented names and amounts,
// a fixed time. Every test name starts with the ID of the finding it belongs to.
import { after } from "node:test";
import { collect, launch, openFixture } from "../reference/lib/browser.mjs";
import { analyzeSnapshot, loadAnalyzer, loadCollector } from "../reference/lib/candidate.mjs";

export const browser = await launch();
export const collector = await loadCollector(".");
export const analyzer = await loadAnalyzer(".");
after(() => browser.close());

export const VIEWS = ["desktop", "mobile"];
export const NOW = "2026-12-29T11:00:00Z";
export const box = (value, label = "samostatně") =>
  `<div class="d3-tariff__price-comparison__box"><strong>${value}</strong><div class="d3-text"><p>${label}</p></div></div>`;
export const card = (boxes, name = "Jantar", attrs = "") =>
  `<div class="d3-tariff" ${attrs}><h3>${name}</h3><div class="d3-tariff__price-container"><div class="d3-tariff__price-comparison">${boxes}</div></div></div>`;
export const faq = (body) =>
  `<div class="d3-faq"><div class="d3-faq__question"><button aria-controls="a" aria-expanded="false">Kolik stojí tarify?</button><div id="a" hidden>${body}</div></div></div>`;
/** [variant, price, settings, name of the offer] */
export const data = (...offers) =>
  '<script type="application/ld+json">' +
  JSON.stringify({
    "@context": "https://schema.org",
    "@type": "ProductGroup",
    name: "Video",
    hasVariant: offers.map(([name, price, settings = {}, label = "běžná cena na měsíc"]) => ({
      "@type": "Product",
      name: "Video " + name,
      offers: [{ "@type": "Offer", name: `Video ${name} – ${label}`, price: String(price), priceCurrency: "CZK", ...settings }],
    })),
  }) +
  "</script>";
export const page = (body, head = "") =>
  `<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>Video</title>${head}</head><body><main><h1>Video</h1>${body}</main></body></html>`;

export async function open(html, use, view = "desktop") {
  const opened = await openFixture(browser, view, html, "/osobni/overeni");
  try {
    return await use(opened.page);
  } finally {
    await opened.context.close();
  }
}
export const analyze = (snapshot, time = NOW) => analyzeSnapshot(analyzer, { ...snapshot, ...(time ? { time } : {}) });
/** Snapshot and report of one page. */
export const read = (html, { view = "desktop", time = NOW, act } = {}) =>
  open(
    html,
    async (tab) => {
      await act?.(tab);
      const snapshot = await collect(tab, collector.script);
      return { snapshot, report: analyze(snapshot, time) };
    },
    view,
  );
export const current = (report) => report.visiblePrices.filter((v) => v.current && v.status === "READ").map((v) => Number(v.amount));
export const priced = (report) => report.visiblePrices.map((v) => [Number(v.amount), v.role, v.current]);
export const verdicts = (report, source) =>
  report.visiblePrices.flatMap((v) =>
    v.comparisons
      .filter((c) => (c.field ?? "price") === "price" && (!source || c.source === source) && ["PASS", "FAIL"].includes(c.status))
      .map((c) => [Number(v.amount), c.source, c.status, Number(c.declared)]),
  );
/** OFFER.AMOUNT results that decide something. */
export const decided = (report) => report.results.filter((r) => /^OFFER\.AMOUNT/.test(r.ruleId ?? r.rule ?? r.id) && ["PASS", "FAIL"].includes(r.status));
