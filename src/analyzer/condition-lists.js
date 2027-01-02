import { linesOf } from "./answers.js";
import { opensList } from "./sentences.js";

// "Cena platí jen při odběru těchto služeb:" and a list under it are one condition. Each item on
// its own is only half of it: an amount there is no price, and another item makes another offer.
// The list is read whole here, for the roles of amounts, for the card and for an answer.
const order = (id) => Number(/-n(\d+)$/u.exec(id ?? "")?.[1] ?? NaN);

/** Every list that finishes a condition: { lead, leadNode, items: [{ nodeId, text, at }], text }. */
export function conditionLists(ctx) {
  if (ctx.conditionLists) return ctx.conditionLists;
  const { nodes } = ctx.raw;
  const textOf = (id) => {
    const found = (ctx.byNode.get(id) ?? []).filter((r) => typeof r.value === "string").map((r) => r.value);
    return found.sort((a, b) => b.length - a.length)[0] ?? null;
  };
  const under = new Map();
  for (const [id, n] of Object.entries(nodes)) if (n.parentId) under.set(n.parentId, [...(under.get(n.parentId) ?? []), id]);
  const lists = [];
  for (const [id, n] of Object.entries(nodes)) {
    if (!/^(?:ul|ol)$/u.test(n.tag)) continue;
    const items = (under.get(id) ?? []).filter((x) => nodes[x].tag === "li").sort((a, b) => order(a) - order(b)).map((x) => ({ nodeId: x, text: textOf(x)?.replace(/\s+/gu, " ").trim() }));
    if (!items.length || items.some((i) => !i.text) || items.length > 20) continue;
    // The words in front of the list, in its own box or in the element before it.
    const box = textOf(n.parentId);
    const at = box?.indexOf(items[0].text) ?? -1;
    const near = (under.get(n.parentId) ?? []).filter((x) => order(x) < order(id)).sort((a, b) => order(b) - order(a))[0];
    let said = at > 0 ? box.slice(0, at) : null, leadNode = n.parentId;
    const before = near && textOf(near);
    if (before && (said === null || said.replace(/\s+/gu, "").endsWith(before.replace(/\s+/gu, "")))) [said, leadNode] = [before, near];
    const lead = said && linesOf(said.trimEnd()).at(-1)?.text.replace(/\s+/gu, " ").trim();
    if (!lead || lead.length > 200 || !opensList.test(lead) || /[.!?]$/u.test(lead)) continue;
    let text = lead + " ";
    items.forEach((item, i) => {
      item.text = item.text.replace(/[\s,;.]+$/u, "").replace(/ (?:a|i|nebo)$/u, "");
      if (i) text += ", ";
      item.at = text.length;
      text += item.text;
    });
    lists.push({ id, lead, leadNode, items, text: text + "." });
  }
  return (ctx.conditionLists = lists);
}
/** The list that a node stands in, and the item. */
export function listAround(ctx, nodeId) {
  let node = nodeId;
  for (let depth = 0; node && depth < 8; depth++, node = ctx.raw.nodes[node]?.parentId)
    for (const list of conditionLists(ctx)) {
      const item = list.items.find((i) => i.nodeId === node);
      if (item) return { list, item };
    }
  return null;
}
