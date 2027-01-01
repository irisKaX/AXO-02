import {
  attr,
  closest,
  content,
  hasPrivate,
  isInline,
  isParagraph,
  headingSelector,
  isMasked,
  isPrivate,
  matches,
  parent,
  read,
  readableMask,
  publicText,
  flat,
} from "./dom.js";
import { collapse, marker } from "./privacy.js";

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
const number = String.raw`(?:\d{1,3}(?:[. \u00a0\u2009\u202f]\d{3})+|\d+)(?:[.,]\d{1,2}|,[-–])?`;
const unit = String.raw`(?:Kč|CZK|€|EUR|korun(?:y|a)?)`;
const cost = new RegExp(
  String.raw`(?<![\p{L}\p{N}_])(?:([+−-]?)(${unit})[ \u00a0\u202f]*)?([+−-]?${number})(?:(?:\s*[-–—]\s*|[ \u00a0]+až[ \u00a0]+)([+−-]?${number}))?(?:\s*(${unit})(?!\p{L}))?`,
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
// Callers read page text through flat() or a paragraph, where source line breaks
// are already spaces. A line break left here may separate two blocks.
const gap = String.raw`[^\S\r\n]`;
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

// A crossed out part is a price of its own even where both share one currency:
// <s>530</s> <b>317</b> Kč. Thousands never continue across such an edge. The
// struck number gets the currency of the amount right behind it.
const bare = new RegExp(String.raw`^\s*(${number})\s*$`, "u");
function amountsBetween(text, regions) {
  if (!regions.length) return amounts(text);
  const result = [];
  let implicit = null,
    from = 0;
  const read = (start, end, old) => {
    const part = text.slice(start, end);
    const found = amounts(part);
    for (const m of found) result.push({ ...m, offset: m.offset + start });
    const lead = found[0] && !/[\p{L}\p{N}]/u.test(part.slice(0, found[0].offset));
    if (implicit && lead) {
      implicit.currency = found[0].currency;
      result.splice(result.length - found.length, 0, implicit);
    }
    if (implicit && /[\p{L}\p{N}]/u.test(part)) implicit = null;
    const number = old && !found.length && bare.exec(part)?.[1];
    if (number)
      implicit = {
        raw: number,
        amount: normalize(number),
        currency: null,
        offset: start + part.indexOf(number),
        currencyStatus: "inherited",
      };
  };
  for (const [a, b] of regions) {
    if (a > from) read(from, a, false);
    read(a, b, true);
    from = b;
  }
  if (from < text.length) read(from, text.length, false);
  return result;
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

// Terms of purchase: payment, delivery, installation, fees. They can carry an
// amount of their own and still are not something the customer chooses.
const sectionName =
  /(?:^|[^a-z])(?:plat(?:b[aeuy]|eb|ebni\w*)|splat\w+|doruc\w+|doprav\w*|dodan\w+|dodac\w+|postovn\w+|poplat\w+|kauc\w+|instalac\w+|aktivac\w+|zrizen\w+|vracen\w+|reklamac\w+|zaruk\w+|podmin\w+|moznost\w*|zpusob\w*|servis\w*|faktur\w+|payments?|deliver\w+|shipping|terms|conditions|fees?|installation|activation|returns?|warranty)(?:[^a-z]|$)/;
// "Jak platit", "Proč zrovna my": an explanation, not something for sale.
const explaining = /^\s*(?:jak|proc|kde|kdy|kdo|kolik|co|how|why|where|when|what)\s/;
// "Co získáte v tarifu pro seniory" is the title of a card and names its tariff.
const contents = /^\s*co (?:ziska|dostane|obsahuje|zahrnuje|najde)\w*\s.*\b(?:tarif|balic|sluzb|predplatn|program)\w*\s+\S/;
const plain = (text) => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
function isSection(h) {
  const text = plain(content(h));
  return sectionName.test(text) || (explaining.test(text) && !contents.test(text));
}

// Which headings of a block name an offer? Collect evidence for all of them at
// once: rank, the heading above and the amounts that follow before the next one.
// - a heading of the highest rank names the block,
// - a subordinate heading names an offer only within a group: the heading above
//   has no price of its own (a starting price "od 199 Kč" belongs to the group)
//   and at least one more sibling heading is an offer under the same rule.
// Order, equal amounts and the wrapping elements play no role.
function offerTitles(block, headings) {
  if (!headings.has("offers")) headings.set("offers", new WeakMap());
  const cache = headings.get("offers");
  if (cache.has(block)) return cache.get(block);
  const titles = [];
  let current = null;
  (function visit(root) {
    for (const node of read(root, "childNodes")) {
      const type = read(node, "nodeType");
      if (type === Node.TEXT_NODE) {
        if (current && !isPrivate(node)) current.text += " " + flat(publicText(node));
      } else if (
        type === Node.ELEMENT_NODE &&
        !matches(node, "script,style,noscript,template") &&
        !isPrivate(node)
      ) {
        if (matches(node, headingSelector) && !isPart(node)) {
          let above = titles.at(-1);
          while (above && above.rank >= level(node)) above = above.above;
          current = {
            node,
            rank: level(node),
            above: above ?? null,
            section: isSection(node),
            text: "",
          };
          titles.push(current);
        } else visit(node);
      }
    }
  })(block);
  const top = Math.min(...titles.map((t) => t.rank));
  const products = titles.some((t) => !t.section);
  for (const t of titles) {
    const found = amounts(t.text);
    t.priced = found.length > 0;
    t.ownPrice = found.some(
      (m) => !/(?:^|\P{L})(?:od|from)\s+$/iu.test(t.text.slice(0, m.offset)),
    );
  }
  const candidate = (t) => t.priced && !t.section;
  const result = new Map();
  for (const t of titles) {
    const peers = titles.filter(
      (x) => x.above === t.above && x.rank === t.rank && candidate(x),
    );
    result.set(t.node, {
      // Terms next to a product are its subsection at any rank.
      section: t.section && products,
      top: t.rank === top,
      offer:
        t.rank > top &&
        candidate(t) &&
        Boolean(t.above) &&
        !t.above.ownPrice &&
        peers.length > 1,
    });
  }
  cache.set(block, result);
  return result;
}
// The smallest wrapper of one offer inside a group, if the markup has any.
function offerTile(el, title, card, headings) {
  const titles = offerTitles(card, headings);
  let tile = null;
  for (let n = parent(title); n && n !== card; n = parent(n)) {
    const own = [
      ...Element.prototype.querySelectorAll.call(n, headingSelector),
    ].filter((h) => titles.has(h));
    if (own.length !== 1) break;
    if (Node.prototype.contains.call(n, el)) {
      tile = n;
      break;
    }
  }
  return tile ?? card;
}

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
        // Two headings in a row are ambiguous, unless the second one is proven
        // to be the first offer of a group: Tarify, Start 199 Kč, Plus 299 Kč.
        const follows =
          before && matches(before, headingSelector) && !isPart(child);
        last =
          isPrivate(child) ||
          (follows &&
            !(
              level(child) > level(before) &&
              offerTitles(closest(child, scopes), headings).get(child)?.offer
            ))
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
        if (p.y >= pos.y || columns.length > 2) break;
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
    // "Cena" over "Samostatně" and "S O2 Spolu": a header of a group and the
    // header of this column. Only headers stacked from the edge of the table
    // without a gap belong together, the closest one names the column.
    const stacked = (all, axis, size) => {
      const options = all.filter((x) => content(x).trim());
      if (options.length < 2) return [options, []];
      const at = options.map((x) => cells.get(x));
      const joined = at.every((p, i) => p[axis] === (i ? at[i - 1][axis] + at[i - 1][size] : 0));
      const wider = axis === "y" ? "width" : "height";
      const grouping = at.every((p, i) => !i || p[wider] < at[i - 1][wider]);
      return joined && grouping && options.every(isHeader)
        ? [options.slice(-1), options.slice(0, -1)]
        : [options, []];
    };
    const [ownRows, rowGroups] = stacked(rows, "x", "width"),
      [ownColumns, columnGroups] = stacked(columns, "y", "height");
    const names = (list) => list.map((x) => content(x).trim()).filter(Boolean);
    const row = label(ownRows),
      column = label(ownColumns);
    return {
      tableId: index.id(table),
      cellId: index.id(cell),
      row: content(row).trim(),
      rowId: index.id(row),
      column: content(column).trim(),
      columnId: index.id(column),
      ...(columnGroups.length && column ? { columnGroups: names(columnGroups) } : {}),
      ...(rowGroups.length && row ? { rowGroups: names(rowGroups) } : {}),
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
const savingAfter = new RegExp("^\\s*(?:" + savingWord + ")(?!\\p{L})(?!\\s+(?:\\p{L}+\\s+)?(?:platí|neplatí|platná|lze|nelze|se|je|není|jen|pouze|získáte)(?!\\p{L}))", "iu");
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

// Prices outside a known comparison component: the smallest facts that a
// reader sees as one price are the amount, an optional struck price beside it
// and an optional time note. Any other word or a second current price means a
// wider block, whose parts cannot be assigned to this amount.
const struck = "s,del,strike,.old-price";
const timeUnit = String.raw`(?:den|dny|dnů|dní|týden|týdny|týdnů|měsíc|měsíce|měsíců|rok|roky|let)`;
const timeNote = new RegExp(
  String.raw`^(?:(?:\/ ?)?(?:(?:na|za) )?(?:prvn(?:í|ích) )?(?:\d{1,3} )?${timeUnit}|denně|týdně|měsíčně|ročně)$`,
  "iu",
);
// Which elements are crossed out, by their tag, class or style, and where their
// text lies in a string that was read from one of their ancestors.
function strikes(entries, layout) {
  const own = new Set(),
    around = new Set(),
    lists = new WeakMap();
  for (const { el } of entries) {
    if (matches(el, "script,style,noscript,template,head,head *")) continue;
    if (
      !matches(el, struck) &&
      !/line-through/.test(layout.style(el).textDecorationLine)
    )
      continue;
    own.add(el);
    for (let n = parent(el); n && !around.has(n); n = parent(n)) around.add(n);
  }
  const over = (el) => {
    for (let n = el; n; n = parent(n)) if (own.has(n)) return n;
    return null;
  };
  // Outermost crossed out elements inside, in document order.
  function inside(el) {
    if (!el || !around.has(el)) return [];
    if (!lists.has(el)) {
      const found = [];
      for (const n of Element.prototype.querySelectorAll.call(el, "*"))
        if (own.has(n) && !isPrivate(n) && !found.at(-1)?.contains(n)) found.push(n);
      lists.set(el, found);
    }
    return lists.get(el);
  }
  function regions(el, text) {
    const list = inside(el);
    if (!list.length || own.has(el)) return [];
    const result = [];
    let cursor = 0;
    (function visit(root) {
      for (const node of read(root, "childNodes")) {
        const type = read(node, "nodeType");
        if (type === Node.ELEMENT_NODE) {
          if (isPrivate(node)) continue;
          const at = result.length;
          visit(node);
          // Two halves of one crossed out number stay together.
          if (own.has(node) && result.length > at + 1)
            result.splice(at, result.length, [result[at][0], result.at(-1)[1]]);
          continue;
        }
        if (type !== Node.TEXT_NODE || isPrivate(node)) continue;
        const words = publicText(node).trim();
        if (!words) continue;
        let start = text.indexOf(words, cursor),
          length = words.length;
        if (start < 0 && /\s/.test(words)) {
          const pattern = new RegExp(
            words.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"),
            "gu",
          );
          pattern.lastIndex = cursor;
          const m = pattern.exec(text);
          if (m) [start, length] = [m.index, m[0].length];
        }
        // Text removed by CSS is missing from the rendered string.
        if (start < 0) continue;
        cursor = start + length;
        if (over(node.parentNode)) result.push([start, cursor]);
      }
    })(el);
    return result;
  }
  // The text of a small block as lines, and which crossed out element each part
  // belongs to.
  function view(el) {
    let text = "";
    const parts = [];
    (function visit(root) {
      for (const node of read(root, "childNodes")) {
        const type = read(node, "nodeType");
        if (type === Node.TEXT_NODE) {
          const value = isPrivate(node) ? "" : flat(publicText(node));
          const node0 = over(node.parentNode);
          const last = parts.at(-1);
          if (node0 && value.trim()) {
            if (last?.node === node0) last.to = text.length + value.length;
            else parts.push({ node: node0, from: text.length, to: text.length + value.length });
          }
          text += value;
        } else if (type === Node.ELEMENT_NODE && !matches(node, "script,style,noscript,template") && !isPrivate(node)) {
          const line = isInline(node) ? "" : "\n";
          text += line;
          visit(node);
          text += line;
        }
      }
    })(el);
    return { text, parts, regions: parts.map(({ from, to }) => [from, to]) };
  }
  return { own, over, inside, regions, view, amounts: (el, text) => amountsBetween(text, regions(el, text)) };
}
function priceBlock(el, card, crossed) {
  let found = null;
  for (let n = parent(el), i = 0; n && n !== card && i < 4; n = parent(n), i++) {
    if (isPrivate(n)) break;
    const text = flat(content(n));
    if (text.length > 120) break;
    const { text: lines, regions } = crossed.view(n);
    const prices = amountsBetween(lines, regions);
    const old = crossed.inside(n).filter((x) => /\d/.test(content(x)));
    if (
      old.length > 1 ||
      prices.length !== old.length + 1 ||
      prices.some((m) => m.kind === "range" || m.amountStatus)
    )
      break;
    let rest = text;
    for (const m of prices) rest = rest.replace(m.raw, " ");
    rest = rest.replace(/\s+/g, " ").trim();
    if (rest && !timeNote.test(rest)) break;
    const note =
      rest &&
      [...Element.prototype.querySelectorAll.call(n, "*")].find(
        (x) => !read(x, "firstElementChild") && content(x).replace(/\s+/g, " ").trim() === rest,
      );
    // A time note without an element of its own has no separate evidence.
    if (rest && !note) break;
    found = { box: n, old: old[0] ?? null, note: note || null };
  }
  return found?.old || found?.note ? found : null;
}

// Offers outside the known card classes. The smallest block with a heading names
// the amount if that heading is single, precedes it and describes no question,
// section or part. Kept apart from offer.name: it is weaker evidence.
function headedBlock(el, headings) {
  if (closest(el, question + ",table")) return null;
  // One long block can hold thousands of amounts. Search it once.
  if (!headings.has("blocks")) headings.set("blocks", new WeakMap());
  const blocks = headings.get("blocks");
  for (let n = parent(el), i = 0; n && i < 12; n = parent(n), i++) {
    if (matches(n, "main,body,html,table") || isPrivate(n)) return null;
    if (!blocks.has(n))
      blocks.set(n, Element.prototype.querySelectorAll.call(n, headingSelector));
    const found = blocks.get(n);
    if (!found.length) continue;
    const [title] = found;
    if (
      found.length > 1 ||
      level(title) === 1 ||
      isPrivate(title) ||
      isPart(title) ||
      isSection(title) ||
      /\?\s*$/.test(content(title)) ||
      !content(title).trim() ||
      !(
        Node.prototype.compareDocumentPosition.call(el, title) &
        (Node.DOCUMENT_POSITION_PRECEDING | Node.DOCUMENT_POSITION_CONTAINS)
      )
    )
      return null;
    return { box: n, title };
  }
  return null;
}

function priceBox(el, index, title, savings, headings, crossed) {
  // A question or a section heading is context, not evidence of a product.
  const found = cardFor(el, title);
  const asked =
    title &&
    (/\?\s*$/.test(content(title)) ||
      (closest(el, question) &&
        (!found ||
          Node.prototype.contains.call(found, closest(el, question)))));
  let card = asked ? null : found;
  // Scope product identity to the actual card (including article tiles).
  // A subordinate title needs independent evidence: its own price subheading
  // or its place among the offers of a group. See offerTitles.
  let name = card ? title : null;
  if (name) {
    const text = plain(content(name));
    if (explaining.test(text) && !contents.test(text)) name = null;
  }
  // The only heading of a card needs no comparison with others.
  if (
    name &&
    headings.get(card)?.length !== 1 &&
    matches(name, headingSelector)
  ) {
    const evidence = offerTitles(card, headings).get(name);
    if (evidence?.section) name = null;
    else if (evidence?.offer) card = offerTile(el, name, card, headings);
    else if (evidence && !evidence.top) {
      const local = nearestHeading(el, headings);
      if (!local || local === name || !isPart(local)) name = null;
    }
  }
  const box = closest(
    el,
    '.d3-tariff__price-comparison__box,.price-box,[itemtype$="/Offer"]',
  );
  const old = crossed.over(el);
  const block = !box && !savings && card ? priceBlock(old ?? el, card, crossed) : null;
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
    block?.old ??
    crossed.inside(box).find((x) => x !== el && !Node.prototype.contains.call(x, el));
  // Record the markup basis. Do not compare offers or assert commercial validity.
  const paired =
    previous &&
    content(previous).trim() &&
    (block || closest(el, "strong,ins,.sale-price"));
  const own = content(name).trim();
  const headed = own ? null : headedBlock(el, headings);
  return {
    cardId: index.id(card),
    cardDomId: card ? attr(card, "id") : null,
    headingId: index.id(name),
    name: content(name).trim(),
    nameStatus: content(name).trim() ? "known" : "unknown",
    boxId: index.id(box ?? block?.box),
    label: content(label).trim(),
    labelId: index.id(label),
    period: content(period ?? block?.note).trim(),
    periodId: index.id(period ?? block?.note),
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
          ? block
            ? "beside-old-price"
            : "emphasis-with-old-price"
          : null,
    previousId: index.id(previous),
    ...(headed
      ? {
          block: {
            id: index.id(headed.box),
            headingId: index.id(headed.title),
            name: content(headed.title).trim(),
          },
        }
      : {}),
  };
}

export function textEvidence(data, index, layout) {
  const crossed = strikes(index.entries, layout);
  const rows = [],
    sources = new Map();
  const tableFor = tableContexts(index);
  const headings = new Map();
  data.additionalTexts = [];

  // A range split by emphasis is one occurrence. Index its exact offsets
  // before visiting children so another identical price stays independent.
  const covered = new WeakMap();
  const pendingRanges = new WeakMap();
  // Positions of ranges per paragraph. Any aggregate that repeats the text must
  // refer to these occurrences instead of parsing its own copy differently.
  const isWordRange = (source) => /^od\s/i.test(source.raw);
  function bindRanges(ctx, runs) {
    for (const run of runs) {
      const bounds = new Map();
      let text = "";
      const parts = [];
      for (const { node } of run) {
        const value = !node ? " " : isPrivate(node) ? marker : flat(publicText(node));
        const part = { node, from: text.length, to: text.length + value.length };
        parts.push(part);
        for (let n = node; n && n !== ctx.el; n = parent(n)) {
          if (!bounds.has(n)) bounds.set(n, { from: part.from });
          bounds.get(n).to = part.to;
        }
        text += value;
      }
      const view = collapse(text);
      const readable = ctx.privacy.visibleText(view.text);
      let first = 0;
      // "100–<b>200 Kč</b>": here too the upper bound is not a price of its own.
      const dashed = amounts(readable).filter(
        (m) => m.kind === "range" && !m.amountStatus && !isWordRange(m),
      );
      const bound = [...wordRanges(readable), ...dashed].sort((a, b) => a.offset - b.offset);
      for (const m of bound.map((m) => original(text, view.map, m))) {
        const end = m.offset + m.raw.length;
        while (parts[first].to <= m.offset) first++;
        const hit = [];
        for (let i = first; i < parts.length && parts[i].from < end; i++)
          if (parts[i].node) hit.push(parts[i]);
        if (hit.length < 2) continue;
        // "<s>300</s> – 400 Kč" is an old and a new price, not a range.
        if (new Set(hit.map(({ node }) => crossed.over(parent(node)))).size > 1) continue;
        if (
          !isWordRange(m) &&
          !hit.some(({ from, to }) => amounts(text.slice(from, to)).length)
        )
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
        if (!pendingRanges.has(owner)) pendingRanges.set(owner, []);
        pendingRanges.get(owner).push({
          match: { ...m, offset: m.offset - start },
          text,
          from: start,
          to: local?.to,
        });
        const inside = new Set();
        for (const { node } of hit)
          for (let n = node; n && n !== owner && !inside.has(n); n = parent(n)) inside.add(n);
        for (const node of inside) {
          const { from, to } = bounds.get(node);
          if (!covered.has(node)) covered.set(node, []);
          covered.get(node).push([Math.max(0, m.offset - from), Math.min(to, end) - from]);
        }
      }
    }
  }

  const outside = (ranges) => (m) =>
    !ranges?.some(([a, b]) => a <= m.offset && m.offset < b);
  // Never derive a free-standing number (which would lose its sensitive label).
  function extract(text, guard, el) {
    return crossed.amounts(el, guard.visibleText(text));
  }

  function rowMatches(el, value, guard, textIndex, paragraph) {
    if (textIndex !== null) {
      const node = read(el, "childNodes")[textIndex];
      return isMasked(node) ? [] : sourceMatches(value, guard, node);
    }
    const found = paragraph
      ? sourceMatches(value, guard, undefined, el)
      : extract(value, guard, el);
    const intervals = covered.get(el);
    if (!intervals || !found.length) return found;
    // The rendered string can differ in whitespace. Compare order, not offsets.
    const { text, map } = collapse(flat(content(el)));
    const inSource = (m) => ({ offset: map ? map[m.offset] : m.offset });
    const keep = outside(intervals);
    const all = crossed.amounts(el, guard.visibleText(text));
    if (all.length === found.length)
      return found.filter((_, i) => keep(inSource(all[i])));
    const offset = Math.max(0, text.indexOf(value));
    return found.filter((m) => keep(inSource({ offset: offset + m.offset })));
  }
  // Source line breaks and indentation render as one space. Decide on the
  // rendered wording, but keep the source spelling and position as evidence.
  function original(value, map, m) {
    if (!map) return { ...m, raw: value.substr(m.offset, m.raw.length) };
    const from = map[m.offset];
    return { ...m, offset: from, raw: value.slice(from, map[m.offset + m.raw.length - 1] + 1) };
  }
  function sourceMatches(value, guard, node, el) {
    const { text, map } = collapse(flat(value));
    const readable = guard.visibleText(text);
    return (el ? crossed.amounts(el, readable) : amounts(readable))
      .map((m) => original(value, map, m))
      .filter(outside(covered.get(node)));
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
      offer: priceBox(el, index, heading, savings, headings, crossed),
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
  function textRow(ctx, group, value, via, textIndex = null, paragraph = false) {
    const { el, add } = ctx;
    const h = headingFor(el, headings);
    const matches = rowMatches(el, value, ctx.privacy, textIndex, paragraph);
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
    // <s>530</s> 317 Kč: only the text around tells the currency of the old one.
    if (crossed.own.has(el) && !crossed.over(parent(el)) && bare.test(content(el)) && !isPrivate(el)) {
      const text = content(el);
      for (let n = parent(el), i = 0; n && i < 4; n = parent(n), i++) {
        if (content(n).length > 500) break;
        const { text: around, parts, regions } = crossed.view(n);
        const own = parts.find((x) => x.node === el);
        if (!own) break;
        const found = amountsBetween(ctx.privacy.visibleText(around), regions).find(
          (m) => m.currencyStatus && m.offset >= own.from && m.offset < own.to,
        );
        if (!found) continue;
        record(ctx, "textContent", { ...found, offset: text.indexOf(found.raw) }, text, el);
        break;
      }
    }
    for (const { match, text, from, to } of pendingRanges.get(el) ?? [])
      record(ctx, "textContent", match, text.slice(from, to), el);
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
      for (const m of sourceMatches(value, ctx.privacy, node))
        record(ctx, "textNode", m, value, node, i);
    });

    // Keep the 1.0 candidate set for comparisons. Never read aggregate innerText
    // of an ancestor containing private content, even through a slot.
    const legacy = matches(el, candidates);
    const extra = matches(el, "td,th,button,[role=button],[role=cell],p,li");
    const partial = hasPrivate(el) && readableMask(el);
    if ((legacy || extra) && (!hasPrivate(el) || partial)) {
      const checked = layout.inspect(el).check;
      const rendered = checked && !partial;
      let value = (
        rendered
          ? (read(el, "innerText") ?? read(el, "textContent"))
          : content(el)
      ).trim();
      // Without innerText, a paragraph still carries its source line breaks.
      // Decide on the wording the reader gets. Rewrite it only where a rule
      // that depends on lines would otherwise cut it differently.
      const paragraph =
        !rendered && /\n|\s{2}/.test(value) && (partial || isParagraph(el));
      if (paragraph && (partial || ctx.privacy.visibleText(value) !== value))
        value = collapse(flat(value)).text;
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
          rendered ? "innerText" : "textContent",
          null,
          paragraph,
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

  // Find ranges confirmed by a paragraph inside a rendered aggregate. Its line
  // breaks no longer tell a wrapped sentence from two separate blocks.
  function withRanges(row, matches, occurrences) {
    const ranges = occurrences.filter(({ source }) => isWordRange(source));
    if (!ranges.length) return matches;
    const cursors = new Map(),
      located = [];
    for (const { source } of ranges) {
      const key = source.raw.replace(/\s+/g, " ");
      if (!cursors.has(key))
        cursors.set(
          key,
          new RegExp(
            key
              .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
              .replaceAll(" ", "\\s+"),
            "giu",
          ),
        );
      const pattern = cursors.get(key);
      const at = pattern.lastIndex;
      const found = pattern.exec(row.value);
      if (!found) {
        pattern.lastIndex = at;
        continue;
      }
      const { amount, endAmount, currency, kind, amountStatus } = source;
      located.push({
        raw: found[0],
        amount,
        ...(endAmount !== undefined ? { endAmount } : {}),
        currency,
        offset: found.index,
        ...(kind ? { kind } : {}),
        ...(amountStatus ? { amountStatus } : {}),
      });
    }
    if (!located.length) return matches;
    located.sort((a, b) => a.offset - b.offset);
    const result = [];
    let i = 0;
    for (const m of matches) {
      while (i < located.length && located[i].offset + located[i].raw.length <= m.offset)
        result.push(located[i++]);
      if (i < located.length && located[i].offset <= m.offset) continue;
      result.push(m);
    }
    result.push(...located.slice(i));
    row.prices = result.map((m) => m.raw);
    return result;
  }
  const keyOf = (m) => m.amount + "|" + m.currency + "|" + (m.endAmount ?? "");
  const documentOrder = (a, b) =>
    a.node === b.node
      ? a.source.offset - b.source.offset
      : Node.prototype.compareDocumentPosition.call(a.node, b.node) &
          Node.DOCUMENT_POSITION_FOLLOWING
        ? -1
        : 1;

  function resolve() {
    const byElement = new Map(rows.map(({ ctx, row }) => [ctx.el, row]));
    for (const { row, ctx, matches: parsed } of rows.reverse()) {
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
      const own = (sources.get(el) || []).filter(
        ({ source: s }) =>
          row.via !== "textNode" ||
          (s.nodeId === row.nodeId && s.textIndex === row.textIndex),
      );
      const matches =
        row.via === "textNode" ? parsed : withRanges(row, parsed, own);
      if (!matches.length) continue;
      // Equal amounts compete for the same occurrences. Group them once.
      const groups = new Map();
      const group = (m) => {
        const key = keyOf(m);
        if (!groups.has(key)) groups.set(key, { options: [], count: 0, next: 0 });
        return groups.get(key);
      };
      for (const m of matches) group(m).count++;
      for (const o of own) groups.get(keyOf(o.source))?.options.push(o);
      for (const g of groups.values()) g.options.sort(documentOrder);
      for (const m of matches) {
        const g = group(m);
        const { options } = g;
        // Opacity-zero descendants still contribute to innerText. Use their
        // real hidden sources, never a new visible copy on the parent.
        const ambiguous = options.length > 0 && options.length !== g.count;
        let source = options[g.next++]?.source;
        const copy = row.containsHidden && !row.visibility.hidden;
        if (!source && !ambiguous && !copy)
          source = record(ctx, row.via, m, row.value, el);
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
