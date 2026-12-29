import { parseCzechDate, parseDate, compareTime } from "./dates.js";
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
function windows(ctx, offer, entities) {
  const links = offer.relations.filter((r) => r.property === "priceSpecification");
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
    if (kind === "offer" && to?.day && !problem)
      for (const item of offer.fields.name ?? []) {
        if (ctx.masked(item.value)) continue;
        for (const m of String(item.value).matchAll(/\bdo\s+(\d{1,2}\.\s*\d{1,2}\.\s*\d{4})\b/giu))
          if (parseCzechDate(m[1])?.normalized !== to.normalized) problem = "CONFLICTING_VALIDITY";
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
        ...fields(offer, "priceValidUntil"),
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
  const stated = [
    ...String(names[0].value).matchAll(/\bdo\s+(\d{1,2}\.\s*\d{1,2}\.\s*\d{4})(?!\d)/giu),
  ].map((m) => parseCzechDate(m[1])?.normalized);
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
  const byId = new Map(entities.map((e) => [e.id, e]));
  for (const e of entities)
    if (["Offer", "AggregateOffer"].includes(e.kind))
      ctx.proofs.windows.set(e.id, windows(ctx, e, byId));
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
export function applicability(ctx, id) {
  const scopes = ctx.proofs?.windows.get(id) ?? [];
  if (!scopes.length) return "current";
  const now = ctx.proofs.clock;
  for (const scope of scopes) {
    if (scope.problem) return "uncertain";
    for (const edge of ["start", "end"]) {
      const bound = scope.bounds[edge];
      if (bound.state === "absent") continue;
      const cmp = compareTime(now, parseDate(bound.normalized));
      if (cmp === null) return "uncertain";
      if (edge === "start" ? cmp < 0 : cmp > 0) return "inactive";
    }
  }
  return "current";
}

/** Of an inactive declaration: is its beginning still to come? */
export function startsLater(ctx, id) {
  return (ctx.proofs?.windows.get(id) ?? []).some(
    ({ bounds }) =>
      bounds.start.state === "present" &&
      compareTime(ctx.proofs.clock, parseDate(bounds.start.normalized)) < 0,
  );
}
