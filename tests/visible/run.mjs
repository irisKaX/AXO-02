// node tests/visible/run.mjs --set puvodni-15 --before git:c1fea316 --after . --out dir
// Exit: 0 everything measured and right, 1 wrong reading, verdict or regression,
// 3 a page or a state could not be measured (BLOCKED, never a pass or a finding).
// Both candidates read the same page in the same state, one after the other.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { VIEWPORTS, collect, isPublicUrl, launch, openPage, settle } from "../reference/lib/browser.mjs";
import { analyzeSnapshot, describe, loadAnalyzer, loadCollector } from "../reference/lib/candidate.mjs";
import { evaluate, exitCode, observed, regressions, totals } from "./evaluate.mjs";

const { values: args } = parseArgs({
  options: {
    set: { type: "string", default: "puvodni-15" },
    before: { type: "string", default: "git:c1fea316" },
    after: { type: "string", default: "." },
    pages: { type: "string" },
    out: { type: "string" },
  },
});
const set = JSON.parse(readFileSync(new URL(`sets/${args.set}.json`, import.meta.url), "utf8"));
const only = args.pages?.split(",");
const pages = set.pages.filter((p) => !only || only.includes(p.page));
const candidates = [];
for (const [name, spec] of [["before", args.before], ["after", args.after]])
  candidates.push({ name, collector: await loadCollector(spec), analyzer: await loadAnalyzer(spec) });

async function faq(page, open) {
  await page.evaluate((want) => {
    for (const q of document.querySelectorAll(".d3-faq__question, details")) {
      if (q.localName === "details") {
        if (q.open !== want) q.querySelector("summary")?.click();
        continue;
      }
      const button = q.querySelector(".d3-faq__question__inner, button, [aria-expanded]");
      if (!button || button.closest("a[href]")) continue;
      button.click();
    }
  }, open);
  await page.waitForTimeout(700);
  // The state is measured, not assumed: how many answers really show text.
  return page.evaluate(() => {
    const all = [...document.querySelectorAll(".d3-faq__question, details")];
    const shown = all.filter((q) => {
      const answer = q.querySelector(".d3-faq__answer, [class*=answer], [role=region]") ?? q.lastElementChild;
      return answer && answer.getClientRects().length > 0 && answer.getBoundingClientRect().height > 4;
    });
    return { total: all.length, shown: shown.length };
  });
}

const runs = [];
async function visit(browser, reference, view) {
  const { page, context } = await openPage(browser, view);
  const found = [];
  try {
    if (!isPublicUrl(reference.url)) throw new Error("Adresa není veřejná stránka www.o2.cz");
    const response = await page.goto(reference.url, { waitUntil: "domcontentloaded", timeout: 45000 });
    if (!response?.ok()) throw new Error("HTTP " + response?.status());
    if (new URL(page.url()).pathname !== new URL(reference.url).pathname) throw new Error("Přesměrováno: " + page.url());
    await page.waitForTimeout(1500);
    // A page without styles is not what the user sees.
    const styled = await page.evaluate(() => ({ sheets: document.styleSheets.length, text: document.body.innerText.length, family: getComputedStyle(document.body).fontFamily }));
    if (!styled.sheets || styled.text < 500) throw new Error("Stránka se nevykreslila: " + JSON.stringify(styled));
    let answers = null;
    for (const state of ["initial", "settled", "cards-in-view", "faq-open", "faq-closed"]) {
      if (state === "settled") await settle(page);
      if (state === "cards-in-view") {
        const seen = await page.evaluate(() => {
          const card = document.querySelector(".d3-tariff, [class*=tariff], table, [class*=card]");
          card?.scrollIntoView({ behavior: "instant", block: "start" });
          return !!card;
        });
        if (!seen) await page.mouse.wheel(0, 900);
        await page.waitForTimeout(400);
      }
      if (state === "faq-open") {
        answers = await faq(page, true);
        if (!answers.total) {
          found.push({ page: reference.page, view, state, skipped: "Stránka nemá FAQ" });
          found.push({ page: reference.page, view, state: "faq-closed", skipped: "Stránka nemá FAQ" });
          break;
        }
      }
      if (state === "faq-closed") answers = await faq(page, false);
      const run = { page: reference.page, view, state, at: new Date().toISOString(), url: page.url(), status: response.status(), ...(answers ? { answers } : {}), results: {} };
      for (const { name, collector, analyzer } of candidates) {
        const snapshot = await collect(page, collector.script);
        const report = analyzeSnapshot(analyzer, snapshot);
        run.results[name] = { ...evaluate(reference, view, observed(snapshot, report), snapshot), analyzer: report.status, collectMs: snapshot.durationMs };
      }
      found.push(run);
    }
  } catch (error) {
    found.push({ blocked: true, page: reference.page, view, state: "load", error: String(error.message).split("\n")[0].slice(0, 200) });
  } finally {
    await context.close();
  }
  return found;
}

const browser = await launch();
const jobs = pages.flatMap((p) => Object.keys(VIEWPORTS).map((v) => [p, v]));
await Promise.all(
  Array.from({ length: 5 }, async () => {
    for (let job; (job = jobs.shift()); ) {
      let found = await visit(browser, ...job);
      if (found.some((r) => r.error)) found = await visit(browser, ...job);
      runs.push(...found);
    }
  }),
);
await browser.close();
runs.sort((a, b) => (a.page + a.view).localeCompare(b.page + b.view));

const STATES = ["initial", "settled", "cards-in-view", "faq-open", "faq-closed"];
const views = Object.keys(VIEWPORTS);
const line = (t) =>
  `vidět ${t.visible}, přečteno ${t.found}, správně přiřazeno ${t.assigned} (bez popisku ${t.omitted}), neznámo ${t.unknown}, chybně ${t.wrong}, ztraceno ${t.lost}; ` +
  `porovnatelných ${t.comparable} (u ${t.unstated} očekávání neuvádí), porovnáno ${t.compared}: shoda ${t.match}, rozdíl ${t.difference}; falešná shoda ${t.falseMatch}, falešný rozdíl ${t.falseDifference}`;
const pick = (name, f) => runs.filter((r) => r.results && f(r)).flatMap((r) => r.results[name].rows);
for (const { name, collector, analyzer } of candidates) {
  console.log(`\n${name}: Collector ${collector.version}, Analyzer ${analyzer.version}`);
  for (const view of views)
    for (const state of STATES)
      console.log(`  ${view} ${state}: ${line(totals(pick(name, (r) => r.view === view && r.state === state)))}`);
}
let errors = 0;
const say = (text) => (errors++, console.log("  CHYBA " + text));
for (const run of runs) {
  if (!run.results) continue;
  const { rows, extra, noted, missed } = run.results.after;
  const t = totals(rows);
  if (run.state === "settled") console.log(`\n${run.page} ${run.view}: ${line(t)}`);
  const where = `${run.page} ${run.view} ${run.state}`;
  for (const r of rows) {
    const text = `${r.id} ${r.product} ${r.variant ?? ""} ${r.role} ${r.amount}`;
    if (r.outcome === "wrong") say(`${where} ${text}: ${r.reason} ${JSON.stringify(r.read)}`);
    else if (r.outcome !== "read" && run.state === "settled") console.log(`  ${text}: ${r.outcome} ${r.reason} ${JSON.stringify(r.read ?? "")}`);
    if (r.omitted && r.assigned && run.state === "settled") console.log(`  ${text}: bez popisku „${r.omitted}“`);
    for (const [source, c] of Object.entries(r.compared ?? {}))
      if (c.error) say(`${where} ${text}: ${c.error} ${source}`);
  }
  for (const e of extra) say(`${where} navíc ${JSON.stringify(e)}`);
  for (const m of missed) say(`${where} nenalezený známý rozdíl ${JSON.stringify(m)}`);
  if (run.state === "settled") for (const e of noted) console.log(`  mimo očekávání, neplatí jako aktuální cena nebo opakuje: ${JSON.stringify(e)}`);
  const page = pages.find((p) => p.page === run.page);
  for (const r of regressions(run.results.before.rows, rows)) {
    // An old verdict that was wrong is no loss. It needs a reason in the set.
    const known = page.changed?.find((c) => c.id === r.id && (!r.what.includes(":") || r.what.startsWith(c.source)));
    if (!known) say(`${where} zhoršení ${r.id}: ${r.what}`);
    else if (run.state === "settled") console.log(`  doložená změna ${r.id}: ${r.what}. ${known.reason}`);
  }
}
// A state must not change what a card says.
for (const { name } of candidates) {
  const outcomes = new Map();
  for (const run of runs)
    for (const r of run.results?.[name].rows ?? []) {
      const key = `${r.id} ${run.view}`;
      outcomes.set(key, (outcomes.get(key) ?? new Set()).add(r.outcome));
    }
  const unstable = [...outcomes].filter(([, s]) => s.size > 1);
  console.log(`${name}: závisí na stavu stránky ${unstable.length} z ${outcomes.size}`, unstable.slice(0, 10).map(([k, s]) => k + "=" + [...s]).join("; "));
}
const blocked = [];
for (const p of pages)
  for (const view of views)
    for (const state of STATES)
      if (!runs.some((r) => r.page === p.page && r.view === view && r.state === state && (r.results || r.skipped)))
        blocked.push({ page: p.page, view, state, error: runs.find((r) => r.page === p.page && r.view === view && r.error)?.error ?? "nezměřeno" });
for (const b of blocked) console.log(`BLOCKED ${b.page} ${b.view} ${b.state}: ${b.error}`);
const code = exitCode({ blocked: blocked.length, errors });
console.log(`\nZměřeno ${pages.length * views.length * STATES.length - blocked.length} z ${pages.length * views.length * STATES.length} stavů; chyb ${errors}; kód ${code}`);
if (args.out) {
  mkdirSync(args.out, { recursive: true });
  const meta = candidates.map(({ name, collector, analyzer }) => ({ name, collector: describe(collector), analyzer: describe(analyzer) }));
  writeFileSync(`${args.out}/${args.set}.json`, JSON.stringify({ set: args.set, candidates: meta, blocked, errors, code, runs }, null, 1));
}
process.exitCode = code;
