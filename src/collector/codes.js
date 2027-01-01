// Codes that let somebody in, and what a title may say about them.
//
// A page calls such a code many names: "přihlašovací", "jednorázový", "kód pro ověření",
// "482913 je váš kód". One vocabulary serves the labels, the running text, the title of
// the document and the title of a tab that nobody has read yet.

const s = String.raw`[ \u00a0\n]+`;
const edge = String.raw`(?<![\p{L}\p{N}])`;
// What the code is for. A discount, a product or a QR code lets nobody in.
const czech = String.raw`(?:přihlašovac|jednorázov|ověřovac|přístupov|bezpečnostn|aktivačn|autoriza[čc]n|autenti(?:z|f|fik)a[čc]n|potvrzovac|obnovovac|záložn|odemykac|odblokovac|registračn|párovac|dvoufázov|dvoufaktorov)\p{L}{1,3}`;
const english = "(?:(?:one|single)[ -]?(?:time|use)|verification|security|access|activation|log[ -]?in|sign[ -]?in|auth(?:entication|orization|enticator)?|confirmation|recovery|backup|sms|otp|2fa|mfa)";
const purpose = String.raw`(?:přihláš|přihlaš|ověř|autoriz|autenti|aktivac|potvrz|přístup|obnov|odemk|odblok|registrac|dvoufáz|dvoufaktor|vstup|platb|log[ -]?in|sign[ -]?in|verif)\p{L}*`;
const code = String.raw`k[óo]d(?:u|em|y)?`;
/** The code by its name, as the source of an expression for /iu. */
export const codeNoun = String.raw`(?:${czech}${s}(?:\p{L}+${s}){0,2}?(?:pin${s})?${code}|(?:sms|otp|2fa|tan|mtan)[ \u00a0-]?${code}|${code}${s}(?:k|ke|pro|na|do|z|ze|ze?${s}své)${s}(?:\p{L}+${s}){0,2}?(?:${purpose}|sms(?!\p{L})(?:${s}zpráv\p{L}*)?)|${english}[ \u00a0-]?(?:pass)?codes?|(?:pass)?code${s}(?:for|to)${s}(?:\p{L}+${s}){0,2}?${purpose})(?!\p{L})`;
const label = new RegExp(`^(?:\\p{L}+[ \\u00a0]+){0,3}?${codeNoun}(?:[ \\u00a0]+(?:\\p{L}|[\\p{L}\\d][\\p{L}\\d-]*[ \\u00a0]?){1,24})?$`, "iu");
/** Is this the label of such a code? */
export const namesCode = (text) => text.length < 90 && label.test(text.trim());

const digits = String.raw`(?:\p{Lu}{1,3}-)?\d(?:[ \u00a0.-]?\d){3,11}(?![\p{L}\d]|[ \u00a0]?(?:Kč|CZK|€|EUR|korun|znak|čísli|míst|minut|hodin|sekund|dn[íůy]))`;
const notYear = String.raw`(?!(?:19|20)\d\d(?![ \u00a0-]?\d))`;
// "Přihlašovací kód k účtu O2 482 913", "Ověřovací kód (platí 5 minut): 48-29-13".
const ahead = new RegExp(`${edge}${codeNoun}[^.!?\\n\\d]{0,40}?(?:(?:o2|5|10|15|30)(?!\\d)[^.!?\\n\\d]{1,24}?)?${edge}${notYear}(${digits})`, "giu");
// "482913 je váš přihlašovací kód", "G-482913 is your verification code", "482913 – ověřovací kód".
const behind = new RegExp(`${edge}(${digits})(?:${s}(?:je|is|bude)${s}|[ \\u00a0]*[-–—:|][ \\u00a0]*)(?:(?:\\p{L}+|o2)${s}){0,3}?${codeNoun}`, "giu");
/** Ranges of the codes that a running text gives away. */
export function codeSpans(text) {
  if (!/k[óo]d|code/i.test(text) || !/\d/.test(text)) return [];
  return [ahead, behind].flatMap((pattern) =>
    [...text.matchAll(pattern)].map((m) => {
      const at = m.index + m[0].lastIndexOf(m[1]);
      return pattern === ahead ? [at, at + m[1].length] : [m.index, m.index + m[1].length];
    }),
  );
}

// ---- the title of a document or of a tab

// Nothing around a title tells what a word in it means, so it is read more strictly than
// the text of a page: whatever is said to be a password, a code or a login is hidden.
const offered = String.raw`(?<!(?:slevov\p{L}{1,3}|promo|akčn\p{L}{1,3}|qr|čárov\p{L}{1,3}|ean|zdrojov\p{L}{1,3}|směrovac\p{L}{1,3}|produktov\p{L}{1,3}|discount|promotional|source|zip|postal|bar|country|area)[ \u00a0-]?)`;
const goods = String.raw`(?!${s}(?:produkt|zboží|tarif|výrobk|balíč|země|zemi|slev|akc|nabídk|modelu|banky)\p{L}*)`;
const secretWord = String.raw`(?:hesl(?:o|a|u|em)|passw(?:or)?ds?|passphrase|pin(?:em|u)?|puk(?:em|u)?|otp|token(?:em|u)?|${offered}(?:k[oó]d(?:em|u)?|(?:pass)?code)${goods}|login|username|(?:přihlašovací|uživatelské)${s}jméno)(?!\p{L})`;
const clause = String.raw`[^.!?\n|]`;
const told = [
  // "Heslo: …", "Váš kód k účtu – …"; the value is the rest.
  new RegExp(`${edge}${secretWord}${clause}{0,40}?[ \\u00a0]*(?:[:=]|[ \\u00a0][–—-](?=[ \\u00a0]))[ \\u00a0]*(?=\\S)`, "iu"),
  new RegExp(`${edge}${secretWord}${clause}{0,40}?${s}(?:je|zní|is|bude|byl[oa]?|máte)${s}`, "iu"),
  new RegExp(`${edge}${secretWord}(?=["'„“‚‘«(\\s]{1,3}["'„“‚‘«(])`, "iu"),
  new RegExp(`${edge}${secretWord}[^\\d|]{0,24}?(?=[ \\u00a0#(„"'][^\\s]*\\d)`, "iu"),
];
const saidBehind = new RegExp(`(?:^|[|–—:][ \\u00a0]*|${s})((?:\\d{1,4}[ -]){1,4}\\d{1,4}|\\S+)(?:${s}(?:je|is|bude)${s}|[ \\u00a0]+[–—-][ \\u00a0]+)(?:(?!(?:jak|kde|proč|kdy|co)${s})\\p{L}+${s}){0,3}?${secretWord}`, "iu");
// "Přihlašovací kód QWERTZ": no verb, no digit, yet no name of a service either.
const loose = new RegExp(`${edge}${codeNoun}[ \\u00a0]+(?!(?:ESIM|ONEPLAY|NETFLIX|HBO|ONLINE)(?!\\p{L}))(?=(?:\\p{Lu}){5,}(?![\\p{L}\\d]))`, "u");
const number = /^["'„“(#]*\d(?:[ \u00a0-]?\d){2,}(?!\d|[.,]\d)/u;
const publicRest = /^["'„“(]*(?:\d[\d ]*(?:,\d+)?(?:,-)?[ \u00a0]?(?:kč|czk|€|eur)|(?:o2|o₂|moje o2)(?:$|[ \u00a0]*[|–—-]))/iu;
const question = /(?:^|[|–—:]\s*)(?:jak|kde|proč|kdy|co|kolik|k čemu|how|where|why|what)\s|\?\s*(?:$|[|–—-])/iu;

// "q7f3k29d4" is no word that a page would put into its name for people. "PlayStation5",
// "5G", "256GB" and "HS8145V5" are.
const model = /^(?:\p{Lu}{1,5}\d{1,5}\p{Lu}{0,3}\d{0,3}\p{Lu}?|\p{Lu}[\p{Ll}\p{Lu}]+\d{1,4}(?:\p{L}{1,5})?|\d+\p{L}{1,4}(?:\/\p{L}{1,4})?)$/u;
export function opaque(word) {
  if (word.length < 6) return false;
  if (/\p{L}[^\s]*[,;]\S/u.test(word)) return true;
  if (word.includes("_")) return /[\p{L}\d]_[\p{L}\d]/u.test(word);
  if (!/\p{L}/u.test(word)) return false;
  if (word.length >= 24 && !/[-/.]/.test(word)) return true;
  if (!/\d/.test(word) || model.test(word)) return false;
  const parts = word.split(/[-/.:+&]/);
  if (parts.length > 1) return parts.some(opaque);
  const turns = word.match(/\p{L}+|\d+/gu).length - 1;
  return turns > 1 || (/^\p{Ll}/u.test(word) && /\d{3}/.test(word)) || (/^\d/.test(word) && word.length >= 10);
}
const words = /[^\s"'„“”‚‘’«»()[\]{}<>|]+/gu;

/**
 * Ranges of a title that may give something away. `plain(text)` tells whether the words behind
 * a label only say something about it: "Heslo je povinné", "PIN – jak ho změnit".
 */
export function titleSpans(text, plain = () => false) {
  const spans = codeSpans(text);
  for (const m of text.matchAll(words)) {
    const word = m[0].replace(/^[.,;:!?–—-]+|[.,;:!?–—-]+$/gu, "");
    if (opaque(word)) spans.push([m.index, m.index + m[0].length]);
  }
  for (const pattern of told) {
    const m = pattern.exec(text);
    if (!m) continue;
    const at = m.index + m[0].length;
    const rest = text.slice(at);
    if (!rest.trim() || publicRest.test(rest.trim()) || (!number.test(rest.trim()) && plain(rest)) || question.test(text)) continue;
    spans.push([at + rest.search(/\S/), text.length]);
  }
  const caps = /\p{Ll}/u.test(text) && !question.test(text) && loose.exec(text.replace(/^(\p{Lu})/u, (c) => c.toLowerCase()));
  if (caps) spans.push([caps.index + caps[0].length, text.length]);
  const back = saidBehind.exec(text);
  if (back && !question.test(text) && (/\d/.test(back[1]) || /(?:je|is|bude)$/iu.test(back[0].slice(back[0].indexOf(back[1]) + back[1].length).trim().split(/\s+/)[0]))) {
    const at = back.index + back[0].indexOf(back[1]);
    if (number.test(back[1]) || !plain(back[1])) spans.push([at, at + back[1].length]);
  }
  return spans.sort((a, b) => a[0] - b[0]);
}
