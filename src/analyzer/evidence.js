// One index per sealed document. Never infer a missing label across a card boundary.
import { clean } from "./values.js";

export function evidenceIndex(ctx) {
  const text = [...ctx.raw.visible, ...ctx.raw.additionalTexts, ...ctx.raw.hiddenTexts];
  const qualifiers = new Map(),
    terms = new Map(),
    byCard = new Map();
  for (const row of text) {
    const node = ctx.raw.nodes[row.nodeId];
    if (row.areas.product) {
      const group = byCard.get(row.areas.product) ?? [];
      group.push(row);
      byCard.set(row.areas.product, group);
    }
    if (node.tag === "dt") terms.set(node.parentId, terms.has(node.parentId) ? null : row);
    if (!row.aggregates?.length || row.value.length > 400 || !row.areas.product) continue;
    const phrase = clean(row.value);
    if (
      !/(?:v hd|hd kvalit|navíc|dalších|sportovní)/u.test(phrase) ||
      phrase.match(/\d+/gu)?.length !== 1 ||
      !/(kanál|stanic)/u.test(phrase)
    )
      continue;
    const children = row.aggregates.map((id) => ctx.byOccurrence.get(id));
    if (
      children.some(
        (r) =>
          !r ||
          r.areas.product !== row.areas.product ||
          ctx.raw.nodes[r.nodeId]?.tag?.match(/^h[1-6]$/),
      )
    )
      continue;
    for (const child of children) if (/\d/.test(child.value)) qualifiers.set(child, row);
  }
  for (const row of text) {
    const node = ctx.raw.nodes[row.nodeId];
    if (node.tag !== "dd") continue;
    const term = terms.get(node.parentId);
    if (
      term?.areas.product === row.areas.product &&
      term &&
      !/^(?:celkem|počet kanálů)$/u.test(clean(term.value))
    )
      qualifiers.set(row, term);
  }
  function restriction(rows) {
    for (const row of rows) {
      let id = row.nodeId;
      for (let depth = 0; id && id !== row.areas.product && depth < 64; depth++) {
        const node = ctx.raw.nodes[id];
        if (!node) break;
        if (
          Array.isArray(node.classes) &&
          node.classes.includes("d3-show--number") &&
          // Collector up to 1.1.6 sent "settled" for a number that only paused.
          !["source", "completed"].includes(node.counter)
        )
          return { reason: "UNSETTLED_COUNTER", row };
        for (const sibling of ctx.byNode.get(id) ?? []) {
          const parent = qualifiers.get(sibling);
          if (parent && parent.areas.product === row.areas.product)
            return { reason: "UNVERIFIED_SCOPE", row: parent };
        }
        id = node.parentId;
      }
    }
    return null;
  }
  return { text, byCard, restriction, nearby: new Map(), windows: new Map() };
}
