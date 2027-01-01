// Runs in the isolated world of the source page, between watch.js and the
// Collector and in the same injection, so all three see the same moment. Reads
// what the page declares for search engines, and later the sizes of image files
// that the browser already knows. It requests nothing from the network.
import { privacy } from "../collector/privacy.js";
import { parseRules, parseViewport, readAddress } from "./seo.js";

const KEY = "__axoSignals1";
const HANDLES = Symbol.for("axo.collector.1.1.handles");
const RELATED = new Set(["alternate", "amphtml", "prev", "next", "shortlink", "icon", "manifest"]);
const ROBOTS = /^(?:robots|googlebot(?:-[a-z]+)?|bingbot|seznambot|yandex|duckduckbot|applebot|slurp)$/;
const nodeOf = (el) => globalThis[HANDLES]?.ids.get(el) ?? null;

function readDocument() {
  const rows = { canonical: [], links: [], robots: [], viewport: [] };
  const current = location.href;
  const inHead = (el) => !!document.head?.contains(el);
  for (const el of document.querySelectorAll("link[rel]")) {
    const rel = [...new Set(el.getAttribute("rel").toLowerCase().split(/\s+/).filter(Boolean))];
    const raw = el.getAttribute("href");
    if (rel.includes("canonical"))
      rows.canonical.push({
        el, id: "canonical:" + (rows.canonical.length + 1), rel, raw, inHead: inHead(el),
        // Google does not use a canonical with any of these.
        qualifiers: ["hreflang", "lang", "media", "type"].filter((name) => el.hasAttribute(name)),
        ...readAddress(raw, el.baseURI, current),
      });
    else if (inHead(el) && rel.some((r) => RELATED.has(r)) && !rel.includes("stylesheet") && rows.links.length < 200)
      rows.links.push({ el, id: "head-link:" + (rows.links.length + 1), rel, raw, hreflang: el.getAttribute("hreflang"), media: el.getAttribute("media"), type: el.getAttribute("type"), ...readAddress(raw, el.baseURI, current) });
  }
  for (const el of document.querySelectorAll("meta[name]")) {
    const name = el.getAttribute("name").trim().toLowerCase();
    const content = el.getAttribute("content");
    if (ROBOTS.test(name)) rows.robots.push({ el, id: "robots:" + (rows.robots.length + 1), agent: name, content, inHead: inHead(el), rules: parseRules(content) });
    else if (name === "viewport") rows.viewport.push({ el, id: "viewport:" + (rows.viewport.length + 1), content, inHead: inHead(el), ...parseViewport(content) });
  }
  const nav = performance.getEntriesByType("navigation")[0];
  return {
    rows,
    base: { overridden: !!document.querySelector("base[href]") },
    response: nav && {
      status: nav.responseStatus || null,
      contentType: nav.contentType || document.contentType,
      redirectCount: nav.redirectCount,
      // After pushState the response belongs to the address the visit began with.
      own: nav.name.split("#")[0] === current.split("#")[0],
    },
  };
}

/** Nothing leaves the page before it went through the same protection as the snapshot. */
function seal({ rows, ...rest }) {
  const strip = ({ el, ...row }) => ({ ...row, nodeId: nodeOf(el) });
  const address = (row) => ({ ...strip(row), raw: row.raw ?? "", url: row.url ?? "", missing: row.raw === null });
  const data = {
    blocks: [],
    // The address of the page teaches the protection what is secret in the others.
    links: [{ id: "page", raw: location.href, url: location.href }, ...[...rows.canonical, ...rows.links].map(address)],
    meta: [...rows.robots, ...rows.viewport].map((row) => ({ ...strip(row), value: row.content ?? "", missing: row.content === null })),
  };
  const sealed = privacy().seal(data);
  const link = ({ private: hidden, missing, raw, url, ...row }) => ({ ...row, raw: missing ? null : raw, url: url || null, masked: hidden });
  const meta = ({ missing, value, content: _, ...row }) => ({ ...row, content: missing ? null : value });
  const [links, metas] = [sealed.links.map(link), sealed.meta.map(meta)];
  const of = (list, prefix) => list.filter((row) => row.id.startsWith(prefix + ":"));
  return { ...rest, canonical: of(links, "canonical"), links: of(links, "head-link"), robots: of(metas, "robots"), viewport: of(metas, "viewport") };
}

// ---- image files ----
// A response that a script asked for may differ from the one an image got.
const FOREIGN = new Set(["fetch", "xmlhttprequest", "beacon", "script", "iframe", "navigation", "eventsource"]);
const size = (n) => (Number.isFinite(n) && n > 0 ? n : null);

function elements() {
  const found = new Map();
  const ids = globalThis[HANDLES]?.ids;
  if (!ids) return found;
  const roots = [document];
  for (const root of roots)
    for (const el of root.querySelectorAll("*")) {
      if (el.shadowRoot) roots.push(el.shadowRoot);
      if (el.localName === "img" && ids.has(el)) found.set(ids.get(el), el);
    }
  return found;
}
export function dataUrlSize(address) {
  const at = address.indexOf(",");
  if (at < 0) return null;
  const body = address.slice(at + 1).split("#")[0];
  try {
    if (/;\s*base64\s*$/i.test(address.slice(0, at))) return atob(decodeURIComponent(body).replace(/\s/g, "")).length;
    let bytes = 0;
    for (const [part] of body.matchAll(/%[\da-f]{2}|[^%]+|%/gi)) bytes += /^%[\da-f]{2}$/i.test(part) ? 1 : new TextEncoder().encode(part).length;
    return bytes;
  } catch {
    return null;
  }
}
async function readFile(address) {
  const no = (reason) => ({ reason });
  const now = new Date().toISOString();
  if (/^data:/i.test(address)) {
    const bytes = dataUrlSize(address);
    return bytes === null ? no("DATA_UNREADABLE") : { bytes, method: "data-url", encodedBytes: null, transferredBytes: null, type: /^data:([\w.+-]+\/[\w.+-]+)/i.exec(address)?.[1].toLowerCase() ?? null, loadedAt: null, measuredAt: now };
  }
  if (/^blob:/i.test(address)) {
    try {
      const blob = await (await fetch(address)).blob(); // memory of this page, no network
      return { bytes: blob.size, method: "blob", encodedBytes: null, transferredBytes: null, type: blob.type || null, loadedAt: null, measuredAt: now };
    } catch {
      return no("BLOB_GONE");
    }
  }
  const all = performance.getEntriesByName(address.split("#")[0], "resource");
  const entries = (all.length ? all : performance.getEntriesByName(address, "resource")).filter((e) => !FOREIGN.has(e.initiatorType));
  if (!entries.length) return no(performance.getEntriesByType("resource").length >= 250 ? "RECORDS_FULL" : "NO_RECORD");
  const good = entries.filter((e) => !(e.responseStatus >= 400) && e.decodedBodySize > 0);
  if (!good.length) return no(entries.some((e) => e.responseStatus >= 400) ? "LOAD_FAILED" : "NOT_EXPOSED");
  // One address, two different files: nobody can say which one is shown where.
  if (good.length !== entries.length || new Set(good.map((e) => e.decodedBodySize)).size > 1) return no("SEVERAL_VERSIONS");
  const e = good.at(-1);
  return {
    bytes: e.decodedBodySize, method: "resource-timing", encodedBytes: size(e.encodedBodySize), transferredBytes: Number.isFinite(e.transferSize) ? e.transferSize : null,
    type: e.contentType || null, loadedAt: new Date(performance.timeOrigin + e.responseEnd).toISOString(), measuredAt: now,
  };
}
/** wanted: [{ id, nodeId, url, img, selected }]. url is null when the snapshot hides a part of it. */
async function measure(wanted) {
  const images = elements(), files = new Map(), out = [];
  // Chrome leaves null out of the arguments of an injected function.
  for (const { id, nodeId, url = null, img, selected } of wanted) {
    let address = url;
    if (img) {
      const el = images.get(nodeId);
      if (!el) { out.push({ id, reason: "ELEMENT_GONE" }); continue; }
      if (selected ? url !== null && el.currentSrc !== url : url !== null && el.currentSrc && el.currentSrc !== url) { out.push({ id, reason: selected ? "SOURCE_CHANGED" : "NOT_SELECTED" }); continue; }
      if (!el.currentSrc || !el.complete) { out.push({ id, reason: "NOT_LOADED" }); continue; }
      if (!el.naturalWidth) { out.push({ id, reason: "LOAD_FAILED" }); continue; }
      address = el.currentSrc;
    }
    if (address === null) { out.push({ id, reason: "ADDRESS_HIDDEN" }); continue; }
    if (!files.has(address)) files.set(address, { key: files.size + 1, ...(await readFile(address).catch(() => ({ reason: "MEASURING_FAILED" }))) });
    out.push({ id, ...files.get(address) });
  }
  return out;
}

const store = (globalThis[KEY] ??= { memory: [] });
// A new injection may bring a newer build of these two.
store.measure = measure;
store.take = (time) => {
  const found = store.memory.filter((m) => m.time <= time).at(-1);
  return found ? (found.error ? { error: found.error } : seal(found.read)) : null;
};
try {
  store.memory.push({ time: new Date().toISOString(), read: readDocument() });
} catch (error) {
  store.memory.push({ time: new Date().toISOString(), error: error.name });
}
if (store.memory.length > 8) store.memory.shift();
