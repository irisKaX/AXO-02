// These checks describe recorded markup, including hidden elements. They do
// not establish visibility of a product claim or calculate an accessible name.
const NA = "NOT_APPLICABLE";
function verdict(
  ctx,
  result,
  status,
  reasonCode,
  explanation,
  severity = status === "FAIL" ? "error" : "info",
) {
  ctx.result({ ...result, status, severity, reasonCode, explanation });
}

function textValue(ctx, row, field) {
  const original = row[field];
  if (original === null && (field === "alt" || row.key === "description"))
    return { state: "absent", original };
  if (typeof original !== "string") return { state: "unavailable" };
  const normalized = original.trim();
  // Only headings and title derive from child text. A masked descendant
  // cannot alter an independently recorded content or alt attribute.
  const fromChildren = field === "text" || row.key === "title";
  const masked = ctx.masked(original) || (fromChildren && !!ctx.raw.nodes[row.nodeId].omitted);
  return { state: masked ? "masked" : normalized ? "present" : "empty", original, normalized };
}

function checkText(ctx, base, value) {
  const result = { ...base, actual: value, expected: { state: "present", nonEmpty: true } };
  if (value.state === "absent")
    return verdict(
      ctx,
      result,
      "FAIL",
      "MISSING_CONTENT",
      "Prvku meta description chybí atribut content.",
    );
  if (value.state === "empty") {
    const suffix =
      base.sections[0] === "headings" ? " Přístupný název nelze z textu nadpisu určit." : "";
    return value.original === ""
      ? verdict(ctx, result, "FAIL", "EMPTY_TEXT", "Získaný text je prázdný." + suffix)
      : verdict(
          ctx,
          result,
          "FAIL",
          "WHITESPACE",
          "Text obsahuje pouze mezery nebo jiné bílé znaky." + suffix,
        );
  }
  if (!value.normalized?.replaceAll(ctx.raw.redaction.marker, "").trim())
    return verdict(
      ctx,
      result,
      "UNKNOWN",
      "TEXT_UNAVAILABLE",
      "Text nelze z neúplných nebo maskovaných podkladů ověřit.",
    );
  verdict(ctx, result, "PASS", "HAS_TEXT", "Prvek obsahuje neprázdný text.");
}

// Collector also records metadata in body and open shadow roots. A broken
// parent reference cannot be used as evidence of document-level absence.
export function inHead(raw, row) {
  if (row.path.includes(" › shadow")) return false;
  const node = raw.nodes[row.nodeId];
  if (node?.tag !== (row.key === "title" ? "title" : "meta")) return null;
  const head = raw.nodes[node.parentId];
  if (!head) return null;
  if (head.tag !== "head") return false;
  const root = raw.nodes[head.parentId];
  return root ? root.tag === "html" && root.parentId === null : null;
}

function checkLength(ctx, base, value, widthPx) {
  const title = base.propertyKey === "title";
  const { editorialProfile } = ctx.policy;
  const expected = title ? { max: 600, unit: "CSS px" } : { min: 121, max: 156, unit: "UTF-16" };
  const actual = { state: value.state, original: value.original, unit: "UTF-16" };
  // Include title length even when its rendered width is unavailable. Neither
  // hidden characters nor the marker itself count as a measurement.
  if (value.state === "present" || value.state === "empty") actual.length = value.normalized.length;
  const result = {
    ...base,
    ruleId: "META.LENGTH",
    basis: "recommendation",
    actual,
    expected,
    context: { profile: editorialProfile },
  };
  if (!editorialProfile)
    return verdict(ctx, result, NA, "PROFILE_DISABLED", "Doporučení délky je vypnuté.");
  if (value.state === "empty" || value.state === "absent")
    return verdict(ctx, result, NA, "NO_TEXT", "Bez textu se doporučená délka neposuzuje.");
  if (value.state !== "present")
    return verdict(
      ctx,
      result,
      "UNKNOWN",
      "LENGTH_UNKNOWN",
      "Úplnou délku z dostupného textu nelze určit.",
    );
  if (title) {
    if (!Number.isSafeInteger(widthPx) || widthPx < 0)
      return verdict(
        ctx,
        result,
        "UNKNOWN",
        "WIDTH_UNKNOWN",
        "Pro titulek chybí jednoznačné měření šířky v daném profilu.",
      );
    actual.widthPx = widthPx;
    return widthPx > expected.max
      ? verdict(
          ctx,
          result,
          "FAIL",
          "WIDE_TITLE",
          `Titulek má šířku ${widthPx} CSS px. Doporučené maximum je ${expected.max} CSS px.`,
          "warning",
        )
      : verdict(
          ctx,
          result,
          "PASS",
          "TITLE_IN_RANGE",
          `Šířka titulku ${widthPx} CSS px nepřekračuje doporučených ${expected.max} CSS px.`,
        );
  }
  const details = `Délka popisu v jednotkách UTF-16 je ${actual.length}. Doporučené rozmezí je ${expected.min}–${expected.max}.`;
  if (actual.length < expected.min)
    return verdict(
      ctx,
      result,
      "FAIL",
      "SHORT_DESCRIPTION",
      details + " Zvažte doplnění popisu.",
      "info",
    );
  if (actual.length > expected.max)
    return verdict(ctx, result, "FAIL", "LONG_DESCRIPTION", details, "warning");
  verdict(ctx, result, "PASS", "DESCRIPTION_IN_RANGE", details);
}

function metadata(ctx) {
  const { raw } = ctx;
  const widths = new Map();
  for (const { occurrenceId, profile, widthPx } of ctx.measurements) {
    if (profile !== ctx.policy.editorialProfile) continue;
    if (widths.has(occurrenceId) && widths.get(occurrenceId) !== widthPx)
      widths.set(occurrenceId, null);
    else widths.set(occurrenceId, widthPx);
  }
  const omitted = Object.values(raw.nodes).some(
    (n) => n.tag === "head" && n.omitted && raw.nodes[n.parentId]?.parentId === null,
  );
  for (const key of ["title", "description"]) {
    const scope = {
      sections: ["metadata"],
      propertyKey: key,
      basis: key === "title" ? "html" : "axo",
    };
    const items = [];
    let complete = ctx.complete("meta") && !omitted;
    for (const row of raw.meta) {
      if (row.key !== key) continue;
      const ref = ctx.evidence("meta", row, { field: "value", excerpt: row.value });
      const valid = inHead(raw, row);
      if (valid) items.push({ row, ref });
      else {
        if (valid === null) complete = false;
        const outside = {
          ...scope,
          ruleId: "META.PRESENT",
          subjectId: row.nodeId,
          evidenceIds: [ref],
          actual: textValue(ctx, row, "value"),
          expected: { scope: "html > head" },
        };
        if (valid === null)
          verdict(ctx, outside, "UNKNOWN", "META_SCOPE_UNKNOWN", "Umístění prvku nelze ověřit.");
        else
          verdict(ctx, outside, NA, "OUTSIDE_HEAD", "Prvek je mimo hlavičku hlavního dokumentu.");
      }
    }
    const count = items.length;
    const evidenceIds = count
      ? items.map((item) => item.ref)
      : [ctx.evidence("meta", null, { field: key, scope: "html > head", observed: 0, complete })];
    const actual = { state: count ? "present" : complete ? "absent" : "unavailable", count };
    const base = { ...scope, evidenceIds, actual, context: { complete } };
    const present = { ...base, ruleId: "META.PRESENT", expected: { min: 1 } };
    const unique = { ...base, ruleId: "META.UNIQUE", basis: "html", expected: { max: 1 } };
    if (!count) {
      if (complete)
        verdict(ctx, present, "FAIL", "MISSING_META", `V hlavičce dokumentu chybí ${key}.`);
      else
        verdict(
          ctx,
          present,
          "UNKNOWN",
          "INCOMPLETE_HEAD",
          `Neúplné podklady nedokládají přítomnost ${key}.`,
        );
      for (const check of [
        unique,
        { ...base, ruleId: "META.TEXT" },
        { ...base, ruleId: "META.LENGTH", basis: "recommendation" },
      ])
        verdict(
          ctx,
          check,
          complete ? NA : "UNKNOWN",
          complete ? "NO_ELEMENT" : "INCOMPLETE_HEAD",
          `Pro kontrolu chybí doložený výskyt ${key}.`,
        );
      continue;
    }
    verdict(ctx, present, "PASS", "HAS_META", `Hlavička dokumentu obsahuje ${key}.`);
    if (count > 1) {
      const values = items.map(({ row }) => row.value);
      const identical = new Set(values).size === 1;
      unique.actual = { ...actual, values };
      unique.context = { complete, identical };
      verdict(
        ctx,
        unique,
        "FAIL",
        "DUPLICATE_META",
        `Počet výskytů ${key} v hlavičce je ${count}. Získané hodnoty se ${identical ? "shodují" : "liší"}.`,
      );
    } else if (complete)
      verdict(ctx, unique, "PASS", "UNIQUE_META", `Prvek ${key} se v hlavičce vyskytuje jednou.`);
    else
      verdict(
        ctx,
        unique,
        "UNKNOWN",
        "INCOMPLETE_HEAD",
        `Jedinečnost ${key} nelze z neúplných podkladů ověřit.`,
      );
    for (const { row, ref } of items) {
      const item = { ...scope, subjectId: row.nodeId, evidenceIds: [ref] };
      const value = textValue(ctx, row, "value");
      checkText(ctx, { ...item, ruleId: "META.TEXT" }, value);
      checkLength(ctx, item, value, widths.get(row.occurrenceId));
    }
  }
}

function headings(ctx) {
  const { raw } = ctx;
  const h1 = raw.headings.filter((row) => row.level === 1);
  const scope = { sections: ["headings"], basis: "axo" };
  // An omitted child can be a whole subtree. This limits conclusions
  // about absence, without changing the order of the recorded tag pairs.
  const orderComplete = ctx.complete("headings");
  const complete =
    orderComplete &&
    !Object.values(raw.nodes).some(
      (node) => node.omitted && !["head", "meta", "title"].includes(node.tag),
    );
  const count = h1.length;
  const present = {
    ...scope,
    ruleId: "H1.PRESENT",
    propertyKey: "h1",
    evidenceIds: count
      ? h1.map((row) => ctx.evidence("headings", row, { field: "level" }))
      : [ctx.evidence("headings", null, { field: "h1", observed: 0, complete })],
    actual: { state: count ? "present" : complete ? "absent" : "unavailable", count },
    expected: { min: 1 },
    context: { complete, states: h1.map((row) => row.visibility.state) },
  };
  if (count) {
    const hidden = h1.every((row) => row.visibility.hidden);
    const message =
      count > 1
        ? `Počet nalezených nadpisů H1 je ${count}.` + (hidden ? " Všechny jsou skryté." : "")
        : hidden
          ? "Nadpis H1 existuje, ale je skrytý."
          : "Ve snímku je nadpis H1.";
    verdict(ctx, present, "PASS", count > 1 ? "MULTIPLE_H1" : "HAS_H1", message);
  } else {
    if (complete) verdict(ctx, present, "FAIL", "MISSING_H1", "V dokumentu chybí nadpis H1.");
    else
      verdict(
        ctx,
        present,
        "UNKNOWN",
        "INCOMPLETE_HEADINGS",
        "Přítomnost H1 nelze z neúplných podkladů ověřit.",
      );
    verdict(
      ctx,
      { ...scope, ruleId: "H1.TEXT", propertyKey: "text", evidenceIds: present.evidenceIds },
      complete ? NA : "UNKNOWN",
      complete ? "NO_ELEMENT" : "INCOMPLETE_HEADINGS",
      "Pro kontrolu textu chybí doložený nadpis H1.",
    );
  }

  const previous = new Map();
  for (const row of raw.headings) {
    const base = { ...scope, subjectId: row.nodeId };
    // H1.TEXT is the H1 specialization of HEADING.TEXT. Emit it only once.
    checkText(
      ctx,
      {
        ...base,
        ruleId: row.level === 1 ? "H1.TEXT" : "HEADING.TEXT",
        propertyKey: "text",
        context: { level: row.level, state: row.visibility.state, accessibleName: "unknown" },
        evidenceIds: [ctx.evidence("headings", row, { field: "text", excerpt: row.text })],
      },
      textValue(ctx, row, "text"),
    );

    const boundary = row.path.lastIndexOf(" › shadow");
    const tree = boundary < 0 ? "document" : row.path.slice(0, boundary);
    const prev = previous.get(tree);
    previous.set(tree, row);
    const pair = prev ? [prev, row] : [row];
    const order = {
      ...base,
      ruleId: "HEADING.ORDER",
      basis: "recommendation",
      propertyKey: "level",
      context: { tree, previous: prev?.level ?? null, states: pair.map((r) => r.visibility.state) },
      evidenceIds: pair.map((r) => ctx.evidence("headings", r, { field: "level" })),
      actual: row.level,
      expected: prev ? { max: Math.min(6, prev.level + 1) } : null,
    };
    if (!orderComplete)
      verdict(
        ctx,
        order,
        "UNKNOWN",
        "INCOMPLETE_HEADINGS",
        "Návaznost nadpisů není spolehlivě doložena.",
      );
    else if (!prev)
      verdict(ctx, order, NA, "FIRST_HEADING", "První nadpis v tomto stromu nemá předchůdce.");
    else if (row.level > prev.level + 1)
      verdict(
        ctx,
        order,
        "FAIL",
        "SKIPPED_LEVEL",
        `Po H${prev.level} následuje H${row.level}. Zkontrolujte přeskočenou úroveň nadpisu.`,
        "warning",
      );
    else
      verdict(
        ctx,
        order,
        "PASS",
        "HEADING_SEQUENCE",
        `Přechod z H${prev.level} na H${row.level} nepřeskakuje úroveň směrem do hloubky.`,
      );
  }
}

// A label on a nearby control can inform manual review. Neither the label
// nor role=presentation establishes the intended purpose of an empty alt.
function control(ctx, id) {
  const seen = new Set();
  const { nodes } = ctx.raw;
  for (
    let parent = nodes[id].parentId;
    parent && nodes[parent] && !seen.has(parent);
    parent = nodes[parent].parentId
  ) {
    seen.add(parent);
    const { tag, role } = nodes[parent];
    if (!["a", "button"].includes(tag) && !["button", "link"].includes(role)) continue;
    const labels = [];
    for (const row of ctx.byNode.get(parent) ?? []) {
      if (row.occurrenceId.startsWith("links:") && Array.isArray(row.labels)) {
        row.labels.forEach((label, evidenceIndex) => {
          if (
            typeof label?.text !== "string" ||
            typeof label.via !== "string" ||
            (label.nodeId === id && label.via === "img.alt")
          )
            return;
          const evidenceId = ctx.evidence("links", row, {
            field: "labels",
            evidenceIndex,
            excerpt: label.text,
          });
          labels.push({ via: label.via, evidenceId });
        });
      } else if (row.occurrenceId.startsWith("visible:")) {
        const evidenceId = ctx.evidence("visible", row, { field: "value", excerpt: row.value });
        labels.push({ via: "text", evidenceId });
      }
    }
    return { nodeId: parent, tag, role, labels };
  }
  return null;
}

function checkAlt(ctx, base, value) {
  const result = {
    ...base,
    ruleId: "IMG.ALT_USE",
    actual: value,
    expected: { nonEmptyUnlessDecorative: true },
  };
  const { purpose, interactive } = base.context;
  if (interactive)
    result.evidenceIds = [
      ...base.evidenceIds,
      ...interactive.labels.map((label) => label.evidenceId),
    ];
  if (value.state === "absent")
    return verdict(ctx, result, NA, "NO_ATTRIBUTE", "Bez atributu alt nelze posoudit jeho obsah.");
  if (value.state === "empty") {
    if (value.original !== "")
      return verdict(
        ctx,
        result,
        "FAIL",
        "WHITESPACE",
        "Atribut alt obsahuje jen bílé znaky.",
        "warning",
      );
    if (purpose === "decorative")
      return verdict(
        ctx,
        result,
        "PASS",
        "DECORATIVE_IMAGE",
        "Prázdný alt odpovídá ručně potvrzené dekorativní funkci.",
      );
    if (purpose === "requiresText")
      return verdict(
        ctx,
        result,
        "FAIL",
        "ALT_TEXT_REQUIRED",
        "Atribut alt je prázdný. Podle ručního ověření obrázek vyžaduje textovou alternativu.",
      );
    if (purpose === "conflict")
      return verdict(
        ctx,
        result,
        "UNKNOWN",
        "IMAGE_PURPOSE_CONFLICT",
        "Ruční posouzení účelu obrázku si odporují.",
      );
    return verdict(
      ctx,
      result,
      "UNKNOWN",
      "IMAGE_PURPOSE_UNKNOWN",
      "Atribut alt je prázdný. Ověřte účel obrázku a případný popisek ovládacího prvku.",
    );
  }
  if (!value.normalized?.replaceAll(ctx.raw.redaction.marker, "").trim())
    return verdict(
      ctx,
      result,
      "UNKNOWN",
      "TEXT_UNAVAILABLE",
      "Obsah atributu alt nelze z dostupných údajů ověřit.",
    );
  verdict(
    ctx,
    result,
    "PASS",
    "HAS_ALT_TEXT",
    "Atribut alt obsahuje text. Jeho výstižnost vyžaduje ruční kontrolu.",
  );
}

const otherSources = new Set(["CSS", "data-bg", "SVG", "SVG image", "video poster", "object"]);

function images(ctx) {
  const decorative = new Set(ctx.policy.decorativeImages);
  const required = new Set(ctx.policy.requiresAltText);
  const groups = new Map();
  for (const row of ctx.raw.images) {
    if (!groups.has(row.nodeId)) groups.set(row.nodeId, []);
    groups.get(row.nodeId).push(row);
  }
  // An IMG in the node index still needs a result if capture failed
  // before its first image row. Do not invent a missing alt or occurrence.
  for (const [id, node] of Object.entries(ctx.raw.nodes)) {
    if (node.tag === "img" && !groups.has(id)) groups.set(id, []);
  }
  const scope = { sections: ["images"], basis: "axo", propertyKey: "alt" };
  for (const [nodeId, records] of groups) {
    const node = ctx.raw.nodes[nodeId];
    // Collector repeats IMG attributes on picture/source and srcset records.
    // A background on that same element is not another instance of its alt.
    const rows = records.filter((row) => !otherSources.has(row.kind));
    if (!rows.length && records.length) {
      const evidenceIds = records.map((row) =>
        ctx.evidence("images", row, { field: "kind", excerpt: row.kind }),
      );
      for (const ruleId of ["IMG.ALT_ATTRIBUTE", "IMG.ALT_USE"])
        verdict(
          ctx,
          { ...scope, subjectId: nodeId, evidenceIds, ruleId },
          NA,
          "NOT_IMG",
          "U tohoto zdroje se atribut alt prvku IMG neposuzuje.",
        );
      continue;
    }
    const purpose = decorative.has(nodeId)
      ? required.has(nodeId)
        ? "conflict"
        : "decorative"
      : required.has(nodeId)
        ? "requiresText"
        : "unknown";
    const context = { role: node.role, interactive: control(ctx, nodeId), purpose };
    const evidenceIds = rows.map((row) =>
      ctx.evidence("images", row, {
        field: "alt",
        ...(typeof row.alt === "string" ? { excerpt: row.alt } : {}),
      }),
    );
    const base = { ...scope, subjectId: nodeId, evidenceIds, context };
    if (!rows.length)
      evidenceIds.push(
        ctx.evidence("images", null, { field: "alt", nodeId, observed: 0, complete: false }),
      );
    const missing = !rows.length || node.tag !== "img" || rows.some((row) => row.alt === undefined);
    const conflict = rows.some((row) => row.alt !== rows[0].alt);
    if (missing || conflict) {
      const actual = missing
        ? { state: "unavailable" }
        : { state: "ambiguous", values: [...new Set(rows.map((r) => r.alt))] };
      for (const ruleId of ["IMG.ALT_ATTRIBUTE", "IMG.ALT_USE"])
        verdict(
          ctx,
          { ...base, ruleId, actual },
          "UNKNOWN",
          missing ? "ALT_UNAVAILABLE" : "ALT_CONFLICT",
          missing
            ? "Pro prvek IMG chybí spolehlivý záznam atributu alt."
            : "Záznamy téhož prvku IMG uvádějí různé hodnoty atributu alt.",
        );
      continue;
    }
    const value = textValue(ctx, rows[0], "alt");
    const attr = {
      ...base,
      ruleId: "IMG.ALT_ATTRIBUTE",
      actual: value,
      expected: { state: "present" },
    };
    if (value.state === "absent")
      verdict(ctx, attr, "FAIL", "MISSING_ALT", "Prvku IMG chybí atribut alt.");
    else verdict(ctx, attr, "PASS", "HAS_ALT", "Prvek IMG má atribut alt.");
    checkAlt(ctx, base, value);
  }
  if (!groups.size && !ctx.complete("images")) {
    for (const ruleId of ["IMG.ALT_ATTRIBUTE", "IMG.ALT_USE"])
      verdict(
        ctx,
        {
          ...scope,
          ruleId,
          evidenceIds: [ctx.evidence("images", null, { field: "alt", complete: false })],
        },
        "UNKNOWN",
        "INCOMPLETE_IMAGES",
        "Chybí podklady o obrázcích.",
      );
  }
}

export function editorial(ctx) {
  metadata(ctx);
  headings(ctx);
  images(ctx);
}
