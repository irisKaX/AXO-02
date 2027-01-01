import { clean, nameKey } from "./values.js";

// "Neomezená data" with the buttons "30 Mb/s" and "Max 5G" sells two variants and
// shows the price of the pressed one. The declaration has a product for each. The
// card names neither, so three facts have to hold together:
//  - every other variant of the same group already has a card of its own,
//  - the variants left over and the options of the only card left over pair up
//    one to one, by the last words of their names,
//  - exactly one button is pressed, by its own state in the snapshot.
// Amounts and order take no part.
const pressed = "d3-tariff__switch--active";
const option = "d3-tariff__switch";

function switchOf(ctx, card) {
  const groups = new Map();
  for (const row of ctx.proofs.byCard.get(card.nodeId) ?? []) {
    const node = ctx.raw.nodes[row.nodeId];
    if (!node?.classes?.includes?.(option) || node.tag !== "button") continue;
    if (ctx.visibility(row) !== "eligible" || ctx.masked(row.value)) return null;
    const list = groups.get(node.parentId) ?? new Map();
    list.set(row.nodeId, { row, active: node.classes.includes(pressed) });
    groups.set(node.parentId, list);
  }
  if (groups.size !== 1) return null;
  const list = [...groups.values().next().value.values()];
  return list.length > 1 && list.filter((x) => x.active).length === 1 ? list : null;
}
const optionKey = (text) => clean(text).replace(/^(?:rychlost|varianta|velikost) /u, "");

export function chosenVariant(ctx, products, cards, { matches, used, parents, nameOf }) {
  if (!["blocks", "headings", "visible", "additionalTexts"].every(ctx.complete)) return [];
  const free = cards.filter(
    (c) => c.eligibility === "eligible" && c.prices?.length && !used.has(c) && !c.skus?.size,
  );
  const switched = free.map((card) => [card, switchOf(ctx, card)]).filter(([, list]) => list);
  if (switched.length !== 1) return [];
  const [[card, list]] = switched;
  const groups = new Set(products.flatMap((p) => parents.get(p.id) ?? []));
  const found = [];
  for (const group of groups) {
    const members = products.filter((p) => (parents.get(p.id) ?? []).includes(group));
    const left = members.filter((p) => !matches.get(p).length);
    const settled = members.filter((p) => !left.includes(p));
    if (
      left.length !== list.length ||
      !settled.length ||
      left.some((p) => p.uncertain || p.fields.sku?.length || parents.get(p.id).length !== 1) ||
      settled.some((p) => matches.get(p).length !== 1 || used.get(matches.get(p)[0]) !== 1)
    )
      continue;
    const options = list.map((o) => {
      const key = optionKey(o.row.value);
      const own = left.filter((p) => key && nameKey(nameOf(p)).endsWith(" " + key));
      return { ...o, product: own.length === 1 ? own[0] : null, key };
    });
    // The names differ in the option only: "YOU NEO 30 Mb/s", "YOU NEO Max 5G".
    const stems = new Set(
      options.map((o) => o.product && nameKey(nameOf(o.product)).slice(0, -o.key.length)),
    );
    if (stems.size !== 1 || stems.has(null)) continue;
    if (new Set(options.map((o) => o.product)).size !== options.length) continue;
    const { row, product } = options.find((o) => o.active);
    found.push({
      product,
      card,
      evidenceIds: [
        ctx.evidence(row.occurrenceId.split(":")[0], row, { field: "value", excerpt: row.value }),
      ],
    });
  }
  return found.length === 1 ? found : [];
}
