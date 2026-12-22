// Conservative Czech vocabulary. A property key represents a dimension,
// not a particular tariff. Unknown labels can still be paired literally.
export function clean(value) {
  return String(value ?? "")
    .normalize("NFC")
    .toLocaleLowerCase("cs-CZ")
    .replaceAll("o₂", "o2")
    .replace(/\s+/gu, " ")
    .trim();
}

export function nameKey(value) {
  return clean(value)
    .replace(/\s+(?:s|\+)\s+/gu, " + ")
    .replace(/^tarif\s+/u, "");
}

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
  if (/kanál|stanic/u.test(label)) {
    if (/sport/u.test(label)) return "channels.sports";
    if (/\bhd\b/u.test(label)) return "channels.hd";
    if (
      /^(?:celkový )?(?:počet )?(?:(?:televizních|televizní|tv) )?(?:kanálů|kanály|stanic|stanice)$/u.test(
        label,
      )
    )
      return "channels.total";
  }
  if (/(?:download|stahování)/u.test(label)) return "speed.down";
  if (/(?:upload|odesílání|nahrávání)/u.test(label)) return "speed.up";
  if (/^(?:objem |limit )?(?:dat|data|mobilní data)(?: v (?:čr|eu|roamingu))?$/u.test(label))
    return /eu|roaming/u.test(label) ? "data.roaming" : "data.domestic";
  return label ? "property:" + label : null;
}

// Mb/s is a bit rate, MB/s a byte rate. Preserve that distinction before
// case-folding. No implicit factors for decimal/binary prefixes.
function retainBytes(value) {
  return String(value ?? "").replace(/([mMgG])B(?:\/s|ps)\b/gu, "$1byte/s");
}
const numeric =
  /((?:až|od|do|více než|nejméně|přes|maximálně|minimálně)\s+)?(\d+(?:[.,]\d+)?)\s*(?:(sportovní(?:ch)?|hd|tv|televizní(?:ch)?)\s*)?(kanál(?:ů|y)?|stanic(?:e)?|mb\/s|gb\/s|mbit\/s|gbit\/s|mbyte\/s|gbyte\/s|mbps|gbps|gb|mb|kč|czk|eur|€)(?![\p{L}\d])/giu;
function dimension(word, variant, phrase, hint) {
  if (/kanál|stanic/u.test(word))
    return variant?.startsWith("sport")
      ? "channels.sports"
      : variant === "hd"
        ? "channels.hd"
        : "channels.total";
  if (/\/s|bps/u.test(word)) {
    if (/upload|odesílání|nahrávání/u.test(phrase)) return "speed.up";
    if (/download|stahování/u.test(phrase)) return "speed.down";
    return hint?.startsWith("speed.") ? hint : "speed.unknown";
  }
  if (/^(?:gb|mb)$/u.test(word)) {
    if (/roaming|v eu\b/u.test(phrase)) return "data.roaming";
    return hint?.startsWith("data.") ? hint : "data.domestic";
  }
  return "price";
}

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
const months =
  "ledna února března dubna května června července srpna září října listopadu prosince".split(" ");
function date(text) {
  const match = /^(\d{1,2})\.\s*(?:(\d{1,2})\.|(\p{L}+)\s)\s*((?:19|20)\d{2})$/u.exec(text);
  if (!match) return null;
  const month = Number(match[2] ?? months.indexOf(match[3]) + 1);
  const day = Number(match[1]),
    year = Number(match[4]);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [0, 31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > days[month]) return null;
  return [year, String(month).padStart(2, "0"), String(day).padStart(2, "0")].join("-");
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

// A phrase must carry the dimension with it. Never take the first number
// of a paragraph as the requested property.
export function quantities(text, hint) {
  if (String(text).length > 4096) return [];
  const input = clean(retainBytes(text));
  const out = activation(input);
  for (const match of input.matchAll(numeric)) {
    if (out.length >= 32) return [];
    const before = input.slice(Math.max(0, match.index - 45), match.index);
    const after = input.slice(match.index + match[0].length, match.index + match[0].length + 35);
    const phrase = before.split(/[,;.!?]/u).at(-1) + " " + after.split(/[,;.!?]/u)[0];
    const key = dimension(match[4], match[3], phrase, hint);
    let qualifier = match[1]?.trim() ?? "exact";
    if (
      out[0]?.key === "activation.interval" ||
      /původně|dříve|v minulosti/u.test(input) ||
      /\d\s*[-–—]\s*$|\d\s+$|[\p{L}\d.,]$/u.test(before) ||
      (key === "channels.total" && /^\s+(?:ve\s+)?(?:hd|sportovní)/u.test(after))
    )
      qualifier = "ambiguous";
    out.push({ key, normalized: decimal(match[2]), unit: unitKey(match[4]), qualifier });
  }
  return out;
}

export function typedValue(key, value, unit) {
  const matches = quantities(value, key).filter((x) => x.key === key);
  if (matches.length === 1) return matches[0];
  const normalized = decimal(value);
  if (matches.length || value == null || !clean(value)) return null;
  if (key.startsWith("channels."))
    return normalized == null
      ? null
      : { key, normalized, unit: unit ? unitKey(unit) : "count", qualifier: "exact" };
  if (key.startsWith("speed.") || key.startsWith("data."))
    return normalized === null || !unit
      ? null
      : { key, normalized, unit: unitKey(unit), qualifier: "exact" };
  if (!key.startsWith("property:")) return null;
  return { key, normalized: normalized ?? clean(value), unit: unitKey(unit), qualifier: "exact" };
}
