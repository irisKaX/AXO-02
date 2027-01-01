// Czech summary by address, width and ID from stored results.
// Usage: node tests/visible/report.mjs [dir] > RESULTS.md
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { totals } from "./evaluate.mjs";

const dir = resolve(process.argv[2] ?? new URL("./results", import.meta.url).pathname);
const titles = {
  "puvodni-15": "Původních 15 stránek (regresní)",
  "kontrolni-1": "Sada 1 (regresní)",
  "kontrolni-2": "Sada 2 (regresní)",
  "kontrolni-3": "Sada 3 (regresní)",
  "kontrolni-4": "Sada 4 (regresní)",
  "kontrolni-5": "Sada 5 (regresní: podle prvního měření se ladilo)",
  "kontrolni-6": "Sada 6 (nezávislá: po měření se neladilo)",
};
const widths = { desktop: "počítač", mobile: "mobil" };
const HEAD = ["Vidět", "Přečteno", "Přiřazeno správně", "NEOVĚŘENO", "Chybně", "Ztraceno", "Porovnatelných", "Porovnáno", "Shoda", "Rozdíl", "Falešná shoda", "Falešný rozdíl", "Dřív přiřazeno", "Dřív chybně"];
const cells = (now, old) => {
  const t = totals(now), b = totals(old);
  return [t.visible, t.found, t.assigned, t.unknown, t.wrong, t.lost, t.comparable, t.compared, t.match, t.difference, t.falseMatch, t.falseDifference, b.assigned, b.wrong];
};
const row = (list) => `| ${list.join(" | ")} |`;
const out = [
  "# Viditelné ceny po adresách, šířkách a ID",
  "",
  "Tabulky popisují ustálenou stránku se zavřeným FAQ. „Vidět“ je počet cen v očekávání, tedy jmenovatel ostatních sloupců. „Porovnatelných“ jsou ceny, ke kterým stránka ve strukturovaných datech opravdu uvádí protějšek (zjištěno samostatným výpisem JSON-LD, ne nástrojem AXO). Porovnatelné a neporovnané ceny mají stav NEOVĚŘENO s důvodem a jsou vypsané pod tabulkou. „Dřív“ je kandidát na commitu c1fea316 na téže stránce ve stejném stavu.",
  "",
];
for (const [set, title] of Object.entries(titles)) {
  const file = `${dir}/${set}.json`;
  if (!existsSync(file)) {
    out.push(`## ${title}`, "", "NEZMĚŘENO.", "");
    continue;
  }
  const data = JSON.parse(readFileSync(file, "utf8"));
  const after = data.candidates.find((c) => c.name === "after");
  const settled = data.runs.filter((r) => r.state === "settled" && r.results);
  out.push(`## ${title}`, "", `Commit \`${after.analyzer.commit}\`, kód ukončení ${data.code}, chyb ${data.errors}, nezměřených stavů ${data.blocked.length}.`, "");
  out.push(row(["Stránka", "Šířka", ...HEAD]), row(["---", "---", ...HEAD.map(() => "--:")]));
  for (const run of settled) out.push(row([`[${run.page}](${run.url})`, widths[run.view], ...cells(run.results.after.rows, run.results.before.rows)]));
  for (const view of Object.keys(widths)) {
    const all = (who) => settled.filter((r) => r.view === view).flatMap((r) => r.results[who].rows);
    out.push(row(["**celkem**", widths[view], ...cells(all("after"), all("before"))]));
  }
  out.push("");
  const notes = new Map();
  const note = (id, text, where) => notes.set(`${id}|${text}`, { id, text, where: [...(notes.get(`${id}|${text}`)?.where ?? []), where] });
  for (const run of data.runs) {
    if (!run.results) continue;
    const where = `${widths[run.view]} ${run.state}`;
    for (const r of run.results.after.rows) {
      if (r.outcome !== "read") note(r.id, `${r.product} ${r.amount} Kč: ${{ unknown: "NEOVĚŘENO", wrong: "CHYBNĚ", lost: "není vidět nebo nenalezeno" }[r.outcome]} (${r.reason})`, where);
      if (r.assigned && r.omitted) note(r.id, `přiřazeno, ale bez popisku „${r.omitted}“`, where);
      for (const [source, c] of Object.entries(r.compared ?? {})) {
        if (c.error) note(r.id, `${c.error} ${source}`, where);
        else if (source === "structured" && c.seen === "none" && ["match", "difference"].includes(c.truth) && run.state !== "initial")
          note(r.id, `${r.product} ${r.amount} Kč: protějšek v datech existuje, neporovnáno (${c.reason})${c.truth === "difference" ? ", ROZDÍL NEODHALEN" : ""}`, where);
        else if (source === "structured" && c.seen === "difference") note(r.id, `${r.product} ${r.amount} Kč: skutečný rozpor na webu O2`, where);
      }
    }
  }
  if (notes.size) {
    out.push("Podle ID, ve všech stavech:", "");
    for (const n of notes.values()) out.push(`- \`${n.id}\` ${n.text} — ${n.where.length > 3 ? `${n.where.length} měření` : n.where.join(", ")}`);
    out.push("");
  }
  for (const b of data.blocked) out.push(`- BLOCKED ${b.page} ${b.view} ${b.state}: ${b.error}`);
  if (data.blocked.length) out.push("");
}
console.log(out.join("\n"));
