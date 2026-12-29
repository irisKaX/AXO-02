import { clean, nameKey } from "./values.js";

// One product can be written more briefly in its card than in its declaration
// ("Optický 2000 Mb/s" and "Optický internet 2000 Mb/s"). A shorter name is
// accepted only when every omitted word is proven not to separate variants.
// Prices, order and addresses are never read here.
const significant = /^(?:bez|ne|není|mimo|nikoliv?|jen|pouze|plus|pro|a|i|nebo|\+|&)$/u;
const tokens = (name) => nameKey(name).split(" ").filter(Boolean);
const measured = /\d/u;

// The words of `short` in the same order inside `long`. Returns the words that
// `short` leaves out, or null. Numbers and the closing word always stay: they
// carry the size, the variant and any suffix such as Pro or Plus.
export function omittedWords(short, long) {
  const a = tokens(short),
    b = tokens(long);
  if (!a.length || a.length >= b.length || b.length > 32 || a.at(-1) !== b.at(-1)) return null;
  const omitted = [];
  let i = 0;
  for (const word of b) {
    if (a[i] === word) i++;
    else if (measured.test(word) && !/^o2$/u.test(word)) return null;
    else if (significant.test(word)) return null;
    else omitted.push(word);
  }
  return i === a.length ? omitted : null;
}

// Czech inflection changes the end of a word: karta, karty, kartu.
function witness(word, context) {
  if (context.has(word)) return true;
  if (word.length < 4) return false;
  const stem = word.slice(0, -1);
  for (const other of context)
    if (Math.abs(other.length - word.length) <= 2 && other.startsWith(stem)) return true;
  return false;
}

export function contextWords(ctx) {
  const words = new Set();
  const add = (text) => {
    for (const word of clean(text).split(/[^\p{L}\p{N}]+/u)) if (word) words.add(word);
  };
  for (const h of ctx.raw.headings)
    if (h.level === 1 && ctx.visibility(h) === "eligible" && !ctx.masked(h.text)) add(h.text);
  for (const m of ctx.raw.meta) if (m.key === "title" && !ctx.masked(m.value)) add(m.value);
  return words;
}

// The common subject of all offers of one product: "Bezdrátový internet
// 250 Mb/s – běžná cena…". It is the declaration's own shorter name.
export function offerSubject(text) {
  const parts = String(text ?? "").split(/\s+[–—-]\s+/u);
  return parts.length > 1 ? parts[0].trim() : null;
}
function declaredAlias(p, byId, masked) {
  const subjects = new Set();
  for (const edge of p.relations) {
    if (edge.property !== "offers") continue;
    for (const { value } of byId.get(edge.to)?.fields.name ?? []) {
      if (typeof value !== "string" || value.length > 512 || masked(value)) return null;
      const subject = offerSubject(value);
      if (!subject) return null;
      subjects.add(nameKey(subject));
    }
    if (subjects.size > 1) return null;
  }
  return subjects.size === 1 ? [...subjects][0] : null;
}

// Pair the declarations that have no card of exactly the same name with the
// cards that no declaration names. Every other product and card of the page
// takes part as a possible rival, so an unclear name pairs with nothing.
export function shortenedNames(ctx, products, cards, nameOf, byId) {
  const pairs = new Map();
  const named = products
    .map((p) => ({ p, name: nameOf(p) }))
    .filter((x) => typeof x.name === "string" && x.name.length <= 512 && !ctx.masked(x.name));
  if (named.length < 2 || named.length > 64 || cards.length > 256 || !ctx.complete("headings"))
    return pairs;
  const context = contextWords(ctx);
  const lists = named.map((x) => tokens(x.name));
  const common = (word) => lists.every((list) => list.includes(word));
  const candidates = new Map();
  for (const { p, name } of named) {
    const alias = declaredAlias(p, byId, ctx.masked);
    const outside = alias && omittedWords(alias, name);
    const rivals = alias && named.filter((x) => x.p !== p && omittedWords(alias, x.name));
    for (const card of cards) {
      const omitted = omittedWords(card.name, name);
      if (!omitted) continue;
      const proven = omitted.every(
        (word) =>
          (common(word) && witness(word, context)) || (outside?.includes(word) && !rivals.length),
      );
      if (!candidates.has(p)) candidates.set(p, []);
      candidates.get(p).push({ card, proven });
    }
  }
  const claimed = new Map();
  for (const list of candidates.values())
    for (const { card } of list) claimed.set(card, (claimed.get(card) ?? 0) + 1);
  for (const [p, list] of candidates)
    if (list.length === 1 && list[0].proven && claimed.get(list[0].card) === 1)
      pairs.set(p, list[0].card);
  return pairs;
}

// Two forms of one Czech word: neomezený and neomezená, tarif and tarifu.
function sameWord(a, b) {
  if (a === b) return true;
  if (measured.test(a) || measured.test(b)) return false;
  let shared = 0;
  while (shared < a.length && a[shared] === b[shared]) shared++;
  return shared >= 4 && a.length - shared <= 2 && b.length - shared <= 2;
}

// A card can split one name between its heading and the line beside it:
// "10 GB" with "Family Bronze" is "Family Bronze 10 GB". The declaration must
// start with the whole line and take every further word from the heading, and
// it must repeat every number of the heading.
function composed(name, label, heading) {
  const full = tokens(name),
    first = tokens(label),
    rest = full.slice(first.length),
    words = tokens(heading);
  return (
    first.length > 0 &&
    rest.length > 0 &&
    first.every((word, i) => word === full[i]) &&
    rest.every((word) => words.some((other) => sameWord(word, other))) &&
    words.every((word) => !measured.test(word) || rest.includes(word))
  );
}

// "Co získáte v tarifu pro rodiny" introduces the content of one offer. The
// name must close the heading in full, only its first word may be inflected.
const introduces =
  /^(?:co (?:získáte|dostanete|obsahuje|nabízí|najdete)|výhody|parametry|přehled)(?: (?:v|ve|u|k|ke|s|se))? (.+)$/u;
function described(name, heading) {
  const subject = introduces.exec(clean(heading))?.[1];
  const a = clean(name).split(" "),
    b = subject?.split(" ");
  return !!b && a.length > 1 && a.length === b.length && a.every((w, i) => sameWord(w, b[i]));
}

/** Names assembled from the parts of one card. Prices are never read here. */
export function composedNames(ctx, products, cards, nameOf) {
  const pairs = new Map(),
    owners = new Map(),
    options = new Map();
  if (products.length > 64 || cards.length > 256 || !ctx.complete("headings")) return pairs;
  for (const p of products) {
    const name = nameOf(p);
    if (typeof name !== "string" || name.length > 512 || ctx.masked(name)) continue;
    for (const card of cards) {
      const label = (card.labels ?? []).find((x) => composed(name, x, card.name));
      if (!label && !(card.prices.length && described(name, card.name))) continue;
      options.set(p, [...(options.get(p) ?? []), { card, label }]);
      owners.set(card, (owners.get(card) ?? 0) + 1);
    }
  }
  for (const [p, found] of options)
    if (found.length === 1 && owners.get(found[0].card) === 1) pairs.set(p, found[0]);
  return pairs;
}
