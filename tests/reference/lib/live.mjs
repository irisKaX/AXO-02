// Live run: independent probe first, then one snapshot per candidate.
import { VIEWPORTS, collect, openPage, isPublicUrl, settle } from "./browser.mjs";
import { analyzeSnapshot } from "./candidate.mjs";
import { evaluate } from "./evaluate.mjs";
import { probe } from "./probe.mjs";
import { inState } from "./reference.mjs";

export const STATES = ["initial", "settled", "cards-in-view", "faq-open"];

async function openFaq(page) {
  // The buttons are used the way a visitor does. Links are never followed.
  const opened = await page.evaluate(() => {
    let count = 0;
    for (const question of document.querySelectorAll(".d3-faq__question")) {
      const button = question.querySelector('.d3-faq__question__inner, button, [aria-expanded="false"]');
      if (!button || button.closest("a[href]")) continue;
      button.click();
      count++;
    }
    return count;
  });
  await page.waitForTimeout(700);
  return opened;
}

async function visit(browser, reference, viewport, candidates, alias, keep) {
  const { page, context, blocked } = await openPage(browser, viewport);
  const runs = [];
  try {
    if (!isPublicUrl(reference.url)) throw new Error("Adresa není veřejná stránka www.o2.cz");
    const response = await page.goto(reference.url, { waitUntil: "domcontentloaded", timeout: 45000 });
    if (!response?.ok()) throw new Error("HTTP " + response?.status());
    if (new URL(page.url()).pathname !== new URL(reference.url).pathname) throw new Error("Přesměrováno na jinou stránku");
    await page.waitForTimeout(1500);
    for (const state of STATES) {
      let opened;
      if (state === "settled") await settle(page);
      if (state === "cards-in-view") {
        // The same content at another scroll position must not change a verdict.
        const found = await page.evaluate(() => {
          const card = document.querySelector(".d3-tariff");
          card?.scrollIntoView({ behavior: "instant", block: "start" });
          return !!card;
        });
        if (!found) continue;
        await page.waitForTimeout(400);
      }
      if (state === "faq-open") {
        opened = await openFaq(page);
        if (!opened) continue;
      }
      const at = new Date().toISOString();
      const probes = await probe(page, reference, reference.claims.map((claim) => inState(claim, state)));
      const snapshots = new Map();
      const results = {};
      for (const { name, collector, analyzer } of candidates) {
        if (!snapshots.has(collector)) snapshots.set(collector, await collect(page, collector.script));
        const report = analyzeSnapshot(analyzer, snapshots.get(collector), alias);
        results[name] = evaluate(reference, state, snapshots.get(collector), report, probes);
      }
      if (state === "settled") keep?.(reference, viewport, snapshots.get(candidates[0].collector), probes);
      runs.push({ page: reference.page, holdout: !!reference.holdout, viewport, state, at, ...(reference.changed ? { changed: reference.changed } : {}), ...(opened ? { faqOpened: opened } : {}), blockedHosts: [...blocked.keys()].sort(), results });
    }
  } catch (error) {
    runs.push({ page: reference.page, holdout: !!reference.holdout, viewport, state: "load", toolError: String(error.message).split("\n")[0].slice(0, 200) });
  } finally {
    await context.close();
  }
  return runs;
}

/** Bounded concurrency keeps the run short without loading the site heavily. */
export async function runLive(browser, references, candidates, { alias, parallel = 5, log = () => {}, keep } = {}) {
  const jobs = references.flatMap((reference) => Object.keys(VIEWPORTS).map((viewport) => [reference, viewport]));
  const output = [];
  async function worker() {
    for (let job; (job = jobs.shift()); ) {
      let runs = await visit(browser, ...job, candidates, alias, keep);
      if (runs.some((run) => run.toolError)) runs = await visit(browser, ...job, candidates, alias, keep);
      output.push(...runs);
      log(`${job[0].page} ${job[1]}: ${runs.map((r) => r.toolError ?? r.state).join(", ")}`);
    }
  }
  await Promise.all(Array.from({ length: parallel }, worker));
  const order = (run) => [run.page, run.viewport, STATES.indexOf(run.state)].join("/");
  return output.sort((a, b) => order(a).localeCompare(order(b)));
}
