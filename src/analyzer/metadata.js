import { plainPriceContext } from "./offers.js";
import { inHead } from "./editorial.js";
import { clean, nameKey, productKey, quantities, decimal } from "./values.js";
import { compareFact } from "./properties.js";

// Index by the first token. Test whole tokens, so Plan 5 cannot match
// Plan 50. Too many possibilities never justify picking the first match.
function cardLookup(ctx, cards) {
  const words = (text) =>
    nameKey(text)
      .split(/[^\p{L}\d+]+/gu)
      .filter(Boolean);
  const index = new Map();
  for (const card of cards) {
    if (card.eligibility === "excluded") continue;
    const tokens = words(card.key);
    if (!tokens.length) continue;
    if (!index.has(tokens[0])) index.set(tokens[0], []);
    index.get(tokens[0]).push({ card, tokens });
  }
  return (text, proof) => {
    const parts = words(text),
      options = new Set();
    let remaining = 512;
    for (const [at, word] of parts.entries()) {
      for (const { card, tokens } of index.get(word) ?? []) {
        if (--remaining < 0) {
          ctx.diagnostic("LIMIT_REACHED", "comparison", proof);
          return null;
        }
        if (tokens.every((t, i) => t === parts[at + i])) options.add(card);
        if (options.size > 1) return null;
      }
    }
    const card = options.values().next().value;
    return card?.eligibility === "eligible" ? card : null;
  };
}

function priceReference(ctx, card, text) {
  const sources = card.prices.filter(
    (p) => ctx.visibility(p) !== "excluded" && p.offer.role !== "savings",
  );
  if (sources.length !== 1) return null;
  const [p] = sources;
  if (
    ctx.visibility(p) !== "eligible" ||
    p.amountStatus ||
    p.endAmount ||
    decimal(p.amount) === null ||
    !plainPriceContext(ctx, p, text) ||
    p.offer.role !== "unknown" ||
    p.offer.period ||
    p.offer.label ||
    /(?:sleva|ušetř|spolu|měsíc|akční|běžná|příplat|doplněk|zdarma)/iu.test(text)
  )
    return null;
  return {
    state: "present",
    original: p.raw,
    normalized: decimal(p.amount),
    unit: p.currency,
    qualifier: "exact",
    evidenceIds: [ctx.evidence("priceSources", p, { field: "amount", excerpt: p.raw })],
  };
}

export function compareMetadata(ctx, cards) {
  const lookup = cardLookup(ctx, cards);
  for (const row of ctx.raw.meta) {
    if (inHead(ctx.raw, row) !== true) continue;
    const unavailable =
      ctx.masked(row.value) || (row.key === "title" && ctx.raw.nodes[row.nodeId].omitted);
    const evidenceIds = [ctx.evidence("meta", row, { field: "value", excerpt: row.value })];
    const card =
      !unavailable && row.value && row.value.length <= 4096
        ? lookup(row.value, evidenceIds[0])
        : null;
    const fullName = productKey(card?.product?.fields.name?.[0]?.value);
    const subject =
      fullName && card && clean(row.value).startsWith(fullName + " ") ? fullName : card?.name;
    const facts = unavailable ? [] : quantities(row.value, undefined, subject);
    if (!facts.length) {
      const uncertain = unavailable || row.value?.length > 4096;
      ctx.result({
        ruleId: "META.MATCH",
        status: uncertain ? "UNKNOWN" : "NOT_APPLICABLE",
        severity: "info",
        basis: "consistency",
        subjectId: row.occurrenceId,
        propertyKey: row.key,
        context: { metadataKey: row.key },
        sections: ["metadata"],
        evidenceIds,
        reasonCode: uncertain ? "INCOMPLETE_TEXT" : "NO_SUPPORTED_CLAIM",
        explanation: uncertain
          ? "Tvrzení v metadatech nelze spolehlivě přečíst."
          : "Text neobsahuje rozpoznané tvrzení pro porovnání.",
      });
      continue;
    }

    // A name in one sentence does not scope a different sentence. A historic
    // or dated assertion requires explicit time evidence on the HTML side.
    const scoped = !/(?:[^\d]\.|[!?;])\s+\p{L}|původně|dříve|v minulosti|do konce|býval/iu.test(
      row.value,
    );
    const dated = /(?:19|20)\d{2}\b(?!\s*(?:[mg]b|kanál|kč|czk|eur))/iu.test(row.value);
    const seen = new Set();
    for (const fact of facts) {
      const key = fact.key;
      if (seen.has(key)) continue;
      seen.add(key);
      const ambiguous = facts.filter((x) => x.key === key).length > 1;
      const actual = {
        state: ambiguous || fact.qualifier === "ambiguous" ? "ambiguous" : "present",
        normalized: fact.normalized,
        qualifier: fact.qualifier,
        unit: fact.unit,
        original: row.value,
        evidenceIds,
      };
      const expected =
        key === "price" && card ? priceReference(ctx, card, clean(row.value)) : undefined;
      const context = { metadataKey: row.key };
      ctx.claim({
        subjectId: row.occurrenceId,
        propertyKey: key,
        value: actual,
        sourceKind: "metadata",
        context,
        eligibility: card && actual.state === "present" ? "eligible" : "unknown",
        evidenceIds,
      });
      compareFact(ctx, {
        ruleId: "META.MATCH",
        key,
        subjectId: row.occurrenceId,
        product: card?.product,
        card,
        expected,
        actual,
        context,
        partial:
          !scoped ||
          (dated && key !== "activation.interval") ||
          !ctx.complete("visible") ||
          !ctx.complete("additionalTexts") ||
          !ctx.complete("meta") ||
          !ctx.complete("headings") ||
          (key === "price" && (!expected || !ctx.complete("priceSources"))),
      });
    }
  }
}
