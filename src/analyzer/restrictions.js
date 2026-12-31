import { number } from "./periods.js";
import { clean } from "./values.js";

// "Platí pouze pro studenty", "o víkendech", "za podmínky převodu čísla": a price
// with a restriction that the card does not repeat is the price of another offer.
// Structured data and answers on the page ask here. New and existing customers and
// O2 Spolu are variants and are read elsewhere.
const restriction =
  /(?<!\p{L})(?:(?:pouze|jen|výhradně) (?:pro|při|ve?|se?|o|na) (?!nov|stávající|\d+ (?!měs|rok|let|dn|týd)|prvn|(?:rámci |balíčku |balíčkem )*o2 spolu|dph)|o víkendech|ve všední|pokud |při splnění|za předpokladu|v případě|podmín(?:kou|ky|ek) |(?<=(?<!\p{L})platí(?: \p{L}+){0,3} )při (?!(?:objedn|aktiv|sjedn|nákup|koup|registr)\p{L}*\s*(?:[.,;]|$)))[^.;!?]*/u;
const known = (text) => restriction.exec(text)?.[0] ?? null;

// No list of forbidden words is ever complete. A sentence that speaks about the
// price or that limits something counts as understood only when every word of it
// is one of these. Any other sentence is a condition nobody has read, and an amount
// with such a condition neither confirms nor contradicts the price of a card.
const about =
  /(?<!\p{L})(?:(?:ne)?plat(?:í|it|n\p{L}+)|cen(?:a|y|u|ou|ě|ách|ami)|sazb\p{L}*|nabídk\p{L}*|akc[ei]|jen|jenom|pouze|výhradně|výlučně|toliko|podmín\p{L}*|podmíněn\p{L}*|vyhrazen\p{L}*|kromě|vyjma|s výjimkou|nutn\p{L}*|vyžad\p{L}*|slev(?:a|y|u|ou|ě)|držitel\p{L}*|student\p{L}*|senio\p{L}*|důchod\p{L}*|člen\p{L}*|zaměstnan\p{L}*|průkaz\p{L}*|kartou|kód\p{L}*|kup[oó]n\p{L}*|voucher\p{L}*|isic|ztp)(?!\p{L})/u;
const neutral = new RegExp(
  "^(?:" +
    [
      // the price itself
      "cen(?:a|y|u|ou|ě)|sazb\\p{L}*|částk\\p{L}*|nabídk\\p{L}*|akc[ei]|akční\\p{L}*|slev(?:a|y|u|ou|ě)|zlevněn\\p{L}*|zvýhodněn\\p{L}*",
      "běžn\\p{L}*|standardn\\p{L}*|základn\\p{L}*|aktuáln\\p{L}*|současn\\p{L}*|konečn\\p{L}*|celkov\\p{L}*|pravideln\\p{L}*|trval\\p{L}*|stál\\p{L}*|stejn\\p{L}*|uveden\\p{L}*|původní\\p{L}*|nov\\p{L}{1,3}|stávající\\p{L}*|speciáln\\p{L}*|výhodn\\p{L}*",
      "ceník\\p{L}*|oneplay|započten\\p{L}*|zařízení|splát\\p{L}*|tarif\\p{L}*|služb\\p{L}*|doplň\\p{L}*|navýšen\\p{L}*|produkt\\p{L}*|balíč\\p{L}*|program\\p{L}*|předplatn\\p{L}*",
      // what it does
      "plat(?:í|it|n\\p{L}+)|je|jsou|bude|budou|činí|stojí|zůstává|vyjde|účtuj\\p{L}*|začíná|končí|(?:z)?mění|garantuj\\p{L}*",
      // money, tax and time
      "kč|czk|dph|vč|včetně|bez|měsíc\\p{L}*|měsíčn\\p{L}*|měs|rok\\p{L}*|ročn\\p{L}*|let|den|dn[íyůe]|denn\\p{L}*|týd\\p{L}*|prvn\\p{L}*|dob[auyě]|dobu|období|termín\\p{L}*|jednorázov\\p{L}*|kalendářn\\p{L}*|hodin\\p{L}*|hod",
      // units
      "licenc\\p{L}*|uživatel\\p{L}*|sms|mms|min|minut\\p{L}*|gb|mb|kb|mbit|gbit|kus\\p{L}*|ks",
      // everybody, and the variants that are read elsewhere
      "všech\\p{L}*|všem|všichni|každ\\p{L}*|zákazn\\p{L}*|samostatn\\p{L}*|o2|o₂|spolu|rámci",
      // little words
      "t(?:a|en|o|ato|ento|oto|uto|éto|ohoto|outo|omuto|yto|ímto)|a|i|či|nebo|také|dále|znovu|opět|v|ve|z|ze|s|se|k|ke|na|za|od|do|po|pro|nyní|dnes|teď|nově|už|již|aktuálně|konce|dne|data|datem|té|poté|pak|následně|až",
      "\\d[\\d\\p{L}]*|x",
    ].join("|") +
    ")$",
  "u",
);
// "Jen 299 Kč" boasts, "cena zahrnuje …" lists the contents, "při objednání" at the
// end is the time of the order.
const harmless = [
  // Another tariff that is only mentioned: whose offer it is gets decided elsewhere.
  /(?<!\p{L})při přechodu (?:z|ze|na) tarifu .*$/gu,
  /(?<!\p{L})(?:je )?zahrnut\p{L}* v ceně.*$/gu,
  /(?<!\p{L})tarifu (?!pro |při |se? |u |v ).*$/gu,
  /(?<!\p{L})za (?:sim )?kartu(?!\p{L})/gu,
  /(?<!\p{L})(?:jen|jenom|pouze) (?=(?:v |ve |s |se )?(?:rámci |balíčku |balíčkem )*o2 spolu(?!\p{L}))/gu,
  /(?<!\p{L})do (?:odvolání|vyčerpání zásob|vyprodání zásob)(?!\p{L})/gu,
  /(?<!\p{L})(?:pro|na) (?:nové )?(?:objednávky|smlouvy)(?: uzavřené| sjednané| zadané)?(?= *$)/gu,
  /(?<!\p{L})(?:jen|jenom|pouze) (?:za )?(?=\d[\d ,.-]* ?(?:kč|czk))/gu,
  /(?<!\p{L})(?:za cenu|v ceně|cena (?:již |už )?(?:zahrnuje|obsahuje)|(?:zahrnuje|obsahuje)) .*$/gu,
  /(?<!\p{L})(?:při|v okamžiku|v den|ode? dne|datum) (?:objedn|aktiv|sjedn|nákup|koup|registr)\p{L}*(?= *$)/gu,
];
const sentences = (text) =>
  text.split(/(?<!(?:^|[^\p{L}\d])(?:\d{1,3}|vč|min|hod|např|tzv|tj|č|resp|měs))\.(?=\s|$)|[;!?]/u);
/** The first sentence about the price with a word that nobody has read, or null.
 * `own`: words that name the offer. */
export function unreadIn(value, own = "", always = false) {
  if (typeof value !== "string") return null;
  const names = new Set(clean(own).split(/[^\p{L}\p{N}]+/u));
  for (const sentence of sentences(clean(value))) {
    if (!always && !about.test(sentence)) continue;
    let rest = sentence;
    for (const pattern of harmless) rest = rest.replace(pattern, " ");
    const strange = rest
      .split(/[^\p{L}\p{N}₂]+/u)
      .some((w) => w && !neutral.test(w) && !names.has(w) && !(number(w) > 0));
    if (strange) return sentence.trim();
  }
  return null;
}
/** The condition in a text. The name of an offer is no sentence, so it is asked for
 * the known forms and for any "jen …" only. */
export const restrictionIn = (text) => {
  if (typeof text !== "string") return null;
  const t = clean(text);
  return known(t) ?? (narrow.exec(t)?.[0] || null);
};
const narrow =
  /(?<!\p{L})(?:jen|jenom|pouze|výhradně|výlučně|toliko) (?!(?:za )?\d|nov|stávající|prvn|(?:pro|v|ve|na|s|se) (?:nov|stávající|prvn|\d|(?:rámci |balíčku |balíčkem )*o2 spolu|dph)|(?:rámci |balíčku |balíčkem )*o2 spolu|online(?:\s|$)|samostatně|měsíčně)[^.;!?]*/u;

/** The same for the name of an offer. Behind the dash it says what the amount is:
 * "Severka – cena s kódem LETO". Nothing there may stay unread. */
export function conditionInName(name, own) {
  if (typeof name !== "string") return null;
  const parts = name.split(/\s+[–—-]\s+/u);
  // "Akční cena HBO Max za 0 Kč" names what is reduced. "Linka 50" is only a name.
  const part = clean(parts.at(-1)).replace(
    /(?<=(?:^| )cena )(?!se? |pro |při |po |u |ve? |na |bez |jen |pouze )[^()\d]{1,40}(?= za \d)/u,
    "",
  );
  return restrictionIn(name) ?? unreadIn(part, own, parts.length > 1);
}
/** A condition in a sentence of a description, of an answer or of the card. */
export const conditionIn = (text, own) => restrictionIn(text) ?? unreadIn(text, own);

const stems = (text) =>
  text
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 2 || /\d/u.test(w))
    .map((w) => (/\d/u.test(w) ? w : w.slice(0, 6)));
/** The text of the card that says the same, as evidence. `form(text)` tells whether it may. */
export function mentioned(ctx, cardId, wanted, form) {
  if (!cardId) return null;
  const row = (ctx.proofs.byCard.get(cardId) ?? []).find((r) => {
    if (ctx.masked(r.value) || r.value.length > 160 || ctx.visibility(r) !== "eligible")
      return false;
    const text = clean(r.value);
    const words = new Set(stems(text));
    return form(text) && stems(wanted).every((w) => words.has(w));
  });
  return row
    ? ctx.evidence(row.occurrenceId.split(":")[0], row, { field: "value", excerpt: row.value })
    : null;
}
