// The only entry boundary for Collector transport data. Everything here is local
// to one invocation. No DOM, clock, extension APIs or serialized global state.
const groups = [
  "meta",
  "headings",
  "blocks",
  "images",
  "links",
  "visible",
  "hiddenTexts",
  "additionalTexts",
  "priceSources",
  "answers",
];
const stages = {
  markup: ["meta", "headings", "blocks"],
  images: ["images"],
  link: ["links"],
  collect: ["priceSources", "visible", "hiddenTexts", "additionalTexts"],
};
const text = (x) => typeof x === "string";
const object = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const distinct = (values) => [...new Set(values.filter(Boolean))];
const strings = (list, fallback = []) =>
  Array.isArray(list) ? distinct(list.filter(text)) : fallback;

// Producer releases are admitted individually. Transport, rules and policy
// are independent contracts. Both tested producers use the same schema.
const formats = new Map([
  ["1.1.2", "1.0"],
  ["1.1.3", "1.0"],
  ["1.1.4", "1.0"],
  ["1.1.5", "1.0"],
  ["1.1.6", "1.0"],
]);
function supported(request) {
  const d = request?.snapshot;
  if (
    request?.inputVersion !== "1.0" ||
    formats.get(d?.version) !== request.inputVersion ||
    !text(d.snapshot?.id) ||
    !d.snapshot.id ||
    !text(d.snapshot.documentId) ||
    !d.snapshot.documentId ||
    !object(d.nodes) ||
    !text(d.redaction?.marker) ||
    !d.redaction.marker ||
    (request.rulesetVersion ?? "1.0") !== "1.0" ||
    (request.policy?.version ?? "1.0") !== "1.0"
  )
    return false;
  try {
    const url = new URL(d.url);
    return (
      ["http:", "https:"].includes(url.protocol) &&
      url.hostname === "www.o2.cz" &&
      !url.port &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

// An offscreen element in normal vertical flow is eligible. A displaced slide,
// clipped region or unresolved disclosure cannot establish a discrepancy.
export function visibility(row, width, panels) {
  const v = row?.visibility;
  if (!v || !object(v)) return "unknown";
  if (
    v.hidden ||
    v.collapsed ||
    v.clip === "full" ||
    ["collapsed", "clipped", "hidden"].includes(v.state)
  )
    return "excluded";
  if (
    v.check !== true ||
    v.hidden !== false ||
    v.clip !== "none" ||
    v.inert ||
    v.ariaHidden ||
    v.disclosures?.some?.((d) => d?.collapsed !== false) ||
    row.containsHidden ||
    row.containsCollapsed
  )
    return "unknown";
  if (v.state === "in-viewport" && v.viewport === true) return "eligible";
  if (
    v.state === "offscreen" &&
    v.viewport === false &&
    !row.areas?.carousel &&
    (!row.areas?.panel || panels?.has(row.areas.panel)) &&
    Array.isArray(v.rect)
  ) {
    const [x, y, w, h] = v.rect;
    if ([x, y, w, h, width].every(Number.isFinite) && w > 0 && h > 0 && x < width && x + w > 0)
      return "eligible";
  }
  return "unknown";
}

function validRow(group, r) {
  if (
    !object(r) ||
    !text(r.occurrenceId) ||
    !r.occurrenceId.startsWith(group + ":") ||
    !text(r.nodeId) ||
    !text(r.path) ||
    !object(r.areas) ||
    !object(r.visibility)
  )
    return false;
  switch (group) {
    case "headings":
      return [1, 2, 3, 4, 5, 6].includes(r.level) && text(r.text);
    case "meta":
      return ["title", "description"].includes(r.key) && (text(r.value) || r.value === null);
    case "blocks":
      return ["JSON-LD", "Microdata", "RDFa"].includes(r.kind) && text(r.raw);
    case "priceSources":
      return text(r.amount) && object(r.offer) && text(r.currency);
    case "images":
      return text(r.kind) && (r.alt == null || text(r.alt));
    case "visible":
    case "hiddenTexts":
    case "additionalTexts":
      return (
        text(r.value) &&
        (r.aggregates === undefined || Array.isArray(r.aggregates)) &&
        (r.priceRefs === undefined || Array.isArray(r.priceRefs))
      );
    default:
      return true;
  }
}

export function context(request) {
  const report = {
    outputVersion: "1.0",
    analyzerVersion: "1.1.0",
    rulesetVersion: "1.0",
    policyVersion: "1.0",
    collectorVersion: null,
    snapshotId: null,
    documentId: null,
    coverage: {},
    diagnostics: [],
    entities: [],
    relations: [],
    claims: [],
    evidence: [],
    results: [],
    visiblePrices: [],
    visibleWithoutAmount: [],
    visibleCoverage: {},
    sections: {},
    totals: { PASS: 0, FAIL: 0, UNKNOWN: 0, NOT_APPLICABLE: 0 },
  };
  if (!supported(request)) {
    report.diagnostics.push({ code: "UNSUPPORTED_INPUT" });
    return { report };
  }
  const { snapshot: source, policy: options } = request;
  const policy = {
    version: "1.0",
    locale: "cs-CZ",
    editorialProfile: options?.editorialProfile === false ? false : "AXO-editorial-1",
    decorativeImages: strings(options?.decorativeImages),
    requiresAltText: strings(options?.requiresAltText),
    requiredProperties: strings(options?.requiredProperties),
    requiredOfferFields: strings(options?.requiredOfferFields, ["price", "priceCurrency"]),
  };
  const measurements = (Array.isArray(request.measurements) ? request.measurements : [])
    .filter(
      (x) =>
        text(x?.occurrenceId) &&
        Number.isFinite(x.widthPx) &&
        x.widthPx >= 0 &&
        x.profile === "AXO-editorial-1",
    )
    .map(({ occurrenceId, widthPx, profile }) => ({ occurrenceId, widthPx, profile }));
  Object.assign(report, {
    collectorVersion: source.version,
    snapshotId: source.snapshot.id,
    documentId: source.snapshot.documentId,
    policy,
    measurements,
    scope: {
      time: source.time,
      source: source.source,
      viewport: source.snapshot.viewport,
      scroll: source.snapshot.scroll,
      readyState: source.snapshot.readyState,
      frames: source.frames,
      redactionApplied: source.redaction.applied,
      omitted: source.redaction.omitted,
    },
  });
  const raw = { ...source, nodes: Object.create(null) };
  for (const [id, n] of Object.entries(source.nodes)) {
    const owner = /^([a-z]{20})-n\d+$/u.exec(id);
    if (owner && owner[1] !== report.documentId) continue;
    if (object(n) && text(n.tag))
      raw.nodes[id] = { domId: null, role: null, controls: null, expanded: null, ...n };
  }

  const byNode = new Map(),
    byOccurrence = new Map(),
    evidenceKeys = new Map();
  const masked = (value) => text(value) && value.includes(raw.redaction.marker);
  // Only a rendered, linked panel in vertical flow is eligible. Hidden,
  // clipped and displaced content still fails the common visibility checks.
  const tabs = new Set(
    Object.values(raw.nodes)
      .filter((n) => n.role === "tab" && n.controls && n.expanded !== false)
      .map((n) => n.controls),
  );
  const panels = new Set(
    Object.entries(raw.nodes)
      .filter(([, n]) => n.role === "tabpanel" && n.idUnique && tabs.has(n.domId))
      .map(([id]) => id),
  );
  const view = (row) => visibility(row, raw.snapshot.viewport?.width, panels);
  const complete = (group) => report.coverage[group]?.status === "complete";
  function evidence(collection, row, details = {}) {
    const { field, excerpt, pointer, evidenceIndex } = details;
    const key = [
      collection,
      row?.occurrenceId,
      field,
      pointer,
      evidenceIndex,
      details.nodeId,
      details.stage,
      excerpt,
    ].join("\u0000");
    if (evidenceKeys.has(key)) return evidenceKeys.get(key);
    const id = "e" + (report.evidence.length + 1);
    const record = {
      id,
      snapshotId: report.snapshotId,
      collection,
      sourceKind:
        collection === "blocks"
          ? (row?.kind ?? "structured")
          : collection === "meta"
            ? "metadata"
            : "html",
      ...(row
        ? {
            occurrenceId: row.occurrenceId,
            nodeId: row.nodeId,
            path: row.path,
            visibility: row.visibility?.state,
          }
        : { observed: raw[collection]?.length ?? 0 }),
      ...details,
      redacted: masked(excerpt),
    };
    if (text(excerpt)) record.excerpt = excerpt.slice(0, 240);
    evidenceKeys.set(key, id);
    report.evidence.push(record);
    return id;
  }
  // A Microdata/RDFa textContent value and the visible text of that node
  // (or a descendant) are one source. Attributes remain independent.
  function sharedText(html, sd) {
    const proof = (id) => report.evidence[Number(id.slice(1)) - 1];
    const roots = new Set(
      sd
        .map(proof)
        .filter((e) => e?.via === "textContent")
        .map((e) => e.nodeId),
    );
    if (!roots.size) return false;
    return html.some((id) => {
      let nodeId = proof(id)?.nodeId;
      for (let depth = 0; nodeId && depth < 64; depth++) {
        if (roots.has(nodeId)) return true;
        nodeId = raw.nodes[nodeId]?.parentId;
      }
      return !!nodeId;
    });
  }
  function diagnostic(code, collection, evidenceId) {
    if (report.diagnostics.length < 1000)
      report.diagnostics.push({ code, collection, ...(evidenceId ? { evidenceId } : {}) });
    if (report.coverage[collection]) report.coverage[collection].status = "partial";
  }
  function result(data) {
    const id = "r" + (report.results.length + 1);
    const item = {
      id,
      ruleVersion: "1.0",
      context: {},
      candidateIds: [],
      ...data,
      evidenceIds: distinct(data.evidenceIds),
      sections: distinct(data.sections),
    };
    for (const s of item.sections) (report.sections[s] ??= []).push(id);
    report.results.push(item);
    report.totals[item.status]++;
    return id;
  }
  function claim(data) {
    const id = "c" + (report.claims.length + 1);
    report.claims.push({ id, reasonCodes: [], ...data });
    return id;
  }
  for (const group of groups) {
    const rows = source[group],
      normalized = (raw[group] = []);
    const coverage = (report.coverage[group] = {
      status: "complete",
      observed: rows?.length ?? 0,
      eligible: 0,
      excluded: 0,
      unknown: 0,
      skipped: 0,
    });
    if (!Array.isArray(rows)) {
      diagnostic("MISSING_COLLECTION", group);
      continue;
    }
    if (source.snapshot.readyState === "loading") diagnostic("DOCUMENT_LOADING", group);
    for (const row of rows) {
      if (!validRow(group, row) || !raw.nodes[row.nodeId] || byOccurrence.has(row.occurrenceId)) {
        diagnostic("INVALID_OCCURRENCE", group);
        coverage.skipped++;
        continue;
      }
      const visibility = { clippers: [], disclosures: [], hiddenReasons: [], ...row.visibility };
      if (!Array.isArray(visibility.disclosures)) {
        visibility.state = "unknown";
        visibility.disclosures = [];
        diagnostic("INVALID_VISIBILITY", group);
      }
      const entry = { ...row, visibility };
      normalized.push(entry);
      coverage[view(entry)]++;
      byOccurrence.set(row.occurrenceId, entry);
      if (!byNode.has(row.nodeId)) byNode.set(row.nodeId, []);
      byNode.get(row.nodeId).push(entry);
    }
  }
  for (const err of Array.isArray(source.errors) ? source.errors : [null]) {
    const stage = err?.stage;
    for (const group of Object.hasOwn(stages, stage) ? stages[stage] : groups)
      diagnostic(
        "COLLECTOR_ERROR",
        group,
        evidence(group, null, {
          field: "errors",
          stage: text(stage) ? stage : "unknown",
          nodeId: err?.nodeId,
          path: err?.path,
        }),
      );
  }
  for (const row of raw.priceSources) {
    const o = row.offer;
    if (
      [o.cardId, o.headingId, o.labelId, o.periodId].some((id) => id != null && !raw.nodes[id]) ||
      (row.kind === "range" && !text(row.endAmount)) ||
      (o.cardId && row.areas.product && o.cardId !== row.areas.product)
    ) {
      diagnostic(
        "INVALID_PRICE_REFERENCE",
        "priceSources",
        evidence("priceSources", row, { field: "offer" }),
      );
    }
  }
  for (const row of raw.images) {
    for (const ref of [row.srcRef, row.urlRef, row.declaredRef, row.variant?.rawRef]) {
      if (
        ref !== undefined &&
        (!Number.isInteger(ref) ||
          ref < 0 ||
          !Array.isArray(raw.imageValues) ||
          !text(raw.imageValues[ref]))
      ) {
        diagnostic(
          "INVALID_IMAGE_REFERENCE",
          "images",
          evidence("images", row, { field: "imageValues" }),
        );
        break;
      }
    }
  }
  for (const group of ["visible", "hiddenTexts", "additionalTexts"])
    for (const row of raw[group]) {
      for (const ref of row.priceRefs ?? []) {
        if (
          !ref ||
          (ref.sourceId != null &&
            (!byOccurrence.has(ref.sourceId) || !String(ref.sourceId).startsWith("priceSources:")))
        ) {
          diagnostic("INVALID_PRICE_REFERENCE", "priceSources");
          diagnostic(
            "INVALID_PRICE_REFERENCE",
            group,
            evidence(group, row, { field: "priceRefs" }),
          );
          break;
        }
      }
    }
  return {
    raw,
    report,
    policy,
    measurements,
    byNode,
    byOccurrence,
    masked,
    visibility: view,
    complete,
    evidence,
    diagnostic,
    result,
    claim,
    sharedText,
  };
}
