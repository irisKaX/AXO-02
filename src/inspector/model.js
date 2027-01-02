// One sealed snapshot and the report made from it, joined into the data that a
// user interface shows. Nothing is measured or judged again here: amounts, words
// and verdicts come from the core, this module only links them by identity. A
// pair that does not belong together, or a link that leads nowhere, is refused.
import { ANALYZER_VERSION } from "../analyzer/report.js";

export const INTERFACE_VERSION = "1.1";
export const SECTIONS = [
  "metadata",
  "openGraph",
  "robots",
  "headings",
  "links",
  "actions",
  "images",
  "structuredData",
  "prices",
];

export class CoreError extends Error {
  constructor(code, detail) {
    super(detail ? `${code}: ${detail}` : code);
    this.code = code;
  }
}
const refuse = (detail) => {
  throw new CoreError("INCONSISTENT_RESULT", detail);
};

// The groups of the snapshot a section is made of, and the sections of the report.
const origin = {
  metadata: [["meta"], ["metadata"]],
  openGraph: [["blocks"], []],
  headings: [["headings"], ["headings"]],
  links: [["links"], []],
  actions: [["links", "additionalTexts"], []],
  images: [["images"], ["images"]],
  structuredData: [["blocks"], ["structuredData"]],
  prices: [
    ["priceSources", "visible"],
    ["offers", "faq"],
  ],
};
const NOT_COLLECTED = (key) => ({ key, state: "unavailable", reason: "NOT_COLLECTED" });

/** The two halves have to come from the same document, snapshot and producer. */
const COLLECTIONS = [...new Set(Object.values(origin).flatMap(([groups]) => groups))];
// An announced price is a note for the card and out of scope for the rule.
const sameStatus = (rule, card) => rule === card || (rule === "NOT_APPLICABLE" && card === "INFO");
const amountOf = (value) =>
  Number(
    String(value)
      .replace(/\s/gu, "")
      .replace(",", ".")
      .replace(/[-–]+$/u, ""),
  );
export function pair(snapshot, report) {
  if (report?.diagnostics?.some((d) => d.code === "UNSUPPORTED_INPUT"))
    throw new CoreError("UNSUPPORTED_INPUT");
  if (report?.outputVersion !== "1.0" || !Array.isArray(report.results))
    throw new CoreError("UNSUPPORTED_REPORT", String(report?.outputVersion));
  // Both parts are built together. Another version is a mistake of the build.
  if (report.analyzerVersion !== ANALYZER_VERSION)
    throw new CoreError("UNSUPPORTED_REPORT", String(report.analyzerVersion));
  if (report.snapshotId !== snapshot?.snapshot?.id) refuse("snapshotId");
  if (report.documentId !== snapshot.snapshot.documentId) refuse("documentId");
  if (report.collectorVersion !== snapshot.version) refuse("collectorVersion");
  // A collection that is not there was not read. It must not look like an empty one.
  for (const name of COLLECTIONS) if (!Array.isArray(snapshot[name])) refuse("no " + name);
  if (report.scope?.time !== snapshot.time) refuse("time");

  const occurrences = new Map();
  for (const rows of Object.values(snapshot))
    if (Array.isArray(rows))
      for (const row of rows)
        if (row?.occurrenceId && !occurrences.has(row.occurrenceId))
          occurrences.set(row.occurrenceId, row);
  const evidence = new Map();
  for (const e of report.evidence) {
    const row = e.occurrenceId === undefined ? null : occurrences.get(e.occurrenceId);
    if (e.snapshotId !== report.snapshotId) refuse("evidence " + e.id);
    if (row === undefined || (row && !e.occurrenceId.startsWith(e.collection + ":")))
      refuse("evidence " + e.id);
    if (e.nodeId && !snapshot.nodes[e.nodeId]) refuse("evidence node " + e.id);
    // Microdata and RDFa: a value of the block has an element of its own.
    const at = e.field === "evidence" ? row?.evidence?.[e.evidenceIndex] : row;
    if (row && e.nodeId !== at?.nodeId) refuse("evidence node " + e.id);
    if (evidence.has(e.id)) refuse("evidence twice " + e.id);
    evidence.set(e.id, e);
  }
  const results = new Map();
  for (const r of report.results) {
    if (r.evidenceIds.some((id) => !evidence.has(id))) refuse("result " + r.id);
    if (results.has(r.id)) refuse("result twice " + r.id);
    results.set(r.id, r);
  }
  for (const [name, ids] of Object.entries(report.sections))
    if (ids.some((id) => !results.has(id))) refuse("section " + name);
  const entities = new Set(report.entities.map((e) => e.id));
  for (const v of report.visiblePrices) {
    const row = occurrences.get(v.sourceId);
    if (!v.sourceId.startsWith("priceSources:") || row?.nodeId !== v.nodeId)
      refuse("price " + v.id);
    if (v.evidenceIds.some((id) => !evidence.has(id))) refuse("price evidence " + v.id);
    if (amountOf(row.amount) !== amountOf(v.amount)) refuse("amount " + v.id);
    for (const c of v.comparisons) {
      if (c.offerId && !entities.has(c.offerId)) refuse("offer of " + v.id);
      if (!c.resultId) {
        // A verdict without a finding cannot be explained to anybody.
        if (c.status === "PASS" || c.status === "FAIL") refuse("comparison " + v.id);
        continue;
      }
      const r = results.get(c.resultId);
      if (!r || r.context?.sourceId !== v.sourceId || !sameStatus(r.status, c.status))
        refuse("comparison " + v.id);
      if (c.offerId && r.offerId && c.offerId !== r.offerId) refuse("offer of " + v.id);
      if (
        (c.status === "PASS" || c.status === "FAIL") &&
        c.field === "price" &&
        String(r.actual?.normalized) !== String(c.declared)
      )
        refuse("declared of " + v.id);
    }
  }
  return { occurrences, evidence, results };
}

const place = (row) => ({
  id: row.occurrenceId,
  nodeId: row.nodeId,
  path: row.path.trim(),
  visibility: row.visibility.state,
  collapsed: row.visibility.collapsed ?? null,
});
const url = (value, base) => {
  try {
    return new URL(value, base);
  } catch {
    return null;
  }
};

function linkKind(row, page) {
  if (!row.raw.trim()) return "empty";
  const to = row.url ? url(row.url) : null;
  if (!to) return "invalid";
  if (row.anchor) return "anchor";
  if (to.protocol === "tel:") return "phone";
  if (to.protocol === "mailto:") return "email";
  if (!/^https?:$/.test(to.protocol)) return "other";
  return to.origin === page?.origin ? "internal" : "external";
}

function image(row, values) {
  const read = (key) =>
    Number.isInteger(row[key + "Ref"]) ? values?.[row[key + "Ref"]] : row[key];
  const address = read("url") ?? null;
  const mime = /^data:image\/([\w+-]+)/i.exec(address ?? "")?.[1];
  const ext = /\.([a-z0-9]{2,5})$/i.exec((address ?? "").split(/[?#]/)[0])?.[1];
  const format = (row.kind === "SVG" ? "svg" : mime || ext || "")
    .toLowerCase()
    .replace("jpeg", "jpg")
    .replace("svg+xml", "svg");
  return {
    ...place(row),
    kind: row.kind,
    url: address,
    declared: read("declared") ?? null,
    selected: row.selected,
    descriptor: row.descriptor || null,
    media: row.variant?.media ?? null,
    alt:
      row.alt === undefined
        ? { state: "not-applicable", value: null }
        : row.alt === null
          ? { state: "missing", value: null }
          : { state: row.alt.trim() ? "present" : "empty", value: row.alt },
    format: format
      ? { value: format, basis: row.kind === "SVG" ? "element" : mime ? "mime" : "url" }
      : null,
    availability: row.availability,
    loading: row.loading ?? null,
    naturalSizePx: row.natural ? { width: row.natural[0], height: row.natural[1] } : null,
    renderedSizeCssPx: row.size ? { width: row.size[0], height: row.size[1] } : null,
  };
}

// The verdict about the amount, as the core decided it. Other fields, such as the
// currency or the conditions, stay in the comparisons.
const unmatched = {
  NOT_CURRENT: "Částka není platná cena nabídky, proto se s deklarací neporovnává.",
  NO_DECLARED_OFFER: "Strukturovaná data stránky neobsahují žádnou nabídku s cenou.",
  NO_CONFIRMED_COUNTERPART: "Žádná deklarovaná nabídka nemá s kartou doloženou vazbu.",
};
function amountVerdict(item, results, declared) {
  const about = item.comparisons.filter((c) => c.field === "price" || !c.field);
  const has = (status) => about.find((c) => c.status === status);
  if (!item.current)
    return { state: "not-compared", reasonCode: "NOT_CURRENT", explanation: unmatched.NOT_CURRENT };
  // A source that was read explains more than one that is not there.
  const open = about.find((x) => x.status === "UNKNOWN" && x.reasonCode !== "NO_DECLARED_OFFER" && (x.explanation || results.get(x.resultId)?.explanation));
  const c = has("FAIL") ?? has("PASS") ?? open ?? has("UNKNOWN") ?? has("INFO");
  const reasonCode = c?.reasonCode ?? (declared ? "NO_CONFIRMED_COUNTERPART" : "NO_DECLARED_OFFER");
  return {
    state: { FAIL: "mismatch", PASS: "match" }[c?.status] ?? "unverified",
    reasonCode,
    explanation:
      c?.explanation ?? results.get(c?.resultId)?.explanation ?? unmatched[reasonCode] ?? null,
  };
}

const firstValue = (entity, key) => entity.fields?.[key]?.[0]?.value ?? null;

export function buildData(snapshot, report) {
  const { occurrences, evidence, results } = pair(snapshot, report);
  const page = url(snapshot.url);

  const findings = {};
  const byNode = new Map(),
    byOccurrence = new Map();
  const note = (map, key, id) => map.set(key, (map.get(key) ?? new Set()).add(id));
  for (const r of results.values()) {
    const proofs = r.evidenceIds.map((id) => evidence.get(id));
    const own = snapshot.nodes[r.subjectId] ? r.subjectId : null;
    if (own) note(byNode, own, r.id);
    else if (occurrences.has(r.subjectId)) note(byOccurrence, r.subjectId, r.id);
    else for (const e of proofs) if (e.occurrenceId) note(byOccurrence, e.occurrenceId, r.id);
    findings[r.id] = {
      id: r.id,
      ruleId: r.ruleId,
      status: r.status,
      severity: r.severity,
      basis: r.basis,
      reasonCode: r.reasonCode,
      explanation: r.explanation ?? null,
      property: r.propertyKey ?? null,
      expected: r.expected ?? null,
      actual: r.actual ?? null,
      context: r.context,
      subjectId: r.subjectId ?? null,
      productId: r.productId ?? null,
      offerId: r.offerId ?? null,
      sections: r.sections,
      evidenceIds: r.evidenceIds,
    };
  }
  const of = (section) => (row) =>
    [...(byNode.get(row.nodeId) ?? []), ...(byOccurrence.get(row.occurrenceId) ?? [])].filter(
      (id) => findings[id].sections.some((s) => origin[section][1].includes(s)),
    );
  const findingsOf = Object.fromEntries(Object.keys(origin).map((s) => [s, of(s)]));
  const listed = (rows, section, read) =>
    rows.map((row) => ({ ...read(row), findingIds: [...new Set(findingsOf[section](row))] }));

  const coverageOf = (groups) => {
    const rows = groups.map((g) => ({ group: g, ...report.coverage[g] }));
    return {
      status: rows.every((r) => r.status === "complete") ? "complete" : "partial",
      groups: Object.fromEntries(rows.map(({ group, ...rest }) => [group, rest])),
      reasons: [
        ...new Set(
          report.diagnostics.filter((d) => groups.includes(d.collection)).map((d) => d.code),
        ),
      ],
    };
  };
  const section = (name, items, more = {}) => {
    const [groups, parts] = origin[name];
    const coverage = coverageOf(groups);
    const findingIds = [...new Set(parts.flatMap((p) => report.sections[p] ?? []))];
    return {
      state: coverage.status === "partial" ? "partial" : items.length ? "ready" : "empty",
      count: items.length,
      items,
      findingIds,
      coverage,
      ...more,
    };
  };
  // The core leaves damaged rows out and says so in its coverage. They are not
  // shown as if they had been checked.
  const rows = (group) =>
    (Array.isArray(snapshot[group]) ? snapshot[group] : []).filter(
      (row) =>
        occurrences.get(row?.occurrenceId) === row &&
        typeof row.path === "string" &&
        row.visibility &&
        snapshot.nodes[row.nodeId],
    );

  const metadata = section(
    "metadata",
    listed(rows("meta"), "metadata", (row) => ({
      ...place(row),
      key: row.key,
      value: row.value,
      lengthUtf16: row.value === null ? null : row.value.length,
    })),
    {
      unavailable: ["canonical", "keywords", "viewport", "hreflang", "twitter"].map(NOT_COLLECTED),
    },
  );
  metadata.missing =
    metadata.coverage.status === "complete"
      ? ["title", "description"].filter((key) => !metadata.items.some((x) => x.key === key))
      : [];

  const social = report.entities
    .filter((e) => e.kind === "OpenGraph")
    .flatMap((e) =>
      Object.entries(e.fields).flatMap(([property, values]) =>
        values.map(({ value, evidenceId }) => {
          const row = occurrences.get(evidence.get(evidenceId).occurrenceId);
          const address = /(?:image|url|video|audio)(?::(?:url|secure_url))?$/.test(property);
          const full = address && typeof value === "string" ? url(value, page) : null;
          return {
            ...place(row),
            property,
            value,
            absoluteUrl: full && /^https?:$/.test(full.protocol) ? full.href : null,
            evidenceId,
          };
        }),
      ),
    );
  const openGraph = section("openGraph", social, {
    unavailable: ["renderedPreview", "remoteImage"].map((key) => ({
      key,
      state: "unavailable",
      reason: "REQUIRES_EXTERNAL_SERVICE",
    })),
  });
  openGraph.missing =
    openGraph.coverage.status === "complete"
      ? ["og:title", "og:description", "og:image", "og:url", "og:type"].filter(
          (key) => !social.some((x) => x.property === key),
        )
      : [];

  // What the page asks for and what a search engine did with it are two facts.
  // The Collector reads neither.
  const robots = {
    state: "unavailable",
    count: 0,
    items: [],
    findingIds: [],
    coverage: null,
    directive: { state: "unavailable", reason: "NOT_COLLECTED", index: null, follow: null },
    indexed: { state: "unavailable", reason: "REQUIRES_SEARCH_ENGINE", value: null },
  };

  const headings = section(
    "headings",
    listed(rows("headings"), "headings", (row) => ({
      ...place(row),
      level: row.level,
      text: row.text,
    })),
  );
  headings.missingH1 =
    headings.coverage.status === "complete" && !headings.items.some((h) => h.level === 1);

  const linkRows = rows("links").map((row) => ({
    ...place(row),
    text: row.text,
    kind: linkKind(row, page),
    href: row.raw,
    url: row.url || null,
    addressId: row.addressId ?? null,
    action: row.action,
    masked: row.private,
    target: row.targetAttribute ?? null,
    rel: row.rel ?? null,
    http: { state: "unavailable", reason: "NOT_CHECKED" },
    findingIds: [],
  }));
  const links = section("links", linkRows, {
    uniqueAddresses: new Set(linkRows.map((l) => l.addressId ?? l.url).filter(Boolean)).size,
  });
  // Links that act as buttons, and buttons with a text of their own. What a
  // button does after a click is not known.
  const buttons = ["visible", "additionalTexts", "hiddenTexts"].flatMap(rows).filter((row) => {
    const node = snapshot.nodes[row.nodeId];
    return node?.tag === "button" || (node?.role === "button" && node.tag !== "a");
  });
  const actions = section(
    "actions",
    [
      ...linkRows.filter((l) => l.action).map((l) => ({ ...l, element: "link", linkId: l.id })),
      ...buttons.map((row) => ({
        ...place(row),
        element: "button",
        linkId: null,
        text: row.value,
        url: null,
        purpose: { state: "unavailable", reason: "NOT_COLLECTED" },
        findingIds: [],
      })),
    ],
    { limits: ["BUTTONS_WITH_TEXT_ONLY"] },
  );

  const pictures = listed(rows("images"), "images", (row) => image(row, snapshot.imageValues));
  const images = section("images", pictures, {
    elements: new Set(pictures.map((i) => i.nodeId)).size,
  });

  const compared = new Map();
  const anyOffer = report.entities.some((e) => e.kind === "Offer" || e.kind === "AggregateOffer");
  const visible = report.visiblePrices.map((v) => {
    const row = occurrences.get(v.sourceId);
    for (const c of v.comparisons)
      if (c.offerId) compared.set(c.offerId, (compared.get(c.offerId) ?? new Set()).add(v.id));
    return {
      ...place(row),
      priceId: v.id,
      raw: row.raw,
      amount: v.amount,
      endAmount: v.endAmount ?? null,
      currency: v.currency,
      from: v.from,
      kind: v.kind,
      current: v.current,
      role: v.role,
      read: { status: v.status, reasonCode: v.reasonCode },
      product: v.product,
      subject: v.subject ?? null,
      variant: v.variant,
      period: v.period,
      unit: v.unit ?? null,
      label: v.label ?? null,
      previousId: v.previousId,
      verdict: amountVerdict(v, results, anyOffer),
      comparisons: v.comparisons,
      evidenceIds: [...new Set(v.evidenceIds)],
      findingIds: [...new Set(v.comparisons.map((c) => c.resultId).filter(Boolean))],
    };
  });
  const owners = new Map();
  for (const r of report.relations)
    if (r.relation === "offers") owners.set(r.to, [...(owners.get(r.to) ?? []), r.from]);
  const names = new Map(report.entities.map((e) => [e.id, firstValue(e, "name")]));
  const declared = report.entities
    .filter((e) => e.kind === "Offer" || e.kind === "AggregateOffer")
    .map((e) => ({
      offerId: e.id,
      kind: e.kind,
      name: firstValue(e, "name"),
      products: (owners.get(e.id) ?? []).map((id) => ({ id, name: names.get(id) ?? null })),
      price: firstValue(e, "price"),
      lowPrice: firstValue(e, "lowPrice"),
      highPrice: firstValue(e, "highPrice"),
      currency: firstValue(e, "priceCurrency"),
      priceEvidenceId: (e.fields.price ?? e.fields.lowPrice)?.[0]?.evidenceId ?? null,
      evidenceIds: e.evidenceIds,
      comparedWith: [...(compared.get(e.id) ?? [])],
      findingIds: [...results.values()]
        .filter((r) => r.offerId === e.id || r.subjectId === e.id)
        .map((r) => r.id),
    }));
  const prices = section("prices", visible, {
    declared,
    withoutAmount: report.visibleWithoutAmount,
    summary: report.priceSummary,
  });

  const blocks = listed(rows("blocks"), "structuredData", (row) => ({
    ...place(row),
    kind: row.kind,
    type: row.type ?? null,
    property: row.property ?? null,
    raw: row.raw,
  }));
  for (const block of blocks) {
    const states = block.findingIds
      .map((id) => findings[id])
      .filter((f) => f.ruleId === "SD.READABLE");
    // null: the Collector withheld the content, nobody can say.
    block.readable =
      { PASS: true, FAIL: false }[
        states.find((f) => f.status !== "PASS")?.status ?? states[0]?.status
      ] ?? null;
  }
  const structuredData = section("structuredData", blocks, {
    entities: report.entities,
    relations: report.relations,
  });

  const sections = {
    metadata,
    openGraph,
    robots,
    headings,
    links,
    actions,
    images,
    structuredData,
    prices,
  };
  const partial = Object.values(sections).some((s) => s.state === "partial");
  const some = Object.values(sections).some((s) => s.count);
  const title = metadata.items.find((x) => x.key === "title" && x.value)?.value ?? null;
  return {
    completeness: partial || snapshot.errors?.length ? "partial" : some ? "full" : "empty",
    page: {
      url: snapshot.url,
      title,
      collectedAt: snapshot.time,
      source: "live-dom",
      readyState: snapshot.snapshot.readyState,
      viewportCssPx: snapshot.snapshot.viewport ?? null,
      scrollCssPx: snapshot.snapshot.scroll ?? null,
    },
    limits: {
      // Never part of a snapshot, whatever the page.
      never: ["ORIGINAL_HTML", "CLOSED_SHADOW_ROOTS", "CONTENT_NOT_LOADED_YET"],
      skippedFrames: snapshot.frames,
      collectorErrors: (snapshot.errors ?? []).length,
      protected: {
        applied: snapshot.redaction.applied,
        marker: snapshot.redaction.marker,
        omitted: snapshot.redaction.omitted,
      },
    },
    totals: report.totals,
    diagnostics: report.diagnostics,
    sections,
    findings,
    evidence: Object.fromEntries(evidence),
  };
}

export const identityOf = (report) => ({
  snapshotId: report.snapshotId,
  documentId: report.documentId,
});
export const versionsOf = (report) => ({
  collector: report.collectorVersion,
  analyzer: report.analyzerVersion,
  output: report.outputVersion,
  ruleset: report.rulesetVersion,
  policy: report.policyVersion,
});
