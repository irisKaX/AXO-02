import { parseDate, parseCzechDate, compareTime, readClock } from "./dates.js";
import { details } from "./details.js";
import { clean, nameKey, propertyKey, quantities, typedValue, channelReadings } from "./values.js";

export function append(map, key, value) {
  if (!map.has(key)) map.set(key, []);
  map.get(key).push(value);
}

function usableArea(row) {
  const { header, footer, menu, navigation, megamenu, dialog, faq, product, search } = row.areas;
  return !(
    header ||
    footer ||
    menu ||
    navigation ||
    megamenu ||
    dialog ||
    search ||
    (faq && !product)
  );
}

const groupOf = (row) => row.occurrenceId.split(":")[0];
function rowState(ctx, row) {
  if (groupOf(row) === "hiddenTexts") return "excluded";
  if (ctx.masked(row.value) || ctx.raw.nodes[row.nodeId].omitted) return "unknown";
  return ctx.visibility(row);
}

function record(ctx, card, fact, rows, original) {
  const restriction = fact.key === "channels.total" && ctx.proofs.restriction(rows);
  if (restriction && !rows.includes(restriction.row)) rows = [...rows, restriction.row];
  const flags = rows.map((r) => rowState(ctx, r));
  const eligibility = flags.includes("excluded")
    ? "excluded"
    : restriction || flags.includes("unknown") || fact.qualifier === "ambiguous"
      ? "unknown"
      : "eligible";
  const evidenceIds = rows.map((row) =>
    ctx.evidence(groupOf(row), row, { field: "value", excerpt: row.value }),
  );
  const value = {
    state: eligibility === "eligible" ? "present" : "unavailable",
    original,
    normalized: fact.normalized,
    unit: fact.unit,
    qualifier: fact.qualifier,
    evidenceIds,
  };
  ctx.claim({
    subjectId: card.id,
    propertyKey: fact.key,
    value,
    context: { cardId: card.nodeId },
    evidenceIds,
    eligibility,
    sourceKind: "html",
  });
  append(card.values, fact.key, { value, eligibility, restriction: restriction?.reason });
}

// A short qualifier may be outside the element containing both the
// number and its noun. Index the whole phrase before reading the leaves,
// independently of which collection or order supplied those occurrences.
function scopedFragments(ctx, rows) {
  const proofs = new Map();
  for (const parent of rows) {
    if (
      !parent.aggregates?.length ||
      parent.aggregates.length > 4 ||
      parent.value.length > 400 ||
      !usableArea(parent) ||
      !/\d/u.test(parent.value)
    )
      continue;
    const children = parent.aggregates.map((id) => ctx.byOccurrence.get(id));
    if (
      children.some(
        (x) =>
          typeof x?.value !== "string" ||
          !["visible", "hiddenTexts", "additionalTexts"].includes(groupOf(x)) ||
          !usableArea(x) ||
          x.aggregates?.length ||
          ctx.raw.nodes[x.nodeId]?.parentId !== parent.nodeId ||
          x.areas.product !== parent.areas.product ||
          x.headingId !== parent.headingId,
      )
    )
      continue;
    // Digits in resolution, age or duration qualifiers are not separate
    // measurements. Require the number itself or a number with a unit.
    const anchors = children.filter(
      (x) =>
        /^\d+(?:[,.]\d+)?$/u.test(clean(x.value)) || /\d.*(?:kanál|stanic|[mg]b)/isu.test(x.value),
    );
    if (anchors.length !== 1) continue;
    const anchor = anchors[0];
    if (children.length === 2 && /^\d+(?:[,.]\d+)?$/u.test(clean(anchor.value))) continue;
    if (
      !/\d.*(?:kanál|stanic|[mg]b)/isu.test(parent.value) ||
      clean(anchor.value) === clean(parent.value) ||
      !clean(parent.value).includes(clean(anchor.value))
    )
      continue;
    const facts = quantities(parent.value).filter((x) => /^(?:channels|speed|data)\./u.test(x.key));
    if (facts.length === 1) proofs.set(anchor, { fact: facts[0], rows: [parent, ...children] });
  }
  return proofs;
}

// "10 GB" next to "+ 10 GB" is one part of an offer, not its volume.
function addend(ctx, row) {
  let node = row.nodeId;
  for (let depth = 0; depth < 4 && node; depth++) {
    for (const r of ctx.byNode.get(node) ?? [])
      if (
        typeof r.value === "string" &&
        r.value.length <= 240 &&
        /\+\s*\d+(?:[.,]\d+)?\s*[gm]b/iu.test(r.value)
      )
        return true;
    node = ctx.raw.nodes[node]?.parentId;
  }
  return false;
}

// Statements can be spread over inline elements: "SMS za <b>1,5 Kč</b>". The
// smallest element that holds the whole statement is enough. Larger ones only
// repeat it.
function readDetails(ctx, card, row) {
  if (row.value.length > 400 || row.containsHidden || row.containsCollapsed) return;
  for (const fact of details(row.value)) record(ctx, card, fact, [row], row.value);
  if (row.aggregates?.length && row.value.length <= 80 && !row.value.includes("\n"))
    for (const fact of quantities(row.value))
      if (fact.key === "speed.nominal") record(ctx, card, fact, [row], row.value);
}

// A heading such as "10 GB dat" names the card and states its volume.
function readHeading(ctx, card, row) {
  for (const fact of quantities(row.value.replace(/^neomezeně s /iu, "rychlost ")))
    if (["data.domestic", "speed.nominal"].includes(fact.key))
      record(ctx, card, fact, [row], row.value);
}

// Pair only direct, unambiguous label/value siblings. Aggregation order is
// reversed by Collector and is not DOM order. Longer concatenations can
// include other subtotals or even invisible text.
function readText(ctx, card, row) {
  if (row.aggregates?.length) {
    if (row.aggregates.length !== 2) return;
    const children = row.aggregates.map((id) => ctx.byOccurrence.get(id));
    if (
      children.some(
        (x) =>
          typeof x?.value !== "string" ||
          x.aggregates?.length ||
          ctx.raw.nodes[x.nodeId]?.parentId !== row.nodeId ||
          x.areas.product !== row.areas.product ||
          x.headingId !== row.headingId,
      )
    )
      return;
    const numeric = children.filter((x) => /^\d+(?:[,.]\d+)?$/u.test(clean(x.value)));
    if (numeric.length !== 1) return;
    const label = children.find((x) => x !== numeric[0]);
    const key = propertyKey(label.value);
    if (!key || !key.startsWith("channels.")) return;
    const value = typedValue(key, numeric[0].value);
    if (!value) return;
    // A bare text node on the parent ("alespoň", "v HD") is not a third
    // child occurrence. Preserve its qualifier and require the parent proof.
    const compact = (text) => clean(text).replaceAll(" ", "");
    const number = compact(numeric[0].value),
      unit = compact(label.value);
    const combined = compact(row.value);
    if (combined === number + unit || combined === unit + number)
      record(ctx, card, value, children, numeric[0].value);
    else {
      const counts = channelReadings(key, row.value);
      if (counts.length === 1 && counts[0].normalized === value.normalized)
        record(ctx, card, counts[0], [...children, row], row.value);
    }
    return;
  }
  if (row.value.length > 1500 || row.nodeId === card.headingId) return;
  const label = /^([^:\n]{1,72})\s*:\s*([^:\n]{1,200})$/u.exec(row.value);
  const hint = label && propertyKey(label[1]);
  if (hint === "property:sku") {
    // Only an explicit SKU label in the card establishes the namespace.
    // Preserve case and leading zeros. Never infer SKU from DOM IDs.
    if (rowState(ctx, row) === "eligible") {
      const code = label[2].trim();
      const proof = ctx.evidence(groupOf(row), row, { field: "value", excerpt: row.value });
      card.evidenceIds.push(proof);
      (card.skus ??= new Set()).add(code);
    }
    return;
  }
  if (hint) {
    const counts = channelReadings(hint, label[2]);
    if (counts.length) {
      for (const count of counts) record(ctx, card, count, [row], label[2]);
      return;
    }
    const value = typedValue(hint, label[2]);
    if (value) record(ctx, card, value, [row], label[2]);
    if (value && !hint.startsWith("property:")) return;
  }
  for (const fact of quantities(row.value, hint, card.name)) {
    if (fact.key === "price" || fact.key === "speed.unknown") continue;
    if (fact.key === "data.domestic" && fact.qualifier !== "ambiguous" && addend(ctx, row))
      fact.qualifier = "ambiguous";
    record(ctx, card, fact, [row], row.value);
  }
}

// Card identity comes from a heading and its own area (or the explicit price
// card reference). Never infer it from prices or a neighbouring heading.
export function htmlCards(ctx) {
  const { raw } = ctx;
  const cards = [],
    byHeading = new Map(),
    byCard = new Map(),
    priceHeadings = new Map();
  for (const p of raw.priceSources)
    if (p.offer.headingId && p.offer.cardId) priceHeadings.set(p.offer.headingId, p.offer.cardId);
  for (const h of raw.headings) {
    const nodeId = h.areas.product ?? priceHeadings.get(h.nodeId);
    if (!nodeId || !raw.nodes[nodeId] || !usableArea(h) || !clean(h.text) || ctx.masked(h.text))
      continue;
    const id = "html:" + h.nodeId;
    const evidenceIds = [ctx.evidence("headings", h, { field: "text", excerpt: h.text })];
    const card = {
      id,
      nodeId,
      headingId: h.nodeId,
      name: h.text,
      key: nameKey(h.text),
      evidenceIds,
      eligibility: ctx.visibility(h),
      values: new Map(),
      prices: [],
    };
    cards.push(card);
    byHeading.set(h.nodeId, card);
    append(byCard, nodeId, card);
  }
  function lookup(nodeId, headingId) {
    const card = byHeading.get(headingId);
    if (card) return !nodeId || card.nodeId === nodeId ? card : null;
    const group = byCard.get(nodeId);
    return group?.length === 1 && !headingId ? group[0] : null;
  }
  const rows = ctx.proofs.text;
  const fragments = scopedFragments(ctx, rows);
  for (const row of rows) {
    if (!usableArea(row)) continue;
    const card = lookup(row.areas.product, row.headingId);
    if (!card) continue;
    if (!row.areas.product) {
      let node = row.nodeId;
      for (let depth = 0; node && node !== card.nodeId && depth < 64; depth++)
        node = raw.nodes[node]?.parentId;
      if (node !== card.nodeId) continue;
    }
    const proof = fragments.get(row);
    if (row.nodeId === card.headingId && !row.aggregates?.length) readHeading(ctx, card, row);
    else readDetails(ctx, card, row);
    if (proof?.fact.key === "speed.unknown") continue;
    if (proof) record(ctx, card, proof.fact, proof.rows, proof.rows[0].value);
    else readText(ctx, card, row);
  }
  for (const p of raw.priceSources) {
    const { cardId, headingId, name, nameStatus } = p.offer;
    if (!usableArea(p) || !cardId || nameStatus !== "known" || !headingId) continue;
    const card = lookup(cardId, headingId);
    if (card && nameKey(name) === card.key) card.prices.push(p);
  }
  return cards;
}

// A table source has no offer.name in Collector 1.1.2. Only an independently
// visible pair of headers can identify its product and the other price axis.
export function tableCards(ctx, names) {
  const found = new Map();
  function belongsTo(nodeId, tableId) {
    for (let i = 0; nodeId && i < 64; i++) {
      const n = ctx.raw.nodes[nodeId];
      if (!n) return false;
      if (n.tag === "table" || n.role === "table" || n.role === "grid") return nodeId === tableId;
      nodeId = n.parentId;
    }
    return false;
  }
  function header(table, axis) {
    const id = table[axis + "Id"];
    if (!id || !belongsTo(id, table.tableId)) return null;
    return (ctx.byNode.get(id) ?? []).find(
      (r) =>
        typeof r.value === "string" &&
        clean(r.value) === clean(table[axis]) &&
        rowState(ctx, r) === "eligible",
    );
  }
  // Index shared column qualifiers once. A date attached to one heading
  // can constrain a neighbouring mode column in the same tariff table.
  const groups = new Map();
  for (const p of ctx.raw.priceSources) {
    const t = p.table;
    if (!t?.tableId) continue;
    const g = groups.get(t.tableId) ?? { dates: new Set(), proofs: new Set() };
    groups.set(t.tableId, g);
    // What kind of table it is does not depend on how far it is scrolled: on a
    // phone the column of savings waits beside the screen.
    if (/^úspor/u.test(clean(t.column))) g.savings = true;
    const col = header(t, "column");
    if (!col) continue;
    const label = clean(col.value);
    if (/cena od /u.test(label)) {
      const date = parseCzechDate(label.split("cena od ")[1]);
      g.dates.add(date?.normalized);
      g.proofs.add(ctx.evidence(groupOf(col), col, { field: "value", excerpt: col.value }));
    }
  }
  for (const p of ctx.raw.priceSources) {
    const t = p.table;
    if (
      !t ||
      !usableArea(p) ||
      p.contextStatus !== "known" ||
      !t.tableId ||
      t.rowId === t.columnId ||
      !belongsTo(t.cellId, t.tableId) ||
      !belongsTo(p.nodeId, t.tableId)
    )
      continue;
    const row = header(t, "row"),
      col = header(t, "column");
    if (!row || !col) continue;
    const productRow = names.has(nameKey(row.value));
    if (productRow === names.has(nameKey(col.value))) continue;
    const subject = productRow ? row : col,
      label = productRow ? col : row;
    const axis = productRow ? "column" : "row";
    const text = clean(label.value);
    const period = /^(?:cena )?(?:měsíčně|ročně|za měsíc|za rok)$/u.test(text);
    const mode = /^(?:cena )?(?:samostatně|v o2 spolu|o2 spolu)$/u.test(text);
    if (!period && !mode && !/^(?:cena|price)$/u.test(text)) continue;
    if (!found.has(subject.nodeId)) {
      found.set(subject.nodeId, {
        id: "table:" + subject.nodeId,
        nodeId: subject.nodeId,
        name: subject.value,
        key: nameKey(subject.value),
        eligibility: "eligible",
        prices: [],
        values: new Map(),
        evidenceIds: [
          ctx.evidence(groupOf(subject), subject, { field: "value", excerpt: subject.value }),
        ],
      });
    }
    const card = found.get(subject.nodeId);
    const group = groups.get(t.tableId);
    card.savingsTable = group?.savings;
    if (group?.dates.size) {
      const start = [...group.dates][0];
      const relation = compareTime(readClock(ctx.raw.time), parseDate(start));
      if (group.dates.size !== 1 || relation === null || relation < 0) {
        card.eligibility = "unknown";
        card.blockedBy =
          group.dates.size === 1 && relation < 0 ? "FUTURE_PRICE_TABLE" : "UNVERIFIED_TABLE_PERIOD";
      }
      card.evidenceIds.push(...group.proofs);
    }
    card.evidenceIds.push(
      ctx.evidence(groupOf(label), label, { field: "value", excerpt: label.value }),
    );
    card.prices.push({
      ...p,
      tableAxis: axis,
      offer: {
        ...p.offer,
        name: subject.value,
        nameStatus: "known",
        ...(period ? { period: label.value, periodId: label.nodeId } : {}),
        ...(mode ? { label: label.value, labelId: label.nodeId } : {}),
      },
    });
  }
  return [...found.values()];
}
