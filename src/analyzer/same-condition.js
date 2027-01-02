import { linesOf } from "./answers.js";
import { number } from "./periods.js";
import { conditionIn, conditionInName, conditionsOfCard } from "./restrictions.js";
import { unglue } from "./sentences.js";
import { undated } from "./stated-validity.js";
import { clean } from "./values.js";

// Two conditions are one only when nothing but the grammar differs. Everything that
// is not in the short list of fillers counts on both sides: "do 26 let" and "od 26
// let", two codes, "a" and "nebo", "při koupi tarifu" and "při koupi telefonu".
// What is not recognized as the same leaves the price unverified, never confirmed.
const filler = new RegExp(
  "^(?:" +
    [
      "cen(?:a|y|u|ou|ě)|sazb(?:a|y|u|ou|ě)|částk(?:a|y|u|ou)|nabídk(?:a|y|u|ou)|akc[ei]|akční\\p{L}*|slev(?:a|y|u|ou|ě)|zvýhodněn\\p{L}*|speciální\\p{L}*",
      "platí|platit|platn(?:á|é|ý|ou)|je|jsou|bude|budou|činí|stojí|získá(?:te|vají|vá)?|určen(?:a|á|o|é|y)?|dostupn(?:á|é|ý)|lze",
      "jen|jenom|pouze|výhradně|výlučně|toliko|právě|nyní|aktuálně|samostatně",
      "t(?:a|en|o|ato|ento|oto|uto|éto|ohoto|outo|omuto|yto|ímto)|a|i|v|ve|s|se|o|u|za|pro|při|také|zároveň|současně",
      "kč|czk|dph|vč|včetně|zákazn\\p{L}*|podmínk(?:y|ou|a)|věku",
    ].join("|") +
    ")$",
  "u",
);
// The words that turn a condition round or that say from where to where it reaches.
// With any of them the order of the words counts too.
const direction = new Map(
  "od do z na k nad pod před po bez mimo místo mezi až než".split(" ").map((w) => [w, w]),
);
for (const [form, word] of [
  ["ze", "z"],
  ["ke", "k"],
  ["přede", "před"],
  ["nade", "nad"],
])
  direction.set(form, word);
const denial =
  /^(?:ne|nikoli|nikoliv|není|nejsou|nelze|ne(?:plat|vzt|bud|můž|zís|sm[íě])\p{L}*|kromě|vyjma|výjimkou)$/u;
const either = /^(?:nebo|anebo|či|buď)$/u;
const both = /^(?:a|i|také|zároveň|současně)$/u;
const ticket = /^(?:(?:promo|slevo)?k[oó]d|code|kup[oó]n|voucher|poukaz|poukáz)\p{L}*$/u;
const common = new Set("dph sms mms gb mb kb tb o2 czk kč jen jenom pouze a i".split(" "));
const often = /^(?:(?:měsíčně|ročně|denně|týdně)|(?:měsíc|rok))$/u;

const words = /\d+(?:[ \u00a0.]\d{3}(?!\d))*(?:,\d+)?(?![\p{L}\d])|[\p{L}\p{N}₂]+|[,%]/uy;
// A code is one identifier with every character, its order and its case. "NORD-21-76"
// is not "NORD-76-21", "VLNA-29" is not "VLNA_29". So it is cut out whole, before the
// sentence around it falls into words.
const invisible = /[\u00ad\u200b-\u200d\u2060\ufeff]/gu;
const run = /\S+/uy;
const opening = /^[„“”"'‚‘’«»()[\]{}<>:=–—]+/u;
const closing = /[.,;:!?„“”"'‚‘’«»()[\]{}<>]+$/u;
const joint = /[\p{L}\p{N}]+(?:[-_./+&#*@=~][\p{L}\p{N}]+)+|[\p{L}\p{N}]*_[\p{L}\p{N}_]*/uy;
// Cut short, hidden, or broken off at a hyphen: nobody knows which code it is.
const unfinished = (raw, name) => /⟦|…|\.{3}/u.test(raw) || /^[-_/+]|[-_/+]$/u.test(name);
const listing = /^["“”'’)]*(?:,|\s+(?:a|i|nebo|anebo|či)\s)/u;
/** Outside the words "kód" or "kupón" only a spelling that no ordinary word has is a code. */
function codeLike(raw, loud) {
  const parts = raw.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (!/\p{L}/u.test(raw) || parts.some((p) => p.length > 1 && common.has(clean(p)))) return false;
  return raw.includes("_") || /\d/u.test(raw) || (!loud && !/\p{Ll}/u.test(raw));
}
function tokensOf(text, loud, own) {
  const tokens = [];
  let coded = false, // behind "kód": the next run is the code
    passed = false; // … and only little words stood between
  for (let at = 0; at < text.length; ) {
    if (/\s/u.test(text[at])) {
      at++;
      continue;
    }
    if (coded) {
      run.lastIndex = at;
      const [whole] = run.exec(text);
      const lead = opening.exec(whole)?.[0].length ?? 0;
      if (lead === whole.length) {
        at += lead;
        continue;
      }
      const raw = whole.slice(lead);
      const name = raw.replace(closing, "");
      const word = clean(name);
      const marked = /[\d⟦]/u.test(name) || (!loud && /\p{Lu}/u.test(name) && !/\p{Ll}/u.test(name));
      const plain = filler.test(word) || direction.has(word) || either.test(word) || denial.test(word);
      // "300 Kč" behind "kupón v hodnotě" is an amount.
      const amount = /^\d[\d.,]*$/u.test(name) && /^[\s\d.,]*(?:kč|czk|%|€)/iu.test(text.slice(at + lead));
      if (name && !amount && (marked || (!passed && !plain))) {
        tokens.push({ raw: name, word: name, code: true, broken: unfinished(raw, name) });
        at += lead + name.length;
        // "kódem LETO a ZIMA", "LETO nebo ZIMA": the next one is a code too.
        coded = passed = listing.test(text.slice(at));
        continue;
      }
      if (!filler.test(word) && !either.test(word)) coded = false;
      passed = true;
    }
    joint.lastIndex = at;
    const compound = joint.exec(text)?.[0];
    if (compound && codeLike(compound, loud) && !clean(compound).split(/[^\p{L}\p{N}]+/u).every((p) => own.has(p))) {
      const broken = /^[-_/+]/u.test(text.slice(at + compound.length)) || unfinished("", compound);
      tokens.push({ raw: compound, word: compound, code: true, broken });
      at += compound.length;
      continue;
    }
    words.lastIndex = at;
    const raw = words.exec(text)?.[0];
    if (!raw) {
      at++;
      continue;
    }
    const word = clean(raw);
    tokens.push({ raw, word });
    at += raw.length;
    if (ticket.test(word)) {
      coded = true;
      passed = false;
    }
  }
  return tokens;
}
function read(value, own) {
  const text = unglue(undated(value)).normalize("NFC").replace(invisible, "").replace(/[\u2010\u2011]/gu, "-")
    // What stands between two amounts says how they belong together: a range is no list, a slash is neither.
    .replace(/(?<=\d(?:[ \u00a0]?(?:Kč|CZK|€))?)[ \u00a0]?[–—−][ \u00a0]?(?=\d[\d \u00a0]*(?:,\d+)?[ \u00a0]?(?:Kč|CZK|€))/giu, " až ")
    .replace(/(?<=\d[ \u00a0]?(?:Kč|CZK|€))[ \u00a0]?\/[ \u00a0]?(?=\d)/giu, " lomeno ")
    .replace(/€/gu, " eur ");
  const loud = !/\p{Ll}/u.test(text);
  const tokens = tokensOf(text, loud, own);
  const found = [];
  let ordered = false,
    joined = false, // only "a" or a comma stands between this exact word and the last one
    spoken = null; // the last word that is no filler stands directly in front
  tokens.forEach(({ raw, word, code, broken }, i) => {
    const next = tokens[i + 1]?.word;
    const capital = !loud && /\p{Lu}/u.test(raw) && !/\p{Ll}/u.test(raw) && raw.length > 1;
    const add = (kind, name, form = kind) => {
      found.push({ kind, word: name, form, joined });
      joined = false;
      spoken = name;
    };
    if (code) return add(broken ? "broken" : "exact", word, "code");
    if (word === "," || both.test(word)) return void (joined = true);
    if (word === "%") return;
    if (ticket.test(word)) return add("word", word);
    const count = /^\d/u.test(word) && !/\p{L}/u.test(word) ? word.replace(/[ \u00a0.]/gu, "") : "";
    if (count || number(word) > 0) {
      // The price itself: "Jiskra 299 Kč měsíčně pouze pro studenty".
      const price =
        /^(?:kč|czk)$/u.test(next ?? "") && spoken === null && tokens[i - 1]?.word !== "při";
      return price ? undefined : add("exact", count || String(number(word)), "number");
    }
    if (/\d/u.test(word) && !common.has(word)) return add("exact", word);
    if (either.test(word)) return ((ordered = true), add("exact", "nebo", "turn"));
    if (denial.test(word)) return ((ordered = true), add("exact", "ne", "turn"));
    if (direction.has(word)) {
      // The tax is compared elsewhere.
      // The tax of the price is compared elsewhere, the one of an amount that the customer
      // has to spend belongs to the condition.
      if (word === "bez" && next === "dph") return spoken === null ? undefined : add("exact", "bez dph", "tax");
      ordered = true;
      return add("exact", direction.get(word), "turn");
    }
    if (own.has(word)) return;
    if (capital && !common.has(word)) return add("exact", word);
    // "299 Kč měsíčně pro studenty" says how the price is paid, "při placení ročně"
    // is a condition.
    if (often.test(word) && spoken === null) return;
    if (filler.test(word) || common.has(word)) return;
    add("word", word);
  });
  // Which of two amounts or codes belongs to which word is told only by their places.
  // "300 Kč a 900 Kč" is one list and reads the same from both ends.
  if (found.filter((w) => w.kind === "exact").length > 1) ordered = true;
  for (let i = 0; i < found.length; i++) {
    let end = i + 1;
    while (end < found.length && found[end].joined && found[end].form === found[i].form && /^(?:code|number)$/u.test(found[i].form)) end++;
    if (end - i > 1) found.splice(i, end - i, ...found.slice(i, end).sort((a, b) => (a.word < b.word ? -1 : 1)));
    i = end - 1;
  }
  return { found, ordered };
}
// "držitele" and "držitelům" are one word, "zaměstnance" and "zaměstnavatele" two.
const ending =
  /^(?:[aeiouyáéíýěů]|ou|em|ém|ám|ům|ím|ým|ech|ách|ích|ých|am[i]|emi|ími|ými|ovi|ové|ho|ého|ího|ému|ímu|mi|ec|ce|ci|cem|ců|cům|cích)?$/u;
function sameWord(a, b) {
  if (a.kind === "broken" || b.kind === "broken") return false;
  if (a.word === b.word) return true;
  if (a.kind === "exact" || b.kind === "exact") return false;
  let n = 0;
  while (n < a.word.length && a.word[n] === b.word[n]) n++;
  return n > 2 && ending.test(a.word.slice(n)) && ending.test(b.word.slice(n));
}
/** Do two sentences state one condition? `own`: the names of the offer. */
export function sameCondition(a, b, own = "") {
  const names = new Set(clean(own).split(/[^\p{L}\p{N}]+/u));
  const [x, y] = [read(a, names), read(b, names)];
  // Nothing but fillers and names is left: only the same sentence is the same.
  if (!x.found.length && !y.found.length) return clean(a) === clean(b);
  if (x.found.length !== y.found.length) return false;
  if (x.ordered || y.ordered) return x.found.every((w, i) => sameWord(w, y.found[i]));
  const rest = [...y.found];
  return x.found.every((w) => {
    const at = rest.findIndex((v) => sameWord(w, v));
    if (at >= 0) rest.splice(at, 1);
    return at >= 0;
  });
}
/** Every sentence of a text that states a condition, not only the first one. */
export function conditionsIn(text, own) {
  if (typeof text !== "string" || !conditionIn(text, own)) return [];
  const found = linesOf(text)
    .map((line) => line.text.trim())
    .filter((line) => conditionIn(line, own));
  return found.length ? found : [text];
}
/** Do these texts, or the name of the offer, state the condition too? */
export const states = (texts, names, wanted, own) =>
  texts.some((t) => conditionsIn(undated(t), own).some((c) => sameCondition(c, wanted, own))) ||
  names.some((n) => conditionInName(n, own) && sameCondition(n, wanted, own));
/** A quoted condition. Cut only where the quotation would fill the screen, and then it says so. */
export const shorten = (text) => {
  const said = unglue(text).replace(/\s+/gu, " ").trim();
  return said.length > 200 ? said.slice(0, 199).replace(/\s+\S*$/u, "") + "…" : said;
};
/**
 * What the other side says about a condition that it does not repeat: nothing ("absent"), another
 * condition ("other"), or the same one that could not be assigned to the price ("unassigned").
 * `theirs` are its conditions, `ours` the ones of this side, `texts` everything it says.
 */
export function counterpart(wanted, theirs, ours, texts, own) {
  const bare = (t) => clean(String(t)).replace(/[\s.,;:!?]+/gu, "");
  const said = texts.filter((t) => typeof t === "string");
  if (said.some((t) => bare(t).includes(bare(wanted)) || conditionsIn(undated(t), own).some((c) => sameCondition(c, wanted, own)))) return { kind: "unassigned" };
  const other = theirs.find((t) => !ours.some((o) => sameCondition(o, t, own)));
  if (other) return { kind: "other", words: other.trim() };
  // The same codes and amounts stand there in a sentence that was not read as a condition.
  const exact = read(wanted, new Set(clean(own).split(/[^\p{L}\p{N}]+/u))).found.filter((w) => w.kind === "exact" && w.form !== "turn").map((w) => bare(w.word));
  return { kind: exact.length && exact.every((w) => said.some((t) => bare(t).includes(w))) ? "unassigned" : "absent" };
}
/** The text of the card that states the same condition, as evidence. */
export function onCard(ctx, cardId, wanted, own) {
  if (!cardId) return null;
  const row = (ctx.proofs.byCard.get(cardId) ?? []).find(
    (r) =>
      typeof r.value === "string" &&
      !ctx.masked(r.value) &&
      ctx.visibility(r) === "eligible" &&
      conditionsIn(r.value, own).some((c) => sameCondition(c, wanted, own)),
  );
  if (!row) {
    const listed = conditionsOfCard(ctx, cardId, own).find((c) => c.list && sameCondition(c.text, wanted, own));
    return listed ? ctx.evidence(listed.row.occurrenceId.split(":")[0], listed.row, { field: "value", excerpt: listed.row.value }) : null;
  }
  return row
    ? ctx.evidence(row.occurrenceId.split(":")[0], row, { field: "value", excerpt: row.value })
    : null;
}
