import { attr, hasAttr, matches, parent, read } from "./dom.js";
import { alphaOf, occlusion } from "./occlusion.js";

// Letters without a colour of their own can still be painted: by an outline, by
// a shadow, or by the background of the text or of an ancestor cut to its shape
// (O2 writes its highlighted prices as a gradient this way).
function otherInk(el, css) {
  if (parseFloat(css.webkitTextStrokeWidth) > 0 && alphaOf(css.webkitTextStrokeColor) >= 0.05)
    return true;
  if (css.textShadow && css.textShadow !== "none") return true;
  for (let n = el; n; n = parent(n)) {
    if (read(n, "nodeType") !== 1) continue;
    const s = n === el ? css : getComputedStyle(n);
    if (
      /\btext\b/.test(s.webkitBackgroundClip || s.backgroundClip) &&
      (s.backgroundImage !== "none" || alphaOf(s.backgroundColor) >= 0.05)
    )
      return true;
  }
  return false;
}

// CSS 2 §11.1.1: overflow does not clip a descendant whose containing
// block is the viewport or a more distant ancestor. A transformed ancestor
// can establish a containing block even for a fixed-position descendant.
function establishesBlock(s, position) {
  return (
    (position === "absolute" && s.position !== "static") ||
    [
      s.transform,
      s.filter,
      s.backdropFilter,
      s.perspective,
      s.translate,
      s.scale,
      s.rotate,
    ].some((value) => value && value !== "none") ||
    /(?:layout|paint|strict|content)/.test(s.contain) ||
    /(?:transform|filter|perspective|translate|scale|rotate|contain)/.test(
      s.willChange,
    ) ||
    s.contentVisibility === "auto"
  );
}

function rendered(el) {
  return (
    Element.prototype.checkVisibility?.call(el, {
      checkOpacity: true,
      checkVisibilityCSS: true,
      contentVisibilityAuto: true,
    }) ?? null
  );
}

// Keep independent axes: an element may be off-screen AND in a collapsed
// region. ARIA and inert do not by themselves establish CSS visibility.
export function visibility(index) {
  const styles = new Map(),
    boxes = new Map(),
    states = new Map();
  const style = (el) => {
    if (!styles.has(el)) styles.set(el, getComputedStyle(el));
    return styles.get(el);
  };
  const rect = (el) => {
    if (!boxes.has(el))
      boxes.set(el, Element.prototype.getBoundingClientRect.call(el));
    return boxes.get(el);
  };
  const covered = occlusion(index, style, rect);
  const clips = (v) => ["hidden", "clip", "auto", "scroll"].includes(v);
  function wordsInside(el, left, top, right, bottom) {
    const range = document.createRange();
    range.selectNodeContents(el);
    const r = range.getBoundingClientRect();
    return (
      r.width > 0 &&
      r.left >= left - 1 &&
      r.right <= right + 1 &&
      r.top >= top - 1 &&
      r.bottom <= bottom + 1
    );
  }
  function inspect(el) {
    if (states.has(el)) return states.get(el);
    const b = rect(el);
    let left = b.left,
      right = b.right,
      top = b.top,
      bottom = b.bottom;
    const reasons = [],
      clippers = [],
      disclosures = [];
    let escaping = null,
      ariaHidden = false,
      inert = false,
      complexClip = false,
      alpha = 1,
      zeroClip = false;
    const css = style(el);
    if (["hidden", "collapse"].includes(css.visibility))
      reasons.push("visibility");
    for (let n = el; n; n = parent(n)) {
      const s = style(n);
      ariaHidden ||= attr(n, "aria-hidden") === "true";
      inert ||= hasAttr(n, "inert");
      if (s.display === "none") reasons.push("display:none");
      const nodeId = index.id(n);
      const box = s.display !== "contents" && s.display !== "none";
      if (box && escaping && establishesBlock(s, escaping)) escaping = null;
      const canClip =
        box &&
        !escaping &&
        s.display !== "inline" &&
        n !== document.body &&
        n !== document.documentElement &&
        (clips(s.overflowY) || clips(s.overflowX)) &&
        Element.prototype.getClientRects.call(n).length > 0;
      if (box) {
        alpha *= Number(s.opacity);
        if (s.opacity === "0") reasons.push("opacity:0");
        if (s.contentVisibility === "hidden" && n !== el)
          reasons.push("content-visibility:hidden");
        if (s.clipPath !== "none" || s.clip !== "auto") complexClip = true;
        if (!escaping && ["fixed", "absolute"].includes(s.position))
          escaping = s.position;
      }
      if (
        canClip &&
        ((clips(s.overflowY) && read(n, "clientHeight") === 0) ||
          (clips(s.overflowX) && read(n, "clientWidth") === 0))
      ) {
        zeroClip = true;
        clippers.push(nodeId);
      }
      if (matches(n, ".d3-faq__question__content")) {
        const aria = attr(n, "aria-hidden");
        const open = parent(n) && matches(parent(n), ".d3-faq__question--open");
        disclosures.push({
          nodeId,
          via: "faq",
          collapsed:
            aria === "true" && open
              ? null
              : aria === "true"
                ? true
                : aria === "false" || open
                  ? false
                  : null,
        });
      }
      if (
        read(n, "localName") === "details" &&
        n !== el &&
        !n.querySelector(":scope > summary")?.contains(el)
      )
        disclosures.push({ nodeId, via: "details", collapsed: !n.open });
      for (const control of index.controlled.get(n) || []) {
        // A hidden mobile toggle can target the desktop navigation, too.
        if (rendered(control.el) === false) continue;
        disclosures.push({
          nodeId,
          via: "aria-controls",
          controlId: control.nodeId,
          collapsed: !control.expanded,
        });
      }
      if (n === el || !canClip) continue;
      const r = rect(n);
      const x = r.left + read(n, "clientLeft"),
        y = r.top + read(n, "clientTop");
      const oldWidth = right - left,
        oldHeight = bottom - top;
      if (clips(s.overflowX)) {
        left = Math.max(left, x);
        right = Math.min(right, x + read(n, "clientWidth"));
      }
      if (clips(s.overflowY)) {
        top = Math.max(top, y);
        bottom = Math.min(bottom, y + read(n, "clientHeight"));
      }
      if (right - left < oldWidth || bottom - top < oldHeight)
        clippers.push(nodeId);
    }
    if (alpha < 0.05 && !reasons.includes("opacity:0")) reasons.push("opacity");
    // Text painted with no ink: a transparent colour or no size.
    if (alphaOf(css.webkitTextFillColor || css.color) < 0.05 && !otherInk(el, css))
      reasons.push("transparent-text");
    if (parseFloat(css.fontSize) < 1) reasons.push("font-size:0");
    const check = rendered(el);
    const hasBox = b.width > 0 && b.height > 0;
    const viewport = hasBox
      ? b.right > 0 &&
        b.bottom > 0 &&
        b.left < innerWidth &&
        b.top < innerHeight
      : null;
    const clip = zeroClip
      ? "full"
      : !hasBox
        ? "unknown"
        : right <= left || bottom <= top
          ? "full"
          : complexClip
            ? "unknown"
            : clippers.length
              ? "partial"
              : "none";
    const conflict = disclosures.some((d) =>
      disclosures.some(
        (o) => o.nodeId === d.nodeId && o.collapsed !== d.collapsed,
      ),
    );
    const collapsed = conflict
      ? null
      : disclosures.some((d) => d.collapsed === true)
        ? true
        : disclosures.length && disclosures.every((d) => d.collapsed === false)
          ? false
          : null;
    const hidden = reasons.length > 0;
    // Only classify geometry. What is painted over the text is a separate axis.
    const state = collapsed
      ? "collapsed"
      : hidden
        ? "hidden"
        : clip === "full"
          ? "clipped"
          : conflict ||
              !check ||
              clip === "unknown" ||
              disclosures.some((d) => d.collapsed === null)
            ? "unknown"
            : !viewport
              ? "offscreen"
              : clip === "partial"
                ? "partial"
                : "in-viewport";
    const result = {
      state,
      check,
      collapsed,
      disclosures,
      hidden,
      hiddenReasons: [...new Set(reasons)],
      clip,
      clippers: [...new Set(clippers)],
      viewport,
      ariaHidden,
      inert,
      occlusion: hidden || clip === "full" ? "unknown" : covered(el),
      // The padding of a cell can be cut while its words are whole.
      ...(clip === "partial" && read(el, "textContent").length < 60
        ? { textClip: wordsInside(el, left, top, right, bottom) ? "none" : "partial" }
        : {}),
      rect: [b.x, b.y, b.width, b.height].map(Math.round),
    };
    states.set(el, result);
    return result;
  }
  return { inspect, style, rect };
}
