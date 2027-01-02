import { ownershipIndex } from "./ownership.js";
import { htmlCards, tableCards, append } from "./html.js";
import { compareProperties, scalar } from "./properties.js";
import { sameContent } from "./repeated.js";
import { chosenVariant } from "./switches.js";
import { compareOffers } from "./offers.js";
import { composedNames, shortenedNames } from "./identity.js";
import { clean, nameKey } from "./values.js";

function aliases(name, pageTitle) {
  const key = nameKey(name);
  // Accept "Family tarif X" as X only when the family is independently
  // named by the page. A different suffix or number stays significant.
  const parts = key.split(" tarif ");
  // Admit a family only as a full token, independently qualified by
  // the page title. Never shorten a number or a model suffix.
  const tokens = key.split(" ");
  if (
    parts.length === 1 &&
    tokens.length > 1 &&
    /^\p{L}{3,}$/u.test(tokens[0]) &&
    pageTitle.split(/[^\p{L}\d]+/u).includes(tokens[0]) &&
    (pageTitle.endsWith(" na " + tokens[0]) ||
      pageTitle === tokens[0] ||
      (" " + pageTitle.replace(/[^\p{L}\d ]/gu, " ") + " ").includes(" " + tokens[0] + " tarif "))
  )
    return [key, tokens.slice(1).join(" ")];
  return parts.length === 2 &&
    parts[0] &&
    parts[1] &&
    (" " + pageTitle.replace(/[^\p{L}\d ]/gu, " ") + " ").includes(" " + parts[0] + " ")
    ? [key, parts[1]]
    : [key];
}

function identity(ctx, p, candidates, paired, bySku, conflict) {
  const card = paired ? candidates[0] : null;
  const evidenceIds = [
    ...p.evidenceIds,
    ...[...(p.fields.name ?? []), ...(p.fields.sku ?? [])].map((x) => x.evidenceId),
    ...candidates.flatMap((c) => c.evidenceIds),
  ];
  const name = scalar(p, "name");
  const actual = {
    state: name ? "present" : "absent",
    original: name,
    sku: scalar(p, "sku"),
    evidenceIds: p.evidenceIds,
  };
  const expected = card
    ? {
        state: "present",
        original: card.name,
        sku: bySku ? card.sku : undefined,
        evidenceIds: card.evidenceIds,
      }
    : {
        state: candidates.length
          ? "ambiguous"
          : ctx.complete("headings")
            ? "absent"
            : "unavailable",
      };
  if (!candidates.length) evidenceIds.push(ctx.evidence("headings", null, { field: "product" }));
  ctx.result({
    ruleId: "PRODUCT.IDENTITY",
    status: card ? "PASS" : "UNKNOWN",
    subjectId: p.id,
    productId: p.id,
    propertyKey: "identity",
    basis: "consistency",
    severity: "info",
    context: { productName: name, cardId: card?.nodeId },
    expected,
    actual,
    evidenceIds,
    candidateIds: candidates.map((c) => c.id),
    sections: ["structuredData", "offers"],
    reasonCode: card
      ? "IDENTITY_MATCH"
      : conflict
        ? "PRODUCT_IDENTITY_CONFLICT"
        : candidates.length
          ? "AMBIGUOUS_PRODUCT"
          : "MISSING_HTML_PRODUCT",
    explanation: card
      ? "Produkt má jednoznačný protějšek v obsahu stránky."
      : conflict
        ? "SKU a název produktu nedokládají stejnou variantu v HTML."
        : candidates.length
          ? "Nabídku nelze spolehlivě přiřadit k jedné variantě."
          : "Chybí doložený HTML protějšek produktu.",
  });
  if (card) {
    ctx.report.relations.push({
      from: card.id,
      to: p.id,
      relation: "sameProduct",
      resolution: bySku ? "explicit-sku" : "name-and-scope",
      evidenceIds,
    });
    card.product = p;
  }
  return card;
}

// A card can carry its product name in a line of its own next to the heading:
// "Neomezená data a volání" with "Datamanie NEO", "6 GB dat" with
// "Tarif NEO+ Modrý". It is a name only as a whole and only if it is single.
function subtitles(ctx, card) {
  const parent = ctx.raw.nodes[card.headingId]?.parentId;
  const rows = (ctx.proofs.byCard.get(card.nodeId) ?? []).filter(
    (r) =>
      r.headingId === card.headingId &&
      r.nodeId !== card.headingId &&
      typeof r.value === "string" &&
      r.value.length <= 80 &&
      !r.aggregates?.length &&
      !r.priceRefs?.length &&
      ctx.visibility(r) === "eligible" &&
      !ctx.masked(r.value),
  );
  const tariff = /^\d+(?:[,.]\d+)? (?:[mg]b|mb\/s)\b/u.test(card.key)
    ? rows.filter((r) => /^tarif /u.test(clean(r.value)))
    : [];
  if (tariff.length) return tariff.length === 1 ? tariff : [];
  const beside = rows.filter((r) => parent && ctx.raw.nodes[r.nodeId]?.parentId === parent);
  if (beside.length) return beside.length === 1 ? beside : [];
  // The name can also open the line in bold or as a link: "<b>Family Bronze</b>
  // is suitable for…".
  const lines = (ctx.proofs.byCard.get(card.nodeId) ?? []).filter(
    (r) =>
      parent &&
      r.nodeId !== card.headingId &&
      ctx.raw.nodes[r.nodeId]?.parentId === parent &&
      r.aggregates?.length &&
      !r.priceRefs?.length &&
      ctx.visibility(r) === "eligible",
  );
  if (lines.length !== 1 || lines[0].aggregates.length !== 1) return [];
  const opening = rows.find((r) => r.occurrenceId === lines[0].aggregates[0]);
  return opening &&
    ["strong", "b", "a"].includes(ctx.raw.nodes[opening.nodeId]?.tag) &&
    clean(lines[0].value).startsWith(clean(opening.value))
    ? [opening]
    : [];
}

export function compareProducts(ctx, entities) {
  const byId = new Map(entities.map((e) => [e.id, e]));
  const parents = new Map(),
    owners = new Map();
  for (const e of entities)
    for (const edge of e.relations) {
      if (edge.property === "hasVariant") append(parents, edge.to, e);
      if (edge.property === "offers") append(owners, edge.to, { product: e, edge });
    }
  const cards = htmlCards(ctx),
    byName = new Map(),
    bySku = new Map(),
    shared = new Map();
  const title = clean(
    ctx.raw.headings
      .filter((h) => h.level === 1 && ctx.visibility(h) === "eligible")
      .map((h) => h.text)
      .join(" "),
  );
  const names = new Set(
    entities
      .filter((e) => ["Product", "Service"].includes(e.kind))
      .flatMap((e) => aliases(scalar(e, "name"), title))
      .filter(Boolean),
  );
  if (names.size) {
    const primary = new Set(
      cards.filter((c) => c.eligibility === "eligible" && c.prices.length).map((c) => c.key),
    );
    for (const table of tableCards(ctx, names)) {
      if (table.savingsTable && primary.has(table.key)) continue;
      cards.push(table);
    }
  }
  for (const card of cards) {
    ctx.report.entities.push({
      id: card.id,
      kind: "HtmlProduct",
      nodeId: card.nodeId,
      name: card.name,
      evidenceIds: card.evidenceIds,
    });
    append(byName, card.key, card);
    for (const label of subtitles(ctx, card)) {
      const key = nameKey(label.value);
      if (key === card.key) continue;
      card.evidenceIds.push(
        ctx.evidence(label.occurrenceId.split(":")[0], label, {
          field: "value",
          excerpt: label.value,
        }),
      );
      (card.labels ??= []).push(label.value);
      append(byName, key, card);
    }
    if (card.skus?.size === 1) {
      card.sku = card.skus.values().next().value;
      append(bySku, card.sku, card);
    }
  }
  const productKeys = new Map(),
    matches = new Map(),
    used = new Map(),
    identified = new Set(),
    conflicts = new Set();
  // The same product declared twice with the same offers is one product. Its
  // copies hand their offers over and take no card of their own.
  const copies = new Map(),
    first = new Map();
  for (const p of entities) {
    if (
      !["Product", "Service"].includes(p.kind) ||
      !p.relations.some((r) => r.property === "offers")
    )
      continue;
    const key = JSON.stringify([
      sameContent(p, byId),
      (parents.get(p.id) ?? []).map((g) => sameContent(g, byId)).sort(),
    ]);
    if (first.has(key)) copies.set(p, first.get(key));
    else first.set(key, p);
  }
  const relationsOf = (p) => [
    ...p.relations,
    ...[...copies].filter(([, to]) => to === p).flatMap(([copy]) => copy.relations),
  ];
  for (const p of entities) {
    if (!["Product", "Service"].includes(p.kind) || copies.has(p)) continue;
    const name = scalar(p, "name");
    const keys = typeof name === "string" && !ctx.masked(name) ? aliases(name, title) : [];
    productKeys.set(p, keys);
    const sku = scalar(p, "sku");
    const hasSku = typeof sku === "string" && sku.trim() && !ctx.masked(sku);
    const explicit = hasSku ? bySku.get(sku.trim()) : null;
    const truncated =
      (explicit?.length ?? 0) > 64 || keys.some((k) => (byName.get(k)?.length ?? 0) > 64);
    if (truncated) {
      ctx.diagnostic("LIMIT_REACHED", "blocks", p.evidenceIds[0]);
      matches.set(p, []);
      continue;
    }
    const visible = (c) => c.eligibility !== "excluded";
    const named = new Set(keys.flatMap((k) => byName.get(k) ?? []).filter(visible));
    const active = explicit ? explicit.filter(visible) : [...named];
    // An alternative marketing name can coexist with a unique SKU. A name
    // identifying a different visible card is contradictory evidence.
    if (explicit && active.length && named.size && !active.some((c) => named.has(c))) {
      conflicts.add(p);
      active.push(...named);
    }
    if (active.length > 64) {
      ctx.diagnostic("LIMIT_REACHED", "blocks", p.evidenceIds[0]);
      matches.set(p, []);
      continue;
    }
    if (explicit) identified.add(p);
    else if (p.fields.sku && active.some((c) => c.skus?.size && (!hasSku || c.sku !== sku.trim())))
      conflicts.add(p);
    matches.set(p, active);
    for (const c of active) used.set(c, (used.get(c) ?? 0) + 1);
  }
  // Names that do not agree word for word: see identity.js. A product with any
  // exact, ambiguous or conflicting candidate keeps that result.
  const products = [...matches.keys()];
  const shortened = shortenedNames(
    ctx,
    products.filter((p) => !p.uncertain),
    cards.filter((c) => c.eligibility !== "excluded"),
    (p) => scalar(p, "name"),
    byId,
  );
  for (const [p, card] of shortened) {
    if (matches.get(p).length || used.has(card) || p.fields.sku?.length || card.skus?.size)
      continue;
    matches.set(p, [card]);
    used.set(card, 1);
  }
  const composed = composedNames(
    ctx,
    products.filter((p) => !p.uncertain && !matches.get(p).length && !p.fields.sku?.length),
    cards.filter((c) => c.eligibility !== "excluded" && !used.has(c) && !c.skus?.size),
    (p) => scalar(p, "name"),
  );
  for (const [p, { card, label }] of composed) {
    matches.set(p, [card]);
    used.set(card, 1);
    // An offer may name the same product by the whole line and heading.
    if (label) card.labels.push(label + " " + card.name);
    else card.labels = [...(card.labels ?? []), scalar(p, "name")];
  }
  for (const { product, card, evidenceIds } of chosenVariant(ctx, products, cards, {
    matches,
    used,
    parents,
    nameOf: (p) => scalar(p, "name"),
  })) {
    matches.set(product, [card]);
    used.set(card, 1);
    card.labels = [...(card.labels ?? []), scalar(product, "name")];
    card.evidenceIds.push(...evidenceIds);
  }
  const paired = new Map();
  for (const [p, options] of matches) {
    const same =
      options.length === 1 &&
      used.get(options[0]) === 1 &&
      options[0].eligibility === "eligible" &&
      ctx.complete("headings") &&
      !p.uncertain &&
      !conflicts.has(p);
    const card = identity(ctx, p, options, same, identified.has(p), conflicts.has(p));
    if (!card) {
      // Preserve a bounded, per-declaration reason even before a card exists.
      const blocked = p.relations.filter((edge) => edge.property === "offers" && byId.has(edge.to));
      if (blocked.length > 64) ctx.diagnostic("LIMIT_REACHED", "offers", p.evidenceIds[0]);
      else
        for (const { to } of blocked) {
          const sd = byId.get(to);
          for (const [axis, field] of [
            ["AMOUNT", "price"],
            ["CURRENCY", "priceCurrency"],
            ["PERIOD", "period"],
            ["ROLE", "role"],
            ["CONDITIONS", "conditions"],
          ]) {
            ctx.result({
              ruleId: "OFFER." + axis,
              status: "UNKNOWN",
              basis: "consistency",
              severity: "info",
              subjectId: to,
              productId: p.id,
              offerId: to,
              propertyKey: field,
              reasonCode:
                options.length === 1 && options[0].blockedBy
                  ? options[0].blockedBy
                  : options.length
                    ? "AMBIGUOUS_PRODUCT"
                    : "MISSING_HTML_PRODUCT",
              explanation:
                options.length === 1 && options[0].blockedBy
                  ? "Není doložena účinnost tabulky v okamžiku snímku."
                  : "Bez ověřené identity produktu nelze vybrat protějšek nabídky.",
              expected: { state: "unavailable" },
              actual: { state: "unavailable" },
              context: { paired: false, productName: scalar(p, "name") },
              evidenceIds: [
                ...p.evidenceIds,
                ...sd.evidenceIds,
                ...options.flatMap((c) => c.evidenceIds),
              ],
              sections: ["offers", "structuredData"],
            });
          }
        }
      // A single candidate with incomplete evidence can still explain why a
      // requested comparison is unknown. Do not select among alternatives.
      if (options.length === 1 && used.get(options[0]) === 1)
        compareProperties(ctx, { ...p, uncertain: true }, options[0], byId, [], shared);
      continue;
    }
    paired.set(card, p);
  }
  const ownership = owners.size ? ownershipIndex(ctx, cards, productKeys, paired, owners) : null;
  for (const [card, p] of paired) {
    const groups = parents.get(p.id) ?? [];
    compareProperties(ctx, p, card, byId, groups, shared);
    const offers = [];
    for (const edge of relationsOf(p)) {
      const o = byId.get(edge.to);
      if (edge.property !== "offers" || !["Offer", "AggregateOffer"].includes(o?.kind)) continue;
      offers.push({
        ...o,
        ownership: ownership(p, card, o),
        evidenceIds: [...o.evidenceIds, ...(edge.evidenceIds ?? [edge.evidenceId])],
      });
    }
    if (offers.length || card.prices.length)
      compareOffers(
        ctx,
        {
          ...p,
          evidenceIds: [
            ...p.evidenceIds,
            ...card.evidenceIds,
            ...(p.fields.name ?? []).map((x) => x.evidenceId),
          ],
        },
        offers,
        card.prices,
        byId,
      );
  }
  // Never claim that every HTML card must have a schema.org declaration.
  for (const card of cards) {
    if (
      used.has(card) ||
      card.eligibility !== "eligible" ||
      (!card.prices.length && !card.values.size)
    )
      continue;
    const complete = ctx.complete("blocks") && !matches.size;
    ctx.result({
      ruleId: "PRODUCT.IDENTITY",
      status: complete ? "NOT_APPLICABLE" : "UNKNOWN",
      subjectId: card.id,
      productId: card.id,
      propertyKey: "identity",
      basis: "consistency",
      severity: "info",
      context: { productName: card.name, cardId: card.nodeId },
      expected: { state: "present", original: card.name, evidenceIds: card.evidenceIds },
      actual: { state: complete ? "absent" : "unavailable" },
      evidenceIds: [...card.evidenceIds, ctx.evidence("blocks", null, { field: "Product" })],
      sections: ["structuredData", "offers"],
      reasonCode: complete ? "MISSING_OPTIONAL_PRODUCT" : "NO_CONFIRMED_COUNTERPART",
      explanation: complete
        ? "Ve strukturovaných datech chybí nepovinná deklarace produktu."
        : "Pro kartu nelze potvrdit protějšek ve strukturovaných datech.",
    });
  }
  return cards;
}
