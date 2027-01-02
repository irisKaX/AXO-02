import { compareAxis, conflict } from "./comparison.js";

// Read the same temporal grammar from a visible price note and from an
// Offer's name/description. A failed parse of a time claim is NOT its absence.
const words = [
  "nula",
  "jeden",
  "dva",
  "tři",
  "čtyři",
  "pět",
  "šest",
  "sedm",
  "osm",
  "devět",
  "deset",
  "jedenáct",
  "dvanáct",
  "třináct",
  "čtrnáct",
  "patnáct",
  "šestnáct",
  "sedmnáct",
  "osmnáct",
  "devatenáct",
];
const tens = [
  "",
  "",
  "dvacet",
  "třicet",
  "čtyřicet",
  "padesát",
  "šedesát",
  "sedmdesát",
  "osmdesát",
  "devadesát",
];
const inflected = [
  "",
  "jednoho",
  "dvou",
  "tří",
  "čtyř",
  "pěti",
  "šesti",
  "sedmi",
  "osmi",
  "devíti",
  "deseti",
];

/** A count written in digits or in words, -1 when it is none. */
export function number(text) {
  if (!text) return -1;
  if (/^\d{1,4}$/.test(text)) return Number(text);
  if (/^(?:jedna|jedno|jednu)$/.test(text)) return 1;
  if (text === "dvě") return 2;
  const form = inflected.indexOf(text);
  if (form > 0) return form;
  text = text.replace(/(náct|cet)i$/u, "$1");
  const multiple = tens.indexOf(text);
  return multiple > 1 ? multiple * 10 : words.indexOf(text);
}
function unit(text) {
  if (/^(?:den|dny|dnů|dní|dne|dnech)$/.test(text)) return "D";
  if (/^(?:týden|týdne|týdny|týdnů|týdnu|týdnech)$/.test(text)) return "W";
  if (/^měsíc(?:e|ů|i|ích)?$/.test(text)) return "M";
  if (/^(?:rok|roku|roky|roce|let|léta|letech)$/.test(text)) return "Y";
  return null;
}
function frequency(text) {
  if (text === "denně") return "D";
  if (text === "týdně") return "W";
  if (text === "měsíčně") return "M";
  if (text === "ročně") return "Y";
  return null;
}
// Fixed days and calendar months are distinct. A yearly charge and twelve
// monthly charges are distinct too, even when the benefit lasts one year.
function duration(n, u) {
  if (u === "W") return 7 * n + "D";
  if (u === "Y") return 12 * n + "M";
  return n + u;
}

export function mergePeriods(parts) {
  const values = new Map();
  for (const part of parts) {
    if (part === conflict) return conflict;
    for (const term of part.split("+")) {
      const kind = term.split(":")[0];
      if (values.has(kind) && values.get(kind) !== term) return conflict;
      values.set(kind, term);
    }
  }
  if (values.has("intro") && values.has("duration")) return conflict;
  return [...values.values()].sort().join("+") || null;
}

function qualified(tokens, i) {
  return tokens
    .slice(Math.max(0, i - 3), i)
    .some((token) =>
      /^(?:až|od|do|ne|ani|nikoliv?|mimo|uplynutí|skončení|konci|nejvýše|alespoň|nejméně|maximálně|minimálně|cca|přibližně)$/.test(
        token,
      ),
    );
}

// Distinguish a complete duration from the prefix of a longer, fractional
// or conditional term. Another billing axis may follow in either order.
function completeDuration(tokens, end) {
  const next = tokens[end + 1];
  if (!next || frequency(next) || /^[;:!?)]$/.test(next)) return true;
  if (next === "(") return /^(?:sleva|cena|zvýhodnění)$/u.test(tokens[end + 2]);
  if (next === ",") return !/^(?:a|nebo|až|nejméně|nejvýše)$/u.test(tokens[end + 2]);
  // "… na prvních 6 měsíců v balíčku O2 Spolu" adds a mode, not a condition.
  if (next === "v") return /^(?:balíčku|rámci|o)$/u.test(tokens[end + 2]);
  if (next === "o") return tokens[end + 2] === "2";
  if (next === "za") return number(tokens[end + 2]) >= 0 || !!unit(tokens[end + 2]);
  return /^(?:zdarma|samostatně|pro|při|platí|odměna|včetně)$/u.test(next);
}

// "Zákazníci do 26 let": the age of a person is no time of a price.
const age =
  /(?<!\p{L})(?:zákazn|klient|osob|dět|lid|student|senior|mlad|věk|uživatel)\p{L}* (?:do|od|nad|pod) \d{1,2} let(?!\p{L})/gu;
export function period(text) {
  text = text?.replace(age, " ");
  // A tax note after the interval says nothing about time.
  text = text?.replace(/ (?:cena )?(?:je )?(?:bez|s|vč\.?|včetně) dph(?!\p{L})/gu, "");
  if (!/(?:prvn|měsíc|měsíč|týd|rok|roc|roč|den|dn[íůey]|\blet\b)/u.test(text)) return null;
  if (text.length > 4096) return conflict;
  const tokens = text.match(/\p{L}+|\d+\.?|[\/;:!?(),–-]/gu) ?? [];
  const result = [];
  let otherScope = false;
  for (let i = 0; i < tokens.length; i++) {
    const word = tokens[i],
      prev = tokens[i - 1];
    // Activation, expiry and contract length do not describe the benefit.
    if (word === "od" && /^[1-9]\d{0,2}\.$/u.test(tokens[i + 1]) && tokens[i + 2] === "měsíce") {
      if (otherScope || qualified(tokens, i) || !completeDuration(tokens, i + 2)) return conflict;
      result.push("from:" + parseInt(tokens[i + 1], 10) + "M");
      i += 2;
      continue;
    }
    if (
      word === "platí" &&
      tokens[i + 1] === "na" &&
      ["sleva", "zvýhodnění", "cena"].includes(prev)
    )
      continue;
    if (/^(?:aktivac|platnost|platí|závaz|vázanost|smlouv|registrac)/u.test(word))
      otherScope = true;
    if (/^(?:cen[ay]|slev[au]|zvýhodnění|[;:!?(),–-])$/.test(word)) otherScope = false;
    const billing = frequency(word);
    if (billing && !otherScope) {
      if (qualified(tokens, i)) return conflict;
      result.push("billing:1" + billing);
      continue;
    }
    const first = /^prvn(?:í|ích|ího|ím)$/u.test(word) || word === "1.";
    const after = number(tokens[i + 1]);
    if (first) {
      let end = i + 1;
      let count = 1;
      if (after >= 0) {
        count = after;
        end++;
        const extra = number(tokens[end]);
        if (count >= 20 && count % 10 === 0 && extra > 0 && extra < 10) {
          count += extra;
          end++;
        }
      }
      const u = unit(tokens[end]);
      if (!u) {
        if (
          !otherScope &&
          word !== "1." &&
          (["na", "za", "během", "po", "dobu"].includes(prev) ||
            tokens.slice(i + 1, i + 5).some(unit))
        )
          return conflict;
        continue;
      }
      if (!otherScope) {
        const pluralWithoutCount =
          after < 0 &&
          (word === "prvních" ||
            /^(?:dny|dnů|dní|dnech|týdny|týdnů|týdnech|měsíců|měsících|roky|let|léta|letech)$/.test(
              tokens[end],
            ));
        if (
          count === 0 ||
          pluralWithoutCount ||
          (after < 0 && word === "první" && tokens[end] === "měsíce") ||
          !completeDuration(tokens, end) ||
          qualified(tokens, i) ||
          (prev === "po" && word !== "první")
        )
          return conflict;
        result.push("intro:" + duration(count, u));
      }
      i = end;
      continue;
    }
    const u = unit(word);
    if (otherScope) continue;
    if (!u) {
      // Unsupported forms such as a compound adjective or a non-standard
      // billing interval must not quietly disappear from a declaration.
      if (/^(?:měsíčn|ročn|denn|týdenn)/u.test(word)) return conflict;
      continue;
    }
    const n = number(prev);
    if (n === 0 || qualified(tokens, i)) return conflict;
    const before = n > 0 ? tokens[i - 2] : prev;
    // "/ 30 dní" is the rate of a price that lasts thirty days.
    if (before === "/" && n > 1) {
      if (!completeDuration(tokens, i)) return conflict;
      result.push("duration:" + duration(n, u));
      continue;
    }
    if (["za", "/"].includes(before) && n <= 1) {
      result.push("billing:1" + u);
      continue;
    }
    if (!completeDuration(tokens, i)) return conflict;
    if (["na", "dobu", "během"].includes(before) || (i === 1 && n > 0))
      result.push("duration:" + duration(n > 0 ? n : 1, u));
    else return conflict;
  }
  return mergePeriods(result);
}

export function periodRelation(left, right) {
  // Two offers without a temporal restriction can be matched on other
  // evidence. A one-sided term, hidden proof or failed parse cannot.
  if (left.state === "absent" && right.state === "absent") return "equal";
  const comparison = compareAxis(left, right);
  if (comparison === "different") {
    const axes = (value) =>
      value.normalized
        .split("+")
        .map((v) => (v.startsWith("billing:") ? "billing" : v.replace(/\d+/, "")))
        .join("+");
    if (axes(left) !== axes(right)) return "uncertain";
  }
  return comparison;
}
