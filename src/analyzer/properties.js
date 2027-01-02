import { compareAxis } from "./comparison.js";
import { append } from "./html.js";
import { unverifiableScope } from "./scopes.js";
import { details } from "./details.js";
import { clean, propertyKey, quantities, typedValue, channelReadings } from "./values.js";

export function scalar(entity, key) {
  const values = entity.fields[key] ?? [];
  return new Set(values.map((x) => x.value)).size === 1 ? values[0].value : undefined;
}

function sourceValues(ctx, entity, byId) {
  const values = new Map();
  const subject = scalar(entity, "name");
  function add(key, label, original, fact, evidenceIds, uncertain = false) {
    if (!key) return;
    const state = ctx.masked(original)
      ? "masked"
      : uncertain || fact?.qualifier === "ambiguous"
        ? "ambiguous"
        : original == null
          ? "absent"
          : clean(original) === ""
            ? "empty"
            : !fact
              ? "unavailable"
              : "present";
    const value = {
      state,
      original,
      normalized: fact?.normalized,
      unit: fact?.unit,
      qualifier: fact?.qualifier,
      evidenceIds,
    };
    ctx.claim({
      subjectId: entity.id,
      propertyKey: key,
      originalLabel: label,
      value,
      context: { kind: entity.kind },
      evidenceIds,
      eligibility: state === "present" ? "eligible" : "unknown",
      sourceKind: "structured",
    });
    append(values, key, value);
  }
  for (const edge of entity.relations) {
    if (edge.property !== "additionalProperty") continue;
    const pv = byId.get(edge.to);
    if (!pv) continue;
    const label = scalar(pv, "name") ?? scalar(pv, "propertyID");
    if (!label || ctx.masked(label)) {
      ctx.diagnostic("UNAVAILABLE_PROPERTY_LABEL", "blocks", edge.evidenceId);
      continue;
    }
    const key = propertyKey(label);
    const unit = scalar(pv, "unitText") ?? scalar(pv, "unitCode");
    const readings = pv.fields.value ?? [];
    const unsafe =
      pv.uncertain ||
      pv.relations.some((e) => e.property === "value") ||
      !!pv.fields.minValue ||
      !!pv.fields.maxValue ||
      pv.fields.unitText?.length > 1 ||
      pv.fields.unitCode?.length > 1;
    const refs = [
      edge.evidenceId,
      ...pv.evidenceIds,
      ...["name", "propertyID", "unitText", "unitCode"].flatMap((k) =>
        (pv.fields[k] ?? []).map((x) => x.evidenceId),
      ),
    ];
    for (const reading of readings.length ? readings : [{}]) {
      const evidenceIds = [...refs, ...(reading.evidenceId ? [reading.evidenceId] : [])];
      for (const fact of details(reading.value, label))
        add(fact.key, label, reading.value, fact, evidenceIds, unsafe);
      const counts = channelReadings(key, reading.value, subject, unit);
      if (counts.length) {
        for (const count of counts)
          add(count.key, label, reading.value, count, evidenceIds, unsafe);
      } else
        add(key, label, reading.value, typedValue(key, reading.value, unit), evidenceIds, unsafe);
    }
  }
  // Direct schema.org fields remain distinct from the inventory of labels.
  // Only test a scalar against HTML explicitly labelled with the same property.
  for (const [label, fields] of Object.entries(entity.fields)) {
    if (["name", "@id", "@type", "additionalProperty", "sku"].includes(label)) continue;
    for (const { value, evidenceId } of fields) {
      if (label === "description" && typeof value === "string" && entity.kind !== "ProductGroup") {
        for (const fact of quantities(value, undefined, subject)) {
          if (fact.key !== "price") add(fact.key, label, value, fact, [evidenceId]);
        }
        for (const fact of details(value)) add(fact.key, label, value, fact, [evidenceId]);
      } else {
        const key = propertyKey(label);
        if (key) add(key, label, value, typedValue(key, value), [evidenceId]);
      }
    }
  }
  return values;
}

const decimalField = (value) => /^[-+]?\d+(?:[.,]\d+)?$/u.test(clean(value));
const signature = (v) => JSON.stringify([v.normalized, v.unit, v.qualifier]);
function unique(values) {
  if (!values.length) return null;
  const evidenceIds = values.flatMap((x) => x.evidenceIds);
  if (new Set(values.map(signature)).size > 1 || new Set(values.map((x) => x.state)).size > 1)
    return { state: "ambiguous", evidenceIds };
  return { ...values[0], evidenceIds };
}

// The property key has already scoped the lookup. Compare units and
// qualifiers separately from the numbers they qualify.
function semanticAxis(value) {
  return {
    state: value.qualifier === "ambiguous" ? "ambiguous" : value.state,
    normalized: value.qualifier == null ? null : JSON.stringify([value.unit, value.qualifier]),
  };
}

// Keep a bounded sample of related HTML observations as context, never as
// the expected value. E.g. an HD subtotal is not an alternative total.
function relatedScopes(card, family, key) {
  const scopes = [];
  for (const [propertyKey, rows] of card.values) {
    if (propertyKey === key || !propertyKey.startsWith(family)) continue;
    for (const { eligibility, value } of rows) {
      if (eligibility === "excluded") continue;
      const { normalized, unit, qualifier, evidenceIds } = value;
      scopes.push({ propertyKey, eligibility, normalized, unit, qualifier, evidenceIds });
      if (scopes.length === 8) return scopes;
    }
  }
  return scopes;
}

export function compareFact(
  ctx,
  {
    ruleId,
    key,
    card,
    product,
    subjectId,
    actual,
    context = {},
    extraEvidence = [],
    required = false,
    expected,
    partial = false,
  },
) {
  const html = card?.values.get(key) ?? [];
  const eligible = html.filter((x) => x.eligibility === "eligible").map((x) => x.value);
  const reference = expected ??
    unique(eligible) ?? {
      state: html.length ? "unavailable" : "absent",
      evidenceIds: html.flatMap((x) => x.value.evidenceIds),
    };
  const missing = actual.state === "absent" || actual.state === "empty";
  const meta = ruleId === "META.MATCH";
  const family = /^(channels|speed|data)\./u.exec(key)?.[0];
  const semantics = compareAxis(semanticAxis(reference), semanticAxis(actual));
  const htmlScopes =
    family && reference.state === "absent" && card ? relatedScopes(card, family, key) : [];
  let status = "UNKNOWN",
    reasonCode = "INSUFFICIENT_EVIDENCE",
    explanation = "Pro stejný produkt a kontext není dostatek srovnatelných údajů.";
  if (partial || !card || card.eligibility !== "eligible") {
    explanation = "Propojení produktu nebo úplnost podkladů nelze ověřit.";
    reasonCode = "UNVERIFIED_CONTEXT";
  } else if (html.some((x) => x.restriction) && !eligible.length) {
    reasonCode = html.find((x) => x.restriction).restriction;
    explanation =
      reasonCode === "UNSETTLED_COUNTER"
        ? "Chybí doklad o dokončení animovaného počítadla. Vznikne, když animace proběhne mezi dvěma analýzami téže stránky."
        : "Kontext položky omezuje rozsah počtu.";
  } else if (
    htmlScopes.length ||
    (family && (key.endsWith(".unknown") || actual.qualifier === "ambiguous"))
  ) {
    explanation =
      "Údaje popisují odlišné nebo nejasně vymezené části nabídky. Pro porovnání chybí protějšek stejného významu.";
    reasonCode = "UNVERIFIED_SCOPE";
  } else if (reference.state !== "present") {
    reasonCode =
      reference.state === "ambiguous"
        ? "CONFLICTING_HTML"
        : reference.state === "absent"
          ? "MISSING_HTML"
          : "UNAVAILABLE_HTML";
    if (reference.state === "ambiguous")
      ctx.diagnostic("CONFLICTING_HTML", "comparison", reference.evidenceIds[0]);
    explanation =
      reference.state === "ambiguous"
        ? "Viditelné hodnoty si odporují."
        : reference.state === "absent"
          ? "Ve viditelném obsahu chybí protějšek."
          : "Zdroj v HTML je skrytý nebo jeho viditelnost není doložena.";
  } else if (family && semantics === "different") {
    reasonCode = "DIFFERENT_MEASUREMENT";
    explanation =
      "Údaje se liší jednotkou nebo významem čísla. Přesnou hodnotu nelze srovnávat s mezí.";
  } else if (ctx.sharedText(reference.evidenceIds, actual.evidenceIds)) {
    reasonCode = "SHARED_TEXT_SOURCE";
    explanation = "Deklarace i HTML vycházejí ze stejného textového uzlu.";
  } else if (missing && family && context.unresolvedScopes?.length) {
    reasonCode = "UNVERIFIED_SCOPE";
    explanation = "Deklarace uvádí příbuznou veličinu s jiným nebo nejasným rozsahem.";
  } else if (missing) {
    status = required ? "FAIL" : "NOT_APPLICABLE";
    reasonCode = required ? "MISSING_REQUIRED_PROPERTY" : "MISSING_OPTIONAL_PROPERTY";
    explanation = required
      ? "Ve strukturovaných datech chybí požadovaná vlastnost."
      : "Ve strukturovaných datech chybí nepovinná vlastnost.";
  } else if (
    semantics === "equal" &&
    (!key.startsWith("property:") ||
      reference.normalized === actual.normalized ||
      (decimalField(reference.original) && decimalField(actual.original)))
  ) {
    const match = reference.normalized === actual.normalized;
    status = match ? "PASS" : "FAIL";
    reasonCode = match ? "VALUE_MATCH" : "VALUE_MISMATCH";
    explanation = match
      ? "Hodnota se shoduje s viditelným obsahem."
      : (meta ? "Údaj v metadatech" : "Údaj ve strukturovaných datech") +
        " se liší od viditelného obsahu. Očekáváno " +
        reference.normalized +
        ", nalezeno " +
        actual.normalized +
        ".";
  }
  const evidenceIds = [
    ...(product?.evidenceIds ?? []),
    ...(card?.evidenceIds ?? []),
    ...reference.evidenceIds,
    ...actual.evidenceIds,
    ...extraEvidence,
    ...htmlScopes.flatMap((item) => item.evidenceIds),
  ];
  if (reference.state === "absent") evidenceIds.push(ctx.evidence("visible", null, { field: key }));
  ctx.result({
    ruleId,
    status,
    reasonCode,
    explanation,
    severity: status === "FAIL" ? "error" : "info",
    basis: "consistency",
    subjectId,
    productId: product?.id ?? card?.id,
    propertyKey: key,
    context: {
      productName: card?.name ?? scalar(product ?? { fields: {} }, "name"),
      cardId: card?.nodeId,
      ...(htmlScopes.length ? { htmlScopes } : {}),
      ...context,
    },
    expected: reference,
    actual,
    evidenceIds,
    sections: meta ? ["metadata"] : ["structuredData", "offers"],
  });
}

export function compareProperties(ctx, product, card, byId, parents, shared) {
  const values = sourceValues(ctx, product, byId);
  // A group is evidence of a shared attribute only if the variant does
  // not declare a different value and the attribute is not a variation.
  if (parents.length === 1 && !parents[0].uncertain) {
    const group = parents[0];
    if (!shared.has(group)) {
      const varied = new Set(
        (group.fields.variesBy ?? []).map((x) => propertyKey(String(x.value).split("/").pop())),
      );
      shared.set(group, { varied, common: sourceValues(ctx, group, byId) });
    }
    const { varied, common } = shared.get(group);
    for (const key of card.values.keys()) {
      if (
        !common.has(key) ||
        varied.has(key) ||
        varied.has("property:additionalproperty") ||
        key.startsWith("property:")
      )
        continue;
      const items = common.get(key);
      if (values.has(key)) {
        if (signature(items[0]) !== signature(values.get(key)[0]))
          ctx.diagnostic("GROUP_CONFLICT", "blocks", items[0].evidenceIds[0]);
        continue;
      }
      values.set(key, items);
    }
  }
  // "obsahuje 1 GB dat …" in a description repeats the value of a labelled
  // property. Once that property is confirmed, the looser wording adds nothing.
  const confirmed = (key) => {
    if (!key.endsWith(".unknown")) return false;
    const family = key.split(".")[0] + ".";
    const known = [...values].filter(
      ([k]) => k !== key && k.startsWith(family) && !unverifiableScope(k),
    );
    return values.get(key)?.every(
      (v) =>
        v.normalized != null &&
        known.some(([k, rows]) => {
          const html = unique(
            (card.values.get(k) ?? [])
              .filter((x) => x.eligibility === "eligible")
              .map((x) => x.value),
          );
          const own = unique(rows);
          return (
            own?.state === "present" &&
            html?.state === "present" &&
            [own, html].every((x) => x.normalized === v.normalized && x.unit === v.unit)
          );
        }),
    );
  };
  for (const key of new Set([
    ...values.keys(),
    ...card.values.keys(),
    ...ctx.policy.requiredProperties,
  ])) {
    const required = ctx.policy.requiredProperties.includes(key);
    if (confirmed(key)) continue;
    if (key.startsWith("property:") && !card.values.has(key) && !required) continue;
    const actual = unique(values.get(key) ?? []) ?? {
      state: "absent",
      evidenceIds: [ctx.evidence("blocks", null, { field: key })],
    };
    const missing = ["empty", "absent"].includes(actual.state);
    const textsComplete = ["visible", "hiddenTexts", "additionalTexts"].every(ctx.complete);
    compareFact(ctx, {
      ruleId: "PROPERTY.MATCH",
      key,
      card,
      product,
      subjectId: product.id,
      actual,
      context: missing
        ? {
            unresolvedScopes: [...values.keys()].filter(
              (k) => k !== key && k.split(".")[0] === key.split(".")[0],
            ),
          }
        : {},
      required,
      partial: product.uncertain || !textsComplete || (missing && !ctx.complete("blocks")),
    });
  }
}
