// The isolated world's only output boundary. No raw fields or lookup tables
// are retained after this scan. Page-supplied strings are untrusted.
const marker = "⟦AXO-skryto⟧";
const identifier =
  /^(?:sku|gtin\d*|productID|identifier|price|highPrice|lowPrice|mpn|isbn|assetId|id)$/i;
const field =
  /^(?:auth(?:orization)?|password|passwd|heslo|secret|clientsecret|apikey|key|session(?:id)?|code|email|telephone|phone|mobile|sid|phpsessid|jsessionid|jwt|sig|signature|xamzsignature|xgoogsignature|iban|cardnumber|rodnecislo|birthnumber|cookie|setcookie)$/i;
export function sensitive(key) {
  const name = key
    .normalize("NFKC")
    .replace(/\[[^\]]*\]/g, "")
    .replace(/[._\s-]/g, "");
  return (
    field.test(name) ||
    /token(?:id|value)?$/i.test(name) ||
    /(?:^|[.[])(?:token|password|secret|jwt|sid|access_token)\b/i.test(key)
  );
}
const assignment =
  /(?:^|[^\w])([\w.-]{1,80}(?:\[[^\]]{0,80}\])?)["']?\s*[:=]\s*["']?([^\n\r]*)/gi;
const authorization = /\b(?:Basic|Bearer)\s+[^\s,;"'<>]+/i;
const protectedPath =
  /(?:^|\/)(?:reset(?:[-_]?password)?|password[-_]?reset|recover(?:y)?|confirm|activate|verify|invite|magic[-_]?link|[^/?#]*token|session|secret|auth)(?:[/:=;]|$)/i;
const email = /[\w.+-]{1,64}@[\w.-]+\.[a-z]{2,}/gi;
const phone =
  /(?<![\p{L}\d])(?:(?:\+|00)(?:420|421)[ ./\u00a0\u202f-]?|(?:420|421)(?=\d{9}))?(?:\d{3}[ ./\u00a0\u202f-]?\d{3}[ ./\u00a0\u202f-]?\d{3}|\d{3}([ ./\u00a0\u202f-])\d{2}\1\d{2}\1\d{2})(?!\d)/gu;
const bank = /\b[A-Z]{2}\d{2}(?:[ \u00a0\u202f]?[A-Z0-9]){11,30}\b/gi;
const card = /(?<!\d)(?:\d[ \u00a0\u202f-]?){12,18}\d(?!\d)/g;
const birth = /\b\d{6}\s*\/\s*\d{3,4}\b/g;
const urlLike = /^(?:https?:\/\/|(?:\.{0,2}\/|[?#])\S|(?:tel|sms|mailto):)/i;
const contact = /(?:\b(?:tel|sms|mailto):|\bwa\.me\/)/i;
const currency = /^\s*(?:Kč|CZK|€|EUR|korun)/i;

function decode(value) {
  // Bound nested encodings. Ambiguous remaining escapes are rejected by
  // the URL component filter, never partially unescaped on output.
  for (let i = 0; i < 4 && /%[\da-f]{2}/i.test(value); i++) {
    value = value.replace(/(?:%[\da-f]{2})+/gi, (part) => {
      try {
        return decodeURIComponent(part);
      } catch {
        return part;
      }
    });
  }
  return value
    .replace(/\\u([\da-f]{4})/gi, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16)),
    )
    .replace(/\\+(?=["'\/])/g, "");
}

function personal(text, identifiers = false) {
  let result = text
    .replace(email, marker)
    .replace(birth, marker)
    .replace(bank, marker)
    .replace(card, marker);
  if (!identifiers)
    result = result.replace(phone, (value, sep, pos, full) => {
      const before = full.slice(Math.max(0, pos - 32), pos);
      const after = full.slice(pos + value.length);
      if (
        currency.test(after) ||
        /(?:\b(?:sku|id|ean|asset|isbn|gtin|model)\s*[:#-]?|Kč|CZK|€|EUR)\s*$/i.test(
          before,
        ) ||
        /^\.(?:jpg|jpeg|png|gif|webp|svg|avif)\b/i.test(after)
      )
        return value;
      return marker;
    });
  return result;
}

// Labels may appear in prose, malformed markup, nested redirects or escaped
// strings. Where a delimiter is ambiguous suppress the entire risky value.
function labelled(plain, remember) {
  if (authorization.test(plain)) return true;
  if (!/[:=]/.test(plain)) return false;
  for (const match of plain.matchAll(assignment)) {
    if (sensitive(match[1])) {
      remember(match[2], match[1]);
      return true;
    }
    // A non-secret assignment can contain another assignment.
    if (
      match[2] &&
      /[:=]/.test(match[2]) &&
      /(?:token|passw|heslo|secret|jwt|auth|session|sid|sig|key|code|email|phone|cookie)["'\][\w.-]*\s*[:=]/i.test(
        match[2],
      )
    )
      return true;
  }
  return false;
}

function sanitizeURL(input, remember) {
  let url;
  try {
    url = new URL(input, "https://unused.invalid/");
  } catch {
    return marker;
  }
  if (/^(?:tel|sms|mailto):$/i.test(url.protocol)) return url.protocol + marker;
  if (!/^https?:$/.test(url.protocol)) return marker;
  const path = decode(url.pathname);
  const unsafe = (value) =>
    /%[\da-f]{2}/i.test(value) ||
    contact.test(value) ||
    protectedPath.test(value) ||
    labelled(value, remember) ||
    personal(value) !== value;
  const origin = url.origin === "https://unused.invalid" ? "" : url.origin;
  if (
    url.username ||
    url.password ||
    url.hostname === "wa.me" ||
    protectedPath.test(path) ||
    /%[\da-f]{2}/i.test(path) ||
    personal(path, true) !== path ||
    labelled(path, remember)
  )
    return origin + "/" + marker;
  // Preserve the spelling, order, repeated keys and safe parameters. Parse
  // individual fields using form URL decoding, including '+' and encoded keys.
  const hash = input.indexOf("#"),
    before = hash < 0 ? input : input.slice(0, hash);
  const q = before.indexOf("?");
  let output = q < 0 ? before : before.slice(0, q);
  if (q >= 0) {
    const pairs = before
      .slice(q + 1)
      .split("&")
      .map((raw) => {
        const item = new URLSearchParams(raw).entries().next().value;
        if (!item) return raw;
        const name = decode(item[0]),
          value = decode(item[1]);
        if (/[=:&?#%/]/.test(name) || personal(name) !== name) return marker;
        if (sensitive(name)) {
          remember(value, name);
          return raw.split("=")[0] + "=" + marker;
        }
        if (identifier.test(name) && /^\d+$/.test(value)) return raw;
        if (unsafe(value)) return raw.split("=")[0] + "=" + marker;
        return raw;
      });
    output += "?" + pairs.join("&");
  }
  if (hash >= 0) {
    const fragment = input.slice(hash + 1);
    output += "#" + (unsafe(decode(fragment)) ? marker : fragment);
  }
  return output;
}

export function privacy() {
  const aliases = new Map(),
    secrets = new Set();
  const scope = Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) =>
    String.fromCharCode(97 + (n % 26)),
  ).join("");
  let applied = false;
  function addressId(address) {
    if (!address) return null;
    if (!aliases.has(address))
      aliases.set(address, scope + "-u" + (aliases.size + 1));
    return aliases.get(address);
  }
  function remember(value, key = "") {
    applied = true;
    // Only propagate distinctive opaque credentials, never ordinary words
    // such as ?code=Komfort, phone numbers, status strings or product names.
    if (
      typeof value === "string" &&
      value.length >= 6 &&
      value.length <= 2048 &&
      !value.includes(marker) &&
      !/\s/.test(value) &&
      (/[_,;]/.test(value) ||
        (value.length >= 12 && /[a-z]/i.test(value) && /\d/.test(value))) &&
      (!/^(?:code|key|sku|phone|telephone|email)$/i.test(key) ||
        /[,;]/.test(value))
    )
      secrets.add(value);
    return marker;
  }

  function seal(data) {
    const cache = new Map(),
      json = new Map(),
      visited = new WeakSet();
    function clean(text, id = false) {
      if (!text || (!/[\d@:=?%\\/]/.test(text) && !authorization.test(text)))
        return text;
      if (id && /^[-+\d\s.,]+$/.test(text)) return text;
      if (!id && cache.has(text)) return cache.get(text);
      let value = text;
      if (urlLike.test(text) && !/[\r\n]/.test(text))
        value = sanitizeURL(text, remember);
      else {
        const plain = decode(text);
        if (
          labelled(plain, remember) ||
          contact.test(plain) ||
          protectedPath.test(plain) ||
          (plain !== text && personal(plain, id) !== plain)
        )
          value = marker;
        else value = personal(text, id || /data:image\//i.test(text));
      }
      if (!id) cache.set(text, value);
      return value;
    }
    // Never call a free-text replacement on a serialized JSON document.
    const identifierNodes = new Set();
    for (const block of data.blocks) {
      for (const e of block.evidence ?? []) {
        if (identifier.test(e.property.split(/[/:#]/).pop()))
          identifierNodes.add(e.nodeId);
      }
      if (block.kind !== "JSON-LD") continue;
      try {
        let properties = 0,
          redacted = false;
        const obj = JSON.parse(block.raw, (key, v) => {
          if (v && typeof v === "object" && !Array.isArray(v))
            properties += Object.keys(v).length;
          // Discover labelled values in every block before considering copies.
          if (sensitive(key)) {
            redacted = true;
            return remember(v, key);
          }
          if (typeof v !== "string") return v;
          const safe = clean(v, identifier.test(key));
          redacted ||= safe !== v;
          return safe;
        });
        // JSON.parse retains the last duplicate property. Never reuse the
        // original bytes when a shadowed value escaped the typed traversal.
        const keys = block.raw.match(/"(?:\\.|[^"\\])*"\s*:/g)?.length ?? 0;
        json.set(block, { obj, redacted, duplicate: keys !== properties });
      } catch {
        block.raw = "";
        block.diagnostic = "invalid-json-omitted";
        applied = true;
      }
    }
    // Traverse shared objects once. Queue source strings so that an earlier
    // text copy can be protected after a later URL labels the same credential.
    const pending = [];
    function walk(obj) {
      if (visited.has(obj)) return;
      visited.add(obj);
      for (const [key, val] of Object.entries(obj)) {
        if (typeof val === "string") {
          if (key === "raw" && json.has(obj)) continue;
          if (
            key === "nodeId" ||
            key === "addressId" ||
            key === "occurrenceId" ||
            key === "state"
          )
            continue;
          const numeric =
            ((key === "amount" || key === "endAmount") && obj.currency) ||
            ((key === "text" || key === "value") &&
              identifierNodes.has(obj.nodeId));
          const safe = clean(val, Boolean(numeric));
          if (safe !== val) {
            obj[key] = safe;
            applied = true;
          }
          if (safe.length >= 6) pending.push([obj, key]);
        } else if (val && typeof val === "object") walk(val);
      }
    }
    walk(data);
    function copies(text) {
      for (const secret of secrets) if (text.includes(secret)) return marker;
      return text;
    }
    for (const [block, { obj, redacted, duplicate }] of json) {
      let changed = duplicate || redacted;
      if (duplicate) block.diagnostic = "duplicate-json-keys";
      const sanitized = JSON.stringify(obj, (_, v) => {
        if (typeof v !== "string") return v;
        const safe = copies(v);
        if (safe !== v) changed = true;
        return safe;
      });
      if (changed) {
        block.raw = sanitized;
        applied ||= sanitized.includes(marker);
      }
    }
    if (secrets.size)
      for (const [obj, key] of pending) obj[key] = copies(obj[key]);
    for (const row of data.links)
      row.private = row.raw.includes(marker) || row.url.includes(marker);
    data.redaction = { marker, applied, scope: "snapshot" };
    return data;
  }
  function unsafeText(text) {
    return labelled(decode(text), remember);
  }
  return { seal, addressId, remember, unsafeText };
}
