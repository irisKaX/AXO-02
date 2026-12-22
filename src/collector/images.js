import parseValue from "postcss-value-parser";
import { uniqueId } from "./dom.js";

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

function backgrounds(css, emit) {
  if (!css || css === "none") return;
  function walk(nodes, set = false) {
    for (const [i, n] of nodes.entries()) {
      if (n.type !== "function") continue;
      if (n.value === "url") {
        let descriptor = "";
        if (set) {
          const tail = [];
          for (let j = i + 1; j < nodes.length && nodes[j].value !== ","; j++)
            tail.push(nodes[j]);
          descriptor = parseValue.stringify(tail).trim();
        }
        emit(n.nodes[0]?.value ?? "", descriptor, set);
      } else {
        walk(n.nodes, set || n.value.endsWith("image-set"));
      }
    }
  }
  walk(parseValue(css).nodes);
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

export function images({ el, add, index, privacy, layout }) {
  const img = el.localName === "img";
  function image(kind, src, options = {}) {
    const {
      node = el,
      attr = null,
      descriptor = "",
      pseudo = null,
      variant = null,
      svg = null,
    } = options;
    const isImg = img && kind !== "CSS";
    let url = "";
    try {
      if (src) url = new URL(src, node.baseURI).href;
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
    add("images", {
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
    });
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
  if (el.localName === "svg") image("SVG", "", { svg: svgEvidence(el, index) });
  if (el.localName === "image" && el.href)
    image("SVG image", el.href.baseVal, {
      attr: el.hasAttribute("href") ? "href" : "xlink:href",
    });
  for (const pseudo of [null, "::before", "::after"]) {
    const style = pseudo ? getComputedStyle(el, pseudo) : layout.style(el);
    if (pseudo && ["none", "normal"].includes(style.content)) continue;
    const raw = style.backgroundImage;
    backgrounds(raw, (src, descriptor, imageSet) =>
      image("CSS", src, {
        attr: "background-image",
        pseudo,
        descriptor,
        variant: { imageSet, raw },
      }),
    );
  }
}
