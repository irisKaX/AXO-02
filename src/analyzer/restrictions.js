import { clean } from "./values.js";

// "Platí pouze pro studenty", "o víkendech", "za podmínky převodu čísla": a price
// with a restriction that the card does not repeat is the price of another offer.
// Structured data and answers on the page ask here. New and existing customers and
// O2 Spolu are variants and are read elsewhere.
const restriction =
  /(?<!\p{L})(?:(?:pouze|jen|výhradně) (?:pro|při|ve?|se?|o|na) (?!nov|stávající|\d+ (?!měs|rok|let|dn|týd)|prvn|(?:rámci |balíčku |balíčkem )*o2 spolu|dph)|o víkendech|ve všední|pokud |při splnění|za předpokladu|v případě|podmín(?:kou|ky|ek) |(?<=(?<!\p{L})(?:cena|platí|nabídka)(?: \p{L}+){0,3} )při (?!(?:objedn|aktiv|sjedn|nákup|koup|registr)\p{L}*\s*(?:[.,;]|$)))[^.;!?]*/u;
export const restrictionIn = (text) =>
  typeof text === "string" ? (restriction.exec(clean(text))?.[0] ?? null) : null;

const stems = (text) =>
  text
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 2 || /\d/u.test(w))
    .map((w) => (/\d/u.test(w) ? w : w.slice(0, 6)));
/** The text of the card that says the same, as evidence. `form(text)` tells whether it may. */
export function mentioned(ctx, cardId, wanted, form) {
  if (!cardId) return null;
  const row = (ctx.proofs.byCard.get(cardId) ?? []).find((r) => {
    if (ctx.masked(r.value) || r.value.length > 160 || ctx.visibility(r) !== "eligible")
      return false;
    const text = clean(r.value);
    const words = new Set(stems(text));
    return form(text) && stems(wanted).every((w) => words.has(w));
  });
  return row
    ? ctx.evidence(row.occurrenceId.split(":")[0], row, { field: "value", excerpt: row.value })
    : null;
}
