import {
  attr,
  closest,
  content,
  hasPrivate,
  headingSelector,
  isPrivate,
  matches,
  parent,
  read,
} from "./dom.js";

const candidates =
  'h1,h2,h3,h4,h5,h6,p,span,strong,li,article,section,[class*="price" i],[class*="card" i],div';
const cards =
  '.d3-tariff,.product-card,.product,.ProductCard,.plan,.tile,.card,[itemtype$="/Product"],article';
const scopes =
  cards +
  ",.d3-tariffs__top,.d3-tariffs,.d3-faq__question,.d3-faq,section,details";
const tableSelector = 'table,[role="table"],[role="grid"]';
const cellSelector =
  'th,td,[role="cell"],[role="rowheader"],[role="columnheader"]';

// Without a leading boundary, S24 999 and O2 199 are parsed as thousands.
// Keep amounts as decimal strings, including signs and both ends of a range.
const number = String.raw`(?:\d{1,3}(?:[. \u00a0\u202f]\d{3})+|\d+)(?:[.,]\d{1,2}|,[-–])?`;
const unit = String.raw`(?:Kč|CZK|€|EUR|korun(?:y|a)?)`;
const cost = new RegExp(
  String.raw`(?<![\p{L}\p{N}_])(?:([+−-]?)(${unit})[ \u00a0\u202f]*)?([+−-]?${number})(?:\s*[-–—]\s*([+−-]?${number}))?(?:\s*(${unit})(?!\p{L}))?`,
  "giu",
);

function normalize(raw) {
  return raw
    .replace(/\s|,[-–]|\.(?=\d{3}(?!\d))/g, "")
    .replace(",", ".")
    .replace("−", "-");
}

export function amounts(text) {
  const result = [];
  for (const match of text.matchAll(cost)) {
    const [raw, sign, prefix, start, end, suffix] = match;
    if (!prefix && !suffix) continue;
    const currency = /^(€|EUR)$/i.test(prefix || suffix) ? "EUR" : "CZK";
    result.push({
      raw,
      amount: normalize((sign || "") + start),
      currency,
      offset: match.index,
      ...(end ? { kind: "range", endAmount: normalize(end) } : {}),
    });
  }
  return result;
}

// Never infer a product from the first heading of a multi-product block.
// A single heading or an unbroken sibling group supplies evidence.
function headingFor(el, headings) {
  if (matches(el, headingSelector)) return el;
  const block = closest(el, scopes);
  if (!block) return null;
  if (!headings.has(block)) {
    const nodes = Element.prototype.querySelectorAll.call(
      block,
      headingSelector,
    );
    headings.set(
      block,
      Array.from(nodes).filter((h) => !isPrivate(h)),
    );
  }
  const titles = headings.get(block);
  if (!titles.length)
    return Element.prototype.querySelector.call(block, ":scope > summary");
  if (titles.length === 1) {
    const title = titles[0];
    const location = Node.prototype.compareDocumentPosition.call(el, title);
    if (
      location &
      (Node.DOCUMENT_POSITION_PRECEDING | Node.DOCUMENT_POSITION_CONTAINED_BY)
    )
      return title;
    return null;
  }
  for (let node = el; node && node !== block; node = parent(node)) {
    for (
      let prev = read(node, "previousElementSibling");
      prev;
      prev = read(prev, "previousElementSibling")
    ) {
      if (matches(prev, headingSelector)) {
        const before = read(prev, "previousElementSibling");
        if (isPrivate(prev) || (before && matches(before, headingSelector)))
          return null;
        return prev;
      }
      if (Element.prototype.querySelector.call(prev, headingSelector))
        return null;
    }
  }
  return null;
}

// HTML table headers and scope provide stronger evidence than page headings.
// Use logical columns including row/col spans, and don't guess across headers.
function tableContexts(index) {
  const tables = new Map();
  function grid(table) {
    const cells = new Map();
    const labels = [];
    const rows = [
      ...Element.prototype.querySelectorAll.call(table, 'tr,[role="row"]'),
    ].filter((row) => closest(row, tableSelector) === table);
    const occupied = [];
    rows.forEach((row, y) => {
      let x = 0;
      for (const cell of Element.prototype.querySelectorAll.call(
        row,
        cellSelector,
      )) {
        if (closest(cell, 'tr,[role="row"]') !== row) continue;
        while (occupied[x] > y) x++;
        const width = cell.colSpan || 1;
        const height = cell.rowSpan === 0 ? rows.length - y : cell.rowSpan || 1;
        if (index.id(cell)) {
          const position = { x, y, width, height };
          cells.set(cell, position);
          if (
            matches(cell, "th,[role=rowheader],[role=columnheader]") ||
            x === 0 ||
            y === 0 ||
            closest(cell, "thead")
          )
            labels.push([cell, position]);
        }
        for (let i = 0; i < width; ++i) occupied[x++] = y + height;
      }
    });
    return { cells, labels };
  }
  return (el) => {
    const cell = closest(el, cellSelector);
    const table = cell && closest(cell, tableSelector);
    if (!table) return null;
    if (!tables.has(table)) tables.set(table, grid(table));
    const { cells, labels } = tables.get(table);
    const pos = cells.get(cell);
    if (!pos) return null;
    const headers = attr(cell, "headers")?.trim().split(/\s+/);
    const rows = [],
      columns = [];
    for (const [candidate, p] of labels) {
      if (
        candidate === cell ||
        (headers && !headers.includes(attr(candidate, "id")))
      )
        continue;
      const scope = attr(candidate, "scope") || attr(candidate, "role");
      const header = matches(
        candidate,
        "th,[role=rowheader],[role=columnheader]",
      );
      const firstRow = p.y === 0 || closest(candidate, "thead");
      if (
        p.y <= pos.y &&
        p.y + p.height > pos.y &&
        p.x < pos.x &&
        (header || p.x === 0) &&
        !["col", "columnheader"].includes(scope)
      )
        rows.push(candidate);
      if (
        p.x < pos.x + pos.width &&
        p.x + p.width > pos.x &&
        p.y < pos.y &&
        (header || firstRow) &&
        !["row", "rowheader"].includes(scope)
      )
        columns.push(candidate);
    }
    const label = (options) => {
      if (options.length !== 1) return null;
      const name = content(options[0]).trim();
      return name && !amounts(name).length ? options[0] : null;
    };
    const row = label(rows),
      column = label(columns);
    return {
      tableId: index.id(table),
      cellId: index.id(cell),
      row: content(row).trim(),
      rowId: index.id(row),
      column: content(column).trim(),
      columnId: index.id(column),
    };
  };
}

function cardFor(el, title) {
  const block = title && closest(el, cards);
  if (!block || !matches(block, "article")) return block;
  // A generic article may contain several individually titled tiles.
  if (block.querySelectorAll(headingSelector).length === 1) return block;
  for (let n = parent(el); n && n !== block; n = parent(n)) {
    if (
      Node.prototype.contains.call(n, title) &&
      Element.prototype.querySelectorAll.call(n, headingSelector).length === 1
    )
      return n;
  }
  return null;
}

function priceBox(el, index, name, savings) {
  const card = cardFor(el, name);
  const box = closest(
    el,
    '.d3-tariff__price-comparison__box,.price-box,[itemtype$="/Offer"]',
  );
  const old = closest(el, "s,del,.old-price");
  const label =
    box &&
    Element.prototype.querySelector.call(box, ":scope > .d3-text,.price-label");
  const container = closest(box, ".d3-tariff__price-container");
  const period =
    container &&
    Element.prototype.querySelector.call(
      container,
      ".d3-tariff__price-comparison__legal",
    );
  const previous =
    box && Element.prototype.querySelector.call(box, "s,del,.old-price");
  // Record the markup basis. Do not compare offers or assert commercial validity.
  const paired =
    previous &&
    content(previous).trim() &&
    closest(el, "strong,ins,.sale-price");
  return {
    cardId: index.id(card),
    cardDomId: card ? attr(card, "id") : null,
    headingId: index.id(name),
    name: content(name).trim(),
    boxId: index.id(box),
    label: content(label).trim(),
    labelId: index.id(label),
    period: content(period).trim(),
    periodId: index.id(period),
    role: savings
      ? "savings"
      : old
        ? "regular"
        : paired
          ? "promotional"
          : "unknown",
    basis: savings
      ? "savings-label"
      : old
        ? "struck/old-price"
        : paired
          ? "emphasis-with-old-price"
          : null,
    previousId: index.id(previous),
  };
}

export function textEvidence(data, index) {
  const rows = [],
    sources = new Map();
  const tableFor = tableContexts(index);
  const headings = new Map();
  data.additionalTexts = [];

  function extract(text, guard) {
    const found = amounts(text);
    // Never derive a free-standing number (which would lose its sensitive label).
    return found.length && guard.unsafeText(text) ? [] : found;
  }

  function record(ctx, via, match, text, node, textIndex = null) {
    const { el, add } = ctx;
    const table = tableFor(el);
    const heading = table ? null : headingFor(el, headings);
    const context = table
      ? [table.row, table.column].filter(Boolean).join(" · ")
      : content(heading).trim();
    const previous = read(el, "previousSibling");
    const prefix =
      previous?.nodeType === Node.TEXT_NODE && !isPrivate(previous)
        ? previous.data
        : "";
    const savings =
      /(?:ušetříte|úspora|ušetřete|savings?|save)\s*:?\s*$/iu.test(
        prefix + text.slice(0, match.offset),
      );
    const source = add("priceSources", {
      ...match,
      via,
      textIndex,
      offer: priceBox(el, index, heading, savings),
      context,
      contextStatus: (table ? table.rowId && table.columnId : context)
        ? "known"
        : "unknown",
      ...(table ? { table } : {}),
    });
    // The element alone is insufficient to order direct text around a span.
    const occurrence = { source, node };
    for (let n = el; n; n = parent(n)) {
      if (!sources.has(n)) sources.set(n, []);
      sources.get(n).push(occurrence);
    }
    return source;
  }
  function textRow(ctx, group, value, via, textIndex = null) {
    const { el, add } = ctx;
    const h = headingFor(el, headings);
    const matches = extract(value, ctx.privacy);
    const row = add(group, {
      value,
      via,
      ...(textIndex !== null ? { textIndex } : {}),
      context: content(h).trim(),
      headingId: index.id(h),
      prices: matches.map((m) => m.raw),
      priceRefs: [],
      aggregates: [],
      containsCollapsed: false,
    });
    rows.push({ row, ctx, matches });
  }
  function collect(ctx) {
    const { el, layout } = ctx;
    if (
      matches(el, "script,style,noscript,template,title") ||
      closest(el, "head")
    )
      return;
    const direct = [];
    read(el, "childNodes").forEach((node, i) => {
      if (
        node.nodeType !== Node.TEXT_NODE ||
        isPrivate(node) ||
        !node.data.trim()
      )
        return;
      direct.push([node.data, i]);
      for (const m of extract(node.data, ctx.privacy))
        record(ctx, "textNode", m, node.data, node, i);
    });

    // Keep the 1.0 candidate set for comparisons. Never read aggregate innerText
    // of an ancestor containing private content, even through a slot.
    const legacy = matches(el, candidates);
    const extra = matches(el, "td,th,button,[role=button],[role=cell],p,li");
    if ((legacy || extra) && !hasPrivate(el)) {
      const checked = layout.inspect(el).check;
      const value = (
        checked
          ? (read(el, "innerText") ?? read(el, "textContent"))
          : content(el)
      ).trim();
      const original =
        legacy &&
        (value.length <= 500 || matches(el, 'article,[class*="card" i]'));
      if (value && (original || extra)) {
        const group = original
          ? checked
            ? "visible"
            : "hiddenTexts"
          : "additionalTexts";
        textRow(ctx, group, value, checked ? "innerText" : "textContent");
        return;
      }
    }
    // Preserve direct fragments, not every oversized ancestor's full subtree.
    // Plain anchor text already has a dedicated occurrence under links.
    if (matches(el, "a[href]") && !hasPrivate(el)) return;
    for (const [value, i] of direct)
      textRow(ctx, "additionalTexts", value, "textNode", i);
  }

  function resolve() {
    const byElement = new Map(rows.map(({ ctx, row }) => [ctx.el, row]));
    for (const { row, ctx, matches } of rows.reverse()) {
      const { el } = ctx;
      const ancestor = parent(el);
      for (let n = ancestor; n; n = parent(n)) {
        const container = byElement.get(n);
        if (!container || container.via === "textNode") continue;
        container.aggregates.push(row.occurrenceId);
        container.containsCollapsed ||=
          row.visibility.collapsed === true || row.containsCollapsed;
        if (row.visibility.hidden || row.containsHidden)
          container.containsHidden = true;
        break;
      }
      const used = new Set();
      for (const m of matches) {
        const same = (x) =>
          x.amount === m.amount &&
          x.currency === m.currency &&
          x.endAmount === m.endAmount;
        const options = (sources.get(el) || []).filter(
          ({ source: s }) =>
            same(s) &&
            (row.via !== "textNode" ||
              (s.nodeId === row.nodeId && s.textIndex === row.textIndex)),
        );
        options.sort((a, b) =>
          a.node === b.node
            ? a.source.offset - b.source.offset
            : Node.prototype.compareDocumentPosition.call(a.node, b.node) &
                Node.DOCUMENT_POSITION_FOLLOWING
              ? -1
              : 1,
        );
        // Opacity-zero descendants still contribute to innerText. Use their
        // real hidden sources, never a new visible copy on the parent.
        const ambiguous =
          options.length > 0 && options.length !== matches.filter(same).length;
        let source = options.find(({ source: s }) => !used.has(s))?.source;
        if (!source && !ambiguous && !row.containsHidden)
          source = record(ctx, row.via, m, row.value, el);
        if (source) used.add(source);
        row.priceRefs.push({
          ...m,
          sourceId: ambiguous || !source ? null : source.occurrenceId,
          relation:
            ambiguous || !source
              ? "unknown"
              : source.nodeId === row.nodeId
                ? "own"
                : "descendant",
          ...(ambiguous
            ? { candidates: options.map(({ source: s }) => s.occurrenceId) }
            : {}),
        });
        if (source?.visibility.collapsed === true) row.containsCollapsed = true;
        if (source?.visibility.hidden) row.containsHidden = true;
      }
    }
  }
  return { collect, resolve };
}
