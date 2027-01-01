import { compareTime } from "./dates.js";
import { boundaryDay } from "./stated-validity.js";

// The one place that decides whether a stated price applies at the time of the
// snapshot. A declaration, its specification and an answer on the page hand over
// the same kind of claims:
//   { about, intervals: [{ start, end }], problem, stated }
// The intervals of one claim are alternatives. Different claims restrict the
// price independently, so all of them have to hold. `stated` marks a claim read
// from a sentence.

/** Limits of the price itself. The other ones say nothing certain about it. */
export const ownTime = new Set(["price", "offer"]);
export const outside = {
  activation: "OUTSIDE_ACTIVATION",
  availability: "OUTSIDE_AVAILABILITY",
  benefit: "OUTSIDE_BENEFIT",
};

// -1 before, 0 inside, 1 after an interval. null when it cannot be decided.
export function position(now, { start, end }) {
  for (const [side, limit] of [
    ["start", start],
    ["end", end],
  ]) {
    if (!limit) continue;
    const at = compareTime(now, limit);
    if (at === null || (at === 0 && limit.partial)) return null;
    if (side === "start" ? at < 0 : at > 0) return at;
  }
  return 0;
}
/** The same for a claim. In a gap between two intervals the next one is ahead. */
export function placed(now, claim) {
  const all = claim.intervals.map((i) => position(now, i));
  if (all.includes(0)) return 0;
  return all.includes(null) ? null : Math.min(...all);
}

// An edge as a day, with the instant when the source states one. "23:59:59" and
// the midnight after it are the same end. A bare day and an hour that nobody can
// verify keep the day only.
const endOfDay = Number.MAX_SAFE_INTEGER;
function edgeOf(limit, side) {
  const day = boundaryDay(limit, side);
  if (!day) return null;
  if (limit.day || limit.partial) return { day, ms: null };
  const last = side === "end" && boundaryDay({ ...limit, ms: limit.ms + 1001 }, "end") !== day;
  return { day, ms: last ? endOfDay : limit.ms };
}
const sameEdge = (a, b) => a.day === b.day && (a.ms === null || b.ms === null || a.ms === b.ms);
const beyond = (start, end) =>
  start.day === end.day
    ? start.ms !== null && end.ms !== null && start.ms > end.ms
    : start.day > end.day;
const later = (a, b) =>
  a.day === b.day ? (a.ms ?? -Infinity) > (b.ms ?? -Infinity) : a.day > b.day;
const sooner = (a, b) =>
  a.day === b.day ? (a.ms ?? Infinity) < (b.ms ?? Infinity) : a.day < b.day;

/** Two sources name different days or hours, or leave no common time at all. */
export function contradictory(claims) {
  const list = claims
    .filter((c) => !c.problem)
    .map((c) => ({
      stated: c.stated,
      intervals: c.intervals.map((i) => ({
        start: i.start && edgeOf(i.start, "start"),
        end: i.end && edgeOf(i.end, "end"),
      })),
    }));
  for (const [i, a] of list.entries())
    for (const b of list.slice(i + 1)) {
      // Two structured limits are two restrictions. A sentence describes them.
      if (!a.stated && !b.stated) continue;
      const [s, t] = [a.intervals[0].start, b.intervals[0].start];
      const [e, f] = [a.intervals.at(-1).end, b.intervals.at(-1).end];
      if ((s && t && !sameEdge(s, t)) || (e && f && !sameEdge(e, f))) return true;
    }
  let common = [{}];
  for (const { intervals } of list)
    common = common.flatMap((x) =>
      intervals
        .map((y) => ({
          start: !x.start || (y.start && later(y.start, x.start)) ? y.start : x.start,
          end: !x.end || (y.end && sooner(y.end, x.end)) ? y.end : x.end,
        }))
        .filter((z) => !z.start || !z.end || !beyond(z.start, z.end)),
    );
  return !common.length;
}

/** { state: current | inactive | uncertain, reason } of all claims together. */
export function assess(now, claims) {
  const problems = [];
  const ended = [];
  for (const claim of claims) {
    const own = ownTime.has(claim.about);
    if (!own && !outside[claim.about]) continue;
    const at = claim.problem ? null : placed(now, claim);
    if (at === null)
      problems.push(claim.problem ?? (now ? "UNKNOWN_HOUR" : "UNKNOWN_SNAPSHOT_TIME"));
    else if (at && own) ended.push(at);
    else if (at) problems.push(outside[claim.about]);
  }
  if (contradictory(claims.filter((c) => ownTime.has(c.about))))
    problems.unshift("CONFLICTING_VALIDITY");
  return {
    state: problems.length ? "uncertain" : ended.length ? "inactive" : "current",
    reason:
      problems[0] ?? (ended.length ? (ended.includes(-1) ? "NOT_STARTED" : "EXPIRED") : "ACTIVE"),
  };
}
