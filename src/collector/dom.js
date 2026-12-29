import {
  classify,
  classifyLabel,
  labelBefore,
  marker,
  personalSpans,
  secretValue,
} from "./privacy.js";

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
// Recognized credentials and contacts are different from form fields and
// data-private: show a marker in their place, so that the omission is explicit.
const masked = new WeakSet();
const withMasked = new WeakSet();
// One sanitized view shared by aggregate text, markup and direct price evidence.
// Never modify the inspected DOM or retain a second raw copy.
const fragments = new WeakMap();
export const publicText = (node) => fragments.get(node) ?? node.data;
const nonText = "script,style,noscript,template";
// Keep credential boundaries local: inline markup may separate a label from
// its value, but an independent paragraph/card is not part of that value.
const inline =
  "span,strong,b,em,i,label,code,kbd,samp,a,small,u,s,ins,del,mark,sub,sup,abbr,data";
// A label at the end of a text node, with its value in the next inline node.
function pendingLabel(text) {
  const end = text.match(/[:=]\s*["']?(?:(?:basic|bearer)\s*)?$/i);
  const label = end && labelBefore(text, end.index);
  return label && ["strong", "weak"].includes(label.kind) ? label : null;
}
const isSecret = (label, text) =>
  label.kind === "strong" || secretValue(text, label.name);
function propertyKind(el) {
  const kinds = [attr(el, "itemprop"), attr(el, "property")].flatMap((value) =>
    (value || "")
      .split(/\s+/)
      .map((name) => classify(name.split(/[/:#]/).pop())),
  );
  return kinds.includes("strong") || kinds.includes("weak")
    ? "secret"
    : kinds.includes("contact")
      ? "contact"
      : "";
}
function omit(el) {
  privateRoots.add(el);
  excludeAggregate(el);
}
function excludeAggregate(el) {
  for (let n = parent(el); n && !withPrivate.has(n); n = parent(n))
    withPrivate.add(n);
}
function mark(node, replacement) {
  if (replacement !== undefined) fragments.set(node, replacement);
  else {
    privateRoots.add(node);
    masked.add(node);
  }
  for (let n = parent(node); n && !withMasked.has(n); n = parent(n))
    withMasked.add(n);
}
export function isPrivate(node) {
  if (privateRoots.has(node)) return true;
  const el = read(node, "nodeType") === Node.TEXT_NODE ? parent(node) : node;
  for (let n = el; n; n = parent(n))
    if (privateRoots.has(n) || matches(n, skip)) return true;
  return false;
}
export const isMasked = (node) => masked.has(node);
export const hasPrivate = (el) => withPrivate.has(el) || withMasked.has(el);
// Leaf wording can be rebuilt from public nodes and markers without innerText.
export function readableMask(el) {
  if (withPrivate.has(el) || !withMasked.has(el)) return false;
  for (const child of Element.prototype.querySelectorAll.call(el, "*"))
    if (!matches(child, inline + ",br,output,img,svg,svg *")) return false;
  return true;
}
export function content(el) {
  if (!el || isPrivate(el)) return "";
  if (
    !hasPrivate(el) &&
    !Element.prototype.querySelector.call(el, skip + "," + nonText)
  )
    return read(el, "textContent");
  // Only public text nodes, including when a bare text node has its own slot.
  function text(n) {
    if (masked.has(n)) return marker;
    if (read(n, "nodeType") === Node.TEXT_NODE)
      return isPrivate(n) ? "" : publicText(n);
    if (
      read(n, "nodeType") !== Node.ELEMENT_NODE ||
      matches(n, nonText) ||
      isPrivate(n)
    )
      return "";
    return Array.from(read(n, "childNodes"), text).join("");
  }
  return text(el).replace(/(?:⟦AXO-skryto⟧\s*){2,}/g, (run) =>
    /\s$/.test(run) ? marker + " " : marker,
  );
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

const cells =
  "td,th,[role=cell],[role=gridcell],[role=rowheader],[role=columnheader]";
const next = (el) => read(el, "nextElementSibling");
// Read a short cell without form values. A longer text is not a label.
function labelOf(el) {
  const children = read(el, "childElementCount");
  if (children > 3) return null;
  const source = children ? content(el) : read(el, "textContent");
  if (source.length > 200) return null;
  const text = source.replace(/\s+/g, " ").trim();
  const name = text.replace(/[\s:=*]+$/, "");
  if (!name || name.length > 60 || name.split(" ").length > 3) return null;
  const kind = classifyLabel(name);
  return kind === "strong" || kind === "weak"
    ? { kind, name, colon: name !== text && /[:=]/.test(text) }
    : null;
}
const price = /^[\d\s.,]+(?:Kč|CZK|€|EUR)?$/i;
function isPairedSecret(label, el) {
  const value = content(el).trim();
  if (!value) return false;
  if (label.kind === "weak") return secretValue(value, label.name);
  // Only a standalone unit label can describe a public quantity.
  if (/^token[syuů]$/iu.test(label.name) && price.test(value)) return false;
  if (/^token$/i.test(label.name) && price.test(value) && /[a-z€č]$/iu.test(value))
    return false;
  return true;
}

// Label and value in separate table cells, dt/dd, label or adjacent blocks.
function pairedValue(el, maskContents) {
  // Only a cell, dt, label or a childless element can be a separate label.
  const leaf = !read(el, "childElementCount");
  if (leaf && !read(el, "firstChild")) return;
  const cell = matches(el, cells);
  if (!cell && !leaf && !matches(el, "dt,label")) return;
  const label = labelOf(el);
  if (!label) return;
  const check = (target) => {
    if (target && !isPrivate(target) && isPairedSecret(label, target))
      maskContents(target);
  };
  if (cell) {
    const beside = next(el);
    if (
      beside &&
      matches(beside, cells) &&
      !matches(beside, "th,[role=columnheader]") &&
      !labelOf(beside)
    )
      return check(beside);
    // A column header: protect the same position in the following rows.
    const position = [...read(parent(el), "children")].indexOf(el);
    const table = closest(el, "table,[role=table],[role=grid]");
    if (!table) return;
    let after = false;
    for (const row of Element.prototype.querySelectorAll.call(
      table,
      "tr,[role=row]",
    )) {
      if (after) check(read(row, "children")[position]);
      else after = row === parent(el);
    }
  } else if (matches(el, "dt")) {
    for (let n = next(el); n && matches(n, "dd"); n = next(n)) check(n);
  } else if (matches(el, "label") || label.colon) {
    let owner = el;
    for (let i = 0; i < 3 && !next(owner); i++) {
      const wrapper = parent(owner);
      if (!wrapper || read(wrapper, "childElementCount") !== 1) return;
      owner = wrapper;
    }
    const target = next(owner);
    // Adjacent label/value blocks are local. Never mask a following section.
    if (!target || matches(target, skip + "," + headingSelector)) return;
    if (Element.prototype.querySelector.call(target, "section,article," + headingSelector))
      return;
    // A heading followed by prose has weaker evidence than two field blocks.
    if (matches(owner, headingSelector) && /\s/.test(content(target).trim())) return;
    check(target);
  }
}

// 777 <b>123</b> 456: each node is harmless, their inline sequence is not.
function indexInline(el, mask, phrases) {
  if (!read(el, "childElementCount") || matches(el, inline)) return;
  let run = [],
    size = 0;
  function flush() {
    if (run.length > 1) {
      const text = run.map(({ data }) => data).join("");
      // Keep node references only. Consumers must read the masked view after
      // *all* label/value decisions, including labels later in document order.
      if (/\bod\s/i.test(text)) {
        if (!phrases.has(el)) phrases.set(el, []);
        phrases.get(el).push(run.map(({ node }) => node));
      }
      if (/@|\d[^\d]*\d/.test(text))
        for (const [start, end] of personalSpans(text)) {
          const hit = run.filter(
            ({ from, data }) =>
              from < end && from + data.length > start && data.trim(),
          );
          if (hit.length < 2) continue;
          for (const part of hit) {
            (part.ranges ??= []).push([
              Math.max(0, start - part.from),
              Math.min(part.data.length, end - part.from),
            ]);
          }
        }
    }
    for (const { node, data, ranges } of run) {
      if (!ranges) continue;
      let value = "", cursor = 0;
      for (const [start, end] of ranges.sort((a, b) => a[0] - b[0])) {
        if (start >= cursor) value += data.slice(cursor, start) + marker;
        cursor = Math.max(cursor, end);
      }
      value += data.slice(cursor);
      mask(node, value === marker ? undefined : value);
    }
    run = [];
    size = 0;
  }
  function visit(root) {
    for (const node of read(root, "childNodes")) {
      const type = read(node, "nodeType");
      // The block itself is public. Avoid climbing its ancestors for each node.
      if (
        privateRoots.has(node) ||
        (type === Node.ELEMENT_NODE && matches(node, skip)) ||
        (read(node, "assignedSlot") && isPrivate(node))
      )
        flush();
      else if (type === Node.TEXT_NODE) {
        run.push({ node, data: node.data, from: size });
        size += node.data.length;
      } else if (type === Node.ELEMENT_NODE) {
        if (matches(node, inline)) visit(node);
        else if (matches(node, "br")) {
          run.push({ node: null, data: " ", from: size });
          size++;
        } else flush();
      }
    }
  }
  visit(el);
  flush();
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
  const phrases = new WeakMap();
  let omitted = 0;
  function mask(node, parentId, replacement) {
    if (masked.has(node)) return;
    mark(node, replacement);
    omitted++;
    const owner = nodes[parentId];
    if (owner) owner.omitted = (owner.omitted ?? 0) + 1;
  }
  const nonEmpty = (el) => read(el, "textContent").trim();
  function maskContents(el) {
    for (const child of read(el, "childNodes"))
      if (nonEmpty(child)) mask(child, id(el));
  }
  function register(root, prefix, parentId, contact = false) {
    let i = 0,
      pending = null;
    for (const el of read(root, "childNodes")) {
      const type = read(el, "nodeType");
      if (type === Node.TEXT_NODE) {
        if (el.assignedSlot && isPrivate(el.assignedSlot)) continue;
        const value = el.data.trim();
        if (!value) continue;
        if (contact) mask(el, parentId);
        else if (pending && isSecret(pending, value)) mask(el, parentId);
        else pending = pendingLabel(el.data);
        continue;
      }
      if (type !== Node.ELEMENT_NODE) continue;
      const slot = read(el, "assignedSlot");
      const tag = read(el, "localName");
      const path = prefix + " > " + tag + ":nth-child(" + ++i + ")";
      if (matches(el, skip) || (slot && isPrivate(slot))) {
        omit(el);
        continue;
      }
      const property = propertyKind(el);
      if (
        property === "secret" ||
        (pending && matches(el, inline) && isSecret(pending, nonEmpty(el)))
      ) {
        mask(el, parentId);
        continue;
      }
      pending = null;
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
      const personal = contact || property === "contact";
      if (shadow) register(shadow, path + " › shadow", nodeId, personal);
      const label = register(el, path, nodeId, personal);
      pending = matches(el, inline) ? label : null;
    }
    return pending;
  }
  register(document, "", null);
  for (const { el } of entries) {
    if (!omitted || !isPrivate(el)) {
      pairedValue(el, maskContents);
      indexInline(el, (node, value) => mask(node, id(parent(node)), value), phrases);
    }
  }
  if (omitted) {
    // A masked cell may already have registered descendants.
    let kept = 0;
    for (const entry of entries) {
      if (isPrivate(entry.el)) {
        byElement.delete(entry.el);
        delete nodes[entry.nodeId];
      } else entries[kept++] = entry;
    }
    entries.length = kept;
  }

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
    phrases,
    byElement,
    id,
    locationFor,
    controlled,
    omitted,
    markChanges: (sealed) => markChanges(sealed, entries, handles.history),
  };
}
