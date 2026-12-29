import { clean } from "./values.js";

// Identity in a snapshot is a claim backed by node IDs: this name is the text of
// that heading, this cell stands in that table. A claim that cannot be followed
// must not name a price. Returns the first broken reference of each source.
const letters = (text) => clean(text).replace(/[^\p{L}\p{N}]+/gu, "");
const tableTag = (n) => n.tag === "table" || ["table", "grid"].includes(n.role);
const cellTag = (n) =>
  ["td", "th"].includes(n.tag) ||
  ["cell", "gridcell", "rowheader", "columnheader"].includes(n.role);
const headingTag = (n) => /^(?:h[1-6]|summary)$/.test(n.tag) || n.role === "heading";

export function references(raw, byNode, masked) {
  const broken = new Map();
  const inside = (id, ancestor) => {
    const queue = [id],
      seen = new Set();
    while (queue.length) {
      const node = queue.pop();
      if (node === ancestor) return true;
      if (!node || seen.has(node) || seen.size > 256) continue;
      seen.add(node);
      const n = raw.nodes[node];
      // A slotted element lies in its slot as well.
      queue.push(n?.parentId, n?.slotId);
    }
    return false;
  };
  // Does the text collected for this node carry the name? Without any text of its
  // own there is nothing to contradict.
  const says = (id, name) => {
    const texts = (byNode.get(id) ?? [])
      .map((r) => r.text ?? r.value)
      .filter((x) => typeof x === "string");
    if (!texts.length || masked(name) || texts.some(masked)) return true;
    const wanted = letters(name);
    return texts.some((x) => letters(x) === wanted);
  };
  const known = (id) => id == null || Object.hasOwn(raw.nodes, id);
  const cache = new Map();
  const once = (key, check) => {
    if (!cache.has(key)) cache.set(key, check());
    return cache.get(key);
  };
  const named = (id, name, where, kind) =>
    once(["name", id, name, where, kind.name].join("\u0000"), () => {
      const n = raw.nodes[id];
      return !!n && kind(n) && (!where || inside(id, where)) && says(id, name);
    });

  for (const row of raw.priceSources) {
    const { offer: o, table: t } = row;
    const fail = (field) => broken.has(row.occurrenceId) || broken.set(row.occurrenceId, field);
    for (const key of ["cardId", "headingId", "boxId", "labelId", "periodId", "previousId"])
      if (!known(o[key])) fail("offer." + key);
    for (const key of ["cardId", "boxId"])
      if (o[key] != null && known(o[key]) && !inside(row.nodeId, o[key])) fail("offer." + key);
    if (o.nameStatus === "known" && o.name && !named(o.headingId, o.name, o.cardId, headingTag))
      fail("offer.headingId");
    if (o.label && o.labelId != null && known(o.labelId) && !says(o.labelId, o.label))
      fail("offer.labelId");
    if (o.block) {
      const { id, headingId, name } = o.block;
      if (!known(id) || id == null || !inside(row.nodeId, id)) fail("offer.block.id");
      else if (!named(headingId, name, id, headingTag)) fail("offer.block.headingId");
    }
    if (t) {
      const table = raw.nodes[t.tableId],
        cell = raw.nodes[t.cellId];
      if (!table || !tableTag(table) || !inside(row.nodeId, t.tableId)) fail("table.tableId");
      else if (
        !cell ||
        !cellTag(cell) ||
        !inside(row.nodeId, t.cellId) ||
        !inside(t.cellId, t.tableId)
      )
        fail("table.cellId");
      if (t.row && !named(t.rowId, t.row, t.tableId, cellTag)) fail("table.rowId");
      if (t.column && !named(t.columnId, t.column, t.tableId, cellTag)) fail("table.columnId");
    }
  }
  return broken;
}
