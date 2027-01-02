// The 24 known addresses of the review, both Analyzers over the same snapshots.
//   node tests/issue14/live.mjs --snapshots dir [--capture] [--before git:3fed047] [--after .] [--out file.json]
// --capture reads the public pages with the Collector of the repository first.
// Exit: 0 right, 1 wrong verdict or a lost one, 3 a page could not be read (BLOCKED).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { parseArgs } from "node:util";
import { VIEWPORTS, collect, isPublicUrl, launch, openPage, settle } from "../reference/lib/browser.mjs";
import { analyzeSnapshot, describe, loadAnalyzer, loadCollector } from "../reference/lib/candidate.mjs";
import { evaluate, observed, regressions, totals } from "../visible/evaluate.mjs";

const { values: args } = parseArgs({
  options: {
    snapshots: { type: "string" },
    capture: { type: "boolean", default: false },
    before: { type: "string", default: "git:3fed0475039405519f9ffabd759574a4897ff936" },
    after: { type: "string", default: "." },
    out: { type: "string" },
  },
});
const here = (name) => new URL(name, import.meta.url);
const wanted = JSON.parse(readFileSync(here("pages.json"), "utf8")).pages;
const known = new Map();
for (const set of ["puvodni-15", "kontrolni-1", "kontrolni-2", "kontrolni-3", "kontrolni-4", "kontrolni-5", "kontrolni-6"])
  for (const page of JSON.parse(readFileSync(here(`../visible/sets/${set}.json`), "utf8")).pages) known.set(page.page, page);
const pages = wanted.map((name) => known.get(name));
if (pages.length !== 24 || pages.some((p) => !p)) throw new Error("Neúplný seznam stránek");
const STATES = ["initial", "settled", "scroll"];
const file = (page, view, state) => `${args.snapshots}/${page}.${view}.${state}.json.gz`;
const blocked = [];

if (args.capture) {
  mkdirSync(args.snapshots, { recursive: true });
  const { script } = await loadCollector(".");
  const browser = await launch();
  const jobs = pages.flatMap((p) => Object.keys(VIEWPORTS).map((v) => [p, v]));
  const visit = async (reference, view) => {
    const { page, context } = await openPage(browser, view);
    try {
      if (!isPublicUrl(reference.url)) throw new Error("Adresa není veřejná stránka www.o2.cz");
      const response = await page.goto(reference.url, { waitUntil: "domcontentloaded", timeout: 45000 });
      if (!response?.ok()) throw new Error("HTTP " + response?.status());
      if (new URL(page.url()).pathname !== new URL(reference.url).pathname) throw new Error("Přesměrováno: " + page.url());
      await page.waitForTimeout(1500);
      const styled = await page.evaluate(() => [document.styleSheets.length, document.body.innerText.length]);
      if (!styled[0] || styled[1] < 500) throw new Error("Stránka se nevykreslila");
      for (const state of STATES) {
        if (state === "settled") await settle(page);
        if (state === "scroll") {
          await page.evaluate(() => document.querySelector(".d3-tariff, [class*=tariff], table, [class*=card]")?.scrollIntoView({ behavior: "instant", block: "start" }));
          await page.waitForTimeout(400);
        }
        writeFileSync(file(reference.page, view, state), gzipSync(JSON.stringify(await collect(page, script))));
      }
      return null;
    } catch (error) {
      return String(error.message).split("\n")[0].slice(0, 200);
    } finally {
      await context.close();
    }
  };
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      for (let job; (job = jobs.shift()); ) {
        const error = (await visit(...job)) && (await visit(...job));
        if (error) blocked.push({ page: job[0].page, view: job[1], error });
      }
    }),
  );
  await browser.close();
}

const candidates = { before: await loadAnalyzer(args.before), after: await loadAnalyzer(args.after) };
const runs = [];
for (const reference of pages)
  for (const view of Object.keys(VIEWPORTS))
    for (const state of STATES) {
      const path = file(reference.page, view, state);
      if (!existsSync(path)) {
        if (!blocked.some((b) => b.page === reference.page && b.view === view)) blocked.push({ page: reference.page, view, state, error: "chybí snímek" });
        continue;
      }
      const snapshot = JSON.parse(gunzipSync(readFileSync(path)));
      const run = { page: reference.page, url: reference.url, view, state, time: snapshot.time, results: {} };
      for (const [name, analyzer] of Object.entries(candidates)) {
        const report = analyzeSnapshot(analyzer, snapshot);
        run.results[name] = { ...evaluate(reference, view, observed(snapshot, report), snapshot), summary: report.priceSummary, totals: report.totals };
      }
      runs.push(run);
    }

let errors = 0;
const say = (text) => (errors++, console.log("CHYBA " + text));
const verdictOf = (row, source) => row?.compared?.[source]?.seen ?? "none";
const changes = [];
for (const run of runs) {
  const where = `${run.page} ${run.view} ${run.state}`;
  const old = new Map(run.results.before.rows.map((r) => [r.id, r]));
  for (const row of run.results.after.rows) {
    for (const source of ["structured", "faq"]) {
      const [a, b] = [verdictOf(old.get(row.id), source), verdictOf(row, source)];
      if (a !== b) changes.push({ where, id: row.id, amount: row.amount, source, before: a, after: b, reason: row.compared?.[source]?.reason });
      if (row.compared?.[source]?.error) say(`${where} ${row.id}: ${row.compared[source].error} ${source}`);
    }
    if (row.outcome === "wrong") say(`${where} ${row.id}: ${row.reason}`);
  }
  for (const lost of regressions(run.results.before.rows, run.results.after.rows)) say(`${where} ztráta ${lost.id}: ${lost.what}`);
}
const line = (t) => `vidět ${t.visible}, přiřazeno ${t.assigned}, porovnatelných ${t.comparable}, porovnáno ${t.compared} (shoda ${t.match}, rozdíl ${t.difference}), falešná shoda ${t.falseMatch}, falešný rozdíl ${t.falseDifference}`;
for (const state of STATES)
  for (const view of Object.keys(VIEWPORTS))
    for (const name of ["before", "after"])
      console.log(`${state} ${view} ${name}: ${line(totals(runs.filter((r) => r.view === view && r.state === state).flatMap((r) => r.results[name].rows)))}`);
console.log("\nZměněné verdikty:");
for (const c of changes) console.log(`  ${c.where} ${c.id} ${c.amount} Kč ${c.source}: ${c.before} → ${c.after} ${c.reason ?? ""}`);
if (!changes.length) console.log("  žádné");
console.log("\nPorovnatelné bez verdiktu (ustálený stav, po opravě):");
for (const run of runs)
  if (run.state === "settled")
    for (const row of run.results.after.rows)
      if (["match", "difference"].includes(row.compared?.structured.truth) && verdictOf(row, "structured") === "none")
        console.log(`  ${row.id} ${run.view} ${row.amount} Kč ${row.compared.structured.reason}, podle reference ${row.compared.structured.truth}`);
for (const b of blocked) console.log(`BLOCKED ${b.page} ${b.view}: ${b.error}`);
const code = errors ? 1 : blocked.length ? 3 : 0;
console.log(`\nChyb ${errors}, nezměřeno ${blocked.length}, kód ${code}`);
if (args.out) writeFileSync(args.out, JSON.stringify({ before: describe(candidates.before), after: describe(candidates.after), code, errors, blocked, changes, runs }));
process.exitCode = code;
