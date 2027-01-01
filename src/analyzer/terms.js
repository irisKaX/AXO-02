import { clean } from "./values.js";
import { number, periodRelation } from "./periods.js";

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
// How many of them one amount pays for. "Za 5 licencí", "/ 12 měsíců" is time and
// belongs to periods.js. "Pro 300 uživatelů" and "až 5 licencí" say how many may
// use the offer, not what the amount pays for.
const count = String.raw`(?:(?<n>\d{1,5}|\p{L}+) ?[×x]? ?)?`;
const counted = [
  ["licence", "licenc\\p{L}*|licencí"],
  ["user", "uživatel\\p{L}*"],
  ["sms", "sms|zpráv\\p{L}*"],
  ["mms", "mms"],
  ["min", "min(?:ut\\p{L}*|\\.)?"],
  ["piece", "kus\\p{L}*|ks"],
  ["GB", "gb"],
  ["MB", "mb"],
].map(([unit, words]) => [
  unit,
  new RegExp(
    `(?<!\\p{L})(?<lead>(?:za|\\/|pro|až|max\\p{L}*|min\\p{L}*|do|nejvýše|alespoň) ?)?${count}(?:každ\\p{L}+ |další\\p{L}* )*(?:${words})(?!\\p{L})`,
    "gu",
  ),
]);
function quantities(text) {
  const found = new Set();
  for (const [unit, pattern] of counted)
    for (const { groups } of text.matchAll(pattern)) {
      const lead = groups.lead?.trim();
      const n = groups.n ? number(groups.n) : null;
      const paid =
        lead === "za" ||
        lead === "/" ||
        // "Samostatně, 5 licencí" is what the box sells.
        (unit === "licence" && n > 0 && (!lead || lead === "pro"));
      if (!paid || n === 0 || (n === -1 && !/^každ|^další/u.test(groups.n))) continue;
      found.add(n === null || n === -1 || n === 1 ? unit : unit + ":" + n);
    }
  return found;
}
/** What one amount pays for, when it is not the offer as a whole: "sms",
 * "licence" or "licence:5". Two different ones in one text prove nothing. */
export function unitOf(...texts) {
  for (const text of texts) {
    const t = clean(text);
    const found = quantities(t);
    if (found.size > 1) return "several";
    if (found.size) return [...found][0];
    for (const [unit, pattern] of units) if (pattern.test(t)) return unit;
  }
  return null;
}
const volume = /^[GM]B:/u;
export function sameUnit(left, right) {
  if (left === "several" || right === "several") return false;
  if ((left ?? null) === (right ?? null)) return true;
  // "349 Kč za 10 GB" next to "349 Kč": the contents of the offer, not a rate.
  return (!left && volume.test(right ?? "")) || (!right && volume.test(left ?? ""));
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
  if (!sameUnit(visible.unit, declared.unit)) return "DIFFERENT_SUBJECT";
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

// A gift beside the terms of a price: "samostatně, bonus do 31. 12.".
const gift = /[,;·|(+]\s*(?:a |\+ ?)?(?:bonus|dárek|dárk)\p{L}*[^,;·|)]*\)?/gu;
// "K objednávce přidáme dárek zdarma." is a sentence about the gift.
const giftSentence =
  /(?:^|(?<=[.!;]))\s*[^.!;]*(?<!\p{L})(?:přidáme|získáte|dostanete|obdržíte)(?!\p{L})[^.!;]*(?:bonus|dárek|dárk)[^.!;]*(?:[.!;]|$)/gu;
export function withoutGift(text) {
  const rest = text.replace(gift, " ").replace(giftSentence, " ").trim();
  return /\p{L}/u.test(rest) ? rest : text;
}

const taxWords = /(?:ceny? )?(?:bez|s|vč\.?|včetně) dph/gu;
/** What a label says besides the tax and the unit. Empty: nothing. */
export function withoutUnits(text) {
  let rest = clean(text).replace(taxWords, " ");
  for (const [, pattern] of counted) rest = rest.replace(pattern, " ");
  return rest.replace(/[\s,.;:()|/·–—-]+/gu, " ").trim();
}
