// Shared by the regressions of issue 14. The Collector is the one of the
// repository, the Analyzer may be another version:
//   AXO_ANALYZER=git:3fed047 node --test tests/issue14/validity.mjs
import { analyzeSnapshot, loadAnalyzer } from "../reference/lib/candidate.mjs";
import { box, card, page, read } from "../issue13/lib.mjs";

export { box, card, faq, page, VIEWS } from "../issue13/lib.mjs";
export const analyzer = await loadAnalyzer(process.env.AXO_ANALYZER ?? ".");
export const analyze = (snapshot, time) => analyzeSnapshot(analyzer, { ...snapshot, time });

export const offer = (name, price, more = {}) => ({ "@type": "Offer", name, price: String(price), priceCurrency: "CZK", ...more });
export const spec = (price, more = {}) => ({ "@type": "UnitPriceSpecification", ...(price === null ? {} : { price: String(price), priceCurrency: "CZK" }), ...more });
export const ld = (name, ...offers) =>
  '<script type="application/ld+json">' + JSON.stringify({ "@context": "https://schema.org", "@type": "Product", name, offers }) + "</script>";
export const monthly = (amount) => box(`${amount} Kč / měsíc`, "samostatně s DPH");
/** One snapshot of a page. It is analyzed at as many times as needed. */
export const snapshot = async (body, head = "", view = "desktop") => (await read(page(body, head), { view })).snapshot;
export const jantar = (amount, ...offers) => snapshot(card(monthly(amount), "Jantar"), ld("Jantar", ...offers));

const price = (list) => list.filter((c) => (c.field ?? "price") === "price");
/** What a report says about one visible amount, in every place that says it. */
export function said(report, amount, source = "structured") {
  const item = report.visiblePrices.find((v) => Number(v.amount) === amount && v.current);
  if (!item) return null;
  const list = price(item.comparisons).filter((c) => c.source === source);
  const decided = list.filter((c) => ["PASS", "FAIL"].includes(c.status));
  return {
    verdicts: decided.map((c) => [c.status, Number(c.declared), c.difference ?? 0]),
    reasons: list.filter((c) => !decided.includes(c)).map((c) => c.reasonCode),
    list,
  };
}
/** The same conclusion in the detail, the results and the summary. */
export function consistent(assert, report) {
  const rule = { structured: "OFFER.AMOUNT", faq: "PRICE.STATED" };
  const seen = new Set();
  for (const v of report.visiblePrices)
    for (const c of price(v.comparisons)) {
      if (!c.resultId) continue;
      const r = report.results.find((x) => x.id === c.resultId);
      assert.equal(r.ruleId, rule[c.source]);
      assert.equal(r.reasonCode, c.reasonCode);
      if (["PASS", "FAIL"].includes(c.status)) assert.equal(r.status, c.status);
      else assert.ok(!["PASS", "FAIL"].includes(r.status));
      seen.add(r.id);
    }
  const failed = report.results.filter((r) => Object.values(rule).includes(r.ruleId) && r.status === "FAIL").map((r) => r.id);
  const { contradictions, contradicted } = report.priceSummary;
  const counted = contradictions.flatMap((c) => c.resultIds);
  assert.deepEqual([...counted].sort(), failed.sort(), "každá neshoda je v souhrnu právě jednou");
  assert.equal(contradicted, contradictions.length);
  for (const id of failed) assert.ok(seen.has(id));
}
