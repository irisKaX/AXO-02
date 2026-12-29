import {
  classifyLabel,
  introduces,
  embedded,
  isTopic,
  looseValue,
  publicValue,
  secretValue,
} from "./labels.js";
import { classify, collapse, marker } from "./privacy.js";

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
// Elements that continue a sentence. Known names decide without a style lookup.
// Others (buttons, custom elements) follow their computed display.
const inline = new Set(
  "span strong b em i label code kbd samp a small u s ins del mark sub sup abbr data font bdi bdo time cite q var dfn".split(
    " ",
  ),
);
// Neither a part of the sentence nor its end.
const ignored = new Set(
  "script style noscript template img svg picture source wbr video audio canvas area map".split(
    " ",
  ),
);
const inlineCache = new WeakMap();
const isGraphic = (el) => el instanceof SVGElement;
// A button or an inline-block reads as a word when text or a phrase stands
// beside it. Side by side tabs, menu items and tiles remain separate blocks.
function insideSentence(el, tag) {
  if (tag !== "button")
    for (const child of Element.prototype.querySelectorAll.call(el, "*"))
      if (
        /^(?:block|flex|grid|flow-root|list-item|table)/.test(
          getComputedStyle(child).display,
        )
      )
        return false;
  // Wrappers without any text of their own do not decide, their neighbours do.
  for (let inner = el, box = parent(el); box; inner = box, box = parent(box)) {
    for (const node of read(box, "childNodes")) {
      if (node === inner) continue;
      const type = read(node, "nodeType");
      if (type === Node.TEXT_NODE ? node.data.trim() : isPhrase(node, type))
        return true;
    }
    if (!isInline(box)) return false;
  }
  return false;
}
const isPhrase = (node, type) =>
  type === Node.ELEMENT_NODE &&
  !!read(node, "textContent").trim() &&
  !matches(node, skip + "," + nonText) &&
  (inline.has(read(node, "localName")) ||
    /^(?:inline|contents)$/.test(getComputedStyle(node).display));
export function isInline(el) {
  const tag = read(el, "localName");
  if (inline.has(tag) && !isGraphic(el)) return true;
  if (tag === "br" || ignored.has(tag) || isGraphic(el)) return false;
  if (!inlineCache.has(el)) {
    const display = matches(el, skip) ? "" : getComputedStyle(el).display;
    inlineCache.set(
      el,
      /^(?:inline|contents|ruby.*)$/.test(display) ||
        ((tag === "button" ? !!display : display.startsWith("inline-")) &&
          insideSentence(el, tag)),
    );
  }
  return inlineCache.get(el);
}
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
// One paragraph: source line breaks inside it are always spaces for the reader.
export function isParagraph(el) {
  for (const child of Element.prototype.querySelectorAll.call(el, "*"))
    if (!isInline(child) && !matches(child, "br,wbr,output,img,svg,svg *"))
      return false;
  return true;
}
// Leaf wording can be rebuilt from public nodes and markers without innerText.
export const readableMask = (el) =>
  !withPrivate.has(el) && withMasked.has(el) && isParagraph(el);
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
const structure = "section,article," + headingSelector;

// Consecutive characters of one paragraph with the text node each comes from.
// This is the only place where the page's text is joined, so labels, contacts
// and price ranges are all decided on the same characters and projected back.
// Source line breaks render as spaces. Only <br> and preformatted text break.
const flat = (text) => text.replace(/[\t\n\r\f]/g, " ");
function sourceText(node) {
  const { data } = node;
  if (!/[\t\n\r\f]/.test(data)) return data;
  const el = parent(node);
  return el && /^(?:pre|break-spaces)/.test(getComputedStyle(el).whiteSpace)
    ? data.replace(/\r\n?/g, (m) => "\n".padStart(m.length))
    : flat(data);
}
export { flat };

function paragraph() {
  return { parts: [], elements: [], text: "", nodes: 0 };
}
function append(run, node, data) {
  // <b>Volejte</b><b>777</b>: neighbouring elements are not one word.
  if (node && /\p{L}$/u.test(run.text) && /^\d/.test(data)) append(run, null, " ");
  const from = run.text.length;
  let map = null;
  // Indented source renders one space, whatever its length, also across nodes.
  const view = collapse(data, /[^\S\n]$/.test(run.text));
  if (view.text !== data) ({ text: data, map } = view);
  run.parts.push({ node, from, to: from + data.length, map });
  run.text += data;
  if (node) run.nodes++;
}
// Range of a paragraph as positions in the text node of one of its parts.
function local({ from, to, map }, start, end) {
  const a = Math.max(0, start - from),
    b = Math.min(to, end) - from;
  return map ? [map[a], map[b - 1] + 1] : [a, b];
}

// Read a label: a short block of plain wording. A longer text is not a label.
function labelIn(source) {
  if (source.length > 200) return null;
  const text = source.replace(/\s+/g, " ").trim();
  const name = text.replace(/[\s:=*\u2010-\u2015-]+$/, "");
  if (!name || name.length > 80 || name.split(" ").length > 8) return null;
  const kind = classifyLabel(name);
  return kind === "strong" || kind === "weak"
    ? { kind, name, colon: /[:=\u2010-\u2015-][\s*]*$/.test(text) || introduces(name) }
    : null;
}
function labelOf(el) {
  const children = read(el, "childElementCount");
  if (children > 3 || !read(el, "firstChild")) return null;
  if (children)
    for (const child of read(el, "children"))
      if (!isInline(child) && !matches(child, "br,wbr")) return null;
  return labelIn(children ? content(el) : read(el, "textContent"));
}

// Masks that follow from the relation of a label to its value.
function relations(guard, mask) {
  const ranges = new Map();
  const hideAll = (el) => {
    for (const child of read(el, "childNodes"))
      if (read(child, "textContent").trim()) mask(child);
  };
  // Overlapping decisions about one node are united, never overwritten.
  function hideRange(node, from, to) {
    if (isMasked(node)) return;
    if (!ranges.has(node)) ranges.set(node, []);
    const own = ranges.get(node);
    own.push([from, to]);
    const { data } = node;
    let value = "",
      cursor = 0;
    for (const [start, end] of own.sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
      if (start >= cursor) value += data.slice(cursor, start) + marker;
      cursor = Math.max(cursor, end);
    }
    value += data.slice(cursor);
    mask(node, value === marker ? undefined : value);
  }
  function project(run, [start, end, credential], sealed) {
    const hit = run.parts.filter(
      ({ node, from, to }) =>
        node && from < end && to > start && node.data.trim(),
    );
    if (!hit.length || sealed?.(hit)) return;
    // A credential can also sit in attributes of the elements that wrap it.
    if (credential)
      for (const { el, from, to } of run.elements) {
        const inner = run.text.slice(from, to);
        if (!inner.trim()) continue;
        const lead = inner.length - inner.trimStart().length;
        if (from + lead >= start && from + inner.trimEnd().length <= end) mask(el);
      }
    for (const { node, from, to, map } of hit) {
      if (isPrivate(node)) continue;
      const [a, b] = local({ from, to, map }, start, end);
      if (node.data.slice(a, b).trim()) hideRange(node, a, b);
    }
  }
  function textUnder(el) {
    const run = paragraph();
    (function visit(root) {
      for (const node of read(root, "childNodes")) {
        const type = read(node, "nodeType");
        if (type === Node.TEXT_NODE) {
          if (!isPrivate(node)) append(run, node, flat(node.data));
        } else if (
          type === Node.ELEMENT_NODE &&
          !matches(node, nonText) &&
          !isPrivate(node)
        ) {
          if (!isInline(node)) append(run, null, " ");
          const from = run.text.length;
          visit(node);
          run.elements.push({ el: node, from, to: run.text.length });
        }
      }
    })(el);
    return run;
  }
  // Decide about one value. `loose`: adjacent blocks without any punctuation.
  function decide(label, value, loose, alone) {
    const text = value.trim();
    if (!text) return null;
    if (label.kind === "weak") return secretValue(text, label.name) ? "all" : null;
    if (publicValue(label.name, text)) return "embedded";
    if (loose && !looseValue(label.name, text, alone)) return null;
    return "all";
  }
  function remember(value, label) {
    for (const [word] of value.matchAll(/[^\s"'\\<>]+/g))
      guard.remember(word, label.name);
  }
  function check(label, target, loose = false, alone = false) {
    if (!target || isPrivate(target)) return;
    const value = content(target);
    const verdict = decide(label, value, loose, alone);
    // "Zapomenuté heslo?" followed by a button that leads to the answer.
    if (
      verdict === "all" &&
      isTopic(label.name) &&
      !/\d/.test(value) &&
      Element.prototype.querySelector.call(target, "a[href],button,[role=button]")
    )
      return;
    if (verdict === "all") {
      remember(value, label);
      hideAll(target);
    } else if (verdict === "embedded") {
      const run = textUnder(target);
      for (const [a, b] of embedded(run.text, label.name)) {
        remember(run.text.slice(a, b), label);
        project(run, [a, b, true]);
      }
    }
  }
  function checkRun(label, run) {
    const verdict = decide(label, run.text);
    if (verdict === "all") project(run, [0, run.text.length, true]);
    else if (verdict === "embedded")
      for (const [a, b] of embedded(run.text, label.name)) project(run, [a, b, true]);
  }
  return { check, checkRun, project };
}

const amount = /\d\s*(?:,[-–])?\s*(?:Kč|CZK|€|EUR)/i;
// "Heslo | 50 Kč" in a column headed "Cena" lists the price of a service.
function isPriceCell(cell) {
  if (!amount.test(content(cell))) return false;
  const table = closest(cell, "table,[role=table],[role=grid]");
  const head = table && Element.prototype.querySelector.call(table, "tr,[role=row]");
  const position = [...read(parent(cell), "children")].indexOf(cell);
  const title = head && head !== parent(cell) && read(head, "children")[position];
  return Boolean(title) && /(?:^|\s)(?:cen|poplat|price|fee)/i.test(content(title));
}
// Label and value in separate table cells, dt/dd, summary/details, label or
// adjacent blocks. Inline neighbours are parts of one paragraph: see indexInline.
function pairedValue(el, { check }) {
  const cell = matches(el, cells);
  if (!cell && !matches(el, "label") && isInline(el)) return;
  const label = labelOf(el);
  if (!label) return;
  const usable = (target) =>
    target &&
    !matches(target, skip + "," + headingSelector) &&
    !Element.prototype.querySelector.call(target, structure);
  if (cell) {
    const isHead = (x) => matches(x, "th,[role=columnheader],[role=rowheader]");
    const beside = next(el);
    // "Heslo123" beside "Heslo" is a value, although it resembles a label.
    if (
      beside &&
      matches(beside, cells) &&
      !matches(beside, "th,[role=columnheader]") &&
      !(labelOf(beside) && !/\d/.test(content(beside)))
    ) {
      if (!isPriceCell(beside)) check(label, beside);
      // A row header describes every cell of its row.
      if (isHead(el))
        for (let n = next(beside); n && matches(n, cells); n = next(n)) {
          if (isHead(n) || labelOf(n)) break;
          if (!amount.test(content(n))) check(label, n);
        }
      return;
    }
    // A column header: protect the same position in the following rows.
    const position = [...read(parent(el), "children")].indexOf(el);
    const table = closest(el, "table,[role=table],[role=grid]");
    if (!table) return;
    let after = false;
    for (const row of Element.prototype.querySelectorAll.call(
      table,
      "tr,[role=row]",
    )) {
      if (after) check(label, read(row, "children")[position]);
      else after = row === parent(el);
    }
  } else if (matches(el, "dt")) {
    let n = next(el);
    while (n && matches(n, "dt")) n = next(n);
    for (; n && matches(n, "dd"); n = next(n)) check(label, n);
  } else if (matches(el, "summary")) {
    const answer = [];
    for (let n = next(el); n; n = next(n)) if (usable(n)) answer.push(n);
    // One explained answer may have short parts: "Volejte 800 …", "Více informací".
    const loose =
      answer.length > 1 && publicValue(label.name, answer.map(content).join(" "));
    for (const n of answer) check(label, n, loose);
  } else {
    let owner = el;
    for (let i = 0; i < 3 && !next(owner); i++) {
      const wrapper = parent(owner);
      if (!wrapper || read(wrapper, "childElementCount") !== 1) return;
      owner = wrapper;
    }
    // Adjacent label/value blocks are local. Never mask a following section.
    const target = next(owner);
    if (!usable(target)) return;
    const loose = !matches(el, "label") && !label.colon;
    // Neighbours in a menu are not pairs.
    if (loose && closest(el, "a,button,nav,[role=navigation],[role=menu]")) return;
    check(label, target, loose, !next(target) && !read(owner, "previousElementSibling"));
  }
}

// Heslo: bluefox <b>lemonfox</b>, 777 <b>123</b> 456, od <b>200</b> do 400 Kč:
// each node is harmless or meaningless alone, their inline sequence is not.
// `from` is the element itself or its shadow root.
function indexInline(el, from, guard, pairs, phrases) {
  // Structured data is parsed as a whole. Never cut its source.
  if (!read(from, "firstChild") || matches(el, nonText)) return;
  let run = paragraph(),
    before = null;
  function flush(block) {
    const current = run;
    run = paragraph();
    if (current.nodes) {
      protect(current);
      // A shadow host may already have been read inside its paragraph.
      const fresh = current.parts.some(({ node }) => node && !phrases.has(node));
      if (/\bod\s|\d\s*[-–—]\s*\d/i.test(current.text) && current.nodes > 1 && fresh) {
        for (const { node } of current.parts) if (node) phrases.set(node, true);
        if (!phrases.has(el)) phrases.set(el, []);
        phrases.get(el).push(current.parts);
      }
    }
    if (current.text.trim()) {
      // <div>Heslo:<div>x</div></div> and <div><p>Heslo:</p>x</div>
      if (block) {
        const label = labelIn(current.text);
        if (
          label?.colon &&
          !matches(block, skip + "," + headingSelector) &&
          !Element.prototype.querySelector.call(block, structure)
        )
          pairs.check(label, block);
      }
      if (before && !isPrivate(before)) {
        const label = labelOf(before);
        if (label && (label.colon || matches(before, "summary")))
          pairs.checkRun(label, current);
      }
      before = null;
    }
    if (block) before = block;
  }
  function protect({ parts, elements, text, nodes }) {
    const only = nodes === 1 && parts.find((p) => p.node).node;
    // Sealing the same string gives the same answer. Differences come from
    // several nodes and from line breaks that the page does not render.
    if (only && !/[\t\n\r\f]|\s{2}/.test(only.data)) return;
    let raw = "";
    for (const part of parts) {
      part.raw = raw.length;
      raw += part.node ? part.node.data : text.slice(part.from, part.to);
    }
    const sealed = (hit, start, end) => {
      if (hit.length !== 1) return false;
      const [a, b] = local(hit[0], start, end);
      return (
        guard.hides(hit[0].node.data, a, b) &&
        guard.hides(raw, hit[0].raw + a, hit[0].raw + b)
      );
    };
    const current = { parts, elements, text };
    for (const span of guard.runSpans(text))
      pairs.project(current, span, (hit) => sealed(hit, span[0], span[1]));
    // Content removed by CSS splits the source, but not what the reader sees.
    if (nodes > 2) {
      const shown = parts.filter(({ node }) => {
        for (let n = node && parent(node); n && n !== el; n = parent(n))
          if (getComputedStyle(n).display === "none") return false;
        return true;
      });
      if (shown.length < parts.length) {
        const view = paragraph();
        for (const { node, from, to } of shown)
          append(view, node, text.slice(from, to));
        for (const span of guard.runSpans(view.text)) pairs.project(view, span);
      }
    }
  }
  // Follow the rendered tree: an inline component continues the sentence.
  const childrenOf = (root) => {
    if (root === from) return read(root, "childNodes");
    const assigned = matches(root, "slot") && root.assignedNodes?.();
    return assigned?.length ? assigned : read(read(root, "shadowRoot") ?? root, "childNodes");
  };
  function visit(root) {
    for (const node of childrenOf(root)) {
      const type = read(node, "nodeType");
      if (type === Node.TEXT_NODE) {
        if (privateRoots.has(node) || (node.assignedSlot && isPrivate(node)))
          append(run, null, " ");
        else append(run, node, sourceText(node));
      } else if (type === Node.ELEMENT_NODE) {
        // Form fields and masked elements keep their place, not their content.
        const tag = read(node, "localName");
        if (ignored.has(tag) || isGraphic(node)) continue;
        if (
          privateRoots.has(node) ||
          (read(node, "assignedSlot") && isPrivate(node))
        )
          append(run, null, " ");
        else if (tag === "br") append(run, null, "\n");
        else if (isInline(node)) {
          // <span>Heslo</span><span>x</span> as boxes: two words, not one.
          if (/\p{L}$/u.test(run.text) && !/^(?:inline|contents|ruby)/.test(getComputedStyle(node).display))
            append(run, null, " ");
          const own = run,
            start = run.text.length;
          visit(node);
          if (run === own)
            run.elements.push({ el: node, from: start, to: run.text.length });
        } else flush(node);
      }
    }
  }
  visit(from);
  flush(null);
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

export function indexDOM(data, guard) {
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
  const nodes = (data.nodes = {});
  const phrases = new WeakMap();
  let omitted = 0;
  const id = (el) => byElement.get(el)?.nodeId ?? null;
  function mask(node, replacement) {
    if (masked.has(node)) return;
    const known = fragments.has(node);
    mark(node, replacement);
    if (known) return;
    omitted++;
    const owner = nodes[id(parent(node))];
    if (owner) owner.omitted = (owner.omitted ?? 0) + 1;
  }
  function register(root, prefix, parentId, contact = false) {
    let i = 0;
    for (const el of read(root, "childNodes")) {
      const type = read(el, "nodeType");
      if (type === Node.TEXT_NODE) {
        if (el.assignedSlot && isPrivate(el.assignedSlot)) continue;
        if (contact && el.data.trim()) mask(el);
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
      if (property === "secret") {
        mask(el);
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
      const personal = contact || property === "contact";
      if (shadow) register(shadow, path + " › shadow", nodeId, personal);
      register(el, path, nodeId, personal);
    }
  }
  register(document, "", null);
  const pairs = relations(guard, mask);
  for (const { el } of entries) {
    if (!omitted || !isPrivate(el)) {
      pairedValue(el, pairs);
      const shadow = read(el, "shadowRoot");
      if (shadow || !isInline(el)) indexInline(el, el, guard, pairs, phrases);
      if (shadow) indexInline(el, shadow, guard, pairs, phrases);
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
