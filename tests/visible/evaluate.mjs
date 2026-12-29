// Compare what AXO read with prices transcribed by hand from screenshots.
// Nothing here depends on the Analyzer's own names, so that an error in its
// matching cannot hide in the evaluation.
export const flat = (text) =>
  String(text ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+]+/gu, " ")
    .trim();
const numeric = (value) =>
  typeof value === "number" ? value : Number(String(value).replace(/\s/gu, "").replace(",", "."));

export function mode(text) {
  const t = flat(text);
  if (!t) return null;
  if (/samostatně|před o2 spolu|nemáte tarif/u.test(t)) return "standalone";
  if (/o2 spolu|máte tarif/u.test(t)) return "o2-spolu";
  return null;
}
const roleOf = { installment: "instalment" };
const sameName = (a, b) => {
  const [x, y] = [flat(a), flat(b)];
  if (!x || !y) return false;
  return x === y || (" " + x + " ").includes(" " + y + " ") || (" " + y + " ").includes(" " + x + " ");
};

/** One common shape for both generations of AXO. */
export function observed(snapshot, report) {
  if (report?.visiblePrices)
    return report.visiblePrices.map((v) => ({
      sourceId: v.sourceId,
      product: v.product.name,
      variant: v.variant.text,
      mode: v.variant.mode,
      role: v.role,
      from: v.from,
      amount: numeric(v.amount),
      currency: v.currency,
      current: v.current,
      kind: v.kind,
      period: v.period.normalized,
      status: v.status,
      reason: v.reasonCode,
      structured: v.comparisons.filter((c) => c.source === "structured" && (!c.field || c.field === "price")),
      faq: v.comparisons.filter((c) => c.source === "faq"),
    }));
  // Collector 1.1.5 with Analyzer 1.0.4 had no reading of its own. The fairest
  // equivalent is every rendered amount with the name, label and role that the
  // Collector attached to it.
  const results = new Map();
  for (const r of report?.results ?? [])
    if (r.propertyKey === "price" && r.context?.sourceId)
      results.set(r.context.sourceId, [...(results.get(r.context.sourceId) ?? []), r]);
  return snapshot.priceSources
    .filter((p) => {
      const v = p.visibility;
      return (
        v.hidden === false && !v.collapsed && !v.disclosures?.some((d) => d?.collapsed !== false) &&
        !["header", "footer", "menu", "navigation", "megamenu", "dialog", "search"].some((a) => p.areas[a])
      );
    })
    .map((p) => {
      const product = p.offer.name || p.table?.row || null;
      const role = { regular: "current", savings: "savings", promotional: "promotional" }[p.offer.role] ?? null;
      return {
        sourceId: p.occurrenceId,
        product,
        variant: p.table?.column || p.offer.label,
        mode: mode(p.table?.column || p.offer.label),
        role: p.offer.basis === "struck/old-price" ? "previous" : (role ?? "current"),
        from: null,
        amount: numeric(p.amount),
        currency: p.currency,
        current: null,
        kind: p.table ? "table" : product ? "card" : "text",
        period: null,
        status: product ? "READ" : "UNASSIGNED",
        reason: product ? "COLLECTED" : "MISSING_PRODUCT_NAME",
        structured: results.get(p.occurrenceId) ?? [],
        faq: [],
      };
    });
}

function score(want, got) {
  if (got.amount !== want.amount || got.currency !== want.currency) return null;
  const role = roleOf[want.role] ?? want.role;
  const wantedMode = mode(want.variant);
  const marks = {
    product: sameName(want.product, got.product),
    variant: wantedMode ? got.mode === wantedMode : !got.mode || !!want.variant,
    role: got.role === role,
    table: (want.kind === "table") === (got.kind === "table"),
  };
  return { marks, value: (marks.product ? 8 : 0) + (marks.variant ? 4 : 0) + (marks.role ? 2 : 0) + (marks.table ? 1 : 0) };
}

export function evaluate(page, view, list) {
  const wanted = page.prices.filter((p) => p.views.includes(view));
  const pairs = [];
  for (const want of wanted)
    for (const got of list) {
      const s = score(want, got);
      if (s) pairs.push({ want, got, ...s });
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
    if (!pair) return { ...base, outcome: "lost", reason: "NOT_FOUND" };
    const { got, marks } = pair;
    const structured = got.structured.map((c) => c.status);
    const compared = structured.includes("FAIL") ? "difference" : structured.includes("PASS") ? "match" : "none";
    const row = {
      ...base,
      compared,
      ...(compared === "none" ? { comparedReason: got.structured[0]?.reasonCode ?? "NOT_COMPARED" } : {}),
      read: { product: got.product, variant: got.variant, role: got.role, period: got.period },
    };
    if (got.status !== "READ") return { ...row, outcome: "unknown", reason: got.reason };
    // The amount alone was found, but the wrong thing is said about it.
    if (!marks.product) return { ...row, outcome: "wrong", reason: "OTHER_PRODUCT" };
    if (!marks.variant) return { ...row, outcome: "wrong", reason: "OTHER_VARIANT" };
    if (!marks.role) {
      // Admitting that an amount is a mere mention is a loss, not a false claim.
      const claim = got.current === null || got.current || ["current", "promotional"].includes(want.role) === false;
      return { ...row, outcome: got.role === "mention" ? "unknown" : claim ? "wrong" : "unknown", reason: "ROLE_" + String(got.role).toUpperCase() };
    }
    return { ...row, outcome: "read", reason: "READ" };
  });
  // Claims of a current price that nobody saw on the page.
  const extra = list
    .filter((got) => !used.has(got) && got.current === true && got.status === "READ")
    .map(({ product, variant, amount, role, kind }) => ({ product, variant, amount, role, kind }));
  return { rows, extra };
}

export function totals(rows) {
  const count = (f) => rows.filter(f).length;
  return {
    visible: rows.length,
    read: count((r) => r.outcome === "read"),
    unknown: count((r) => r.outcome === "unknown"),
    wrong: count((r) => r.outcome === "wrong"),
    lost: count((r) => r.outcome === "lost"),
    comparable: count((r) => r.compared && r.compared !== "none"),
    match: count((r) => r.compared === "match"),
    difference: count((r) => r.compared === "difference"),
  };
}
