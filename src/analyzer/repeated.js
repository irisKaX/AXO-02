// Entities that state exactly the same, apart from their place in the data. A
// different product number, address, time or any other field keeps them apart.
function content(entity, byId, depth = 0) {
  if (!entity || depth > 6) return null;
  return [
    entity.kind,
    !!entity.uncertain,
    Object.entries(entity.fields)
      .map(([key, list]) => [key, list.map((x) => x.value).sort()])
      .sort(([a], [b]) => (a < b ? -1 : 1)),
    entity.relations
      .map((r) => JSON.stringify([r.property, content(byId.get(r.to), byId, depth + 1) ?? r.to]))
      .sort(),
  ];
}

/** Groups of equal entities in their order. `more` adds what the caller knows. */
export function repeated(entities, byId, more = () => null) {
  const groups = new Map();
  for (const e of new Map(entities.map((x) => [x.id, x])).values()) {
    const key = JSON.stringify([content(e, byId), more(e)]);
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  return [...groups.values()];
}
export const sameContent = (entity, byId) => JSON.stringify(content(entity, byId));
