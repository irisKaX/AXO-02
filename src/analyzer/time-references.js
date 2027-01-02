import { parseCzechDate } from "./dates.js";
import { clean } from "./values.js";

// Keep the time condition attached to the date. A bare "do ..." or
// an activation period does not say when a price or an Offer expires.
const dates =
  /(?:^|\s)(od|do)\s+(\d{4}-\d\d-\d\d(?:T[\d:.+-]+Z?)?|\d{1,2}\.\s*(?:\d{1,2}\.|(?!do\b)\p{L}{3,12})(?:\s*\d{4})?)(?![\p{L}\d:])/giu;
const terseStart = /(?:^|\s)od\s+(\d{1,2})\.\s*$/iu;
const activation = /(?:aktivac[ei]|aktivujte|aktivovat|přidat .{0,80}v období)(?: v období)?$/u;
const offerPattern =
  /(?:platnost (?:nabídky|akce)|(?:nabídka|akce) (?:platí|je platná))(?: v období)?$/u;
const price =
  /(?:platnost (?:akční |zvýhodněné )?ceny|(?:(?:akční |zvýhodněná )?cena) (?:platí|je platná))(?: v období)?$/u;
const benefit = /(?:výhod[ay]|slev[ay]|zvýhodnění) (?:platí|lze čerpat)$/u;

function meaning(prefix) {
  if (activation.test(prefix)) return "activation";
  if (price.test(prefix)) return "price";
  if (offerPattern.test(prefix)) return "offer";
  if (benefit.test(prefix)) return "benefit";
  return "unknown";
}

function readDates(value) {
  const found = [];
  let prior = null;
  for (const match of value.matchAll(dates)) {
    const [whole, word, original] = match;
    const edge = clean(word) === "od" ? "start" : "end";
    const prefix = clean(value.slice(Math.max(0, match.index - 300), match.index));
    const short = edge === "end" && terseStart.exec(prefix);
    const follows =
      edge === "end" && prior?.edge === "start" && !value.slice(prior.until, match.index).trim();
    const clause = follows ? prior.clause : short ? prefix.slice(0, short.index).trim() : prefix;
    const kind = meaning(clause);
    if (kind === "unknown") continue;
    const suffix = value.slice(match.index + whole.length);
    const parsed = parseCzechDate(original);
    const invalid = !parsed || /^\s*(?:v\s+)?\d{1,2}:\d/u.test(suffix);
    // A time, exception or additional condition may qualify the date. Only
    // a complete statement, or the start of its range, is unambiguous.
    const conditional =
      (kind === "price" || kind === "offer") &&
      !/^\s*[.!]?\s*$/u.test(suffix) &&
      !(edge === "start" && /^\s+do\s+\d/iu.test(suffix));
    const current = {
      kind,
      edge,
      original,
      clause,
      until: match.index + whole.length,
      normalized: invalid ? null : parsed.normalized,
      day: parsed?.day,
      reason: invalid
        ? /\d{4}/u.test(original)
          ? "INVALID_DATE"
          : "MISSING_YEAR"
        : conditional
          ? "UNVERIFIED_CAMPAIGN"
          : null,
    };
    // A shared month + year in one abbreviated expression is local evidence.
    // Never look in another row (including metadata) for a missing year.
    if (short && parsed?.day) {
      const from = parseCzechDate(short[1] + ". " + original.replace(/^\d{1,2}\.\s*/u, ""));
      if (!from || from.ms > parsed.ms) current.reason = "INVALID_DATE";
      if (from)
        found.push({
          ...current,
          edge: "start",
          original: short[1] + ".",
          normalized: from.normalized,
          abbreviated: true,
        });
    }
    if (
      follows &&
      (prior.reason ||
        current.reason ||
        prior.day !== current.day ||
        prior.normalized > current.normalized)
    ) {
      prior.reason = current.reason = prior.reason || current.reason || "INVALID_DATE";
    }
    found.push(current);
    prior = current;
  }
  return found;
}

function occurrence(ctx, group, row) {
  if (!row.value || row.value.length > 4096 || row.aggregates?.length || ctx.masked(row.value))
    return [];
  const { header, menu, navigation, footer, dialog, search, megamenu, product, priceBox } =
    row.areas;
  if (header || menu || navigation || footer || dialog || search || megamenu) return [];
  const eligibility =
    group === "meta"
      ? "metadata"
      : group === "hiddenTexts"
        ? "excluded"
        : ctx.raw.nodes[row.nodeId].omitted
          ? "unknown"
          : ctx.visibility(row);
  return readDates(row.value).map(({ until, ...entry }) => {
    const evidenceId = ctx.evidence(group, row, { field: "value", excerpt: row.value });
    ctx.claim({
      subjectId: row.occurrenceId,
      propertyKey: entry.kind + "." + entry.edge,
      sourceKind: group === "meta" ? "metadata" : "html",
      context: { cardId: product, boxId: priceBox },
      eligibility: eligibility === "metadata" ? "excluded" : eligibility,
      evidenceIds: [evidenceId],
      value: {
        state: entry.reason ? "unavailable" : "present",
        original: entry.original,
        normalized: entry.normalized,
        evidenceIds: [evidenceId],
      },
    });
    return {
      ...entry,
      eligibility,
      evidenceId,
      cardId: product,
      boxId: priceBox,
      headingId: row.headingId,
    };
  });
}

// Scope references once. Global copy, including the hero, is a lead only.
// Do not fan out every sentence to every product or truncate and then decide.
export function timeReferences(ctx) {
  const grouped = new Map();
  for (const group of ["visible", "additionalTexts", "hiddenTexts", "meta"])
    for (const row of ctx.raw[group]) {
      for (const entry of occurrence(ctx, group, row)) {
        const key = entry.cardId ?? null;
        if (!grouped.has(key)) grouped.set(key, []);
        const list = grouped.get(key);
        if (list.length === 64) ctx.diagnostic("LIMIT_REACHED", "validity", entry.evidenceId);
        if (list.length <= 64) list.push(entry);
      }
    }
  return (cardId, boxId) => {
    const local = cardId ? (grouped.get(cardId) ?? []) : [];
    const global = grouped.get(null) ?? [];
    return {
      local: local.filter((t) => !t.boxId || t.boxId === boxId),
      global: global.slice(0, 16),
      limited: local.length > 64,
    };
  };
}

// A date in a different campaign may sit in the same card. Accept a
// standalone generic label or a prefix explicitly naming this declaration.
export function sameCampaign(reference, product, offer) {
  const label = reference.clause
    .replace(reference.kind === "price" ? price : offerPattern, "")
    .trim()
    .replace(/[–—:-]$/u, "")
    .trim();
  if (!label) return true;
  const productName = clean(product);
  const offerName = clean(offer);
  return (
    label === productName ||
    label === offerName ||
    offerName.startsWith(label + " – ") ||
    offerName.startsWith(label + " nabídka – ")
  );
}
