import { sensitive } from "./privacy.js";

export const skip =
  "input,textarea,select,option,[contenteditable]:not([contenteditable=false]),[data-private]";
export const headingSelector = "h1,h2,h3,h4,h5,h6";
// Named fields can override even built-ins such as form.children, parentElement
// and assignedSlot. Never follow page-controlled object properties as tree edges.
export function read(el, key) {
  if (el instanceof HTMLFormElement)
    return Reflect.get(HTMLElement.prototype, key, el);
  if (el instanceof Document) return Reflect.get(Document.prototype, key, el);
  return el[key];
}
export const matches = (el, selector) =>
  Element.prototype.matches.call(el, selector);
export const attr = (el, key) => Element.prototype.getAttribute.call(el, key);
export const hasAttr = (el, key) =>
  Element.prototype.hasAttribute.call(el, key);
const rootOf = (el) => Node.prototype.getRootNode.call(el);
export function parent(el) {
  const ancestor = read(el, "assignedSlot") || read(el, "parentElement");
  if (ancestor) return ancestor;
  const root = rootOf(el);
  return root instanceof ShadowRoot ? root.host : null;
}
export function closest(el, selector) {
  for (let n = el; n; n = parent(n)) if (matches(n, selector)) return n;
  return null;
}

// A slot can make public-looking light DOM text part of a private shadow
// subtree. Cache affected ancestors during indexing, before any text reads.
const withPrivate = new WeakSet();
const privateRoots = new WeakSet();
const nonText = "script,style,noscript,template";
// Keep credential boundaries local: inline markup may separate a label from
// its value, but an independent paragraph/card is not part of that value.
const inline =
  "span,strong,b,em,i,label,code,kbd,samp,a,small,u,s,ins,del,mark,sub,sup,abbr,data";
function credentialLabel(text) {
  if (!/[:=]/.test(text)) return false;
  const label = text.match(
    /(?:^|[^\w.-])([\w.-]{1,80})["']?\s*[:=]\s*["']?(?:(?:basic|bearer)\s*)?$/i,
  );
  return Boolean(label && sensitive(label[1]));
}
function sensitiveProperty(el) {
  const properties = [attr(el, "itemprop"), attr(el, "property")];
  return properties.some(
    (value) =>
      value &&
      value.split(/\s+/).some((name) => sensitive(name.split(/[/:#]/).pop())),
  );
}
function omit(el) {
  privateRoots.add(el);
  excludeAggregate(el);
}
function excludeAggregate(el) {
  for (let n = parent(el); n && !withPrivate.has(n); n = parent(n))
    withPrivate.add(n);
}
export function isPrivate(node) {
  if (privateRoots.has(node)) return true;
  const el = read(node, "nodeType") === Node.TEXT_NODE ? parent(node) : node;
  for (let n = el; n; n = parent(n))
    if (privateRoots.has(n) || matches(n, skip)) return true;
  return false;
}
export const hasPrivate = (el) => withPrivate.has(el);
export function content(el) {
  if (!el || isPrivate(el)) return "";
  if (
    !hasPrivate(el) &&
    !Element.prototype.querySelector.call(el, skip + "," + nonText)
  )
    return read(el, "textContent");
  // Only public text nodes, including when a bare text node has its own slot.
  function text(n) {
    if (read(n, "nodeType") === Node.TEXT_NODE)
      return isPrivate(n) ? "" : n.data;
    if (
      read(n, "nodeType") !== Node.ELEMENT_NODE ||
      matches(n, nonText) ||
      isPrivate(n)
    )
      return "";
    return Array.from(read(n, "childNodes"), text).join("");
  }
  return text(el);
}
export function heading(el) {
  return (
    el &&
    [...Element.prototype.querySelectorAll.call(el, headingSelector)].find(
      (x) => !isPrivate(x),
    )
  );
}
export function uniqueId(el, key) {
  if (!key) return null;
  const root = rootOf(el);
  const found = read(root, "querySelectorAll").call(
    root,
    "#" + CSS.escape(key),
  );
  return found.length === 1 && !isPrivate(found[0]) ? found[0] : null;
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
  [
    "product",
    ".d3-tariff,[itemtype$='/Product'],.product,.product-card,.plan,.ProductCard",
  ],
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

// A change hint, not an identifier. Mix only *sealed* collected content;
// never retain text, secret substitutions, or a full snapshot between scans.
// A collision or two equally masked strings can conceal a difference.
function signal(previous = 0, value) {
  if (!value) return previous;
  let hash = Math.imul(previous ^ value.length, 16777619);
  for (let i = 0; i < value.length; i++)
    hash = Math.imul(hash ^ value.charCodeAt(i), 16777619);
  return hash;
}

function markChanges(data, entries, history) {
  const hashes = new Map();
  function add(id, value) {
    if (value) hashes.set(id, signal(hashes.get(id), value));
  }
  for (const rows of [
    data.meta,
    data.visible,
    data.hiddenTexts,
    data.additionalTexts,
    data.headings,
    data.links,
    data.blocks,
    data.priceSources,
  ])
    for (const row of rows) {
      add(row.nodeId, row.text ?? row.value ?? row.raw);
      if (row.url) add(row.nodeId, row.url);
    }
  for (const image of data.images) {
    add(image.nodeId, image.alt);
    add(image.nodeId, image.url || data.imageValues?.[image.urlRef]);
  }
  // Fold children up to their container so recycling a product card is
  // detectable even when its text is exclusively in descendants.
  for (let i = entries.length - 1; i >= 0; --i) {
    const { el, nodeId } = entries[i];
    const node = data.nodes[nodeId];
    const hash = hashes.get(nodeId);
    if (hash !== undefined && node.parentId) add(node.parentId, String(hash));
    if (hash === undefined && !history.has(el)) continue;
    node.contentChanged = history.has(el) ? hash !== history.get(el) : null;
    if (hash === undefined) history.delete(el);
    else history.set(el, hash);
  }
}

export function indexDOM(data) {
  // Chrome's isolated world lasts for the document. Only weak handles and compact change hints survive
  // a scan. No text, URLs, snapshots or page attributes are retained here.
  const key = Symbol.for("axo.collector.1.1.handles");
  const handles = (globalThis[key] ??= {
    doc: randomId(),
    ids: new WeakMap(),
    next: 0,
  });
  // A 1.1.0 pass in this same isolated world may have allocated handles.
  handles.history ??= new WeakMap();
  data.snapshot = {
    id: randomId(),
    documentId: handles.doc,
    identity: {
      sameNode: "same documentId and nodeId only",
      addressId: "snapshot",
      occurrenceId: "snapshot",
      contentChanged:
        "sealed content hint vs last observation of this node; null or absent if unknown",
      replacement: "unknown",
      acrossDocuments: "unknown",
    },
    viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
    scroll: { x: scrollX, y: scrollY },
    readyState: read(document, "readyState"),
    frames: "top-only",
  };
  const entries = [],
    byElement = new Map(),
    controlled = new Map();
  const id = (el) => byElement.get(el)?.nodeId ?? null;
  const nodes = (data.nodes = {});
  function register(root, prefix, parentId) {
    let i = 0,
      pending = false;
    for (const el of read(root, "childNodes")) {
      const type = read(el, "nodeType");
      if (type === Node.TEXT_NODE) {
        if (el.assignedSlot && isPrivate(el.assignedSlot)) continue;
        if (pending) omit(el);
        else if (credentialLabel(el.data)) pending = true;
        continue;
      }
      if (type !== Node.ELEMENT_NODE) continue;
      const slot = read(el, "assignedSlot");
      const tag = read(el, "localName");
      const path = prefix + " > " + tag + ":nth-child(" + ++i + ")";
      if (pending && matches(el, inline)) {
        omit(el);
        continue;
      }
      pending = false;
      if (
        matches(el, skip) ||
        sensitiveProperty(el) ||
        (slot && isPrivate(slot))
      ) {
        omit(el);
        continue;
      }
      // CSS can make script/style source participate in an ancestor's innerText.
      // Keep markup extraction (especially JSON-LD) independent of text evidence.
      if (matches(el, nonText)) {
        const structured =
          tag === "script" &&
          /^\s*application\/ld\+json\s*(?:;|$)/i.test(attr(el, "type") || "");
        if (!structured) privateRoots.add(el);
        if (getComputedStyle(el).display !== "none") excludeAggregate(el);
      }
      if (!handles.ids.has(el))
        handles.ids.set(el, handles.doc + "-n" + ++handles.next);
      const nodeId = handles.ids.get(el);
      const entry = { el, nodeId, path };
      entries.push(entry);
      byElement.set(el, entry);
      nodes[nodeId] = {
        tag,
        parentId,
        domId: attr(el, "id") || null,
        role: attr(el, "role"),
        classes: (attr(el, "class") || "").split(/\s+/).filter(Boolean),
        controls: attr(el, "aria-controls"),
        expanded: attr(el, "aria-expanded"),
      };
      const shadow = read(el, "shadowRoot");
      if (shadow) register(shadow, path + " › shadow", nodeId);
      pending = register(el, path, nodeId) && matches(el, inline);
    }
    return pending;
  }
  register(document, "", null);

  for (const { el, nodeId } of entries) {
    const node = nodes[nodeId];
    if (node.domId) node.idUnique = uniqueId(el, node.domId) === el;
    const slot = read(el, "assignedSlot");
    if (slot) node.slotId = id(slot);
    if (node.controls && ["true", "false"].includes(node.expanded)) {
      for (const token of node.controls.trim().split(/\s+/)) {
        const target = uniqueId(el, token);
        if (!target) continue;
        if (!controlled.has(target)) controlled.set(target, []);
        controlled
          .get(target)
          .push({ el, nodeId, expanded: node.expanded === "true" });
      }
    }
  }

  const areas = new Map();
  function locationFor(el) {
    if (!el || !id(el)) return {};
    if (!areas.has(el)) {
      const result = { ...locationFor(parent(el)) };
      for (const [name, selector] of regions)
        if (matches(el, selector)) result[name] = id(el);
      areas.set(el, result);
    }
    return areas.get(el);
  }
  return {
    entries,
    byElement,
    id,
    locationFor,
    controlled,
    markChanges: (sealed) => markChanges(sealed, entries, handles.history),
  };
}
