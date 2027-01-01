// Isolated +1 Kč on the live web, both sides, plus the HBO Max spacing check.
//   node tests/reference/isolated.mjs [page,page] [--all]
// Without --all the three original control pages are left out. Since #11 they are
// ordinary regression pages.
// For every confirmed pair: raising only the declared amount, or only the visible one,
// must turn exactly that pair into a mismatch and leave every other verdict alone.
import { collect, launch, openPage, settle } from "./lib/browser.mjs";
import { analyzeSnapshot, loadAnalyzer, loadCollector } from "./lib/candidate.mjs";
import { loadPages } from "./lib/reference.mjs";

const all = process.argv.includes("--all");
const only = process.argv.slice(2).find((a) => a !== "--all")?.split(",");
const pages = (await loadPages(new URL("./pages/", import.meta.url), only)).filter(
  (page) => all || !page.holdout,
);
const [collector, analyzer] = [await loadCollector("."), await loadAnalyzer(".")];
const raise = (value) => (typeof value === "number" ? value + 1 : String(Number(value) + 1));

const verdicts = (snapshot) =>
  analyzeSnapshot(analyzer, snapshot).results.filter(
    (row) => row.ruleId === "OFFER.AMOUNT" && row.offerId,
  );

function* offers(value) {
  if (!value || typeof value !== "object") return;
  if (!Array.isArray(value) && value["@type"] === "Offer") yield value;
  for (const child of Object.values(value)) yield* offers(child);
}

const same = (after, before, changed) =>
  after.length === before.length &&
  after.every(
    (row, i) =>
      row.offerId === before[i].offerId &&
      row.status === (changed.has(row.offerId) ? "FAIL" : before[i].status),
  );

function check(snapshot) {
  const before = verdicts(snapshot);
  const confirmed = before.filter((row) => row.status === "PASS");
  const wrong = [];
  // The nth Offer in the declarations is the nth one the Analyzer reports on.
  const declared = snapshot.blocks.flatMap((block, at) => {
    if (block.kind !== "JSON-LD") return [];
    try {
      return [...offers(JSON.parse(block.raw))].map((_, nth) => ({ at, nth }));
    } catch {
      return [];
    }
  });
  const order = [...new Set(before.map((row) => row.offerId))];
  let declaredSide = 0;
  if (declared.length !== order.length)
    wrong.push(`${declared.length} declared offers, ${order.length} judged`);
  else
    for (const row of confirmed) {
      const { at, nth } = declared[order.indexOf(row.offerId)];
      const copy = structuredClone(snapshot);
      const data = JSON.parse(copy.blocks[at].raw);
      const offer = [...offers(data)][nth];
      offer.price = raise(offer.price);
      copy.blocks[at].raw = JSON.stringify(data);
      if (!same(verdicts(copy), before, new Set([row.offerId])))
        wrong.push(`declared ${row.offerId}`);
      declaredSide++;
    }
  for (const row of confirmed) {
    const copy = structuredClone(snapshot);
    const source = copy.priceSources.find((item) => item.occurrenceId === row.context.sourceId);
    source.amount = raise(source.amount);
    const shared = confirmed.filter((x) => x.context.sourceId === row.context.sourceId);
    if (!same(verdicts(copy), before, new Set(shared.map((x) => x.offerId))))
      wrong.push(`visible ${row.offerId}`);
  }
  return { offers: order.length, confirmed: confirmed.length, declaredSide, wrong };
}

const jobs = pages.flatMap((page) =>
  ["desktop", "mobile"].flatMap((viewport) =>
    (page.page === "hbo-max" ? [null, " ", ""] : [null]).map((gap) => ({ page, viewport, gap })),
  ),
);
const browser = await launch();
const lines = [];
let failed = 0;
try {
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let job; (job = jobs.shift());) {
        const { page, context } = await openPage(browser, job.viewport);
        await page.goto(job.page.url, { waitUntil: "domcontentloaded", timeout: 45000 });
        await page.waitForTimeout(1500);
        await collect(page, collector.script);
        await settle(page);
        // Same page, only the space before the currency in the cards changes.
        const edited = await page.evaluate((gap) => {
          if (gap === null) return 0;
          let count = 0;
          for (const card of document.querySelectorAll(".d3-tariff")) {
            const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
            for (let node; (node = walker.nextNode());) {
              const text = node.data.replace(/(\d)\s*Kč/g, `$1${gap}Kč`);
              if (/\d\s*Kč/.test(node.data)) count++;
              if (text !== node.data) node.data = text;
            }
          }
          return count;
        }, job.gap);
        const result = check(await collect(page, collector.script));
        await context.close();
        failed += result.wrong.length;
        const gap = job.gap === null ? "" : job.gap ? " · 199 Kč" : " · 199Kč";
        lines.push(
          `${job.page.page} · ${job.viewport}${gap}: ${result.confirmed}/${result.offers} potvrzeno, ` +
            `+1 Kč ${result.declaredSide} v datech, ${result.confirmed} v HTML, špatně ${result.wrong.length}` +
            (edited ? `, upraveno textů ${edited}` : "") +
            (result.wrong.length ? ` ${result.wrong.join("; ")}` : ""),
        );
      }
    }),
  );
} finally {
  await browser.close();
}
console.log(lines.sort().join("\n"));
console.log(failed ? `FAIL ${failed}` : "PASS");
process.exitCode = failed ? 1 : 0;
