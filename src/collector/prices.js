import {
  closest,
  content,
  heading,
  headingSelector,
  parent,
  skip,
} from "./dom.js";

const candidates =
  'h1,h2,h3,h4,h5,h6,p,span,strong,li,article,section,[class*="price" i],[class*="card" i],div';
const scopes =
  '.d3-tariff,.d3-tariffs,.d3-faq__question,.d3-faq,article,section,[itemtype$="/Product"],.product,.product-card,.card,details';
const cost =
  /(?<!\d)(?:\d{1,3}(?:[. \u00a0\u202f]\d{3})+|\d+)(?:[.,]\d{1,2}|,[-–])?\s*(?:Kč|CZK|€|EUR)/giu;

export function amounts(text) {
  return Array.from(text.matchAll(cost), (m) => {
    const raw = m[0];
    const currency = /(Kč|CZK)$/i.test(raw) ? "CZK" : "EUR";
    const amount = raw
      .replace(/(Kč|CZK|€|EUR)$/i, "")
      .replace(/\s|,[-–]|\.(?=\d{3}(?!\d))/g, "")
      .replace(",", ".");
    return { raw, amount, currency, offset: m.index };
  });
}
function headingFor(el) {
  const block = closest(el, scopes);
  if (block) return heading(block) || block.querySelector(":scope > summary");
  return el.matches(headingSelector)
    ? el
    : heading(closest(el, '[class*="card" i]'));
}

function priceBox(el, index) {
  const card = closest(
    el,
    '.d3-tariff,.product-card,.product,[itemtype$="/Product"],article',
  );
  const box = closest(
    el,
    '.d3-tariff__price-comparison__box,.price-box,[itemtype$="/Offer"]',
  );
  const name = heading(card),
    old = closest(el, "s,del,.old-price");
  const label = box?.querySelector(":scope > .d3-text,.price-label");
  const period = closest(box, ".d3-tariff__price-container")?.querySelector(
    ".d3-tariff__price-comparison__legal",
  );
  const previous = box?.querySelector("s,del,.old-price");
  // Record the markup basis. Do not compare offers or assert commercial validity.
  const paired =
    previous &&
    content(previous).trim() &&
    closest(el, "strong,ins,.sale-price");
  return {
    cardId: index.id(card),
    cardDomId: card?.id || null,
    headingId: index.id(name),
    name: content(name).trim(),
    boxId: index.id(box),
    label: content(label).trim(),
    labelId: index.id(label),
    period: content(period).trim(),
    periodId: index.id(period),
    role: old ? "regular" : paired ? "promotional" : "unknown",
    basis: old ? "struck/old-price" : paired ? "emphasis-with-old-price" : null,
    previousId: index.id(previous),
  };
}

export function textEvidence(data, index) {
  const rows = [],
    sources = new Map();
  function record(ctx, via, match, textIndex = null) {
    const { el, add } = ctx;
    const source = add("priceSources", {
      ...match,
      via,
      textIndex,
      offer: priceBox(el, index),
      context: content(headingFor(el)).trim(),
    });
    // Index occurrences under DOM ancestors, never by amount alone.
    for (let n = el; n; n = n.parentElement) {
      if (!sources.has(n)) sources.set(n, []);
      sources.get(n).push(source);
    }
    return source;
  }
  function collect(ctx) {
    const { el, add, layout } = ctx;
    if (
      el.matches("script,style,noscript,template,title") ||
      closest(el, "head")
    )
      return;
    el.childNodes.forEach((node, i) => {
      if (node.nodeType === 3)
        for (const m of amounts(node.data)) record(ctx, "textNode", m, i);
    });
    if (!el.matches(candidates) || el.querySelector(skip)) return;
    const checked = layout.inspect(el).check;
    const value = (
      checked ? (el.innerText ?? el.textContent) : content(el)
    ).trim();
    if (
      !value ||
      (value.length > 500 && !el.matches('article,[class*="card" i]'))
    )
      return;
    const h = headingFor(el);
    const matches = amounts(value);
    const row = add(checked ? "visible" : "hiddenTexts", {
      value,
      via: checked ? "innerText" : "textContent",
      context: content(h).trim(),
      headingId: index.id(h),
      prices: matches.map((m) => m.raw),
      priceRefs: [],
      aggregates: [],
      containsCollapsed: false,
    });
    rows.push({ row, ctx, matches });
  }
  function resolve() {
    const byElement = new Map(rows.map(({ ctx, row }) => [ctx.el, row]));
    // Children first, so even prices split across inline tags have a source.
    for (const { row, ctx, matches } of rows.reverse()) {
      const { el } = ctx;
      const ancestor = parent(el);
      for (let n = ancestor; n; n = parent(n)) {
        const container = byElement.get(n);
        if (!container) continue;
        container.aggregates.push(row.occurrenceId);
        container.containsCollapsed ||=
          row.visibility.collapsed === true || row.containsCollapsed;
        break;
      }
      const used = new Set();
      for (const m of matches) {
        const same = (x) => x.amount === m.amount && x.currency === m.currency;
        const options = (sources.get(el) || []).filter(
          (s) =>
            same(s) &&
            (row.via === "textContent" || s.visibility.check !== false),
        );
        // Repeated amounts can only be paired by order if multiplicity agrees.
        const ambiguous =
          options.length > 0 && options.length !== matches.filter(same).length;
        let source = options.find((s) => !used.has(s));
        if (!source && !ambiguous) source = record(ctx, row.via, m);
        if (source) used.add(source);
        row.priceRefs.push({
          ...m,
          sourceId: ambiguous ? null : source.occurrenceId,
          relation: ambiguous
            ? "unknown"
            : source.nodeId === row.nodeId
              ? "own"
              : "descendant",
          ...(ambiguous
            ? { candidates: options.map((s) => s.occurrenceId) }
            : {}),
        });
        if (source?.visibility.collapsed === true) row.containsCollapsed = true;
      }
    }
  }
  return { collect, resolve };
}
