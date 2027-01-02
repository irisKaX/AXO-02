import { endsOf } from "./sentences.js";
import { clean } from "./values.js";

// The paragraphs of an answer. The snapshot keeps every paragraph as a node of
// its own, opened or folded. The text of the whole answer is only used for words
// that no smaller block holds, never to guess where one paragraph ends.
const inline = new Set(
  "a abbr b bdi big br cite code em font i ins label mark s small span strong sub sup u wbr".split(
    " ",
  ),
);
const orderOf = (id) => Number(/-n(\d+)$/u.exec(id ?? "")?.[1] ?? NaN);
const lettered = (text) => /\p{L}/u.test(text);

// "… 199 Kč měsíčněExtra Zábava": a line break inside a folded paragraph leaves
// no character behind. Behind the words that close a price or a date the next
// capital starts a new line. Names such as "OnePlus" stay whole.
const seam = /(?<=(?:Kč|CZK|€|DPH|měsíčně|ročně|měsíc|rok|\b20\d\d|[.:;?!)]))(?=\p{Lu})/gu;
// "Ceny pro studenty: Komfort – 199 Kč" is an introduction and a line.
const introduction = /(?<=:)\s+(?=\p{Lu})/gu;

// "kódem 3.1.X", "kódem LETO!B": the sign belongs to the code. A new sentence that is
// glued to it begins like one, with a capital and a small letter.
const coupon = /(?<!\p{L})(?:(?:promo|slevo)?k[oó]d|code|kup[oó]n|voucher|poukaz|poukáz)\p{L}*[\s:=„“"'(–-]+(\S+)/giu;
function inCode(text) {
  const spans = [...text.matchAll(coupon)].map((m) => [m.index + m[0].length - m[1].length, m.index + m[0].length]);
  return (at) => spans.some(([a, b]) => at > a && at < b) && !/^\p{Lu}\p{Ll}/u.test(text.slice(at));
}

/** Parts of a text with their offsets: lines, sentences and glued lines. */
export function linesOf(text) {
  const coded = inCode(text);
  const cuts = [...text.matchAll(introduction), ...[...text.matchAll(seam)].filter((m) => !coded(m.index))]
    .map((m) => [m.index, m.index + m[0].length])
    .concat(endsOf(text))
    .sort((a, b) => a[0] - b[0]);
  const found = [];
  let from = 0;
  for (const [a, b] of [...cuts, [text.length, text.length]]) {
    if (a > from) found.push({ from, to: a, text: text.slice(from, a) });
    from = Math.max(from, b);
  }
  return found;
}

function build(ctx, scope) {
  const rows = new Map();
  for (const row of ctx.proofs.text) {
    if (row.areas.question !== scope && row.areas.answer !== scope && row.areas.faq !== scope)
      continue;
    if (typeof row.value !== "string" || !lettered(row.value)) continue;
    if (inline.has(ctx.raw.nodes[row.nodeId]?.tag)) continue;
    const known = rows.get(row.nodeId);
    if (!known || row.value.length > known.value.length) rows.set(row.nodeId, row);
  }
  const children = new Map([...rows.keys()].map((id) => [id, []]));
  for (const id of rows.keys()) {
    let node = ctx.raw.nodes[id]?.parentId;
    while (node && !rows.has(node)) node = ctx.raw.nodes[node]?.parentId;
    if (node) children.get(node).push(id);
  }
  const found = [];
  const add = (row, from, to, order) => {
    for (const line of linesOf(row.value.slice(from, to)))
      if (lettered(line.text) || /\d/u.test(line.text))
        found.push({
          row,
          nodeId: row.nodeId,
          order,
          from: from + line.from,
          to: from + line.to,
          text: line.text.trim(),
        });
  };
  for (const [id, row] of rows) {
    let at = 0,
      order = orderOf(id);
    for (const child of children.get(id).sort((a, b) => orderOf(a) - orderOf(b))) {
      const { value } = rows.get(child);
      const start = row.value.indexOf(value, at);
      // A folded part is no part of what its opened container shows.
      if (start < 0) continue;
      if (start > at) add(row, at, start, order);
      at = start + value.length;
      order = lastOf(ctx, rows, children, child) + 0.5;
    }
    if (at < row.value.length) add(row, at, row.value.length, order);
  }
  return found.sort((a, b) => a.order - b.order || a.from - b.from);
}
function lastOf(ctx, rows, children, id) {
  return Math.max(orderOf(id), ...children.get(id).map((x) => lastOf(ctx, rows, children, x)));
}

/** All lines of the question that a price stands in, and the place of the price. */
export function answerOf(ctx, row) {
  const scope = row.areas.question ?? row.areas.answer ?? row.areas.faq;
  if (!scope) return null;
  const cache = (ctx.proofs.answers ??= new Map());
  if (!cache.has(scope)) cache.set(scope, build(ctx, scope));
  const lines = cache.get(scope);
  const holds = (l) =>
    l.row.priceRefs?.some(
      (r) => r?.sourceId === row.occurrenceId && r.offset >= l.from && r.offset < l.to,
    );
  const at = lines.findIndex(holds);
  return at < 0 ? null : { lines, at };
}

/** Is the line within the table that the price stands in? */
export function within(ctx, nodeId, container) {
  for (let node = nodeId, i = 0; node && i < 64; i++) {
    if (node === container) return true;
    node = ctx.raw.nodes[node]?.parentId;
  }
  return false;
}
export const isHeading = (ctx, line) =>
  /^h[1-6]$/u.test(ctx.raw.nodes[line.nodeId]?.tag ?? "") || /:$/u.test(clean(line.text));
