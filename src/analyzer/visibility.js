// The one answer to "does the customer see this?". Observed prices, confirmed
// offers, FAQ statements and every other rule ask here, so a covered or clipped
// amount cannot disappear from one part of the report and decide in another.
const finite = (list) => list.every(Number.isFinite);

// Shown means painted, not covered or clipped, and reachable by scrolling the
// page up and down. A slide that waits beside the viewport is not shown.
// ARIA attributes say what a screen reader announces, not what is painted.
export function unseen(row, width) {
  const v = row?.visibility;
  if (!v || typeof v !== "object") return "UNVERIFIED_VISIBILITY";
  if (v.collapsed || v.state === "collapsed") return "COLLAPSED";
  if (v.hidden || v.state === "hidden") return "HIDDEN";
  if (v.clip === "full" || v.state === "clipped") return "CLIPPED";
  if (v.occlusion === "covered") return "COVERED";
  if (v.disclosures?.some?.((d) => d?.collapsed !== false)) return "UNVERIFIED_DISCLOSURE";
  if (v.hidden !== false || v.check !== true) return "HIDDEN";
  if (v.occlusion === "partial") return "PARTLY_COVERED";
  const whole = v.clip === "partial" && v.textClip === "none";
  if (v.clip === "partial" && !whole) return "CLIPPED";
  if ((v.clip !== "none" && !whole) || !Array.isArray(v.rect)) return "UNVERIFIED_VISIBILITY";
  const [x, y, w, h] = v.rect;
  if (!finite([x, y, w, h])) return "UNVERIFIED_VISIBILITY";
  if (!(w > 0 && h > 0)) return "HIDDEN";
  if (!whole && Number.isFinite(width) && (x < -1 || x + w > width + 1)) return "OUTSIDE_VIEWPORT";
  return null;
}

const never = new Set(["HIDDEN", "COLLAPSED", "CLIPPED", "COVERED"]);
// For rules about content in general. A row that reaches beside the viewport is
// still readable text. Panels and carousels need more than geometry below the
// first screen.
export function visibility(row, width, panels) {
  const v = row?.visibility;
  const reason = unseen(row, width);
  if (never.has(reason) && !(reason === "CLIPPED" && v.clip === "partial")) {
    // Unproven rendering is no proof of hiding.
    return reason === "HIDDEN" && !v.hidden && v.state !== "hidden" ? "unknown" : "excluded";
  }
  if (reason && reason !== "OUTSIDE_VIEWPORT") return "unknown";
  if (row.containsHidden || row.containsCollapsed) return "unknown";
  const [x, , w] = v.rect;
  if (v.state === "in-viewport" || (v.state === "partial" && v.viewport === true))
    return v.viewport === true ? "eligible" : "unknown";
  if (
    ["offscreen", "partial"].includes(v.state) &&
    v.viewport === false &&
    !row.areas?.carousel &&
    (!row.areas?.panel || panels?.has(row.areas.panel)) &&
    x < width &&
    x + w > 0
  )
    return "eligible";
  return "unknown";
}
