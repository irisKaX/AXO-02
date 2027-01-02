// The supported ISO profile requires a civil date or a clock time with a
// written offset. Reject finer-than-millisecond precision instead of rounding
// a comparison at the end of an offer.
const iso =
  /^((?!0000)\d{4}-\d{2}-\d{2})(?:T([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.(\d{1,3}))?)?(Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00)))?$/u;

// Every date that an analysis has read. A day that begins or ends later may change
// a verdict, although nothing on the page does. Better one moment too many.
let known = null;
export const forgetDates = (next = new Map()) => (known = next);
const remember = (date) => {
  if (date) known?.set(date.normalized, date);
  return date;
};
export const parseDate = (value) => remember(read(value));
/** The time of the snapshot itself. It limits nothing, so it is not one of the dates. */
export const readClock = (value) => read(value);
/** The first moment after `time` at which some date begins or ends, or null. */
export function nextMoment(time) {
  const now = Date.parse(time);
  if (!Number.isFinite(now)) return null;
  const all = [...(known?.values() ?? [])].flatMap(({ day, ms }) =>
    // An end that falls on the moment of the snapshot still has to end.
    day ? [midnight(ms), midnight(ms + 864e5)] : [ms, ms + 1],
  );
  const next = Math.min(...all.filter((ms) => ms > now));
  return Number.isFinite(next) ? new Date(next).toISOString() : null;
}
// The day key of a date is its midnight in UTC. Prague is one or two hours ahead.
const midnight = (key) => {
  const day = Number(new Date(key).toISOString().slice(0, 10).replaceAll("-", ""));
  return [key - 72e5, key - 36e5].find((ms) => pragueDay(ms) === day) ?? key;
};

function read(value) {
  if (typeof value !== "string") return null;
  const match = iso.exec(value);
  if (!match) return null;
  const [, date, hour, minute, second = "00", fraction = "", zone] = match;
  // Date.parse can roll 31 April into May. Round-trip before applying any
  // offset so a zone change across midnight never hides an impossible date.
  const midnight = Date.parse(date + "T00:00:00.000Z");
  if (!Number.isFinite(midnight) || new Date(midnight).toISOString().slice(0, 10) !== date)
    return null;
  // For a date alone ms is only a sortable day key, never its expiry instant.
  if (!zone) return { normalized: date, day: true, ms: midnight };
  const ms = Date.parse(
    date + "T" + hour + ":" + minute + ":" + second + "." + fraction.padEnd(3, "0") + zone,
  );
  return Number.isFinite(ms) ? { normalized: new Date(ms).toISOString(), day: false, ms } : null;
}

const months =
  "ledna února března dubna května června července srpna září října listopadu prosince".split(" ");
const nominative =
  "leden únor březen duben květen červen červenec srpen září říjen listopad prosinec".split(" ");

// Accept exactly one endpoint. Do not copy a year or month from a neighbouring
// expression, metadata or the timestamp of the snapshot.
export function parseCzechDate(text) {
  if (typeof text !== "string") return null;
  const input = text.trim().normalize("NFC");
  if (/^\d{4}-/u.test(input)) return parseDate(input);
  const match = /^(\d{1,2})\.\s*(?:(\d{1,2})\.\s*|(\p{L}+)\s+)(\d{4})$/u.exec(input);
  if (!match) return null;
  const [, day, numeric, name, year] = match;
  const word = name?.toLocaleLowerCase("cs-CZ");
  const month = numeric ?? String(1 + Math.max(months.indexOf(word), nominative.indexOf(word)));
  return parseDate(year + "-" + month.padStart(2, "0") + "-" + day.padStart(2, "0"));
}

let prague;
export function pragueDay(ms) {
  // A local day can last 23, 24 or 25 hours. Use the zone at the actual
  // instant and ask for parts so locale-dependent ordering cannot affect it.
  try {
    prague ??= new Intl.DateTimeFormat("en", {
      timeZone: "Europe/Prague",
      calendar: "gregory",
      numberingSystem: "latn",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const parts = Object.fromEntries(prague.formatToParts(ms).map((p) => [p.type, p.value]));
    return Number(parts.year) * 10000 + Number(parts.month) * 100 + Number(parts.day);
  } catch {
    // Missing time zone data is not a reason to fall back to the host clock.
    return null;
  }
}

// -1 before, 0 at the instant or anywhere on the stated day, +1 after.
export function compareTime(instant, boundary) {
  if (instant?.day !== false || !Number.isFinite(instant.ms) || !Number.isFinite(boundary?.ms))
    return null;
  if (boundary.day === false) return Math.sign(instant.ms - boundary.ms);
  if (boundary.day !== true || typeof boundary.normalized !== "string") return null;
  const local = pragueDay(instant.ms);
  const day = Number(boundary.normalized.replaceAll("-", ""));
  return Number.isFinite(local) && Number.isFinite(day) ? Math.sign(local - day) : null;
}
