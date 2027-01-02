// Minimal synthetic transport. IDs are local to this one snapshot.
export function snapshot(overrides = {}) {
  const d = {
    version: "1.1.2",
    url: "https://www.o2.cz/osobni/test",
    time: "2026-01-15T00:00:00.000Z",
    source: "Živý DOM",
    frames: 0,
    errors: [],
    snapshot: {
      id: "s",
      documentId: "doc",
      readyState: "complete",
      frames: "top-only",
      viewport: { width: 1048, height: 900, dpr: 2 },
      scroll: { x: 0, y: 0 },
    },
    redaction: { marker: "⟦AXO-skryto⟧", applied: false, omitted: 0, scope: "snapshot" },
    ...overrides,
    nodes: {
      html: { tag: "html", parentId: null },
      head: { tag: "head", parentId: "html" },
      body: { tag: "body", parentId: "html" },
      ...overrides.nodes,
    },
  };
  for (const group of [
    "meta",
    "headings",
    "images",
    "blocks",
    "visible",
    "hiddenTexts",
    "additionalTexts",
    "priceSources",
    "answers",
    "links",
  ]) {
    d[group] = (overrides[group] ?? []).map((row, i) => {
      const occurrenceId = row.occurrenceId ?? group + ":" + (i + 1);
      const nodeId = row.nodeId ?? "n-" + occurrenceId;
      const tag =
        {
          meta: row.key === "title" ? "title" : "meta",
          headings: "h" + row.level,
          images: "img",
          blocks: "script",
          links: "a",
        }[group] ?? "div";
      // A real snapshot always holds the nodes of the areas that a row names.
      // The Analyzer follows them (issue 13, 07), so the fixture has them too.
      const { product, priceBox } = row.areas ?? {};
      if (priceBox) d.nodes[priceBox] ??= { tag: "div", parentId: product ?? "body", classes: [] };
      const parentId = group === "meta" ? "head" : (priceBox ?? product ?? "body");
      d.nodes[nodeId] ??= { tag, parentId, classes: [] };
      const hidden = group === "hiddenTexts";
      return {
        occurrenceId,
        nodeId,
        path: "> " + tag + ":nth-child(" + (i + 1) + ")",
        areas: {},
        ...row,
        visibility: {
          check: !hidden,
          hidden,
          collapsed: null,
          viewport: true,
          clip: "none",
          state: hidden ? "hidden" : "in-viewport",
          rect: [10, 20, 120, 24],
          ariaHidden: false,
          inert: false,
          occlusion: "unknown",
          ...row.visibility,
        },
      };
    });
  }
  return d;
}
