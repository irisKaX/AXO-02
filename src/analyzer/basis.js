import { periodRelation } from "./periods.js";
import { clean, decimal } from "./values.js";

// "(sleva z běžné ceny 399 Kč)" names the price a discount starts from. Compare
// it with the price of the same product, phase and purchase mode on the page.
// The offer is paired first and without this amount; the base is then found by
// its place, never by its value.
const clause =
  /\(sleva z (?:(?:běžné|standardní|původní) )?ceny( o2 spolu)? ([\d .,\u00a0]+) ?(kč|czk|€|eur)\)/u;

function baseOf(row, prices, bundleTier, mode) {
  const modes = new Set(prices.map((p) => mode(p.values)).filter(Boolean));
  if (mode(row.values) === "o2-spolu" && !bundleTier) {
    // The bundle saves against the same phase bought on its own.
    const same = prices.filter(
      (p) => mode(p.values) === "standalone" && p.context.role === row.context.role,
    );
    return same.length === 1 ? same[0] : null;
  }
  if (bundleTier && mode(row.values) !== "o2-spolu") return null;
  if (modes.size && !mode(row.values)) return null;
  if (row.context.role !== "promotional") return null;
  const old = prices.filter(
    (p) =>
      p.context.role === "regular" &&
      p.nodeId === row.context.previousId &&
      p.context.boxId === row.context.boxId,
  );
  return old.length === 1 ? old[0] : null;
}

export function compareBasis(ctx, { product, prices, structured, pairs, findHTML, mode, emit }) {
  for (const sd of structured) {
    if (sd.names.length !== 1 || typeof sd.names[0].value !== "string") continue;
    const { value: name, evidenceId } = sd.names[0];
    if (name.length > 512 || ctx.masked(name)) continue;
    const found = clause.exec(clean(name));
    if (!found) continue;
    const [, bundleTier, amount, unit] = found;
    const stated = decimal(amount.replace(/[ \u00a0]/gu, "").replace(/,[-–]$/u, ""));
    // Without a group proof the two sides must state the same phase themselves.
    const options = pairs?.matches.has(sd)
      ? [pairs.matches.get(sd)]
      : findHTML(sd).filter((h) => periodRelation(h.values.period, sd.values.period) === "equal");
    const row = options.length === 1 && options[0].eligibility === "eligible" ? options[0] : null;
    const base =
      row && sd.eligibility === "eligible" ? baseOf(row, prices, bundleTier, mode) : null;
    const usable =
      stated !== null &&
      base?.eligibility === "eligible" &&
      base.values.amount.state === "present" &&
      typeof base.values.amount.normalized === "string" &&
      base.values.currency.normalized === (/^(?:kč|czk)$/u.test(unit) ? "CZK" : "EUR") &&
      ["priceSources", "visible", "additionalTexts", "blocks"].every(ctx.complete);
    const same = usable && base.values.amount.normalized === stated;
    emit({
      ruleId: "OFFER.BASIS",
      status: !usable ? "UNKNOWN" : same ? "PASS" : "FAIL",
      reasonCode: !usable ? "UNVERIFIED_DISCOUNT_BASE" : same ? "BASE_MATCH" : "BASE_MISMATCH",
      explanation: !usable
        ? "Cenu, ze které se sleva v názvu nabídky počítá, nelze v HTML jednoznačně určit."
        : same
          ? "Cena, ze které se sleva v názvu nabídky počítá, odpovídá HTML."
          : "Název nabídky počítá slevu z jiné ceny, než jakou ukazuje HTML.",
      basis: "consistency",
      severity: usable && !same ? "error" : "info",
      subjectId: sd.id,
      productId: product.id,
      offerId: sd.id,
      propertyKey: "discountBase",
      expected: base
        ? base.values.amount
        : { state: "unavailable", evidenceIds: [], original: null, normalized: null },
      actual: {
        state: stated === null ? "ambiguous" : "present",
        original: found[0],
        normalized: stated,
        evidenceIds: [evidenceId],
      },
      context: {
        ...(base?.context ?? {}),
        productName: product.fields.name?.[0]?.value,
        offerId: sd.id,
        paired: usable,
      },
      evidenceIds: [
        ...product.evidenceIds,
        evidenceId,
        ...(row?.ids ?? []),
        ...(base ? base.values.amount.evidenceIds : []),
      ],
      sections: ["offers", "structuredData"],
    });
  }
}
