import { unseen } from "./visibility.js";
import { period } from "./periods.js";
import { conflict } from "./comparison.js";
import { answerOf, isHeading, within } from "./answers.js";
import { assess, outside, ownTime } from "./applicability.js";
import { parseDate, readClock } from "./dates.js";
import { calendarIn, statedValidity, undated } from "./stated-validity.js";
import { timingText } from "./validity.js";
import { endsOf, unglue } from "./sentences.js";
import { labelOf as labelSays, measuresCondition, offerText, onlyMeasures } from "./thresholds.js";
import { clean, decimal, nameKey } from "./values.js";
import { conditionIn, conditionsOfCard, restrictionIn, unreadIn } from "./restrictions.js";
import { conditionLists } from "./condition-lists.js";
import { conditionsIn, counterpart, onCard as repeated, shorten, states } from "./same-condition.js";
import { incomparable, taxOf, unitOf, withoutGift } from "./terms.js";

// What a customer sees. The price of a card is an observation of its own: it is
// read from rendered text only and never waits for an opened FAQ, structured
// data or a stated period. Comparisons with other sources are attached
// afterwards and cannot change an observed value.

const outsideContent = ["header", "footer", "menu", "navigation", "megamenu", "dialog", "search"];
const groupOf = (row) => row.occurrenceId.split(":")[0];
const compact = (text) => clean(text).replace(/\s+/gu, "");

// The amounts of a line split it into parts. A word belongs to the amount it
// stands next to, never to the amount behind another one.
const money = /[+−-]?\d[\d\s.,]*(?:[-–]\s*\d[\d\s.,]*)?\s*(?:kč|czk|€|eur|korun\p{L}*)(?!\p{L})/giu;
// `free` is the line without its conditions of use: an amount there divides nothing.
function part(line, from, length, others = [], free = line) {
  let start = 0,
    end = line.length;
  // Occurrences known to the Collector come first: "530 317 Kč" may be two.
  others = others.filter((o) => free.slice(o.index, o.index + o[0].length).trim());
  const apart = (m) =>
    others.every((o) => m.index + m[0].length <= o.index || m.index >= o.index + o[0].length);
  const spans = [...others, ...[...free.matchAll(money)].filter(apart)].sort(
    (a, b) => a.index - b.index,
  );
  for (const m of spans) {
    const stop = m.index + m[0].length;
    if (stop <= from) start = Math.max(start, stop);
    else if (m.index >= from + length) end = Math.min(end, m.index);
  }
  const before = start
    ? line.slice(start + divide(line.slice(start, from)), from)
    : line.slice(0, from);
  let after = line.slice(from + length, end);
  if (end < line.length) after = after.slice(0, divide(after) || undefined);
  // Another sentence speaks about something else, and so does a condition of use.
  const ends = endsOf(line).filter(([a]) => /[.!?;]/u.test(line[a - 1] ?? "") && line[a - 1] !== ";");
  const last = ends.filter(([a]) => a <= from).at(-1);
  const first = ends.find(([a]) => a > from + length);
  return {
    before: last && last[1] > from - before.length ? line.slice(last[1], from) : before,
    after: first && first[0] < from + length + after.length ? line.slice(from + length, first[0] - 1) : after,
  };
}
// Where the words between two amounts stop belonging to the first one:
// "317 Kč první 3 měsíce, poté 490 Kč". Without any sign they serve both.
const nextPhase =
  /(?:^|[\s,;·|(–—-])(?:a )?(?:poté|potom|pak|následně|dále|(?:od|po) (?=\d+\. (?:měsíce|roku|dne))|po (?=(?:skončení|uplynutí)))/iu;
function divide(text) {
  const next = nextPhase.exec(text);
  // "490 Kč poté 317 Kč": the word right behind an amount may describe it.
  if (next && /\p{L}/u.test(text.slice(0, next.index))) return next.index + 1;
  const stops = [...text.matchAll(/[,;·|]\s|\s(?:a|nebo|resp\.|či)\s/gu)];
  return stops.length ? stops.at(-1).index + 1 : 0;
}
const lettered = (text) => /\p{L}/u.test(text);
// "Cena platí jen při útratě nad 800 Kč." holds no price of its own.
const priced = (text) => new RegExp(money.source, "iu").test(text) && !onlyMeasures(text);

// The words around one amount: its own line and, when the line holds nothing
// but amounts, the nearest lines above and below within the same offer.
// Conditions of use say nothing about the amount and are left out, unless `whole` is set.
function wording(ctx, row, limit, nearest = false, whole = false) {
  const measured = measuresCondition(ctx, row);
  const found = { before: "", after: "", above: "", below: "", near: [], rows: [] };
  let node = row.nodeId;
  for (let depth = 0; node && depth < 7; depth++) {
    for (const text of ctx.byNode.get(node) ?? []) {
      if (typeof text.value !== "string" || text.value.length > 400) continue;
      const ref = text.priceRefs?.find((r) => r?.sourceId === row.occurrenceId);
      if (!ref || !Number.isInteger(ref.offset)) continue;
      const free = measured ? text.value : offerText(text.value, true);
      const value = whole ? text.value : free;
      const start = text.value.lastIndexOf("\n", ref.offset - 1) + 1;
      const stop = text.value.indexOf("\n", ref.offset);
      const line = value.slice(start, stop < 0 ? undefined : stop);
      // "SMS za <b>1,5 Kč</b>": the widest line shows what the amount pays for.
      const { before, after } = part(
        line,
        ref.offset - start,
        ref.raw?.length ?? 0,
        text.priceRefs
          .filter((r) => Number.isInteger(r?.offset) && typeof r.raw === "string")
          .map((r) => ({ index: r.offset - start, 0: r.raw }))
          .filter((m) => m.index >= 0 && m.index < line.length),
        free.slice(start, stop < 0 ? undefined : stop),
      );
      if (
        (lettered(before) || lettered(after)) &&
        !(nearest && found.rows.length) &&
        before.length + after.length > found.before.length + found.after.length
      ) {
        Object.assign(found, { before: before.trim(), after: after.trim() });
        found.rows.push(text);
      }
      const above = value.slice(0, start).trimEnd().split("\n").at(-1) ?? "";
      const below = stop < 0 ? "" : (value.slice(stop).trimStart().split("\n")[0] ?? "");
      // "Monthly 97 Kč, today you pay" above "1 Kč": only the last part.
      const tail = above.split(money).at(-1) ?? "";
      if (!found.above && lettered(tail)) {
        found.above = tail.trim();
        found.near.push(found.above);
        found.rows.push(text);
      }
      if (!found.below && lettered(below) && !priced(below)) {
        found.below = below.trim();
        found.near.push(found.below);
        found.rows.push(text);
      }
    }
    if (node === limit) break;
    node = ctx.raw.nodes[node]?.parentId;
  }
  return found;
}

const saving =
  /úspor|ušetř|sleva|slev[yu]|bonus|odměn|cashback|zpět|kupón|kupon|poukaz|voucher|kredit|dárek/u;
const later =
  /(?:^|[^\p{L}])(?:potom|poté|pak|následně|dále|od \d+\. (?:měsíce|roku|dne)|po (?:skončení|uplynutí))/u;
const instalment = /splát|(?:^|[^\p{L}])měsíčně za$|pro naše zákazníky/u;
const once =
  /akontac|jednorázov|plná cena|pořizovací|aktivac|zřízen|instalac|doprav|doručen|poplat|(?:teď|nyní|dnes|ihned) (?:za)?plat|při převzetí (?:za)?plat/u;
const usage =
  /(?:za|\/) ?(?:sms|mms|minut\p{L}*|min\.?|mb|gb|zpráv\p{L}*|hovor\p{L}*)(?!\p{L})|(?:^|\s)(?:sms|mms|minuta|hovory?|volání)(?: \p{L}+){0,4} (?:za|je za|od)\s*$|při použití/u;
const lowest = /(?:^|[^\p{L}])(?:od|už od|již od|už za|již za)\s*$/u;
const upTo = /(?:^|[^\p{L}])(?:až|do)\s*$/u;
const bundleWords = /(?:v|s|se|k|ve)? ?(?:balíčku |balíčkem )?o2 spolu/u;

// "od 1. února 2027", "do 31. 1. 2027". Without a year the day is unknown and
// is never completed. "od 7. měsíce" counts months of a contract, no calendar.
// The same reader serves the names of offers (stated-validity.js).
// What a text says about the time of a price, as claims for applicability.js.
// The length of a contract and a gift limit no price.
function claimsIn(text) {
  if (typeof text !== "string") return [];
  return statedValidity(text)
    .limits.filter((l) => ownTime.has(l.meaning) || outside[l.meaning])
    .map(({ meaning, intervals, problem, text: words }) => ({
      about: meaning,
      intervals,
      problem,
      stated: true,
      text: words,
    }));
}
const edges = (claims) => {
  // "Od 1. 2. už cena neplatí" begins nothing.
  const own = claims.filter((c) => ownTime.has(c.about) && c.problem !== "UNSUPPORTED_CONDITION");
  const start = own.map((c) => c.intervals[0].start).find(Boolean);
  const end = own.map((c) => c.intervals.at(-1).end).find(Boolean);
  const read = (l) => (l.problem || l.partial || !l.normalized ? "unknown" : l.normalized);
  return { ...(start ? { from: read(start) } : {}), ...(end ? { to: read(end) } : {}) };
};
// The limits of one price: { claims, from, to, state?, reason? }.
const timed = (claims, more = {}) => ({ claims, ...edges(claims), ...more });
function datesIn(text) {
  const own = claimsIn(text).filter((c) => ownTime.has(c.about));
  return own.length ? timed(own) : null;
}

// future, past, current or uncertain at the time of the snapshot in Prague.
function timeOf(ctx, limits) {
  if (!limits) return { phase: "current", reason: "ACTIVE" };
  if (limits.state) return { phase: limits.state, reason: limits.reason };
  const { state, reason } = assess(readClock(ctx.raw.time), limits.claims);
  const phase = state === "inactive" ? (reason === "NOT_STARTED" ? "future" : "past") : state;
  return { phase, reason };
}
const phase = (ctx, limits) => timeOf(ctx, limits).phase;

// Words that only describe a price. Everything else in the line is a subject of
// its own ("SMS", "data", "telefony") and makes the amount a mention.
const priceWords = new Set(
  (
    "od už již za jen pouze a i s v na se bez o cena ceny cenu platba plná běžná akční zvýhodněná " +
    "původní nová aktuální měsíčně ročně denně týdně měsíc měsíce měsíců rok roky roku let den dny dní dnů týden " +
    "první prvních prvním po dobu dph vč včetně samostatně balíčku balíčkem rámci o2 spolu tarif tarifu tarifem tarify " +
    "potom poté pak následně splátka splátky splátek akontace jednorázově jednorázová pronájmu pronájem pronájmy " +
    "licence licenci zařízení teď nyní dnes zaplatíte platíte celkem naše pro nové stávající zákazníky zákazníka " +
    "před po slevou slevě sleva platí při závazku závazkem kus ks máte nemáte když paušál paušálu platby měsíční roční denní"
  ).split(" "),
);
function foreign(text) {
  return clean(text)
    .split(/[^\p{L}\p{N}+]+/u)
    .filter((w) => w && !/^\d+$/u.test(w) && !priceWords.has(w));
}

const invitation =
  /^(?:chci|objedn|koupit|kupte|vybrat|vyber|sestav|poříd|zjist|zobraz|přej[ií]t|přejděte|více|spočít|pokračov|mám zájem)/u;
function modeOf(text) {
  const t = clean(text);
  // "Chci O2 Spolu balíček" is an invitation, not a condition of the price.
  if (!t || invitation.test(t)) return null;
  if (/samostatně|bez (?:\p{L}+ ){0,2}o2 spolu|(?:když )?nemáte tarif|před o2 spolu/u.test(t))
    return "standalone";
  if (bundleWords.test(t) || /(?:když )?máte tarif/u.test(t)) return "o2-spolu";
  return null;
}

function reading(text) {
  const t = clean(text).replace(/^[/.,]\s*(?=na )/u, "");
  const value = t ? period(t) : null;
  return value && value !== conflict ? value : null;
}

// "teď 1 Kč, pak 162 Kč měsíčně" under "Splátky": a first payment and its rate.
function inInstalments(ctx, row) {
  let node = row.nodeId;
  for (let i = 0; node && i < 7; i++) {
    for (const r of ctx.byNode.get(node) ?? []) {
      const refs = (r.priceRefs ?? []).filter((x) => Number.isInteger(x?.offset));
      const at = refs.find((x) => x.sourceId === row.occurrenceId)?.offset;
      if (typeof r.value !== "string" || at === undefined) continue;
      // Back to the last amount but one: "Splátky: teď 1 Kč, pak 162 Kč".
      const past = refs.filter((x) => x.offset < at).sort((a, b) => b.offset - a.offset)[1];
      const from = Math.max(at - 200, past ? past.offset + (past.raw?.length ?? 0) : 0);
      if (/splát/u.test(clean(r.value.slice(from, at)))) return true;
    }
    node = ctx.raw.nodes[node]?.parentId;
  }
  return false;
}
const unitRow = /^(?:sms|mms|volání|hovory?|minut\p{L}*|příchozí|odchozí)(?!\p{L})/u;

function describe(ctx, row, words, table) {
  const { offer } = row;
  const line = clean(`${words.before} # ${words.after}`);
  const before = clean(words.before) || (words.after ? "" : clean(words.above));
  const lead = clean(words.before) || clean(words.above);
  const says = labelSays(ctx, row);
  const label = clean(table?.variant ?? says);
  // "Samostatně, bonus do 31. 12.": a gift beside the terms of the price does not
  // turn the price into a saving.
  const near = [line, label].map(withoutGift).join(" | ");
  // A line with words of its own does not borrow those of the line above.
  const every = lettered(words.before + words.after)
    ? near
    : [near, clean(words.above)].join(" | ");
  const others = foreign(undated(line));
  let role = "current";
  if (measuresCondition(ctx, row)) role = "mention";
  // "300 Kč" and nothing but "Sleva platí jen s kupónem" beside it.
  else if (
    offer.role === "savings" ||
    saving.test(near.replace(/před o2 spolu slevou/gu, "")) ||
    (offer.label && !says && !lettered(line) && /(?<!\p{L})(?:slev[auy]|úspor|ušetř|bonus)/u.test(clean(offer.label)))
  )
    role = "savings";
  else if (offer.role === "regular" && offer.basis === "struck/old-price") role = "previous";
  else if (
    usage.test(line.replace(" #", "")) ||
    usage.test(line.split("#")[0]) ||
    unitRow.test(clean(table?.product))
  )
    role = "usage";
  else if (/(?:^|\s)(?:teď|nyní|dnes|pak|potom|poté)$/u.test(before) && inInstalments(ctx, row))
    role = /(?:teď|nyní|dnes)$/u.test(before) ? "one-time" : "instalment";
  else if (later.test(line) || later.test(label)) role = "following";
  // "Při převzetí zaplatíte 1 000 Kč a zbytek ve splátkách" is the down payment.
  else if (/při převzetí (?:za)?plat\p{L}*$/u.test(before)) role = "one-time";
  else if (instalment.test(line) || instalment.test(line.split("#")[0].trim())) role = "instalment";
  else if (once.test(every)) role = "one-time";
  else if (upTo.test(before)) role = "limit";
  else if (others.length) role = "mention";
  else if (offer.role === "promotional" || /akční cena|zvýhodněná cena/u.test(near))
    role = "promotional";
  return { role, from: lowest.test(before) || lowest.test(lead), others };
}

// A note such as "/ měsíc", "Na 30 dní" or "na 12 měsíců" near the amount.
function periodOf(ctx, row, words) {
  const options = [
    [row.offer.period, "offer.period"],
    [words.after, "line"],
    [words.before, "line"],
    [labelSays(ctx, row), "offer.label"],
    // "100 GB dat měsíčně" below an amount says how often the data come.
    [foreign(words.below).length ? null : words.below, "below"],
  ];
  for (const [text, via] of options) {
    const normalized = text && !ctx.masked(text) ? reading(text) : null;
    if (normalized) return { state: "present", text, normalized, via };
  }
  return { state: "absent", text: null, normalized: null };
}

function variantOf(ctx, row, words, table) {
  const label = labelSays(ctx, row);
  const tax = taxOf(words.after, words.before, label, table?.variant, words.below);
  const options = [
    table?.variant,
    label,
    words.after,
    words.before,
    // A label of its own box leaves nothing to the neighbours. The line that
    // shares the smaller box comes first.
    ...(label ? [] : words.near),
  ];
  for (const text of options) {
    if (!text || ctx.masked(text) || text.length > 60) continue;
    const mode = modeOf(text);
    if (mode) return { state: "present", text, mode, tax };
  }
  const text = table?.variant || label;
  return text && !ctx.masked(text) && !reading(text)
    ? { state: "present", text, mode: null, tax }
    : tax
      ? { state: "present", text: tax === "without" ? "bez DPH" : "s DPH", mode: null, tax }
      : { state: "absent", text: null, mode: null, tax };
}

// Row and column header of a table cell. The column that speaks about prices
// is the variant, the other header names the product.
const priceLike = (text) =>
  /cen[ay]|měsíčně|ročně|samostatně|spolu|úspor|slev|platba|kč/u.test(clean(text));
function tableOf(row) {
  const t = row.table;
  if (!t) return null;
  const group = [...(t.columnGroups ?? []), ...(t.rowGroups ?? [])].join(" · ") || null;
  if (!t.row || !t.column) return { product: null, variant: t.column || t.row || null, group };
  const found =
    priceLike(t.row) && !priceLike(t.column)
      ? { product: t.column, nodeId: t.columnId, variant: t.row, group }
      : { product: t.row, nodeId: t.rowId, variant: t.column, group };
  // "Co je důležité při srovnání" heads a column of advice, not an offer.
  return advice.test(clean(found.product)) ? { ...found, product: null, nodeId: null } : found;
}
const advice = /^(?:jak|proč|kde|kdy|kdo|kolik|co|na co)\s/u;

// What part of the offer an amount pays for, in the page's own words: "Licence
// od 248 Kč", "Cena pronájmu zařízení od 0 Kč", "12 940 Kč / akční cena". A
// short phrase beside the amount only; it names no product and decides nothing.
function labelOf(ctx, words) {
  for (const text of [
    words.before,
    words.after,
    lettered(words.before + words.after) ? null : words.above,
  ]) {
    const phrase = clean(text)
      .replace(/^[\s/:,–-]+|[\s/:,–-]+$/gu, "")
      .replace(/\s+(?:už |jen )?(?:od|za|jen|pouze)$/u, "");
    if (!phrase || ctx.masked(text) || /[\d.!?|·]/u.test(phrase)) continue;
    const list = phrase.split(/\s+/u);
    if (
      list.length > 4 ||
      phrase.length < 4 ||
      reading(phrase) ||
      /^(?:už|jen|za|od|teď|pak|kč)$/u.test(phrase)
    )
      continue;
    if (/(?:^|\s)(?:dph|měsíc|měsíčně|rok|ročně|den|minut\p{L}*|kus)(?:\s|$)/u.test(phrase))
      continue;
    return String(text)
      .normalize("NFKC")
      .replace(/\s+/gu, " ")
      .trim()
      .replace(/^[\s/:,–-]+|[\s/:,–-]+$/gu, "")
      .replace(/\s+(?:už |jen )?(?:od|za|jen|pouze)$/iu, "");
  }
  return null;
}

// A switch of the page ("Mám službu od O2" | "Službu zatím nemám") selects the
// variant of the offer that the page is about. Its pressed button is the answer;
// two switches or an unclear state say nothing.
function switched(ctx) {
  const pressed = [];
  for (const [id, n] of Object.entries(ctx.raw.nodes)) {
    if (!n.classes?.includes?.("d3-switcher-toggle__btn--active")) continue;
    const row = (ctx.byNode.get(id) ?? []).find((x) => typeof x.value === "string");
    if (!row || ctx.masked(row.value) || unseen(row, ctx.raw.snapshot.viewport?.width)) continue;
    if (outsideContent.some((area) => row.areas[area])) continue;
    pressed.push(row);
  }
  return pressed.length === 1 ? pressed[0] : null;
}

const priceRoles = new Set(["current", "promotional"]);

// The dates that limit one amount. They stand in its line, in its label, in the
// header of its column or in a line of dates within the smallest block that
// holds no other amount. Where the markup puts them changes nothing.
const validityWords = /(?:^|\s)(?:plat(?:í|nost|ná|né|ný)|účinn\p{L}*|nově|změna|vždy)(?=\s|$)/gu;
function limitsOf(ctx, row, words, table) {
  const own =
    datesIn(table?.variant) ??
    datesIn(table?.group) ??
    datesIn(`${words.before} # ${words.after}`) ??
    (ctx.masked(row.offer.label) ? null : datesIn(row.offer.label));
  if (own || row.table) return own;
  let node = row.nodeId;
  for (let i = 0; node && i < 6; i++) {
    for (const text of ctx.byNode.get(node) ?? []) {
      if (typeof text.value !== "string" || text.value.length > 160) continue;
      if (!text.priceRefs?.some((x) => x?.sourceId === row.occurrenceId)) continue;
      const free = offerText(text.value, true);
      if (text.priceRefs.filter((x) => !Number.isInteger(x?.offset) || free[x.offset]?.trim()).length > 1) return null;
      for (const line of text.value.split("\n")) {
        const dates = priced(line) ? null : datesIn(line);
        if (dates && !foreign(undated(line).replace(validityWords, " ")).length) return dates;
      }
    }
    if (node === row.offer.cardId) break;
    node = ctx.raw.nodes[node]?.parentId;
  }
  return null;
}

// "Ochranná fólie na míru jen za 149 Kč": a heading that names a thing and its
// price in one breath. An appeal ("Pořiďte si…") or a starting price is none.
const named = /^(?=.*\p{L})(.+?)\s*(?:[–—:,-]\s*)?(?:(?:jen|pouze) )?(?:za|[–—:-])\s*$/iu;
function headline(ctx, row, headingId) {
  let node = row.nodeId;
  for (let i = 0; node && node !== headingId && i < 5; i++) node = ctx.raw.nodes[node]?.parentId;
  if (!node || node !== headingId) return null;
  const texts = (ctx.byNode.get(node) ?? []).filter((r) => typeof r.value === "string");
  const text = texts.find((r) => r.priceRefs?.length === 1);
  const ref = text?.priceRefs[0];
  if (ref?.sourceId !== row.occurrenceId || !Number.isInteger(ref.offset)) return null;
  const rest = text.value.slice(ref.offset + (ref.raw?.length ?? 0));
  const before = text.value.slice(0, ref.offset);
  const name = named.exec(before)?.[1];
  if (!name || lettered(rest) || lowest.test(clean(before)) || /^\p{L}+te(?!\p{L})/u.test(name))
    return null;
  return name;
}

// "<s>599 Kč</s> 399 Kč" on one line of a block: the second one is reduced.
function besideStruck(ctx, item, previous) {
  let node = item.nodeId;
  for (let i = 0; node && i < 4; i++) {
    for (const r of ctx.byNode.get(node) ?? []) {
      const ids = new Set(r.priceRefs?.map((x) => x?.sourceId));
      if (ids.size === 2 && ids.has(item.sourceId) && previous.some((p) => ids.has(p.sourceId)))
        return true;
      if (ids.size > 2) return false;
    }
    node = ctx.raw.nodes[node]?.parentId;
  }
  return false;
}

// Offers without a heading of their own. "U tarifu Rychlý drát je cena…" says
// the name itself. A box that opens with the closing words of the only H1
// ("Tarif 14 GB Bronzový" and "Bronzový je vhodný…") is the offer of the page.
const ofOffer =
  /(?:^|[^\p{L}])u (?:tarifu|služby|balíčku|licence) (.{2,60}?) (?:je|činí|stojí|zaplatíte|platíte)(?!\p{L})/iu;
function pageTitle(ctx) {
  const titles = ctx.raw.headings.filter((h) => Number(h.level) === 1);
  if (titles.length !== 1 || ctx.masked(titles[0].text)) return null;
  const words = clean(titles[0].text).split(" ");
  return words.length > 1 ? { heading: titles[0], words } : null;
}
function namedByPage(ctx, row, title) {
  if (!title) return null;
  let node = row.nodeId;
  for (let i = 0; node && i < 14; i++) {
    for (const r of ctx.byNode.get(node) ?? []) {
      if (typeof r.value !== "string") continue;
      if (r.priceRefs?.length !== 1) return r.priceRefs?.length > 1 ? null : undefined;
      const start = clean(r.value.slice(0, 200))
        .replace(/^(?:tarif|služba|balíček) /u, "")
        .split(" ");
      for (let size = title.words.length; size > 1; size--) {
        const tail = title.words.slice(-size);
        if (tail.every((w, k) => w === start[k])) return title.heading;
      }
    }
    node = ctx.raw.nodes[node]?.parentId;
  }
  return null;
}

// The first box of a detail page often has no heading of its own: the only H1
// is the last heading before the price and names what the page sells. An
// appeal ("Srovnejte a vyberte") or a question names nothing.
const orderOf = (nodeId) => Number(/-n(\d+)$/u.exec(nodeId ?? "")?.[1] ?? NaN);
function underTitle(ctx, row, title, pointed) {
  if (!title || !pointed) return null;
  const { heading, words } = title;
  const at = orderOf(row.nodeId),
    top = orderOf(heading.nodeId);
  if (!(top < at) || heading.text.includes("?") || words.some((w) => /^\p{L}{3,}te$/u.test(w)))
    return null;
  const between = ctx.raw.headings.some((h) => {
    const n = orderOf(h.nodeId);
    return !Number.isFinite(n) || (n > top && n < at);
  });
  return between ? null : heading;
}

// "Výhodněji / v O2 Spolu" beside a priced variant: the card offers it without
// an amount. The words are kept, a number is never supplied from elsewhere.
function withoutAmount(ctx, list) {
  const found = [];
  const seen = new Set();
  for (const item of list) {
    if (!item.current || item.status !== "READ" || item.kind === "table" || !item.variant.mode)
      continue;
    const cardId = item.product.cardId;
    const modes = list
      .filter((x) => x.product.cardId === cardId && x.current)
      .map((x) => x.variant.mode);
    let box = null;
    for (let node = item.nodeId, i = 0; node && node !== cardId && i < 7; i++) {
      node = ctx.raw.nodes[node]?.parentId;
      const text = (ctx.byNode.get(node) ?? []).find(
        (r) => typeof r.value === "string" && r.value.length <= 160 && groupOf(r) === "visible",
      );
      const mode =
        text &&
        text.value
          .split("\n")
          .map(modeOf)
          .find((m) => m && !modes.includes(m));
      if (mode) box = { node, text, mode };
      if (box) break;
    }
    if (!box || ctx.masked(box.text.value)) continue;
    const lines = box.text.value
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const at = lines.findIndex((l) => modeOf(l) === box.mode);
    const word = lines[at - 1];
    const key = JSON.stringify([cardId, item.product.name, box.mode]);
    // Another amount or another label there belongs to somebody else.
    if (!word || priced(word) || /\d/u.test(word) || modeOf(word) || seen.has(key)) continue;
    seen.add(key);
    found.push({
      id: "w" + (found.length + 1),
      product: item.product,
      variant: { state: "present", text: lines[at], mode: box.mode },
      text: word,
      amount: null,
      reasonCode: "NO_VISIBLE_AMOUNT",
      evidenceIds: [
        ctx.evidence(groupOf(box.text), box.text, { field: "value", excerpt: box.text.value }),
      ],
      stated: [],
    });
  }
  return found;
}

// "35 Kč/min. (42,35 Kč s DPH)": two amounts for one thing in one cell or line.
// The label of one is the proof for the other, if the rate between them is a
// Czech rate of VAT.
function pairedTax(sources, list) {
  const cells = new Map();
  for (const item of list) {
    const row = sources.get(item.sourceId);
    const place = row.table?.cellId ?? row.nodeId;
    cells.set(place, [...(cells.get(place) ?? []), item]);
  }
  for (const pair of cells.values()) {
    if (pair.length !== 2 || pair[0].currency !== pair[1].currency) continue;
    if ((pair[0].unit ?? null) !== (pair[1].unit ?? null) && pair[0].unit && pair[1].unit) continue;
    const [known, ...more] = pair.filter((x) => x.variant.tax);
    if (!known || more.length) continue;
    const other = pair.find((x) => x !== known);
    const [gross, net] =
      known.variant.tax === "included"
        ? [Number(known.amount), Number(other.amount)]
        : [Number(other.amount), Number(known.amount)];
    if (![1.21, 1.12].some((rate) => Math.abs(gross / rate - net) <= Math.max(0.01, net * 0.002)))
      continue;
    other.variant.tax = known.variant.tax === "included" ? "without" : "included";
    other.variant.taxVia = "paired-amount";
    other.evidenceIds = [...new Set([...other.evidenceIds, ...known.evidenceIds])];
  }
}

// "Výhra | 2 000 000 Kč" in a table of results: one amount in a table whose
// headers never speak about a price is a fact of the article, not an offer.
function loneFacts(sources, list) {
  const tables = new Map();
  for (const item of list) {
    const t = sources.get(item.sourceId).table;
    if (t) tables.set(t.tableId, [...(tables.get(t.tableId) ?? []), [item, t]]);
  }
  for (const rows of tables.values()) {
    if (rows.length !== 1) continue;
    const [[item, t]] = rows;
    if (!item.current || !t.row || !t.column) continue;
    const heads = [t.row, t.column, ...(t.columnGroups ?? []), ...(t.rowGroups ?? [])];
    if (heads.some(priceLike) || item.period.normalized || item.unit) continue;
    item.role = "mention";
    item.current = false;
  }
}

// The label of a box and the name of the offer state only a number of licences.
// "100 GB" or "120 SMS" there describe the contents.
const licensed = (...texts) => texts.filter((t) => /licenc|uživatel/iu.test(t ?? ""));

export function observePrices(ctx) {
  const width = ctx.raw.snapshot.viewport?.width;
  const coverage = { shown: 0, notShown: {}, outsideContent: 0 };
  const list = [];
  const pageName = pageTitle(ctx);
  const chosen = switched(ctx);
  for (const row of ctx.raw.priceSources) {
    if (outsideContent.some((area) => row.areas[area])) {
      coverage.outsideContent++;
      continue;
    }
    const reason = unseen(row, width);
    if (reason) {
      coverage.notShown[reason] = (coverage.notShown[reason] ?? 0) + 1;
      continue;
    }
    coverage.shown++;
    const { offer } = row;
    const table = tableOf(row);
    const block = offer.block;
    const carded = !!offer.cardId && offer.nameStatus === "known" && !!offer.headingId;
    const limit = table ? row.table.cellId : (offer.cardId ?? block?.id);
    const words = wording(ctx, row, limit);
    const { role: told, from, others } = describe(ctx, row, words, table);
    // "Nová cena od 1. 2. 2027" is an announcement until that day comes.
    const limits = limitsOf(ctx, row, wording(ctx, row, limit, false, true), table);
    const selling = ["current", "promotional", "mention"].includes(told);
    const time = phase(ctx, limits);
    const spoken =
      selling && (time === "future" || (time === "uncertain" && limits.from))
        ? "following"
        : // "317 Kč do 1. 1. 2026" says itself that it is over.
          selling && time === "past"
          ? "previous"
          : told;
    // "349 Kč / měsíc za datovou SIM": an amount that opens its line and has its
    // period behind a slash is a price tag, whatever the rest of the line adds.
    const tag = !lettered(words.before) && /^\/\s*\p{L}/u.test(words.after);
    const said = spoken === "mention" && carded && tag ? "current" : spoken;
    const variant = variantOf(ctx, row, words, table);
    const pointed = priceRoles.has(said) && !lettered(words.before) && !!variant.mode;
    const byPage =
      table || carded || block
        ? null
        : (namedByPage(ctx, row, pageName) ?? underTitle(ctx, row, pageName, pointed));
    if (chosen && byPage && variant.state === "absent")
      Object.assign(variant, { state: "present", text: chosen.value.trim(), via: "switch" });
    const label =
      variant.state === "present" && variant.text !== "bez DPH" ? null : labelOf(ctx, words);
    const pays = unitOf(
      `${words.before} # ${words.after}`.replace(" # ", " "),
      told === "usage" ? table?.product : null,
      ...(told === "usage" ? [] : licensed(labelSays(ctx, row), table?.variant, offer.name)),
    );
    const kind = table ? "table" : carded ? "card" : block || byPage ? "block" : "text";
    const title = headline(ctx, row, carded ? offer.headingId : block?.headingId);
    const role = said === "mention" && title ? "current" : said;
    // "MMS za 5,60 Kč" in a text about calls is a price of the MMS.
    const unit =
      role === "usage" && !table && !carded
        ? /^(.*\p{L}.*?)\s+(?:je )?za\s*$/iu.exec(words.before)?.[1]
        : null;
    const stated = kind === "text" ? ofOffer.exec(words.before)?.[1] : null;
    const name = table
      ? table.product
      : (unit ??
        title ??
        (carded ? offer.name : (block?.name ?? byPage?.text ?? stated?.trim() ?? null)));
    const amount = decimal(String(row.amount).replace(/\s/gu, ""));
    const item = {
      id: "v" + (list.length + 1),
      sourceId: row.occurrenceId,
      nodeId: row.nodeId,
      kind,
      status: "READ",
      reasonCode: "VISIBLE_PRICE",
      product: {
        name,
        cardId: offer.cardId ?? block?.id ?? row.table?.tableId ?? null,
        headingId: table
          ? (table.nodeId ?? null)
          : (offer.headingId ?? block?.headingId ?? byPage?.nodeId ?? null),
      },
      variant,
      ...(label && !["mention", "savings", "limit"].includes(role) ? { label } : {}),
      amount,
      ...(row.kind === "range" ? { endAmount: decimal(row.endAmount) } : {}),
      currency: row.currency,
      from,
      role,
      // An answer in the FAQ speaks about a price, it does not offer one.
      current: priceRoles.has(role) && kind !== "text" && !row.areas.faq,
      ...(row.areas.faq ? { origin: "faq" } : {}),
      ...(limits ? { validity: edges(limits.claims) } : {}),
      // "Cena platí od února 2027" leaves the amount of the card as it is, but no
      // other source can be held against it.
      ...(selling && time !== "current" ? { phase: time } : {}),
      period: periodOf(ctx, row, words),
      ...(pays ? { unit: pays } : {}),
      boxId: offer.boxId ?? null,
      previousId: offer.previousId ?? null,
      visibility: row.visibility.viewport ? "in-viewport" : "reachable-by-scrolling",
      evidenceIds: [
        ctx.evidence("priceSources", row, { field: "amount", excerpt: row.raw }),
        ...words.rows.map((r) => ctx.evidence(groupOf(r), r, { field: "value", excerpt: r.value })),
      ],
      comparisons: [],
    };
    const heading = item.product.headingId && ctx.byNode.get(item.product.headingId);
    if (heading?.[0]) {
      const h = heading[0];
      item.product.evidenceId = ctx.evidence(groupOf(h), h, {
        field: groupOf(h) === "headings" ? "text" : "value",
        excerpt: h.text ?? h.value,
      });
    }
    // The amount was seen, the reference to its product leads nowhere.
    const lost = ctx.broken?.get(row.occurrenceId);
    if (lost) {
      item.product = { name: null, cardId: null, headingId: null };
      item.variant = { state: "absent", text: null, mode: null, tax: null };
    }
    if (ctx.masked(row.raw) || amount === null || row.amountStatus === "ambiguous") {
      item.status = "UNKNOWN";
      item.reasonCode = ctx.masked(row.raw) ? "MASKED_AMOUNT" : "AMBIGUOUS_AMOUNT";
    } else if (lost) {
      item.status = "UNASSIGNED";
      item.reasonCode = "INVALID_REFERENCE";
    } else if (!name || ctx.masked(name)) {
      item.status = "UNASSIGNED";
      item.reasonCode = name ? "MASKED_PRODUCT" : "MISSING_PRODUCT_NAME";
    }
    if (others.length && ["mention", "one-time", "usage"].includes(role))
      item.subject = others.slice(0, 12).join(" ");
    list.push(item);
  }
  const struck = list.filter((x) => x.role === "previous");
  for (const item of list)
    if (
      item.role === "current" &&
      ["card", "block"].includes(item.kind) &&
      besideStruck(ctx, item, struck)
    )
      item.role = "promotional";
  // Where one offer is paid in instalments, its other monthly amount is one too
  // ("pro naše zákazníky"). A sum of savings is not an offer.
  const parts = new Set(
    list.filter((x) => x.role === "instalment" && x.product.cardId).map((x) => x.product.cardId),
  );
  for (const item of list) {
    if (!item.current) continue;
    if (parts.has(item.product.cardId) && item.period.normalized === "billing:1M")
      item.role = "instalment";
    else if (saving.test(clean(item.product.name))) item.role = "mention";
    else continue;
    item.current = false;
  }
  const sources = new Map(ctx.raw.priceSources.map((row) => [row.occurrenceId, row]));
  pairedTax(sources, list);
  loneFacts(sources, list);
  // Several current prices of one product need words that tell them apart.
  const groups = new Map();
  for (const item of list) {
    if (!item.current || item.status !== "READ") continue;
    const key = JSON.stringify([
      item.product.headingId ?? item.product.name,
      item.variant.text && clean(item.variant.text),
      item.variant.tax,
      item.period.normalized,
      item.boxId && item.role === "promotional" ? item.boxId : null,
    ]);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  for (const group of groups.values()) {
    const sums = new Set(group.map((x) => x.amount + x.currency));
    if (sums.size > 1)
      for (const item of group) {
        item.status = "UNASSIGNED";
        item.reasonCode = "SEVERAL_PRICES_WITHOUT_VARIANT";
      }
  }
  ctx.observed = new Map(list.map((x) => [x.sourceId, x]));
  ctx.report.visiblePrices = list;
  ctx.report.visibleWithoutAmount = withoutAmount(ctx, list);
  ctx.report.visibleCoverage = coverage;
  return list;
}

// "Komfort – 199 Kč / měsíčně" and rows of a current price table, opened or
// not. They only confirm or contradict the card, never replace it.
// "Tarify se slevou O2 Spolu:" introduces every line below it, up to the next
// introduction. Without one, the variant of a statement stays as written.
function introduced(ctx, row) {
  const place = answerOf(ctx, row);
  for (let i = (place?.at ?? 0) - 1; i >= 0; i--) {
    const { text } = place.lines[i];
    if (/:$/u.test(text) && !priced(text)) return modeOf(text);
    if (/\?$/u.test(text)) return null;
  }
  return null;
}

// "Pouze pro studenty:" restricts the prices below it in the same way.
function restrictionAbove(ctx, row) {
  const place = answerOf(ctx, row);
  for (let i = (place?.at ?? 0) - 1; i >= 0; i--) {
    const { text } = place.lines[i];
    if (/:$/u.test(text) && !priced(text)) return conditionIn(undated(text));
    if (/\?$/u.test(text)) return null;
  }
  return null;
}

// "Fjord – 611 Kč měsíčně. Platí jen s kódem.": the sentences next to an amount in
// its paragraph are about it. A paragraph of its own above or below a list without
// a blank of other prices is about the whole list.
function around(ctx, row) {
  const place = answerOf(ctx, row);
  if (!place) return [];
  const { lines, at } = place;
  const inTable = (l) => row.table && within(ctx, l.nodeId, row.table.tableId);
  // "Platí jen při útratě nad 500 Kč" has an amount and is a condition all the same.
  const selling = (l) => priced(unglue(l.text));
  const same = (l) => l.nodeId === lines[at].nodeId;
  const apart = new Set(lines.filter(selling).map((l) => l.nodeId));
  const found = [];
  for (const step of [-1, 1]) {
    let own = true, // still in the paragraph of the amount
      prices = true; // still among the prices of one list
    for (let i = at + step; i >= 0 && i < lines.length; i += step) {
      const line = lines[i];
      own &&= same(line);
      // "Cena platí jen při odběru:" and its list are one condition of this price.
      const list = conditionLists(ctx).find((l) => (l.leadNode === line.nodeId && line.text.replace(/\s+/gu, " ") === l.lead) || l.items.some((x) => x.nodeId === line.nodeId));
      if (list) {
        if (!found.includes(list.text)) found.push(list.text);
        own = false;
        continue;
      }
      if (selling(line) || inTable(line)) {
        own = false;
        if (!prices) break;
        continue;
      }
      if (/\?$/u.test(line.text) || (step > 0 && !own && isHeading(ctx, line))) break;
      // It stands in the paragraph of another price.
      if (!own && apart.has(line.nodeId) && !same(line)) continue;
      if (!own) prices = false;
      found.push(unglue(line.text));
      // A heading begins the part of the answer that the list stands in.
      if (isHeading(ctx, line) && !own) break;
    }
  }
  return found;
}

const present = /(?:^|[^\p{L}])(?:stávající|současn\p{L}+|aktuáln\p{L}+|nyní|dnes|teď)(?!\p{L})/iu;
const bygone = /(?:^|[^\p{L}])(?:původní|minul\p{L}+|předchozí|dřívější|dříve)(?!\p{L})/iu;

// "Od 1. 3. 2027 se ceny změní" below a list ends its prices, "Cena platí od
// 1. 3. 2027" says when they begin.
const change =
  /(?<!\p{L})(?:změn|zdraž|zvýš|zlevn|sníž|uprav|měn(?:í|it)|mění|nov(?:á|é|ý|ou))\p{L}*/iu;
const fresh = /(?<!\p{L})(?:nov(?:ě|á|é|ý|ou)|budouc\p{L}*|poté|následně)(?!\p{L})/iu;
const meanwhile = /(?<!\p{L})(?:do té (?:doby|chvíle)|mezitím|předtím|dosud)(?!\p{L})/iu;
const unproven = { state: "uncertain", reason: "UNPROVEN_SCOPE", claims: [] };
const dayBefore = (limit) => {
  const day = limit && !limit.problem && !limit.partial && limit.day && limit.ms - 864e5;
  return day ? parseDate(new Date(day).toISOString().slice(0, 10)) : null;
};
const dayAfter = (limit) => {
  const day = limit && !limit.problem && !limit.partial && limit.day && limit.ms + 864e5;
  return day ? parseDate(new Date(day).toISOString().slice(0, 10)) : null;
};
// "Od 1. 4. 2027 měníme ceny.": the only day of a sentence about a change.
function changeIn(text) {
  const [claim, ...more] = claimsIn(text).filter((c) => ownTime.has(c.about));
  const start =
    !more.length && !claim?.problem && claim?.intervals.length === 1 && claim.intervals[0];
  return start && start.start && !start.end && change.test(text) ? start.start : null;
}
const until = (start) =>
  timed([
    {
      about: "price",
      intervals: [{ end: { ...dayBefore(start), text: start.text } }],
      problem: dayBefore(start) ? undefined : (start.problem ?? "UNREADABLE_DATE"),
      stated: true,
      text: start.text,
    },
  ]);

// The time that the paragraphs around a price give it. The nearest statement
// above a list or a table counts for that list. A line with an amount of its own
// keeps its date to itself, and an earlier question speaks about something else.
// A statement whose list cannot be told is reported and decides nothing.
function surrounding(ctx, row) {
  const place = answerOf(ctx, row);
  if (!place) return null;
  const { lines } = place;
  let { at } = place;
  if (row.table) {
    const first = lines.findIndex((l) => within(ctx, l.nodeId, row.table.tableId));
    if (first >= 0) at = first;
  }
  const own = [],
    others = [];
  const result = (extra = []) => {
    const claims = [...own, ...others, ...extra];
    return claims.length ? timed(claims) : null;
  };
  let heading = null,
    crossed = false;
  for (let i = at - 1; i >= 0; i--) {
    const line = lines[i];
    const question = /\?$/u.test(line.text);
    if (priced(line.text)) {
      // The prices above belong to an earlier list.
      if (own.length) break;
      if (heading) crossed = true;
      if (question) break;
      continue;
    }
    const claims = claimsIn(line.text);
    const about = claims.filter((c) => ownTime.has(c.about));
    if (!own.length) {
      if (about.length) {
        // "Od 1. 2.: Komfort – 249 Kč. Ostatní tarify: Maxi – 675 Kč": nobody says
        // whether the date still counts below the second heading.
        const next = crossed && fresh.test(heading.text) && changeIn(line.text);
        if ((crossed && !next) || meanwhile.test(line.text)) return unproven;
        own.push(...about);
      } else if (
        !crossed &&
        isHeading(ctx, line) &&
        (present.test(line.text) || bygone.test(line.text))
      ) {
        // "Od 1. 4. měníme ceny. Původní cena: …" still applies until that day.
        const day = changeAbove(lines, i);
        if (day) return until(day);
        return bygone.test(line.text) ? { state: "past", claims: [] } : result();
      } else if (!question && isHeading(ctx, line) && !modeOf(line.text)) heading ??= line;
      if (!crossed) others.push(...claims.filter((c) => !ownTime.has(c.about)));
    } else if (!question) {
      // Two lines above one list complete each other: a beginning and an end.
      const has = (side) => own.some((c) => c.intervals.some((x) => x[side]));
      for (const c of about) {
        if (c.problem ? !has("start") : c.intervals.length === 1) {
          const [x] = c.intervals;
          const missing = ["start", "end"].every((side) => !x[side] || !has(side));
          const fits = assess(readClock(ctx.raw.time), [...own, c]);
          if (c.problem || (missing && fits.reason !== "CONFLICTING_VALIDITY")) own.push(c);
        }
      }
      others.push(...claims.filter((c) => !ownTime.has(c.about)));
    }
    if (question) break;
  }
  if (own.length) return result();
  return below(ctx, lines, at, row, result);
}
function changeAbove(lines, at) {
  for (let i = at - 1; i >= 0 && !priced(lines[i].text); i--) {
    const day = changeIn(lines[i].text);
    if (day) return day;
    if (/\?$/u.test(lines[i].text)) break;
  }
  return null;
}
// Without any statement above, the one right below the list may limit it.
function below(ctx, lines, at, row, result) {
  let i = at + 1;
  while (
    i < lines.length &&
    (priced(lines[i].text) || (row.table && within(ctx, lines[i].nodeId, row.table.tableId)))
  )
    i++;
  const found = [];
  for (; i < lines.length; i++) {
    const { text } = lines[i];
    if (priced(text) || /[?:]$/u.test(text) || isHeading(ctx, lines[i])) break;
    found.push(...claimsIn(text).map((c) => ({ ...c, line: text })));
  }
  const about = found.filter((c) => ownTime.has(c.about));
  const next = i < lines.length && priced(lines[i].text);
  if (about.length) {
    const start = about.length === 1 && !about[0].intervals[0].end && about[0].intervals[0].start;
    if (start && change.test(about[0].line)) return next ? result() : until(start);
    if (next) return unproven;
  }
  return result(next ? [] : found.map(({ line, ...c }) => c));
}

function columnOf(ctx, row, tables) {
  const { tableId, column } = row.table;
  if (!tables.has(tableId)) {
    const columns = new Set(
      ctx.raw.priceSources.filter((x) => x.table?.tableId === tableId).map((x) => x.table.column),
    );
    const starts = [...columns]
      .map((c) => datesIn(c)?.claims.find((x) => x.intervals[0].start))
      .map((c) => c?.intervals[0].start)
      .filter(Boolean);
    tables.set(tableId, {
      starts,
      // An old and a new price side by side, without a date in either header.
      paired:
        !starts.length &&
        columns.size === 2 &&
        [...columns].some((c) => fresh.test(c ?? "")) &&
        [...columns].some((c) => present.test(c ?? "") || bygone.test(c ?? "")),
      mixed: starts.length > 0 || [...columns].some((c) => present.test(c ?? "")),
    });
  }
  const table = tables.get(tableId);
  const text = clean(undated(column)).trim();
  if (!/^(?:\p{L}+ )?(?:cen[ay]|samostatně|(?:s|v) o2 spolu)(?: |$)/u.test(text)) return null;
  const mode = modeOf(text);
  const around = surrounding(ctx, row);
  // "Stávající cena | Nová cena" below "Od 1. 4. 2027 měníme ceny."
  const starts = around?.claims?.length === 1 && around.claims[0].intervals;
  const day =
    starts?.length === 1 && !starts[0].end && !around.claims[0].problem && starts[0].start;
  if (bygone.test(text))
    return { mode, limits: day && table.paired ? until(day) : { state: "past", claims: [] } };
  const own = datesIn(column);
  if (own) return { mode, limits: own };
  if (present.test(text))
    return {
      mode,
      limits:
        table.starts.length === 1
          ? until(table.starts[0])
          : day && table.paired
            ? until(day)
            : null,
    };
  // "Cena v O2 Spolu" next to an old and a new price: which one is unsaid.
  if (table.mixed || /^nová/u.test(text)) {
    const own = table.paired ? fresh.test(text) && day : !table.mixed;
    return { mode, limits: (own && around) || unproven };
  }
  return { mode, limits: around };
}

const adverbs = /(?:^|\s)(?:aktuálně|nyní|nově|dnes|teď|už|již|bude|je)(?=\s|$)/giu;
function nameIn(before) {
  const text = undated(before)
    .replace(/\(\s*\)/gu, " ")
    .replace(adverbs, " ")
    .replace(/\s+/gu, " ")
    .trim();
  return (/^(?:tarif )?(.{2,80}?)\s*(?:[–—:-]\s*)?(?:[–—:-]|stojí|stát|za)$/iu.exec(text) ??
    /^(?:stojí|stát) (?:tarif )?(.{2,80}?)$/iu.exec(text) ??
    /^cena tarifu (.{2,80}?)(?: činí)?$/iu.exec(text))?.[1];
}

// The same terms as a visible price has, read from a statement.
function statedTerms(ctx, row, place, words = wording(ctx, row, row.table?.cellId ?? null, true), whole = wording(ctx, row, row.table?.cellId ?? null, true, true)) {
  const said = `${whole.before} # ${whole.after}`;
  const line = `${words.before} # ${words.after}`;
  const own = periodOf(ctx, row, { ...words, below: "" });
  const column = row.table && !lettered(line) ? reading(undated(row.table.column)) : null;
  const text = clean(line);
  return {
    tax: taxOf(place, row.table?.column),
    unit: unitOf(line.replace(" # ", " "), row.table?.row, ...licensed(row.table?.column)),
    role: once.test(text) ? "one-time" : "current",
    period: column ? { state: "present", normalized: column } : own,
    from: lowest.test(clean(words.before)),
    restriction:
      restrictionIn(said) ??
      // The words behind the amount belong to it, whatever they are about.
      unreadIn(undated(whole.after), "", true) ??
      restrictionAbove(ctx, row),
    beside: around(ctx, row),
    line: said,
  };
}

// The line of an answer ends where the next one begins, also in a folded answer.
function ownLine(ctx, row, words, whole = false) {
  const place = answerOf(ctx, row);
  const line = place?.lines[place.at];
  if (!line) return words;
  const { value, priceRefs } = line.row;
  const refs = priceRefs.filter((r) => Number.isInteger(r?.offset) && typeof r.raw === "string");
  const own = refs.find((r) => r.sourceId === row.occurrenceId);
  if (!own) return words;
  const free = offerText(value.slice(line.from, line.to), true);
  const { before, after } = part(
    whole ? value.slice(line.from, line.to) : free,
    own.offset - line.from,
    own.raw.length,
    refs
      .filter((r) => r.offset >= line.from && r.offset < line.to)
      .map((r) => ({ index: r.offset - line.from, 0: r.raw })),
    free,
  );
  return { ...words, before: before.trim(), after: after.trim() };
}
// "Fjord – 611 Kč měsíčně, od 1. 4. 2027 640 Kč měsíčně": one product, two
// prices, and the second one begins where the first one ends. Any other word
// between them starts a statement of its own.
const predicate =
  /(?<!\p{L})(?:nově )?(?:bude|budou|začne|je|zaplatíte|platíte|vychází)?(?: (?:cena|stát|činit))?(?!\p{L})|(?<!\p{L})(?:stojí|činí|cena)(?!\p{L})/giu;
function gapInLine(ctx, row, other) {
  const place = answerOf(ctx, row);
  const line = place?.lines[place.at];
  const at = (x) => line?.row.priceRefs.find((r) => r?.sourceId === x.occurrenceId);
  const [a, b] = [at(row), at(other)];
  if (!a || !b || b.offset >= line.to || b.offset <= a.offset || typeof a.raw !== "string")
    return null;
  const text = line.row.value.slice(a.offset + a.raw.length, b.offset);
  const rest = undated(text).replace(predicate, " ");
  return foreign(rest).length || priced(text) ? null : text;
}
function nextPhaseIn(ctx, row) {
  const place = answerOf(ctx, row);
  const refs = (place?.lines[place.at].row.priceRefs ?? [])
    .filter((r) => Number.isInteger(r?.offset))
    .sort((a, b) => a.offset - b.offset);
  const next = refs[refs.findIndex((r) => r.sourceId === row.occurrenceId) + 1];
  const text = next && gapInLine(ctx, row, { occurrenceId: next.sourceId });
  const [claim, ...more] = text ? claimsIn(text).filter((c) => ownTime.has(c.about)) : [];
  if (!claim || more.length || claim.intervals.length !== 1 || claim.intervals[0].end) return null;
  return claim.intervals[0].start ?? null;
}
function phaseBefore(ctx, last, row) {
  const text = gapInLine(ctx, last.row, row);
  if (text === null) return null;
  if (claimsIn(text).some((c) => c.intervals[0].start)) return last;
  // "… do 31. 3. 2027, poté 640 Kč": the day after the end of the first price.
  const end = later.test(clean(text)) && last.limits?.claims?.[0]?.intervals.at(-1).end;
  const start = dayAfter(end);
  return start
    ? {
        ...last,
        start: {
          about: "price",
          intervals: [{ start: { ...start, text: end.text } }],
          stated: true,
          text: end.text,
        },
      }
    : null;
}
const joinLimits = (own, around) =>
  !own.length ? around : around?.state ? around : timed([...own, ...(around?.claims ?? [])]);

function statements(ctx) {
  const found = [];
  const tables = new Map();
  let last = null;
  for (const row of ctx.raw.priceSources) {
    if (!row.areas.faq || measuresCondition(ctx, row) || row.amountStatus === "ambiguous" || row.kind === "range") continue;
    const add = (name, mode, limits, place, words, whole) =>
      found.push({
        ...statedTerms(ctx, row, place, words, whole),
        name,
        mode,
        row,
        limits,
        ...timeOf(ctx, limits),
        place,
        open: !unseen(row, ctx.raw.snapshot.viewport?.width),
        evidence: () => [ctx.evidence("priceSources", row, { field: "amount", excerpt: row.raw })],
      });
    if (row.table) {
      const column = row.table.row && columnOf(ctx, row, tables);
      if (column) add(row.table.row, column.mode, column.limits, row.table.column);
      continue;
    }
    // A hidden answer is one string without line breaks. Its own paragraph is not.
    const words = ownLine(ctx, row, wording(ctx, row, null, true));
    const whole = ownLine(ctx, row, wording(ctx, row, null, true, true), true);
    const prior = last && phaseBefore(ctx, last, row);
    const name = nameIn(words.before) ?? prior?.name;
    if (!name || saving.test(clean(words.after)) || later.test(clean(undated(words.after))))
      continue;
    const line = `${whole.before} # ${whole.after}`;
    const own = claimsIn(line);
    const next = nextPhaseIn(ctx, row);
    if (next && !own.some((c) => ownTime.has(c.about))) own.push(...until(next).claims);
    if (prior?.start && !own.some((c) => ownTime.has(c.about))) own.push(prior.start);
    const limits = own.some((c) => ownTime.has(c.about))
      ? timed(own)
      : bygone.test(line)
        ? { state: "past", claims: [] }
        : joinLimits(own, present.test(line) ? null : surrounding(ctx, row));
    const mode = modeOf(words.after) ?? introduced(ctx, row);
    add(name, mode ?? prior?.mode ?? null, limits, line.replace("#", row.raw), words, whole);
    last = { row, name, mode, limits };
  }
  return found;
}

// The time of an answer in the shape that the time of an offer has.
const timingOfAnswer = (ctx, s) => ({
  state: { future: "inactive", past: "inactive" }[s.phase] ?? s.phase,
  reason: s.reason ?? (s.phase === "past" ? "EXPIRED" : "ACTIVE"),
  at: readClock(ctx.raw.time)?.normalized ?? null,
  timeZone: "Europe/Prague",
  limits: s.limits.claims.map((c) => ({
    about: c.about,
    original: c.text,
    intervals: c.intervals.map((x) => ({
      start: x.start?.normalized ?? null,
      end: x.end?.normalized ?? null,
    })),
  })),
});
const statedValue = (s) => ({
  opened: s.open,
  declared: decimal(s.row.amount),
  currency: s.row.currency,
  ...(s.limits?.from ? { validFrom: s.limits.from } : {}),
  ...(s.limits?.to ? { validTo: s.limits.to } : {}),
  place: s.place,
  sourceId: s.row.occurrenceId,
  evidenceIds: s.evidence(),
});
function gap(item, declared, currency = item.currency) {
  const value = Number(declared) - Number(item.amount);
  return currency === item.currency && declared !== null && Number.isFinite(value)
    ? { visible: item.amount, difference: Math.round(value * 100) / 100 }
    : {};
}

// The FAQ gets the same place in the report as structured data: a result with an
// ID, counted in the totals and listed in the section of the offers.
const explained = {
  PASS: "Cena uvedená v odpovědi na stránce odpovídá ceně viditelné v nabídce.",
  FAIL: "Cena uvedená v odpovědi na stránce se liší od ceny viditelné v nabídce. Platí cena z nabídky.",
  ANNOUNCED_PRICE: "Odpověď oznamuje cenu, která teprve začne platit.",
  PAST_PRICE: "Odpověď uvádí cenu, která už neplatí.",
};
function stateResult(ctx, item, group) {
  const [first] = group;
  const { status, reasonCode } = first;
  return ctx.result({
    ruleId: "PRICE.STATED",
    status: status === "INFO" ? "NOT_APPLICABLE" : status,
    severity: status === "FAIL" ? "error" : "info",
    basis: "consistency",
    subjectId: item.id,
    propertyKey: "price",
    reasonCode,
    explanation:
      first.explanation ??
      explained[reasonCode] ??
      explained[status] ??
      "Cenu v odpovědi nelze s cenou viditelnou v nabídce přímo porovnat.",
    expected: {
      state: "present",
      original: item.amount,
      normalized: item.amount,
      evidenceIds: item.evidenceIds.slice(0, 1),
    },
    actual: {
      state: "present",
      original: first.declared,
      normalized: first.declared,
      evidenceIds: group.flatMap((c) => c.evidenceIds),
    },
    context: {
      source: "faq",
      visibleId: item.id,
      sourceId: item.sourceId,
      productName: item.product.name,
      mode: item.variant.mode,
      place: first.place,
      statements: group.map((c) => c.sourceId),
      ...(first.timing ? { timing: first.timing } : {}),
      ...(first.validFrom ? { validFrom: first.validFrom } : {}),
      ...(first.validTo ? { validTo: first.validTo } : {}),
      ...(first.difference !== undefined ? { difference: first.difference } : {}),
    },
    evidenceIds: [...item.evidenceIds, ...group.flatMap((c) => c.evidenceIds)],
    sections: ["offers", "faq"],
  });
}

// Every contradiction of a visible price in one place, whatever source it comes
// from. Counted by offers, so that neither a repeated statement nor a repeated
// price adds a contradiction.
function summarize(ctx) {
  const { visiblePrices: list, results } = ctx.report;
  const byId = new Map(results.map((r) => [r.id, r]));
  const pick = (item, status) =>
    [
      ...new Set(
        item.comparisons
          .filter((c) => (c.field ?? "price") === "price" && c.status === status && c.resultId)
          .map((c) => c.resultId),
      ),
    ].filter((id) => byId.has(id));
  // An offer shown in a card and again in a table is one offer.
  const offers = new Map();
  for (const x of list) {
    const key = JSON.stringify(
      x.product.name
        ? [
            clean(x.product.name),
            x.variant.mode,
            x.variant.tax,
            x.role,
            x.amount,
            x.currency,
            x.unit,
          ]
        : x.id,
    );
    offers.set(key, [...(offers.get(key) ?? []), x]);
  }
  const contradictions = [...offers.values()]
    .map((same) => ({
      visibleIds: same.map((x) => x.id),
      resultIds: [...new Set(same.flatMap((x) => pick(x, "FAIL")))],
    }))
    .filter((x) => x.resultIds.length);
  const count = (source) =>
    contradictions.filter((x) =>
      x.resultIds.some((id) => (byId.get(id).ruleId === "PRICE.STATED") === (source === "faq")),
    ).length;
  const current = list.filter((x) => x.current);
  ctx.report.priceSummary = {
    version: "1.0",
    visible: list.length,
    current: current.length,
    read: current.filter((x) => x.status === "READ").length,
    compared: current.filter((x) => pick(x, "PASS").length || pick(x, "FAIL").length).length,
    confirmed: current.filter((x) => pick(x, "PASS").length && !pick(x, "FAIL").length).length,
    contradicted: contradictions.length,
    contradictions,
    bySource: { structured: count("structured"), faq: count("faq") },
  };
}

const listed = (e, product) => ({
  offerId: e.id,
  product: product ?? null,
  name: e.fields.name?.[0]?.value ?? null,
  price: e.fields.price?.[0]?.value ?? null,
  currency: e.fields.priceCurrency?.[0]?.value ?? null,
  evidenceIds: e.evidenceIds,
});
// Another declaration carries the name of this product. It is shown beside the
// one that could not be compared, because either may be meant.
function namesakes(report, item, offerId) {
  const name = clean(item.product.name);
  const same = report.entities.filter(
    (e) =>
      e.id !== offerId &&
      ["Offer", "AggregateOffer"].includes(e.kind) &&
      name &&
      clean(e.fields.name?.[0]?.value).split(/ [–—-] /u)[0] === name,
  );
  return same.length ? { candidates: same.slice(0, 16).map((e) => listed(e)) } : {};
}

// Declared offers that no card could be paired with. They are listed next to
// a price without a counterpart to be looked up, in the order of the page and
// whatever they cost. None of them is suggested as the right one.
function unassigned(report) {
  const used = new Set(
    report.results
      .filter((r) => r.ruleId === "OFFER.AMOUNT" && r.context?.sourceId)
      .flatMap((r) => [r.offerId, ...(r.context.duplicates ?? [])]),
  );
  const products = new Map(
    report.relations
      .filter((r) => r.relation === "offers")
      .map((r) => [r.to, report.entities.find((e) => e.id === r.from)?.fields.name?.[0]?.value]),
  );
  return report.entities
    .filter((e) => ["Offer", "AggregateOffer"].includes(e.kind) && !used.has(e.id))
    .slice(0, 16)
    .map((e) => listed(e, products.get(e.id)));
}

export function comparePrices(ctx, cards) {
  const { report } = ctx;
  try {
    compareAll(ctx, cards);
  } finally {
    if (report.visiblePrices) summarize(ctx);
  }
}
function linkedOnly(report, rows) {
  const ids = new Set(rows.map((r) => r.offerId));
  const amount = report.results.find((r) => r.ruleId === "OFFER.AMOUNT" && ids.has(r.offerId) && r.explanation);
  return { explanation: amount?.explanation ?? "Nabídka v datech stránky je, ale nelze doložit, že její cena patří k ceně na kartě." };
}
// The source may state no condition, another one, or the same one that could not be assigned.
function explainUnmet(found) {
  if (!found) return {};
  const [here, there] = found.by === "card" ? ["Karta", "odpověď"] : ["Odpověď", "karta"];
  const said = `${here} uvádí cenu jen za podmínky („${shorten(found.wanted)}“), ${there} `;
  const { kind, words } = found.opposite;
  return {
    explanation:
      said +
      (kind === "other" ? `uvádí jinou („${shorten(words)}“).` : kind === "unassigned" ? "ji uvádí také, ale AXO ji nedokázalo ke stejné ceně jistě přiřadit." : "ji neuvádí."),
  };
}
function compareAll(ctx, cards) {
  const { report } = ctx;
  if (!report.visiblePrices?.length) return;
  const declared = new Map();
  for (const r of report.results) {
    if (!r.ruleId.startsWith("OFFER.") || !r.offerId || !r.context?.sourceId) continue;
    declared.set(r.context.sourceId, [...(declared.get(r.context.sourceId) ?? []), r]);
  }
  const names = new Map();
  for (const card of cards)
    names.set(card.headingId ?? card.nodeId, [
      card.name,
      ...(card.labels ?? []),
      ...(card.product?.fields.name ?? []).map((x) => x.value),
    ]);
  const faq = statements(ctx);
  const keysOf = (item) =>
    new Set(
      [item.product.name, ...(names.get(item.product.headingId) ?? [])]
        .filter((x) => typeof x === "string")
        .map(nameKey),
    );
  for (const entry of report.visibleWithoutAmount) {
    const keys = keysOf(entry);
    for (const s of faq)
      if (keys.has(nameKey(s.name)) && s.mode === entry.variant.mode)
        entry.stated.push({ source: "faq", reasonCode: "NO_VISIBLE_AMOUNT", ...statedValue(s) });
  }
  const open = unassigned(report);
  const anyDeclaration = report.entities.some((e) => ["Offer", "AggregateOffer"].includes(e.kind));
  for (const item of report.visiblePrices) {
    const rows = declared.get(item.sourceId) ?? [];
    const held = rows.some((r) => r.propertyKey === "price");
    if (rows.length)
      for (const r of rows)
        item.comparisons.push({
          source: "structured",
          field: r.propertyKey,
          status: r.status,
          reasonCode: r.reasonCode,
          resultId: r.id,
          offerId: r.offerId,
          declared: r.actual?.normalized ?? null,
          ...(r.propertyKey === "price" && r.status === "UNKNOWN"
            ? { explanation: r.explanation, ...namesakes(report, item, r.offerId) }
            : {}),
          ...(r.propertyKey === "price" && r.context.timing ? { timing: r.context.timing } : {}),
          ...(r.propertyKey === "price" && r.status === "FAIL"
            ? gap(item, r.actual?.normalized ?? null)
            : {}),
        });
    // An offer that was read and whose amount could not be held against the card is there all
    // the same. Nobody may say that the page declares none.
    if (!held && item.current)
      item.comparisons.push({
        source: "structured",
        status: "UNKNOWN",
        reasonCode: anyDeclaration ? "NO_CONFIRMED_COUNTERPART" : ctx.complete("blocks") ? "NO_DECLARED_OFFER" : "INCOMPLETE_SCOPE",
        ...(rows.length ? linkedOnly(report, rows) : open.length
          ? {
              explanation:
                "Žádná deklarovaná nabídka nemá s kartou společný doložený název nebo vazbu.",
              candidates: open,
            }
          : !anyDeclaration && !ctx.complete("blocks")
            ? { explanation: "Část strukturovaných dat nejde přečíst, proto nelze říct, jestli nabídku s cenou obsahují." }
            : {}),
      });
    if (!item.current || item.status !== "READ") continue;
    const keys = keysOf(item);
    const wanted = item.variant.mode === "standalone" ? null : item.variant.mode;
    const stated = faq.filter(
      (s) => keys.has(nameKey(s.name)) && (s.mode === "standalone" ? null : s.mode) === wanted,
    );
    // A condition counts on whichever side it stands, until the other side repeats it.
    const own = [...keys, item.product.name].filter(Boolean).join(" ");
    const { cardId, boxId = null } = item.product;
    const onCard = conditionsOfCard(ctx, cardId, own).filter(
      (c) => !c.boxId || !boxId || c.boxId === boxId,
    );
    const unmet = (s) => {
      const beside = s.beside.filter((t) => !changeIn(t) && conditionIn(undated(t), own));
      // The whole sentence of the amount, not only the part where its condition begins.
      const line = conditionsIn(undated(s.line).replace(" # ", " "), own);
      const rest = s.restriction && !line.some((t) => clean(t).includes(clean(s.restriction)));
      const shown = onCard.map((c) => c.text);
      const answered = [...line, ...(rest ? [s.restriction] : []), ...beside];
      const texts = (ctx.proofs.byCard.get(cardId) ?? []).filter((r) => !r.visibility?.hidden && !ctx.masked(r.value)).map((r) => r.value);
      const wanted = [...line, ...(rest ? [s.restriction] : []), ...beside].find(
        (t) => !repeated(ctx, cardId, t, own),
      );
      if (wanted) return { wanted, by: "answer", opposite: counterpart(wanted, shown, answered, texts, own) };
      const card = onCard.find(
        (c) => !states([s.line.replace(" # ", " "), ...s.beside], [], c.text, own),
      );
      return card ? { wanted: card.text, by: "card", opposite: counterpart(card.text, answered, shown, [s.line.replace(" # ", " "), ...s.beside, ...(answerOf(ctx, s.row)?.lines.map((l) => l.row.value) ?? [])], own) } : null;
    };
    // A price whose stated day has come outweighs a line without any date.
    const barred = new Map(
      stated.map((s) => [
        s,
        incomparable(
          { ...item, tax: item.variant.tax ?? "included" },
          { ...s, tax: s.tax ?? "included" },
        ) ?? (unmet(s) ? "DIFFERENT_QUALIFICATION" : null),
      ]),
    );
    const now = stated.filter((s) => !barred.get(s));
    const dated = now.filter((s) => s.limits?.from);
    const sum = (s) => compact(s.row.amount) + s.row.currency;
    const sums = new Set((dated.length ? dated : now).map(sum));
    // One statement repeated on the page is one finding with more evidence.
    const findings = new Map();
    for (const s of stated) {
      const same = decimal(s.row.amount) === item.amount && s.row.currency === item.currency;
      const bar = barred.get(s);
      const [status, reasonCode] = bar
        ? [["ANNOUNCED_PRICE", "PAST_PRICE"].includes(bar) ? "INFO" : "UNKNOWN", bar]
        : sums.size > 1 || !sums.has(sum(s))
          ? ["UNKNOWN", "CONTRADICTORY_FAQ"]
          : [same ? "PASS" : "FAIL", "STATED_PRICE"];
      const comparison = {
        source: "faq",
        field: "price",
        status,
        reasonCode,
        ...statedValue(s),
        ...(status === "FAIL" ? gap(item, decimal(s.row.amount), s.row.currency) : {}),
        ...(reasonCode === "DIFFERENT_QUALIFICATION" ? explainUnmet(unmet(s)) : {}),
        ...(reasonCode === "UNCERTAIN_VALIDITY" && timingText(s.reason)
          ? { explanation: timingText(s.reason) }
          : {}),
        ...(s.limits ? { timing: timingOfAnswer(ctx, s) } : {}),
      };
      item.comparisons.push(comparison);
      const key = JSON.stringify([sum(s), status, reasonCode, comparison.timing]);
      findings.set(key, [...(findings.get(key) ?? []), comparison]);
    }
    for (const group of findings.values()) {
      const id = stateResult(ctx, item, group);
      for (const comparison of group) comparison.resultId = id;
    }
  }
}
