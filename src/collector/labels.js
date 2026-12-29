// What a label says about the value next to it. Used for DOM pairs, inline text,
// attributes and structured data alike, so that one page never gets two answers.
//
// Three independent questions:
//   classify*    does the name denote a credential or a contact?
//   publicValue  is this particular value ordinary published content anyway?
//   embedded     which parts of such content still disclose a credential?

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
const fold = (text) =>
  text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();

const classes = new Map();
export function classify(key, decode = (x) => x) {
  if (classes.has(key)) return classes.get(key);
  // Brackets delimit path components. Classify them independently (including
  // weak names like pin). Together they may also spell one strong name:
  // card[number]. Weak words must not arise from unrelated neighbours.
  const path = key.includes("%") ? decode(key) : key;
  if (path.includes("[") || path.includes("]")) {
    const parts = path.split(/[\[\]]/).filter(Boolean);
    const kinds = parts.map((p) => classify(p, decode));
    if (classify(parts.join("_"), decode) === "strong") kinds.push("strong");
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

// "Heslo k síti Wi-Fi" is a password label, "Heslo roku" is not.
const complement =
  /^((?:\p{L}+ ){0,2}\p{L}+) (?:k|ke|do|od|na|pro|for|to) \S/iu;
const ownerWord =
  /^(?:wi-?fi|site|router\w*|modem\w*|uct\w+|sluzb\w+|zakaznik\w*|uzivatel\w*|administrator\w*|admin|vase|moje|o2|account|network|user|for|the)$/;
// Classify a human label by its last words, or by the noun it complements.
export function classifyLabel(text) {
  const name = text.trim().replace(/[\s?]+$/, "");
  const all = name.split(/\s+/);
  const words = all.slice(-2);
  // "Vaše heslo je: …"
  if (words.length > 1 && /^(?:je|zní|is)$/i.test(words[1])) words.pop();
  const last = classify(words.at(-1));
  if (last === "strong") return last;
  if (
    words.length > 1 &&
    classify(words.join("")) === "strong" &&
    !strongName.test(words[0].toLowerCase())
  )
    return "strong";
  // "Heslo Wi-Fi", "heslo routeru": whose password, not a motto.
  if (last !== "strong" && all.length > 1 && all.length < 7) {
    const at = all.findIndex((w) => classify(w) === "strong");
    if (at >= 0 && all.slice(at + 1).every((w, i, rest) => ownerWord.test(fold(w)) && rest.length < 4))
      return "strong";
  }
  const noun = all.length > 2 && all.join(" ").match(complement);
  if (noun && classifyLabel(noun[1]) === "strong") return "strong";
  return last || (/^p(?:in|uk) k[oó]d$/i.test(words.join(" ")) ? "weak" : "");
}

export function secretValue(text, name = "") {
  let token = text.trim();
  if (/^(?:p(?:in|uk)(?: k[oó]d)?|otp|totp|code|cvv|cvc)$/i.test(name.trim()))
    if (/^\d[\d ]{2,}$/.test(token)) return true;
  if (!token || /\s/.test(token)) return false;
  return (
    (token.length >= 6 && /\p{L}/u.test(token) && /\d/.test(token)) ||
    (token.length >= 20 && !/^https?:/i.test(token)) ||
    (token.length >= 6 && token.includes("_"))
  );
}

const cost = /\d\s*(?:,[-–])?\s*(?:Kč|CZK|€|EUR|korun)|€\s*\d/i;
const onlyCost =
  /^(?:(?:od|do|za|jen|from)\s+)?(?:€\s*)?\d[\d\s.,–-]*(?:Kč|CZK|€|EUR|korun)?(?:\s*(?:\/|za|per)?\s*(?:měs\p{L}*\.?|rok|ročně|month))?$/iu;
const wordsOf = (text) => text.match(/[\p{L}\p{N}]+/gu) ?? [];

// A machine name (access_token, accessToken) is never a unit of measure.
const machineName = /[_[\]]|\p{Ll}\p{Lu}/u;
const unitWord = /^token(?:y|u|ech|um|s)?$/;
const authWord =
  /^(?:access|pristup|autor|auten|auth|api|refresh|obnov|bearer|id|session|relac|bezpec|secur|secret|tajn|csrf|xsrf|jwt|oauth|prihla|login|over|verif|osobn|personal|vas|your|reset|push|registr|aktiv|device|webhook|bot|soukr|private|client|klient)/;
const amountWord =
  /^(?:cen|poc|limit|mnozstv|objem|spotreb|balic|kolik|kapacit|max|min|sazb|poplat|zbyva|celk|price|pricing|cost|count|number|amount|per$|usage|rate|fee|total|za$)/;
// "quantity": the label itself says it counts or prices tokens.
// "unit": a bare plural (Vstupní tokeny, 1M tokenů) without an access qualifier.
function unitLabel(name) {
  if (machineName.test(name)) return "";
  const words = fold(name).split(/[^a-z\d]+/).filter(Boolean);
  if (!words.some((w) => unitWord.test(w))) return "";
  if (words.some((w) => amountWord.test(w))) return "quantity";
  if (words.some((w) => authWord.test(w))) return "";
  return words.some((w) => unitWord.test(w) && w !== "token") ? "unit" : "";
}
const measure =
  /^[^\p{L}\d]*(?:(?:až|od|do|max|min|cca|up to)\.?\s+)*\d[\d\s.,]*(?:[\p{L}%/.]{1,12}(?:\s+|$)){0,4}$/iu;

// A label that asks about credentials instead of naming one value.
const topicWord =
  /^(?:zapom|ztrac|ztrat|jak$|proc$|kde$|kdy$|co$|zmen(?:a|it|te|y)$|bezpecn(?:e|a|y|eho|ych)$|siln|pravidl|pozadavk|forgot|lost$|how$|why$|what$|change$|strong$|safe$)/;
const topical = (name) =>
  /\?\s*$/.test(name) ||
  fold(name)
    .split(/[^a-z\d]+/)
    .some((w) => topicWord.test(w));

// Vocabulary of instructions (folded). A passphrase is a list of words; an answer
// addresses the reader, or names where, how and with what limits to proceed.
const guidance =
  /\b(?:vam|vas\w{0,4}|vase\w{0,3}|lze|nelze|muze\w*|musi\w*|najde\w*|je (?:mozne|nutne|treba|potreba)|hesl\w+|hesel|kod(?:u|em|y)?|pin|ucet|uctu|aplikac\w+|prodejn\w+|zakazni\w+|sms|e-?mail\w*|kart[auye]|you|your|we|us|enter|click|contact|must|should|can|password|code|account|app|[a-z]{3,}te)\b/;
const requirement =
  /\b(?:znak\w*|pismen\w*|cislic\w*|delk\w+|alespon|nejmene|minimalne|characters|letters|digits)\b/;
export function explains(text) {
  const count = wordsOf(text).length;
  if (count < 3) return false;
  if (count >= 12) return true;
  const plain = fold(text);
  if (requirement.test(plain)) return true;
  return (
    guidance.test(plain) && (count >= 5 || /[.!?…]["“”)]*\s*$/.test(text))
  );
}

// Is the value next to a strong label ordinary content? Decide on evidence in
// both. Without it the answer is no: hiding is reversible, a leak is not.
export function publicValue(name, text) {
  const value = text.trim();
  const unit = unitLabel(name);
  const goods = /(?:token\p{L}*|secrets?|credentials?)$/iu.test(name.trim());
  if ((unit || goods) && !machineName.test(name)) {
    if (value.split(/\s+/).some((w) => secretValue(w) && !measure.test(w)))
      return false;
    if (cost.test(value) || (unit && measure.test(value))) return true;
    if (unit === "quantity" && !/\d/.test(value)) return true;
  }
  // "Bezpečnostní kód: 99 Kč". A code is not an amount with a currency.
  if (/(?:^|\s)(?:kód|code)$/iu.test(name.trim()) && cost.test(value) && onlyCost.test(value))
    return true;
  if (topical(name)) {
    if (cost.test(value)) return true;
    // An action such as "Obnovit přístup".
    if (/^\p{Lu}/u.test(value) && /\s/.test(value) && !/\d/.test(value))
      return true;
  }
  return explains(value);
}

// Weaker evidence for two unrelated blocks without a colon: the value itself
// has to look like a credential, not like the next menu entry or a heading.
export function looseValue(name, text) {
  const value = text.trim();
  if (secretValue(value, name) || /^\d{4,}$/.test(value)) return true;
  return (
    !topical(name) &&
    /^\p{Ll}/u.test(value) &&
    !cost.test(value) &&
    wordsOf(value).length <= 6
  );
}
export const isTopic = topical;

const disclosure =
  /(?<!\p{L})(?:hesl\p{L}*|kód\p{L}*|kod\p{L}*|pin|token\p{L}*|password|code)\s+(?:je|zní|is)\s*:?\s+(?!(?:mož|nut|třeba|potřeb|povin|plat|důležit|důvěr|citliv|uveden|souč|jen|pouze|vždy|v|ve|na|u|k|ke|pro|not|required|valid|in|on|the|a|sent|case)(?:\p{L}|\s))/giu;
const website = /^(?:https?:\/\/|www\.)|^[\w.-]+\.(?:cz|sk|com|eu|net|org)(?:\/|$)/i;
// Parts of an explanation that still disclose a credential.
export function embedded(text) {
  const spans = [];
  for (const m of text.matchAll(disclosure)) {
    const start = m.index + m[0].length;
    // Up to the end of the sentence, if another real sentence follows.
    const stop = text.slice(start).search(/[.!?]\s+\p{Lu}\p{L}*\s+\S+\s+\S/u);
    spans.push([start, stop < 0 ? text.length : start + stop]);
  }
  for (const m of text.matchAll(/[^\s"'“”„,;()<>]+/gu)) {
    const word = m[0].replace(/[.!?:]+$/, "");
    const after = text.slice(m.index + word.length, m.index + word.length + 12);
    const before = text.slice(Math.max(0, m.index - 24), m.index);
    const number = /^\d{4,}$/.test(word) && !/^\s*(?:Kč|CZK|€|EUR|korun)/i.test(after);
    if (
      (number &&
        (word.length > 4 ||
          /(?:kód\p{L}*|pin(?:em|u)?|hesl\p{L}*|code|password)\s+$/iu.test(before))) ||
      (secretValue(word) &&
        /\d|_/.test(word) &&
        !website.test(word) &&
        !/^\d+\p{L}+(?:\/\p{L}+)?$/u.test(word))
    )
      spans.push([m.index, m.index + word.length]);
  }
  return spans.sort((a, b) => a[0] - b[0]);
}

// A following line that carries its own content: another label, an offer or prose.
export function separateLine(line) {
  return (
    /^[^:：]{1,60}\p{L}[:：]\s/u.test(line.trim()) ||
    (cost.test(line) && /\p{L}{3,}/u.test(line.replace(/Kč|CZK|EUR|korun\p{L}*/giu, ""))) ||
    explains(line)
  );
}

// "Heslo je povinné", "Heslo – jak ho změnit": what is said about a password.
// Everything else after such words is taken for the password itself.
const aboutPassword =
  /^(?:ne)?(?:povinn|nutn|treba|potreb|mozn|platn|dulezit|duvern|citliv|uveden|zaslan|odeslan|poslan|doruc|soucast|stejn|jin[eya]$|ruzn|dlouh|krat[ks]|siln|slab|bezpecn|spravn|spatn|chybn|nastav|zmenen|vygenerov|generov|vytvoren|vytistn|napsan|nalepen|ulozen|chranen|sifrov|zablokov|blokov|vyprsel|expirov|aktivn|dostupn|k dispozici|jednoraz|docasn|vychoz|prednastav|vyzadov|pozadov|volit|case|osobn|tajn|unikatn|jedinecn|slozit|jednoduch|snadn|prazdn|zakazan|povolen|zapomenut|ztracen|prozrazen|obnoven|zadan|zadav|pouzit|pouziv|spojen|svazan|\d+-?(?:mist|znak|cifern))|^(?:jen|pouze|vzdy|uz|jiz|jeste|take|zde|tady|tam|nyni|ted|co|jak|proc|kde|kdy|kdo|kolik|nutno|v|ve|na|u|k|ke|pro|pod|od|do|s|se|z|ze|o|to|ten|tvoren\w*|slozen\w*|min|max|minimalne|maximalne|alespon|nejmene|aspon|az|vice|prilis|velmi|dostatecne|not|required|valid|invalid|in|on|the|a|an|sent|case|too|incorrect|wrong|correct|optional|needed|used|expired|protected|zmena|zmenit|zmente|obnova|obnovit|obnoveni|nastaveni|nastavit|reset|resetovani|zapomneli|pravidla|pozadavky|bezpecnost|napoveda|navod|informace)$/;
export function publicStatement(text) {
  const words = fold(text.trim().replace(/^["'„“]+/, "")).split(/[^\p{L}\p{N}-]+/u).filter(Boolean);
  return !words.length || aboutPassword.test(words[0]) || explains(text);
}
// How much of a sentence is the password: up to the next clause, and with an
// offer behind it only up to the words that introduce the offer.
export function statedLength(text) {
  const quoted = text.match(/^(["'„“])([^"'“”„\n]+)/);
  if (quoted) return quoted[0].length;
  const stop = text.search(/[\r\n<>;,|]|[.!?](?=\s|$)|\s+(?:a|ale|nebo|and|or|but)\s/u);
  const clause = stop < 0 ? text : text.slice(0, stop);
  if (!cost.test(clause)) return clause.trimEnd().length;
  const next = clause.search(/\s+(?=\p{Lu}|\d|(?:tarif|cena|za|od|jen|pouze)(?!\p{L}))/u);
  return next < 0 ? clause.trimEnd().length : next;
}
