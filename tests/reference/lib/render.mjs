// Markdown and JSON output. Rates always show numerator and denominator.
import { OUTCOMES, compareRows, ratio, summarize, worst } from "./evaluate.mjs";

const cell = (value) => String(value ?? "").replaceAll("|", "\\|").replace(/\s+/g, " ");
export const table = (head, rows) =>
  [head, head.map(() => "---"), ...rows].map((row) => `| ${row.map(cell).join(" | ")} |`).join("\n");

/** One row per reference ID: the worst outcome over the given runs. */
export function unique(runs, name) {
  const byId = new Map();
  for (const run of runs) for (const row of run.results?.[name]?.rows ?? []) byId.set(row.id, [...(byId.get(row.id) ?? []), row]);
  return [...byId.values()].map((rows) => {
    const outcome = worst(rows.map((row) => row.outcome));
    const main = rows.find((row) => row.outcome === outcome);
    return { ...main, duplicates: Math.max(...rows.map((row) => row.duplicates)) };
  });
}

/** Amounts of one tariff offer counted once, however many pages show it. */
export function uniqueOffers(rows) {
  const offers = groupBy(rows.filter((row) => row.kind === "amount"), (row) => row.offerKey ?? row.id);
  return [...offers].map(([key, list]) => ({ ...list.find((row) => row.outcome === worst(list.map((r) => r.outcome))), id: key, shown: list.length }));
}

const columns = ["Pokrytí rozhodnutelných", "Přesnost rozhodnutí", "Falešné shody", "Falešné chyby", "Zbytečné UNKNOWN", "Opomenuto", "Oprávněné UNKNOWN", "Neurčité bez výsledku", "Duplicity", "Změna webu"];
const values = (s) => [ratio(s.coverage), ratio(s.precision), s.falseMatch, s.falseError, s.needlessUnknown, s.omitted, s.justifiedUnknown, s.silent, s.duplicates, s.pageChanged];

const groupBy = (items, key) => {
  const map = new Map();
  for (const item of items) map.set(key(item), [...(map.get(key(item)) ?? []), item]);
  return map;
};

function errors(rows) {
  const list = rows.filter((row) => ["falseError", "falseMatch"].includes(row.outcome));
  if (!list.length) return "Žádná falešná shoda ani falešná chyba.";
  return table(["ID", "Výsledek", "Důvod AXO", "AXO vidělo (HTML → deklarace)"], list.map((r) => [r.id, OUTCOMES[r.outcome], r.reasonCode, r.seen ? `${JSON.stringify(r.seen.expected)} → ${JSON.stringify(r.seen.actual)}` : ""]));
}

function causes(rows) {
  const missed = rows.filter((row) => ["omitted", "needlessUnknown"].includes(row.outcome));
  const grouped = [...groupBy(missed, (row) => [row.kind, row.reasonCode, row.stage].join("\u0000"))].sort((a, b) => b[1].length - a[1].length);
  return grouped.length ? table(["Druh údaje", "Důvod AXO", "Kde se údaj ztratil", "Počet ID", "Příklad"], grouped.map(([key, list]) => [...key.split("\u0000"), list.length, list[0].id])) : "Nic nechybí.";
}

const WHY = {
  "IDENTITY:MISSING_HTML_PRODUCT": "Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl.",
  "IDENTITY:AMBIGUOUS_PRODUCT": "Produkt má více kandidátů nebo jeho karta není považována za doloženě viditelnou.",
  AMBIGUOUS_OFFER: "Deklaraci odpovídá více zobrazených cen a chybí údaj, který by je rozlišil.",
  UNCERTAIN_OFFER: "Zobrazené ceně odpovídá více deklarací, např. i skončená akce.",
  MISSING_OFFER_PERIOD: "Období je doloženo jen na jedné straně.",
  UNCERTAIN_OFFER_PERIOD: "Období na jedné straně nejde přečíst.",
  UNSUPPORTED_INPUT: "Analyzer celý vstup odmítl.",
};
/** Every reference price with the reason a pair did or did not arise. */
function prices(rows) {
  const list = rows.filter((row) => row.kind === "amount");
  return list.length ? table(["ID", "HTML", "Deklarace", "Má vyjít", "Výsledek", "Důvod AXO", "Vysvětlení"], list.map((r) => [r.id, r.price?.html ?? "nezobrazeno", r.price?.sd ?? "chybí", r.expected, OUTCOMES[r.outcome], r.reasonCode, r.outcome === "correct" ? "" : (WHY[r.reasonCode] ?? "")])) : "Žádná cena v referenci.";
}

function comparison(runs, before, after) {
  const parts = [];
  const totals = { fixed: 0, lost: 0, documented: 0, newErrors: 0, other: 0, added: 0, removed: 0 };
  const names = { newErrors: "Nové chyby", lost: "Ztracené správné výsledky", documented: "Doložené změny", fixed: "Opravené případy", other: "Jiné změny", added: "Nová ID", removed: "Chybějící ID" };
  for (const run of runs) {
    if (!run.results) continue;
    const change = compareRows(run.results[before].rows, run.results[after].rows, run.changed);
    for (const key of Object.keys(totals)) {
      totals[key] += change[key].length;
      for (const item of change[key]) parts.push([names[key], `${run.page} ${run.viewport ?? ""} ${run.state ?? ""}`, item.id, OUTCOMES[item.before] ?? "", OUTCOMES[item.after] ?? "", item.reasonCode ?? ""]);
    }
  }
  const order = Object.values(names);
  parts.sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
  return { totals, markdown: `${Object.entries(names).map(([key, name]) => `${name}: ${totals[key]}`).join(" · ")}\n\n${parts.length ? table(["Změna", "Běh", "ID", before, after, "Důvod"], parts) : "Žádná změna."}` };
}

export function renderMarkdown(output) {
  const { mode, candidates, runs, tool } = output;
  const names = candidates.map((c) => c.name);
  const out = [`# AXO · ${mode === "live" ? "živý běh nad www.o2.cz" : "offline sada"}`, `Spuštěno ${output.startedAt} (UTC). Nástroj ${tool.commit ?? "bez SHA"}.`];
  out.push(table(["Kandidát", "Collector", "SHA Collectoru", "Analyzer", "SHA Analyzeru"], candidates.map((c) => [c.name, c.collector.version, c.collector.commit ?? c.collector.spec, c.analyzer.version, c.analyzer.commit ?? c.analyzer.spec])));
  if (output.ablation) out.push("## Co by přineslo doplnění chybějícího důkazu", "Každý krok upraví pouze kopii skutečného snímku a znovu spustí nezměněný Analyzer. Kroky se sčítají zleva doprava. Čitatel je počet správně potvrzených částek, jmenovatel počet rozhodnutelných částek v referenci. Není to návrh implementace.", table(["Stránka", ...output.ablation.steps], output.ablation.rows));
  if (output.alias) out.push(`> Verze Collectoru byla pro Analyzer v testu přepsána na ${output.alias}. Bez toho Analyzer novější verzi odmítne.`);
  const broken = runs.filter((run) => run.toolError);
  if (broken.length) out.push("## Selhání nástroje nebo načtení", table(["Běh", "Chyba"], broken.map((r) => [`${r.page} ${r.viewport ?? ""}`, r.toolError])));
  const good = runs.filter((run) => run.results);
  for (const name of names) {
    out.push(`## Výsledky · ${name}`);
    if (good.some((run) => run.results[name].unsupported)) out.push("> **Analyzer vstup odmítl (UNSUPPORTED_INPUT).** Všechny výsledky proto chybí.");
    if (mode === "live") {
      out.push("### Unikátní tvrzení podle stavu stránky", "Každé ID jednou. Při rozdílu mezi velikostmi okna platí horší výsledek.");
      const states = [...groupBy(good, (run) => run.state)];
      out.push(table(["Stav", "ID", ...columns], states.map(([state, list]) => { const s = summarize(unique(list, name)); return [state, s.claims, ...values(s)]; })));
      const settled = good.filter((run) => run.state === "settled");
      const kinds = [...groupBy(unique(settled, name), (row) => row.kind)];
      out.push("### Podle druhu údaje, ustálená stránka", table(["Druh", "ID", ...columns], kinds.map(([kind, rows]) => { const s = summarize(rows); return [kind, s.claims, ...values(s)]; })));
      const offers = uniqueOffers(unique(settled, name));
      const o = summarize(offers);
      out.push("### Unikátní nabídky, ustálená stránka", `Stejný tarif na více stránkách se počítá jednou. Cenových údajů ${offers.reduce((n, row) => n + row.shown, 0)}, unikátních nabídek ${o.claims}, z toho na více stránkách ${offers.filter((row) => row.shown > 1).length}.`, table(["Nabídky", ...columns], [[o.claims, ...values(o)]]));
      const split = [["ladicí stránky", settled.filter((r) => !r.holdout)], ["nezávislá kontrola", settled.filter((r) => r.holdout)]];
      out.push("### Ladicí a kontrolní stránky, ustálený stav", table(["Skupina", "ID", ...columns], split.map(([label, list]) => { const s = summarize(unique(list, name)); return [label, s.claims, ...values(s)]; })));
    }
    out.push("### Jednotlivé běhy", table([mode === "live" ? "Stránka" : "Případ", ...(mode === "live" ? ["Okno", "Stav"] : ["Původ"]), "ID", ...columns], good.map((run) => { const s = summarize(run.results[name].rows); return [run.page, ...(mode === "live" ? [run.viewport, run.state] : [run.origin]), s.claims, ...values(s)]; })));
    const all = mode === "live" ? unique(good, name) : good.flatMap((run) => run.results[name].rows);
    out.push("### Falešné shody a chyby", errors(all), "### Proč rozhodnutelné případy zůstaly bez rozhodnutí", causes(mode === "live" ? unique(good.filter((r) => r.state === "settled"), name) : all));
    if (mode === "live") out.push("### Ceny po jedné, ustálená stránka", prices(unique(good.filter((r) => r.state === "settled"), name)));
    const extra = new Map();
    for (const run of good) for (const row of run.results[name].unreferenced) extra.set(JSON.stringify([run.page, row]), [run.page, row.rule, row.status, row.reasonCode, row.offer ?? row.product ?? "", row.property, JSON.stringify(row.expected), JSON.stringify(row.actual)]);
    out.push("### Rozhodnutí AXO mimo referenci", extra.size ? "Nejsou započítána. Je nutné je posoudit ručně.\n\n" + table(["Stránka", "Pravidlo", "Stav", "Důvod", "Předmět", "Vlastnost", "HTML", "Deklarace"], [...extra.values()]) : "Žádná.");
  }
  if (names.length === 2) out.push(`## Porovnání po ID: ${names[0]} → ${names[1]}`, comparison(good, ...names).markdown);
  return out.join("\n\n") + "\n";
}

export const compareRuns = (runs, before, after) => comparison(runs.filter((run) => run.results), before, after).totals;
