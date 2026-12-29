import { compareAxis } from "./comparison.js";
import { omittedWords } from "./identity.js";
import { clean, productKey } from "./values.js";

// Offer.name names an offer, not necessarily its product. Use product
// labels only as consistency checks on an independently established edge.
// Keep digits, word boundaries, bundle components and model suffixes intact.
// "100 GB dat" and "100 GB" name the same volume.
const key = (name) => productKey(name).replace(/(?<=\d (?:gb|mb)) dat(?= |$)/gu, "");
const axis = (normalized) => (normalized ? { state: "present", normalized } : null);
const priceLabel =
  /(?:^|[ (])(?:(?:akční|běžná|původní|standardní|zvýhodněná|měsíční|roční) )?cena(?:[ )]|$)/u;

function subjects(text) {
  const segments = clean(text).split(/\s+[–—-]\s+|\s*[:|]\s*/u);
  const names = [];
  let explicit = false;
  for (const [i, part] of segments.entries()) {
    const price = priceLabel.exec(part);
    if (price?.index === 0) {
      // A promotion may mention an add-on or the basis of a discount.
      // Do not search that clause for arbitrary product substrings.
      const target = part.slice(price[0].length);
      if (/^pro (?:tarif|produkt|službu|variantu) /u.test(target)) {
        explicit = true;
        names.push(key(target.replace(/^pro (?:produkt|službu|variantu|tarif) /u, "")));
      } else if (!i && !target) continue;
      else if (!i && target) names.push(key(target.replace(/^pro /u, "")));
      break;
    }
    const label = part.slice(0, price?.index ?? part.length);
    if (/^(?:tarif|produkt|služba|varianta)(?: |$)/u.test(label)) explicit = true;
    if (label) names.push(key(label));
    if (price) break;
  }
  return { names, explicit };
}

function skuOf(ctx, entries) {
  if (!entries?.length) return null;
  const values = new Set();
  for (const { value } of entries) {
    if (typeof value !== "string" || !value.trim() || ctx.masked(value)) return null;
    values.add(value.trim());
  }
  return values.size === 1 ? values.values().next().value : null;
}

// A unique card and its entity share one ID. A sibling remains a possible
// veto even if only its heading or only its declaration survived collection.
export function ownershipIndex(ctx, cards, productKeys, paired, owners) {
  const exact = new Map(),
    shortened = new Map(),
    stems = new Map(),
    skus = new Map();
  function index(map, label, owner) {
    if (!label) return;
    if (!map.has(label)) map.set(label, new Map());
    map.get(label).set(owner.id, owner);
  }
  function register(owner, labels, sku) {
    if (sku) index(skus, sku, owner);
    for (const name of labels) {
      if (!name || name.length > 512) continue;
      const label = key(name);
      index(exact, label, owner);
      const base = label.split(" + ")[0];
      if (base !== label) index(shortened, base, owner);
      index(stems, label.split(" ")[0], owner);
    }
  }
  const cardsByProduct = new Map();
  for (const card of cards) {
    if (card.eligibility !== "eligible") continue;
    const product = paired.get(card);
    if (product) cardsByProduct.set(product, card);
    register(
      { id: product?.id ?? card.id, name: card.name, evidenceIds: card.evidenceIds },
      [card.key, ...(card.labels ?? [])],
      card.sku,
    );
  }
  for (const [p, keys] of productKeys) {
    if (p.uncertain) continue;
    const alternate = (p.fields.alternateName ?? []).filter(
      (x) => typeof x.value === "string" && !ctx.masked(x.value),
    );
    register(
      {
        id: p.id,
        name: p.fields.name?.[0]?.value,
        evidenceIds: [
          ...p.evidenceIds,
          ...(cardsByProduct.get(p)?.evidenceIds ?? []),
          ...[...(p.fields.name ?? []), ...alternate, ...(p.fields.sku ?? [])].map(
            (x) => x.evidenceId,
          ),
        ],
      },
      [...keys, ...alternate.map((x) => x.value)],
      skuOf(ctx, p.fields.sku),
    );
  }

  // An offer can call its product by a shorter name, or by the family and the
  // heading of its card. The name must fit this product and no other one.
  const known = [...productKeys.keys()]
    .map((p) => ({ p, name: p.fields.name?.[0]?.value, card: cardsByProduct.get(p) }))
    .filter((x) => typeof x.name === "string" && x.name.length <= 512 && !ctx.masked(x.name));
  const partialNames = new Map();
  function fits({ name, card }, label) {
    const full = key(name);
    if (/\d/u.test(label) && omittedWords(label, full)) return true;
    const heading = card && key(card.name);
    if (!heading || !heading.includes(" ") || !label.endsWith(" " + heading)) return false;
    const family = label.slice(0, -heading.length - 1);
    return full.startsWith(family + " ");
  }
  function shortName(label) {
    if (known.length > 64) return null;
    if (!partialNames.has(label)) {
      const owners = known.filter((x) => fits(x, label));
      const foreign = cards.some(
        (c) => c.eligibility === "eligible" && !paired.has(c) && key(c.name) === label,
      );
      partialNames.set(label, owners.length === 1 && !foreign ? owners[0].p : null);
    }
    return partialNames.get(label);
  }

  return function ownership(p, card, offer) {
    const names = offer.fields.name ?? [],
      codes = offer.fields.sku ?? [],
      links = owners.get(offer.id) ?? [];
    const proof = new Set();
    const competing = new Map();
    const problems = new Set();
    const subjectsOf = new Set();
    let state = "present";
    function reject(reason, conflict = false) {
      problems.add(reason);
      if (conflict || state !== "conflict") state = conflict ? "conflict" : "ambiguous";
    }
    function check(candidates, reason) {
      if (!candidates?.size) return;
      if (candidates.size > 64) return reject("limit");
      for (const other of candidates.values()) {
        if (other.id === p.id) continue;
        competing.set(other.id, other.name);
        for (const id of other.evidenceIds) proof.add(id);
        reject(reason, !candidates.has(p.id));
      }
    }
    if (links.length > 1) {
      // The graph already coalesces direct offers and inverse itemOffered
      // edges to the same entity.
      for (const { product, edge } of links.slice(0, 64)) {
        for (const id of edge.evidenceIds ?? [edge.evidenceId]) proof.add(id);
        for (const row of product.fields.name ?? []) proof.add(row.evidenceId);
        if (product !== p) competing.set(product.id, product.fields.name?.[0]?.value);
      }
      reject("owners", true);
    }
    if (names.length > 64 || codes.length > 64) reject("limit");
    for (const { value, evidenceId } of names.slice(0, 64)) {
      proof.add(evidenceId);
      if (typeof value !== "string" || ctx.masked(value) || value.length > 512) {
        reject("unreadable-name");
        continue;
      }
      const { names: labels, explicit } = subjects(value);
      // Test complete terminal subjects, retaining model numbers. A source
      // tariff in a transfer clause is not the owner of the selling price.
      const subject = key(
        clean(value)
          .split(/ (?:při přechodu z|při převodu z) /u)[0]
          .split(/ [–—-] /u)[0],
      );
      const tokens = subject.split(" ");
      for (let i = 0; i < tokens.length - 1; i++) {
        const found = exact.get(tokens.slice(i).join(" "));
        if (found) {
          check(found, "name");
          break;
        }
      }
      const spoken = clean(value).split(/ [–—-] /u)[0];
      let matched = false,
        partial = explicit;
      for (const label of labels) {
        // Preserve the longest complete product name before testing its
        // shortened form. Do not truncate a model number or a "Pro" suffix.
        const title = label.replace(
          / \(?(?:samostatně|v o2 spolu|bez o2 spolu|měsíčně|ročně|pro (?:nové|stávající) zákazníky|na prvn\p{L}*)(?: |\)|$).*/u,
          "",
        );
        const known =
          exact.get(label) ?? exact.get(title) ?? shortened.get(label) ?? shortened.get(title);
        if (known) {
          check(known, "name");
          matched = true;
          if (label === key(spoken)) subjectsOf.add(spoken);
          continue;
        }
        if (shortName(title) === p) {
          matched = true;
          if (label === key(spoken)) subjectsOf.add(spoken);
          continue;
        }
        if (stems.get(label.split(" ")[0])?.has(p.id)) partial = true;
      }
      if (!matched && partial) reject("partial-name");
    }
    if (codes.length) {
      const declared = p.fields.sku ?? [];
      for (const row of [...codes, ...declared]) proof.add(row.evidenceId);
      const sku = skuOf(ctx, codes),
        declaredSku = skuOf(ctx, declared),
        productSku = declaredSku ?? card.sku;
      if (!sku || (declared.length && !declaredSku)) reject("unreadable-sku");
      check(skus.get(sku), "sku");
      if (compareAxis(axis(productSku), axis(sku)) === "different") reject("sku", true);
    }
    return {
      state,
      cardName: card.name,
      subjects: [...subjectsOf],
      offerNames: names.slice(0, 64).map((row) => row.value),
      ...(problems.size
        ? {
            problems: [...problems].sort(),
            competing: [...competing].map(([id, name]) => ({ id, name })),
          }
        : {}),
      evidenceIds: [...proof],
    };
  };
}
