import { allowedHost, eligible } from "./http.js";
function offers(root) {
  const result = [];
  function walk(obj, path, parent = {}, key = "") {
    if (!obj || typeof obj !== "object") return;
    if (Array.isArray(obj))
      return obj.forEach((v, i) => walk(v, path + "[" + i + "]", parent, key));
    const types = [obj["@type"]].flat().join(" ");
    const name = obj.name ?? parent.name,
      description = obj.description ?? parent.description;
    if (
      /(?:^|[\s/:#])(?:Aggregate)?Offer(?:$|\s)/i.test(types) ||
      key === "offers" ||
      (obj.price != null && key !== "priceSpecification") ||
      obj.lowPrice != null
    ) {
      const price = obj.price ?? obj.lowPrice ?? obj.priceSpecification?.price;
      result.push({
        path,
        name,
        description,
        price,
        highPrice: obj.highPrice,
        currency: obj.priceCurrency ?? obj.priceSpecification?.priceCurrency,
      });
    }
    for (const [k, v] of Object.entries(obj))
      walk(v, path + "." + k, { name, description }, k);
  }
  walk(root, "$");
  return result;
}
function structured(block, scopes) {
  try {
    const obj =
      block.kind === "JSON-LD"
        ? JSON.parse(block.raw)
        : { "@type": block.type, ...block.fields };
    const parent = scopes.get(block.parentScopeId);
    if (
      block.kind === "Microdata" &&
      parent &&
      block.property?.split(/\s+/).includes("offers") &&
      /Product\b/.test(parent.type)
    ) {
      obj.name ??= parent.fields.name;
      obj.description ??= parent.fields.description;
    }
    const values = offers(obj).map((offer) =>
      Object.fromEntries(
        Object.entries(offer).map(([k, v]) => [
          k,
          v && typeof v === "object" ? JSON.stringify(v) : v,
        ]),
      ),
    );
    return { ...block, offers: values };
  } catch {
    return {
      ...block,
      warning:
        block.diagnostic || block.raw.trim()
          ? "Nečitelné JSON-LD"
          : "Prázdný blok",
      offers: [],
    };
  }
}
function link(item, base) {
  const { url, raw, action, anchor } = item;
  if (!raw.trim()) return { ...item, kind: "Prázdný odkaz" };
  if (!url) return { ...item, kind: "Nečitelná URL" };
  if (!URL.canParse(url)) return { ...item, kind: "Nečitelná URL" };
  const u = new URL(url);
  const kind = anchor
    ? "Kotva"
    : u.protocol === "tel:"
      ? "Telefon"
      : u.protocol === "mailto:"
        ? "E-mail"
        : action || !/^https?:$/.test(u.protocol)
          ? "Akce"
          : !URL.canParse(base)
            ? "Neověřeno"
            : u.origin === new URL(base).origin
              ? "Interní"
              : "Externí";
  u.hash = "";
  const safe =
    ["Interní", "Externí"].includes(kind) &&
    !item.private &&
    allowedHost(new URL(base)) &&
    eligible(u);
  return { ...item, kind, target: safe ? u.href : null };
}

function restoreImage(row, values) {
  if (!values) return row;
  const image = { ...row };
  for (const key of ["src", "url", "declared"]) {
    const ref = row[key + "Ref"];
    if (Number.isInteger(ref)) image[key] = values[ref];
  }
  if (Number.isInteger(row.variant?.rawRef))
    image.variant = { ...row.variant, raw: values[row.variant.rawRef] };
  return image;
}

function picture(item) {
  const ext = item.url.split(/[?#]/)[0].match(/\.([a-z0-9]{2,5})$/i)?.[1];
  const mime = item.url.match(/^data:image\/([\w+-]+)/i)?.[1];
  const format = (item.kind === "SVG" ? "SVG" : mime || ext || "Neověřeno")
    .toUpperCase()
    .replace(/^JPEG$/, "JPG");
  const method =
    item.kind === "SVG"
      ? "element"
      : mime
        ? "data MIME"
        : ext
          ? "odhad z URL"
          : "bez typu";
  const alt =
    item.alt === undefined
      ? "Alt se nepoužívá"
      : item.alt === null
        ? "Chybí alt"
        : item.alt.trim()
          ? "Alt: " + item.alt
          : "Prázdný alt – zkontrolovat";
  return {
    ...item,
    format,
    method,
    altStatus: alt,
    flag:
      ["JPG", "PNG"].includes(format) ||
      (item.alt !== undefined && !item.alt?.trim()),
  };
}
// Restore omitted transport defaults before passing records to the Inspector.
function restoreDefaults(data) {
  for (const node of Object.values(data.nodes ?? {})) {
    node.domId ??= null;
    node.role ??= null;
    node.controls ??= null;
    node.expanded ??= null;
  }
  for (const rows of Object.values(data)) {
    if (!Array.isArray(rows)) continue;
    for (const { visibility } of rows) {
      if (!visibility) continue;
      visibility.clippers ??= [];
      visibility.disclosures ??= [];
      visibility.hiddenReasons ??= [];
    }
  }
}

export function analyze(data) {
  restoreDefaults(data);
  const meta = ["title", "description"].flatMap((key) => {
    const rows = data.meta.filter((x) => x.key === key);
    if (!rows.length) return [{ key, warning: "Chybí" }];
    return rows.map((row) => ({
      ...row,
      warning: [
        row.value == null
          ? "Chybí content"
          : !row.value.trim()
            ? "Prázdné"
            : "",
        rows.length > 1 ? "Více výskytů" : "",
        rows.filter((r) => r.value === row.value).length > 1 ? "Duplicita" : "",
      ]
        .filter(Boolean)
        .join(" · "),
    }));
  });
  const headings = data.headings.map((row, i) => ({
    ...row,
    warning:
      i && row.level > data.headings[i - 1].level + 1
        ? "Přeskočená úroveň"
        : "",
  }));
  const scopes = new Map(
    data.blocks
      .filter((b) => b.scopeId && b.kind === "Microdata")
      .map((b) => [b.scopeId, b]),
  );
  const links = data.links.map((x) => link(x, data.url));
  return {
    ...data,
    meta,
    headings,
    missing: !headings.some((x) => x.level === 1),
    links,
    unique: new Set(links.map((x) => x.addressId ?? x.url).filter(Boolean))
      .size,
    blocks: data.blocks.map((b) => structured(b, scopes)),
    images: data.images.map((row) =>
      picture(restoreImage(row, data.imageValues)),
    ),
  };
}
