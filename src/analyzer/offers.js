import { applicability, setAside, startsLater, timingOf, timingReason } from "./validity.js";
import { statedValidity, withoutGifts } from "./stated-validity.js";
import { repeated } from "./repeated.js";
import { discountPairs } from "./discounts.js";
import { slotPairs } from "./slots.js";
import { compareBasis } from "./basis.js";
import { conflict } from "./comparison.js";
import { mergePeriods, period, periodRelation } from "./periods.js";
import { labelOf, measuresCondition, offerText } from "./thresholds.js";
import { clean as fold, decimal, nameKey } from "./values.js";
import { conditionIn, conditionInName, conditionsOfCard, mentioned } from "./restrictions.js";
import { conditionsIn, counterpart, onCard, shorten, states } from "./same-condition.js";
import { incomparable, sameUnit, taxOf, unitOf, withoutGift, withoutUnits } from "./terms.js";
const clean = fold;

// Inputs are already scoped to a single paired product. Price, currency, DOM
// position and declaration order never participate in identity resolution.
const dimensions = {
  amount: ["price", "Částka"],
  currency: ["priceCurrency", "Měna"],
  role: ["priceType", "Role ceny"],
  period: ["period", "Období"],
  conditions: ["conditions", "Podmínky"],
};
const distinct = (values) => [...new Set(values.filter(Boolean))];
const value = (state, evidenceIds, original = null, normalized = null) => ({
  state,
  original,
  normalized,
  evidenceIds: distinct(evidenceIds),
});
const present = (v) => v.state === "present";

// Money stays decimal. An ambiguous thousands separator is not silently stripped.
function money(x) {
  if (typeof x !== "string" && !Number.isSafeInteger(x)) return null;
  const s = fold(x).replace(/,[-–]$/, "");
  if (s.includes(" ") && !/^[+−-]?\d{1,3}(?: \d{3})+(?:[.,]\d+)?$/.test(s)) return null;
  return decimal(s.replaceAll(" ", ""));
}
function currency(x) {
  if (typeof x !== "string") return null;
  const code = x.trim().toUpperCase();
  if (code === "KČ") return "CZK";
  if (code === "€") return "EUR";
  return /^[A-Z]{3}$/.test(code) ? code : null;
}
function scalar(ctx, entries, convert, fallback) {
  if (!entries.length) return value("absent", fallback);
  const ids = entries.map((e) => e.evidenceId);
  const values = entries.map((e) => e.value);
  const original = values.length === 1 ? values[0] : values;
  if (values.some(ctx.masked)) return value("masked", ids, original);
  if (values.every((x) => x == null || !fold(x))) return value("empty", ids, original);
  const vals = [...new Set(values.map(convert))];
  if (vals.length !== 1 || vals[0] == null) return value("ambiguous", ids, original);
  return value("present", ids, original, vals[0]);
}
function range(low, high) {
  const ok = present(low) && present(high);
  const state = ok
    ? "present"
    : [low.state, high.state].includes("masked")
      ? "masked"
      : "ambiguous";
  return value(
    state,
    [...low.evidenceIds, ...high.evidenceIds],
    { low: low.original, high: high.original },
    ok ? { low: low.normalized, high: high.normalized } : null,
  );
}

function role(text) {
  const promo = /akční cena|zvýhodněná cena|\b(?:promotionalprice|saleprice)\b/.test(text);
  const regular =
    /běžná cena|standardní cena|původní cena|\b(?:strikethroughprice|regularprice)\b/.test(text);
  if (promo && regular) return conflict;
  return promo ? "promotional" : regular ? "regular" : null;
}
function conditions(text) {
  // Consume a negated occurrence before looking for positive mentions. If
  // both occur in one fragment, neither price mode can be inferred from it.
  const positive = text.replace(
    /\b(?:bez (?:balíčku |tarifu )?|mimo |(?:ne|nikoli) v )o2 spolu\b/g,
    " ",
  );
  // An unsupported negation must not become positive just because the
  // brand occurs later in the phrase.
  if (
    /(?:^|\s)(?:bez|mimo|kromě|nikoli|neplatí|není|nevyužívá|ne)(?: [^,;.!? ]+){0,5} o2 spolu\b/u.test(
      positive,
    )
  )
    return conflict;
  if (
    /\bo2 spolu\b/u.test(positive) &&
    (!/(?:^| )(?:v (?:rámci )?(?:balíčku )?|s (?:balíčkem )?|pro |ceny |zvýhodněná cena (?:na prvních \d{1,2} měsíců |od \d{1,2}\. měsíce )?)o2 spolu\b/u.test(
      positive,
    ) ||
      /(?:^| )(?:ne\p{L}+|i mimo|volitelně|mimo balíček|lze|také|případně|můžete|možnost)(?: |$)/u.test(
        positive,
      ))
  )
    return conflict;
  const bundle = /\bo2 spolu\b/.test(positive);
  const single = text !== positive || /samostatně|bez balíčku/.test(text);
  const fresh = /pro nové zákazníky/.test(text);
  const existing = /pro stávající zákazníky/.test(text);
  if ((single && bundle) || (fresh && existing)) return conflict;
  const parts = [];
  if (single || bundle) parts.push(single ? "standalone" : "o2-spolu");
  if (fresh || existing) parts.push(fresh ? "new" : "existing");
  return parts.join("+") || null;
}
function mode(values) {
  return values.conditions.normalized
    ?.split("+")
    .find((x) => x === "standalone" || x === "o2-spolu");
}
function labels(ctx, entries, read, ids) {
  const relevant = entries.filter(
    (e) => typeof e.value === "string" && (ctx.masked(e.value) || read(fold(e.value))),
  );
  return scalar(
    ctx,
    relevant,
    (x) => {
      const parsed = read(fold(x));
      return parsed === conflict ? null : parsed;
    },
    ids,
  );
}
function timeClaim(ctx, entries, initial) {
  if (!["present", "absent"].includes(initial.state)) return initial;
  const parts = present(initial) ? [initial.normalized] : [];
  const source = present(initial) ? [initial.original] : [];
  const ids = [...initial.evidenceIds];
  for (const entry of entries) {
    if (typeof entry.value !== "string") continue;
    if (ctx.masked(entry.value)) return value("masked", [...ids, entry.evidenceId], entry.value);
    const reading = period(fold(entry.value));
    if (reading) {
      parts.push(reading);
      source.push(entry.value);
      ids.push(entry.evidenceId);
    }
  }
  if (!parts.length) return initial;
  const normalized = mergePeriods(parts);
  const original = source.length === 1 ? source[0] : source;
  return normalized === conflict
    ? value("ambiguous", ids, original)
    : value("present", ids, original, normalized);
}
function htmlLabel(ctx, row, key, read) {
  const text = row.offer[key],
    node = row.offer[key + "Id"];
  const field = row.tableAxis && text ? "table." + row.tableAxis : "offer." + key;
  const ev = [ctx.evidence("priceSources", row, { field, excerpt: text })];
  if (!text) return value(node ? "empty" : "absent", ev);
  if (ctx.masked(text)) return value("masked", ev, text);
  // Two paragraphs of a label come glued together, the text of the page keeps them apart.
  const solid = (t) => fold(t).replaceAll(" ", "");
  const source = (ctx.byNode.get(node) ?? []).find(
    (r) =>
      typeof r.value === "string" &&
      solid(r.value) === solid(text) &&
      (!r.areas?.priceBox || r.areas.priceBox === row.offer.boxId) &&
      (!r.areas?.product || r.areas.product === row.offer.cardId) &&
      /^(visible|additionalTexts):/.test(r.occurrenceId) &&
      ctx.visibility(r) === "eligible",
  );
  if (!source) return value("unavailable", ev, text);
  ev.push(
    ctx.evidence(source.occurrenceId.split(":")[0], source, {
      field: "value",
      excerpt: source.value,
    }),
  );
  const normalized = read(fold(source.value));
  return normalized && normalized !== conflict
    ? value("present", ev, text, normalized)
    : value("ambiguous", ev, text);
}

// "Od <strong>199 Kč</strong>" needs its wrapper. Accept a short parent
// fragment only if it references this one price and no other price.
function nearbyText(ctx, row) {
  const cache = ctx.proofs?.nearby;
  if (cache?.has(row.occurrenceId)) return cache.get(row.occurrenceId);
  const texts = [];
  let node = row.nodeId;
  for (let depth = 0; node && depth < 3; depth++) {
    for (const text of ctx.byNode.get(node) ?? []) {
      if (typeof text.value !== "string" || !text.priceRefs?.length) continue;
      if (
        depth &&
        (text.priceRefs.length !== 1 ||
          text.value.length > 240 ||
          ctx.visibility(text) !== "eligible")
      )
        continue;
      const relation = depth ? "descendant" : "own";
      if (
        text.priceRefs.some(
          (ref) => ref?.sourceId === row.occurrenceId && ref.relation === relation,
        )
      )
        texts.push(text);
    }
    if (node === row.offer.cardId) break;
    node = ctx.raw.nodes[node]?.parentId;
  }
  cache?.set(row.occurrenceId, texts);
  return texts;
}
const notSellingPrice =
  /odměn|bonus|kredit|úspor|ušetř|příplat|doplatek|doplněk|doplňku|poplatek za aktivaci|smluvní pokut|(?:^|\s)(?:až|do) (?!\d+ ?(?:licenc|uživatel|zařízení|osob|[gm]b(?!\p{L})|sms|kanál|minut|let(?!\p{L})))(?![1-9]\d{0,2}\. měsíce|\d{1,2}\. ?\d{1,2}\. ?\d{4}(?!\d))[€+−\d-]/u;
// "Od 386 Kč" is the lowest price of an offer. Two lowest prices can be compared,
// a lowest and a fixed one cannot.
const lowerBound =
  /(?:^|\s)od (?!\d{1,2} let(?!\p{L})|[1-9]\d{0,2}\. měsíce|\d{1,2}\. ?\d{1,2}\. ?\d{4}(?!\d))(?=[€+−\d-])(\d{1,3}(?: \d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)?/gu;
// A condition of use is no price: "při útratě od 800 Kč do 1 800 Kč" starts at nothing.
const startingAt = (text) => [...fold(offerText(text)).matchAll(lowerBound)].map((m) => money(m[1] ?? "?"));
const notSelling = (text) => notSellingPrice.test(withoutGift(fold(offerText(text))));
const unfit = (text) => notSellingPrice.test(fold(offerText(text))) || startingAt(text).length > 0;
// The metadata route only supports an unconditional, single price. Test
// the same temporal grammar on both sides, including wrapper text.
export function plainPriceContext(ctx, row, metadata) {
  const texts = nearbyText(ctx, row);
  return (
    !unsafePriceContext(ctx, row, texts) &&
    !texts.some((t) => startingAt(t.value).length) &&
    !startingAt(labelOf(ctx, row)).length &&
    !period(metadata) &&
    !texts.some((t) => period(fold(t.value)))
  );
}

function unsafePriceContext(ctx, row, texts) {
  if (
    ctx.masked(row.raw) ||
    ctx.masked(row.offer.label) ||
    notSelling(labelOf(ctx, row))
  )
    return true;
  const rows = ctx.byNode.get(row.nodeId) ?? [];
  if (row.via !== "textNode" && rows.some((t) => t.containsHidden || t.containsCollapsed))
    return true;
  return texts.some((t) => ctx.masked(t.value) || notSelling(t.value));
}
const besideOld = new Set(["emphasis-with-old-price", "beside-old-price"]);
// "/ 30 dní" follows both amounts of a box. Without the slash the note limits
// the discount only.
const rate = (row) => /^\//u.test(row.offer.period ?? "");
// Amounts inside a sentence of the card ("SMS za 2 Kč") when the card has
// a price box of its own.
function incidental(ctx, row, nearby, boxed) {
  if (!boxed || row.tableAxis) return false;
  if (measuresCondition(ctx, row)) return true;
  if (row.offer.boxId || row.offer.role !== "unknown") return false;
  const words = nearby
    .filter((t) => ctx.visibility(t) === "eligible" && t.priceRefs.length === 1)
    .map((t) => clean(t.value).replace(clean(row.raw), " "));
  return (
    words.some((text) => /\p{L}{2,}/u.test(text)) &&
    !words.some((text) => /(?:^|[^\p{L}])(?:cen[auy]|samostatně|spolu)(?!\p{L})/u.test(text))
  );
}
// "Nyní na 30 dní zdarma" on a line of its own is a trial of the service. It
// does not say for how long the amount on another line is paid.
const withoutTrial = (text) =>
  String(text)
    .split("\n")
    .filter(
      (line) => !/(?:^|\s)zdarma(?:\s|$)/u.test(fold(line)) || /\d\s*(?:kč|czk)/u.test(fold(line)),
    )
    .join("\n");
// "591 Kč 462 Kč / na 12 měsíců": the only line of the box that is no amount says
// how long the reduced price lasts, whether or not the Collector named it. More
// lines about time, or a hidden or longer text, prove nothing.
function boxTerm(ctx, row) {
  const { offer } = row;
  const text = (ctx.byNode.get(offer.boxId) ?? []).find(
    (t) =>
      typeof t.value === "string" &&
      t.value.length <= 240 &&
      ctx.visibility(t) === "eligible" &&
      !ctx.masked(t.value) &&
      t.priceRefs?.some((r) => r?.sourceId === row.occurrenceId),
  );
  if (!text || text.priceRefs.length !== 2) return null;
  const terms = text.value
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !/\d\s*(?:kč|czk|€|eur)/iu.test(line) && period(fold(line)));
  if (terms.length !== 1) return null;
  if (!/^(?:sleva |cena )?(?:platí )?(?:na |po dobu )/u.test(fold(terms[0]))) return null;
  return {
    value: terms[0],
    evidenceId: ctx.evidence(text.occurrenceId.split(":")[0], text, {
      field: "value",
      excerpt: text.value,
    }),
  };
}
function htmlRecord(ctx, row, oldPrices, shared, boxed) {
  const { offer } = row;
  const evidence = (field, excerpt) => ctx.evidence("priceSources", row, { field, excerpt });
  const amountId = evidence("amount", row.raw);
  const number = (field) =>
    scalar(
      ctx,
      [{ value: row[field], evidenceId: field === "amount" ? amountId : evidence(field, row.raw) }],
      money,
      [],
    );
  let amount = number("amount");
  if (row.kind === "range") amount = range(amount, number("endAmount"));
  if (ctx.masked(row.raw) || row.amountStatus === "ambiguous")
    amount = value(ctx.masked(row.raw) ? "masked" : "ambiguous", [amountId], row.raw);
  const roleIds = [evidence("offer.role", offer.role), evidence("offer.basis", offer.basis)];
  const old = oldPrices.get(offer.previousId);
  const promo =
    offer.role === "promotional" &&
    besideOld.has(offer.basis) &&
    offer.boxId &&
    old?.offer.boxId === offer.boxId;
  if (promo)
    roleIds.push(
      evidence("offer.previousId", offer.previousId),
      ctx.evidence("priceSources", old, { field: "offer.role", excerpt: old.raw }),
    );
  const regular = offer.role === "regular" && offer.basis === "struck/old-price";
  // "S Unity můžete ušetřit 300 Kč" in the text of a card. The reading of visible
  // prices already knows that it is no price, so it is no candidate either.
  const noted =
    offer.role === "unknown" &&
    !offer.boxId &&
    ctx.observed?.get(row.occurrenceId)?.role === "savings";
  const savings = offer.role === "savings" || noted;
  const roleState =
    promo || regular || savings ? "present" : offer.role === "unknown" ? "absent" : "unavailable";
  const values = {
    amount,
    currency: scalar(
      ctx,
      [{ value: row.currency, evidenceId: evidence("currency", row.currency) }],
      currency,
      [],
    ),
    role: value(
      roleState,
      roleIds,
      offer.role,
      savings ? "savings" : roleState === "present" ? offer.role : null,
    ),
    conditions: htmlLabel(ctx, row, "label", conditions),
    period: htmlLabel(ctx, row, "period", period),
  };
  const term = promo && !offer.period ? boxTerm(ctx, row) : null;
  if (term) {
    values.period = timeClaim(ctx, [term], value("absent", values.period.evidenceIds));
    // A label that holds the term only is no unknown condition.
    if (values.conditions.state === "ambiguous" && fold(offer.label) === fold(term.value))
      values.conditions = value("absent", values.conditions.evidenceIds);
  }
  // "Bez DPH", "za 3 licence": the tax and the unit are compared on their own. They
  // are no unknown condition, as long as the declaration states the same.
  // Neither is a condition of use, which is compared whole with every source,
  // and a date, which the reader of validity has.
  const says = labelOf(ctx, row);
  const rest = withoutUnits(statedValidity(says ?? "").rest);
  const plain = !!offer.label && values.conditions.state === "ambiguous" && /^(?:(?:cena|nabídka|akce|sleva)(?: platí)?|platí)?(?: ?(?:jen|pouze|výhradně))?$/u.test(rest);
  if (plain) values.conditions = value("absent", values.conditions.evidenceIds);
  const nearby = nearbyText(ctx, row);
  const auxiliary =
    incidental(ctx, row, nearby, boxed) ||
    (nearby.some(
      (t) =>
        t.priceRefs.length === 1 &&
        ctx.visibility(t) === "eligible" &&
        !ctx.masked(t.value) &&
        /(?:za (?:sms|minutu)|při použití|přednabitý kredit|kredit (?:ve výši|v hodnotě)|(?:poukaz|voucher) za|měsíčně zpět)/u.test(
          fold(offerText(t.value)),
        ),
    ) &&
      !/(?:poukaz|voucher|kredit)/u.test(fold(offer.name)));
  const entries = nearby
    .filter(
      (t) => t.priceRefs.length === 1 && t.value.length <= 240 && ctx.visibility(t) === "eligible",
    )
    .map((t) => ({
      value: t.value,
      evidenceId: ctx.evidence(t.occurrenceId.split(":")[0], t, {
        field: "value",
        excerpt: t.value,
      }),
    }));
  if (values.conditions.state === "absent" && entries.length)
    values.conditions = labels(ctx, entries, conditions, values.conditions.evidenceIds);
  // A verified label may carry both a mode and a time restriction.
  if (present(values.conditions) && offer.label) {
    const label = values.conditions;
    values.period = timeClaim(
      ctx,
      [{ value: says ?? "", evidenceId: label.evidenceIds.at(-1) }],
      values.period,
    );
  }
  // Only ignore the common legend for the base price. Keep any local
  // billing term on that price and keep the shared evidence for inspection.
  const promoLegend =
    regular && shared.has(row) && !rate(row) && !/^billing:[^+]+$/.test(values.period.normalized);
  if (promoLegend) values.period = value("absent", values.period.evidenceIds);
  // The number of refs in aggregate text depends on whitespace between
  // inline elements. An aggregate cannot restore the promotion on its base.
  const timed = entries.map((e) => ({ ...e, value: withoutTrial(e.value) }));
  values.period = timeClaim(
    ctx,
    promoLegend ? timed.filter((e) => !fold(e.value).includes(fold(offer.period))) : timed,
    values.period,
  );
  let eligibility = ctx.visibility(row);
  const starts = [says, ...nearby.map((t) => t.value)].flatMap(startingAt);
  if (
    eligibility === "eligible" &&
    (unsafePriceContext(ctx, row, nearby) ||
      ctx.broken?.has(row.occurrenceId) ||
      roleState === "unavailable" ||
      ["unavailable", "masked", "ambiguous"].includes(values.conditions.state) ||
      ctx.masked(offer.name) ||
      offer.nameStatus !== "known")
  )
    eligibility = "unknown";
  return {
    id: row.occurrenceId,
    nodeId: row.nodeId,
    values,
    eligibility,
    savings,
    auxiliary,
    lowest: starts.length > 0,
    // The lowest price itself, not another amount mentioned beside it.
    floor: starts.length > 0 && starts.every((x) => x === amount.normalized),
    taxOnly: plain ? taxOf(says ?? "") : null,
    ids: entries.map((e) => e.evidenceId),
    context: {
      sourceId: row.occurrenceId,
      boxId: offer.boxId,
      previousId: offer.previousId,
      headingId: offer.headingId,
      cardId: offer.cardId,
      ...(row.table ? { table: row.table, tableAxis: row.tableAxis } : {}),
      mode: mode(values),
      label: offer.label,
      role: offer.role,
      basis: offer.basis,
      period: offer.period,
      ...(promoLegend ? { sharedPromotionPeriod: true } : {}),
      ...(rate(row) && shared.has(row) ? { sharedRate: true } : {}),
      raw: row.raw,
      alternatives: row.alternatives,
    },
  };
}

// A name or a description without its calendar limits. Those were read once by
// the reader of validity, and "od 1. února" is no lowest price.
const undated = (ctx, e) => {
  if (typeof e.value !== "string" || ctx.masked(e.value)) return e;
  const { rest } = statedValidity(e.value);
  return rest === e.value ? e : { ...e, value: rest };
};
const remarks = (ctx, e, prices) => {
  if (typeof e.value !== "string" || ctx.masked(e.value)) return e;
  const rest = withoutGifts(e.value, money(prices[0]?.value));
  return rest === e.value ? e : { ...e, value: rest };
};
const empty = (e) => /^(?:cena|nabídka|akce)?[ .,:]*$/u.test(fold(e.value));

// "eligibleQuantity": 5 is a price for five, whatever the name says. A quantity
// of time (MON, ANN) is an interval of payment and no count.
const timeUnit = /^(?:sec|min|hur|day|wee|mon|ann|p\d|měs|rok|den)/iu;
function structuredQuantity(offer, specs, byId) {
  const read = (e, key) => e?.fields[key]?.[0]?.value;
  for (const e of [offer, ...specs])
    for (const key of ["eligibleQuantity", "referenceQuantity"]) {
      const held = e.relations.filter((r) => r.property === key).map((r) => byId.get(r.to));
      const plain = (e.fields[key] ?? []).map((x) => ({ fields: { value: [x] } }));
      for (const q of [...held, ...plain]) {
        const unit = read(q, "unitText") ?? read(q, "unitCode") ?? "";
        if (!q || timeUnit.test(unit)) continue;
        const n = decimal(read(q, "value") ?? read(q, "minValue"));
        if (n !== null && n !== "1") return unitOf(`za ${n} ${unit}`) ?? "quantity:" + n;
      }
    }
  return null;
}

function structuredRecord(ctx, offer, byId, product) {
  // Prices that apply at another time than the snapshot were told apart before.
  const aside = setAside(ctx, offer.id);
  const links = offer.relations.filter(
    (r) => r.property === "priceSpecification" && !aside.has(r.to),
  );
  const specs = distinct(links.map((r) => byId.get(r.to)));
  const entities = [offer, ...specs];
  const ids = distinct([
    ...(offer.ownership?.evidenceIds ?? []),
    ...links.flatMap((r) => r.evidenceIds ?? [r.evidenceId]),
    ...entities.flatMap((e) => e.evidenceIds),
  ]);
  const get = (key) =>
    entities.flatMap((e) =>
      aside.has(e.id) && ["price", "priceValidUntil"].includes(key) ? [] : (e.fields[key] ?? []),
    );
  const names = get("name").map((e) => undated(ctx, e));
  const descriptions = get("description")
    .map((e) => [e, undated(ctx, e)])
    .map(([e, rest]) => [e, remarks(ctx, rest, get("price"))])
    .filter(([e, rest]) => e === rest || !empty(rest))
    .map(([, rest]) => rest);
  const read = (key, convert) => scalar(ctx, get(key), convert, ids);
  // "Data Pas 3 dny – běžná cena na 3 dny": the verified subject of the name is
  // not a statement about the price.
  const subjects = offer.ownership?.state === "present" ? offer.ownership.subjects : [];
  const subjectNames = [...(subjects ?? []), product.fields.name?.[0]?.value].filter(
    (n) => typeof n === "string",
  );
  const texts = [
    ...names.map((e) => {
      if (typeof e.value !== "string") return e;
      const cut = /\s+[–—-]\s+/u.exec(e.value);
      return cut && subjects?.includes(clean(e.value.slice(0, cut.index)))
        ? { ...e, value: e.value.slice(cut.index + cut[0].length) }
        : e;
    }),
    ...descriptions,
  ];
  const saying = (e) => (typeof e.value === "string" ? { ...e, value: offerText(e.value) } : e);
  const aggregate = offer.kind === "AggregateOffer";
  const values = {
    amount: aggregate
      ? range(read("lowPrice", money), read("highPrice", money))
      : read("price", money),
    currency: read("priceCurrency", currency),
    role: labels(ctx, [...get("priceType"), ...texts], role, ids),
    conditions: labels(ctx, texts, conditions, ids),
    period: timeClaim(ctx, texts.map(saying), value("absent", [])),
  };
  if (!values.period.evidenceIds.length) values.period.evidenceIds = ids;
  // "Běžná cena na měsíc" is charged monthly. It is no one-month discount and
  // no package of a given number of days.
  const rate = { "duration:1M": "billing:1M", "duration:12M": "billing:1Y" }[
    values.period.normalized
  ];
  if (
    rate &&
    values.role.normalized === "regular" &&
    texts.filter((e) => typeof e.value === "string" && period(fold(e.value))).length === 1 &&
    texts.some((e) =>
      /(?:^| )cena na (?:měsíc|rok)(?: (?:bez|s|vč\.?|včetně) dph)?$/u.test(fold(e.value)),
    )
  )
    values.period = { ...values.period, normalized: rate };
  const time = {};
  for (const key of [
    "billingDuration",
    "billingStart",
    "referenceQuantity",
    "validFrom",
    "validThrough",
    "priceValidUntil",
  ]) {
    const references = entities.flatMap((e) => e.relations.filter((r) => r.property === key));
    const entries = [
      ...get(key),
      ...references.map((r) => ({ value: r.to, evidenceId: r.evidenceId })),
    ];
    if (entries.length) time[key] = entries;
  }
  // Keep dates and contractual fields in context, never as a substitute
  // for the stated benefit or billing interval.
  const starts = texts.flatMap((e) => (typeof e.value === "string" ? startingAt(e.value) : []));
  const uncertain =
    (offer.ownership && offer.ownership.state !== "present") ||
    entities.some(
      (e) =>
        e.uncertain ||
        e.relations.some((r) =>
          ["price", "priceCurrency", "lowPrice", "highPrice"].includes(r.property),
        ),
    ) ||
    links.some((r) => !byId.has(r.to)) ||
    [values.conditions, values.role].some((v) => ["ambiguous", "masked"].includes(v.state)) ||
    get("priceSpecification").length > 0 ||
    specs.some((s) => !s.kind.endsWith("PriceSpecification")) ||
    texts.some(
      (e) => ctx.masked(e.value) || notSellingPrice.test(fold(offerText(e.value)).replace(addOn, "")),
    );
  return {
    id: offer.id,
    names,
    otherTerms:
      descriptions.length > 0 ||
      specs.length > 0 ||
      [
        "eligibleCustomerType",
        "eligibleRegion",
        "eligibleQuantity",
        "eligibleTransactionVolume",
        "businessFunction",
        "addOn",
      ].some((k) => get(k).length || offer.relations.some((r) => r.property === k)),
    values,
    eligibility: uncertain ? "unknown" : "eligible",
    aggregate,
    extra: texts.some((e) => typeof e.value === "string" && unfit(e.value)),
    lowest: starts.length > 0,
    floor: starts.length > 0 && starts.every((x) => x === values.amount.normalized),
    conditions: [
      ...names.map((e) => conditionInName(e.value, subjectNames.join(" ")) && e.value),
      ...descriptions.flatMap((e) =>
        conditionsIn(e.value, [...names, ...subjectNames].map((n) => n.value ?? n).join(" ")),
      ),
    ].filter(Boolean),
    quantity: structuredQuantity(offer, specs, byId),
    addOn: texts
      .map((e) => (typeof e.value === "string" ? addOn.exec(fold(e.value))?.[1] : null))
      .find(Boolean),
    texts,
    ids,
    context: {
      offerId: offer.id,
      specificationIds: specs.map((s) => s.id),
      time,
      ownership: offer.ownership,
    },
  };
}

// Normal projections keep an absent label as a wildcard. Joint proofs below
// require a complete local group and independently verified context.
const axes = ["role", "conditions", "period"];
function phasePairs(ctx, html, sd) {
  // Limited introductory discount explicitly linked to its base in one
  // box. The next phase is an inference, never proof of a declared date.
  if (
    html.length !== 2 ||
    sd.length !== 2 ||
    !["blocks", "priceSources", "visible", "additionalTexts"].every(ctx.complete) ||
    [...html, ...sd].some((r) => r.eligibility !== "eligible" || r.otherTerms || r.aggregate)
  )
    return;
  const base = html.find((r) => r.context.sharedPromotionPeriod);
  const intro = html.find((r) => r.context.role === "promotional");
  if (
    !base ||
    !intro ||
    intro.context.previousId !== base.nodeId ||
    !base.context.boxId ||
    base.context.boxId !== intro.context.boxId ||
    base.values.period.state !== "absent" ||
    !/^sleva (?:platí )?na prvn/u.test(fold(intro.context.period)) ||
    html.some((r) => r.values.conditions.normalized !== "standalone")
  )
    return;
  const term = intro.values.period.normalized;
  const months = /^intro:(\d+)M$/u.exec(term);
  if (
    !months ||
    sd.some(
      (d) =>
        d.values.conditions.state !== "absent" ||
        d.values.role.normalized !== "regular" ||
        Object.keys(d.context.time).length,
    )
  )
    return;
  const first = sd.find((d) => d.values.period.normalized === term);
  const next = sd.find(
    (d) => d.values.period.normalized === "from:" + (Number(months[1]) + 1) + "M",
  );
  if (!first || !next) return;
  return {
    matches: new Map([
      [first, intro],
      [next, base],
    ]),
    phase: true,
    evidenceIds: pairEvidence(html, sd),
  };
}
function pairEvidence(html, sd) {
  return [...html, ...sd].flatMap((r) => axes.flatMap((axis) => r.values[axis].evidenceIds));
}
// Restrict elimination to a complete two-mode product with a positive
// bundle proof, a standalone label, and no competing terms or ambiguity.
function modePairs(ctx, html, sd) {
  if (
    html.length !== 2 ||
    sd.length !== 2 ||
    ![...html, ...sd].every((r) => r.eligibility === "eligible" && !r.otherTerms && !r.aggregate) ||
    !["blocks", "priceSources", "visible", "additionalTexts"].every(ctx.complete)
  )
    return;
  const standalone = html.find((r) => mode(r.values) === "standalone");
  const bundle = html.find((r) => mode(r.values) === "o2-spolu");
  const declared = sd.find((r) => mode(r.values) === "o2-spolu");
  const ordinary = sd.find(
    (r) => r.values.conditions.state === "absent" && r.values.role.normalized === "regular",
  );
  if (!standalone || !bundle || !declared || !ordinary) return;
  const matches = new Map([
    [declared, bundle],
    [ordinary, standalone],
  ]);
  for (const [d, h] of matches) {
    if (
      periodRelation(d.values.period, h.values.period) !== "equal" ||
      [d, h].some((r) => r.values.role.normalized === "promotional") ||
      [d, h].some((r) => r.values.conditions.normalized?.includes("+"))
    )
      return;
  }
  // Both sides name the bundle themselves. The ordinary price stays unproven.
  const proven = new Map([[declared, new Set(["conditions"])]]);
  return { matches, proven, evidenceIds: pairEvidence(html, sd), modePair: true };
}
function candidateIndex(records) {
  // Eight projections of three semantic axes. A wildcard (*) omits an axis
  // from identity. A missing label (?) is a weaker, never contrary, match.
  const index = new Map();
  for (const r of records) {
    let keys = [""];
    for (const axis of axes) {
      const current = r.values[axis].normalized ?? "?";
      keys = keys.flatMap((k) => [k + "/*", k + "/" + current]);
    }
    for (const key of keys) {
      if (!index.has(key)) index.set(key, []);
      index.get(key).push(r);
    }
  }
  return (record, except) => {
    let keys = [""];
    for (const axis of axes) {
      if (axis === except || !present(record.values[axis])) keys = keys.map((k) => k + "/*");
      else keys = keys.flatMap((k) => [k + "/" + record.values[axis].normalized, k + "/?"]);
    }
    // Prefer a complete explicit signature. If only partial signatures
    // exist, keep all compatible candidates. Do not rank missing fields.
    return index.get(keys[0]) ?? keys.slice(1).flatMap((k) => index.get(k) ?? []);
  };
}

// Price comparison starts with evidence independent of time. Keep unreadable
// alternatives in contention, but only equal terms can confirm a pairing.
function monetaryCandidates(record, lookup) {
  const options = lookup(record, "period");
  const compatible = options.filter(
    (candidate) => periodRelation(record.values.period, candidate.values.period) !== "different",
  );
  return compatible.length ? compatible : options;
}

const bars = {
  DIFFERENT_TIME: "Cena v HTML platí v jiné době než v okamžiku snímku.",
  ANNOUNCED_PRICE: "Deklarovaná cena teprve začne platit. O dnešní ceně nic neříká.",
  PAST_PRICE: "Platnost deklarované ceny skončila. O dnešní ceně nic neříká.",
  UNCERTAIN_VALIDITY: "Nelze ověřit, zda deklarovaná cena v okamžiku snímku platí.",
  DIFFERENT_SUBJECT: "Částka v HTML platí za jinou službu nebo jednotku než deklarovaná cena.",
  DIFFERENT_PERIOD: "Částky se účtují v různých obdobích nebo jednorázově.",
  DIFFERENT_TAX_BASIS: "Jedna částka je s DPH a druhá bez DPH.",
  DIFFERENT_QUALIFICATION: "Jen jedna z částek je uvedena jako nejnižší cena.",
};
const paidOnce = /akontac|jednorázov|aktivac|zřízen|instalac/u;
function phaseOf(ctx, sd) {
  if (sd.applicability === "inactive") return startsLater(ctx, sd.id) ? "future" : "past";
  return sd.applicability === "uncertain" ? "uncertain" : undefined;
}
// The visible amount was already read once, with its role, unit and time. The
// same reading decides here. A group proof covers the phase of an offer.
function barrier(ctx, html, sd, grouped) {
  const seen = ctx.observed?.get(html.id);
  const names = sd.names.map((n) => (ctx.masked(n.value) ? "" : n.value));
  const declared = {
    phase: phaseOf(ctx, sd),
    unit: sd.unit,
    role: paidOnce.test(names.map(fold).join(" ")) ? "one-time" : "current",
    tax: taxOf(...names),
    period: sd.values.period,
  };
  if (!seen)
    return incomparable({ unit: declared.unit, tax: null }, { ...declared, role: undefined });
  const { role, unit, period, variant, phase } = seen;
  if (grouped)
    return incomparable(
      { phase, unit, tax: variant.tax },
      { ...declared, role: undefined, period: undefined },
    );
  return incomparable(
    { phase, role, unit, tax: variant.tax, period, from: html.lowest },
    { ...declared, from: sd.lowest },
  );
}

// Which side leaves the period out, so that the missing proof can be supplied.
function missingTerm(html, sd, relation) {
  const text = "Na obou stranách není doloženo stejné období pro porovnání ceny.";
  if (relation !== "missing") return text;
  const silent = present(html.values.period) ? "deklarace" : "karta";
  const stated = [html.values.period, sd.values.period].find(present);
  const words = [].concat(stated?.original ?? []).find((x) => typeof x === "string");
  return (
    text +
    ` Období neuvádí ${silent}` +
    (words && words.length <= 80 ? `, druhá strana uvádí „${words}“.` : ".") +
    (html.lowest ? " Karta navíc uvádí jen nejnižší cenu („od“)." : "")
  );
}

// Why no single pair exists, in the terms that the two sides state, and which
// statement would decide it.
const axisNames = { role: "role ceny", conditions: "podmínky", period: "období" };
const quoted = (list) =>
  list
    .filter((x) => typeof x === "string" && x.length <= 80)
    .slice(0, 2)
    .map((x) => "„" + x.trim() + "“")
    .join(", ");
function split(list, side) {
  const differ = axes.filter((k) => new Set(list.map((r) => r.values[k].normalized)).size > 1);
  return differ.length
    ? ` Liší se v údajích: ${differ.map((k) => axisNames[k]).join(", ")}. Rozhodlo by, kdyby je uváděla i ${side}.`
    : ` Ve svých podmínkách se neliší. Rozhodlo by jejich vlastní označení.`;
}
// The other side states no condition, another one, or the same one that nobody could assign.
const limits = (who, other, place) => (words, found) => {
  const said = `${who} („${shorten(words)}“), `;
  if (found?.kind === "other") return said + `${other} uvádí jinou podmínku („${shorten(found.words)}“). Rozhodlo by stejné omezení ${place}.`;
  if (found?.kind === "unassigned") return said + `${other} ho uvádí také, ale AXO ho nedokázalo ke stejné ceně jistě přiřadit.`;
  return said + `${other} to neuvádí. Rozhodlo by stejné omezení ${place}.`;
};
const onlyCard = limits("Karta omezuje cenu", "deklarace", "v datech");
const limitedTo = limits("Deklarace omezuje nabídku", "karta", "na kartě");
function unpaired(html, sd, matched, reverse) {
  const parts = [];
  if (matched.length > 1)
    parts.push(
      `Deklaraci vyhovuje více cen na kartě (${matched.length}).` + split(matched, "deklarace"),
    );
  if (reverse.length > 1)
    parts.push(
      `Stejné ceně na kartě vyhovuje více deklarací (${reverse.length}).` + split(reverse, "karta"),
    );
  if (sd.extra)
    parts.push(
      "Text deklarované nabídky mluví o doplňku, příplatku nebo hraniční částce, karta ne: " +
        quoted(sd.texts.map((t) => t.value)) +
        ". Rozhodlo by stejné určení na kartě.",
    );
  else if (sd.cardCondition) parts.push(onlyCard(sd.cardCondition, sd.opposite));
  else if (sd.restriction && sd.eligibility !== "eligible") parts.push(limitedTo(sd.restriction, sd.opposite));
  else if (sd.eligibility !== "eligible")
    parts.push("Deklarovaná nabídka má nejasný údaj o ceně, roli nebo podmínkách.");
  if (html && html.eligibility !== "eligible")
    parts.push(
      html.context.label
        ? `Popisek ceny na kartě „${html.context.label}“ neurčuje známou podmínku.`
        : "Text u ceny na kartě neurčuje, že jde o prodejní cenu nabídky.",
    );
  return parts.length ? " " + parts.join(" ") : "";
}

function verdict(ctx, key, html, sd, actual, paired, complete, phase, grouped, around) {
  const expected = html?.values[key];
  const unknown = (reason, code = "UNCERTAIN_OFFER") => ["UNKNOWN", code, reason];
  if (sd && ctx.proofs?.timing?.get(sd.id)?.reason === "CONFLICTING_VALIDITY")
    return unknown(timingReason(ctx, sd.id), "CONFLICTING_VALIDITY");
  const ownership = sd?.context.ownership;
  if (ownership && ownership.state !== "present") {
    return ownership.state === "conflict"
      ? unknown(
          "Označení nabídky odkazuje na jiný produkt než její deklarovaná vazba a karta v HTML.",
          "OFFER_IDENTITY_CONFLICT",
        )
      : unknown(
          "Nelze ověřit, zda nabídka patří ke stejnému produktu jako karta v HTML.",
          "AMBIGUOUS_OFFER_IDENTITY",
        );
  }
  if (html?.auxiliary)
    return ["NOT_APPLICABLE", "ANCILLARY_PRICE", "Vedlejší částka není cenou tarifu."];
  if (html?.savings) return ["NOT_APPLICABLE", "SAVINGS", "Úspora není prodejní cena."];
  if (!complete)
    return unknown("Část podkladů k nabídce chybí nebo je nečitelná.", "INCOMPLETE_SCOPE");
  if (!sd) {
    if (actual.state === "absent")
      return unknown("Ve strukturovaných datech chybí protějšek nabídky.", "MISSING_OFFER");
    if (!["blocks", "visible", "additionalTexts"].every(ctx.complete))
      return unknown("Protějšek nabídky nelze v neúplných datech ověřit.", "INCOMPLETE_SCOPE");
    return unknown("Není jisté, zda jde o další nabídku bez protějšku.", "AMBIGUOUS_OFFER");
  }
  if (!html)
    return unknown(
      "V HTML nelze určit jednu odpovídající cenu." + unpaired(null, sd, ...around),
      "AMBIGUOUS_OFFER",
    );
  // A price of another day decides nothing, whatever its other terms are.
  const other = ["amount", "currency"].includes(key) && phaseOf(ctx, sd);
  if (other) {
    const code = incomparable({}, { phase: other });
    return unknown(
      bars[code] + (other === "uncertain" ? " " + (timingReason(ctx, sd.id) ?? "") : ""),
      code,
    );
  }
  if (["amount", "currency"].includes(key)) {
    const time = periodRelation(html.values.period, sd.values.period);
    if (!phase && time !== "equal")
      return time === "different"
        ? unknown("Cena v HTML a v deklaraci se vztahuje k jinému období.", "OFFER_PERIOD_CONFLICT")
        : unknown(
            missingTerm(html, sd, time),
            time === "missing" ? "MISSING_OFFER_PERIOD" : "UNCERTAIN_OFFER_PERIOD",
          );
  }
  const bar = ["amount", "currency"].includes(key) && barrier(ctx, html, sd, grouped);
  if (bar) return unknown(bars[bar], bar);
  if (!paired)
    return unknown(
      "Bez jednoznačné vazby na stejnou nabídku nelze hodnoty porovnat." +
        unpaired(html, sd, ...around),
    );
  if (!present(expected))
    return unknown("HTML nedokládá jednoznačnou hodnotu.", "UNAVAILABLE_HTML");
  if (ctx.sharedText(expected.evidenceIds, actual.evidenceIds))
    return unknown("Deklarace i HTML vycházejí ze stejného textového uzlu.", "SHARED_TEXT_SOURCE");
  const [field, title] = dimensions[key];
  if (
    ["absent", "empty"].includes(actual.state) &&
    !sd.aggregate &&
    ["amount", "currency"].includes(key)
  ) {
    if (!ctx.complete("blocks"))
      return unknown("Úplnost deklarace nelze ověřit.", "INCOMPLETE_SCOPE");
    return ctx.policy.requiredOfferFields.includes(field)
      ? [
          "FAIL",
          "REQUIRED_FIELD_MISSING",
          "Ve strukturovaných datech chybí požadovaný údaj „" + field + "“.",
        ]
      : [
          "NOT_APPLICABLE",
          "OPTIONAL_FIELD_MISSING",
          "Pravidla nevyžadují chybějící údaj „" + field + "“.",
        ];
  }
  if (!present(actual))
    return unknown(
      "Údaj ve strukturovaných datech chybí nebo není jednoznačný.",
      "UNAVAILABLE_DECLARATION",
    );
  if (key === "amount") {
    if (!present(html.values.currency) || !present(sd.values.currency))
      return unknown("Není doložena měna na obou stranách.");
    if (typeof expected.normalized !== typeof actual.normalized)
      return unknown("Rozsah a jednotlivou cenu nelze přímo porovnat.");
  }
  if (key === "period" && periodRelation(expected, actual) === "uncertain")
    return unknown("Časové údaje vyjadřují různé druhy období.");
  if (key === "conditions") {
    const shape = (v) =>
      v.normalized
        .split("+")
        .map((x) => (["new", "existing"].includes(x) ? "customer" : "mode"))
        .join("+");
    if (shape(expected) !== shape(actual))
      return unknown("Na každé straně jsou doloženy jiné druhy podmínek.");
  }
  const same = JSON.stringify(expected.normalized) === JSON.stringify(actual.normalized);
  return same
    ? ["PASS", "OFFER_MATCH", title + " odpovídá HTML."]
    : [
        "FAIL",
        "OFFER_MISMATCH",
        title + " ve strukturovaných datech se liší od HTML. Ověřte aktuálnost údaje.",
      ];
}

// "Komfort – 199 Kč / měsíčně" elsewhere on the page states the rate of the
// amount that the card shows without one. The sentence must name this product
// and this HTML price in full, and be readable at the time of the snapshot.
function statedRate(ctx, h, sd, names) {
  // "Běžná cena na měsíc" is a monthly rate, unlike "sleva na měsíc".
  const monthly =
    sd.values.role.normalized === "regular" &&
    sd.values.period.normalized === "billing:1M" &&
    sd.names.length === 1 &&
    /(?:^| )běžná cena na měsíc$/u.test(fold(sd.names[0].value));
  const term = monthly ? "billing:1M" : sd.values.period.normalized;
  if (
    !["absent", "empty"].includes(h.values.period.state) ||
    !/^billing:[^+]+$/u.test(term) ||
    !present(h.values.amount) ||
    !present(h.values.currency) ||
    mode(h.values) === "o2-spolu" ||
    !["visible", "additionalTexts"].every(ctx.complete)
  )
    return null;
  const proofs = [];
  for (const row of ctx.proofs.text) {
    if (row.value.length > 160 || row.areas.product || ctx.visibility(row) !== "eligible") continue;
    const found =
      /^(.{1,80}?)(?: [–—-] |: )([\d ]+(?:[.,]\d+)?) ?(kč|czk|€|eur) ?\/? ?(denně|týdně|měsíčně|ročně)$/u.exec(
        fold(row.value),
      );
    if (!found || ctx.masked(row.value) || !names.has(nameKey(found[1]))) continue;
    const same =
      money(found[2]) === h.values.amount.normalized &&
      currency(found[3]) === h.values.currency.normalized &&
      period(found[4]) === term;
    if (!same) return null;
    proofs.push(
      ctx.evidence(row.occurrenceId.split(":")[0], row, { field: "value", excerpt: row.value }),
    );
  }
  return proofs.length ? proofs : null;
}

// "Cena doplňku k licencím Microsoft 365" is the price of a card that says itself
// "Zahrnuto v ceně u většiny firemních licencí Microsoft 365". Without such a line
// the declaration speaks about an add-on that the card does not mention.
const addOn = /(?:^| )cena (?:doplňku|doplnění) k (.{3,80})$/u;
const included = /^(?:zahrnut|součást|doplněk k|doplňte)/u;
// One price in the card and one offer in the declaration leave nothing to
// choose from. A billing interval stated by one side only then decides nothing
// about the amount: it stays UNKNOWN in its own result.
function soleOffer(ctx, prices, structured) {
  if (
    prices.length !== 1 ||
    structured.length !== 1 ||
    !["blocks", "priceSources", "visible", "additionalTexts"].every(ctx.complete)
  )
    return null;
  const [h] = prices,
    [d] = structured;
  if (
    [h, d].some(
      (r) =>
        r.eligibility !== "eligible" ||
        r.otherTerms ||
        r.aggregate ||
        !["absent", "present"].includes(r.values.period.state) ||
        r.values.role.normalized === "promotional" ||
        !["absent", "present"].includes(r.values.conditions.state),
    ) ||
    d.applicability !== "current" ||
    periodRelation(h.values.period, d.values.period) !== "missing" ||
    !/^billing:[^+]+$/u.test(h.values.period.normalized ?? d.values.period.normalized) ||
    (h.values.conditions.normalized ?? "standalone") !==
      (d.values.conditions.normalized ?? "standalone")
  )
    return null;
  return d;
}

// The same role, mode and billing. An ordinary price need not name its role.
function sameTerms(left, right) {
  const role = (r) => (r.values.role.normalized === "promotional" ? "promotional" : "ordinary");
  const mode = (r) => r.values.conditions.normalized ?? "standalone";
  const readable = (r) =>
    ["role", "conditions", "period"].every((k) =>
      ["absent", "present"].includes(r.values[k].state),
    );
  return (
    readable(left) &&
    readable(right) &&
    left.aggregate === right.aggregate &&
    role(left) === role(right) &&
    mode(left) === mode(right) &&
    ["equal", "missing"].includes(periodRelation(left.values.period, right.values.period))
  );
}

export function compareOffers(ctx, product, offers, sources, byId) {
  // A bounded local comparison also limits fan-out of repeated evidence in
  // the report. Never compare a truncated subset as if it were complete.
  if (sources.length > 64 || offers.length > 64) {
    ctx.diagnostic("LIMIT_REACHED", "offers", product.evidenceIds[0]);
    for (const [key, [propertyKey]] of Object.entries(dimensions))
      ctx.result({
        ruleId: "OFFER." + key.toUpperCase(),
        status: "UNKNOWN",
        basis: "consistency",
        severity: "info",
        reasonCode: "LIMIT_REACHED",
        explanation: "Počet kandidátů u produktu překračuje limit porovnání.",
        subjectId: product.id,
        productId: product.id,
        propertyKey,
        context: { sources: sources.length, offers: offers.length },
        evidenceIds: product.evidenceIds,
        sections: ["offers", "structuredData"],
      });
    return;
  }
  const oldPrices = new Map();
  for (const r of sources)
    if (
      r.offer.role === "regular" &&
      r.offer.basis === "struck/old-price" &&
      ctx.visibility(r) === "eligible"
    )
      oldPrices.set(r.nodeId, oldPrices.has(r.nodeId) ? null : r);
  const shared = new Set();
  for (const { offer } of sources) {
    const old = oldPrices.get(offer.previousId);
    if (
      old &&
      offer.role === "promotional" &&
      besideOld.has(offer.basis) &&
      offer.boxId &&
      offer.boxId === old.offer.boxId &&
      offer.periodId &&
      offer.periodId === old.offer.periodId
    )
      shared.add(old);
  }
  const boxed = sources.some(
    (r) => r.offer.boxId && r.offer.role !== "savings" && ctx.visibility(r) === "eligible",
  );
  const html = sources.map((s) => htmlRecord(ctx, s, oldPrices, shared, boxed));
  const structured = [];
  const { cardId } = sources[0]?.offer ?? {};
  const boxes = new Set(sources.filter((s) => s.offer.cardId === cardId).map((s) => s.offer.boxId));
  const own = [product.fields.name?.[0]?.value, ...sources.map((s) => s.offer.name)]
    .filter((n) => typeof n === "string")
    .join(" ");
  const cardConditions = conditionsOfCard(ctx, cardId, own).filter(
    (c) => !c.boxId || boxes.has(c.boxId),
  );
  for (const [first, ...copies] of repeated(offers, byId, (o) => [
    o.ownership?.state,
    o.ownership?.subjects,
  ])) {
    const record = structuredRecord(ctx, first, byId, product);
    record.unit =
      record.quantity ??
      unitOf(
        ...[...record.names, ...record.texts]
          .filter((t) => typeof t.value === "string" && !ctx.masked(t.value))
          .map((t) => offerText(t.value)),
        product.fields.name?.[0]?.value,
      );
    if (record.addOn) {
      const proof = mentioned(ctx, cardId, record.addOn, (text) => included.test(text));
      if (proof) {
        record.ids.push(proof);
        record.extra = false;
      } else if (record.eligibility === "eligible") record.eligibility = "unknown";
    }
    // Every condition needs its counterpart on the card, not only the first one.
    record.restriction = null;
    for (const wanted of record.conditions) {
      const proof = onCard(ctx, cardId, wanted, own);
      if (proof) {
        record.ids.push(proof);
        continue;
      }
      record.restriction ??= wanted;
    }
    const shown = cardConditions.map((c) => c.text);
    if (record.restriction) {
      const said = (ctx.proofs.byCard.get(cardId) ?? []).filter((r) => !r.visibility?.hidden && !ctx.masked(r.value)).map((r) => r.value);
      record.opposite = counterpart(record.restriction, shown, record.conditions, said, own);
      record.restricted = record.eligibility === "eligible";
      if (record.eligibility === "eligible") record.eligibility = "unknown";
    } else if (record.conditions.length) record.extra = false;
    // The other way round: the card has a condition that the declaration does not state.
    const [texts, labels] = [record.texts, record.names].map((l) => l.map((t) => t.value));
    const alone = cardConditions.find((c) => !states(texts, labels, c.text, own));
    if (alone && record.eligibility === "eligible") {
      record.cardCondition = alone.text;
      record.opposite = counterpart(alone.text, record.conditions, shown, [...texts, ...labels], own);
      record.restricted = true;
      record.eligibility = "unknown";
      record.ids.push(
        ctx.evidence(alone.row.occurrenceId.split(":")[0], alone.row, {
          field: "value",
          excerpt: alone.row.value,
        }),
      );
    }
    // The same declaration twice is one declaration with more evidence.
    if (copies.length) {
      record.ids = distinct([...record.ids, ...copies.flatMap((o) => o.evidenceIds)]);
      record.context.duplicates = copies.map((o) => o.id);
    }
    structured.push(record);
  }
  // A lowest price takes part only when both sides state one.
  const floors = [html, structured].every((list) => list.some((r) => r.floor));
  for (const r of [...html, ...structured])
    if (r.lowest && !(floors && r.floor) && r.eligibility === "eligible") r.eligibility = "unknown";
  const prices = html.filter((h) => !h.savings && !h.auxiliary && h.eligibility !== "excluded");
  for (const r of structured) r.applicability = applicability(ctx, r.id);
  const current = structured.filter((r) => r.applicability === "current");
  // The only declaration for a price that the card does show stays with it.
  const place = (r) => mode(r.values) ?? "standalone";
  const only = (r) =>
    prices.some((h) => place(h) === place(r)) && !current.some((c) => place(c) === place(r));
  const inactive = new Set(
    current.length &&
      prices.length &&
      prices.every(
        (h) =>
          h.values.role.normalized !== "promotional" &&
          // "/ měsíc" is how the price is paid, not a limit of a discount.
          (h.values.period.state === "absent" ||
            /^billing:[^+]+$/u.test(h.values.period.normalized ?? "")),
      )
      ? structured.filter((r) => r.applicability === "inactive" && !only(r))
      : [],
  );
  // Today's and another day's price of the same variant: the one that does not
  // apply now is no candidate, in whatever order they are declared.
  for (const r of structured)
    if (r.applicability === "inactive" && current.some((c) => sameTerms(r, c))) inactive.add(r);
  // "Za 1 licenci" and "za 5 licencí" are two offers. Only the one that sells what
  // the card sells is a candidate, whatever the amounts are.
  const shown = prices.map((h) => ctx.observed?.get(h.id)?.unit ?? null);
  const fits = (r) => shown.some((unit) => sameUnit(unit, r.unit));
  const valid = structured.filter((r) => !inactive.has(r));
  const elsewhere = new Set(valid.some(fits) ? valid.filter((r) => !fits(r)) : []);
  // "Aktivační poplatek" beside a monthly price is another payment of the offer.
  const once = (r) => paidOnce.test(r.names.map((n) => fold(n.value)).join(" "));
  if (shown.length && prices.every((h) => ctx.observed?.get(h.id)?.role !== "one-time"))
    if (valid.some((r) => !elsewhere.has(r) && !once(r)))
      for (const r of valid) if (once(r)) elsewhere.add(r);
  // An offer "pouze pro studenty" is no candidate for a card that does not say so,
  // when the same terms are declared without any restriction.
  const free = valid.filter(
    (r) => !elsewhere.has(r) && !r.restricted && (!r.restriction || r.eligibility === "eligible"),
  );
  const restricted = new Set(
    valid.filter((r) => r.restricted && !elsewhere.has(r) && free.some((f) => sameTerms(r, f))),
  );
  const active = valid.filter((r) => !elsewhere.has(r) && !restricted.has(r));
  // A card that says only "bez DPH" cannot be compared with a silent declaration.
  for (const h of prices)
    if (h.taxOnly && h.eligibility === "eligible")
      if (active.some((r) => taxOf(...r.names.map((n) => n.value)) !== h.taxOnly))
        h.eligibility = "unknown";
  // A group is read from places that are filled once. A whole block repeated on
  // the page fills them evenly, a single repeated member may be meant otherwise.
  const even = new Set(structured.map((r) => (r.context.duplicates?.length ?? 0) + 1)).size < 2;
  const pairs = even
    ? (discountPairs(ctx, prices, active) ??
      slotPairs(ctx, prices, active) ??
      modePairs(ctx, prices, active) ??
      phasePairs(ctx, prices, active))
    : null;
  const names = new Set(
    [product.fields.name?.[0]?.value, ...sources.map((s) => s.offer.name)]
      .filter((x) => typeof x === "string" && !ctx.masked(x))
      .map(nameKey),
  );
  const rates = new Map();
  for (const sd of active) {
    if (prices.length !== 1 || active.length !== 1) break;
    const ids = statedRate(ctx, prices[0], sd, names);
    if (ids) rates.set(sd, ids);
  }
  const sole = soleOffer(ctx, prices, active);
  if (sole && !pairs && !rates.has(sole)) rates.set(sole, []);
  const findHTML = candidateIndex(prices),
    findSD = candidateIndex(active);
  const complete = !product.uncertain && ctx.complete("priceSources");
  for (const record of [...html, ...structured]) {
    record.ids = distinct([
      ...(record.ids ?? []),
      ...Object.values(record.values).flatMap((v) => v.evidenceIds),
    ]);
    for (const [key, v] of Object.entries(record.values))
      ctx.claim({
        subjectId: record.context.offerId ?? product.id,
        sourceKind: record.context.offerId ? "structured" : "html",
        propertyKey: dimensions[key][0],
        value: v,
        context: record.context,
        eligibility:
          record.eligibility === "eligible" && !present(v) ? "unknown" : record.eligibility,
        evidenceIds: v.evidenceIds,
      });
  }
  const lookupAll = (key, h) =>
    ["amount", "currency"].includes(key) ? monetaryCandidates(h, findSD) : findSD(h, key);
  function emit(key, sd, matched, reverse = [], missing = false) {
    const paired = reverse.length === 1 && reverse[0] === sd;
    const linked =
      pairs?.matches.has(sd) &&
      (["amount", "currency"].includes(key) || pairs.proven?.get(sd)?.has(key));
    const h = matched.length === 1 ? matched[0] : null;
    const expected =
      h?.values[key] ??
      value(
        matched.length > 1 ? "ambiguous" : html.length || !complete ? "unavailable" : "absent",
        html.length
          ? (matched.length ? matched : html).flatMap((m) => m.values[key].evidenceIds)
          : [ctx.evidence("priceSources", null, { field: dimensions[key][0] })],
        matched.length ? matched.map((m) => m.values[key].original) : null,
      );
    const actual =
      sd?.values[key] ??
      value(missing ? "absent" : "unavailable", [
        ...product.evidenceIds,
        ctx.evidence("blocks", null, { field: "offers" }),
        ...structured.flatMap((r) => r.values.conditions.evidenceIds),
      ]);
    // A phase is not a commercial role: "zvýhodněná cena od 7. měsíce" is struck.
    const phase = (pairs?.phase || pairs?.resolution === "price-phases") && pairs.matches.has(sd);
    const [status, reasonCode, explanation] =
      phase && key === "role"
        ? [
            "UNKNOWN",
            "AMBIGUOUS_PHASE_ROLE",
            "Běžná cena v jednotlivých obdobích neurčuje, zda jde o akční cenu.",
          ]
        : inactive.has(sd)
          ? ["UNKNOWN", "INACTIVE_OFFER", "Platnost této nabídky nezahrnuje okamžik snímku."]
          : elsewhere.has(sd)
            ? ["UNKNOWN", "DIFFERENT_SUBJECT", bars.DIFFERENT_SUBJECT]
            : restricted.has(sd)
              ? [
                  "UNKNOWN",
                  "UNCERTAIN_OFFER",
                  sd.cardCondition ? onlyCard(sd.cardCondition, sd.opposite) : limitedTo(sd.restriction, sd.opposite),
                ]
              : verdict(
                  ctx,
                  key,
                  h,
                  sd,
                  actual,
                  paired,
                  complete,
                  (linked && (pairs.phase || pairs.timed?.has(sd))) || rates.has(sd),
                  linked && (pairs.phase || pairs.timed?.has(sd)),
                  [matched, h && sd ? lookupAll(key, h) : []],
                );
    const time = sd && timingOf(ctx, sd.id);
    ctx.result({
      ruleId: "OFFER." + key.toUpperCase(),
      status,
      severity: status === "FAIL" ? "error" : "info",
      basis: reasonCode.endsWith("_FIELD_MISSING") ? "axo" : "consistency",
      subjectId: sd?.id ?? product.id,
      productId: product.id,
      offerId: sd?.id,
      propertyKey: dimensions[key][0],
      expected,
      actual,
      context: {
        productName: product.fields.name?.[0]?.value,
        ...h?.context,
        ...sd?.context,
        ...(time ? { timing: time } : {}),
        paired,
        resolution: linked
          ? pairs.resolution
            ? pairs.resolution
            : pairs.phase
              ? "consecutive-discount-inference"
              : pairs.modePair
                ? "paired-modes"
                : "paired-discounts"
          : paired
            ? "explicit-context"
            : "unresolved",
      },
      evidenceIds: distinct([
        ...product.evidenceIds,
        ...(sd?.ids ?? []),
        ...(linked ? pairs.evidenceIds : []),
        ...(rates.get(sd) ?? []),
        ...matched.flatMap((m) => m.ids),
        ...expected.evidenceIds,
        ...actual.evidenceIds,
      ]),
      candidateIds:
        paired || !sd ? [] : [...matched, ...reverse.filter((r) => r !== sd)].map((m) => m.id),
      reasonCode,
      explanation,
      sections: ["offers", "structuredData"],
    });
  }
  const covered = new Set();
  let allPaired = true;
  for (const key of Object.keys(dimensions)) {
    for (const sd of structured) {
      // Only amount/currency may use this joint proof. Do not compare the
      // inferred mode or role against its own source.
      const monetary = ["amount", "currency"].includes(key);
      // A group also shows that both sides state the same phase, mode or role.
      const proven = pairs?.proven?.get(sd)?.has(key);
      const linked = (monetary || proven) && pairs?.matches.get(sd);
      const lookup = (r, index) => (monetary ? monetaryCandidates(r, index) : index(r, key));
      // Do not display evidence from a different phase when checking
      // an axis that was itself required to establish the assignment.
      const inferred = pairs?.phase && pairs.matches.get(sd);
      const matched = inferred ? [inferred] : linked ? [linked] : lookup(sd, findHTML);
      const h = matched[0];
      const unique =
        matched.length === 1 &&
        h.eligibility === "eligible" &&
        sd.eligibility === "eligible" &&
        (!monetary ||
          (linked && (pairs.phase || pairs.timed?.has(sd))) ||
          rates.has(sd) ||
          periodRelation(h.values.period, sd.values.period) === "equal");
      const reverse = !unique || (inferred && !monetary) ? [] : linked ? [sd] : lookup(h, findSD);
      const candidates = matched.length ? matched : prices;
      if (key === "amount") {
        for (const candidate of candidates) covered.add(candidate);
        allPaired &&= reverse.length === 1 && reverse[0] === sd;
      }
      emit(key, sd, candidates, reverse);
    }
    for (const h of html) if (h.savings || h.auxiliary) emit(key, null, [h]);
  }
  compareBasis(ctx, { product, prices, structured, pairs, findHTML, mode, emit: ctx.result });
  // One finding for an unmatched selling price, not five repetitions of the
  // same missing offer. Every candidate in an ambiguous match is already
  // represented above. Missing labels cannot establish another offer.
  const exhaustive =
    complete && allPaired && ["blocks", "visible", "additionalTexts"].every(ctx.complete);
  for (const h of prices) {
    if (covered.has(h)) continue;
    const distinctContext = structured.every(
      (sd) =>
        (mode(h.values) && mode(sd.values) && mode(h.values) !== mode(sd.values)) ||
        (present(h.values.role) &&
          present(sd.values.role) &&
          h.values.role.normalized !== sd.values.role.normalized),
    );
    const missing =
      exhaustive &&
      distinctContext &&
      h.eligibility === "eligible" &&
      present(h.values.amount) &&
      present(h.values.currency) &&
      findHTML(h, "amount").length === 1;
    emit("amount", null, [h], [], missing);
  }
}
