import { matches, parent, read } from "./dom.js";

// Is a text covered by something painted over it? The answer has to depend on
// the picture alone. Class names, the order of siblings or a particular z-index
// only matter as far as CSS 2.1 Appendix E lets them change what is painted.
//
// elementsFromPoint cannot be used: it sees nothing below the first screen and
// skips layers with pointer-events:none, so one page would get two answers.
// Paint order and geometry are read from computed styles instead. Pseudo-elements
// are not elements and stay out of the picture.
const band = 256;
const alphaOf = (color) => {
  if (!color || color === "transparent") return 0;
  const m = color.match(/^(?:rgba|hsla)\([^)]*,\s*([\d.]+)\)$|\/\s*([\d.]+%?)\s*\)$/);
  if (!m) return 1;
  const v = m[1] ?? m[2];
  return v.endsWith("%") ? parseFloat(v) / 100 : Number(v);
};
export { alphaOf };
const solid = 0.95;
// A photograph has no transparent pixels, other pictures may have some.
const photo = /\.(?:jpe?g)(?:[?#"')]|$)|^data:image\/jpe?g/i;
function solidImage(value) {
  if (!value || value === "none") return false;
  if (/url\(/i.test(value)) return photo.test(value);
  if (!/gradient\(/i.test(value) || /transparent/i.test(value)) return false;
  return (value.match(/(?:rgb|hsl)a?\([^)]*\)/gi) ?? []).every((c) => alphaOf(c) >= solid);
}

export function occlusion(index, style, rect) {
  const orders = new Map(index.entries.map(({ el }, i) => [el, i]));
  const paths = new Map();
  let buckets = null;

  const isItem = (el) => {
    const box = parent(el);
    return !!box && /flex|grid/.test(style(box).display);
  };
  const positioned = (s) => s.position !== "static";
  function isContext(el) {
    const s = style(el);
    return (
      parent(el) === null ||
      (s.zIndex !== "auto" && (positioned(s) || isItem(el))) ||
      s.position === "fixed" ||
      s.position === "sticky" ||
      Number(s.opacity) < 1 ||
      [s.transform, s.filter, s.backdropFilter, s.perspective, s.clipPath, s.translate, s.scale, s.rotate, s.maskImage].some(
        (v) => v && v !== "none",
      ) ||
      s.isolation === "isolate" ||
      (s.mixBlendMode && s.mixBlendMode !== "normal") ||
      /(?:layout|paint|strict|content)/.test(s.contain) ||
      /(?:transform|opacity|filter|perspective|z-index)/.test(s.willChange)
    );
  }
  // Painting phases inside one stacking context: negative layers, backgrounds of
  // blocks, floats, inline content, layers at zero, positive layers.
  function layerKey(el) {
    const s = style(el);
    const z = s.zIndex !== "auto" && (positioned(s) || isItem(el)) ? Number(s.zIndex) : 0;
    return { el, phase: z < 0 ? -1 : z > 0 ? 4 : 3, z, order: orders.get(el) ?? 0 };
  }
  const isLayer = (el) => positioned(style(el)) || isContext(el);
  function atom(el) {
    const s = style(el);
    if (s.float !== "none") return 1;
    if (/^inline-/.test(s.display) || isItem(el)) return 2;
    return null;
  }
  // The way from the root context down to the layer or atom `el` lies in.
  function pathOf(el) {
    if (!el) return [];
    if (paths.has(el)) return paths.get(el);
    let result;
    if (isLayer(el)) {
      let up = parent(el);
      while (up && !isContext(up)) up = parent(up);
      result = [...pathOf(up), layerKey(el)];
    } else {
      const phase = atom(el);
      result = pathOf(parent(el));
      if (phase !== null)
        result = [...result, { el, phase, z: 0, order: orders.get(el) ?? 0 }];
    }
    paths.set(el, result);
    return result;
  }
  // Is `b` (a background or a picture) painted after the text of `a`?
  function above(b, a) {
    const pa = [...pathOf(a), { el: null, phase: 2, z: 0, order: (orders.get(a) ?? 0) + 0.5 }];
    const own = pathOf(b);
    const replaced = matches(b, "img,video,canvas,picture");
    const pb = [
      ...own,
      own.at(-1)?.el === b && !replaced
        ? { el: b, phase: -2, z: 0, order: 0 }
        : { el: b, phase: replaced ? 2 : 0, z: 0, order: orders.get(b) ?? 0 },
    ];
    for (let i = 0; i < pa.length && i < pb.length; i++) {
      const x = pa[i],
        y = pb[i];
      if (x.el && x.el === y.el && i < pa.length - 1 && i < pb.length - 1) continue;
      return y.phase - x.phase || y.z - x.z || y.order - x.order > 0
        ? (y.phase - x.phase || y.z - x.z || y.order - x.order) > 0
        : false;
    }
    return false;
  }

  const clips = (v) => v !== "visible" && v !== undefined;
  const alpha = (el) => {
    let value = 1;
    for (let n = el; n; n = parent(n)) value *= Number(style(n).opacity);
    return value;
  };
  function paints(el) {
    const s = style(el);
    if (s.display === "none" || s.display === "contents" || s.visibility !== "visible") return false;
    if (matches(el, "img")) return photo.test(el.currentSrc || el.src || "") && el.naturalWidth > 0;
    if (matches(el, "video,canvas")) return false;
    if (s.clipPath !== "none" || (s.maskImage && s.maskImage !== "none")) return false;
    return alphaOf(s.backgroundColor) >= solid || solidImage(s.backgroundImage);
  }
  const escapes = (el) => {
    for (let n = el; n; n = parent(n)) {
      const { position } = style(n);
      if (position === "fixed" || position === "sticky") return n;
    }
    return null;
  };
  // The part of a cover that its scrolling or clipping ancestors leave visible.
  function area(el) {
    const b = rect(el);
    let [left, top, right, bottom] = [b.left, b.top, b.right, b.bottom];
    let position = style(el).position;
    for (let n = parent(el); n && n !== document.body && n !== document.documentElement; n = parent(n)) {
      const s = style(n);
      if (position === "fixed" || (position === "absolute" && s.position === "static" && s.transform === "none")) continue;
      position = s.position;
      if (!clips(s.overflowX) && !clips(s.overflowY)) continue;
      const r = rect(n);
      if (clips(s.overflowX)) [left, right] = [Math.max(left, r.left), Math.min(right, r.right)];
      if (clips(s.overflowY)) [top, bottom] = [Math.max(top, r.top), Math.min(bottom, r.bottom)];
    }
    return { left, top, right, bottom };
  }
  function covers() {
    buckets = new Map();
    for (const { el } of index.entries) {
      if (matches(el, "html,body,head,head *,script,style,svg *")) continue;
      const b = rect(el);
      if (b.width < 8 || b.height < 8 || !paints(el) || alpha(el) < solid) continue;
      const moving = escapes(el);
      const r = area(el);
      if (!(r.right > r.left && r.bottom > r.top)) continue;
      // Scrolling moves the page from under a bar, never from under a full sheet.
      const sheet =
        moving &&
        style(moving).position === "fixed" &&
        r.left <= 0 && r.top <= 0 && r.right >= innerWidth - 20 && r.bottom >= innerHeight;
      const cover = { el, r, moving, sheet };
      if (sheet) {
        buckets.set("sheets", [...(buckets.get("sheets") ?? []), cover]);
        continue;
      }
      for (let i = Math.floor(r.top / band); i <= Math.floor(r.bottom / band); i++) {
        if (!buckets.has(i)) buckets.set(i, []);
        buckets.get(i).push(cover);
      }
    }
  }
  const contains = (a, b) => Node.prototype.contains.call(a, b);

  // "covered": every sampled point of the text is painted over. "partial": some.
  return function covered(el) {
    const box = rect(el);
    if (!(box.width > 0 && box.height > 0)) return "unknown";
    if (!read(el, "textContent").trim()) return "unknown";
    if (!buckets) covers();
    const near = new Set(buckets.get("sheets") ?? []);
    const [from, to] = [Math.floor(box.top / band), Math.floor(box.bottom / band)];
    if (to - from > 8) return "unknown";
    for (let i = from; i <= to; i++) for (const c of buckets.get(i) ?? []) near.add(c);
    let mine;
    const over = [...near].filter(({ el: b, r, moving, sheet }) => {
      if (
        !sheet &&
        !(r.left < box.right && r.right > box.left && r.top < box.bottom && r.bottom > box.top)
      )
        return false;
      if (b === el || contains(b, el) || contains(el, b)) return false;
      if (moving && !sheet) {
        if (mine === undefined) mine = escapes(el);
        if (mine !== moving) return false;
      }
      return above(b, el);
    });
    if (!over.length) return "none";
    // Glyphs, not the line box: neighbours may reach into its leading.
    const range = document.createRange();
    range.selectNodeContents(el);
    let hit = 0,
      total = 0;
    for (const line of [...range.getClientRects()].slice(0, 12)) {
      if (line.width < 1 || line.height < 1) continue;
      for (const fx of [0.1, 0.3, 0.5, 0.7, 0.9])
        for (const fy of [0.35, 0.5, 0.65]) {
          const x = line.left + line.width * fx,
            y = line.top + line.height * fy;
          total++;
          if (over.some(({ r, sheet }) => sheet || (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)))
            hit++;
        }
    }
    return !total ? "unknown" : hit === total ? "covered" : hit ? "partial" : "none";
  };
}
