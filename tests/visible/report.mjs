// Czech summary by page and ID from tests/visible/results. Usage: node tests/visible/report.mjs > RESULTS.md
import { readFile } from "node:fs/promises";
const titles = {
  "puvodni-15": "Původních 15 stránek (regrese)",
  "kontrolni-1": "Kontrolní sada 1, první spuštění",
  "kontrolni-2": "Kontrolní sada 2, první spuštění",
  "kontrolni-3": "Kontrolní sada 3, první spuštění",
  "kontrolni-4": "Kontrolní sada 4, závěrečné měření",
};
const reasons = {
  OTHER_PRODUCT: "přiřazeno jinému názvu", OTHER_VARIANT: "jiná varianta", MISSING_PRODUCT_NAME: "název nenalezen",
  ROLE_MENTION: "bráno jen jako zmínka", NOT_FOUND: "nenalezeno", SEVERAL_PRICES_WITHOUT_VARIANT: "více cen bez rozlišení",
};
const count = (rows, k, v) => rows.filter((r) => r[k] === v).length;
const cell = (rows) =>
  `${count(rows, "outcome", "read")}/${rows.length} · ${count(rows, "outcome", "unknown")} · ${count(rows, "outcome", "wrong")} · ${count(rows, "outcome", "lost")}`;
const out = ["# Ceny viditelné na kartách, po stránkách a ID", "",
  "Ustálená stránka, zavřené FAQ. Buňka uvádí `správně/vidět · NEOVĚŘENO · chybně · ztraceno`. Porovnatelné jsou ceny s doloženým protějškem ve strukturovaných datech. Před je Collector 1.1.5 s Analyzerem 1.0.4, který vlastní čtení viditelné ceny neměl. Počítá se mu proto každá vykreslená částka s názvem, popiskem a rolí od Collectoru.", ""];
for (const [set, title] of Object.entries(titles)) {
  const data = JSON.parse(await readFile(new URL(`./results/${set}.json`, import.meta.url)));
  const runs = data.runs.filter((r) => r.state === "settled");
  out.push(`## ${title}`, "", "| Stránka | Počítač před | Počítač po | Mobil před | Mobil po | Porovnatelné po | Shody | Rozdíly |", "|---|---|---|---|---|---|---|---|");
  const total = {};
  for (const page of [...new Set(runs.map((r) => r.page))]) {
    const get = (view, who) => runs.find((r) => r.page === page && r.view === view)?.results[who].rows ?? [];
    const cols = [["desktop", "before"], ["desktop", "after"], ["mobile", "before"], ["mobile", "after"]];
    for (const c of cols) (total[c] ??= []).push(...get(...c));
    const now = get("desktop", "after");
    out.push(`| ${page} | ${cols.map((c) => cell(get(...c))).join(" | ")} | ${now.filter((r) => r.compared !== "none").length} | ${count(now, "compared", "match")} | ${count(now, "compared", "difference")} |`);
  }
  const now = total["desktop,after"];
  out.push(`| **celkem** | ${Object.values(total).map(cell).join(" | ")} | ${now.filter((r) => r.compared !== "none").length} | ${count(now, "compared", "match")} | ${count(now, "compared", "difference")} |`, "");
  const open = new Map();
  for (const run of runs) for (const r of run.results.after.rows)
    if (r.outcome !== "read") open.set(r.id, `- \`${r.id}\` ${r.product} ${r.amount} Kč: ${reasons[r.reason] ?? r.reason}`);
  if (open.size) out.push("Nepřečteno správně:", "", ...open.values(), "");
}
console.log(out.join("\n"));
