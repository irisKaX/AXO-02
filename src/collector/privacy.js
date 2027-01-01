// The isolated world's only output boundary. No raw fields or lookup tables
// are retained after this scan. Page-supplied strings are untrusted.
//
// Decide in two steps: find the exact risky range, then replace only that range.
// Names are classified by their words (x-api-key, userPassword, new_password),
// numbers by their published structure (IBAN and card check digits). Neither an
// exact list of names nor a loose pattern over a whole paragraph is sufficient.
import {
  classify as classifyName,
  classifyLabel,
  bareValue,
  disclosures,
  embedded as disclosed,
  publicStatement,
  publicValue,
  secretValue,
  separateLine,
  statedLength,
  unfinished,
} from "./labels.js";

import { codeSpans, titleSpans } from "./codes.js";

export const marker = "⟦AXO-skryto⟧";
export const classify = (key) => classifyName(key, decode);
export const sensitive = (key) => classify(key) !== "";
const identifier =
  /^(?:sku|gtin\d*|productID|identifier|price|highPrice|lowPrice|mpn|isbn|assetId|id)$/i;
const numericName = /(?:[_-]id|Id|ID|sku|ean|^v|^ver|timestamp)$/;

// Runs of spaces read as one. `map` leads back to the source positions.
export function collapse(text, space = false) {
  if (!space && !/[^\S\n]{2}/.test(text)) return { text, map: null };
  let result = "";
  const map = [];
  for (let i = 0; i < text.length; i++) {
    const blank = text[i] !== "\n" && /\s/.test(text[i]);
    if (blank && space) continue;
    space = blank;
    result += text[i];
    map.push(i);
  }
  return { text: result, map };
}

const separator = String.raw`(?:[ ./\u00a0\u2009\u2010-\u2014\u202f-]|&nbsp;|&#160;)`;
// Markup can glue a number to the preceding currency: 199 Kč<a>777 123 456</a>.
const glued = String.raw`(?<=Kč|CZK|EUR|korun)`;
const phone = new RegExp(
  String.raw`(?:(?<![\p{L}\d]|\d[.,])|${glued})(?:(?:\+|00)42[01]${separator}?|42[01](?=\d{9}))?` +
    String.raw`(?:[2-9]\d{2}${separator}?\d{3}${separator}?\d{3}|[2-9]\d{2}(${separator})\d{2}\1\d{2}\1\d{2})(?!\d)`,
  "gu",
);
const international = new RegExp(
  String.raw`(?:(?<![\p{L}\d])|${glued})\+[1-9]\d{0,2}(?:${separator}{0,2}\(?\d{1,4}\)?){2,8}(?!\d)`,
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
// "Kč 777 123 456" is an amount. In "199 Kč 777 123 456" the currency already
// belongs to the preceding amount and says nothing about the next number.
const labelledNumber =
  /(?:\b(?:sku|id|ean|asset|isbn|gtin|model)\s*[:#-]?|(?<!\d(?:[.,][-–—])?\s*)(?:Kč|CZK|€|EUR))\s*$/i;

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
  phone.lastIndex = 0;
  for (let m; (m = phone.exec(text)); ) {
    const before = text.slice(Math.max(0, m.index - 32), m.index);
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 24);
    if (
      !quantity.test(after) &&
      !labelledNumber.test(before) &&
      !/^\.(?:jpg|jpeg|png|gif|webp|svg|avif)\b/i.test(after)
    )
      push(m.index, m[0].length);
    // "€299 777 123 456": a rejected amount must not consume the number.
    else phone.lastIndex = m.index + 3;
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
function labelBefore(text, at) {
  const window = text.slice(Math.max(0, at - 130), at);
  const match = window.match(nameBefore);
  if (!match) return null;
  // The whole phrase up to the previous sentence: "Cena za milion tokenů" or
  // "Heslo k síti Wi-Fi" cannot be understood from the last two words.
  const phrase = match[2]
    ? match[1]
    : window
        .split(/[.!?;,|"“”„](?=\s)|[\r\n<>{}]/)
        .at(-1)
        .trim()
        .split(/\s+/)
        .slice(-8)
        .join(" ");
  const kind = classifyLabel(match[1]) || classifyLabel(phrase);
  return {
    name: match[1],
    phrase,
    quoted: Boolean(match[2]),
    spaced: Boolean(match[3]),
    kind,
  };
}

// How line breaks in the text relate to the source:
//   run     one paragraph of the page. Every line break is a real <br>.
//   layout  text assembled by the browser from blocks. Label/value pairs were
//           already decided on the DOM. A line break may separate two blocks.
//   string  an attribute, metadata or structured data. No other evidence exists.
const numbered = /(?:číslo|cislo|number|karty)$/i;
function labelSpans(text, remember, mode = "string") {
  const spans = [];
  let covered = 0;
  const hide = (start, end, name) => {
    const value = text.slice(start, end);
    if (!value.includes(marker))
      for (const [word] of value.matchAll(/[^\s"'\\<>]+/g)) remember(word, name);
    spans.push([start, end, marker, true]);
  };
  for (const { index: at, 0: operator } of text.matchAll(/[:=：＝]/g)) {
    if (at < covered) continue;
    if (text.startsWith("://", at)) continue;
    const label = labelBefore(text, at);
    if (!label?.kind) continue;
    const gap = text.slice(at + 1).match(/^(\s*)[\\"']*/);
    const start = at + 1 + gap[0].length;
    const strict =
      label.quoted || (operator === "=" && !label.spaced && !gap[1]);
    const below = /[\r\n]/.test(gap[1]);
    if (label.kind === "strong") {
      // Where a delimiter is ambiguous, protect the rest of the line. In HTML
      // source the element boundary is reliable.
      const lineEnd = (from) => {
        const at = text.slice(from).search(/[\r\n]|<\/|<br/i);
        return at < 0 ? text.length : from + at;
      };
      let end = lineEnd(start);
      const value = text.slice(start, end);
      if (!value.trim() || value.trim() === marker) continue;
      // The digits after "Číslo karty:" were already hidden on the DOM.
      if (numbered.test(label.name) && value.startsWith(marker)) continue;
      if (below && mode === "layout" && /\s/.test(value.trim())) continue;
      // "Heslo:<br>Tarif Komfort 199 Kč" is an empty label and another line.
      if (below && separateLine(value)) {
        for (const [a, b] of disclosed(value, label.phrase)) hide(start + a, start + b, label.name);
        continue;
      }
      if (!strict && publicValue(label.phrase, value)) {
        for (const [a, b] of disclosed(value, label.phrase)) hide(start + a, start + b, label.name);
        covered = end;
        continue;
      }
      // A value may continue below. Stop at an empty line or at own content.
      while (mode === "run" && text[end] === "\n") {
        const next = lineEnd(end + 1);
        const line = text.slice(end + 1, next);
        if (!line.trim() || separateLine(line)) break;
        end = next;
      }
      // A card or birth number ends with its last digit. Text may follow.
      const digits =
        numbered.test(label.name) &&
        text.slice(start, end).match(/^\d(?:\s{0,3}[/-]?\s?\d){7,}(?![\p{L}\d])/u);
      if (digits) end = start + digits[0].length;
      hide(start, end, label.name);
      covered = end;
      continue;
    }
    const pin = /^p(?:in|uk)(?: k[oó]d)?$/i.test(label.name.trim());
    const value = text
      .slice(start)
      .match(pin ? /^(?:\d(?: ?\d)+|[^\s"'\\<>&]*)/ : /^[^\s"'\\<>&]*/)[0]
      .replace(/[.,;:!?)]+$/, "");
    if (!value || value.startsWith(marker)) continue;
    if (
      strict ||
      (label.kind === "weak" &&
        (!below || mode === "run") &&
        secretValue(value, label.name) &&
        // "Code: 199 Kč" is an offer, not a one-time code.
        !quantity.test(text.slice(start + value.length)))
    ) {
      remember(value, label.name);
      spans.push([start, start + value.length, marker, label.kind === "weak"]);
    }
  }
  // "Vaše heslo k Wi-Fi je Abc12345": no delimiter, so only a value that itself looks
  // like a credential counts. "Heslo je povinné" and "PIN je 4místný" stay readable.
  for (const m of text.matchAll(stated)) {
    const word = m[1].replace(/[.!?:)]+$/, "");
    const at = m.index + m[0].length - m[1].length;
    const mixed = /\p{L}/u.test(word) && /\d/.test(word) && secretValue(word);
    const digits = /^\d{4,}$/.test(word);
    if (!mixed && !digits) continue;
    if (/^\d+-?\p{L}+$/u.test(word)) continue;
    if (/^\s*(?:Kč|CZK|€|EUR|korun|znak|čísli|míst|SMS|let|dn[íůy])/iu.test(text.slice(at + word.length)))
      continue;
    hide(at, at + word.length, "heslo");
  }
  // "Heslo je slunce", "Heslo – slunce": letters alone say nothing, so the label
  // decides and only known statements about passwords stay readable.
  if (passwordWord.test(text))
    for (const m of text.matchAll(joined)) {
      const at = m.index + m[0].length;
      const label = labelBefore(text, m.index);
      if (!label?.kind) continue;
      const rest = text.slice(at);
      const dash = !/\p{L}/u.test(m[0]);
      if (label.kind !== "strong") {
        // "PIN – 1234", "PIN - 1234 Kč".
        const value = rest.match(/^[^\s"'\\<>&]*/)[0].replace(/[.,;:!?)]+$/, "");
        if (dash && value && secretValue(value, label.name) && !quantity.test(rest.slice(value.length)))
          hide(at, at + value.length, label.name);
        continue;
      }
      const length = statedLength(rest);
      const value = rest.slice(0, length);
      if (!value.trim() || value.includes(marker)) continue;
      // "Ověřovací kód – co dělat, když nepřijde": a heading that asks.
      if (dash && asking.test(value)) continue;
      if (publicStatement(value)) {
        // "Heslo je vždy<br>slunce". Lines put together by the browser may be
        // neighbours by accident: there the first one has to be unfinished.
        const below = rest.slice(length).match(/^\s*\n\s*([^\n<>]*)/);
        if (
          below &&
          (mode !== "layout" || unfinished(value)) &&
          bareValue(below[1]) &&
          !quantity.test(below[1])
        )
          hide(at + length + below[0].length - below[1].length, at + length + below[0].length, label.name);
        continue;
      }
      hide(at, at + length, label.name);
    }
  for (const [a, b] of disclosures(text))
    if (!text.slice(a, b).includes(marker)) hide(a, b, "heslo");
  for (const [a, b] of codeSpans(text)) if (!text.slice(a, b).includes(marker)) hide(a, b, "code");
  return spans;
}
const asking = /^(?:jak|kde|proč|kdy|co|k čemu|how|where|why|what|when)(?:[ ,]+\p{Ll}+)+[ ?]*(?:[|–—-][ \u00a0]*(?:(?:moje )?o2|\p{Ll}+)(?: \p{Ll}+)*)?[ ]*$/u;
const passwordWord = /hesl|passw|passphrase|passcode|k[oó]d|code|token|pin|puk/i;
// A verb, or a dash. A hyphen without any space joins a compound word instead.
const joined =
  /\s+(?:je|zní|is)\s+(?=[^\s:=])|[ \u00a0]+[-\u2010-\u2015][ \u00a0]*(?=[^\s\d-]|\d)|[-\u2010-\u2015][ \u00a0]+(?=\S)|[\u2012-\u2015](?=[^\s\u2012-\u2015])|(?<=(?<![\p{L}\p{N}/_.#=?&-])heslo)-(?=\p{L})|[ \u00a0]+[-\u2010-\u2015]\s*\n\s*(?=\S)/giu;
const stated =
  /(?<!\p{L})(?:hesl[oa]|password|passcode|pin|puk|(?:přístupov|ověřovac|bezpečnostn|aktivačn)\p{L}+ kód)(?:[ \u00a0][\p{L}\d-]{1,20}){0,5}?[ \u00a0](?:je|zní|is)[ \u00a0]+["'„“]?([^\s"'“”„,;<>]+)/giu;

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
// The fourth item marks a labelled credential (as opposed to a contact).
function textSpans(text, remember, identifiers, mode, inTag) {
  const result = [],
    addresses = [];
  for (const m of text.matchAll(embedded)) {
    const end = m.index + m[0].length;
    const safe = /^data:/i.test(m[0])
      ? sanitizeData(m[0], remember)
      : sanitizeURL(m[0], remember);
    if (safe === null) continue;
    addresses.push([m.index, end]);
    if (safe !== m[0]) result.push([m.index, end, safe, false]);
  }
  const outside = ([start]) =>
    !addresses.some(([from, to]) => start >= from && start < to);
  let labelled = labelSpans(text, remember, mode);
  if (inTag) labelled = labelled.filter(([start]) => inTag(start));
  // A single <br> may split a number, it does not end it.
  const line = mode === "run" ? text.replace(/\n/g, " ") : text;
  const view = collapse(line);
  const source = ([a, b]) => (view.map ? [view.map[a], view.map[b - 1] + 1] : [a, b]);
  for (const span of [
    ...labelled,
    ...schemeSpans(line),
    ...personalSpans(view.text, { phones: !identifiers, numbers: !identifiers }).map(source),
  ])
    if (outside(span)) result.push([span[0], span[1], marker, Boolean(span[3])]);
  return merge(result);
}
function merge(spans) {
  spans.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const merged = [];
  for (const span of spans) {
    const last = merged.at(-1);
    if (!last || span[0] >= last[1]) merged.push(span);
    else {
      last[1] = Math.max(last[1], span[1]);
      last[2] = marker;
      last[3] ||= span[3];
    }
  }
  return merged;
}

// HTML inside a string (an FAQ answer in JSON-LD) splits labels, values and
// numbers just like nodes on the page do. Read it the same way: as the text of
// its paragraphs, with every character mapped back to the source.
const tags =
  /<\/?([a-z][\w:-]*)(?:\s[^<>]*)?\/?>|<!--[^<>]*-->|&(?:nbsp|#160);/gi;
const phrasing =
  /^(?:span|strong|b|em|i|label|code|kbd|samp|a|small|u|s|ins|del|mark|sub|sup|abbr|data|font|bdi|bdo|q|cite|var|time|output|wbr|img|tt|big)$/i;
function markupSpans(text, found, remember) {
  let flat = "",
    from = 0;
  const starts = [];
  const put = (value, at, step) => {
    for (let i = 0; i < value.length; i++) starts.push(at + i * step);
    flat += value;
  };
  for (const m of found) {
    put(text.slice(from, m.index).replace(/[\t\n\r\f]/g, " "), from, 1);
    from = m.index + m[0].length;
    if (m[0][0] === "&") put("\u00a0", m.index, 0);
    else if (/^br$/i.test(m[1] ?? "")) put("\n", m.index, 0);
    else if (m[1] && !phrasing.test(m[1])) put("\n\n", m.index, 0);
  }
  put(text.slice(from).replace(/[\t\n\r\f]/g, " "), from, 1);
  const result = [];
  for (const [a, b, , secret] of textSpans(flat, remember, false, "run")) {
    // Keep the tags themselves, hide only the text between them.
    let start = starts[a];
    const end = starts[b - 1] + 1;
    for (const m of found) {
      if (m.index + m[0].length <= start || m[0][0] === "&") continue;
      if (m.index >= end) break;
      if (text.slice(start, m.index).trim()) result.push([start, m.index, marker, secret]);
      start = m.index + m[0].length;
    }
    if (text.slice(start, end).trim()) result.push([start, end, marker, secret]);
  }
  return result;
}

function redactText(text, remember, identifiers, mode) {
  let result = "",
    from = 0;
  const found =
    !identifiers && /<[a-z!/]/i.test(text) ? [...text.matchAll(tags)] : [];
  const isMarkup = found.some((m) => m[0][0] === "<");
  const spans = !isMarkup
    ? textSpans(text, remember, identifiers, mode)
    : merge([
        ...textSpans(text, remember, identifiers, mode, (at) =>
          found.some((m) => m.index < at && at < m.index + m[0].length),
        ),
        ...markupSpans(text, found, remember),
      ]);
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
  if (plain !== rest && textSpans(plain, remember, identifiers, mode).length)
    return { value: marker, spans: [[0, text.length, marker, true]] };
  return { value: result, spans };
}

const urlLike =
  /^(?:https?:\/\/|(?:\.{0,2}\/|[?#])\S|(?:tel|sms|mailto|callto|skype|viber|whatsapp):\S)/i;
const candidate =
  /[@:=：＝?%\\/\d]|bearer|basic|eyJ|AKIA|ASIA|gh[pousr]_|xox|AIza|hesl|passw|passphrase|passcode|k[oó]d|code|token|\b(?:pin|puk)\b/i;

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
  // Text of the page and standalone strings differ only in what a line break means.
  const ranges = { layout: new Map(), string: new Map() },
    cache = new Map();
  function redacted(text, mode = "layout") {
    const known = ranges[mode];
    if (!known.has(text)) known.set(text, redactText(text, remember, false, mode));
    return known.get(text);
  }
  function clean(text, id = false, address = false, mode = "string") {
    if (!text || !candidate.test(text)) return text;
    if (id && /^[-+\d\s.,]+$/.test(text)) return text;
    const key = mode[0] + (id ? "i" : "") + (address ? "u" : "") + ":" + text;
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
    value ??= (
      id ? redactText(text, remember, true, mode) : redacted(text, mode)
    ).value;
    cache.set(key, value);
    return value;
  }

  // The one rule for the name of a document: before anybody reads the page and in everything that
  // comes out of it. Copies of a title that gives something away are found again by seal().
  const titles = new Map();
  function title(text) {
    if (!text) return text;
    let safe = clean(text);
    const spans = titleSpans(safe, publicStatement).filter(([a, b]) => safe.slice(a, b).replaceAll(marker, "").trim());
    for (const [a, b] of merge(spans.map(([a, b]) => [a, b, marker, true])).toReversed())
      safe = safe.slice(0, a) + marker + safe.slice(b);
    if (safe !== text) {
      applied = true;
      if (text.trim().length >= 6) titles.set(text.trim(), safe.trim());
    }
    return safe;
  }

  // {"Cena za token": "5 Kč"}. Machine names keep the unconditional rule.
  const isUnit = (key, value) =>
    /\s/.test(key) &&
    typeof value !== "object" &&
    classify(key) === "strong" &&
    publicValue(key, String(value));
  // Copy decoded JSON: property names can be personal data as well.
  function typed(value, key, state) {
    if (sensitive(key) && value !== null && value !== "" && !isUnit(key, value)) {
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
    // schema.org PropertyValue: the label is a value of its own.
    const labelled =
      typeof value.name === "string" &&
      ["string", "number"].includes(typeof value.value) &&
      classifyLabel(value.name) === "strong" &&
      !publicValue(value.name, String(value.value));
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
        return [safe, typed(v, labelled && name === "value" ? "password" : name, state)];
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
    const standalone = new Set(["meta", "images", "imageValues", "links", "blocks"]);
    function walk(obj, mode) {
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
          const safe = clean(val, Boolean(numeric), address, mode);
          if (safe !== val) {
            obj[key] = safe;
            applied = true;
          }
          if (safe.length >= 6) pending.push([obj, key]);
        } else if (val && typeof val === "object")
          walk(val, obj === data && standalone.has(key) ? "string" : mode);
      }
    }
    walk(data, "layout");
    function copies(text) {
      for (const secret of secrets)
        if (text.includes(secret)) text = text.replaceAll(secret, marker);
      for (const [whole, safe] of titles) if (text.includes(whole)) text = text.replaceAll(whole, safe);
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
    if (secrets.size || titles.size)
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
  // Prices must come from a range that remains public. Replace hidden parts by
  // characters that are neither digits nor letters and keep every position.
  function visibleText(text) {
    if (!candidate.test(text)) return text;
    let result = "",
      cursor = 0;
    for (const [from, to] of redacted(text).spans) {
      result += text.slice(cursor, from) + "\ufffc".repeat(to - from);
      cursor = to;
    }
    return result + text.slice(cursor);
  }
  // One paragraph of the page as [start, end, isCredential] ranges.
  const runSpans = (text) =>
    candidate.test(text)
      ? textSpans(text, remember, false, "run").map(([a, b, , secret]) => [a, b, secret])
      : [];
  // Does sealing this string on its own already hide the range?
  const hides = (text, start, end) =>
    redacted(text).spans.some(([from, to]) => from <= start && to >= end);
  return { seal, title, addressId, remember, visibleText, runSpans, hides };
}
function properties(value) {
  if (!value || typeof value !== "object") return 0;
  const own = Array.isArray(value) ? 0 : Object.keys(value).length;
  return Object.values(value).reduce((sum, v) => sum + properties(v), own);
}
