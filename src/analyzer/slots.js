import { clean } from "./values.js";
import { periodRelation } from "./periods.js";

// Some offers can only be told apart as a group. "Běžná cena od 7. měsíce" has
// no counterpart of its own on a card that shows a struck price, a discounted
// price and "sleva platí na prvních 6 měsíců" for two purchase modes. The four
// places of that card are still unambiguous, and so are the four declarations.
// A group is used only when both sides fill the same places exactly once.
// Amounts, currency and order never take part.
const introduction = /^sleva (?:platí )?na prvn/u;
const complete = (ctx) =>
  ["blocks", "priceSources", "visible", "additionalTexts"].every(ctx.complete);
const plain = (r) => r.eligibility === "eligible" && !r.otherTerms && !r.aggregate;

// Boxes with one struck price and one current price that points to it.
function pricePairs(html) {
  const boxes = new Map();
  for (const row of html) {
    const { boxId, role } = row.context;
    if (!boxId || !["regular", "promotional"].includes(role)) return null;
    if (row.values.role.state !== "present") return null;
    const box = boxes.get(boxId) ?? {};
    if (box[role]) return null;
    box[role] = row;
    boxes.set(boxId, box);
  }
  const list = [...boxes.values()];
  return list.every((b) => b.regular && b.promotional?.context.previousId === b.regular.nodeId)
    ? list
    : null;
}
const evidence = (html, sd) =>
  [...html, ...sd].flatMap((r) =>
    ["role", "conditions", "period"].flatMap((axis) => r.values[axis].evidenceIds),
  );

// Two purchase modes × (first N months, then from month N + 1).
function phases(html, sd) {
  if (html.length !== 4 || sd.length !== 4) return null;
  const boxes = pricePairs(html);
  if (boxes?.length !== 2) return null;
  const places = new Map();
  const terms = new Set();
  for (const { regular, promotional } of boxes) {
    const mode = promotional.values.conditions;
    const term = /^intro:(\d+)M$/u.exec(promotional.values.period.normalized ?? "");
    if (
      !term ||
      mode.state !== "present" ||
      regular.values.conditions.normalized !== mode.normalized ||
      !["standalone", "o2-spolu"].includes(mode.normalized) ||
      places.has(mode.normalized + "/first") ||
      !regular.context.sharedPromotionPeriod ||
      regular.values.period.state !== "absent" ||
      !introduction.test(clean(promotional.context.period))
    )
      return null;
    terms.add(Number(term[1]));
    // The end of the first phase is stated by the page: the struck price
    // applies again from the following month.
    const next = {
      ...regular,
      values: {
        ...regular.values,
        period: {
          ...promotional.values.period,
          state: "present",
          normalized: "from:" + (Number(term[1]) + 1) + "M",
        },
      },
    };
    places.set(mode.normalized + "/first", promotional);
    places.set(mode.normalized + "/next", next);
  }
  if (terms.size !== 1) return null;
  const [months] = terms;
  const matches = new Map(),
    used = new Set(),
    proven = new Map();
  for (const offer of sd) {
    const { conditions, period, role } = offer.values;
    const phase = { ["intro:" + months + "M"]: "first", ["from:" + (months + 1) + "M"]: "next" }[
      period.normalized
    ];
    if (!phase || Object.keys(offer.context.time).length) return null;
    // Only an ordinary price can be left without a mode, and only next to a
    // bundle whose both places are declared explicitly.
    const unlabelled = conditions.state === "absent" && role.normalized === "regular";
    const mode = unlabelled ? "standalone" : conditions.normalized;
    const place = mode + "/" + phase;
    if ((!unlabelled && conditions.state !== "present") || !places.has(place) || used.has(place))
      return null;
    used.add(place);
    matches.set(offer, places.get(place));
    proven.set(offer, new Set(unlabelled ? ["period"] : ["period", "conditions"]));
  }
  return { matches, proven, timed: new Set(sd), resolution: "price-phases" };
}

const validityOnly = new Set(["validFrom", "validThrough", "priceValidUntil"]);
// One unlabelled pair: the struck price and the current price.
function roles(html, sd) {
  if (html.length !== 2 || sd.length !== 2) return null;
  const boxes = pricePairs(html);
  if (boxes?.length !== 1 || html.some((r) => r.values.conditions.state !== "absent")) return null;
  const [box] = boxes;
  const matches = new Map(),
    proven = new Map(),
    timed = new Set();
  for (const offer of sd) {
    const { role, conditions } = offer.values;
    const row = box[role.normalized];
    if (
      role.state !== "present" ||
      !row ||
      conditions.state !== "absent" ||
      [...matches.values()].includes(row) ||
      Object.keys(offer.context.time).some((key) => !validityOnly.has(key))
    )
      return null;
    matches.set(offer, row);
    proven.set(offer, new Set(["role"]));
  }
  // "849 Kč 499 Kč / 30 dní" states one rate for both amounts. A declaration
  // that repeats the rate only for the ordinary price describes the same offer.
  const [regular, promotional] = ["regular", "promotional"].map((name) =>
    sd.find((o) => o.values.role.normalized === name),
  );
  if (
    box.regular.context.sharedRate &&
    periodRelation(box.regular.values.period, box.promotional.values.period) === "equal" &&
    periodRelation(box.regular.values.period, regular.values.period) === "equal" &&
    regular.values.period.state === "present" &&
    promotional.values.period.state === "absent"
  )
    timed.add(promotional);
  return { matches, proven, timed, resolution: "price-roles" };
}

export function slotPairs(ctx, html, sd) {
  if (!complete(ctx) || ![...html, ...sd].every(plain)) return null;
  const pairs = phases(html, sd) ?? roles(html, sd);
  return pairs && { ...pairs, evidenceIds: evidence(html, sd) };
}
