import { linesOf } from "./answers.js";
import { number } from "./periods.js";
import { conditionIn, conditionInName } from "./restrictions.js";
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
const ticket = /^(?:kód|kup[oó]n|voucher)\p{L}*$/u;
const common = new Set("dph sms mms gb mb kb tb o2 czk kč jen jenom pouze a i".split(" "));
const often = /^(?:(?:měsíčně|ročně|denně|týdně)|(?:měsíc|rok))$/u;

const words = /\d+(?:[ \u00a0.]\d{3}(?!\d))*(?:,\d+)?(?![\p{L}\d])|[\p{L}\p{N}₂]+|%/gu;
function read(value, own) {
  const text = undated(value).normalize("NFC");
  const loud = !/\p{Ll}/u.test(text);
  const tokens = [...text.matchAll(words)].map(([raw]) => ({ raw, word: clean(raw) }));
  const found = [];
  let ordered = false,
    spoken = null, // the last word that is no filler stands directly in front
    coded = false;
  tokens.forEach(({ raw, word }, i) => {
    const next = tokens[i + 1]?.word;
    const capital = !loud && /\p{Lu}/u.test(raw) && !/\p{Ll}/u.test(raw) && raw.length > 1;
    const add = (kind, name) => {
      found.push({ kind, word: name });
      spoken = name;
    };
    const wasCoded = coded;
    coded = ticket.test(word);
    if (coded) return add("word", word);
    const count = /^\d/u.test(word) && !/\p{L}/u.test(word) ? word.replace(/[ \u00a0.]/gu, "") : "";
    if (count || number(word) > 0) {
      // The price itself: "Jiskra 299 Kč měsíčně pouze pro studenty".
      const price =
        /^(?:kč|czk)$/u.test(next ?? "") && spoken === null && tokens[i - 1]?.word !== "při";
      return price ? undefined : add("exact", count || String(number(word)));
    }
    // A code is that code and no other, also a short one or one that is a usual word.
    if (wasCoded && (capital || /\d/u.test(word) || (!filler.test(word) && !direction.has(word))))
      return add("exact", word);
    if (/\d/u.test(word) && !common.has(word)) return add("exact", word);
    if (either.test(word)) return ((ordered = true), add("exact", "nebo"));
    if (denial.test(word)) return ((ordered = true), add("exact", "ne"));
    if (direction.has(word)) {
      // The tax is compared elsewhere.
      if (word === "bez" && next === "dph") return;
      ordered = true;
      return add("exact", direction.get(word));
    }
    if (own.has(word)) return;
    if (capital && !common.has(word)) return add("exact", word);
    // "299 Kč měsíčně pro studenty" says how the price is paid, "při placení ročně"
    // is a condition.
    if (often.test(word) && spoken === null) return;
    if (filler.test(word) || common.has(word)) return;
    add("word", word);
  });
  return { found, ordered };
}
// "držitele" and "držitelům" are one word, "zaměstnance" and "zaměstnavatele" two.
const ending =
  /^(?:[aeiouyáéíýěů]|ou|em|ém|ám|ům|ím|ým|ech|ách|ích|ých|am[i]|emi|ími|ými|ovi|ové|ho|ého|ího|ému|ímu|mi|ec|ce|ci|cem|ců|cům|cích)?$/u;
function sameWord(a, b) {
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
  return row
    ? ctx.evidence(row.occurrenceId.split(":")[0], row, { field: "value", excerpt: row.value })
    : null;
}
