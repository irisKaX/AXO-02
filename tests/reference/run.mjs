// AXO reference suite. See README.md. Nothing outside --out is written.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { STEPS } from "./lib/ablation.mjs";
import { launch } from "./lib/browser.mjs";
import { ROOT, analyzeSnapshot, describe, loadAnalyzer, loadCollector } from "./lib/candidate.mjs";
import { evaluate, summarize, isDecidable } from "./lib/evaluate.mjs";
import { runLive } from "./lib/live.mjs";
import { runOffline } from "./lib/offline.mjs";
import { loadPages } from "./lib/reference.mjs";
import { compareRuns, renderMarkdown } from "./lib/render.mjs";

const HELP = `node tests/reference/run.mjs <offline|live> [volby]

  --base <zdroj>        výchozí verze. Adresář nebo git:<ref>. Výchozí je pracovní strom.
  --candidate <zdroj>   druhá verze k porovnání po ID
  --vary <co>           analyzer (stejný snímek), collector (stejné HTML a Analyzer) nebo both
  --accept-as <verze>   vydávat novější Collector za tuto verzi, pokud ho Analyzer odmítá
  --pages a,b           jen vybrané stránky nebo případy
  --out <adresář>       uložit report.md a report.json
  --ablation            u živého běhu změřit, co chybí k potvrzení cen

Návratový kód: 0 bez nálezu, 2 selhání nástroje. Kód 1 znamená bez --candidate
falešné rozhodnutí, s --candidate novou chybu nebo ztracený správný výsledek.`;

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    base: { type: "string", default: ROOT }, candidate: { type: "string" }, vary: { type: "string", default: "both" },
    "accept-as": { type: "string" }, pages: { type: "string" }, out: { type: "string" }, ablation: { type: "boolean" }, help: { type: "boolean" },
  },
});
const [mode] = positionals;
if (options.help || !["offline", "live"].includes(mode) || !["analyzer", "collector", "both"].includes(options.vary)) {
  console.log(HELP);
  process.exit(options.help ? 0 : 2);
}

function ablation(kept, analyzer, alias) {
  const names = ["výchozí", ...Object.keys(STEPS).map((name) => "+ " + name)];
  const totals = names.map(() => [0, 0]);
  const rows = [...kept.values()].sort((a, b) => a.reference.page.localeCompare(b.reference.page)).map(({ reference, snapshot }) => {
    let current = snapshot;
    // Interventions rename declared products, so count confirmed amounts per offer.
    const expected = reference.claims.filter((c) => c.kind === "amount" && isDecidable(c.expected));
    return [reference.page, ...names.map((_, index) => {
      if (index) current = Object.values(STEPS)[index - 1](current, reference);
      const report = analyzeSnapshot(analyzer, current, alias);
      const passed = report.results.filter((r) => r.ruleId === "OFFER.AMOUNT" && r.status === "PASS").length;
      const wrong = report.results.filter((r) => r.ruleId === "OFFER.AMOUNT" && r.status === "FAIL").length;
      totals[index][0] += passed;
      totals[index][1] += expected.length;
      return `${passed}/${expected.length}${wrong ? `, ${wrong} FAIL` : ""}`;
    })];
  });
  return { steps: names, rows: [...rows, ["Celkem", ...totals.map(([a, b]) => `${a}/${b}`)]] };
}

let browser;
try {
  const base = { name: "výchozí", collector: await loadCollector(options.base), analyzer: await loadAnalyzer(options.base) };
  const candidates = [base];
  if (options.candidate)
    candidates.push({
      name: "kandidát",
      collector: options.vary === "analyzer" ? base.collector : await loadCollector(options.candidate),
      analyzer: options.vary === "collector" ? base.analyzer : await loadAnalyzer(options.candidate),
    });
  const only = options.pages?.split(",").filter(Boolean);
  const alias = options["accept-as"];
  const startedAt = new Date().toISOString();
  browser = await launch();
  const kept = new Map();
  let runs;
  if (mode === "live") {
    const pages = await loadPages(new URL("./pages/", import.meta.url), only);
    for (const page of pages)
      if (page.reviewAfter && startedAt.slice(0, 10) > page.reviewAfter) console.error(`Reference ${page.page} platila do ${page.reviewAfter}. Obnovte ji ručně.`);
    runs = await runLive(browser, pages, candidates, {
      alias, log: (line) => console.error(line),
      keep: options.ablation ? (reference, viewport, snapshot) => viewport === "desktop" && reference.products.size && kept.set(reference.page, { reference, snapshot }) : undefined,
    });
  } else {
    // The large case table is loaded only when it is needed.
    const { CASES } = await import("./cases.mjs");
    const selected = CASES.filter((item) => !only || only.some((name) => item.page.startsWith(name)));
    if (!selected.length) throw new Error("Žádný případ neodpovídá volbě --pages");
    runs = await runOffline(browser, selected, candidates, { alias });
  }
  let commit = null;
  try {
    commit = execFileSync("git", ["-C", ROOT, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  } catch {}
  const output = {
    format: 1, mode, startedAt, tool: { commit, browser: browser.version(), node: process.version }, ...(alias ? { alias } : {}),
    candidates: candidates.map((c) => ({ name: c.name, collector: describe(c.collector), analyzer: describe(c.analyzer) })),
    ...(kept.size ? { ablation: ablation(kept, base.analyzer, alias) } : {}),
    runs,
  };
  const markdown = renderMarkdown(output);
  if (options.out) {
    const directory = resolve(options.out);
    mkdirSync(directory, { recursive: true });
    writeFileSync(join(directory, "report.md"), markdown);
    writeFileSync(join(directory, "report.json"), JSON.stringify(output) + "\n");
    console.log(`Uloženo do ${directory}`);
  } else console.log(markdown);

  const broken = runs.filter((run) => run.toolError).length;
  const last = candidates.at(-1).name;
  const totals = summarize(runs.flatMap((run) => run.results?.[last].rows ?? []));
  const change = candidates.length === 2 ? compareRuns(runs, base.name, last) : null;
  console.error(`Běhy: ${runs.length}, selhání nástroje: ${broken}, falešné shody: ${totals.falseMatch}, falešné chyby: ${totals.falseError}` + (change ? `, nové chyby: ${change.newErrors}, ztracené: ${change.lost}, doložené změny: ${change.documented}, opravené: ${change.fixed}` : ""));
  process.exitCode = broken ? 2 : (change ? change.newErrors + change.lost : totals.falseMatch + totals.falseError) ? 1 : 0;
} catch (error) {
  console.error("Selhání nástroje: " + error.message);
  process.exitCode = 2;
} finally {
  await browser?.close();
}
