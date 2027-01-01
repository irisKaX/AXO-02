import { pragueDay, parseCzechDate, parseDate } from "./dates.js";
import { sentencesOf } from "./sentences.js";
import { offerText } from "./thresholds.js";
import { clean, decimal } from "./values.js";

// The one reader of calendar limits in a sentence. The name of an offer, its
// description, a price specification and an answer on the page use the same
// words, so they have to give the same answer. A limit that looks like a date
// and cannot be read is reported as a problem. It never counts as "no limit".
const names =
  "ledna|února|března|dubna|května|června|července|srpna|září|října|listopadu|prosince|" +
  "leden|únor|březen|duben|květen|červen|červenec|srpen|říjen|listopad|prosinec";
const located = "lednu|únoru|březnu|dubnu|květnu|červnu|červenci|srpnu|říjnu|prosinci";
const day = String.raw`\d{4}-\d{2}-\d{2}(?:t[\d:.]*\d(?:z|[+-]\d{2}:?\d{2})?)?|\d{1,2}\. ?(?:\d{1,2}\.|(?:${names})(?!\p{L}))(?: ?\d{4}(?!\d))?`;
const hour = String.raw`(?:,? (?:od |do |v )?(\d{1,2})[:.](\d{2})(?!\d|\. ?\d)(?: ?(?:hodin|hod\.?|h)(?!\p{L}))?)?`;
const lead = String.raw`(?:v (?:období|termínu|době|čase|rozmezí) )?`;
const until = String.raw`(?:až |nejdéle |nejpozději )?do(?: konce)?(?: dne| data)?`;
const since = String.raw`(?:od|ode|počínaje|začíná|začátek)(?: dne| dnem| data| datem)?`;
const edge = String.raw`(?<![\p{L}\d])`;
const last = String.raw`(?: včetně)?`;
// "od 1. do 30. 4. 2027", "1. 2. – 31. 3. 2027", "od … do …", "od …", "do …".
const range = new RegExp(
  `${edge}${lead}(?:${since} )?(${day}|\\d{1,2}\\.)${hour}(?: ?[–—-] ?| ${until} | až )(${day})${hour}${last}`,
  "gu",
);
const start = new RegExp(`${edge}${lead}${since} (${day})${hour}${last}`, "gu");
const end = new RegExp(`${edge}(?:${until}|končí|konec) (${day})${hour}${last}`, "gu");
const bare = new RegExp(`(?<![\\d.])(?:${day})(?!\\d)`, "gu");
// Anything else between a preposition and a year: "od 1. II. 2027".
const other = new RegExp(
  `${edge}(?:od|do|mezi|po|před|k) [^,;()\u0001]{1,24}?(?<!\\d)20\\d{2}(?!\\d|[.,/-]\\d| ?(?:kč|czk|€|eur|[kmg]b|[kmg]bit)(?!\\p{L}))`,
  "gu",
);
// Words about a calendar without a day. "Do 3 měsíců" and "od 7. měsíce" count
// time of a contract and are no calendar.
const loose = new RegExp(
  `${edge}(?:(?:od|do|v|ve|během|pro|na|konce|začátku) )*(?:(?:${names}|${located}) \\d{4}(?!\\d)|(?:roku|roce|rok) 20\\d{2}(?!\\d)|(?<=(?:od|do|v) )20\\d{2}(?! ?(?:kč|czk|€|eur|\\d)|[\\d,.]\\d)|\\d{1,2}/\\d{1,2}/\\d{2,4}|(?<=(?:od|do) )\\d{1,2}/20\\d{2})` +
    `|${edge}(?:od|do) (?:(?:konce|začátku|poloviny) )?(?:jara|podzimu|zimy|pondělí|úterý|středy|čtvrtka|pátku|soboty|neděle|vánoc|velikonoc|silvestra|prázdnin|zítřka|zítra|dneška|dnešního|příštího|tohoto|nového roku|konce (?:roku|měsíce|týdne)|${names}(?! \\d))(?!\\p{L})`,
  "gu",
);

// "Do neděle 28. 2. 2027": the date says it all.
const weekday =
  /((?:od|do|ode?\s+dne|dne)\s+)(?:ponděl(?:í|ka)|úter(?:ý|ka)|střed[ay]|čtvrt(?:ek|ka)|pát(?:ek|ku)|sobot[ay]|neděl[ei]),?\s+(?=\d{1,2}\.\s?(?:\d|\p{L}))/giu;

/** The day in Prague that an instant belongs to, as YYYY-MM-DD. */
function dayOf(ms) {
  const n = String(pragueDay(ms) ?? "");
  return n.length === 8 ? `${n.slice(0, 4)}-${n.slice(4, 6)}-${n.slice(6)}` : null;
}
/** The first or the last whole day that a boundary allows. */
export function boundaryDay(limit, side) {
  if (!limit) return null;
  if (limit.day) return limit.normalized;
  // Midnight that ends an interval belongs to the day before.
  const before = side === "end" ? dayOf(limit.ms - 1) : null;
  const own = dayOf(limit.ms);
  return before && before !== own ? before : own;
}

function point(text, side, clock, borrowed = "") {
  const source = text + borrowed;
  const parsed = /^\d{4}-/u.test(source) ? parseDate(source.toUpperCase()) : parseCzechDate(source);
  if (!parsed) {
    const yearless = /^\d{1,2}\. ?(?:\d{1,2}\.|\p{L}+)?$/u.test(source);
    return { text: source, problem: yearless ? "MISSING_YEAR" : "INVALID_DATE" };
  }
  const limit = { ...parsed, text: source };
  const [h, m] = clock;
  if (h === undefined) return limit;
  if (!parsed.day || Number(h) > 24 || Number(m) > 59 || (h === "24" && m !== "00"))
    return { ...limit, problem: "INVALID_DATE" };
  // The whole day, written out. Any other hour leaves that one day open.
  const whole =
    side === "start" ? Number(h) + Number(m) === 0 : /^(?:23:59|24:00)$/u.test(`${h}:${m}`);
  return whole ? limit : { ...limit, partial: true };
}
// What a range leaves out in its first half is written in the second one.
function borrow(first, second) {
  if (/^\d{4}-/u.test(first) || /\d{4}$/u.test(first)) return "";
  const full = /^\d{1,2}\.( ?(?:\d{1,2}\.|\p{L}+))( ?\d{4})?$/u.exec(second);
  if (!full) return "";
  return /^\d{1,2}\.$/u.test(first) ? full[1] + (full[2] ?? "") : (full[2] ?? "");
}

/** Every calendar expression of a text in order: { index, length, start, end }. */
export function calendarIn(value) {
  const text = clean(value);
  const found = [];
  let rest = text;
  const take = (pattern, read) => {
    rest = rest.replace(pattern, (...args) => {
      const groups = args.slice(
        1,
        args.findIndex((x) => typeof x === "number"),
      );
      const index = args.find((x) => typeof x === "number");
      const entry = read(groups, args[0]);
      if (!entry) return args[0];
      found.push({ index, length: args[0].length, text: args[0], ...entry });
      return "\u0001".repeat(args[0].length);
    });
  };
  if (text.length > 4096 || !/\d|(?:^|\s)(?:od|do)\s/u.test(text)) return { text, found };
  take(range, ([a, h, m, b, h2, m2]) => ({
    start: point(a, "start", [h, m], borrow(a, b)),
    end: point(b, "end", [h2, m2]),
  }));
  take(start, ([a, h, m]) => ({ start: point(a, "start", [h, m]) }));
  take(end, ([a, h, m]) => ({ end: point(a, "end", [h, m]) }));
  take(loose, (groups, text) => ({ bare: !/^(?:od|do) /u.test(text), problem: "UNREADABLE_DATE" }));
  const unread = (groups, text) =>
    /\d{4}/u.test(text) ? { bare: true, problem: "UNREADABLE_DATE" } : null;
  take(other, unread);
  take(bare, unread);
  return { text, found: found.sort((a, b) => a.index - b.index) };
}

// The nearest word in front of a limit says what it limits. "Cena služby platí"
// is about the price, "cena při aktivaci" about the time of the activation.
const subject = String.raw`(?<activation>aktiv\p{L}*|objedn\p{L}*|sjedn\p{L}*|uzavř\p{L}*|nákup\p{L}*|(?:za)?koup\p{L}*|poří[dz]\p{L}*|registr\p{L}*|přihl\p{L}*|převod\p{L}*)|(?<price>cen(?:a|y|u|ou|ě)|sazb\p{L}*|částk\p{L}*|paušál\p{L}*)|(?<offer>nabídk\p{L}*|akce|akci|akcí|kampa\p{L}*)|(?<availability>dostupn\p{L}*|k dispozici|prodej\p{L}*|provoz\p{L}*|spuštěn\p{L}*|vysíl\p{L}*|služb\p{L}*)|(?<benefit>čerp\p{L}*|uplatn\p{L}*|využ\p{L}*|výhod\p{L}*|slev\p{L}*|úspor\p{L}*|ušetř\p{L}*)|(?<contract>závaz\p{L}*|smlouv\p{L}*|vázan\p{L}*)|(?<gift>bonus\p{L}*|dár\p{L}*|zdarma|poukaz\p{L}*|soutěž\p{L}*)`;
const subjects = new RegExp(`(?<!\\p{L})(?:${subject})(?!\\p{L})`, "gu");
// A clause with a verb of its own is complete. What follows its conjunction has
// its own subject: "Cena je stálá a bonus získáte do 4. 1." limits the bonus,
// "cena a bonus platí do 4. 1." limits both.
const predicate =
  /(?<!\p{L})(?:je|jsou|bude|budou|zůst\p{L}+|plat(?:í|it)|činí|stojí|\p{L}{3,}(?:áte|íte|ete|eme|íme))(?!\p{L})/u;
const conjunction = / (?:a|ale|avšak|zatímco|přičemž|ovšem) /gu;
function lastClause(text) {
  for (const m of [...text.matchAll(conjunction)].reverse()) {
    const next = text.slice(m.index + m[0].length);
    if (predicate.test(text.slice(0, m.index)) && next.search(subjects) >= 0) return next;
  }
  return text;
}
// "Do 4. 1. získáte k ceně bonus": what one receives is the gift.
const receiving = /(?<!\p{L})(?:získ|dostan|obdrž|daruj|přidá)\p{L}*/u;
function meaning(before, after) {
  const read = (text) =>
    [...text.matchAll(subjects)].map((m) => Object.entries(m.groups).find(([, v]) => v)[0]);
  const clause = lastClause(before);
  const ahead = read(clause);
  const behind = read(after);
  const own = ahead.length ? clause : after;
  if (receiving.test(own) && (ahead.length ? ahead : behind).includes("gift")) return "gift";
  const strong = ahead.filter((x) => ["activation", "price", "offer"].includes(x));
  return strong.at(-1) ?? ahead.at(-1) ?? behind[0] ?? null;
}
const negated =
  /(?<!\p{L})(?:(?:neplat\p{L}*|není|nelze|nebude)(?!\p{L})|(?:ne|nikoli|kromě|mimo|vyjma|výjimkou)(?: (?:v |pro )?(?:období|termínu|doby|dobu|dny|dnů))? *$)/u;
const about =
  /(?<!\p{L})(?:plat\p{L}*|neplat\p{L}*|cen(?:a|y|u|ou|ě)|nabídk\p{L}*|akc[ei]|účinn\p{L}*|aktiv\p{L}*|objedn\p{L}*)(?!\p{L})/u;
// "Od 1. 2. už cena neplatí": the day ends the price instead of starting it.
const ended =
  /(?<!\p{L})(?:neplat\p{L}*|(?:s|u)?končí|skončila?|zaniká|(?:přestan|přestáv)\p{L}* platit|(?:není|nebude|nejsou|nebudou) (?:\p{L}+ ){0,4}(?:platn|dostupn|v platnosti|k dispozici)\p{L}*|(?:platn|dostupn)\p{L}* (?:již |už )?(?:není|nebude|nejsou|nebudou)|(?:nelze|nemůžete|nejde) (?:\p{L}+ )?(?:získ|objedn|sjedn|pořídit|koupit|uplatnit)\p{L}*|nenab\p{L}*|nezísk\p{L}*|pozbýv\p{L}*|zruš\p{L}*|ruší)(?!\p{L})/u;
// The date of a document is no limit of a price.
const document =
  /(?:vydan\p{L}*|vydán\p{L}*|aktualizov\p{L}*|aktualizace|ze dne|zveřejněn\p{L}*|stav k)[^\p{L}]*$/u;
const amounts =
  /(?<![\d.,])(\d{1,3}(?: \d{3})+|\d+)(?:,(\d{1,2}|[-–]))? ?(?:kč|czk|€|eur)(?!\p{L})/gu;
const boundary = /[;()!?]|,(?= )|\.(?= |$)| [–—-] | (?=(?:poté|potom|pak|následně)(?!\p{L}))/gu;

// "Od 1. 1. do 31. 1. nebo od 1. 3. do 31. 3.": one price with two intervals. It
// applies in either of them. Only words that join, and no other price or verb of
// change behind the last interval, prove it. Anything else stays two statements.
const joint =
  /^(?<stop>[\s,;.]*)(?:(?:a|i|či|nebo|anebo|dále|znovu|opět|také|poté|potom|pak|v|cena|platí|bude|platit|období|termínu)(?=[\s,]|$)[\s,]*)*$/u;
const quiet = /^(?:\s*včetně)?\s*(?:[.;,)!]|$)/u;
function alternatives(text, limits) {
  const found = [];
  for (const [k, l] of limits.entries()) {
    const next = limits[k + 1];
    const last = found.at(-1);
    const between = last && text.slice(last.to, l.from);
    const closed = (x) => x.intervals.every((i) => i.start && i.end);
    const [b] = l.intervals;
    const before = (x, y) =>
      x.end && y.start && boundaryDay(y.start, "start") > boundaryDay(x.end, "end");
    const apart =
      !!last &&
      !last.problem &&
      !l.problem &&
      last.intervals.every((x) => before(x, b) || (before(b, x) && closed(l)));
    const joins =
      apart &&
      joint.test(between) &&
      (!/[.;]/u.test(between) || (closed(last) && closed(l))) &&
      last.meaning === l.meaning &&
      (quiet.test(text.slice(l.to)) || (next && joint.test(text.slice(l.to, next.from))));
    if (joins) {
      last.intervals.push(b);
      // Whatever order the sentence uses, the first one starts first.
      last.intervals.sort((x, y) => (!x.start || before(x, y) ? -1 : 1));
      last.start = last.intervals[0].start;
      last.end = last.intervals.at(-1).end;
      last.amounts = [...new Set([...last.amounts, ...l.amounts])];
      last.text = text.slice(last.from, l.to);
      last.to = l.to;
    } else found.push({ ...l, intervals: [...l.intervals] });
  }
  return found;
}

// Markup inside a description: every block is a sentence of its own.
const plain = (text) =>
  /<\/?[a-z][^>]*>/iu.test(text)
    ? text
        .replace(/<\/?(?:p|div|li|ul|ol|h[1-6]|br|tr|td|table)\b[^>]*>/giu, " ; ")
        .replace(/<[^>]+>/gu, " ")
    : text;

const glue =
  /(?:[,:]? ?(?<!\p{L})(?:a |která |který |je |s )?(?:plat(?:í|nost|nosti|ná|né|ný|it)|účinn\p{L}*)(?: (?:pouze|jen))?(?: (?:v|na))?:?) ?$/iu;

/**
 * Read one text. `rest` is the text without its calendar limits, for readers of
 * other terms. Each limit: { meaning, start, end, problem, amounts, text }.
 */
export function statedValidity(source) {
  if (typeof source !== "string") return { rest: source, limits: [] };
  const value = plain(source);
  const spoken = value.replace(weekday, "$1");
  const { text, found } = calendarIn(spoken);
  if (!found.length) return { rest: value, limits: [] };
  // Two codes may differ in their case only, so what stays keeps its letters.
  const same = spoken.normalize("NFC").replace(/\s+/gu, " ").trim();
  const kept = same.length === text.length ? same : text;
  // Dates hold dots and dashes of their own. Cut the sentence without them.
  let masked = text;
  for (const f of found)
    masked =
      masked.slice(0, f.index) + "\u0001".repeat(f.length) + masked.slice(f.index + f.length);
  const cuts = [...masked.matchAll(boundary)].map((m) => [m.index, m.index + m[0].length]);
  const parts = [];
  let from = 0;
  for (const [a, b] of [...cuts, [masked.length, masked.length]]) {
    parts.push({ from, to: a });
    from = b;
  }
  const words = (a, b) => masked.slice(a, b).replaceAll("\u0001", " ");
  const limits = [];
  let previous = null;
  for (const f of found) {
    const at = parts.findIndex((p) => p.from <= f.index && f.index < Math.max(p.to, p.from + 1));
    const own = parts[at] ?? { from: 0, to: masked.length };
    const before = words(own.from, f.index),
      after = words(f.index + f.length, own.to);
    if (f.bare && document.test(before)) continue;
    const silent = !/\p{L}{3}|\d/u.test((before + after).replace(/plat\p{L}*|včetně/gu, " "));
    // "Od 1. 2. 2027, 299 Kč": the words of such a limit follow it.
    const whole =
      before +
      " | " +
      after +
      (silent && parts[at + 1] ? words(parts[at + 1].from, parts[at + 1].to) : "");
    // "Nejrychlejší síť roku 2025" mentions a time and limits nothing.
    if (f.bare && !silent && !about.test(before + " | " + after)) continue;
    const sense = meaning(before, after) ?? (silent && previous ? previous : "price");
    previous = sense;
    limits.push({
      meaning: sense,
      start: f.start,
      end: f.end,
      intervals: [{ start: f.start, end: f.end }],
      problem:
        negated.test(before) || (f.start && ended.test(after))
          ? "UNSUPPORTED_CONDITION"
          : (f.problem ?? f.start?.problem ?? f.end?.problem),
      // What one has to spend is no price that a date could belong to.
      amounts: [...offerText(whole).matchAll(amounts)].map((m) =>
        decimal(m[1].replaceAll(" ", "") + (/^\d+$/u.test(m[2] ?? "") ? "." + m[2] : "")),
      ),
      text: f.text,
      from: f.index,
      to: f.index + f.length,
    });
  }
  const joined = alternatives(text, limits);
  let rest = "",
    position = 0;
  for (const f of found) {
    rest += kept.slice(position, f.index).replace(/\s+$/u, " ").replace(glue, " ");
    position = f.index + f.length;
  }
  rest = (rest + kept.slice(position))
    .replace(/\(\s*(?:cena|nabídka|akce)?\s*\)/gu, " ")
    .replace(/\s+/gu, " ")
    .replace(/(?: [–—-]| ?[,;:])+ ?$/u, "")
    .replace(/ ([,.;)])/gu, "$1")
    .trim();
  return { rest, limits: joined };
}

/** A description without its remarks about a gift: "Bonus získáte na kartu." and
 * "… a bonus získáte." say nothing about the price of the offer. A remark that
 * names the price of the offer itself stays. */
export function withoutGifts(value, price) {
  if (typeof value !== "string") return value;
  const about = (text) => [...clean(text).matchAll(subjects)].map((m) => m.groups);
  // "Nabídka platí jen s dárkovým poukazem LIPA5": a voucher that one brings is no gift.
  const remark = (text) => {
    const words = about(offerText(text));
    if (!words.some((g) => g.gift)) return false;
    if (words.some((g) => g.price) && !receiving.test(clean(text))) return false;
    return ![...clean(text).matchAll(amounts)].some(
      (m) => decimal(m[1].replaceAll(" ", "")) === price,
    );
  };
  const kept = [];
  // "Cena a bonus platí do 4. 1.": the gift stands beside the price, not in it.
  const beside = /((?:^|\s)cena) (?:a|i) (?:bonus|dárek)(?=\s|[.,;]|$)/giu;
  for (const { text } of sentencesOf(value.replace(beside, "$1"))) {
    const sentence = text.trim();
    const clause = lastClause(clean(sentence));
    const whole = clause === clean(sentence);
    if (!remark(whole ? sentence : clause)) kept.push(sentence);
    else if (!whole)
      kept.push(clean(sentence).slice(0, -clause.length).replace(conjunctionEnd, "") + ".");
  }
  return kept.join(" ");
}
const conjunctionEnd = / (?:a|ale|avšak|zatímco|přičemž|ovšem) $/u;

/** A text without its calendar days. */
export function undated(value) {
  const { text, found } = calendarIn(value);
  if (!found.length) return String(value ?? "");
  // Two codes may differ in their case only, so what stays keeps its letters.
  const kept = String(value).normalize("NFC").replace(/\s+/gu, " ").trim();
  let rest = kept.length === text.length ? kept : text;
  for (const f of found.toReversed())
    if (f.start || f.end) rest = rest.slice(0, f.index) + " " + rest.slice(f.index + f.length);
  return rest;
}
