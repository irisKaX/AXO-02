import {
  attr,
  closest,
  content,
  hasPrivate,
  headingSelector,
  isMasked,
  isPrivate,
  matches,
  parent,
  read,
  readableMask,
  publicText,
} from "./dom.js";
import { marker } from "./privacy.js";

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
// Words before an amount that do not belong to a product name (iPhone 15 490 Kč).
const priceWords =
  /^(?:od|do|za|z|ze|na|o|a|i|cena|ceny|cenu|ceně|celkem|jen|pouze|nyní|teď|už|jenom|sleva|slevu|slevou|ušetříte|ušetřete|úspora|až|bonus|odměna|odměnu|kredit|hodnota|hodnotě|místo|původně|běžně|měsíčně|ročně|from|to|for|only|price|now|save|was)$/iu;

function normalize(raw) {
  return raw
    .replace(/\s|,[-–]|\.(?=\d{3}(?!\d))/g, "")
    .replace(",", ".")
    .replace("−", "-");
}

// Bind only a complete pair of delimiters within one line. A second
// independent price or a different currency cannot complete the first one.
const gap = String.raw`[ \t\u00a0\u202f]`;
const between = new RegExp(
  String.raw`(?<![\p{L}\p{N}_])od${gap}+(?:(?:(${number})(?:${gap}*(${unit}))?|[?….-]+)${gap}+)?do${gap}+(${number})${gap}*(${unit})(?!\p{L})`,
  "giu",
);
const currencyOf = (unit) => /^(€|EUR)$/i.test(unit) ? "EUR" : "CZK";

function wordRanges(text) {
  const ranges = [];
  if (!/\bod\s/i.test(text)) return ranges;
  for (const match of text.matchAll(between)) {
    const [raw, low, first, high, last] = match;
    const currency = currencyOf(last);
    if (first && currencyOf(first) !== currency) continue;
    if (!low) {
      ranges.push({ raw, amount: normalize(high), currency, offset: match.index,
        amountStatus: "ambiguous" });
      continue;
    }
    const amount = normalize(low), endAmount = normalize(high);
    const item = { raw, amount, endAmount, currency, offset: match.index, kind: "range" };
    if (Number(amount) >= Number(endAmount)) item.amountStatus = "ambiguous";
    ranges.push(item);
  }
  return ranges;
}

export function amounts(text) {
  const result = [];
  if (!/\d/.test(text) || !/Kč|CZK|€|EUR|korun/i.test(text)) return result;
  const ranges = wordRanges(text);
  let next = 0;
  for (const match of text.matchAll(cost)) {
    while (next < ranges.length && ranges[next].offset <= match.index)
      result.push(ranges[next++]);
    const range = ranges[next - 1];
    if (range && match.index < range.offset + range.raw.length) continue;
    const [raw, sign, prefix, start, end, suffix] = match;
    if (!prefix && !suffix) continue;
    const currency = currencyOf(prefix || suffix);
    const item = {
      raw,
      amount: normalize((sign || "") + start),
      currency,
      offset: match.index,
    };
    const word = text
      .slice(Math.max(0, match.index - 40), match.index)
      .match(/([\p{L}\p{N}+-]+)[ \u00a0]+$/u)?.[1];
    const named = Boolean(word && !prefix && !priceWords.test(word));
    let doubt = null;
    if (end) {
      const low = normalize(start),
        high = normalize(end);
      const year = /^(?:19|20)\d\d$/.test(start) && /\s/.test(raw);
      if (suffix && (Number(high) <= Number(low) || year)) {
        // "Internet 500 – 499 Kč" and "2026 – 499 Kč" have a separator.
        const at = match.index + raw.lastIndexOf(end);
        item.raw = text.slice(at, match.index + raw.length);
        item.offset = at;
        item.amount = high;
        doubt = low;
      } else {
        item.kind = "range";
        item.endAmount = high;
        // "Internet 100 - 299 Kč" may name a 100 Mb/s service.
        if (named && new RegExp("\\s[-–—]\\s").test(raw)) doubt = high;
      }
    } else if (named) {
      // An ordinary space can separate "iPhone 15" from "490 Kč".
      const parts = start.match(/^[+−-]?\d{1,2} (\d{3}.*)$/);
      if (parts && !/^\p{Ll}+$/u.test(word)) doubt = normalize(parts[1]);
    }
    if (doubt !== null) {
      item.amountStatus = "ambiguous";
      item.alternatives = [doubt];
    }
    result.push(item);
  }
  return next === ranges.length ? result : result.concat(ranges.slice(next));
}

// Never infer a product from the first heading of a multi-product block.
// A single heading or an unbroken sibling group supplies evidence.
// "Cena", "Obsah" or a bare amount describes part of a product, not its name.
const partName =
  /^(?:cen[ay]|cenik|cena (?:za|mesicne|celkem|sluzby|tarifu|bez|s|vcetne) ?.*|kolik (?:to )?stoji|mesicne|mesicni (?:cena|platba)|jednorazove|platba|popis|obsah|parametry|specifikace|detaily?|podrobnosti|informace|vyhody|benefity|bonusy?|sleva|akce|nabidka|co (?:ziskate|obsahuje|je v cene|dostanete)|v cene|vase cena|pric(?:e|es|ing)|description|details|overview|features|benefits|specifications|what.?s included)$/;
const level = (h) => Number(read(h, "localName")[1]);
function isPart(h) {
  const text = content(h);
  const found = amounts(text);
  let rest = text;
  for (const m of found) rest = rest.replace(m.raw, "");
  rest = rest
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z\d.]+/g, " ")
    .trim();
  return (
    partName.test(rest) ||
    (found.length > 0 && /^(?:od|do|za|jen|mesicne|mesic|rocne)?$/.test(rest))
  );
}
// Climb from a subheading to the preceding higher heading in the same card.
// An intervening block with such a heading is another product: give up.
function titleAbove(h) {
  const card = closest(h, cards);
  const limit = card || closest(h, scopes);
  let rank = level(h);
  for (let node = h; node && node !== limit; node = parent(node)) {
    for (
      let prev = read(node, "previousElementSibling");
      prev;
      prev = read(prev, "previousElementSibling")
    ) {
      if (matches(prev, headingSelector)) {
        if (level(prev) >= rank) continue;
        if (isPrivate(prev)) return null;
        if (!isPart(prev)) return prev;
        rank = level(prev);
        continue;
      }
      const inner = Array.from(
        Element.prototype.querySelectorAll.call(prev, headingSelector),
      ).filter((x) => level(x) < rank);
      if (inner.length > 1 || (inner.length && prev !== firstChild(node)))
        return null;
      // A card header can wrap its single title.
      if (inner.length) return isPrivate(inner[0]) ? null : inner[0];
    }
  }
  return null;
}
const firstChild = (node) => read(parent(node), "firstElementChild");

function headingFor(el, headings) {
  if (!headings.has("resolved")) headings.set("resolved", new Map());
  const resolved = headings.get("resolved");
  const h = nearestHeading(el, headings);
  if (!h || !matches(h, headingSelector)) return h;
  if (!resolved.has(h)) resolved.set(h, isPart(h) ? titleAbove(h) : h);
  // Context follows document order, independently of product-name confidence.
  // Consecutive unrelated headings are already ambiguous in headingsBefore.
  return resolved.get(h);
}

// Remember the last heading before each child, so siblings are read only once.
function headingsBefore(container, headings) {
  if (!headings.has("siblings")) headings.set("siblings", new Map());
  const siblings = headings.get("siblings");
  if (!siblings.has(container)) {
    const result = new Map();
    let last;
    for (const child of read(container, "children")) {
      result.set(child, last);
      if (matches(child, headingSelector)) {
        const before = read(child, "previousElementSibling");
        last =
          isPrivate(child) ||
          (before && matches(before, headingSelector) && !isPart(child))
            ? null
            : child;
      } else if (Element.prototype.querySelector.call(child, headingSelector)) {
        last = wrappedHeading(child);
      }
    }
    siblings.set(container, result);
  }
  return siblings.get(container);
}
// A wrapper that contains only a descriptive subheading continues its card.
function wrappedHeading(el) {
  const inner = Element.prototype.querySelectorAll.call(el, headingSelector);
  return inner.length === 1 && !isPrivate(inner[0]) && isPart(inner[0])
    ? inner[0]
    : null;
}

function nearestHeading(el, headings) {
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
    // undefined: no heading so far. null: heading cannot be assigned.
    const found = headingsBefore(parent(node), headings).get(node);
    if (found !== undefined) return found;
  }
  return null;
}

// HTML table headers and scope provide stronger evidence than page headings.
// Use logical columns including row/col spans, and don't guess across headers.
function tableContexts(index) {
  const tables = new Map();
  function grid(table) {
    const cells = new Map();
    // Index labels by row and column: do not compare every cell with every label.
    const labels = { rows: [], columns: [] };
    const store = (index, from, size, value) => {
      for (let i = from; i < from + size; i++) (index[i] ??= []).push(value);
    };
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
          ) {
            store(labels.rows, y, Math.min(height, rows.length - y), [
              cell,
              position,
            ]);
            store(labels.columns, x, width, [cell, position]);
          }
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
    const usable = (candidate) =>
      candidate !== cell &&
      (!headers || headers.includes(attr(candidate, "id")));
    const scopeOf = (candidate) =>
      attr(candidate, "scope") || attr(candidate, "role");
    const isHeader = (candidate) =>
      matches(candidate, "th,[role=rowheader],[role=columnheader]");
    for (const [candidate, p] of labels.rows[pos.y] ?? []) {
      if (
        usable(candidate) &&
        p.x < pos.x &&
        (isHeader(candidate) || p.x === 0) &&
        !["col", "columnheader"].includes(scopeOf(candidate))
      )
        rows.push(candidate);
    }
    for (let x = pos.x; x < pos.x + pos.width; x++)
      for (const [candidate, p] of labels.columns[x] ?? []) {
        // Two labels are already ambiguous. The list is in row order.
        if (p.y >= pos.y || columns.length > 1) break;
        if (
          usable(candidate) &&
          !columns.includes(candidate) &&
          (isHeader(candidate) || p.y === 0 || closest(candidate, "thead")) &&
          !["row", "rowheader"].includes(scopeOf(candidate))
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

const question =
  '.d3-faq__question,details,[itemtype$="/Question"],[itemtype$="/FAQPage"],.d3-faq,.faq';
const savingWord = String.raw`(?:ušetř[ií]te|ušetřete|úspora|savings?|save|slev[ay])`;
const savingBefore = new RegExp(
  "(?:^|[^\\p{L}])" +
    savingWord +
    String.raw`\s*(?:až|celkem|navíc|o|up to)?\s*:?\s*$`,
  "iu",
);
const savingAfter = new RegExp("^\\s*(?:" + savingWord + ")(?!\\p{L})", "iu");
// Read a neighbouring label inside the same small price block. Stop at another
// amount: it may own that label.
function isSaving(el, node, text, match) {
  const before = text.slice(0, match.offset),
    after = text.slice(match.offset + match.raw.length);
  if (
    savingBefore.test(before) ||
    (savingAfter.test(after) && !amounts(after.slice(0, 60)).length)
  )
    return true;
  function neighbour(direction, own) {
    if (own.trim()) return "";
    let from = node === el ? null : node;
    for (let n = el, i = 0; n && i < 3; i++) {
      for (
        let side = read(from ?? n, direction);
        from && side;
        side = read(side, direction)
      ) {
        const type = read(side, "nodeType");
        const value =
          type === Node.TEXT_NODE
            ? isPrivate(side)
              ? ""
              : publicText(side)
            : type === Node.ELEMENT_NODE &&
                !matches(side, "script,style,noscript,template")
              ? content(side)
              : "";
        if (!value.trim()) continue;
        if (value.length > 60 || amounts(value).length) return "";
        // "399 Kč · úspora · 100 Kč": the label belongs to the second amount.
        const beyond =
          direction === "nextSibling" && read(side, "nextElementSibling");
        return beyond && amounts(content(beyond)).length ? "" : value;
      }
      if (matches(n, scopes + ",.price-box,li,td,th,p")) return "";
      from = n;
      n = parent(n);
    }
    return "";
  }
  return (
    savingBefore.test(neighbour("previousSibling", before)) ||
    savingAfter.test(neighbour("nextSibling", after))
  );
}

function priceBox(el, index, title, savings, headings) {
  // A question or a section heading is context, not evidence of a product.
  const found = cardFor(el, title);
  const asked =
    title &&
    (/\?\s*$/.test(content(title)) ||
      (closest(el, question) &&
        (!found ||
          Node.prototype.contains.call(found, closest(el, question)))));
  const card = asked ? null : found;
  // Scope product identity to the actual card (including article tiles).
  // A subordinate title needs independent evidence such as its own price
  // subheading. A peer count or a higher heading outside the tile is irrelevant.
  let name = card ? title : null;
  if (name && matches(name, headingSelector)) {
    const ranks = headings.get("ranks");
    if (!ranks.has(card)) {
      let rank = 7;
      const titles = headings.get(card) ??
        Element.prototype.querySelectorAll.call(card, headingSelector);
      for (const h of titles)
        if (!isPrivate(h) && !isPart(h)) rank = Math.min(rank, level(h));
      ranks.set(card, rank);
    }
    if (level(name) > ranks.get(card)) {
      const local = nearestHeading(el, headings);
      if (!local || local === name || !isPart(local)) name = null;
    }
  }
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
    nameStatus: content(name).trim() ? "known" : "unknown",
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
  const headings = new Map([["ranks", new WeakMap()]]);
  data.additionalTexts = [];

  // A range split by emphasis is one occurrence. Index its exact offsets
  // before visiting children so another identical price stays independent.
  const covered = new WeakMap();
  const pendingRanges = new WeakMap();
  function bindRanges(ctx, runs) {
    for (const nodes of runs) {
      const bounds = new Map();
      let text = "";
      const parts = [];
      for (const node of nodes) {
        const value = !node ? "\n" : isPrivate(node) ? marker : publicText(node);
        const part = { node, from: text.length, to: text.length + value.length };
        parts.push(part);
        for (let n = node; n && n !== ctx.el; n = parent(n)) {
          if (!bounds.has(n)) bounds.set(n, { from: part.from });
          bounds.get(n).to = part.to;
        }
        text += value;
      }
      for (const m of wordRanges(text)) {
        const end = m.offset + m.raw.length;
        const hit = parts.filter((p) => p.node && p.from < end && p.to > m.offset);
        if (hit.length < 2 || !ctx.privacy.isPublic(text, m.offset, m.raw.length))
          continue;
        // Use the smallest enclosing element, not the block where the inline
        // run was indexed. Otherwise a wrapped range appears twice on resolve.
        let owner = parent(hit[0].node);
        while (owner && owner !== ctx.el && !Node.prototype.contains.call(owner, hit.at(-1).node))
          owner = parent(owner);
        if (!owner || !index.id(owner)) continue;
        const visible = ctx.layout.inspect(owner).check;
        if (hit.some(({ node }) => ctx.layout.inspect(parent(node)).check !== visible))
          continue;
        const local = bounds.get(owner);
        const start = local?.from ?? 0;
        const value = text.slice(start, local?.to);
        if (!pendingRanges.has(owner)) pendingRanges.set(owner, []);
        pendingRanges.get(owner).push({ match: { ...m, offset: m.offset - start }, value });
        for (const [node, { from, to }] of bounds) {
          if (from >= end || to <= m.offset) continue;
          if (from <= m.offset && to >= end) continue;
          if (!covered.has(node)) covered.set(node, []);
          covered.get(node).push([Math.max(0, m.offset - from), Math.min(to, end) - from]);
        }
      }
    }
  }

  function extract(text, guard, node) {
    // Never derive a free-standing number (which would lose its sensitive label).
    const ranges = covered.get(node);
    return amounts(text).filter((m) =>
      !ranges?.some(([a, b]) => a <= m.offset && m.offset < b) &&
      guard.isPublic(text, m.offset, m.raw.length),
    );
  }

  function rowMatches(el, value, guard, textIndex) {
    if (textIndex !== null)
      return extract(value, guard, read(el, "childNodes")[textIndex]);
    const found = extract(value, guard);
    const intervals = covered.get(el);
    if (!intervals || !found.length) return found;
    const offset = Math.max(0, content(el).indexOf(value));
    return found.filter((m) => !intervals.some(
      ([a, b]) => a <= offset + m.offset && offset + m.offset < b,
    ));
  }

  function record(ctx, via, match, text, node, textIndex = null) {
    const { el, add } = ctx;
    const table = tableFor(el);
    const heading = table ? null : headingFor(el, headings);
    const context = table
      ? [table.row, table.column].filter(Boolean).join(" · ")
      : content(heading).trim();
    const savings = isSaving(el, node, text, match);
    const source = add("priceSources", {
      ...match,
      via,
      textIndex,
      offer: priceBox(el, index, heading, savings, headings),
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
    const matches = rowMatches(el, value, ctx.privacy, textIndex);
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
    const runs = index.phrases.get(el);
    if (runs) bindRanges(ctx, runs);
    for (const { match, value } of pendingRanges.get(el) ?? [])
      record(ctx, "textContent", match, value, el);
    const direct = [];
    read(el, "childNodes").forEach((node, i) => {
      if (isMasked(node)) return direct.push([marker, i]);
      if (
        node.nodeType !== Node.TEXT_NODE ||
        isPrivate(node) ||
        !publicText(node).trim()
      )
        return;
      const value = publicText(node);
      direct.push([value, i]);
      for (const m of extract(value, ctx.privacy, node))
        record(ctx, "textNode", m, value, node, i);
    });

    // Keep the 1.0 candidate set for comparisons. Never read aggregate innerText
    // of an ancestor containing private content, even through a slot.
    const legacy = matches(el, candidates);
    const extra = matches(el, "td,th,button,[role=button],[role=cell],p,li");
    const partial = hasPrivate(el) && readableMask(el);
    if ((legacy || extra) && (!hasPrivate(el) || partial)) {
      const checked = layout.inspect(el).check;
      const value = (
        checked && !partial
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
        textRow(
          ctx,
          group,
          value,
          checked && !partial ? "innerText" : "textContent",
        );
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
