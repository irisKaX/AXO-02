// Compare one Collector snapshot + Analyzer report with the reference.
// Pure functions: no browser, no files. See README.md for the meaning of outcomes.
import { inState } from "./reference.mjs";

export const OUTCOMES = {
  correct: "správně",
  falseMatch: "falešná shoda",
  falseError: "falešná chyba",
  needlessUnknown: "zbytečné UNKNOWN",
  omitted: "opomenuto",
  justifiedUnknown: "oprávněné UNKNOWN",
  silent: "bez výsledku, neurčitý případ",
  notApplicable: "správně nepoužitelné",
  pageChanged: "změna webu",
};
const DECIDABLE = new Set(["match", "mismatch", "missing"]);
export const isDecidable = (expected) => DECIDABLE.has(expected);

export const flat = (text) =>
  String(text ?? "").replace(/[\s\u00a0\u200b]+/g, " ").replace(/\u2011/g, "-").trim();
const number = (value) => {
  const text = flat(value).replace(/\s/g, "").replace(",", ".");
  return /^-?\d+(?:\.\d+)?$/.test(text) ? String(Number(text)) : text;
};
const same = (left, right) => number(left) === number(right);

const OFFER_RULES = {
  amount: "OFFER.AMOUNT",
  currency: "OFFER.CURRENCY",
  period: "OFFER.PERIOD",
  conditions: "OFFER.CONDITIONS",
  role: "OFFER.ROLE",
};
// Reference property names to Analyzer keys. An absent entry means that the
// Analyzer has no rule for the property. That is reported, not hidden.
const PROPERTY_KEYS = {
  "channels.total": ["channels.total"],
  "channels.sports": ["channels.sports"],
  "speed.down": ["speed.down"],
  "speed.up": ["speed.up"],
  "speed.unknown": ["speed.unknown", "speed.down"],
  "data.domestic": ["data.domestic"],
  "data.unknown": ["data.domestic", "data.roaming", "data.unknown"],
};

function indexReport(report) {
  const byId = new Map(report.entities.map((entity) => [entity.id, entity]));
  const nameOf = (entity) => flat(entity?.fields?.name?.[0]?.value);
  const products = report.entities.filter((e) => ["Product", "Service"].includes(e.kind));
  const offers = new Map();
  for (const relation of report.relations) {
    if (relation.relation !== "offers") continue;
    const key = relation.from;
    if (!offers.has(key)) offers.set(key, []);
    offers.get(key).push(byId.get(relation.to));
  }
  return { byId, nameOf, products, offers };
}

/** All Analyzer results that answer this claim, with the reason when none can. */
function answers(claim, product, snapshot, report, index) {
  const { results } = report;
  const declared = product && index.products.find((p) => index.nameOf(p) === flat(product.sd));
  if (claim.kind === "text") {
    const rows = snapshot.meta.filter((row) => row.key === claim.meta && flat(row.value) === flat(claim.sd.text));
    const hits = results.filter(
      (r) => r.ruleId === "META.TEXT" && rows.some((row) => row.nodeId === r.subjectId),
    );
    return { hits, supported: true };
  }
  if (claim.kind === "h1") {
    const rows = snapshot.headings.filter((row) => row.level === 1);
    const kept = rows.length === Number(claim.html.value) && rows.some((r) => flat(r.text) === flat(claim.html.text));
    return { hits: kept ? results.filter((r) => r.ruleId === "H1.PRESENT") : [], supported: true };
  }
  if (claim.kind === "alt") {
    const nodes = new Set(snapshot.images.filter((r) => flat(r.alt) === flat(claim.html.text)).map((r) => r.nodeId));
    const hits = results.filter((r) => r.ruleId === "IMG.ALT_ATTRIBUTE" && nodes.has(r.subjectId));
    // Several images may legitimately share one text. Judge the claim once.
    return { hits: hits.slice(0, 1), supported: true };
  }
  if (claim.kind === "meta")
    return {
      hits: results.filter(
        (r) => r.ruleId === "META.MATCH" && r.context.metadataKey === claim.meta && r.propertyKey === claim.key,
      ),
      supported: true,
    };
  if (claim.kind === "declaration")
    return {
      hits: results.filter((r) => /^(?:OFFER|PROPERTY|PRODUCT)\./.test(r.ruleId) && r.status !== "UNKNOWN"),
      supported: true,
    };
  if (claim.kind === "identity")
    return {
      hits: results.filter((r) => r.ruleId === "PRODUCT.IDENTITY" && r.productId === declared?.id),
      supported: true,
      declared,
    };
  if (claim.kind === "property") {
    const keys = PROPERTY_KEYS[claim.key];
    if (!keys) return { hits: [], supported: false, declared };
    const own = results.filter((r) => r.ruleId === "PROPERTY.MATCH" && declared && r.productId === declared.id);
    let hits = own.filter((r) => keys.includes(r.propertyKey));
    // The declared value may have been read, but filed under an unverified
    // scope of the same family. That is an UNKNOWN, not a missing property.
    if (claim.sd && !hits.some((r) => r.status !== "NOT_APPLICABLE")) {
      const family = claim.key.split(".")[0] + ".";
      const related = own.filter((r) => r.propertyKey.startsWith(family) && r.status === "UNKNOWN");
      if (related.length) hits = related.slice(0, 1);
    }
    return { hits, supported: true, declared };
  }
  const offer = (index.offers.get(declared?.id) ?? []).find((o) => index.nameOf(o) === flat(claim.sd?.offer));
  if (claim.kind === "validity")
    return {
      hits: results.filter((r) => r.ruleId === "VALIDITY.ACTIVE" && offer && r.offerId === offer.id),
      supported: true,
      declared,
      offer,
    };
  const rule = OFFER_RULES[claim.kind];
  if (!rule) return { hits: [], supported: false, declared, offer };
  // An HTML price without a declared counterpart belongs to the product.
  const hits = claim.sd
    ? results.filter((r) => r.ruleId === rule && offer && r.offerId === offer.id)
    : results.filter(
        (r) =>
          r.ruleId === rule && !r.offerId && declared && r.productId === declared.id && same(r.expected?.normalized, claim.html?.value),
      );
  return { hits, supported: true, declared, offer };
}

/** A verdict reached from other values than the reference has is not a success. */
function wrongValues(claim, result) {
  if (!["PASS", "FAIL"].includes(result.status)) return false;
  if (!["amount", "property"].includes(claim.kind)) return false;
  const { expected, actual } = result;
  const differs = (side, value) =>
    value !== undefined && ["string", "number"].includes(typeof side?.normalized) && !same(side.normalized, value);
  return differs(expected, claim.html?.value) || differs(actual, claim.sd?.value);
}

export function classify(expected, status, reasonCode = "") {
  const none = status === null || status === "NOT_APPLICABLE";
  switch (expected) {
    case "match":
      if (status === "PASS") return "correct";
      if (status === "FAIL") return "falseError";
      return none ? "omitted" : "needlessUnknown";
    case "mismatch":
      if (status === "FAIL") return "correct";
      if (status === "PASS") return "falseMatch";
      return none ? "omitted" : "needlessUnknown";
    case "missing":
      if (/^MISSING_|_FIELD_MISSING$|FIELD_MISSING/.test(reasonCode) && status !== "PASS") return "correct";
      if (status === "PASS") return "falseMatch";
      if (status === "FAIL") return "falseError";
      return none ? "omitted" : "needlessUnknown";
    case "uncertain":
      if (status === "PASS") return "falseMatch";
      if (status === "FAIL") return "falseError";
      return status === null ? "silent" : "justifiedUnknown";
    case "not-applicable":
      if (status === "PASS") return "falseMatch";
      if (status === "FAIL") return "falseError";
      return status === "UNKNOWN" ? "justifiedUnknown" : "notApplicable";
    default:
      throw new Error("Neznámé očekávání " + expected);
  }
}

/** Did the Collector keep the evidence? Separates its losses from Analyzer decisions. */
function evidenceKept(claim, product, snapshot) {
  const rows = [...snapshot.visible, ...(snapshot.additionalTexts ?? []), ...(snapshot.hiddenTexts ?? [])];
  let html = null;
  if (claim.html?.text && !["alt", "h1"].includes(claim.kind)) {
    if (["amount", "currency"].includes(claim.kind))
      html = snapshot.priceSources.some((row) => same(row.amount, claim.kind === "amount" ? claim.html.value : row.amount));
    else {
      const wanted = flat(claim.html.text);
      const parts = wanted.split(" ").filter((part) => /\d/.test(part));
      html =
        rows.some((row) => flat(row.value).includes(wanted)) ||
        (parts.length > 0 && parts.every((part) => rows.some((row) => flat(row.value).includes(part))));
    }
  }
  let sd = null;
  if (claim.sd && product) {
    const strings = snapshot.blocks.map((row) => {
      try {
        const parts = [];
        JSON.parse(row.raw, (_, value) => (["string", "number"].includes(typeof value) && parts.push(flat(value)), value));
        return parts.join("\n");
      } catch {
        return flat(row.raw);
      }
    });
    sd = strings.join("\n").includes(flat(claim.sd.text ?? claim.sd.value));
  }
  return { html, sd };
}

function cause(claim, answer, hits, report) {
  if (!answer.supported) return "NO_RULE";
  const hit = hits.find((r) => r.status === "UNKNOWN") ?? hits[0];
  if (hit) return hit.reasonCode;
  if (answer.declared) {
    const identity = report.results.find((r) => r.ruleId === "PRODUCT.IDENTITY" && r.productId === answer.declared.id);
    if (identity && identity.status !== "PASS") return "IDENTITY:" + identity.reasonCode;
    return "NO_RESULT";
  }
  return report.diagnostics.some((d) => d.code === "UNSUPPORTED_INPUT") ? "UNSUPPORTED_INPUT" : "NO_RESULT";
}

const severityOrder = ["falseError", "falseMatch", "pageChanged", "omitted", "needlessUnknown", "silent", "justifiedUnknown", "notApplicable", "correct"];
export const worst = (outcomes) => severityOrder.find((outcome) => outcomes.includes(outcome));

export function evaluate(reference, state, snapshot, report, probes = null) {
  const index = indexReport(report);
  const used = new Set();
  const byProbe = new Map((probes ?? []).map((p) => [p.id, p]));
  const rows = reference.claims.map((original) => {
    const claim = inState(original, state);
    const product = reference.products.get(claim.product);
    const row = {
      id: claim.id, kind: claim.kind, expected: claim.expected, difficulty: claim.difficulty,
      ...(claim.kind === "amount" ? { price: { html: claim.html?.value ?? null, sd: claim.sd?.value ?? null } } : {}),
      // The same tariff offer shown on more pages shares one key.
      ...(claim.kind === "amount" && claim.sd ? { offerKey: `${flat(product?.sd)} · ${flat(claim.sd.offer)}` } : {}),
    };
    const answer = answers(claim, product, snapshot, report, index);
    for (const hit of answer.hits) used.add(hit.id);
    const probed = byProbe.get(claim.id);
    if (probed && !(probed.html && probed.sd))
      return { ...row, outcome: "pageChanged", status: null, reasonCode: probed.html ? "SD_CHANGED" : "HTML_CHANGED", duplicates: 0 };
    let hits = answer.hits;
    if (claim.kind === "validity") {
      // Boundaries are separate results of one question.
      const decisive = hits.filter((r) => r.status === "FAIL");
      hits = decisive.length ? decisive.slice(0, 1) : hits.slice(0, 1);
    }
    const outcomes = claim.kind === "declaration"
      ? [hits.some((r) => r.status === "FAIL") ? "falseError" : hits.some((r) => r.status === "PASS") ? "falseMatch" : "notApplicable"]
      : hits.length
        ? hits.map((r) => (wrongValues(claim, r) ? (r.status === "PASS" ? "falseMatch" : "falseError") : classify(claim.expected, r.status, r.reasonCode)))
        : [classify(claim.expected, null)];
    const outcome = worst(outcomes);
    const main = hits[outcomes.indexOf(outcome)];
    const kept = evidenceKept(claim, product, snapshot);
    const good = ["correct", "justifiedUnknown", "notApplicable"].includes(outcome);
    return {
      ...row,
      outcome,
      status: main?.status ?? null,
      reasonCode: cause(claim, answer, hits, report),
      duplicates: claim.kind === "declaration" ? 0 : Math.max(0, hits.length - 1),
      ...(good ? {} : { stage: kept.html === false || kept.sd === false ? "collector" : "analyzer", kept }),
      ...(main && outcome !== "correct" ? { seen: { expected: main.expected?.normalized ?? null, actual: main.actual?.normalized ?? null } } : {}),
    };
  });
  // Decisions about prices and properties that the reference does not cover.
  const unreferenced = report.results
    .filter((r) => !used.has(r.id) && /^(?:OFFER|PROPERTY|VALIDITY|META)\.(?!TEXT|LENGTH|UNIQUE|PRESENT)/.test(r.ruleId) && ["PASS", "FAIL"].includes(r.status))
    .map((r) => ({
      rule: r.ruleId, status: r.status, severity: r.severity, reasonCode: r.reasonCode, property: r.propertyKey,
      product: r.context?.productName, offer: r.context?.ownership?.offerNames?.[0] ?? r.context?.offerName,
      expected: r.expected?.normalized ?? null, actual: r.actual?.normalized ?? null,
    }));
  return { rows, unreferenced, unsupported: report.diagnostics.some((d) => d.code === "UNSUPPORTED_INPUT") };
}

export function summarize(rows) {
  const count = Object.fromEntries(Object.keys(OUTCOMES).map((key) => [key, 0]));
  let duplicates = 0;
  for (const row of rows) {
    count[row.outcome]++;
    duplicates += row.duplicates;
  }
  const live = rows.filter((row) => row.outcome !== "pageChanged");
  const decidable = live.filter((row) => isDecidable(row.expected));
  const correct = decidable.filter((row) => row.outcome === "correct").length;
  const wrong = count.falseMatch + count.falseError;
  return {
    claims: rows.length,
    ...count,
    duplicates,
    // Denominators come from the reference, never from what the Analyzer returned.
    coverage: { numerator: correct, denominator: decidable.length },
    precision: { numerator: correct, denominator: correct + wrong },
  };
}
export const ratio = ({ numerator, denominator }) =>
  denominator ? `${numerator}/${denominator} (${Math.round((100 * numerator) / denominator)} %)` : "nepoužitelné (0/0)";

/** ID by ID comparison. Never a comparison of totals. */
export function compareRows(before, after) {
  const left = new Map(before.map((row) => [row.id, row]));
  const right = new Map(after.map((row) => [row.id, row]));
  const good = (row) => ["correct", "justifiedUnknown", "notApplicable"].includes(row.outcome);
  const bad = (row) => ["falseMatch", "falseError"].includes(row.outcome);
  const change = { fixed: [], lost: [], newErrors: [], other: [], added: [], removed: [] };
  for (const [id, a] of left) {
    const b = right.get(id);
    if (!b) change.removed.push({ id, before: a.outcome });
    else if (a.outcome !== b.outcome || a.duplicates !== b.duplicates) {
      const item = { id, before: a.outcome, after: b.outcome, duplicates: [a.duplicates, b.duplicates], reasonCode: b.reasonCode };
      if (a.outcome === "pageChanged" || b.outcome === "pageChanged") change.other.push(item);
      else if (bad(b) && !bad(a)) change.newErrors.push(item);
      else if (good(a) && !good(b)) change.lost.push(item);
      else if (!good(a) && good(b)) change.fixed.push(item);
      else if (b.duplicates > a.duplicates) change.newErrors.push(item);
      else change.other.push(item);
    }
  }
  for (const id of right.keys()) if (!left.has(id)) change.added.push({ id });
  return change;
}
