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

// Date.parse() takes nearly any text with a number for a date and mixes up days and
// months. Only the forms that search engines name are a date: ISO 8601, RFC 822 and 850.
const DATE = /^(?:\d{4}-\d\d(?:-\d\d)?(?:[T ]\d\d:\d\d(?::\d\d(?:\.\d+)?)?\s*(?:Z|UTC|GMT|[+-]\d\d:?\d\d)?)?|(?:(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*,?\s+)?\d{1,2}[\s-](?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[\s-](?:\d{4}|\d\d)(?:\s+\d\d:\d\d(?::\d\d)?\s*(?:[a-z]{1,4}|[+-]\d{4})?)?)$/i;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
// It also moves 29 February 2099 to 1 March. Such a day is no date.
const exists = (text) => {
  // Nor are minute 61 and the offset +9999, which it also counts on.
  const [, minute = 0, second = 0] = /\d\d:(\d\d)(?::(\d\d))?/.exec(text) ?? [];
  const [, hours = 0, minutes = 0] = /:.*[+-](\d\d):?(\d\d)$/.exec(text) ?? [];
  if (+minute > 59 || +second > 59 || +hours > 14 || +minutes > 59) return false;
  const iso = /^(\d{4})-(\d\d)(?:-(\d\d))?/.exec(text);
  const [, d, m, y] = iso ? [null, iso[3] ?? 1, +iso[2], iso[1]] : /(\d{1,2})[\s-]([a-z]{3})[a-z]*[\s-](\d+)/i.exec(text);
  const month = iso ? m : MONTHS.indexOf(m.toLowerCase()) + 1;
  // Date.parse() reads the years 00 to 49 as 20xx and 50 to 99 as 19xx.
  const year = y.length === 2 ? +y + (+y < 50 ? 2000 : 1900) : +y;
  return month >= 1 && month <= 12 && +d >= 1 && +d <= new Date(Date.UTC(year, month, 0)).getUTCDate();
};
const dateOf = (value) => {
  const text = value?.trim() ?? "";
  return DATE.test(text) && exists(text) ? Date.parse(text) : NaN;
};

/** "NoIndex , nofollow" → rules in the order of the declaration. Unknown words are kept as unknown. */
export function parseRules(content, now = Date.now()) {
  const rules = [];
  const parts = String(content ?? "").split(",");
  for (let i = 0; i < parts.length; i++) {
    if (!parts[i].trim()) continue;
    let [name, value] = split(parts[i]);
    if (name === "unavailable_after") {
      // A date may contain a comma: "Friday, 25-Jun-27 15:00:00 GMT".
      while (value && Number.isNaN(dateOf(value)) && i + 1 < parts.length && !known(split(parts[i + 1])[0])) value += "," + parts[++i];
      const at = dateOf(value);
      rules.push({ name, state: Number.isNaN(at) ? "invalid" : "valid", until: Number.isNaN(at) ? null : new Date(at).toISOString(), expired: at <= now, ...(Number.isNaN(at) ? { restrictive: true } : {}) });
    } else if (known(name) && VALUED.has(name) === (value !== null)) rules.push({ name, state: "valid" });
    else if (/^unavailable.?after\b/i.test(name)) rules.push({ name: "unavailable_after", state: "invalid", restrictive: true });
    // "noindex nofollow" or "noindex;": nobody can say how a robot reads it.
    else rules.push({ name: known(name) ? name : null, state: known(name) ? "invalid" : "unknown", restrictive: /noindex|nofollow|\bnone\b/i.test(parts[i]) });
  }
  return rules;
}

/** One X-Robots-Tag value, optionally with a robot in front: "googlebot: noindex, nofollow". */
export function parseHeader(value, now) {
  const out = [];
  let agent = "robots", text = [], named = false;
  // fetch() joins several headers by a comma. What follows a named robot may belong to
  // it or may have been a header of its own for all robots. That matters when it is, or
  // may be, a prohibition.
  const limits = (r) => r.restrictive || r.expired || ["noindex", "none", "nofollow"].includes(r.name);
  const flush = () => text.length && out.push({ agent, content: text.join(","), rules: parseRules(text.join(","), now), ambiguous: named && parseRules(text.slice(1).join(","), now).some(limits) });
  for (const part of String(value ?? "").split(",")) {
    if (!part.trim()) continue;
    const [name, rest] = split(part);
    if (rest !== null && !known(name) && /^[\w.*-]+$/.test(name)) {
      flush();
      [agent, text, named] = [name === "*" ? "robots" : name, [rest], true];
    } else text.push(part);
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
  // What cannot be read may be a prohibition. A date never says anything about links.
  const unclear = mine.filter((d) => d.rules.some((r) => r.restrictive));
  const unclearLinks = unclear.filter((d) => d.rules.some((r) => r.restrictive && r.name !== "unavailable_after"));
  // Only a named robot's own rules are in doubt for the others.
  const doubtful = declarations.filter((d) => d.ambiguous && d.agent !== "robots" && d.agent !== agent);
  return {
    agent,
    declared: mine.map((d) => d.id),
    index: noindex.length ? false : unclear.length || doubtful.length ? null : true,
    follow: nofollow.length ? false : unclearLinks.length || doubtful.length ? null : true,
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
  let own = null, url = null;
  try {
    own = new URL(raw.trim());
  } catch {}
  // Always against the base: "https:/path" and "https:path" are relative on a page with https.
  try {
    url = new URL(raw.trim(), base);
  } catch {
    url = own;
  }
  if (!url) return { ...none, state: "invalid" };
  const relative = /^https?:$/.test(url.protocol) && (!own || (url.href !== own.href && !/^[a-z][a-z\d+.-]*:\/\//i.test(raw.trim())));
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
  // Words that are only unknown do no harm, a known one with a wrong value is a mistake.
  const invalid = [...new Set(rows.flatMap((r) => r.invalid))].filter((name) => name !== "unknown");
  return {
    state: !rows.length ? "missing"
      : valid.some((r) => !same(r.values, valid[0].values)) ? "conflicting"
      : valid.length && invalid.length ? "partly-invalid"
      : rows.length > 1 ? "repeated" : rows[0].state,
    count: rows.length,
    deviceWidth: valid.length ? valid.every((r) => r.values.width === "device-width") : null,
    invalid,
  };
}

/**
 * Link: <https://…>; rel="canonical". Parameters are read one by one, so that a text
 * in quotes never looks like a parameter. Only the first rel counts (RFC 8288).
 */
export function parseLinks(value) {
  const out = [], text = String(value ?? "");
  const param = /\s*;\s*(?:([\w!#$&+.^`|~*-]+)(?:\s*=\s*(?:"((?:[^"\\]|\\.)*)"|([^\s;,"]*)))?)?/y;
  const start = /\s*,?\s*<([^>]*)>/y;
  for (let at = 0; at < text.length; ) {
    start.lastIndex = at;
    const link = start.exec(text);
    if (!link) {
      at++;
      continue;
    }
    param.lastIndex = start.lastIndex;
    const params = {};
    for (let m; (m = param.exec(text)); at = param.lastIndex) if (m[1]) params[m[1].toLowerCase()] ??= m[2]?.replace(/\\(.)/g, "$1") ?? m[3] ?? "";
    at = Math.max(at, start.lastIndex);
    out.push({ address: link[1], rel: (params.rel ?? "").toLowerCase().split(/\s+/).filter(Boolean), anchor: params.anchor ?? null });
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
