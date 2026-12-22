export const skip =
  "input,textarea,select,option,[contenteditable]:not([contenteditable=false]),[data-private]";
export const headingSelector = "h1,h2,h3,h4,h5,h6";
export const parent = (el) =>
  el.assignedSlot || el.parentElement || el.getRootNode().host || null;
export function closest(el, selector) {
  for (let n = el; n; n = parent(n)) if (n.matches(selector)) return n;
  return null;
}
export function content(el) {
  if (!el || closest(el, skip)) return "";
  if (!el.querySelector(skip + ",script,style")) return el.textContent;
  // No cloning resource elements, reading form values or running page code.
  const text = (n) =>
    n.nodeType === 3
      ? n.data
      : n.nodeType !== 1 || n.matches(skip + ",script,style")
        ? ""
        : Array.from(n.childNodes, text).join("");
  return text(el);
}
export function heading(el) {
  return (
    el &&
    [...el.querySelectorAll(headingSelector)].find((x) => !closest(x, skip))
  );
}
export function uniqueId(el, key) {
  if (!key) return null;
  const found = el.getRootNode().querySelectorAll("#" + CSS.escape(key));
  return found.length === 1 && !closest(found[0], skip) ? found[0] : null;
}

const regions = [
  ["header", "header,[role=banner]"],
  ["main", "main,[role=main]"],
  ["navigation", "nav,[role=navigation]"],
  ["footer", "footer,[role=contentinfo]"],
  ["menu", "[role=menu],.o3-v1-header-menu"],
  [
    "desktopMenu",
    ".o3-v1-header > .o3-v1-header-megamenu, .o3-v1-header-megamenu[id*='desktop']",
  ],
  ["alternateMenu", ".o3-v1-header-menu"],
  ["megamenu", ".o3-v1-header-megamenu,[class~='megamenu']"],
  ["panel", ".o3-v1-header-megamenu__panel,[role=tabpanel]"],
  ["search", "[role=search],.o3-v1-header-searchbar"],
  ["dialog", "dialog,[role=dialog]"],
  ["carousel", ".d3-edb-carousel,[aria-roledescription=carousel]"],
  ["faq", ".d3-faq,.faq,[itemtype$='/FAQPage']"],
  ["question", ".d3-faq__question,details,[itemtype$='/Question']"],
  ["answer", ".d3-faq__question__content,[itemtype$='/Answer']"],
  ["product", ".d3-tariff,[itemtype$='/Product'],.product,.product-card"],
  [
    "priceBox",
    ".d3-tariff__price-comparison__box,.price-box,[itemtype$='/Offer']",
  ],
];
function randomId() {
  // No host data in document or snapshot identifiers.
  return Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) =>
    String.fromCharCode(97 + (b % 26)),
  ).join("");
}

export function indexDOM(data) {
  // Chrome's isolated world lasts for the document. Only weak handles survive
  // a scan. No text, URLs, snapshots or page attributes are retained here.
  const key = Symbol.for("axo.collector.1.1.handles");
  const handles = (globalThis[key] ??= {
    doc: randomId(),
    ids: new WeakMap(),
    next: 0,
  });
  data.snapshot = {
    id: randomId(),
    documentId: handles.doc,
    identity: {
      sameNode: "same documentId and nodeId only",
      replacement: "unknown",
      acrossDocuments: "unknown",
    },
    viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
    scroll: { x: scrollX, y: scrollY },
    readyState: document.readyState,
    frames: "top-only",
  };
  const entries = [],
    byElement = new Map(),
    controlled = new Map();
  const id = (el) => byElement.get(el)?.nodeId ?? null;
  const nodes = (data.nodes = {});
  function register(root, prefix, parentId) {
    let i = 0;
    for (const el of root.children) {
      const path = prefix + " > " + el.localName + ":nth-child(" + ++i + ")";
      if (
        el.matches(skip) ||
        (el.assignedSlot && closest(el.assignedSlot, skip))
      )
        continue;
      if (!handles.ids.has(el))
        handles.ids.set(el, handles.doc + "-n" + ++handles.next);
      const nodeId = handles.ids.get(el);
      const entry = { el, nodeId, path };
      entries.push(entry);
      byElement.set(el, entry);
      nodes[nodeId] = {
        tag: el.localName,
        parentId,
        domId: el.getAttribute("id") || null,
        role: el.getAttribute("role"),
        classes: (el.getAttribute("class") || "").split(/\s+/).filter(Boolean),
        controls: el.getAttribute("aria-controls"),
        expanded: el.getAttribute("aria-expanded"),
      };
      if (el.shadowRoot) register(el.shadowRoot, path + " › shadow", nodeId);
      register(el, path, nodeId);
    }
  }
  register(document, "", null);

  for (const { el, nodeId } of entries) {
    const node = nodes[nodeId];
    if (node.domId) node.idUnique = uniqueId(el, node.domId) === el;
    if (el.assignedSlot) node.slotId = id(el.assignedSlot);
    if (node.controls && ["true", "false"].includes(node.expanded)) {
      for (const token of node.controls.trim().split(/\s+/)) {
        const target = uniqueId(el, token);
        if (!target) continue;
        if (!controlled.has(target)) controlled.set(target, []);
        controlled
          .get(target)
          .push({ nodeId, expanded: node.expanded === "true" });
      }
    }
  }

  const areas = new Map();
  function locationFor(el) {
    if (!el || !id(el)) return {};
    if (!areas.has(el)) {
      const result = { ...locationFor(parent(el)) };
      for (const [name, selector] of regions)
        if (el.matches(selector)) result[name] = id(el);
      areas.set(el, result);
    }
    return areas.get(el);
  }
  return { entries, byElement, id, locationFor, controlled };
}
