import { measurementLabel, measurementScope, unverifiableScope } from "./scopes.js";
import { parseCzechDate } from "./dates.js";
// Conservative Czech vocabulary. A property key represents a dimension,
// not a particular tariff. Unknown labels can still be paired literally.
// The same labels are read by many rules. Kept only within one analysis.
const cleaned = new Map();
export const forgetText = () => cleaned.clear();
export function clean(value) {
  const text = String(value ?? "");
  let result = cleaned.get(text);
  if (result === undefined) {
    result = text
      .normalize("NFC")
      .toLocaleLowerCase("cs-CZ")
      .replaceAll("o₂", "o2")
      .replace(/\s+/gu, " ")
      .trim();
    if (cleaned.size < 20000) cleaned.set(text, result);
  }
  return result;
}

export function nameKey(value) {
  return clean(value)
    .replace(/\s+(?:s|\+)\s+/gu, " + ")
    .replace(/^tarif\s+/u, "");
}

// Use the full family and variant, with an optional generic type word.
export const productKey = (name) => nameKey(name).replace(/ tarif /gu, " ");

export function decimal(value) {
  const match = /^([+−-]?)(\d+)(?:[.,](\d+))?$/u.exec(
    String(value).replace(/[\u00a0\u202f]/gu, ""),
  );
  if (!match) return null;
  const fraction = match[3]?.replace(/0+$/u, "");
  const number = match[2].replace(/^0+(?=\d)/u, "") + (fraction ? "." + fraction : "");
  return (match[1] && match[1] !== "+" && number !== "0" ? "-" : "") + number;
}

export function propertyKey(name) {
  const label = clean(name).replace(/:$/u, "").trim();
  return label ? (measurementLabel(label) ?? "property:" + label) : null;
}

// Mb/s is a bit rate, MB/s a byte rate. Preserve that distinction before
// case-folding. No implicit factors for decimal/binary prefixes.
function retainBytes(value) {
  return String(value ?? "").replace(/([mMgG])B(?:\/s|ps)\b/gu, "$1byte/s");
}
const numeric =
  /(?<!\d)((?:až|od|do|více než|nejméně|přes|maximálně|minimálně|alespoň|aspoň)\s+)?(\d+(?:[.,]\d+)?)(?:\+?\s*(?:((?<!\d)4k|[\p{L}]{1,32}(?:\s+[\p{L}]{1,32}){0,2})\s+)?(kanál(?:ů|y)?|stanic(?:e)?)|\s*(mb\/s|gb\/s|mbit\/s|gbit\/s|mbyte\/s|gbyte\/s|mbps|gbps|gb|mb|kč|czk|eur|€))(?![\p{L}\d])/giu;
function unitKey(word) {
  const u = clean(retainBytes(word));
  if (/kanál|stanic/u.test(u)) return "count";
  if (["kč", "czk"].includes(u)) return "CZK";
  if (["eur", "€"].includes(u)) return "EUR";
  return u.replace(/(?:bit\/s|bps)$/u, "b/s");
}

// Activation, contract length and Offer validity are separate dimensions.
// Only compare full endpoints written by the source, without borrowing a
// month/year from another clause or looking at today's date.
function date(text) {
  const parsed = parseCzechDate(text);
  return parsed?.day ? parsed.normalized : null;
}
function activation(input) {
  if (!/aktivac[ei] (?:od|v období od) /u.test(input)) return [];
  const match = /aktivac[ei] (?:v období )?od (.{1,24}?) do (.{1,24}?)[.!]?$/u.exec(input);
  const start = match && date(match[1]),
    end = match && date(match[2]);
  const ok = start && end && start <= end && !/dříve|původně|v minulosti/u.test(input);
  return [
    {
      key: "activation.interval",
      unit: "date",
      normalized: ok ? start + "/" + end : null,
      qualifier: ok ? "exact" : "ambiguous",
    },
  ];
}

// Bind a shared unit to both endpoints only for a complete interval.
// Decimal strings stay exact. Reject backwards or chained ranges.
function lowerEndpoint(before, bound) {
  const pattern =
    bound === "do"
      ? /(?:^|[ (])od (\d{1,12}) $/u
      : bound === "až"
        ? /(?:^|[ (])(\d{1,12}) $/u
        : !bound
          ? /(?:^|[ (])(\d{1,12}) ?[-–—] ?$/u
          : null;
  const match = pattern?.exec(before);
  if (!match) return null;
  return { low: decimal(match[1]), length: match[0].trimStart().length };
}

// A phrase must carry the dimension with it. Never take the first number
// of a paragraph as the requested property.
export function quantities(text, hint, subject) {
  if (String(text).length > 4096) return [];
  let input = clean(retainBytes(text));
  // A verified, complete name at the start is the grammatical subject,
  // not a condition. Never remove arbitrary words before the number.
  if (typeof subject === "string" && subject.length <= 512) {
    const name = clean(retainBytes(subject));
    if (name && input.startsWith(name) && /[ :]/u.test(input[name.length]))
      input = input.slice(name.length).replace(/^[ :]+(?:[–—-] )?/u, "");
  }
  const out = activation(input);
  for (const match of input.matchAll(numeric)) {
    if (out.length >= 32) return [];
    let before = input.slice(Math.max(0, match.index - 45), match.index);
    const [, bound, amount, , channel, unit] = match;
    const family = channel
      ? "channels"
      : /\/s|bps/u.test(unit)
        ? "speed"
        : /^(?:gb|mb)$/u.test(unit)
          ? "data"
          : null;
    const range = family && lowerEndpoint(before, bound?.trim());
    let normalized = decimal(amount);
    let { key, qualifier } = family
      ? measurementScope(family, input, match, hint, range?.length)
      : { key: "price", qualifier: bound?.trim() ?? "exact" };
    if (range) {
      before = before.slice(0, -range.length);
      const high = normalized;
      normalized = range.low + "–" + high;
      qualifier =
        qualifier !== "ambiguous" && /^\d{1,12}$/u.test(high) && Number(range.low) <= Number(high)
          ? "range"
          : "ambiguous";
    }
    if (
      out[0]?.key === "activation.interval" ||
      /původně|dříve|v minulosti/u.test(input) ||
      (family === "data" && /\+\s*$/u.test(before)) ||
      /\d\s*[-–—]\s*$|\d\s+$|[\p{L}\d.,]$/u.test(before)
    )
      qualifier = "ambiguous";
    out.push({ key, normalized, unit: unitKey(channel ?? unit), qualifier });
  }
  return out;
}

// A labelled channel field can state a total and one or more subtotals.
// Keep all of them with the same source evidence, even if the field's label
// itself says only "Počet kanálů".
export function channelReadings(key, value, subject, unit) {
  if (!key?.startsWith("channels.")) return [];
  const text =
    typeof unit === "string" && /kanál|stanic/iu.test(unit) && decimal(value) !== null
      ? value + " " + unit
      : value;
  return quantities(text, key, subject).filter((fact) => fact.key.startsWith("channels."));
}

export function typedValue(key, value, unit) {
  if (!key) return null;
  const matches = quantities(value, key).filter((x) => x.key === key);
  if (matches.length === 1) return matches[0];
  const normalized = decimal(value);
  if (matches.length || value == null || !clean(value)) return null;
  if (key.startsWith("channels."))
    return normalized == null
      ? null
      : {
          key,
          normalized,
          unit: unit ? unitKey(unit) : "count",
          qualifier: unverifiableScope(key) ? "ambiguous" : "exact",
        };
  if (key.startsWith("speed.") || key.startsWith("data."))
    return normalized === null || !unit
      ? null
      : {
          key,
          normalized,
          unit: unitKey(unit),
          qualifier: unverifiableScope(key) ? "ambiguous" : "exact",
        };
  if (!key.startsWith("property:")) return null;
  return { key, normalized: normalized ?? clean(value), unit: unitKey(unit), qualifier: "exact" };
}
