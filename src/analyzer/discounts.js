import { clean } from "./values.js";

// Some Offer names describe the original price by its *tier* inside the
// discount clause. Never use the amount in that clause, in the campaign's
// add-on, or in Offer.price to select a counterpart.
const baseTitle = /^(?:běžná|standardní|původní) cena$/u;
const packageTitle = /^cena (?:v rámci balíčku |v balíčku |v )o2 spolu$/u;
const reduction =
  /^((?:akční|zvýhodněná) cena[^()]*) \(sleva z (?:běžné|standardní|původní) ceny( o2 spolu)?(?: [\d .,]+(?:kč|czk|eur|€))?\)$/u;
const noMoney = (text) => text.replace(/[\d .,]+(?:kč|czk|eur|€)/gu, " #");

// Require two independently confirmed HTML price boxes, each with a
// visible label and an actual struck-price -> discounted-price reference.
// An orphaned <strong>, ambiguous tier or extra alternative disables the
// inference. Ordinary explicit matching continues to work separately.
function htmlPairs(rows) {
  const boxes = new Map();
  for (const row of rows) {
    const { role, conditions } = row.values;
    const mode = conditions.normalized;
    if (
      !row.context.boxId ||
      !["standalone", "o2-spolu"].includes(mode) ||
      !row.context.label ||
      conditions.state !== "present" ||
      role.state !== "present"
    )
      return null;
    if (!boxes.has(mode)) boxes.set(mode, new Map());
    const pair = boxes.get(mode);
    if (pair.has(role.normalized)) return null;
    pair.set(role.normalized, row);
  }
  if (boxes.size !== 2) return null;
  const ids = new Set();
  for (const pair of boxes.values()) {
    const regular = pair.get("regular"),
      promo = pair.get("promotional");
    if (
      !regular ||
      !promo ||
      regular.context.boxId !== promo.context.boxId ||
      promo.context.previousId !== regular.nodeId
    )
      return null;
    ids.add(regular.context.boxId);
  }
  return ids.size === boxes.size ? boxes : null;
}

// This is a joint proof, not a default mode for offers without a label.
// A named base tariff, its explicitly *base* discount, the labelled bundle
// and its bundle discount must all exist once for the very same campaign.
// Preserve the original role/condition claims, including absent fields.
export function discountPairs(ctx, html, structured) {
  if (
    html.length !== 4 ||
    structured.length !== html.length ||
    !["priceSources", "visible", "additionalTexts", "blocks"].every(ctx.complete) ||
    [...html, ...structured].some((r) => r.eligibility !== "eligible")
  )
    return null;
  const boxes = htmlPairs(html);
  if (!boxes) return null;
  const matches = new Map(),
    used = new Set(),
    campaigns = new Set(),
    prefixes = new Set();
  for (const sd of structured) {
    if (sd.aggregate || sd.names.length !== 1 || sd.otherTerms) return null;
    const name = clean(sd.names[0].value);
    if (name.length > 512) return null;
    const parts = name.split(/\s+[–—-]\s+/u);
    const title = parts.pop();
    prefixes.add(parts.join(" "));
    const promo = reduction.exec(title);
    if (!promo && !baseTitle.test(title) && !packageTitle.test(title)) return null;
    if (promo) campaigns.add(noMoney(promo[1]));
    const bundle = promo ? !!promo[2] : packageTitle.test(title);
    const mode = bundle ? "o2-spolu" : "standalone";
    const role = promo ? "promotional" : "regular";
    const { conditions, role: declared, period } = sd.values;
    if (bundle ? conditions.normalized !== mode : conditions.state !== "absent") return null;
    if (declared.state !== "absent" && declared.normalized !== role) return null;
    const row = boxes.get(mode).get(role);
    if (
      used.has(row) ||
      period.state === "ambiguous" ||
      (promo && (period.state !== "present" || row.values.period.state !== "present")) ||
      (period.normalized && row.values.period.normalized !== period.normalized)
    )
      return null;
    used.add(row);
    matches.set(sd, row);
  }
  if (prefixes.size !== 1 || campaigns.size !== 1) return null;
  const evidenceIds = [
    ...structured.map((s) => s.names[0].evidenceId),
    ...html.flatMap((h) => [
      ...h.values.conditions.evidenceIds,
      ...h.values.role.evidenceIds,
      ...h.values.period.evidenceIds,
    ]),
  ];
  return { matches, evidenceIds };
}
