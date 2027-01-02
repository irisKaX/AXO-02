import { linesOf } from "./answers.js";
import { conditionLists, listAround } from "./condition-lists.js";
import { number } from "./periods.js";
import { sentencesOf } from "./sentences.js";
import { undated } from "./stated-validity.js";
import { useIn } from "./thresholds.js";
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
  /(?<!\p{L})(?:(?:ne)?plat(?:í|it|n(?!ost)\p{L}+)|v platnosti|cen(?:a|y|u|ou|ě|ách|ami)|sazb\p{L}*|nabídk\p{L}*|akc[ei]|jen|jenom|pouze|výhradně|výlučně|toliko|podmín\p{L}*|podmíněn\p{L}*|vyhrazen\p{L}*|kromě|vyjma|s výjimkou|nutn\p{L}*|vyžad\p{L}*|slev(?:a|y|u|ou|ě)|držitel\p{L}*|student\p{L}*|senio\p{L}*|důchod\p{L}*|člen\p{L}*|zaměstnan\p{L}*|průkaz\p{L}*|kartou|kód\p{L}*|kup[oó]n\p{L}*|voucher\p{L}*|isic|ztp)(?!\p{L})/u;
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
  // "Bezpečnější internet díky O2 Security v ceně" and how a prepaid card is paid.
  /^.*(?<!\p{L})v ceně(?: při objednávce online)?$/gu,
  /^tarif (?:jen|pouze) online$/gu,
  /(?<!\p{L})zón\p{L}* platnosti(?!\p{L})/gu,
  // "Cena platí jen do 31. 12. 2027." without its day: the reader of validity has it.
  /(?<!\p{L})(?:jen|jenom|pouze|výhradně)(?= *$)/gu,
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
/** The first sentence about the price with a word that nobody has read, or null.
 * `own`: words that name the offer. */
export function unreadIn(value, own = "", always = false) {
  if (typeof value !== "string") return null;
  const names = new Set(clean(own).split(/[^\p{L}\p{N}]+/u));
  for (const sentence of sentencesOf(value).map((s) => clean(s.text).replace(/[.;!?]+$/u, ""))) {
    let rest = sentence.replace(/(?:platíte,? )?jen když používáte.*$/u, " ");
    for (const pattern of harmless) rest = rest.replace(pattern, " ");
    // "Náramek pro seniory" in the card of the "Tarif pro seniory" says nothing new.
    const topic = rest.replace(/[\p{L}\p{N}]+/gu, (w) => (names.has(w) ? " " : w));
    if (!always && !about.test(topic)) continue;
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
  /(?<!\p{L})(?:jen|jenom|pouze|výhradně|výlučně|toliko) (?!(?:za )?\d|když používáte|nov|stávající|prvn|(?:pro|v|ve|na|s|se) (?:nov|stávající|prvn|\d|(?:rámci |balíčku |balíčkem )*o2 spolu|dph)|(?:rámci |balíčku |balíčkem )*o2 spolu|online(?:\s|$)|samostatně|měsíčně)(?=[^.;!?]*[\p{L}\d])[^.;!?]*/u;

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
export const conditionIn = (text, own) =>
  typeof text === "string" && step.test(clean(text))
    ? null
    : (restrictionIn(text) ?? unreadIn(text, own) ?? useIn(text));
// "Zadejte svůj e-mail, kam dostanete podmínky." is a step of every order, "Zadejte
// slevový kód" is a condition. One sentence only.
const step =
  /^(?:zadejte|vyplňte|vyberte|potvrďte|klikněte|otevřete|zaplaťte)(?!\p{L})(?![^.;!?]*(?<!\p{L})(?:jen|jenom|pouze|kód|slev|cen|kup[oó]n|voucher|průkaz|isic|student|senio|člen|zaměstnan|inkas))[^.;!?]*[.!]?$/u;

const stems = (text) =>
  text
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 2 || /\d/u.test(w))
    .map((w) => (/\d/u.test(w) ? w : w.slice(0, 6)));
// "Neplatí pro studenty" has the words of "platí pro studenty" and says the opposite.
const denies =
  /(?<!\p{L})(?:ne(?:plat|vzt|lze|ní|jsou|bud|můž|zís)\p{L}*|kromě|vyjma|s výjimkou)(?!\p{L})/u;
const sameSense = (a, b) => denies.test(clean(a)) === denies.test(clean(b));
// "Pouze pro studenty" and "Cena platí pouze pro studenty" are one condition.
const essence = (wanted) => {
  const t = clean(wanted);
  const words = t.split(/[^\p{L}\p{N}₂]+/u).filter((w) => /\d/u.test(w) || !neutral.test(w));
  const found = stems(words.join(" "));
  return found.length ? found : stems(t);
};
// A card states its conditions like a declaration does: "Pouze pro držitele průkazu
// ISIC" below the amount makes it another price than the general one. Every text of
// the card counts, folded ones too. A text inside the box of another price is about
// that price, and a list glued together is read by its items.
const inlineTags = /^(?:a|abbr|b|em|i|mark|small|span|strong|sub|sup|u)$/;
export function conditionsOfCard(ctx, cardId, own) {
  if (!cardId || !ctx.proofs?.byCard) return [];
  const cache = (ctx.proofs.conditions ??= new Map());
  const key = cardId + " " + own;
  if (cache.has(key)) return cache.get(key);
  const rows = ctx.proofs.byCard.get(cardId) ?? [];
  const tag = (id) => ctx.raw.nodes[ctx.byOccurrence.get(id)?.nodeId]?.tag ?? "";
  const whole = rows.filter(
    (r) => r.aggregates?.length && r.aggregates.every((id) => inlineTags.test(tag(id))),
  );
  const parts = new Set(whole.flatMap((r) => r.aggregates));
  const found = [];
  for (const row of rows) {
    if (typeof row.value !== "string" || ctx.masked(row.value)) continue;
    if (row.aggregates?.length ? !whole.includes(row) : parts.has(row.occurrenceId)) continue;
    if (row.visibility?.hidden && !row.visibility.collapsed) continue;
    for (const { text } of linesOf(row.value))
      if (conditionIn(undated(text), own))
        found.push({ text: text.trim(), row, boxId: row.areas.priceBox ?? null });
  }
  // A condition that goes on in a list is one condition, not its first words and its items.
  for (const list of conditionLists(ctx)) {
    const row = rows.find((r) => r.nodeId === list.leadNode && !(r.visibility?.hidden && !r.visibility.collapsed) && !ctx.masked(r.value));
    if (!row) continue;
    for (let i = found.length - 1; i >= 0; i--)
      if (found[i].text === list.lead || listAround(ctx, found[i].row.nodeId)?.list === list || (found[i].row === row && list.items.some((x) => found[i].text.includes(x.text)))) found.splice(i, 1);
    found.push({ text: list.text, row, boxId: row.areas.priceBox ?? null, list: true });
  }
  cache.set(key, found);
  return found;
}
/** The text of the card that says the same, as evidence. `form(text)` tells whether it may. */
export function mentioned(ctx, cardId, wanted, form) {
  if (!cardId) return null;
  const row = (ctx.proofs.byCard.get(cardId) ?? []).find((r) => {
    if (ctx.masked(r.value) || r.value.length > 160 || ctx.visibility(r) !== "eligible")
      return false;
    const text = clean(r.value);
    const words = new Set(stems(text));
    return form(text) && sameSense(text, wanted) && essence(wanted).every((w) => words.has(w));
  });
  return row
    ? ctx.evidence(row.occurrenceId.split(":")[0], row, { field: "value", excerpt: row.value })
    : null;
}
