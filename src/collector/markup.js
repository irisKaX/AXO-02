import { closest, content, skip, uniqueId } from "./dom.js";
import { sensitive } from "./privacy.js";

function propertyValue(el, kind) {
  // Microdata attribute semantics. Keep the rendered wording independently.
  const key =
    kind === "RDFa"
      ? ["content", "resource", "href", "src", "datetime"].find((k) =>
          el.hasAttribute(k),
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
        }[el.localName];
  if (key && el.hasAttribute(key))
    return { value: el.getAttribute(key), via: key };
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
  const copy = document.createElement("span");
  for (const { name, value } of el.attributes) {
    if (
      sourceAttrs.has(name) &&
      !(privateProperty && ["content", "href", "src"].includes(name))
    )
      copy.setAttribute(name, value);
  }
  return copy.outerHTML
    .replace(/^<span/, "<" + el.localName)
    .replace(/<\/span>$/, "");
}

export function markup({ el, add, index, privacy }) {
  if (
    el.localName === "title" &&
    el.namespaceURI === "http://www.w3.org/1999/xhtml"
  )
    add("meta", { key: "title", value: el.textContent });
  if (el.matches('meta[name="description" i]'))
    add("meta", { key: "description", value: el.getAttribute("content") });
  if (
    el.localName === "script" &&
    (el.getAttribute("type") || "").split(";")[0].trim().toLowerCase() ===
      "application/ld+json"
  )
    add("blocks", { kind: "JSON-LD", raw: el.textContent });
  if (/^h[1-6]$/.test(el.localName))
    add("headings", { level: +el.localName[1], text: content(el).trim() });

  for (const { kind, scope, prop, type } of vocabularies) {
    const isScope = el.hasAttribute(scope);
    if (!isScope && !(el.hasAttribute(prop) && !el.closest("[" + scope + "]")))
      continue;
    const evidence = [],
      fields = {};
    const roots = [el];
    if (isScope && kind === "Microdata") {
      for (const token of (el.getAttribute("itemref") || "").split(/\s+/)) {
        const root = uniqueId(el, token);
        if (root) roots.push(root);
      }
    }
    const seen = new Set();
    function visit(node) {
      if (seen.has(node) || !index.id(node) || node.matches(skip)) return;
      seen.add(node);
      const childScope = node !== el && node.hasAttribute(scope);
      if (node !== el || !isScope) {
        for (const property of (node.getAttribute(prop) || "")
          .split(/\s+/)
          .filter(Boolean)) {
          const key = property.split(/[/:#]/).pop();
          const source = index.byElement.get(node);
          const base = {
            property,
            element: node.localName,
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
            : detail.value;
          const text = content(node).trim();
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
        for (const child of node.children) visit(child);
    }
    for (const root of roots) visit(root);
    add("blocks", {
      kind,
      fields,
      evidence,
      type: el.getAttribute(type),
      raw: attributes(
        el,
        evidence.some((e) => sensitive(e.property.split(/[/:#]/).pop())),
      ),
      parentScopeId: index.id(el.parentElement?.closest("[" + scope + "]")),
      property: el.getAttribute(prop),
      scopeId: isScope ? index.id(el) : null,
    });
  }
}

export function link({ el, index, add, privacy }) {
  if (!el.matches("a[href],area[href],a[xlink\\:href]")) return;
  const raw = el.getAttribute("href") ?? el.getAttribute("xlink:href");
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
  for (const ref of (el.getAttribute("aria-labelledby") || "").split(/\s+/)) {
    const source = uniqueId(el, ref);
    if (source) label("aria-labelledby", content(source), source);
  }
  label("aria-label", el.getAttribute("aria-label"));
  if (el.localName === "area") label("alt", el.getAttribute("alt"));
  for (const img of el.querySelectorAll("img[alt]")) {
    if (!closest(img, skip)) label("img.alt", img.getAttribute("alt"), img);
  }
  label("title", el.getAttribute("title"));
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
    rel: el.getAttribute("rel"),
    targetAttribute: el.getAttribute("target"),
    anchor:
      raw.trim().startsWith("#") ||
      !!(url?.hash && url.href.split("#")[0] === location.href.split("#")[0]),
    action:
      el.hasAttribute("download") ||
      el.hasAttribute("onclick") ||
      el.getAttribute("role") === "button",
  });
}
