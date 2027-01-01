import {
  closest,
  content,
  skip,
  uniqueId,
  matches,
  read,
  attr,
  hasAttr,
} from "./dom.js";
import { sensitive } from "./privacy.js";

function propertyValue(el, kind) {
  // Microdata attribute semantics. Keep the rendered wording independently.
  const key =
    kind === "RDFa"
      ? ["content", "resource", "href", "src", "datetime"].find((k) =>
          hasAttr(el, k),
        )
      : {
          meta: "content",
          audio: "src",
          embed: "src",
          iframe: "src",
          img: "src",
          source: "src",
          track: "src",
          video: "src",
          a: "href",
          area: "href",
          link: "href",
          object: "data",
          data: "value",
          meter: "value",
          time: "datetime",
        }[read(el, "localName")];
  if (key && hasAttr(el, key)) return { value: attr(el, key), via: key };
  return { value: content(el).trim(), via: "textContent" };
}
const fieldsToShow = new Set([
  "name",
  "price",
  "priceCurrency",
  "description",
  "lowPrice",
  "highPrice",
]);
const vocabularies = [
  { kind: "Microdata", scope: "itemscope", prop: "itemprop", type: "itemtype" },
  { kind: "RDFa", scope: "typeof", prop: "property", type: "typeof" },
];
const sourceAttrs = new Set([
  "itemscope",
  "itemprop",
  "itemtype",
  "itemref",
  "itemid",
  "typeof",
  "property",
  "vocab",
  "resource",
  "about",
  "id",
  "class",
  "name",
  "content",
  "datetime",
  "href",
  "src",
]);
function attributes(el, privateProperty) {
  // Serialize only provenance attributes, never handlers, nonces, arbitrary
  // data-* attributes or form controls. DOM serialization preserves escaping.
  const copy = Document.prototype.createElement.call(document, "span");
  for (const { name, value } of read(el, "attributes")) {
    if (
      sourceAttrs.has(name) &&
      !(privateProperty && ["content", "href", "src"].includes(name))
    )
      copy.setAttribute(name, value);
  }
  return copy.outerHTML
    .replace(/^<span/, "<" + read(el, "localName"))
    .replace(/<\/span>$/, "");
}

export function markup({ el, add, index, privacy }) {
  if (
    read(el, "localName") === "title" &&
    el.namespaceURI === "http://www.w3.org/1999/xhtml"
  )
    add("meta", { key: "title", value: privacy.title(content(el)) });
  if (matches(el, 'meta[name="description" i]'))
    add("meta", { key: "description", value: attr(el, "content") });
  if (
    read(el, "localName") === "script" &&
    (attr(el, "type") || "").split(";")[0].trim().toLowerCase() ===
      "application/ld+json"
  )
    add("blocks", { kind: "JSON-LD", raw: content(el) });
  if (/^h[1-6]$/.test(read(el, "localName")))
    add("headings", {
      level: +read(el, "localName")[1],
      text: content(el).trim(),
    });

  for (const { kind, scope, prop, type } of vocabularies) {
    const isScope = hasAttr(el, scope);
    if (
      !isScope &&
      !(
        hasAttr(el, prop) &&
        !Element.prototype.closest.call(el, "[" + scope + "]")
      )
    )
      continue;
    const evidence = [],
      fields = {};
    const roots = [el];
    if (isScope && kind === "Microdata") {
      for (const token of (attr(el, "itemref") || "").split(/\s+/)) {
        const root = uniqueId(el, token);
        if (root) roots.push(root);
      }
    }
    // "og:title" and "twitter:title" are the title once more.
    let hidden = false;
    const named = (key, value) => {
      const safe = key === "title" && typeof value === "string" ? privacy.title(value) : value;
      hidden ||= safe !== value;
      return safe;
    };
    const seen = new Set();
    function visit(node) {
      if (seen.has(node) || !index.id(node) || matches(node, skip)) return;
      seen.add(node);
      const childScope = node !== el && hasAttr(node, scope);
      if (node !== el || !isScope) {
        for (const property of (attr(node, prop) || "")
          .split(/\s+/)
          .filter(Boolean)) {
          const key = property.split(/[/:#]/).pop();
          const source = index.byElement.get(node);
          const base = {
            property,
            element: read(node, "localName"),
            nodeId: source.nodeId,
            path: source.path,
          };
          if (childScope) {
            evidence.push({ ...base, via: scope, scopeId: source.nodeId });
            continue;
          }
          const detail = propertyValue(node, kind);
          const sensitiveField = sensitive(key);
          const value = sensitiveField
            ? privacy.remember(detail.value)
            : named(key, detail.value);
          const text = named(key, content(node).trim());
          evidence.push({
            ...base,
            via: detail.via,
            value,
            text: sensitiveField ? privacy.remember(text) : text,
          });
          // fields is a compatibility projection. evidence keeps repetitions.
          if (fieldsToShow.has(key) && !Object.hasOwn(fields, key))
            fields[key] = value;
        }
      }
      if (!childScope && isScope)
        for (const child of read(node, "children")) visit(child);
    }
    for (const root of roots) visit(root);
    add("blocks", {
      kind,
      fields,
      evidence,
      type: attr(el, type),
      raw: attributes(
        el,
        hidden || evidence.some((e) => sensitive(e.property.split(/[/:#]/).pop())),
      ),
      parentScopeId: index.id(
        closest(read(el, "parentElement"), "[" + scope + "]"),
      ),
      property: attr(el, prop),
      scopeId: isScope ? index.id(el) : null,
    });
  }
}

export function link({ el, index, add, privacy }) {
  if (!matches(el, "a[href],area[href],a[xlink\\:href]")) return;
  const raw = attr(el, "href") ?? attr(el, "xlink:href");
  let url;
  try {
    url = new URL(raw, el.baseURI);
  } catch {
    /* retain invalid input */
  }
  const labels = [];
  function label(via, text, node = el) {
    if (text?.trim())
      labels.push({ via, text: text.trim(), nodeId: index.id(node) });
  }
  label("textContent", content(el));
  for (const ref of (attr(el, "aria-labelledby") || "").split(/\s+/)) {
    const source = uniqueId(el, ref);
    if (source) label("aria-labelledby", content(source), source);
  }
  label("aria-label", attr(el, "aria-label"));
  if (read(el, "localName") === "area") label("alt", attr(el, "alt"));
  for (const img of el.querySelectorAll("img[alt]")) {
    if (index.id(img)) label("img.alt", img.getAttribute("alt"), img);
  }
  label("title", attr(el, "title"));
  const labelSource = labels[0]?.via ?? "none";
  const text = labels
    .filter((l) => l.via === labelSource)
    .map((l) => l.text)
    .join(" ");
  add("links", {
    text,
    labelSource,
    labels,
    raw,
    url: url?.href ?? "",
    addressId: privacy.addressId(url?.href),
    rel: attr(el, "rel"),
    targetAttribute: attr(el, "target"),
    anchor:
      raw.trim().startsWith("#") ||
      !!(url?.hash && url.href.split("#")[0] === location.href.split("#")[0]),
    action:
      hasAttr(el, "download") ||
      hasAttr(el, "onclick") ||
      attr(el, "role") === "button",
  });
}
