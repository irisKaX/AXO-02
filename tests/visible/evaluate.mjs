// Compare what AXO read with prices transcribed by hand from screenshots.
// Three separate questions for every expected price (issue 13, 08):
//   found     was this amount in this currency read at all
//   assigned  is everything said about it true: product, variant, mode, role,
//             current state, tax, period, unit, kind, and the place on the page
//   compared  is the verdict against structured data and the FAQ right
// Nothing here uses the matching of the Analyzer. Every looseness in a name is
// written in the expectation as `names` or `variants`, where it can be reviewed.
export const flat = (text) =>
  String(text ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+]+/gu, " ")
    .trim();
const numeric = (value) =>
  value == null
    ? null
    : typeof value === "number"
      ? value
      : Number(String(value).replace(/\s/gu, "").replace(",", "."));

export function mode(text) {
  const t = flat(text);
  if (!t) return null;
  if (/samostatně|před o2 spolu|nemáte tarif/u.test(t)) return "standalone";
  if (/o2 spolu|máte tarif/u.test(t)) return "o2-spolu";
  return null;
}
export function tax(text) {
  const t = flat(text);
  return /\bbez dph\b/u.test(t) ? "without" : /\b(?:s|vč|včetně) dph\b/u.test(t) ? "included" : null;
}
// Intervals in the words of the page, as the older sets were transcribed.
const intervals = { měsíc: ["billing:1M", null], měsíčně: ["billing:1M", null], "na 12 měsíců": ["duration:12M"], "první měsíc": ["intro:1M"] };
const roleOf = { installment: "instalment" };
const selling = ["current", "promotional"];

/** The reading of one report, with the place of every price on the page. */
export function observed(snapshot, report) {
  const sources = new Map(snapshot.priceSources.map((p) => [p.occurrenceId, p]));
  return (report?.visiblePrices ?? []).map((v) => {
    const source = sources.get(v.sourceId);
    return {
      id: v.id,
      sourceId: v.sourceId,
      // The amount must stand in the very text that the source points to.
      linked: !!source && numeric(source.amount) === numeric(v.amount) && Object.hasOwn(snapshot.nodes, source.nodeId),
      nodeId: source?.nodeId ?? null,
      product: v.product.name,
      variant: v.variant.text,
      label: v.label ?? null,
      mode: v.variant.mode,
      tax: v.variant.tax ?? null,
      role: v.role,
      from: v.from,
      amount: numeric(v.amount),
      currency: v.currency,
      current: v.current,
      origin: v.origin ?? null,
      kind: v.kind,
      period: v.period.normalized,
      unit: v.unit ?? null,
      status: v.status,
      reason: v.reasonCode,
      structured: v.comparisons.filter((c) => c.source === "structured" && (c.field ?? "price") === "price"),
      faq: v.comparisons.filter((c) => c.source === "faq"),
    };
  });
}

/**
 * Whose price is it, judged only by where the names stand on the page: climb
 * from the price to the first ancestor whose text holds a name of the page.
 */
export function places(snapshot, names) {
  const wanted = [...new Set(names.map(flat))].filter(Boolean).sort((a, b) => b.length - a.length);
  const held = new Map();
  for (const row of [...snapshot.headings, ...snapshot.visible]) {
    if (row.visibility?.hidden) continue;
    let text = ` ${flat(row.text ?? row.value)} `;
    const here = [];
    for (const name of wanted)
      if (text.includes(` ${name} `)) {
        here.push(name);
        text = text.replaceAll(` ${name} `, " · ");
      }
    if (!here.length) continue;
    for (let id = row.nodeId, i = 0; id && i < 256; id = snapshot.nodes[id]?.parentId, i++) {
      if (!held.has(id)) held.set(id, new Set());
      for (const name of here) held.get(id).add(name);
    }
  }
  return (nodeId) => {
    for (let id = nodeId, i = 0; id && i < 256; id = snapshot.nodes[id]?.parentId, i++) {
      if (["main", "body", "html"].includes(snapshot.nodes[id]?.tag)) return null;
      if (held.has(id)) return held.get(id);
    }
    return null;
  };
}

const namesOf = (want) => [want.product, ...(want.names ?? [])].map(flat);
function marks(want, got) {
  const role = roleOf[want.role] ?? want.role;
  const texts = [want.variant, ...(want.variants ?? [])];
  const wantedMode = want.mode ?? mode(want.variant);
  const wantedTax = want.tax ?? tax(want.variant);
  const names = wantedMode || wantedTax ? null : want.variant;
  const labelled = !!names && texts.some((t) => ` ${flat(got.variant)} ${flat(got.label)} ${flat(got.product)} `.includes(` ${flat(t)} `));
  const all = {
    product: namesOf(want).includes(flat(got.product)),
    mode: (got.mode ?? null) === wantedMode,
    // Words that are neither a mode nor a tax basis may be missing (listed as
    // `omitted`), but no other words may stand in their place.
    variant: !names || labelled || !got.variant || !!tax(got.variant),
    role: got.role === role,
    table: (want.kind === "table") === (got.kind === "table"),
    source: got.linked,
  };
  if (selling.includes(role)) all.current = got.current === (want.current ?? true);
  if (["previous", "following"].includes(role)) all.current = got.current !== true;
  if (wantedTax || got.tax === "without") all.tax = (got.tax ?? "included") === (wantedTax ?? "included");
  if (want.period !== undefined) all.period = (intervals[want.period] ?? [want.period]).includes(got.period ?? null);
  if (want.unit !== undefined) all.unit = (got.unit ?? null) === want.unit;
  if (want.from !== undefined) all.from = !!got.from === want.from;
  if (got.owner && !want.apart) all.place = namesOf(want).some((n) => got.owner.has(n));
  return Object.defineProperty(all, "omitted", { value: !!names && !labelled });
}
const weight = { product: 32, mode: 16, place: 12, role: 8, tax: 8, current: 4, variant: 4, table: 2, period: 1, unit: 1, from: 1, source: 1 };

/** Verdict of one source: difference beats match, everything else is open. */
const verdict = (list) =>
  list.some((c) => c.status === "FAIL") ? "difference" : list.some((c) => c.status === "PASS") ? "match" : "none";
/**
 * `declared` in an expectation is the price of the same offer in the structured
 * data, transcribed separately (null = no such offer). `contradictions` lists
 * the only differences that really exist on the page.
 */
function compare(want, got, contradictions) {
  const out = {};
  for (const source of ["structured", "faq"]) {
    const list = got[source];
    const seen = verdict(list);
    const known = contradictions.find((c) => c.id === want.id && c.source === source);
    const row = { seen, ...(seen === "none" ? { reason: list[0]?.reasonCode ?? "NOT_COMPARED" } : {}) };
    const declared = source === "structured" ? want.declared : undefined;
    const truth =
      known || (declared != null && declared !== want.amount)
        ? "difference"
        : declared === null
          ? "none"
          : declared !== undefined
            ? "match"
            : null;
    row.truth = truth;
    const amounts = (status) => list.filter((c) => c.status === status).map((c) => numeric(c.declared));
    if (seen === "difference")
      row.ok = truth === "difference" && (!known?.declared || amounts("FAIL").includes(known.declared));
    // A match has to be one: the same number, and no known contradiction.
    else if (seen === "match") row.ok = truth !== "difference" && truth !== "none" && amounts("PASS").every((x) => x === want.amount);
    else row.ok = null;
    if (row.ok === false) row.error = seen === "difference" ? "FALSE_DIFFERENCE" : "FALSE_MATCH";
    out[source] = row;
  }
  return out;
}

export function evaluate(page, view, list, snapshot) {
  const wanted = page.prices.filter((p) => p.views.includes(view));
  const contradictions = page.contradictions ?? [];
  if (snapshot) {
    const owner = places(snapshot, page.prices.flatMap(namesOf));
    list = list.map((got) => ({ ...got, owner: got.nodeId ? owner(got.nodeId) : null }));
  }
  const pairs = [];
  for (const want of wanted)
    for (const got of list) {
      if (got.amount !== want.amount || got.currency !== want.currency) continue;
      // An opened answer repeats prices, it is not the card that was transcribed.
      if (got.origin === "faq") continue;
      const m = marks(want, got);
      const value = Object.entries(m).reduce((sum, [k, ok]) => sum + (ok ? weight[k] : 0), 0);
      pairs.push({ want, got, marks: m, value: value + (got.status === "READ" ? 0.5 : 0) });
    }
  pairs.sort((a, b) => b.value - a.value);
  const done = new Map(),
    used = new Set();
  for (const pair of pairs)
    if (!done.has(pair.want) && !used.has(pair.got)) {
      done.set(pair.want, pair);
      used.add(pair.got);
    }
  const rows = wanted.map((want) => {
    const pair = done.get(want);
    const base = { id: want.id, product: want.product, variant: want.variant, role: want.role, amount: want.amount };
    if (!pair) return { ...base, found: false, assigned: false, outcome: "lost", reason: "NOT_FOUND" };
    const { got, marks: m } = pair;
    const wrong = Object.keys(m).filter((k) => !m[k]);
    const row = {
      ...base,
      found: true,
      assigned: got.status === "READ" && !wrong.length,
      checked: Object.keys(m).length,
      ...(m.omitted ? { omitted: want.variant } : {}),
      read: { product: got.product, variant: got.variant, label: got.label, mode: got.mode, tax: got.tax, role: got.role, current: got.current, period: got.period, unit: got.unit, kind: got.kind },
      compared: compare(want, got, contradictions),
    };
    if (got.status !== "READ") return { ...row, outcome: "unknown", reason: got.reason };
    // Admitting that an amount is a mere mention is a loss, not a false claim.
    if (got.role === "mention" && !m.role) return { ...row, outcome: "unknown", reason: "ROLE_MENTION" };
    if (wrong.length) return { ...row, outcome: "wrong", reason: wrong.map((x) => x.toUpperCase()).join("+") };
    return { ...row, outcome: "read", reason: "READ" };
  });
  const extra = [],
    noted = [];
  for (const got of list) {
    if (used.has(got) || got.status !== "READ") continue;
    const { id, product, variant, amount, role, kind, current } = got;
    const twin = [...used].find(
      (u) => u.amount === amount && u.role === role && u.mode === got.mode && flat(u.product) === flat(product),
    );
    const allowed = (page.repeated ?? []).some((r) => r.amount === amount && (!r.product || flat(r.product) === flat(product)));
    // A current price nobody transcribed is a claim too much. A price of the
    // same offer shown twice is counted once and listed.
    const target = current === true && !twin && !allowed ? extra : noted;
    target.push({ id, product, variant, amount, role, kind, ...(twin ? { repeats: twin.id } : {}) });
  }
  // A verdict on a price that nobody expected is an error like any other.
  for (const got of list)
    if (!used.has(got) && [...got.structured, ...got.faq].some((c) => c.status === "FAIL"))
      if (!contradictions.some((c) => c.amount === got.amount))
        extra.push({ id: got.id, product: got.product, amount: got.amount, role: got.role, verdict: "FAIL" });
  const missed = contradictions
    .filter((c) => (c.views ?? [view]).includes(view) && wanted.some((w) => w.id === c.id))
    .filter((c) => rows.find((r) => r.id === c.id)?.compared?.[c.source]?.seen !== "difference");
  return { rows, extra, noted, missed };
}

export function totals(rows) {
  const count = (f) => rows.filter(f).length;
  const sources = (f) => rows.reduce((n, r) => n + Object.values(r.compared ?? {}).filter(f).length, 0);
  return {
    visible: rows.length,
    found: count((r) => r.found),
    assigned: count((r) => r.assigned),
    omitted: count((r) => r.assigned && r.omitted),
    unknown: count((r) => r.outcome === "unknown"),
    wrong: count((r) => r.outcome === "wrong"),
    lost: count((r) => r.outcome === "lost"),
    comparable: count((r) => ["match", "difference"].includes(r.compared?.structured.truth)),
    unstated: count((r) => !r.compared || r.compared.structured.truth === null),
    compared: count((r) => (r.compared?.structured.seen ?? "none") !== "none"),
    match: count((r) => r.compared?.structured.seen === "match"),
    difference: count((r) => r.compared?.structured.seen === "difference"),
    falseMatch: sources((c) => c.error === "FALSE_MATCH"),
    falseDifference: sources((c) => c.error === "FALSE_DIFFERENCE"),
  };
}

/** What got worse by ID. A verdict that turned into UNKNOWN is a loss. */
export function regressions(before, after) {
  const byId = new Map(after.map((r) => [r.id, r]));
  const out = [];
  for (const old of before) {
    const now = byId.get(old.id);
    if (!now) out.push({ id: old.id, what: "missing" });
    else {
      if (old.assigned && !now.assigned) out.push({ id: old.id, what: `assigned → ${now.outcome} ${now.reason}` });
      for (const source of ["structured", "faq"]) {
        const [a, b] = [old.compared?.[source], now.compared?.[source]];
        if (a && a.seen !== "none" && a.ok !== false && (b?.seen ?? "none") !== a.seen)
          out.push({ id: old.id, what: `${source}: ${a.seen} → ${b?.seen ?? "none"} ${b?.reason ?? ""}`.trim() });
      }
    }
  }
  return out;
}
/** Exit code of a whole run. Incomplete evidence never looks like success. */
export const exitCode = ({ blocked, errors }) => (errors ? 1 : blocked ? 3 : 0);
