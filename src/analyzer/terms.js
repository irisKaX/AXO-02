import { clean } from "./values.js";
import { periodRelation } from "./periods.js";

// The one gate in front of every price comparison. Structured data and FAQ
// answers may confirm or contradict the price of a card only when both speak
// about the same thing: the same service, unit, tax basis, billing and day.
// Each caller first proves that the two belong to one product and variant.

// A bare "SMS" is the unit only as the head of a row. "Tarif 120 SMS" and
// "volání a SMS" say what the offer contains.
const units = [
  [
    "sms",
    /(?:za|\/|1|jedn\p{L}+) ?(?:sms|zpráv\p{L}*)(?!\p{L})|^(?:cena |odchozí |příchozí )?sms(?:\s|$)/u,
  ],
  ["mms", /(?:za|\/|1|jedn\p{L}+) ?mms(?!\p{L})|^(?:cena |odchozí |příchozí )?mms(?:\s|$)/u],
  ["min", /(?:za|\/) ?(?:1 ?)?min(?:ut\p{L}*|\.)?(?!\p{L})/u],
  ["GB", /(?:za|\/) ?(?:1 ?|každý (?:další )?|další )?gb(?!\p{L})/u],
  ["MB", /(?:za|\/) ?(?:1 ?|každý (?:další )?|další )?mb(?!\p{L})/u],
  ["call", /(?:za|\/) ?hovor\p{L}*(?!\p{L})/u],
  ["piece", /(?:za|\/) ?(?:1 ?)?(?:kus|ks)(?!\p{L})/u],
];
/** What one amount pays for, when it is not the offer as a whole. */
export function unitOf(...texts) {
  for (const text of texts) {
    const t = clean(text);
    for (const [unit, pattern] of units) if (pattern.test(t)) return unit;
  }
  return null;
}

/** "without", "included" or null when the text says nothing or both. */
export function taxOf(...texts) {
  for (const text of texts) {
    const t = clean(text);
    const without = /bez dph/u.test(t),
      included = /(?:^|\s)(?:s|vč\.?|včetně) dph/u.test(t);
    if (without !== included) return without ? "without" : "included";
  }
  return null;
}

const billed = (period) => /(?:^|\+)billing:([^+]+)/u.exec(period?.normalized ?? "")?.[1] ?? null;
const single = new Set(["one-time"]);
const elsewhere = new Set(["instalment", "savings", "limit"]);

/**
 * Why a declared amount says nothing about a visible one, or null.
 * `visible` and `declared`: { role, unit, tax, period, from, phase }. A property
 * left undefined was not examined, null was looked for and is not stated.
 */
export function incomparable(visible, declared) {
  if (visible.phase && visible.phase !== "current") return "DIFFERENT_TIME";
  if (declared.phase === "future") return "ANNOUNCED_PRICE";
  if (declared.phase === "past") return "PAST_PRICE";
  if (declared.phase === "uncertain") return "UNCERTAIN_VALIDITY";
  if (visible.role === "following") return "DIFFERENT_TIME";
  if ((visible.unit ?? null) !== (declared.unit ?? null)) return "DIFFERENT_SUBJECT";
  if (visible.role === "usage" && !visible.unit) return "DIFFERENT_SUBJECT";
  if (elsewhere.has(visible.role) || elsewhere.has(declared.role)) return "DIFFERENT_SUBJECT";
  const [left, right] = [billed(visible.period), billed(declared.period)];
  // A payment made once is no rate, and a rate is no single payment.
  if (single.has(visible.role) !== single.has(declared.role)) {
    if (left || right || declared.role !== undefined) return "DIFFERENT_PERIOD";
  }
  if (visible.period && declared.period) {
    if (left !== right) {
      if (left && right) return "DIFFERENT_PERIOD";
      // Services are billed monthly unless somebody says otherwise. Any other
      // interval has to be stated by both sides.
      if ((left ?? right) !== "1M") return "DIFFERENT_PERIOD";
    }
    if (periodRelation(visible.period, declared.period) === "different" && left === right)
      return "DIFFERENT_PERIOD";
  }
  if (visible.tax && declared.tax && visible.tax !== declared.tax) return "DIFFERENT_TAX_BASIS";
  if (visible.from !== undefined && declared.from !== undefined && visible.from !== declared.from)
    return "DIFFERENT_QUALIFICATION";
  return null;
}
