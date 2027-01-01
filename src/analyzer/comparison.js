export const conflict = Symbol("conflicting labels");

// Compare one normalized semantic axis *before* considering the measurement.
// Missing information is neither evidence of equality nor a contradiction.
// A masked, conflicting or unreadable observation remains uncertain even
// when the other source has no entry. Callers decide which axes are required.
export function compareAxis(left, right) {
  let missing = false;
  for (const axis of [left, right]) {
    if (!axis || axis.state === "absent" || axis.state === "empty") missing = true;
    else if (axis.state !== "present" || axis.normalized == null) return "uncertain";
  }
  if (missing) return "missing";
  return left.normalized === right.normalized ? "equal" : "different";
}
