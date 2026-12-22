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

// Bind scope to the particular count, not to the whole sentence. "110
// kanálů, z toho 25 v HD" must not lend "HD" to the 110. A combination
// such as children's HD channels supplies neither standalone subtotal.
function channelScope(modifier, suffix, prefix = "", hint) {
  const scopes = new Set();
  if (hint?.startsWith("channels.") && hint !== "channels.total") scopes.add(hint);
  if (modifier?.startsWith("sport")) scopes.add("channels.sports");
  if (modifier?.startsWith("dětsk")) scopes.add("channels.children");
  if (modifier === "hd" || modifier === "4k") scopes.add("channels." + modifier);

  const before = /(?:^|\s)(?:(?:ve? )?(hd|4k)|pro děti)\s*:?\s*$/u.exec(prefix);
  if (before) scopes.add(before[1] ? "channels." + before[1] : "channels.children");
  const after = suffix.trimStart();
  const format = /^(?:ve? )?(?:(?:rozlišení|formátu|kvalitě) )?(hd|4k)\b/u.exec(after);
  if (format) {
    if (/^ (?:pro |ve? )/u.test(after.slice(format[0].length))) return "channels.unknown";
    scopes.add("channels." + format[1]);
  } else if (/^pro děti(?!\p{L})/u.test(after)) {
    if (/^pro děti ve? /u.test(after)) return "channels.unknown";
    scopes.add("channels.children");
  } else if (/^(?:ve? |pro |z toho v|sportovní|dětsk)/u.test(after)) return "channels.unknown";
  if (scopes.size > 1 || (!scopes.size && /(?:z toho|z nich|včetně)\s*$/u.test(prefix)))
    return "channels.unknown";
  return scopes.values().next().value ?? "channels.total";
}

export function propertyKey(name) {
  const label = clean(name).replace(/:$/u, "").trim();
  const channel =
    /^(?:celkový )?(?:počet )?(?:(sportovní(?:ch)?|dětských|dětské|hd|4k) )?(?:(?:televizních|televizní|tv) )?(?:kanálů|kanály|stanic|stanice)( .*)?$/u.exec(
      label,
    );
  if (channel) return channelScope(channel[1], channel[2] ?? "");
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
  /((?:až|od|do|více než|nejméně|přes|maximálně|minimálně|alespoň|aspoň)\s+)?(\d+(?:[.,]\d+)?)(?:\+?\s*(?:(sportovní(?:ch)?|dětských|dětské|hd|(?<!\d)4k)\s*)?(?:(?:tv|televizní(?:ch)?)\s*)?(kanál(?:ů|y)?|stanic(?:e)?)|\s*(mb\/s|gb\/s|mbit\/s|gbit\/s|mbyte\/s|gbyte\/s|mbps|gbps|gb|mb|kč|czk|eur|€))(?![\p{L}\d])/giu;
function dimension(word, phrase, hint) {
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
    const [, bound, amount, modifier, channel, unit] = match;
    const key = channel
      ? channelScope(modifier, after, before, hint)
      : dimension(unit, phrase, hint);
    let qualifier = bound?.trim() ?? "exact";
    if (channel) {
      if (
        ["alespoň", "aspoň", "minimálně", "nejméně"].includes(qualifier) ||
        /(?:^|\s)(?:min\.|minimum|≥)\s*$/u.test(before) ||
        /^\s+a (?:více|víc)(?!\p{L})/u.test(after)
      )
        qualifier = "at-least";
      if (
        match[0].includes("+") ||
        key === "channels.unknown" ||
        /(?:[><≤]|cca\.?|zhruba|přibližně|kolem|téměř)\s*$/u.test(before)
      )
        qualifier = "ambiguous";
    }
    if (
      out[0]?.key === "activation.interval" ||
      /původně|dříve|v minulosti/u.test(input) ||
      /\d\s*[-–—]\s*$|\d\s+$|[\p{L}\d.,]$/u.test(before)
    )
      qualifier = "ambiguous";
    out.push({ key, normalized: decimal(amount), unit: unitKey(channel ?? unit), qualifier });
  }
  return out;
}

// A labelled channel field can state a total and one or more subtotals.
// Keep all of them with the same source evidence, even if the field's label
// itself says only "Počet kanálů".
export function channelReadings(key, value) {
  if (!key?.startsWith("channels.")) return [];
  return quantities(value, key).filter((fact) => fact.key.startsWith("channels."));
}

export function typedValue(key, value, unit) {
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
          qualifier: key === "channels.unknown" ? "ambiguous" : "exact",
        };
  if (key.startsWith("speed.") || key.startsWith("data."))
    return normalized === null || !unit
      ? null
      : { key, normalized, unit: unitKey(unit), qualifier: "exact" };
  if (!key.startsWith("property:")) return null;
  return { key, normalized: normalized ?? clean(value), unit: unitKey(unit), qualifier: "exact" };
}
