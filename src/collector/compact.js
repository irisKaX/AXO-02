// JSON transport copies nested objects by value. Omit only deterministic
// defaults. Non-empty reasons, geometry and every occurrence remain inline.
export function compact(data) {
  for (const node of Object.values(data.nodes)) {
    for (const key of ["domId", "role", "controls", "expanded"])
      if (node[key] === null) delete node[key];
  }
  const seen = new WeakSet();
  for (const rows of Object.values(data)) {
    if (!Array.isArray(rows)) continue;
    for (const row of rows) {
      const v = row.visibility;
      if (!v || seen.has(v)) continue;
      seen.add(v);
      for (const key of ["clippers", "disclosures", "hiddenReasons"])
        if (!v[key].length) delete v[key];
    }
  }
  return data;
}
