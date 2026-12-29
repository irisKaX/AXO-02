// The isolated world's only output boundary. No raw fields or lookup tables
// are retained after this scan. Page-supplied strings are untrusted.
//
// Decide in two steps: find the exact risky range, then replace only that range.
// Names are classified by their words (x-api-key, userPassword, new_password),
// numbers by their published structure (IBAN and card check digits). Neither an
// exact list of names nor a loose pattern over a whole paragraph is sufficient.
export const marker = "⟦AXO-skryto⟧";
const identifier =
  /^(?:sku|gtin\d*|productID|identifier|price|highPrice|lowPrice|mpn|isbn|assetId|id)$/i;
const numericName = /(?:[_-]id|Id|ID|sku|ean|^v|^ver|timestamp)$/;

// "strong" names always hide their value. "weak" ones are ordinary words too
// (code, key, session): in prose the value itself must look like a credential.
// "contact" values in prose are recognized by their own format.
const strongName =
  /token|passw(?:or)?d|heslo|passphrase|passcode|secret(?!ar)|jwt|credential|apikey|accesskey|privatekey|subscriptionkey|signingkey|encryptionkey|sess(?:ion)?(?:id|key)|authcode|authorization|csrf|xsrf|saml(?:response|request)|clientassertion|codeverifier|oauthverifier|verificationcode|securitycode|accesscode|onetimecode|pristupovykod|overovacikod|jednorazovykod|bezpecnostnikod|rodnecislo|birthnumber|cardnumber|cislokarty|^pwd$/;
const weakWords = new Set(
  "sid sig signature auth oauth otp totp cvv cvc iban session sessid pwd pass bearer".split(
    " ",
  ),
);
const weakNames = new Set(
  "key code pin puk pinkod pukkod ticket nonce cookie setcookie login username loginhint".split(
    " ",
  ),
);
const contactNames =
  /^(?:(?:user|contact|customer|kontaktni)?(?:email|mail|phone|telephone|telefon|mobile|mobil|tel|msisdn|fax)(?:number|address|cislo)?|faxnumber)$/;
const classes = new Map();
export function classify(key) {
  if (classes.has(key)) return classes.get(key);
  // Brackets delimit path components. Classify them independently (including
  // weak names like pin) without concatenating unrelated parent and child keys.
  const path = key.includes("%") ? decode(key) : key;
  if (path.includes("[") || path.includes("]")) {
    const kinds = path.split(/[\[\]]/).filter(Boolean).map(classify);
    return ["strong", "weak", "contact"].find((k) => kinds.includes(k)) || "";
  }
  const words = path
    .normalize("NFKD")
    .replace(/\p{M}|[\t\r\n]/gu, "")
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z\d]+/)
    .map((w) => w.replace(/\d+$/, ""))
    .filter(Boolean);
  const name = words.join("");
  const result =
    strongName.test(name) || words.includes("pwd")
      ? "strong"
      : weakNames.has(name) || words.some((w) => weakWords.has(w))
        ? "weak"
        : contactNames.test(name)
          ? "contact"
          : "";
  if (classes.size < 5000) classes.set(key, result);
  return result;
}
export const sensitive = (key) => classify(key) !== "";

// Classify the end of a human label. "Heslo roku" is not a password label,
// "Uživatelské heslo" and "Přístupový kód" are.
export function classifyLabel(text) {
  const words = text
    .trim()
    .split(/[ \u00a0]+/)
    .slice(-2);
  // "Vaše heslo je: …"
  if (words.length > 1 && /^(?:je|zní|is)$/i.test(words[1])) words.pop();
  const last = classify(words.at(-1));
  if (last === "strong" || words.length < 2) return last;
  return classify(words.join("")) === "strong" &&
    !strongName.test(words[0].toLowerCase())
    ? "strong"
    : last || (/^p(?:in|uk) k[oó]d$/i.test(words.join(" ")) ? "weak" : "");
}

export function secretValue(text, name = "") {
  const token = text.trim();
  if (!token || /\s/.test(token)) return false;
  if (/^(?:p(?:in|uk)(?: k[oó]d)?|otp|totp|code|cvv|cvc)$/i.test(name.trim()))
    if (/^\d{3,}$/.test(token)) return true;
  return (
    (token.length >= 6 && /\p{L}/u.test(token) && /\d/.test(token)) ||
    (token.length >= 20 && !/^https?:/i.test(token)) ||
    (token.length >= 6 && token.includes("_"))
  );
}

const separator = String.raw`(?:[ ./\u00a0\u2009\u2010-\u2014\u202f-]|&nbsp;|&#160;)`;
const phone = new RegExp(
  String.raw`(?<![\p{L}\d]|\d[.,])(?:(?:\+|00)42[01]${separator}?|42[01](?=\d{9}))?` +
    String.raw`(?:[2-9]\d{2}${separator}?\d{3}${separator}?\d{3}|[2-9]\d{2}(${separator})\d{2}\1\d{2}\1\d{2})(?!\d)`,
  "gu",
);
const international = new RegExp(
  String.raw`(?<![\p{L}\d])\+[1-9]\d{0,2}(?:${separator}{0,2}\(?\d{1,4}\)?){2,8}(?!\d)`,
  "gu",
);
const email =
  /[\p{L}\p{M}\p{N}._%+’-]{1,64}@([\p{L}\p{M}\p{N}-]+(?:\.[\p{L}\p{M}\p{N}-]+)*\.\p{L}{2,})/gu;
// Look ahead so that a rejected model number cannot consume a real account.
const bank =
  /(?<![\p{L}\d])(?=([A-Z]{2}\d{2}(?:[ \u00a0\u202f]?[A-Z\d]){11,30}))[A-Z]{2}\d{2}/giu;
const ibanLengths =
  "AD24 AE23 AL28 AT20 BA20 BE16 BG22 CH21 CY28 CZ24 DE22 DK18 EE20 ES24 FI18 FR27 GB22 GI23 GR27 HR21 HU28 IE22 IL23 IS26 IT27 LI21 LT20 LU20 LV21 MC27 MD24 ME22 MK19 MT31 NL18 NO15 PL28 PT25 RO24 RS22 SA24 SE24 SI19 SK24 SM27 TR26 UA29";
const card = /(?<![\p{L}\d.,])(?:\d[ \u00a0\u202f-]?){12,18}\d(?![\p{L}\d])/gu;
const birth = /(?<!\d)\d{6}\s*\/\s*\d{3,4}(?!\d)/g;
const opaque =
  /(?<![\w-])eyJ[\w-]{6,}\.[\w-]{6,}(?:\.[\w-]*)?|\b(?:AKIA|ASIA)[\dA-Z]{16}\b|\bgh[pousr]_\w{20,}|\bxox[abprs]-[\w-]{10,}|\bsk[-_](?:live|test|ant|proj)[-_][\w-]{10,}|\bAIza[\w-]{30,}/g;
const quantity =
  /^(?:\s|&nbsp;)*(?:Kč|CZK|€|EUR|korun|[kMGT]?b(?:it)?\/s|[kMGT]bps|[KMGT]B\b|mAh|mm\b|cm\b|km\b|px\b|kg\b|ks\b|Hz\b)/i;
const labelledNumber =
  /(?:\b(?:sku|id|ean|asset|isbn|gtin|model)\s*[:#-]?|Kč|CZK|€|EUR)\s*$/i;

function iban(text) {
  const plain = text.replace(/\s/g, "").toUpperCase();
  const at = ibanLengths.indexOf(plain.slice(0, 2));
  if (at < 0 || at % 5) return 0;
  const length = +ibanLengths.slice(at + 2, at + 4);
  if (plain.length < length) return 0;
  // Lowercase hexadecimal file names can pass the checksum by chance.
  if (/[a-z]/.test(text) && !/^[A-Z]{2}\d+$/.test(plain.slice(0, length)))
    return 0;
  let rest = 0;
  const value = plain.slice(4, length) + plain.slice(0, 4);
  for (const c of value)
    for (const digit of String(parseInt(c, 36)))
      rest = (rest * 10 + +digit) % 97;
  if (rest !== 1) return 0;
  // Convert the compact length back to a length in the source spelling.
  let end = 0;
  for (let n = 0; n < length; end++) if (!/\s/.test(text[end])) n++;
  return end;
}
function cardNumber(text) {
  const digits = text.replace(/\D/g, "");
  const brand = [
    [/^4/, [13, 16, 19]],
    [/^(?:5[1-5]|2[2-7])/, [16]],
    [/^3[47]/, [15]],
    [/^3[0689]/, [14]],
    [/^6/, [16, 17, 18, 19]],
  ].find(([prefix]) => prefix.test(digits));
  return Boolean(
    brand?.[1].some((length) => {
      if (digits.length < length) return false;
      let sum = 0;
      for (let i = 0; i < length; i++) {
        let n = +digits[length - 1 - i];
        if (i % 2 && (n *= 2) > 9) n -= 9;
        sum += n;
      }
      return sum % 10 === 0;
    }),
  );
}

// Ranges of personal data and self-identifying credentials, without labels.
export function personalSpans(text, { phones = true, numbers = true } = {}) {
  const spans = [];
  const push = (start, length) => spans.push([start, start + length]);
  for (const m of text.matchAll(opaque)) push(m.index, m[0].length);
  if (text.includes("@"))
    for (const m of text.matchAll(email)) {
      // Density suffixes such as logo@2x.png are file names.
      if (!/^\d+(?:\.\d+)?x\.\w+$/.test(m[1])) push(m.index, m[0].length);
    }
  if (!/\d{2}/.test(text)) return spans;
  for (const m of text.matchAll(bank)) {
    const length = iban(m[1]);
    if (length) push(m.index, length);
  }
  if (!numbers) return spans;
  for (const m of text.matchAll(card)) {
    const before = text.slice(Math.max(0, m.index - 24), m.index);
    if (
      /(?:kart[ay]|card)[^\d]*$/i.test(before) ||
      (!labelledNumber.test(before) && cardNumber(m[0]))
    )
      push(m.index, m[0].length);
  }
  for (const m of text.matchAll(birth)) push(m.index, m[0].length);
  if (!phones) return spans;
  for (const m of text.matchAll(phone)) {
    const before = text.slice(Math.max(0, m.index - 32), m.index);
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 24);
    if (
      !quantity.test(after) &&
      !labelledNumber.test(before) &&
      !/^\.(?:jpg|jpeg|png|gif|webp|svg|avif)\b/i.test(after)
    )
      push(m.index, m[0].length);
  }
  for (const m of text.matchAll(international)) {
    const count = m[0].replace(/\D/g, "").length;
    if (
      count >= 10 &&
      count <= 15 &&
      !quantity.test(text.slice(m.index + m[0].length))
    )
      push(m.index, m[0].length);
  }
  return spans;
}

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
    .replace(/&(?:#64|#x40|commat);/gi, "@")
    .replace(/\\+(?=["'\/])/g, "");
}

// A name directly before ":" or "=", optionally closing a (possibly escaped)
// JSON quote. Inspect a bounded window so long documents stay linear.
const nameBefore =
  /((?:[\p{L}\p{M}\p{N}_.$-]{1,60}[ \u00a0])?[\p{L}\p{M}\p{N}_.$-]{1,60}(?:\[[^\[\]\n]{0,60}\])*)\)?(\\*["'])?([ \t\u00a0]*)$/u;
export function labelBefore(text, at) {
  const match = text.slice(Math.max(0, at - 130), at).match(nameBefore);
  return (
    match && {
      name: match[1],
      quoted: Boolean(match[2]),
      spaced: Boolean(match[3]),
      kind: classifyLabel(match[1]),
    }
  );
}

function labelSpans(text, remember) {
  const spans = [];
  let covered = 0;
  for (const { index: at, 0: operator } of text.matchAll(/[:=：＝]/g)) {
    if (at < covered) continue;
    if (text.startsWith("://", at)) continue;
    const label = labelBefore(text, at);
    if (!label?.kind) continue;
    const gap = text.slice(at + 1).match(/^(\s*)[\\"']*/);
    const start = at + 1 + gap[0].length;
    const strict =
      label.quoted || (operator === "=" && !label.spaced && !gap[1]);
    if (label.kind === "strong") {
      // Where a delimiter is ambiguous, protect the rest of the line. In HTML
      // source the element boundary is reliable.
      let end = text.slice(start).search(/[\r\n]|<\/|<br/i);
      end = end < 0 ? text.length : start + end;
      const value = text.slice(start, end);
      // A heading followed by a paragraph is not a label with its value.
      if (/[\r\n]/.test(gap[1]) && /\s/.test(value.trim())) continue;
      if (!value.trim() || value.trim() === marker) continue;
      // "1M tokenů: 10 Kč" and "Victoria's Secret: parfém" are product text.
      if (
        !strict &&
        /(?:^|[ \u00a0])(?:token\p{L}*|secrets?|credentials?)$/iu.test(
          label.name,
        ) &&
        /\d\s*(?:Kč|CZK|€|EUR)/.test(value) &&
        !secretValue(value.trim().split(/\s/)[0], label.name)
      )
        continue;
      if (!value.includes(marker))
        remember(value.match(/^[^\s"'\\<>]*/)[0], label.name);
      spans.push([start, end]);
      covered = end;
      continue;
    }
    const value = text
      .slice(start)
      .match(/^[^\s"'\\<>&]*/)[0]
      .replace(/[.,;:!?)]+$/, "");
    if (!value || value.startsWith(marker)) continue;
    if (
      strict ||
      (label.kind === "weak" &&
        !/[\r\n]/.test(gap[1]) &&
        secretValue(value, label.name))
    ) {
      remember(value, label.name);
      spans.push([start, start + value.length]);
    }
  }
  return spans;
}

function schemeSpans(text) {
  const spans = [];
  const push = (m, value) =>
    spans.push([m.index + m[0].length - value.length, m.index + m[0].length]);
  for (const m of text.matchAll(/\b(?:Bearer|Basic)\s+([^\s,;"'<>]+)/gi)) {
    const [whole, value] = m;
    if (value.includes(marker)) continue;
    let userinfo = false;
    try {
      userinfo = /^[\x20-\x7e]*:[\x20-\x7e]*$/.test(atob(value));
    } catch {
      /* not Base64 */
    }
    if (
      userinfo ||
      /^B(?:earer|EARER)/.test(whole) ||
      (value.length >= 12 && /[a-z]/i.test(value) && /\d/.test(value)) ||
      (value.length >= 12 && /=$/.test(value))
    )
      push(m, value);
  }
  for (const m of text.matchAll(
    /\b(tel|sms|mailto|callto|skype|viber|whatsapp|facetime):([^\s"'<>]+)/gi,
  ))
    if (
      !m[2].startsWith(marker) &&
      (/\d.*\d.*\d|@/.test(m[2]) || /mailto|skype|callto/i.test(m[1]))
    )
      push(m, m[2]);
  for (const m of text.matchAll(/\bwa\.me\/([^\s"'<>]+)/gi))
    if (!m[1].startsWith(marker)) push(m, m[1]);
  for (const m of text.matchAll(/:\/\/([^\s/?#@"'<>]{1,500})@/g))
    if (m[1] !== marker)
      spans.push([
        m.index + m[0].length - m[1].length - 1,
        m.index + m[0].length - 1,
      ]);
  return spans;
}

const protectedName =
  /^(?:reset(?:[-_]?password)?|password[-_]?reset|recover(?:y)?|(?:confirm|activate|verify)(?:[-_]?(?:email|e-mail|account))?|invite|magic[-_]?link|.*token|session|secret|auth)$/i;
const phonePath =
  /^(?:kontakt|kontakty|contact|contacts|tel|telefon|phone|call|volat|zavolat|sms|whatsapp|viber|mobil)$/i;

// Keep the path up to the part that can carry a credential.
function sanitizePath(path, remember) {
  const parts = path.split(/([/\\])/);
  let previous = "";
  for (let i = 0; i < parts.length; i += 2) {
    const value = decode(parts[i]).replace(/[\t\r\n]/g, "");
    if (!value || value === marker) continue;
    if (protectedName.test(previous))
      return parts.slice(0, i).join("") + marker;
    const digits = value.replace(/[ ()-]/g, "");
    if (
      /%[\da-f]{2}/i.test(value) ||
      protectedName.test(value.split(/[:=;]/)[0]) !==
        protectedName.test(value) ||
      labelSpans(value, remember).length ||
      personalSpans(value, { phones: value.includes("+") }).length ||
      /^42[01]\d{9}$/.test(digits) ||
      (phonePath.test(previous) && personalSpans(value).length)
    )
      parts[i] = marker;
    previous = value;
  }
  // A Czech birth number itself contains a slash.
  const result = parts.join("");
  return result.replace(birth, marker);
}

function sanitizeURL(input, remember) {
  let url;
  try {
    url = new URL(input, "https://unused.invalid/");
  } catch {
    return marker;
  }
  if (/^(?:tel|sms|mailto|callto|skype|viber|whatsapp):$/i.test(url.protocol))
    return url.protocol + marker;
  if (!/^https?:$/.test(url.protocol)) return null;
  const origin = url.origin === "https://unused.invalid" ? "" : url.origin;
  if (url.username || url.password || url.hostname === "wa.me")
    return origin + "/" + marker;
  const unsafe = (value) =>
    /%[\da-f]{2}/i.test(value) ||
    schemeSpans(value).length > 0 ||
    labelSpans(value, remember).length > 0 ||
    personalSpans(value).length > 0 ||
    sanitizePath(value, remember) !== value;
  // Preserve the spelling, order, repeated keys and safe parameters. Parse
  // individual fields using form URL decoding, including '+' and encoded keys.
  const hash = input.indexOf("#"),
    before = hash < 0 ? input : input.slice(0, hash);
  const q = before.indexOf("?");
  const address = q < 0 ? before : before.slice(0, q);
  const host = address.match(
    /^\s*(?:[a-z][a-z\d+.-]*:)?(?:[/\\]{2}[^/\\]*)?/i,
  )[0];
  let output = host + sanitizePath(address.slice(host.length), remember);
  if (q >= 0) {
    const pairs = before
      .slice(q + 1)
      .split("&")
      .map((raw) => {
        const item = new URLSearchParams(raw).entries().next().value;
        if (!item) return raw;
        const name = decode(item[0]),
          value = decode(item[1]);
        if (/[=:&?#%/]/.test(name) || personalSpans(name).length) return marker;
        if (!value || value === marker) return raw;
        if (sensitive(name)) {
          remember(value, name);
          return raw.split("=")[0] + "=" + marker;
        }
        if (
          (identifier.test(name) || numericName.test(name)) &&
          /^\d+$/.test(value)
        )
          return raw;
        if (unsafe(value)) return raw.split("=")[0] + "=" + marker;
        return raw;
      });
    output += "?" + pairs.join("&");
  }
  if (hash >= 0) {
    const fragment = input.slice(hash + 1);
    output +=
      "#" +
      (fragment !== marker && unsafe(decode(fragment)) ? marker : fragment);
  }
  return output;
}

// Encoded pixels are not prose: numbers and letters in them have no meaning.
// A vector image is text, so still reject labelled credentials and addresses.
function sanitizeData(value, remember) {
  if (/^data:[^,]*;base64,/i.test(value)) return value;
  const plain = decode(value);
  return personalSpans(plain, { numbers: false }).length ||
    labelSpans(plain, remember).some(
      ([start]) =>
        labelBefore(plain, plain.slice(0, start).search(/[:=][\s\\"']*$/))
          ?.kind === "strong",
    )
    ? marker
    : value;
}
const embedded =
  /(?<=url\(")data:(?:[^"\\]|\\.)*|(?<=url\(')data:(?:[^'\\]|\\.)*|\bdata:[\w.+-]+\/[\w.+-]+[;,][^\s"'<>)]*|\bhttps?:\/\/[^\s"'<>()\\]+|(?<=^|[\s"'(,])(?:\.{0,2}\/|\?)[^\s"'<>()\\]+/giu;

// Return replacement ranges of a string that may mix prose, markup and URLs.
function textSpans(text, remember, identifiers) {
  const result = [],
    addresses = [];
  for (const m of text.matchAll(embedded)) {
    const end = m.index + m[0].length;
    const safe = /^data:/i.test(m[0])
      ? sanitizeData(m[0], remember)
      : sanitizeURL(m[0], remember);
    if (safe === null) continue;
    addresses.push([m.index, end]);
    if (safe !== m[0]) result.push([m.index, end, safe]);
  }
  const outside = ([start]) =>
    !addresses.some(([from, to]) => start >= from && start < to);
  for (const span of [
    ...labelSpans(text, remember),
    ...schemeSpans(text),
    ...personalSpans(text, { phones: !identifiers, numbers: !identifiers }),
  ])
    if (outside(span)) result.push([...span, marker]);
  result.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const merged = [];
  for (const span of result) {
    const last = merged.at(-1);
    if (!last || span[0] >= last[1]) merged.push(span);
    else {
      last[1] = Math.max(last[1], span[1]);
      last[2] = marker;
    }
  }
  return merged;
}

function redactText(text, remember, identifiers) {
  let result = "",
    from = 0;
  const spans = textSpans(text, remember, identifiers);
  for (const [start, end, value] of spans) {
    result += text.slice(from, start) + value;
    from = end;
  }
  result += text.slice(from);
  // Escapes may hide a label or address. Positions cannot be mapped back.
  // Data URIs were already decoded as separate values.
  const rest = result.replace(embedded, (part) =>
    /^data:/i.test(part) ? "" : part,
  );
  const plain = decode(rest);
  if (plain !== rest && textSpans(plain, remember, identifiers).length)
    return { value: marker, spans: [[0, text.length, marker]] };
  return { value: result, spans };
}

const urlLike =
  /^(?:https?:\/\/|(?:\.{0,2}\/|[?#])\S|(?:tel|sms|mailto|callto|skype|viber|whatsapp):\S)/i;
const candidate =
  /[@:=：＝?%\\/\d]|bearer|basic|eyJ|AKIA|ASIA|gh[pousr]_|xox|AIza/i;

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

  // Price extraction and sealing read the same strings.
  const ranges = new Map(),
    cache = new Map();
  function redacted(text) {
    if (!ranges.has(text)) ranges.set(text, redactText(text, remember, false));
    return ranges.get(text);
  }
  function clean(text, id = false, address = false) {
    if (!text || !candidate.test(text)) return text;
    if (id && /^[-+\d\s.,]+$/.test(text)) return text;
    const key = (id ? "i" : "") + (address ? "u" : "") + ":" + text;
    if (cache.has(key)) return cache.get(key);
    let value = null;
    if (/^\s*data:/i.test(text)) {
      // A srcset can continue after its first data URI.
      if (/^\s*data:[^,]*;base64,[\w+/=%-]*\s*$/i.test(text)) value = text;
      else if (!/^\s*data:[^,]*;base64,/i.test(text))
        value = sanitizeData(text, remember);
    } else if (
      address ||
      (urlLike.test(text) && !/\s/.test(text) && !text.includes("<"))
    )
      value = sanitizeURL(text, remember);
    value ??= (id ? redactText(text, remember, true) : redacted(text)).value;
    cache.set(key, value);
    return value;
  }

  // Copy decoded JSON: property names can be personal data as well.
  function typed(value, key, state) {
    if (sensitive(key) && value !== null && value !== "") {
      state.redacted = true;
      state.properties += properties(value);
      return remember(value, key);
    }
    if (typeof value === "string") {
      const safe = clean(value, identifier.test(key));
      if (safe !== value) state.redacted = true;
      return safe;
    }
    if (!value || typeof value !== "object") return value;
    if (Array.isArray(value)) return value.map((v) => typed(v, "", state));
    const names = new Set();
    return Object.fromEntries(
      Object.entries(value).map(([name, v]) => {
        state.properties++;
        let safe = clean(name);
        if (safe !== name) {
          state.redacted = true;
          const base = safe;
          for (let i = 2; names.has(safe) || Object.hasOwn(value, safe); i++)
            safe = base + " " + i;
        }
        names.add(safe);
        return [safe, typed(v, name, state)];
      }),
    );
  }

  function seal(data, omitted = 0) {
    const json = new Map(),
      visited = new WeakSet();
    // Never call a free-text replacement on a serialized JSON document.
    const identifierNodes = new Set();
    for (const block of data.blocks) {
      for (const e of block.evidence ?? []) {
        if (identifier.test(e.property.split(/[/:#]/).pop()))
          identifierNodes.add(e.nodeId);
      }
      if (block.kind !== "JSON-LD") continue;
      try {
        const state = { properties: 0, redacted: false };
        // Discover labelled values in every block before considering copies.
        const obj = typed(JSON.parse(block.raw), "", state);
        // JSON.parse retains the last duplicate property. Never reuse the
        // original bytes when a shadowed value escaped the typed traversal.
        const keys = block.raw.match(/"(?:\\.|[^"\\])*"\s*:/g)?.length ?? 0;
        json.set(block, {
          obj,
          redacted: state.redacted,
          duplicate: keys !== state.properties,
        });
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
          // Collector-built selector paths dominate the snapshot. They can only
          // contain tag names and positions.
          if (key === "path" && /^[\w\s>:()›.-]*$/.test(val)) continue;
          const numeric =
            ((key === "amount" || key === "endAmount") && obj.currency) ||
            ((key === "text" || key === "value") &&
              identifierNodes.has(obj.nodeId));
          const address =
            ((key === "raw" || key === "url") && "url" in obj && val !== "") ||
            (key === "href" && "targetId" in obj);
          const safe = clean(val, Boolean(numeric), address);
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
      for (const secret of secrets)
        if (text.includes(secret)) text = text.replaceAll(secret, marker);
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
    data.redaction = {
      marker,
      applied: applied || omitted > 0,
      omitted,
      scope: "snapshot",
    };
    return data;
  }
  // Prices must come from a range that remains public.
  function isPublic(text, start, length) {
    return !redacted(text).spans.some(
      ([from, to]) => start < to && start + length > from,
    );
  }
  return { seal, addressId, remember, isPublic };
}
function properties(value) {
  if (!value || typeof value !== "object") return 0;
  const own = Array.isArray(value) ? 0 : Object.keys(value).length;
  return Object.values(value).reduce((sum, v) => sum + properties(v), own);
}
