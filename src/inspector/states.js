// The one shape a user interface receives, whatever happened.
import { INTERFACE_VERSION } from "./model.js";
import { initialPreviews } from "./previews.js";

export const STATUSES = [
  "idle",
  "loading",
  "done",
  "empty",
  "partial",
  "stale",
  "unavailable",
  "error",
];

// code: [message for the user, may refresh, needs a click on the icon in the source tab]
export const REASONS = {
  CONTENT_CHANGED: ["Obsah stránky se od sběru změnil.", true, false],
  ADDRESS_CHANGED: ["Stránka od sběru změnila adresu.", true, false],
  VIEWPORT_CHANGED: ["Šířka stránky se od sběru změnila.", true, false],
  VALIDITY_CHANGED: [
    "Od sběru začala nebo skončila platnost některého údaje na stránce.",
    true,
    false,
  ],
  DOCUMENT_REPLACED: ["Ve zdrojové kartě je už jiná stránka.", true, false],
  TAB_CLOSED: ["Zdrojová karta je zavřená.", false, false],
  TAB_DISCARDED: [
    "Chrome zdrojovou kartu uspal. Otevřete ji a spusťte analýzu znovu.",
    true,
    false,
  ],
  PERMISSION_REQUIRED: ["AXO nemá přístup ke kartě. Klikněte v ní na ikonu AXO.", false, true],
  UNSUPPORTED_PAGE: ["AXO analyzuje jen stránky www.o2.cz.", true, false],
  NO_SOURCE_TAB: ["Chybí zdrojová karta. Na stránce O2 klikněte na ikonu AXO.", false, true],
  COLLECTION_FAILED: ["Sběr dat ze stránky selhal.", true, false],
  ANALYSIS_FAILED: ["Analýza získaných dat selhala.", true, false],
  INCONSISTENT_RESULT: ["Výsledek nepatří k získanému snímku, proto se nezobrazí.", true, false],
  TIMEOUT: ["Stránka na sběr dat neodpověděla včas.", true, false],
};
// Why nobody can say whether the data still match the page.
export const UNKNOWN = ["CHECKING", "SOURCE_NOT_RESPONDING", "PERMISSION_LOST", "NOT_WATCHED"];
const holding = new Set(["done", "empty", "partial", "stale"]);

const fresh = (state, more = {}) => ({
  state,
  reason: null,
  areas: [],
  checkedAt: null,
  since: null,
  ...more,
});

export function makeState({
  status,
  reason = null,
  data = null,
  freshness,
  source = null,
  identity = null,
  versions = null,
  requestId = 0,
  sequence = 0,
  previews = initialPreviews(),
  example = false,
}) {
  if (!STATUSES.includes(status)) throw new Error("status " + status);
  if (reason && !REASONS[reason]) throw new Error("reason " + reason);
  if (["stale", "unavailable", "error"].includes(status) !== !!reason)
    throw new Error("reason of " + status);
  if (data && !holding.has(status)) throw new Error("data of " + status);
  const [message, refresh, reopen] = REASONS[reason] ?? [
    null,
    !["idle", "loading"].includes(status),
    false,
  ];
  const state = !data
    ? fresh("not-applicable", status === "stale" ? { ...freshness, state: "not-applicable" } : {})
    : fresh(status === "stale" ? "outdated" : "unknown", freshness);
  return Object.freeze({
    interfaceVersion: INTERFACE_VERSION,
    example,
    sequence,
    requestId,
    status,
    display: !data
      ? "none"
      : ({ current: "current", outdated: "outdated" }[state.state] ?? "unconfirmed"),
    reason: reason && { code: reason, message },
    can: {
      refresh,
      reopenFromIcon: reopen,
      capture: !!data && previews.available && previews.state !== "running",
      checkHeaders: !!data && status !== "stale" && data.sections.robots.headers?.state !== "checking",
    },
    freshness: state,
    source,
    identity,
    versions,
    data,
    previews,
  });
}
