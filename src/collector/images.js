import parseValue from "postcss-value-parser";
import { attr, read, uniqueId } from "./dom.js";

// Tokenize declarations without dropping malformed candidates or splitting
// embedded commas in data URLs. Browser selection comes only from currentSrc.
function* candidates(value) {
  const re = /[^,\s]\S*/g;
  for (let m; (m = re.exec(value)); ) {
    const url = m[0];
    if (url.endsWith(",")) yield [url.replace(/,+$/, ""), ""];
    else {
      const comma = value.indexOf(",", re.lastIndex);
      const end = comma < 0 ? value.length : comma;
      yield [url, value.slice(re.lastIndex, end).trim()];
      re.lastIndex = end + 1;
    }
  }
}

// Computed CSS quotes and escapes strings (notably inline SVG). The CSS
// parser retains escapes, while URL() expects the unescaped token value.
function cssURL(token) {
  return token.replace(
    /\\(?:([0-9a-f]{1,6})[\t\n\f\r ]?|([^\n\r\f]))/gi,
    (_, hex, char) => {
      if (!hex) return char;
      const code = parseInt(hex, 16);
      return code && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)
        ? String.fromCodePoint(code)
        : "\ufffd";
    },
  );
}

function cssImages(css, emit) {
  if (!css || !/url\(|image-set\(/i.test(css)) return;
  function walk(nodes, set = false) {
    for (const [i, n] of nodes.entries()) {
      // image-set() accepts naked strings in addition to URL functions.
      if (
        (n.type === "function" && n.value.toLowerCase() === "url") ||
        (set && n.type === "string")
      ) {
        let descriptor = "";
        if (set) {
          const tail = [];
          for (let j = i + 1; j < nodes.length && nodes[j].value !== ","; j++)
            tail.push(nodes[j]);
          descriptor = parseValue.stringify(tail).trim();
        }
        emit(
          cssURL(n.type === "string" ? n.value : (n.nodes[0]?.value ?? "")),
          descriptor,
          set,
        );
      } else if (n.type === "function") {
        walk(n.nodes, n.value.toLowerCase().endsWith("image-set"));
      }
    }
  }
  walk(parseValue(css).nodes);
}

// Chrome serializes repeated object references by value. Intern long strings
// (e.g. data: URIs and whole multi-layer declarations) once per snapshot.
// The table is part of the same privacy boundary as the occurrence rows.
const dictionaries = new WeakMap();
function share(data, record, field) {
  const value = record?.[field];
  if (!value || value.length < 4096) return;
  if (!dictionaries.has(data)) dictionaries.set(data, new Map());
  const refs = dictionaries.get(data);
  if (!refs.has(value)) {
    const values = (data.imageValues ??= []);
    refs.set(value, values.push(value) - 1);
  }
  record[field + "Ref"] = refs.get(value);
  record[field] = "";
}

function svgEvidence(el, index) {
  const uses = [];
  for (const node of el.querySelectorAll("use")) {
    if (!index.id(node) || node.closest("svg") !== el) continue;
    const href =
      node.getAttribute("href") ?? node.getAttribute("xlink:href") ?? "";
    const target = href.startsWith("#") ? uniqueId(node, href.slice(1)) : null;
    uses.push({
      nodeId: index.id(node),
      href,
      targetId: index.id(target),
      target: target?.localName ?? null,
    });
  }
  return {
    uses,
    viewBox: el.getAttribute("viewBox"),
    symbols: [...el.querySelectorAll("symbol[id]")]
      .filter((s) => index.id(s))
      .map((s) => ({ id: s.id, nodeId: index.id(s) })),
  };
}

export function images({ el, add, index, privacy, layout, data }) {
  const tag = read(el, "localName");
  const img = tag === "img";
  function image(kind, src, options = {}) {
    const {
      node = el,
      attr = null,
      descriptor = "",
      pseudo = null,
      variant = null,
      svg = null,
    } = options;
    const isImg = img && kind !== "CSS" && kind !== "data-bg";
    let url = "";
    try {
      if (src) url = new URL(src, read(node, "baseURI")).href;
    } catch {
      /* declaration still useful */
    }
    const selected = kind === "currentSrc";
    const current = isImg && !!el.currentSrc && el.currentSrc === url;
    const loaded = current && el.complete && el.naturalWidth > 0;
    const availability =
      kind === "SVG"
        ? "inline"
        : !current
          ? "unknown"
          : loaded
            ? "loaded"
            : el.complete
              ? "failed"
              : "pending";
    const b = layout.rect(el);
    const record = {
      kind,
      src,
      url,
      addressId: privacy.addressId(url),
      selected,
      descriptor,
      sourceNodeId: index.id(node),
      sourcePath: index.byElement.get(node).path,
      attribute: attr,
      pseudo,
      variant,
      svg,
      availability,
      ...(isImg
        ? {
            declared: el.getAttribute("src"),
            alt: el.getAttribute("alt"),
            pictureId: index.id(el.closest("picture")),
            loading: el.getAttribute("loading"),
            matchesCurrentSrc: el.currentSrc ? current : null,
            complete: el.complete,
          }
        : {}),
      natural: loaded ? [el.naturalWidth, el.naturalHeight] : null,
      size: [Math.round(b.width), Math.round(b.height)],
    };
    for (const key of ["src", "url", "declared"]) share(data, record, key);
    share(data, variant, "raw");
    add("images", record);
  }
  if (img) {
    if (el.currentSrc)
      image("currentSrc", el.currentSrc, { attr: "currentSrc" });
    const sources =
      el.parentElement?.localName === "picture"
        ? [...el.parentElement.querySelectorAll(":scope > source"), el]
        : [el];
    for (const node of sources) {
      if (!index.id(node)) continue;
      const media = node.getAttribute("media");
      const conditions = {
        media,
        matchesMedia: media ? matchMedia(media).matches : null,
        type: node.getAttribute("type"),
        sizes: node.getAttribute("sizes"),
        fallbackSizes: el.getAttribute("sizes"),
      };
      for (const { name, value } of node.attributes) {
        if (/^(src|data-(lazy-)?(src|original|lazy|url))$/.test(name)) {
          if (
            node !== el ||
            name !== "src" ||
            !el.currentSrc ||
            el.src !== el.currentSrc
          )
            image(name, value, { node, attr: name, variant: conditions });
        }
        if (/^(data-(lazy-)?)?srcset$/.test(name)) {
          let position = 0;
          for (const [url, descriptor] of candidates(value)) {
            image(node === el ? name : "picture " + name, url, {
              node,
              attr: name,
              descriptor,
              variant: { ...conditions, position: ++position, raw: value },
            });
          }
        }
      }
    }
    if (!el.currentSrc && !el.hasAttribute("src")) image("img", "");
  }
  if (tag === "svg") image("SVG", "", { svg: svgEvidence(el, index) });
  if (tag === "image" && el.href)
    image("SVG image", el.href.baseVal, {
      attr: el.hasAttribute("href") ? "href" : "xlink:href",
    });
  if (tag === "video" && el.hasAttribute("poster"))
    image("video poster", el.getAttribute("poster"), { attr: "poster" });
  if (tag === "object" && el.hasAttribute("data")) {
    const type = el.getAttribute("type")?.trim();
    const src = el.getAttribute("data");
    // An object can also be a PDF or a whole nested document.
    const imageLike = type
      ? /^image\//i.test(type)
      : /^data:image\/|\.(?:apng|avif|bmp|gif|ico|jpe?g|jxl|png|svgz?|tiff?|webp)$/i.test(
          src.split(/[?#]/, 1)[0].trim(),
        );
    if (imageLike)
      image("object", src, { attr: "data", variant: { type: type || null } });
  }
  function declaration(attr, raw, pseudo = null) {
    cssImages(raw, (src, descriptor, imageSet) =>
      image(attr === "data-bg" ? "data-bg" : "CSS", src, {
        attr,
        pseudo,
        descriptor,
        // Generated text can contain unrelated attribute values. Keep only the
        // image token from content, not the surrounding generated strings.
        variant: attr === "content" ? { imageSet } : { imageSet, raw },
      }),
    );
  }
  const bg = attr(el, "data-bg");
  if (bg) {
    if (/^\s*(url|(?:-webkit-)?image-set|[a-z-]+-gradient)\(/i.test(bg))
      declaration("data-bg", bg);
    else if (bg.trim() && bg !== "none")
      image("data-bg", bg, { attr: "data-bg" });
  }
  for (const pseudo of [null, "::before", "::after"]) {
    const style = pseudo ? getComputedStyle(el, pseudo) : layout.style(el);
    if (pseudo && ["none", "normal"].includes(style.content)) continue;
    declaration("background-image", style.backgroundImage, pseudo);
    declaration("mask-image", style.maskImage ?? style.webkitMaskImage, pseudo);
    declaration("content", style.content, pseudo);
    declaration("border-image-source", style.borderImageSource, pseudo);
    // list-style-image is inherited. Count markers, not every descendant.
    if (style.display.includes("list-item") || (!pseudo && tag === "li")) {
      declaration("list-style-image", style.listStyleImage, pseudo);
      if (!pseudo)
        declaration(
          "content",
          getComputedStyle(el, "::marker").content,
          "::marker",
        );
    }
  }
}
