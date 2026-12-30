import { parseDate, compareTime } from "./dates.js";
import { boundaryDay, statedValidity } from "./stated-validity.js";
import { decimal } from "./values.js";
import { sameCampaign, timeReferences } from "./time-references.js";

const reasons = {
  CONFLICTING_VALIDITY: "Konec akce v názvu se neshoduje s deklarovanou platností.",
  ACTIVE: "Čas snímku vyhovuje uvedeným mezím platnosti.",
  EXPIRED: "Deklarovaná platnost skončila před pořízením snímku. Ověřte aktuálnost nabídky.",
  NOT_STARTED: "V době pořízení snímku ještě nezačala deklarovaná platnost.",
  UNKNOWN_SNAPSHOT_TIME: "Snímek neobsahuje ověřitelný čas s časovým pásmem.",
  INVALID_DATE: "Datum nelze ověřit nebo začátek následuje po konci platnosti.",
  AMBIGUOUS_DATE: "Pro tutéž časovou podmínku existuje více odlišných hodnot.",
  MISSING_YEAR: "Ve viditelném termínu chybí rok. Z jiného zdroje ho nelze doplnit.",
  MISSING_DATE: "V deklaraci chybí srovnatelný termín.",
  DIFFERENT_TIME_CONDITION:
    "Aktivace, doba čerpání, platnost ceny a platnost nabídky mají odlišný význam.",
  UNVERIFIED_CAMPAIGN: "Chybí průkazná vazba na tutéž nabídku a kampaň.",
  HIDDEN_REFERENCE: "Termín je jen ve skrytém, sbaleném nebo neověřeném obsahu.",
  MISSING_REFERENCE: "Ve viditelném obsahu chybí srovnatelný termín.",
  DIFFERENT_PRECISION: "Datum bez času a konkrétní okamžik nelze přímo ztotožnit.",
  INCOMPLETE_SCOPE: "Podklady pro posouzení termínu jsou neúplné.",
  SHARED_TEXT_SOURCE: "Text a deklarace vycházejí ze stejného zdroje.",
  DATE_MATCH: "Termín v deklaraci odpovídá viditelnému obsahu.",
  DATE_MISMATCH: "Termín v deklaraci se liší od stejné podmínky ve viditelném obsahu.",
};
const unique = (items) => [...new Set(items)];
const collect = (values) => (values.length === 1 ? values[0] : values);

function dateValue(ctx, items) {
  const evidenceIds = unique(items.map((t) => t.evidenceId));
  if (!items.length) return { state: "absent", evidenceIds };
  const original = collect(items.map((t) => t.value));
  const parsed = items.map((t) => parseDate(t.value));
  const normalized = unique(parsed.map((t) => t?.normalized));
  const state = items.some((t) => ctx.masked(t.value))
    ? "masked"
    : parsed.some((t) => !t)
      ? "unavailable"
      : normalized.length !== 1
        ? "ambiguous"
        : "present";
  return { state, original, normalized: state === "present" ? normalized[0] : null, evidenceIds };
}

function fields(entity, key) {
  return [
    ...(entity.fields[key] ?? []),
    ...entity.relations
      .filter((r) => r.property === key)
      .map((r) => ({ value: r.to, evidenceId: r.evidenceId })),
  ];
}

// PriceSpecification.validThrough constrains its price, not the parent
// Offer. A repeated limit with the same meaning receives one result and
// retains all pointers. Distinct limits cannot be resolved by array order.
function windows(ctx, offer, entities, dropped = new Set()) {
  const links = offer.relations.filter(
    (r) => r.property === "priceSpecification" && !dropped.has(r.to),
  );
  const specs = links.map((r) => entities.get(r.to)).filter(Boolean);
  const specValues = (key) => specs.flatMap((s) => fields(s, key));
  // Each price specification has its own interval. Only identical boundaries
  // can be projected together. Never build an interval out of two prices.
  const signatures = new Set(
    specs.map((spec) =>
      JSON.stringify(
        ["validFrom", "validThrough", "priceValidUntil"].map((key) =>
          unique(fields(spec, key).map((x) => x.value)).sort(),
        ),
      ),
    ),
  );
  const window = (kind, startKey, endKey, start, end, uncertain = false) => {
    const bounds = { start: dateValue(ctx, start), end: dateValue(ctx, end) };
    const from = parseDate(bounds.start.normalized),
      to = parseDate(bounds.end.normalized);
    const states = Object.values(bounds).map((v) => v.state);
    let problem;
    if (offer.uncertain || uncertain) problem = "INCOMPLETE_SCOPE";
    else if (states.includes("ambiguous")) problem = "AMBIGUOUS_DATE";
    else if (states.some((s) => !["absent", "present"].includes(s))) problem = "INVALID_DATE";
    else if (from && to) {
      if (from.day !== to.day) problem = "DIFFERENT_PRECISION";
      else if (from.ms > to.ms) problem = "INVALID_DATE";
    }
    return {
      kind,
      bounds,
      problem,
      keys: { start: startKey, end: endKey },
      evidenceIds: unique([
        ...bounds.start.evidenceIds,
        ...bounds.end.evidenceIds,
        ...(kind === "price" ? links.map((l) => l.evidenceId) : []),
      ]),
    };
  };
  return [
    window(
      "offer",
      "validFrom",
      "validThrough",
      fields(offer, "validFrom"),
      fields(offer, "validThrough"),
    ),
    window(
      "price",
      "priceValidFrom",
      "priceValidUntil",
      specValues("validFrom"),
      [
        ...(dropped.has(offer.id) ? [] : fields(offer, "priceValidUntil")),
        ...specValues("priceValidUntil"),
        ...specValues("validThrough"),
      ],
      signatures.size > 1 ||
        specs.some((s) => s.uncertain || !s.kind.endsWith("PriceSpecification")) ||
        specs.length !== links.length,
    ),
  ];
}

function emit(ctx, base, rule, propertyKey, reasonCode, expected, actual, context, evidenceIds) {
  const active = rule === "ACTIVE";
  const status = ["ACTIVE", "DATE_MATCH"].includes(reasonCode)
    ? "PASS"
    : ["EXPIRED", "NOT_STARTED", "DATE_MISMATCH"].includes(reasonCode)
      ? "FAIL"
      : "UNKNOWN";
  ctx.result({
    ...base,
    ruleId: "VALIDITY." + rule,
    propertyKey,
    reasonCode,
    status,
    severity:
      reasonCode === "EXPIRED" ? "warning" : reasonCode === "DATE_MISMATCH" ? "error" : "info",
    basis: active ? "axo" : "consistency",
    expected,
    actual,
    explanation: reasons[reasonCode],
    context: { ...base.context, ...context },
    sections: ["offers", "structuredData"],
    evidenceIds: [...base.evidenceIds, ...evidenceIds],
  });
}

// The name of an offer and its own validThrough state the same end twice.
function checkName(ctx, base, scope, offer) {
  const { end } = scope.bounds;
  const limit = parseDate(end.normalized);
  const names = offer.fields.name ?? [];
  if (!limit?.day || names.length !== 1 || offer.uncertain || ctx.masked(names[0].value)) return;
  const stated = statedValidity(names[0].value)
    .limits.filter((l) => own.has(l.meaning) && l.end && !l.problem && !l.amounts.length)
    .map((l) => boundaryDay(l.end, "end"));
  if (stated.length !== 1 || !stated[0]) return;
  const same = stated[0] === end.normalized;
  ctx.result({
    ...base,
    ruleId: "VALIDITY.TEXT",
    propertyKey: "validThrough",
    status: same ? "PASS" : "FAIL",
    severity: same ? "info" : "error",
    basis: "consistency",
    reasonCode: same ? "DATE_MATCH" : "DATE_MISMATCH",
    explanation: same
      ? "Konec akce v názvu nabídky odpovídá její deklarované platnosti."
      : "Konec akce v názvu nabídky odporuje její vlastní deklarované platnosti.",
    expected: {
      state: "present",
      original: names[0].value,
      normalized: stated[0],
      evidenceIds: [names[0].evidenceId],
    },
    actual: end,
    context: { ...base.context, kind: scope.kind },
    sections: ["offers", "structuredData"],
    evidenceIds: [...base.evidenceIds, names[0].evidenceId, ...scope.evidenceIds],
  });
}

function checkClock(ctx, base, scope) {
  const { bounds, kind, keys } = scope;
  const original = ctx.raw.time;
  const stamp = parseDate(original);
  const proof = ctx.evidence("snapshot", null, {
    field: "time",
    sourceKind: "snapshot",
    excerpt: original,
  });
  const expected = {
    state: stamp?.day === false ? "present" : "unavailable",
    original,
    normalized: stamp?.day === false ? stamp.normalized : null,
    evidenceIds: [proof],
  };
  const actual = {
    state: scope.problem ? "unavailable" : "present",
    original: {},
    normalized: {},
    evidenceIds: scope.evidenceIds,
  };
  let reason = scope.problem;
  if (!reason && expected.state !== "present") reason = "UNKNOWN_SNAPSHOT_TIME";
  for (const edge of ["start", "end"]) {
    const bound = bounds[edge];
    if (bound.state === "absent") continue;
    actual.original[keys[edge]] = bound.original;
    actual.normalized[keys[edge]] = bound.normalized;
    if (reason) continue;
    const relation = compareTime(stamp, parseDate(bound.normalized));
    if (relation === null) reason = "UNKNOWN_SNAPSHOT_TIME";
    else if (edge === "start" && relation < 0) reason = "NOT_STARTED";
    else if (edge === "end" && relation > 0) reason = "EXPIRED";
  }
  emit(
    ctx,
    base,
    "ACTIVE",
    kind,
    reason ?? "ACTIVE",
    expected,
    actual,
    { timeZone: "Europe/Prague", kind },
    [...scope.evidenceIds, proof],
  );
}

// A limit that only the text of the offer states. A price announced for later is
// no mistake, an offer whose stated time is over is one.
function checkStated(ctx, base, scopes) {
  const found = ctx.proofs.timing?.get(base.offerId);
  if (!found) return;
  const texts = found.limits.filter(
    (l) =>
      l.applied &&
      ["price", "offer"].includes(l.about) &&
      ["name", "description"].includes(l.property),
  );
  const known = new Set(
    scopes.flatMap(({ bounds }) =>
      Object.entries(bounds).map(([k, v]) => k + boundaryDay(parseDate(v.normalized), k)),
    ),
  );
  const added = texts.filter(
    (l) => !l.edge || !known.has(l.edge + boundaryDay(parseDate(l.normalized), l.edge)),
  );
  if (!added.length) return;
  // The contradiction is already the result of the field it concerns.
  if (scopes.some((s) => s.problem === "CONFLICTING_VALIDITY")) return;
  const reasonCode = found.reason;
  const status = { ACTIVE: "PASS", NOT_STARTED: "NOT_APPLICABLE", EXPIRED: "FAIL" }[reasonCode];
  const evidenceIds = unique(texts.flatMap((l) => l.evidenceIds));
  const proof = ctx.evidence("snapshot", null, {
    field: "time",
    sourceKind: "snapshot",
    excerpt: ctx.raw.time,
  });
  const shape = (key) =>
    Object.fromEntries(texts.filter((l) => l.edge).map((l) => [l.edge, l[key]]));
  ctx.result({
    ...base,
    ruleId: "VALIDITY.ACTIVE",
    propertyKey: "stated",
    reasonCode,
    status: status ?? "UNKNOWN",
    severity: reasonCode === "EXPIRED" ? "warning" : "info",
    basis: "axo",
    explanation: said[reasonCode] ?? reasons[reasonCode],
    expected: {
      state: ctx.proofs.clock ? "present" : "unavailable",
      original: ctx.raw.time,
      normalized: ctx.proofs.clock?.normalized ?? null,
      evidenceIds: [proof],
    },
    actual: {
      state: status ? "present" : "unavailable",
      original: shape("original"),
      normalized: shape("normalized"),
      evidenceIds,
    },
    context: { ...base.context, timeZone: "Europe/Prague", kind: "stated" },
    sections: ["offers", "structuredData"],
    evidenceIds: [...base.evidenceIds, ...evidenceIds, proof],
  });
}

function compareBoundary(ctx, base, scope, edge, refs, identity) {
  const key = scope.keys[edge];
  const actual = scope.bounds[edge];
  const local = refs.local.filter((r) => r.edge === edge && r.kind === scope.kind);
  const shown = local.filter((r) => r.eligibility === "eligible");
  if (actual.state === "absent" && !shown.length) return;
  const candidates = shown.filter((t) =>
    sameCampaign(t, base.context.productName, base.context.offerName),
  );
  const references = [...refs.local, ...refs.global].filter((t) => t.edge === edge);
  const ids = references.map((t) => t.evidenceId);
  const expected = { state: "unavailable", evidenceIds: ids };
  const readings = unique(candidates.map((t) => t.normalized));
  let reason = scope.problem;
  if (
    !reason &&
    (refs.limited ||
      !["visible", "additionalTexts", "priceSources", "headings"].every(ctx.complete))
  )
    reason = "INCOMPLETE_SCOPE";
  if (!reason && !identity) reason = "UNVERIFIED_CAMPAIGN";
  if (!reason && !candidates.length) {
    if (shown.length) reason = "UNVERIFIED_CAMPAIGN";
    else if (local.length) reason = "HIDDEN_REFERENCE";
    else if (references.some((t) => t.eligibility === "eligible" && t.kind !== scope.kind))
      reason = "DIFFERENT_TIME_CONDITION";
    else if (references.some((t) => t.eligibility === "eligible")) reason = "UNVERIFIED_CAMPAIGN";
    else if (references.some((t) => t.eligibility !== "metadata")) reason = "HIDDEN_REFERENCE";
    else reason = "MISSING_REFERENCE";
  }
  if (!reason && candidates.length) {
    expected.original = collect(candidates.map((t) => t.original));
    expected.evidenceIds = unique(candidates.map((t) => t.evidenceId));
    reason = candidates.find((t) => t.reason)?.reason;
    if (!reason && (readings.length !== 1 || shown.length !== candidates.length))
      reason = "AMBIGUOUS_DATE";
    if (!reason) {
      expected.state = "present";
      expected.normalized = readings[0];
      if (actual.state === "absent")
        reason = ctx.complete("blocks") ? "MISSING_DATE" : "INCOMPLETE_SCOPE";
      else if (ctx.sharedText(expected.evidenceIds, actual.evidenceIds))
        reason = "SHARED_TEXT_SOURCE";
      else if (candidates[0].day !== parseDate(actual.normalized).day)
        reason = "DIFFERENT_PRECISION";
      else reason = expected.normalized === actual.normalized ? "DATE_MATCH" : "DATE_MISMATCH";
    }
  }
  emit(
    ctx,
    base,
    "MATCH",
    key,
    reason,
    expected,
    actual,
    { kind: scope.kind, edge, references: references.map(({ clause, ...t }) => t) },
    [...scope.evidenceIds, ...ids],
  );
}

// This pass only consumes established pairings. Dates and the clock never
// participate in the identity of a price. Even a detached declaration may
// have an expired limit, but cannot prove a discrepancy with this page.
export function prepareValidity(ctx, entities) {
  ctx.proofs.clock = parseDate(ctx.raw.time);
  ctx.proofs.timing = new Map();
  const byId = new Map(entities.map((e) => [e.id, e]));
  for (const e of entities)
    if (["Offer", "AggregateOffer"].includes(e.kind)) {
      const aside = otherPrices(ctx, e, byId);
      const scopes = windows(ctx, e, byId, new Set(aside.map((x) => x.id)));
      const found = timing(ctx, e, scopes, byId, aside);
      if (found.reason === "CONFLICTING_VALIDITY")
        for (const scope of scopes)
          if (Object.values(scope.bounds).some((b) => b.state !== "absent"))
            scope.problem ??= found.reason;
      ctx.proofs.windows.set(e.id, scopes);
      ctx.proofs.timing.set(e.id, { ...found, aside });
    }
}

// What a limit in a text is about. The price and the offer that carries it
// decide on their own. Outside the time for an activation, a service or
// a discount nobody says whether the price still holds.
const own = new Set(["price", "offer"]);
const secondary = {
  activation: "OUTSIDE_ACTIVATION",
  availability: "OUTSIDE_AVAILABILITY",
  benefit: "OUTSIDE_BENEFIT",
};
const priceOf = (entity) => {
  const values = unique((entity.fields.price ?? []).map((x) => decimal(x.value)));
  return values.length === 1 ? values[0] : null;
};
function textLimits(ctx, entity) {
  return ["name", "description"].flatMap((property) =>
    (entity.fields[property] ?? []).flatMap((item) =>
      typeof item.value !== "string" || ctx.masked(item.value)
        ? []
        : statedValidity(item.value).limits.map((limit) => ({
            ...limit,
            property,
            entityId: entity.id,
            evidenceId: item.evidenceId,
          })),
    ),
  );
}

// -1 before, 0 inside, 1 after a limit. null when it cannot be decided.
function position(now, { start, end }) {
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

// Several specifications state several prices, each for its own time. Only the
// one that applies at the time of the snapshot speaks about today's price.
// Two of them at once stay together and cannot be told apart.
function otherPrices(ctx, offer, entities) {
  const specs = offer.relations
    .filter((r) => r.property === "priceSpecification")
    .map((r) => entities.get(r.to))
    .filter((s) => s && priceOf(s) !== null);
  const main = priceOf(offer);
  if (new Set([main, ...specs.map(priceOf)].filter((x) => x !== null)).size < 2) return [];
  const none = { relations: [], fields: {} };
  const stated = [
    // The limit of the offer's own price does not reach the other prices.
    ...(main === null
      ? []
      : [
          {
            entity: offer,
            limits: {
              ...none,
              id: offer.id,
              fields: { priceValidUntil: offer.fields.priceValidUntil },
            },
          },
        ]),
    ...specs.map((s) => ({ entity: s, limits: s })),
  ].map(({ entity, limits }) => {
    const link = { property: "priceSpecification", to: limits.id };
    const carrier = { ...none, id: "", evidenceIds: [], relations: [link] };
    const spec = { ...limits, kind: "PriceSpecification" };
    const found = timing(
      ctx,
      { ...entity, relations: [] },
      windows(ctx, carrier, new Map([[limits.id, spec]])).slice(1),
      new Map(),
      [],
    );
    return { id: entity.id, price: priceOf(entity), ...found };
  });
  // A price repeated by a specification takes the time stated there.
  const states = new Map();
  for (const s of stated) {
    const list = states.get(s.price) ?? [];
    list.push(s);
    states.set(s.price, list);
  }
  const now = [];
  for (const [price, list] of states) {
    const timed = list.filter((s) => s.limits.length);
    const all = (timed.length ? timed : list).map((s) => s.state);
    if (all.includes("uncertain")) return [];
    if (all.includes("current")) now.push(price);
  }
  if (now.length !== 1) return [];
  return stated.filter((s) => s.price !== now[0] || s.state === "inactive");
}

// Everything known about the time of one declared price, with its origin.
function timing(ctx, offer, scopes, entities, aside) {
  const now = ctx.proofs.clock;
  const dropped = new Set(aside.map((x) => x.id));
  const linked = offer.relations
    .filter((r) => r.property === "priceSpecification" && !dropped.has(r.to))
    .map((r) => entities.get(r.to))
    .filter(Boolean);
  const texts = [
    // The text of an offer speaks about the price of that offer.
    ...(dropped.has(offer.id) ? [] : textLimits(ctx, offer)),
    ...linked.flatMap((s) => textLimits(ctx, s)),
  ];
  const prices = new Set(
    [offer, ...linked].flatMap((e) =>
      ["price", "lowPrice", "highPrice"].flatMap((k) =>
        (e.fields[k] ?? []).map((x) => decimal(x.value)),
      ),
    ),
  );
  const limits = [];
  const problems = [];
  const ended = [];
  const starts = [],
    ends = [];
  const note = (l, about, applied = true) => {
    for (const side of ["start", "end"])
      if (l[side])
        limits.push({
          about,
          edge: side,
          property: l.property ?? l[side].property,
          original: l[side].text,
          normalized: l[side].normalized ?? null,
          applied,
          ...(l.entityId ? { entityId: l.entityId } : {}),
          evidenceIds: l.evidenceIds ?? [l.evidenceId],
        });
    if (!l.start && !l.end)
      limits.push({
        about,
        property: l.property,
        original: l.text,
        normalized: null,
        applied,
        entityId: l.entityId,
        evidenceIds: [l.evidenceId],
      });
  };
  for (const scope of scopes) {
    const bounds = {};
    for (const side of ["start", "end"]) {
      const bound = scope.bounds[side];
      if (bound.state === "absent") continue;
      const parsed = parseDate(bound.normalized);
      bounds[side] = {
        ...(parsed ?? {}),
        text: bound.original,
        property: { priceValidFrom: "validFrom" }[scope.keys[side]] ?? scope.keys[side],
      };
      const day = boundaryDay(parsed, side);
      if (day) (side === "start" ? starts : ends).push({ day, stated: false });
    }
    if (bounds.start || bounds.end) note({ ...bounds, evidenceIds: scope.evidenceIds }, scope.kind);
    if (scope.problem) problems.push(scope.problem);
    else if (bounds.start || bounds.end) {
      const at = position(now, bounds);
      if (at === null) problems.push("UNKNOWN_SNAPSHOT_TIME");
      else if (at) ended.push(at);
    }
  }
  for (const l of texts) {
    if (secondary[l.meaning]) {
      const at = l.problem ? null : position(now, l);
      note(l, l.meaning);
      if (at === null) problems.push(l.problem ?? "UNREADABLE_DATE");
      else if (at) problems.push(secondary[l.meaning]);
      continue;
    }
    // The length of a contract and a gift say nothing about the price.
    if (!own.has(l.meaning)) {
      note(l, l.meaning, false);
      continue;
    }
    const other = l.amounts.length > 0 && !l.amounts.some((x) => prices.has(x));
    const at = l.problem ? null : position(now, l);
    note(l, other ? "other-price" : l.meaning, !other);
    if (other) {
      // Another price applies today, or nobody can tell.
      if (at === null || at === 0) problems.push("OTHER_PRICE_APPLIES");
      continue;
    }
    if (at === null) problems.push(l.problem ?? (now ? "UNKNOWN_HOUR" : "UNKNOWN_SNAPSHOT_TIME"));
    else if (at) ended.push(at);
    for (const [side, list] of [
      ["start", starts],
      ["end", ends],
    ]) {
      const day = !l.problem && boundaryDay(l[side], side);
      if (day) list.push({ day, stated: true });
    }
  }
  for (const [key, side] of [
    ["availabilityStarts", "start"],
    ["availabilityEnds", "end"],
  ]) {
    const items = fields(offer, key);
    if (!items.length) continue;
    const bound = dateValue(ctx, items);
    const parsed = parseDate(bound.normalized);
    const l = { property: key, [side]: { ...(parsed ?? {}), text: bound.original } };
    note({ ...l, evidenceIds: bound.evidenceIds }, "availability");
    const at = parsed ? position(now, l) : null;
    if (at === null) problems.push(parsed ? "UNKNOWN_SNAPSHOT_TIME" : "INVALID_DATE");
    else if (at) problems.push(secondary.availability);
  }
  // Two sources may complete each other. They must not state different days for
  // the same edge, and the result must not end before it starts.
  const differ = (list) => list.some((x) => x.stated) && new Set(list.map((x) => x.day)).size > 1;
  const days = (list) => list.map((x) => x.day).sort();
  const mixed = [...starts, ...ends].some((x) => x.stated);
  if (
    differ(starts) ||
    differ(ends) ||
    (mixed && starts.length && ends.length && days(starts).at(-1) > days(ends)[0])
  )
    problems.unshift("CONFLICTING_VALIDITY");
  const reason =
    problems[0] ?? (ended.length ? (ended.includes(-1) ? "NOT_STARTED" : "EXPIRED") : "ACTIVE");
  return {
    state: problems.length ? "uncertain" : ended.length ? "inactive" : "current",
    reason,
    limits,
  };
}

export function checkValidity(ctx, entities) {
  const byId = new Map(entities.map((e) => [e.id, e]));
  const matches = new Map(),
    products = new Map(),
    counts = new Map(),
    perBox = new Map();
  for (const p of entities)
    for (const edge of p.relations) {
      if (edge.property !== "offers") continue;
      products.set(edge.to, products.has(edge.to) ? null : p);
      counts.set(p.id, (counts.get(p.id) ?? 0) + 1);
    }
  for (const r of ctx.report.results) {
    if (r.ruleId !== "OFFER.AMOUNT" || !r.offerId) continue;
    matches.set(r.offerId, r);
    if (r.context.paired && r.context.boxId) {
      const key = r.context.boxId;
      const group = perBox.get(key) ?? [];
      group.push(r);
      perBox.set(key, group);
    }
  }
  let lookup;
  for (const offer of entities) {
    if (!["Offer", "AggregateOffer"].includes(offer.kind)) continue;
    const pair = matches.get(offer.id);
    const product = products.get(offer.id);
    const { cardId, boxId, sourceId, role } = pair?.context ?? {};
    const names = unique((offer.fields.name ?? []).map((n) => n.value));
    const offerName = names.length === 1 ? names[0] : undefined;
    const base = {
      subjectId: offer.id,
      offerId: offer.id,
      productId: product?.id,
      context: {
        productName: product?.fields.name?.[0]?.value,
        offerName,
        cardId,
        boxId,
        sourceId,
      },
      evidenceIds: [
        ...offer.evidenceIds,
        ...(pair?.evidenceIds ?? []),
        ...(offer.fields.name ?? []).map((t) => t.evidenceId),
      ],
    };
    const scopes = ctx.proofs.windows.get(offer.id) ?? windows(ctx, offer, byId);
    const hasDates = scopes.some(
      (s) => s.bounds.start.state !== "absent" || s.bounds.end.state !== "absent",
    );
    checkStated(ctx, base, scopes);
    if (!hasDates && role !== "promotional" && !/akční cena|zvýhodněná cena/iu.test(offerName))
      continue;
    lookup ??= timeReferences(ctx);
    const refs = lookup(cardId, boxId);
    const single = counts.get(product?.id) === 1;
    const inBox = perBox.get(boxId) ?? [];
    const promo =
      role === "promotional" && inBox.filter((r) => r.context.role === "promotional").length === 1;
    const known =
      !!product &&
      names.length <= 1 &&
      pair?.context.paired &&
      !offer.uncertain &&
      (single || (boxId && (inBox.length === 1 || promo)));
    for (const scope of scopes) {
      if (scope.bounds.start.state !== "absent" || scope.bounds.end.state !== "absent")
        checkClock(ctx, base, scope);
      if (scope.kind === "offer") checkName(ctx, base, scope, offer);
      for (const edge of ["start", "end"]) {
        const relevant = refs.local.filter(
          (t) => t.kind === scope.kind && t.edge === edge && t.eligibility === "eligible",
        );
        const verified =
          known &&
          relevant.every(
            (t) =>
              (!t.headingId || t.headingId === pair.context.headingId) &&
              (single || t.boxId === boxId),
          );
        compareBoundary(ctx, base, scope, edge, refs, verified);
      }
    }
  }
}

// An inactive declaration still gets its own report. It may only be set
// aside when evaluating a separate, independently current alternative.
export const applicability = (ctx, id) => ctx.proofs?.timing?.get(id)?.state ?? "current";

/** Of an inactive declaration: is its beginning still to come? */
export const startsLater = (ctx, id) => ctx.proofs?.timing?.get(id)?.reason === "NOT_STARTED";

const said = {
  CONFLICTING_VALIDITY: "Údaje o platnosti nabídky si odporují.",
  OUTSIDE_ACTIVATION:
    "Okamžik snímku je mimo dobu pro aktivaci nebo objednání. Zda platí i cena, deklarace neříká.",
  OUTSIDE_AVAILABILITY:
    "Okamžik snímku je mimo dobu dostupnosti služby. Zda platí i cena, deklarace neříká.",
  OUTSIDE_BENEFIT:
    "Okamžik snímku je mimo dobu zvýhodnění. Zda deklarovaná cena platí i bez něj, není doloženo.",
  OTHER_PRICE_APPLIES: "Text nabídky uvádí pro tuto dobu jinou cenu, než jakou nabídka deklaruje.",
  UNREADABLE_DATE: "Text nabídky omezuje platnost způsobem, který neurčuje konkrétní den.",
  UNSUPPORTED_CONDITION: "Text nabídky určuje dobu výjimkou nebo záporem.",
  UNKNOWN_HOUR: "Cena se mění během dne snímku a hodinu nelze ověřit.",
  MISSING_YEAR: "V termínu platnosti chybí rok.",
  INVALID_DATE: "Datum platnosti neexistuje, nemá časové pásmo nebo začátek následuje po konci.",
  AMBIGUOUS_DATE: reasons.AMBIGUOUS_DATE,
  DIFFERENT_PRECISION: reasons.DIFFERENT_PRECISION,
  INCOMPLETE_SCOPE: reasons.INCOMPLETE_SCOPE,
  UNKNOWN_SNAPSHOT_TIME: reasons.UNKNOWN_SNAPSHOT_TIME,
};
/** Why the time of a declared price is uncertain, in one sentence. */
export const timingReason = (ctx, id) => said[ctx.proofs?.timing?.get(id)?.reason] ?? null;
/** The time of a declared price for the report, or null without any limit. */
export function timingOf(ctx, id) {
  const t = ctx.proofs?.timing?.get(id);
  if (!t || (!t.limits.length && !t.aside.length)) return null;
  return {
    state: t.state,
    reason: t.reason,
    at: ctx.proofs.clock?.normalized ?? null,
    timeZone: "Europe/Prague",
    limits: t.limits,
    ...(t.aside.length
      ? {
          otherPrices: t.aside.map((x) => ({
            entityId: x.id,
            price: x.price,
            state: x.state,
            reason: x.reason,
            limits: x.limits,
          })),
        }
      : {}),
  };
}
/** Specifications whose price does not apply at the time of the snapshot. */
export const setAside = (ctx, id) =>
  new Set((ctx.proofs?.timing?.get(id)?.aside ?? []).map((x) => x.id));
