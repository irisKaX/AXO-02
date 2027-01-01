import { clean } from "./values.js";

// "Cena platí jen při útratě nad 1 500 Kč": the amount is what the customer has to
// spend, not what the offer costs. It is no price of the card and no candidate for a
// declaration. The sentence itself stays a condition and is compared whole.
const spending = "(?:útrat|odběr|nákup|hodnot|objednáv|dobit|dobíj|vyúčtov|spotřeb|fakturac)\\p{L}*";
const opener = "(?:při|pokud|podmínk(?:ou|a|y)|za předpokladu|jen když)";
const measured = new RegExp(
  `(?:^|[^\\p{L}])${opener} [^#]*?${spending}(?: [^#]*)? ?(?:nad|přes|pod|od|do|alespoň|aspoň|minimálně|nejméně|nejvýše|maximálně|v hodnotě|ve výši)$`,
  "u",
);
// "Při objednávce online za 299 Kč" is a price. Only a sentence that already speaks
// about its own price or offer uses "za" for something else.
const bought = new RegExp(
  `^(?:(?:tato|uvedená|akční) )*(?:cena|nabídka|sazba) (?:\\p{L}+ )*?(?:platí|platná|dostupná)(?: \\p{L}+)* ${opener} [^#]*?${spending}(?: [^#]*)? za$`,
  "u",
);
// "za 300 Kč a 900 Kč", "500 až 900 Kč": the next amount of one list.
const listed = /(?:^| )\d[\d .,]*(?:kč|czk|€|eur|,-)? ?(?:a|až|i|do|nebo|–|-|,) ?(?:za |nad |přes |pod |od |do )?$/u;
// "Při útratě nad 1 000 Kč, 583 Kč měsíčně": a comma alone may end the condition. It
// goes on only when the list does: "300 Kč, 500 Kč a 900 Kč".
const comma = /, ?(?:za |nad |přes |pod |od |do )?$/u;
const continued = /^\d[\d .,]*(?:kč|czk|€|eur|,-)? ?(?:a|až|i|nebo|,) ?(?:za |nad |přes |pod |od |do )?\d/u;

const ending = /\n|(?<!\d)[.](?=\s)|[;!?]/u;
function measures(text, rest = "") {
  let before = clean(text.split(ending).at(-1));
  if (comma.test(before) && !continued.test(clean(rest.split(/\n/u)[0]))) return false;
  for (let last = null; last !== before; ) {
    last = before;
    before = before.replace(listed, "").trim();
  }
  return measured.test(before) || bought.test(before);
}
const amount = /\d[\d \u00a0.]*(?:,\d+)?\s*(?:kč|czk|€|eur(?!\p{L}))/giu;
/** Does every amount of the sentence only measure a condition? */
export function onlyMeasures(text) {
  const found = [...text.matchAll(amount)];
  return found.length > 0 && found.every((m) => measures(text.slice(0, m.index), text.slice(m.index)));
}
/** Does the amount only measure a condition of the offer? Its place in the sentence
 * tells, whatever box the sentence stands in and whatever part the box gave it. */
export function measuresCondition(ctx, row) {
  if (row.table) return false;
  let node = row.nodeId;
  for (let depth = 0; node && depth < 4; depth++) {
    for (const text of ctx.byNode.get(node) ?? []) {
      if (typeof text.value !== "string" || text.value.length > 400) continue;
      const ref = text.priceRefs?.find((r) => r?.sourceId === row.occurrenceId);
      if (Number.isInteger(ref?.offset) && measures(text.value.slice(0, ref.offset), text.value.slice(ref.offset))) return true;
    }
    if (node === row.offer.cardId) break;
    node = ctx.raw.nodes[node]?.parentId;
  }
  return false;
}
