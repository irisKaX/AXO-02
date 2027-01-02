import { listAround } from "./condition-lists.js";
import { sentencesOf } from "./sentences.js";

// "Cena platí jen při měsíční útratě od 800 Kč do 1 800 Kč a s kupónem VLNA-29." The
// amounts say what the customer has to spend and the coupon what one has to bring. Neither
// is what the offer costs or what somebody saves. This one reading serves the card, its
// label, an answer and a declaration, and every reader of roles, periods and limits asks it
// before it looks at a word. The condition itself is compared whole elsewhere.
const view = (text) => {
  const plain = text.replace(/[^\S\n]/gu, " ").toLowerCase();
  return plain.length === text.length ? plain : text;
};
const amount = /(?<![\p{L}\d.,])\d[\d .]*(?:,(?:\d+|[-–]))?\s*(?:kč|czk|€|eur|korun\p{L}*)(?!\p{L})/giu;

// What one spends, and how a sentence makes a condition of it.
const spending = "(?:útrat|odběr|nákup|objednáv|dobit|dobíj|vyúčtov|spotřeb|fakturac|faktur|provolán|platb|košík|hodnot|součt|celkov)\\p{L}*";
const spent = "(?:útrat|dobit|dobíj|vyúčtov|spotřeb|fakturac|provolán)\\p{L}*";
const opener = "(?:při|pokud|když|jestliže|podmínk(?:ou|a|y)|za předpokladu|v případě|od|s|se|pro)";
const verb = "(?:utrat|nakoup|provolá|dobij|objedná|odebere|odebír)\\p{L}*(?:-li)?";
const bound =
  "(?:nad|přes|pod|od|do|mezi|kolem|okolo|alespoň|aspoň|minimálně|nejméně|nejvýše|maximálně|min\\.|max\\.|než|v hodnotě|o hodnotě|ve výši|v rozmezí|v rozsahu|v částce)";
const bounds = `(?:${bound}(?: ${bound})*(?: za)?)`;
const E = (source) => new RegExp(source, "u");
const start = "(?:^|[^\\p{L}])";
const gap = "(?: [^#]*?)?";
const measured = [
  E(`${start}(?:při|pokud|když|jestliže|podmínk(?:ou|a|y)|za předpokladu|v případě|jen|pouze) ${gap}${spending}${gap} ?${bounds}$`),
  E(`${start}${opener} (?:\\p{L}+ ){0,3}?${spent}(?: (?:\\p{L}+ ){0,3}?)? ?${bounds}$`),
  // "při měsíční útratě 800 Kč": nothing stands between.
  E(`${start}${opener} (?:\\p{L}+ ){0,3}?${spent}(?: (?:měsíčně|ročně|služeb|celkem))*$`),
  E(`${start}(?:minimální|maximální|nejnižší|nejvyšší|požadovan\\p{L}+|potřebn\\p{L}+|nutn\\p{L}+) (?:\\p{L}+ ){0,2}?(?:${spent}|nákup|objednávk\\p{L}*|odběr)(?: (?:\\p{L}+ ){0,3}?)?(?:je|činí|musí být|:)?(?: ?${bounds})?$`),
  E(`${start}${spent} (?:\\p{L}+ ){0,2}?(?:musí|nesmí|je|činí|dosáhne|přesáhne|překročí|bude)(?: \\p{L}+){0,2}?(?: ${bounds})?$`),
  E(`${start}(?:pokud|když|jestliže|jen|pouze|,) (?:[^#]*? )?${verb}(?: (?:\\p{L}+ ){0,4}?)?(?:za|${bounds})?$`),
  E(`^${verb}(?: (?:\\p{L}+ ){0,4}?)?(?:za|${bounds})?$`),
];
// "Při objednávce online za 299 Kč" is a price. Only a sentence that already speaks about
// its own price, or that limits something, uses "za" for something else.
const bought = E(
  `^(?:[^#]*?(?:^| ))?(?:platí|platná|platné|platný|dostupn\\p{L}+|získáte|dostanete|jen|pouze|výhradně|podmínkou)(?: [^#]*?)? ?${opener}? ${gap}${spending}${gap} za$`,
);
// "Cena platí jen s kupónem v hodnotě 300 Kč": the worth of what one has to bring.
const carried = E(`${start}(?:platí|platn\\p{L}+|jen|pouze|výhradně|podmín\\p{L}+) (?:[^#]*? )?se? (?:\\p{L}+ ){0,3}?(?:kup[oó]n|voucher|poukaz|poukáz)\\p{L}*(?: \\S+)?(?: (?:v hodnotě|o hodnotě|ve výši|na částku|na|za))(?: (?:alespoň|aspoň|minimálně|nad|od|do))?$`);
// Between what one spends and the amount the sentence went over to its price.
const price = "(?:zaplat|platí(?!\\p{L})|platíte|stoj|stát|vyjde|činí|jinak|zůst|cen[auyě](?!\\p{L})|sazb|tarif za|získáte za|máte za|jen za|pouze za)";
const turned = E(`${start}${spending}[^#]*${start}${price}\\p{L}*`);
const turnedVerb = E(`${start}${verb}[^#]*${start}${price}\\p{L}*`);
const limiting = E(`${start}${spent} (?:\\p{L}+ ){0,2}?(?:činí|je)`);

// The next amount of one list: "za 300 Kč a 900 Kč", "500 až 900 Kč", "nad 800 Kč, ale
// nejvýše 1 800 Kč", "vyšší než 800 Kč a zároveň nižší než 1 800 Kč".
const more = `(?:(?:za|vyšší|nižší|menší|větší|${bound}) ){0,3}`;
const join = "(?:\\+|&|plus|a|až|i|do|nebo|ale|či|–|-|—|,|a zároveň|a současně|a také|a nejvýše|ale zároveň|, ale)";
const listed = E(`(?:^| )\\d[\\d .]*(?:,(?:\\d+|-|–))? ?(?:kč|czk|€|eur|korun\\p{L}*)?(?: včetně)? ?${join} ?${more}$`);
// "Při útratě nad 1 000 Kč, 583 Kč měsíčně": a comma alone may end the condition. It goes
// on only when the list does: "300 Kč, 500 Kč a 900 Kč".
const comma = E(`, ${more}$`);
const continued = E(`^\\d[\\d .]*(?:,(?:\\d+|-|–))? ?(?:kč|czk|€|eur)? ?(?:a|až|i|nebo|,|;|\\+|&|plus|či|resp\\.) ?${more}\\d`);


// A sentence that limits its offer is one condition from its opening to its end: "Cena platí jen
// při odběru dvou služeb (za 300 Kč a 900 Kč)", "… za tyto částky: 300 Kč + 900 Kč", "… internetu
// za 300 Kč bez DPH a televize za 900 Kč bez DPH". What joins the amounts does not matter. Only
// words that turn to a price, a saving or another payment end it.
const limited = E(
  `${start}(?:(?:platí|platn\\p{L}+|dostupn\\p{L}+|určen\\p{L}*|nabíz\\p{L}+|získáte|dostanete)(?: \\p{L}+){0,3}? (?:jen|pouze|výhradně)|(?:jen|pouze|výhradně),? ${opener}|podmínk(?:ou|a|y)(?: \\p{L}+){0,4}? (?:je|jsou|musí být))(?!\\p{L})[^#]*?(?:${spending}|(?<!\\p{L})(?:odeb[íe]r|utrat|utrác|nakoup|nakupuj|objedn|dobij|dobíj|provol)\\p{L}*)`,
);
const away = E(
  `${start}(?:${price}|slev|ušetř|úspor|bonus|odměn|dár|navíc|potom|pak|poplat|doplat|příplat|doprav|aktivac|instalac|poštov|zálo[hz])|(?<!\\p{L})(?:je|jsou|bude|budou)(?: \\p{L}+){0,2}$`,
);
// The amount right behind a colon or a dash is the price, unless the words announce amounts or
// the list goes on: "při odběru televize: 583 Kč" and "za tyto částky: 300 Kč a 900 Kč".
const broken = /[:;,–—-]$/u;
const announced = /(?:částk|hodnot|součt|cen(?:ách|y|ami)?|za (?:tyto|tuto|následující|celkem))[^#]{0,20}:$/u;
// Words that stay with their amount and say nothing about its role.
const local = (text) => text.replace(/ ?[([]?(?<!\p{L})(?:(?:bez|včetně|vč\.|s|i s) dph|(?:\/|za) ?měs(?:íc|\.)?(?!\p{L}))[)\]]?/gu, "");
function inCondition(before, rest) {
  const opening = limited.exec(before);
  if (!opening) return false;
  const since = before.slice(opening.index + opening[0].length);
  if (away.test(since)) return false;
  const end = since.replace(/[ ([]+$/u, "");
  if (!broken.test(end)) return true;
  // Behind another amount it is the next one of the list, or a bare price after a comma.
  if (/\d ?(?:kč|czk|€|eur|korun\p{L}*) ?[–—-]$/u.test(end)) return true;
  return announced.test(end) || continued.test(rest) || (/,$/u.test(end) && announced.test(end.slice(0, end.search(/:[^:]*$/u) + 1)));
}

/** Does an amount with this text in front of it and behind it only measure a condition? */
const wordy = (text) => local(text.replace(/\s+/gu, " ")).trim();
function measures(head, tail) {
  let before = wordy(head);
  // "při nákupu telefonu od 0 Kč": nobody has to spend nothing.
  const rest = wordy(tail);
  if (/^0(?![\d ,.]*[1-9])/u.test(rest)) return false;
  // "… online a doprava je za 99 Kč": the sentence went over to another payment.
  if (/(?:^| )(?:je|jsou|bude|budou) (?:\p{L}+ )?za$/u.test(before)) return false;
  if (inCondition(before, rest)) return true;
  // "500," may be the list or the end of the clause, "460,-" is neither.
  if (comma.test(before + " ") && !continued.test(rest)) return false;
  for (let last = null; last !== before; ) {
    last = before;
    before = before.replace(listed, "").trim();
  }
  if ((turned.test(before) && !limiting.test(before)) || turnedVerb.test(before)) return false;
  return measured.some((p) => p.test(before)) || bought.test(before) || carried.test(before);
}
// The amounts of one sentence, each with the answer.
function amountsOf(sentence) {
  const text = view(sentence);
  return [...text.matchAll(amount)].map((m) => {
    const raw = m[0].trimEnd();
    return { from: m.index, to: m.index + raw.length, measures: measures(text.slice(0, m.index), text.slice(m.index)) };
  });
}

/** Does every amount of the text only measure a condition? */
export function onlyMeasures(text) {
  const found = sentencesOf(text).flatMap((s) => amountsOf(s.text));
  return found.length > 0 && found.every((a) => a.measures);
}

// ---- what a text says about its offer, without the conditions of use

// "s kupóny VELA-44 a RAK-23", "po zadání slevového kódu LETO", "při použití voucheru": the
// customer brings it. "Kupón 300 Kč", "s kupónem v hodnotě 300 Kč" and "300 Kč na kupón" say
// what it is worth, and that is a saving.
const ticket = "(?:(?:promo|slevo)?k[oó]d|kup[oó]n|voucher|poukaz|poukáz)\\p{L}*";
const brought = E(
  `${start}((?:(?:jen|pouze|výhradně) )?(?:se?|bez|díky|proti|(?:jen|pouze) na|přes|(?:při|po|za|pro)(?: \\p{L}+)? (?:použití|uplatnění|zadání|vložení|předložení|využití|držitele|majitele)|(?:při|po) (?:použití|uplatnění|zadání|vložení|předložení|využití)) (?:\\p{L}+ ){0,3}?${ticket})`,
);
const worth = E(`^(?: \\S+)?(?: ?(?:v hodnotě|o hodnotě|ve výši|na částku|na|za|až))? ?\\d[\\d .,]*-? ?(?:kč|czk|€|eur|%)`);
const names = /^(?:[ :]*["„“'(]?(?=\S*[\d\p{Lu}])[\p{L}\d][^\s,;]*(?:,? (?:a|nebo|i|či) (?=\S*[\d\p{Lu}])[\p{L}\d][^\s,;]*)*)/u;
const conditional = E(
  `${start}(?:platí|platn\\p{L}+|dostupn\\p{L}+|určen\\p{L}*|jen|pouze|výhradně|podmín\\p{L}+|vyžad\\p{L}+|nutn\\p{L}+|lze|nelze|uplatn\\p{L}+|zadejte|vztahuje|získáte|použij\\p{L}+)(?!\\p{L})`,
);
const opened = E(`${start}((?:(?:jen|pouze) )?(?:při|pokud|když|jestliže|za předpokladu|v případě|s|se|od|minimální|útrat\\p{L}*)(?!\\p{L}))[^#]*$`);

/** The parts of a text that state a condition of use: [from, to, whole sentence?]. */
function conditionSpans(text) {
  const spans = [];
  for (const { from, text: sentence } of sentencesOf(text)) {
    const plain = view(sentence);
    const amounts = amountsOf(sentence);
    const own = amounts.filter((a) => a.measures);
    const used = brought.exec(plain);
    const at = used ? used.index + used[0].length : 0;
    // "Cena s kupónem 647 Kč" is the price, "s kupónem 300 Kč" is the coupon.
    const priced = used && /(?:^|[^\p{L}])(?:cena|zaplatíte|platíte|za|tarif)(?: \p{L}+)?$/u.test(plain.slice(0, used.index).trim()) && /^ ?\d/u.test(plain.slice(at));
    const coupon = used && (priced || own.length === amounts.length || !worth.test(plain.slice(at)));
    if (!own.length && !coupon) continue;
    // Nothing but the condition: "Cena platí jen s kupóny VELA-44 a RAK-23."
    if (own.length === amounts.length && conditional.test(plain)) {
      spans.push([from, from + sentence.length, true]);
      continue;
    }
    // "647 Kč měsíčně při útratě nad 800 Kč": only the clause.
    const last = own.at(-1);
    if (last) {
      const first = own[0];
      const back = amounts.filter((a) => !a.measures && a.to <= first.from).at(-1)?.to ?? 0;
      const clause = opened.exec(plain.slice(back, first.from));
      const begin = clause ? back + clause.index + clause[0].indexOf(clause[1]) : first.from;
      spans.push([from + begin, from + last.to, false]);
    }
    if (coupon) {
      const begin = used.index + used[0].indexOf(used[1]);
      const code = priced ? 0 : (names.exec(sentence.slice(at))?.[0].length ?? 0);
      spans.push([from + begin, from + at + code, false]);
    }
  }
  return spans;
}
const cache = new Map();
/**
 * The text without its conditions of use, for everybody who asks for the role of an amount, for
 * a period, a unit or a limit. The places stay when `keep` is set.
 */
export function offerText(text, keep = false) {
  if (typeof text !== "string" || !/k[oó]d|kup|vouch|pouk|\d/iu.test(text)) return text;
  const key = (keep ? "k" : "-") + text;
  let result = cache.get(key);
  if (result === undefined) {
    result = text;
    for (const [a, b] of conditionSpans(text).sort((x, y) => y[0] - x[0]))
      result = result.slice(0, a) + (keep ? " ".repeat(b - a) : " ") + result.slice(b);
    if (!keep) result = result.replace(/[^\S\n]{2,}/gu, " ").replace(/ (?=[.,;!?])/gu, "").replace(/(^|[.!?\n])[ .,;]+/gu, "$1 ").trim();
    if (cache.size > 20000) cache.clear();
    cache.set(key, result);
  }
  return result;
}
/** The first condition of use that a text states, in its own words, or null. */
export function useIn(text) {
  if (typeof text !== "string") return null;
  const [first] = conditionSpans(text);
  return first ? text.slice(first[0], first[1]).trim() : null;
}
/** The label of a price without the conditions of use. Two paragraphs of a label come glued
 * together ("… a RAK-23.samostatně"), the text of the page keeps them apart. */
export function labelOf(ctx, row) {
  const { label, labelId } = row.offer;
  if (typeof label !== "string") return label ?? null;
  const source = (ctx.byNode.get(labelId) ?? []).find((r) => typeof r.value === "string" && solid(r.value) === solid(label));
  return offerText(source?.value ?? label) || null;
}

/** Does the amount only measure a condition of the offer? Its place in the sentence
 * tells, whatever box the sentence stands in and whatever part the box gave it. */
export function measuresCondition(ctx, row) {
  const known = (ctx.measuring ??= new Map());
  if (known.has(row.occurrenceId)) return known.get(row.occurrenceId);
  const answer = measuredIn(ctx, row);
  known.set(row.occurrenceId, answer);
  return answer;
}
const solid = (text) => String(text ?? "").replace(/\s+/gu, "");
function measuredIn(ctx, row) {
  const inList = listAround(ctx, row.nodeId);
  if (inList) {
    const { list, item } = inList;
    const inside = item.text.replace(/\s+/gu, " ").indexOf(String(row.raw).replace(/\s+/gu, " ").trim());
    const at = item.at + Math.max(inside, 0);
    if (inside >= 0 && measures(view(list.text.slice(0, at)), view(list.text.slice(at)))) return true;
  }
  let node = row.nodeId;
  for (let depth = 0; node && depth < 6; depth++) {
    for (const text of ctx.byNode.get(node) ?? []) {
      if (typeof text.value !== "string" || text.value.length > 1200) continue;
      const refs = text.priceRefs ?? [];
      const own = refs.find((r) => r?.sourceId === row.occurrenceId);
      // "410 až <strong>870 Kč</strong>": around the emphasis the text knows only the range.
      const wider = own ? [own] : refs.filter((r) => typeof r?.raw === "string" && r.raw !== row.raw && solid(r.raw).includes(solid(row.raw)));
      const places = wider.map((r) => r.offset);
      if (!places.length || !places.every(Number.isInteger)) continue;
      const sentences = sentencesOf(text.value);
      if (places.every((at) => {
        const sentence = sentences.find((s) => s.from <= at && at < s.to);
        return sentence && measures(view(sentence.text.slice(0, at - sentence.from)), view(sentence.text.slice(at - sentence.from)));
      })) return true;
    }
    if (node === row.offer.cardId) break;
    node = ctx.raw.nodes[node]?.parentId;
  }
  return false;
}
