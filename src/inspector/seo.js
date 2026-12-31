// What the page says to search engines, read from declarations alone. Pure
// functions: the page module feeds them the live document, the inspector the
// headers of a separate response. Nothing here says what an engine really did.
// Rules: https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag

const PLAIN = new Set(["all", "index", "follow", "noindex", "nofollow", "none", "nosnippet", "indexifembedded", "notranslate", "noimageindex", "noarchive", "nocache", "nositelinkssearchbox"]);
const VALUED = new Set(["max-snippet", "max-image-preview", "max-video-preview", "unavailable_after"]);
const split = (part) => {
  const at = part.indexOf(":");
  return at < 0 ? [part.trim().toLowerCase(), null] : [part.slice(0, at).trim().toLowerCase(), part.slice(at + 1).trim()];
};
const known = (name) => PLAIN.has(name) || VALUED.has(name);

/** "NoIndex , nofollow" → rules in the order of the declaration. Unknown words are kept as unknown. */
export function parseRules(content, now = Date.now()) {
  const rules = [];
  const parts = String(content ?? "").split(",");
  for (let i = 0; i < parts.length; i++) {
    if (!parts[i].trim()) continue;
    let [name, value] = split(parts[i]);
    if (name === "unavailable_after") {
      // A date may contain a comma: "Friday, 25-Jun-27 15:00:00 GMT".
      while (Number.isNaN(Date.parse(value)) && i + 1 < parts.length && !known(split(parts[i + 1])[0])) value += "," + parts[++i];
      const at = Date.parse(value);
      rules.push({ name, state: Number.isNaN(at) ? "invalid" : "valid", until: Number.isNaN(at) ? null : new Date(at).toISOString(), expired: at <= now });
    } else if (known(name) && VALUED.has(name) === (value !== null)) rules.push({ name, state: "valid" });
    // "noindex nofollow" or "noindex;": nobody can say how a robot reads it.
    else rules.push({ name: known(name) ? name : null, state: known(name) ? "invalid" : "unknown", restrictive: /noindex|nofollow|\bnone\b/i.test(parts[i]) });
  }
  return rules;
}

/** One X-Robots-Tag value, optionally with a robot in front: "googlebot: noindex, nofollow". */
export function parseHeader(value, now) {
  const out = [];
  let agent = "robots", text = [], named = false, ambiguous = false;
  const flush = () => text.length && out.push({ agent, content: text.join(","), rules: parseRules(text.join(","), now), ambiguous });
  for (const part of String(value ?? "").split(",")) {
    if (!part.trim()) continue;
    const [name, rest] = split(part);
    if (rest !== null && !known(name) && /^[\w.*-]+$/.test(name)) {
      flush();
      [agent, text, named, ambiguous] = [name === "*" ? "robots" : name, [rest], true, false];
    } else {
      // fetch() joins several headers by a comma. What follows a named robot may
      // belong to it or may have been a header of its own for all robots.
      if (named && ["noindex", "none", "nofollow"].includes(name)) ambiguous = true;
      text.push(part);
    }
  }
  flush();
  return out;
}

/** The sum of the prohibitions that apply to one robot, and the declarations that decided. */
export function effective(declarations, agent) {
  const mine = declarations.filter((d) => d.agent === "robots" || d.agent === agent);
  const having = (...names) => mine.filter((d) => d.rules.some((r) => r.state === "valid" && names.includes(r.name)));
  const expired = mine.filter((d) => d.rules.some((r) => r.expired));
  const noindex = [...new Set([...having("noindex", "none"), ...expired])];
  const nofollow = having("nofollow", "none");
  const unclear = mine.filter((d) => d.rules.some((r) => r.restrictive && r.state !== "valid"));
  // Only a named robot's own rules are in doubt for the others.
  const doubtful = declarations.filter((d) => d.ambiguous && d.agent !== "robots" && d.agent !== agent);
  return {
    agent,
    declared: mine.map((d) => d.id),
    index: noindex.length ? false : unclear.length || doubtful.length ? null : true,
    follow: nofollow.length ? false : unclear.length || doubtful.length ? null : true,
    byDefault: !mine.length,
    indexDecidedBy: (noindex.length ? noindex : having("index", "all")).map((d) => d.id),
    followDecidedBy: (nofollow.length ? nofollow : having("follow", "all")).map((d) => d.id),
    unclear: [...unclear, ...doubtful].map((d) => d.id),
    conflict: (noindex.length > 0 && having("index", "all").length > 0) || (nofollow.length > 0 && having("follow", "all").length > 0),
    expired: expired.length > 0,
  };
}

/** `raw` is null when the attribute is missing. `current` is the address of the page. */
export function readAddress(raw, base, current) {
  const none = { state: "empty", relative: null, url: null, differs: null };
  if (raw === null || !raw.trim()) return none;
  let absolute = null, url;
  try {
    absolute = new URL(raw.trim());
  } catch {}
  try {
    url = absolute ?? new URL(raw.trim(), base);
  } catch {
    return { ...none, state: "invalid" };
  }
  // "https:/path" and "https:path" are taken as relative by a browser.
  const relative = !/^[a-z][a-z\d+.-]*:\/\//i.test(raw.trim()) && /^https?:$/.test(url.protocol);
  if (!/^https?:$/.test(url.protocol) || !url.hostname) return { ...none, state: "invalid", relative };
  let differs = null;
  try {
    const page = new URL(current);
    differs = [["protocol", "protocol"], ["host", "host"], ["path", "pathname"], ["query", "search"], ["fragment", "hash"]].filter(([, key]) => url[key] !== page[key]).map(([name]) => name);
  } catch {}
  return { state: "valid", relative, url: url.href, differs };
}

/** Rows: { id, state, url, relative, differs, inHead, qualifiers }. */
export function summarizeCanonical(rows) {
  const usable = rows.filter((r) => r.inHead && !r.qualifiers.length);
  const valid = usable.filter((r) => r.state === "valid");
  const addresses = new Set(valid.map((r) => r.url));
  const state = !rows.length ? "missing"
    : addresses.size > 1 ? "conflicting"
    : valid.length > 1 ? "repeated"
    : valid.length ? "single"
    : !usable.length ? "ignored"
    : usable.some((r) => r.state === "invalid") ? "invalid" : "empty";
  const problems = [
    [valid.some((r) => r.relative), "RELATIVE"],
    [valid.length && usable.some((r) => r.state === "empty"), "ALSO_EMPTY"],
    [valid.length && usable.some((r) => r.state === "invalid"), "ALSO_INVALID"],
    [rows.some((r) => !r.inHead), "OUTSIDE_HEAD"],
    [rows.some((r) => r.qualifiers.length), "IGNORED_ATTRIBUTES"],
    [valid.some((r) => /#./.test(r.url)), "HAS_FRAGMENT"],
  ].filter(([yes]) => yes).map(([, code]) => code);
  const one = addresses.size === 1 ? valid[0] : null;
  const differs = one?.differs ?? null;
  return {
    state,
    count: rows.length,
    declaredId: one?.id ?? null,
    relation: !differs ? null : !differs.length ? "same" : differs.length === 1 && differs[0] === "fragment" ? "same-without-fragment" : differs.includes("host") ? "other-host" : "other-address",
    differs,
    problems,
  };
}

const SCALE = /^\d*\.?\d+$/;
const VIEWPORT = {
  width: (v) => v === "device-width" || (SCALE.test(v) && +v > 0),
  height: (v) => v === "device-height" || (SCALE.test(v) && +v > 0),
  "initial-scale": (v) => SCALE.test(v) && +v > 0 && +v <= 10,
  "minimum-scale": (v) => SCALE.test(v) && +v > 0 && +v <= 10,
  "maximum-scale": (v) => SCALE.test(v) && +v > 0 && +v <= 10,
  "user-scalable": (v) => /^(?:yes|no|0|1)$/.test(v),
  "viewport-fit": (v) => /^(?:auto|contain|cover)$/.test(v),
  "interactive-widget": (v) => /^(?:resizes-visual|resizes-content|overlays-content)$/.test(v),
};
export function parseViewport(content) {
  if (!content?.trim()) return { state: "empty", values: {}, invalid: [] };
  const values = {}, invalid = [];
  for (const [, key, value = ""] of content.matchAll(/([^\s=,;]+)(?:\s*=\s*([^\s=,;]*))?/g)) {
    const name = key.toLowerCase(), v = value.toLowerCase();
    if (VIEWPORT[name]?.(v)) values[name] = v;
    else invalid.push(VIEWPORT[name] ? name : "unknown");
  }
  return { state: Object.keys(values).length ? "valid" : "invalid", values, invalid };
}
export function summarizeViewport(rows) {
  const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
  const valid = rows.filter((r) => r.state === "valid");
  return {
    state: !rows.length ? "missing"
      : valid.some((r) => !same(r.values, valid[0].values)) ? "conflicting"
      : rows.length > 1 ? "repeated" : rows[0].state,
    count: rows.length,
    deviceWidth: valid.length ? valid.every((r) => r.values.width === "device-width") : null,
  };
}

/** Link: <https://…>; rel="canonical" */
export function parseLinks(value) {
  const out = [];
  for (const [, address, rest] of String(value ?? "").matchAll(/<([^>]*)>((?:\s*;\s*[\w*-]+(?:\s*=\s*(?:"[^"]*"|[^\s;,"]*))?)*)/g)) {
    const rel = /;\s*rel\s*=\s*(?:"([^"]*)"|([^\s;,"]*))/i.exec(rest);
    out.push({ address, rel: (rel?.[1] ?? rel?.[2] ?? "").toLowerCase().split(/\s+/).filter(Boolean) });
  }
  return out;
}

export const SIGNALS = {
  NOINDEX_IN_PAGE: ["red", "Stránka zakazuje indexaci značkou robots."],
  NOINDEX_IN_HEADER: ["red", "Indexaci zakazuje hlavička X-Robots-Tag v samostatně ověřené odpovědi na tuto adresu."],
  EXPIRED: ["red", "Termín unavailable_after už uplynul, stránka se nemá zobrazovat ve vyhledávání."],
  UNCLEAR_RULE: ["orange", "Pravidlo pro roboty je zapsané tak, že ho nejde spolehlivě vyhodnotit."],
  PAGE_ERROR: ["orange", "Server stránku vrátil s chybovým stavem, povolení indexace proto nejde potvrdit."],
  HEADERS_NOT_CHECKED: ["orange", "V HTML zákaz indexace není. Hlavičky odpovědi nejsou ověřené, mohou indexaci zakázat."],
  HEADERS_CHECK_FAILED: ["orange", "V HTML zákaz indexace není. Hlavičky odpovědi se nepodařilo ověřit."],
  HEADERS_OF_OTHER_ADDRESS: ["orange", "V HTML zákaz indexace není. Samostatný dotaz skončil na jiné adrese, její hlavičky o této stránce nerozhodují."],
  NOT_READ: ["orange", "Pravidla pro roboty se ze stránky nepodařilo přečíst."],
  ALLOWED: ["green", "HTML stránky ani samostatně ověřené hlavičky indexaci nezakazují."],
};
/**
 * The colour of the address block. Green needs both sources checked.
 * page: declarations of the live document or null, response: { status, own } of the
 * original navigation, headers: the state of the separate check.
 */
export function indexingSignal({ page, response, headers, agent = "googlebot" }) {
  const checked = headers.state === "checked";
  const own = page && effective(page, agent);
  const sent = checked ? effective(headers.robots, agent) : null;
  const code = !page ? "NOT_READ"
    : own.index === false ? (own.expired && !page.some((d) => own.indexDecidedBy.includes(d.id) && d.rules.some((r) => r.state === "valid" && ["noindex", "none"].includes(r.name))) ? "EXPIRED" : "NOINDEX_IN_PAGE")
    : sent && !headers.redirected && headers.status < 400 && sent.index === false ? "NOINDEX_IN_HEADER"
    : own.index === null ? "UNCLEAR_RULE"
    : response?.own && response.status >= 400 ? "PAGE_ERROR"
    : headers.state === "failed" ? "HEADERS_CHECK_FAILED"
    : !checked ? "HEADERS_NOT_CHECKED"
    : headers.redirected ? "HEADERS_OF_OTHER_ADDRESS"
    : headers.status >= 400 || headers.status < 200 ? "HEADERS_CHECK_FAILED"
    : sent.index === null ? "UNCLEAR_RULE" : "ALLOWED";
  const [color, message] = SIGNALS[code];
  return {
    color, code, message, agent,
    decidedBy: code === "NOINDEX_IN_HEADER" ? sent.indexDecidedBy : code === "UNCLEAR_RULE" ? [...own.unclear, ...(sent?.unclear ?? [])] : page ? own.indexDecidedBy : [],
    scope: [
      { source: "live-document", state: page ? "checked" : "failed" },
      { source: "response-headers", state: checked ? "checked-separately" : headers.state === "failed" ? "failed" : "not-checked" },
      { source: "original-html", state: "not-checked" },
      { source: "robots-txt", state: "not-checked" },
    ],
  };
}
