import { parent } from "./dom.js";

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
    if (!boxes.has(el)) boxes.set(el, el.getBoundingClientRect());
    return boxes.get(el);
  };
  const clips = (v) => ["hidden", "clip", "auto", "scroll"].includes(v);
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
    let ariaHidden = false,
      inert = false,
      complexClip = false,
      zeroClip = false;
    const css = style(el);
    if (["hidden", "collapse"].includes(css.visibility))
      reasons.push("visibility");
    for (let n = el; n; n = parent(n)) {
      const s = style(n);
      ariaHidden ||= n.getAttribute("aria-hidden") === "true";
      inert ||= n.hasAttribute("inert");
      if (s.display === "none") reasons.push("display:none");
      if (s.opacity === "0") reasons.push("opacity:0");
      if (s.contentVisibility === "hidden" && n !== el)
        reasons.push("content-visibility:hidden");
      if (s.clipPath !== "none" || s.clip !== "auto") complexClip = true;
      const nodeId = index.id(n);
      // A zero-size clipping ancestor hides even descendants with large boxes.
      if (
        n !== document.body &&
        n !== document.documentElement &&
        ((clips(s.overflowY) && n.clientHeight === 0) ||
          (clips(s.overflowX) && n.clientWidth === 0)) &&
        s.display !== "inline" &&
        s.display !== "none" &&
        n.getClientRects().length
      ) {
        zeroClip = true;
        clippers.push(nodeId);
      }
      if (n.matches(".d3-faq__question__content")) {
        const aria = n.getAttribute("aria-hidden");
        const open = n.parentElement?.classList.contains(
          "d3-faq__question--open",
        );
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
        n.localName === "details" &&
        n !== el &&
        !n.querySelector(":scope > summary")?.contains(el)
      )
        disclosures.push({ nodeId, via: "details", collapsed: !n.open });
      for (const control of index.controlled.get(n) || [])
        disclosures.push({
          nodeId,
          via: "aria-controls",
          controlId: control.nodeId,
          collapsed: !control.expanded,
        });
      if (n === el || n === document.documentElement || n === document.body)
        continue;
      if (!clips(s.overflowX) && !clips(s.overflowY)) continue;
      const r = rect(n);
      const x = r.left + n.clientLeft,
        y = r.top + n.clientTop;
      const oldWidth = right - left,
        oldHeight = bottom - top;
      if (clips(s.overflowX)) {
        left = Math.max(left, x);
        right = Math.min(right, x + n.clientWidth);
      }
      if (clips(s.overflowY)) {
        top = Math.max(top, y);
        bottom = Math.min(bottom, y + n.clientHeight);
      }
      if (right - left < oldWidth || bottom - top < oldHeight)
        clippers.push(nodeId);
    }
    const check =
      el.checkVisibility?.({
        checkOpacity: true,
        checkVisibilityCSS: true,
        contentVisibilityAuto: true,
      }) ?? null;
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
    // Only classify geometry. No claim about occlusion by other layers.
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
      occlusion: "unknown",
      rect: [b.x, b.y, b.width, b.height].map(Math.round),
    };
    states.set(el, result);
    return result;
  }
  return { inspect, style, rect };
}
