// Local Schema.org profile, not a general RDF or JSON-LD processor. Only emitted
// Collector fields are input. In particular we never dereference a context, IRI
// or itemref, nor attempt to recover anything from the page.
const object = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const string = (value) => typeof value === "string";
const schema = /^https?:\/\/schema\.org\/?$/i;
const fullName = /^https?:\/\/schema\.org\/([^/#?:]+)$/i;
const pointerKey = (key) => key.replaceAll("~", "~0").replaceAll("/", "~1");
const inferred = new Map([
  ["hasVariant", "Product"],
  ["isVariantOf", "ProductGroup"],
  ["offers", "Offer"],
  ["additionalProperty", "PropertyValue"],
  ["priceSpecification", "PriceSpecification"],
]);
const inverse = new Map([
  ["isVariantOf", "hasVariant"],
  ["itemOffered", "offers"],
]);
const supertypes = new Map([
  ["ProductGroup", "Product"],
  ["ProductModel", "Product"],
  ["AggregateOffer", "Offer"],
  ["UnitPriceSpecification", "PriceSpecification"],
  ["CompoundPriceSpecification", "PriceSpecification"],
]);
const roles = new Set([...supertypes.keys(), ...supertypes.values(), "Service", "PropertyValue"]);

// Keep all the declared types in fields. Pick the most specific known role
// independently of ordering. Two unrelated commerce roles cannot safely merge.
function role(names, merging = false) {
  const types = new Set(names.filter((name) => name && name !== "Thing"));
  for (const type of types) types.delete(supertypes.get(type));
  if (merging && types.size > 1) return null;
  const business = [...types].filter((name) => roles.has(name));
  return business.length > 1 ? null : (business[0] ?? types.values().next().value ?? "Thing");
}

function node(kind, proof, uncertain = false) {
  return { kind, fields: Object.create(null), relations: [], evidenceIds: [proof], uncertain };
}
function field(entity, key, item) {
  (entity.fields[key] ??= []).push(item);
}

const reasons = {
  INVALID_JSON_OMITTED: "Collector původní JSON nevydal. Obsah ani příčinu nelze ověřit.",
  INVALID_JSON: "Vydaný text nelze přečíst jako JSON.",
  DUPLICATE_JSON_KEYS: "Opakované klíče JSON přepsaly hodnoty. Jejich původ nelze ověřit.",
  UNSUPPORTED_CONTEXT: "Význam některých jmen nelze ověřit v místním profilu Schema.org.",
  UNSUPPORTED_STRUCTURE: "Deklarace používá strukturu mimo podporovaný profil.",
  INVALID_SCOPE: "U vlastnosti chybí ověřitelný uzel, hodnota nebo rozsah.",
  NUMBER_PRECISION: "Zpracování JSON nezaručuje přesnou číselnou hodnotu.",
  LIMIT_REACHED: "Deklarace překročila bezpečný rozsah analýzy.",
  CONFLICTING_TYPES: "Jednomu identifikátoru odpovídají neslučitelné typy.",
  UNRESOLVED_REFERENCE: "Cíl vazby nelze z údajů tohoto snímku bezpečně určit.",
  RELATION_CONFLICT: "Deklarovaná vazba odporuje identitě nebo typům propojených entit.",
  RELATION_CONFIRMED: "Oba konce deklarované vazby jsou doloženy.",
  READABLE: "Vydané údaje bloku jsou čitelné.",
  NO_DECLARATION: "V kontrolovaném rozsahu není taková deklarace.",
  INCOMPLETE_SCOPE: "Rozsah dostupných deklarací není úplný.",
};
function verdict(ctx, ruleId, status, reasonCode, evidenceIds, details = {}) {
  ctx.result({
    ruleId,
    status,
    reasonCode,
    evidenceIds,
    explanation: reasons[reasonCode],
    severity: status === "FAIL" ? "error" : status === "UNKNOWN" ? "warning" : "info",
    basis: "axo",
    sections: ["structuredData"],
    ...details,
  });
}

// Duplicate keys cannot be identified from the parsed object alone. Collector
// flags rewritten blocks. Also catch duplicates in damaged transport by counting
// colons outside JSON strings, including keys with different escape spellings.
function keyCount(text) {
  let count = 0,
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    if (quoted && text[i] === "\\") i++;
    else if (text[i] === '"') quoted = !quoted;
    else if (!quoted && text[i] === ":") count++;
  }
  return count;
}

class Unsupported extends Error {}
function limit() {
  throw new Unsupported("LIMIT_REACHED");
}
function parseJSON(source) {
  const { block, ctx } = source;
  if (block.diagnostic === "invalid-json-omitted") throw new Unsupported("INVALID_JSON_OMITTED");
  let count = 0;
  const data = JSON.parse(block.raw, (key, value, meta) => {
    source.consume();
    if (object(value)) count += Object.keys(value).length;
    // Decimal money must never pass through a rounded binary representation.
    // On older JS engines the original lexeme may be unavailable.
    if (typeof value !== "number") return value;
    if (Number.isSafeInteger(value) && /^-?\d+$/.test(meta?.source ?? "")) return value;
    if (!meta?.source) throw new Unsupported("NUMBER_PRECISION");
    return meta.source;
  });
  const damaged = block.diagnostic === "duplicate-json-keys" || keyCount(block.raw) !== count;
  if (damaged) source.problem("DUPLICATE_JSON_KEYS");

  function proof(pointer, value) {
    source.address(pointer);
    return ctx.evidence("blocks", block, {
      field: "raw",
      pointer,
      ...(string(value) ? { excerpt: value } : {}),
    });
  }
  // Equal same-block fragments have the same base. Never compare a fragment
  // with an absolute IRI, resolve against location.href or cross script scopes.
  function identity(id) {
    if (!string(id) || ctx.masked(id) || /[\s<>\\]/.test(id) || id.length > 2048) return null;
    if (/^urn:[^:]+:.+/i.test(id)) return "iri:" + id;
    if (/^https?:\/\/[^/?#]+/i.test(id)) {
      try {
        const url = new URL(id);
        if (!url.username && !url.password) return "iri:" + id;
      } catch {
        return null;
      }
    }
    if (/^(?:#|_:).+/.test(id)) return "local:" + source.index + ":" + id;
    return null;
  }
  function visit(value, pointer, scope, depth, parent, property, reversed = false) {
    if (depth > 48 || pointer.length > 4096) limit();
    if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i++)
        visit(value[i], pointer + "/" + i, scope, depth + 1, parent, property, reversed);
      return;
    }
    if (!object(value)) {
      if (!parent) return source.problem("UNSUPPORTED_STRUCTURE");
      if (reversed) {
        parent.uncertain = true;
        return source.problem("UNSUPPORTED_STRUCTURE");
      }
      const evidenceId = proof(pointer, value);
      field(parent, property, { value, evidenceId });
      if (inferred.has(property) || inverse.has(property))
        source.edge(parent, property, null, evidenceId, reversed);
      return;
    }
    if (scope !== "inventory" && Object.hasOwn(value, "@context")) {
      const context = value["@context"];
      const vocab =
        object(context) && Object.keys(context).length === 1 ? context["@vocab"] : context;
      scope = string(vocab) && schema.test(vocab) ? "schema" : "unsupported";
      if (scope === "unsupported") source.problem("UNSUPPORTED_CONTEXT");
    }
    const keys = Object.keys(value).filter((key) => key !== "@context" && key !== "@graph");
    if (Object.hasOwn(value, "@graph")) {
      if (keys.length || parent) {
        source.problem("UNSUPPORTED_STRUCTURE");
        scope = "inventory";
        if (parent) source.edge(parent, property, null, proof(pointer), reversed);
      }
      visit(value["@graph"], pointer + "/@graph", scope, depth + 1);
      return;
    }
    if (!keys.length) {
      if (parent) source.edge(parent, property, null, proof(pointer), reversed);
      return;
    }
    let uncertain = damaged || scope === "unsupported" || scope === "inventory";
    function term(key) {
      const full = fullName.exec(key)?.[1];
      if (full) return full;
      if (scope !== "schema" || key.includes(":") || ctx.masked(key)) {
        uncertain = true;
        source.problem("UNSUPPORTED_CONTEXT");
      }
      return key;
    }
    if (Object.hasOwn(value, "@id") && !string(value["@id"]))
      throw new Unsupported("UNSUPPORTED_STRUCTURE");
    const id = identity(value["@id"]);
    if (Object.hasOwn(value, "@id") && !id) {
      uncertain = true;
      source.problem("UNRESOLVED_REFERENCE");
    }
    if (keys.length === 1 && keys[0] === "@id" && parent) {
      source.edge(
        parent,
        property,
        uncertain ? null : id,
        proof(pointer + "/@id", value["@id"]),
        reversed,
      );
      return;
    }
    const types = Object.hasOwn(value, "@type") ? [value["@type"]].flat() : [];
    if (types.some((t) => !string(t) || !t)) throw new Unsupported("UNSUPPORTED_STRUCTURE");
    const kind = types.length
      ? role(types.map(term))
      : !reversed && inferred.has(property)
        ? inferred.get(property)
        : "Thing";
    if (!kind) source.problem("CONFLICTING_TYPES");
    const mention = proof(pointer);
    const entity = node(kind ?? "Thing", mention, uncertain || !kind);
    source.add(entity, !uncertain && id);
    if (parent) source.edge(parent, property, entity, mention, reversed);
    for (const key of keys) {
      if (key.length > 512) limit();
      const path = pointer + "/" + pointerKey(key);
      if (key === "@reverse" && object(value[key])) {
        for (const [name, target] of Object.entries(value[key]))
          visit(target, path + "/" + pointerKey(name), scope, depth + 1, entity, term(name), true);
      } else {
        if (key.startsWith("@") && !["@type", "@id", "@value", "@language"].includes(key)) {
          uncertain = true;
          source.problem("UNSUPPORTED_STRUCTURE");
          continue;
        }
        visit(value[key], path, scope, depth + 1, entity, key.startsWith("@") ? key : term(key));
      }
    }
    entity.uncertain ||= uncertain;
  }
  visit(data, "", null, 0);
}

// Collector serializes just an opening tag with double-quoted allowlisted
// attributes. Inspect the local vocab attribute, never parse or render HTML.
// Inherited declarations and custom prefix maps are absent from this transport.
function localVocab(raw) {
  for (const match of raw.matchAll(/\s([\w-]+)="([^"]*)"/g))
    if (match[1] === "vocab") return schema.test(match[2]);
  return false;
}

function parseMarkup(source) {
  const { ctx, block } = source;
  const { kind, scopeId, evidence } = block;
  if (
    !Array.isArray(evidence) ||
    (scopeId != null && scopeId !== block.nodeId) ||
    (block.type && (!scopeId || !string(block.type)))
  )
    throw new Unsupported("INVALID_SCOPE");
  const micro = kind === "Microdata";
  const vocabulary = !micro && localVocab(block.raw);
  const og =
    !micro &&
    !scopeId &&
    evidence.length &&
    evidence.every((e) => string(e?.property) && e.property.startsWith("og:"));
  const types = string(block.type) ? block.type.trim().split(/\s+/).filter(Boolean) : [];
  let uncertain = false;
  function term(name, short) {
    const full = fullName.exec(name)?.[1];
    if (full || og) return full ?? name;
    if (!micro && /^schema:[\w-]+$/.test(name)) return name.slice(7);
    if (!short || name.includes(":") || ctx.masked(name)) {
      uncertain = true;
      source.problem("UNSUPPORTED_CONTEXT");
    }
    return name;
  }
  const type = og ? "OpenGraph" : role(types.map((t) => term(t, vocabulary)));
  if (!type) source.problem("CONFLICTING_TYPES");
  const entity = node(type ?? "Thing", source.proof, uncertain || !type);
  source.add(entity, scopeId ? kind + ":" + scopeId : null);
  // Collector can also emit the bare itemprop node behind an itemref. Its
  // scope and vocabulary come only from the scoped copy in evidence[].
  const short = micro ? !scopeId || types.some((t) => fullName.test(t)) : vocabulary;
  for (const [evidenceIndex, e] of evidence.entries()) {
    source.consume();
    if (
      !string(e?.property) ||
      !e.property ||
      !string(e.nodeId) ||
      !ctx.raw.nodes[e.nodeId] ||
      !string(e.via) ||
      (e.scopeId == null && !string(e.value))
    ) {
      uncertain = true;
      source.problem("INVALID_SCOPE");
      continue;
    }
    if (e.property.length > 512) limit();
    const property = term(e.property, short);
    const evidenceId = ctx.evidence("blocks", block, {
      field: "evidence",
      evidenceIndex,
      scopeId: scopeId ?? null,
      nodeId: e.nodeId,
      via: e.via,
      ...(e.nodeId !== block.nodeId
        ? { path: string(e.path) ? e.path : null, visibility: null }
        : {}),
      ...(string(e.value) ? { excerpt: e.value } : {}),
    });
    if (e.scopeId != null) {
      const valid = e.scopeId === e.nodeId && e.via === (micro ? "itemscope" : "typeof");
      source.edge(entity, property, valid ? kind + ":" + e.scopeId : null, evidenceId);
    } else {
      field(entity, property, {
        value: e.value,
        evidenceId,
        via: e.via,
        ...(string(e.text) ? { text: e.text } : {}),
      });
      if (inferred.has(property) || inverse.has(property))
        source.edge(entity, property, null, evidenceId);
    }
  }
  entity.uncertain ||= uncertain;
}

// Resolve identifiers only after seeing every block. A mention, a bare
// reference and a declaration are distinct; a bare reference creates no offer.
function resolve(ctx, declarations) {
  const groups = new Map(),
    entities = [],
    lookup = new Map();
  for (const { key, entity } of declarations) {
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(entity);
  }
  function emit(entity) {
    entity.id = "sd:" + (entities.length + 1);
    entities.push(entity);
    lookup.set(entity, entity);
  }
  for (const [key, members] of groups) {
    const first = members[0],
      type = role(
        members.map((d) => d.kind),
        true,
      );
    if (!type || (members.length > 1 && !key.startsWith("iri:") && !key.startsWith("local:"))) {
      for (const member of members) {
        member.uncertain = true;
        emit(member);
        ctx.diagnostic(
          type ? "INVALID_SCOPE" : "CONFLICTING_TYPES",
          "blocks",
          member.evidenceIds[0],
        );
      }
      continue;
    }
    first.kind = type;
    emit(first);
    lookup.set(key, first);
    for (let i = 1; i < members.length; i++) {
      const member = members[i];
      first.uncertain ||= member.uncertain;
      first.evidenceIds.push(...member.evidenceIds);
      for (const [name, items] of Object.entries(member.fields))
        for (const item of items) field(first, name, item);
      lookup.set(member, first);
    }
  }
  return { entities, lookup };
}

function contradictory(from, property, to) {
  if (
    from === to &&
    ["hasVariant", "offers", "additionalProperty", "priceSpecification"].includes(property)
  )
    return true;
  // Only rule out explicitly incompatible roles inside this small profile.
  // Schema.org domain/range is open, so an unfamiliar type alone proves nothing.
  if (!roles.has(to.kind)) return false;
  const target = inferred.get(property);
  return !!target && to.kind !== target && supertypes.get(to.kind) !== target;
}

function project(ctx, edges, lookup) {
  // One iteration per occurrence, no recursive walk of resolved references.
  // Both "offers" and inverse "itemOffered" can prove the same edge.
  const unique = new Map(),
    uncertainOffers = new Set();
  for (const edge of edges) {
    const { property, evidenceId } = edge;
    const from = lookup.get(edge.from),
      to = lookup.get(edge.to);
    const key = from && to ? JSON.stringify([from.id, property, to.id]) : evidenceId;
    if (!unique.has(key)) unique.set(key, { from, property, to, evidenceIds: [] });
    unique.get(key).evidenceIds.push(evidenceId);
  }
  for (const { from, property, to, evidenceIds } of unique.values()) {
    let status = "UNKNOWN",
      reason = "UNRESOLVED_REFERENCE";
    if (from && to && !from.uncertain && !to.uncertain) {
      if (contradictory(from, property, to)) {
        status = "FAIL";
        reason = "RELATION_CONFLICT";
      } else {
        status = "PASS";
        reason = "RELATION_CONFIRMED";
        from.relations.push({
          property,
          to: to.id,
          evidenceId: evidenceIds[0],
          ...(evidenceIds.length > 1 ? { evidenceIds } : {}),
        });
      }
    }
    if (status !== "PASS") {
      ctx.diagnostic(reason, "blocks", evidenceIds[0]);
      if (property === "priceSpecification" && from) uncertainOffers.add(from);
      if (property === "offers" && to) uncertainOffers.add(to);
    }
    verdict(
      ctx,
      "SD.RELATION",
      status,
      reason,
      [...evidenceIds, from?.evidenceIds[0], to?.evidenceIds[0]].filter(Boolean),
      {
        subjectId: from?.id,
        propertyKey: property,
        context: { targetId: to?.id ?? null },
        ...(status === "FAIL"
          ? { expected: { state: "present", to: inferred.get(property), distinct: true } }
          : {}),
        actual: {
          state: "present",
          from: from?.kind ?? null,
          to: to?.kind ?? null,
          ...(from && to ? { distinct: from !== to } : {}),
        },
      },
    );
  }
  // Keep the explicit Product -> Offer link independently of whether that
  // offer's economic terms can be established. Do this after projecting all
  // edges so that a permutation of the same declarations gives the same answer.
  for (const entity of uncertainOffers) entity.uncertain = true;
}

export function graph(ctx) {
  const declarations = [],
    edges = [];
  let remaining = 100000,
    characters = 8 * 1024 * 1024,
    addresses = 8 * 1024 * 1024;
  const consume = () => {
    if (--remaining < 0) limit();
  };
  // A short array under one long property path can otherwise expand to
  // hundreds of megabytes of repeated JSON pointers in the evidence index.
  const address = (pointer) => {
    if ((addresses -= pointer.length) < 0) limit();
  };
  for (const [index, block] of ctx.raw.blocks.entries()) {
    const proof = ctx.evidence("blocks", block, {
      field: block.kind === "JSON-LD" ? "raw" : "type",
    });
    if (remaining <= 0 || characters < 0 || addresses < 0) {
      ctx.diagnostic("LIMIT_REACHED", "blocks", proof);
      verdict(ctx, "SD.READABLE", "UNKNOWN", "LIMIT_REACHED", [proof], {
        context: { firstSkipped: block.occurrenceId, skipped: ctx.raw.blocks.length - index },
      });
      break;
    }
    const issues = new Set(),
      before = declarations.length,
      start = edges.length;
    const source = {
      block,
      ctx,
      index,
      proof,
      consume,
      address,
      problem: (code) => issues.add(code),
      add(entity, key) {
        declarations.push({ entity, key: key || entity });
      },
      edge(from, property, to, evidenceId, reversed = false) {
        if (inverse.has(property)) {
          reversed = !reversed;
          property = inverse.get(property);
        }
        edges.push(
          reversed
            ? { from: to, property, to: from, evidenceId }
            : { from, property, to, evidenceId },
        );
      },
    };
    try {
      consume();
      if (block.raw.length > 4 * 1024 * 1024 || (characters -= block.raw.length) < 0) limit();
      if (block.kind === "JSON-LD") parseJSON(source);
      else parseMarkup(source);
    } catch (error) {
      // Discard any partial graph from an interrupted block, never its peers.
      declarations.length = before;
      edges.length = start;
      if (error instanceof SyntaxError) issues.add("INVALID_JSON");
      else if (error instanceof Unsupported) issues.add(error.message);
      else if (error instanceof RangeError) issues.add("LIMIT_REACHED");
      else throw error;
    }
    for (const code of issues) ctx.diagnostic(code, "blocks", proof);
    const status = issues.has("INVALID_JSON") ? "FAIL" : issues.size ? "UNKNOWN" : "PASS";
    verdict(ctx, "SD.READABLE", status, issues.values().next().value ?? "READABLE", [proof], {
      context: { occurrenceId: block.occurrenceId, kind: block.kind },
    });
  }
  const { entities, lookup } = resolve(ctx, declarations);
  project(ctx, edges, lookup);
  function empty(rule) {
    const complete = ctx.complete("blocks");
    verdict(
      ctx,
      rule,
      complete ? "NOT_APPLICABLE" : "UNKNOWN",
      complete ? "NO_DECLARATION" : "INCOMPLETE_SCOPE",
      [ctx.evidence("blocks", null, { field: "blocks" })],
    );
  }
  if (!ctx.raw.blocks.length) empty("SD.READABLE");
  if (!edges.length) empty("SD.RELATION");
  return entities;
}
