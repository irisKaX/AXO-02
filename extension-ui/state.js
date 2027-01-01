// What the interface state of the core means for the screen. Pure functions, no Chrome
// and no DOM, so tests/ui/state.mjs runs them over the samples of the interface. Nothing is measured
// or judged here. The core decides, this file only says what may be seen and offered.

/** The words of AXO for the codes of the core. An unknown code keeps the sentence of the core. */
const WORDS = {
  CONTENT_CHANGED: ["Obsah stránky se změnil", "Od skenu se na stránce něco změnilo. Obnov sken a uvidíš nové výsledky."],
  VIEWPORT_CHANGED: ["Šířka stránky se změnila", "Stránka se teď může zobrazovat jinak než při skenu. Obnov sken."],
  VALIDITY_CHANGED: ["Platnost údajů se změnila", "Od skenu začal nebo skončil platit některý údaj na stránce. Obnov sken."],
  ADDRESS_CHANGED: ["Stránka má jinou adresu", "Výsledek patřil předchozí adrese, proto se už nezobrazuje."],
  DOCUMENT_REPLACED: ["V kartě je nově načtená stránka", "Výsledek patřil předchozímu načtení, proto se už nezobrazuje."],
  TAB_CLOSED: ["Karta se stránkou je zavřená", "Vyber jinou stránku, nebo ji otevři znovu a klikni v ní na ikonu AXO."],
  TAB_DISCARDED: ["Chrome kartu uspal", "Přejdi na kartu, počkej na načtení a klikni v ní na ikonu AXO."],
  PERMISSION_REQUIRED: ["AXO nemá ke kartě přístup", "Přejdi na kartu a klikni v ní na ikonu AXO."],
  PERMISSION_LOST: ["AXO ztratilo přístup ke kartě", "Přejdi na kartu a klikni v ní na ikonu AXO."],
  UNSUPPORTED_PAGE: ["Tuhle stránku AXO neskenuje", "AXO umí skenovat stránky na www.o2.cz. Vyber jinou stránku."],
  NO_SOURCE_TAB: ["Není vybraná žádná stránka", "Vyber stránku, nebo na stránce O2 klikni na ikonu AXO."],
  COLLECTION_FAILED: ["Sken se nepovedl", "Stránku se nepodařilo přečíst. Zkus to znovu."],
  ANALYSIS_FAILED: ["Sken se nepovedl", "Stránku AXO přečetlo, ale nedokázalo ji vyhodnotit. Zkus to znovu."],
  INCONSISTENT_RESULT: ["Sken se nepovedl", "Výsledek nepatřil k přečtené stránce, proto se nezobrazí. Zkus to znovu."],
  TIMEOUT: ["Stránka neodpověděla včas", "Počkej, až se stránka načte, a zkus to znovu."],
  CHECKING: ["Ověřuji, jestli výsledek pořád platí", "Na stránce se něco pohnulo. Za chvíli bude jasno."],
  SOURCE_NOT_RESPONDING: ["Aktuálnost teď nejde ověřit", "Stránka neodpovídá. Výsledek nemusí odpovídat tomu, co je na ní teď."],
  NOT_WATCHED: ["Aktuálnost teď nejde ověřit", "AXO stránku přestalo sledovat. Obnov sken, ať máš jistotu."],
};
export const words = (code, message) => WORDS[code] ?? [message ?? "Stav stránky není známý", ""];

// Data that describe another page or that AXO may no longer read never stay on the screen.
const HIDDEN = new Set(["ADDRESS_CHANGED", "DOCUMENT_REPLACED", "PERMISSION_LOST"]);

const why = (state) => state.reason?.code ?? (state.display === "unconfirmed" ? state.freshness.reason : null);

/** A state that arrives late, or from another tab, never replaces a newer one. */
export function accepts(last, next, tabId) {
  if (next.source && Number.isInteger(next.source.tabId) && Number.isInteger(tabId) && !next.example && next.source.tabId !== tabId) return false;
  if (!last) return true;
  return next.requestId > last.requestId || (next.requestId === last.requestId && next.sequence >= last.sequence);
}

/**
 * state: the state of the interface 1.1. tab: what the page itself knows about the
 * source tab, { state: "ready" | "none" | "closed" | "locked" | "unsupported" | "asleep" }.
 */
export function present(state, tab = { state: "ready" }) {
  const code = why(state);
  const data = state.data && state.display !== "none" && !HIDDEN.has(code) ? state.data : null;
  const view = {
    phase: "",
    code,
    data,
    // Colours, verdicts and findings speak about the page as it is now.
    verdicts: !!data && state.display === "current",
    snapshotId: data ? state.identity?.snapshotId ?? null : null,
    action: null,
    title: "",
    text: "",
  };
  const end = (phase, action, [title, text]) => Object.assign(view, { phase, action, title, text });
  const SCAN = { kind: "scan", label: "Skenovat" };
  const AGAIN = { kind: "refresh", label: "Obnovit sken" };
  const CHOOSE = { kind: "choose", label: "Vybrat stránku" };
  const GO = { kind: "go", label: "Přejít na kartu" };
  // What can be done when there is nothing to show depends on the tab as it is now.
  const blocked = {
    none: [CHOOSE, words("NO_SOURCE_TAB")],
    closed: [CHOOSE, words("TAB_CLOSED")],
    locked: [GO, words("PERMISSION_REQUIRED")],
    asleep: [GO, words("TAB_DISCARDED")],
    unsupported: [CHOOSE, words("UNSUPPORTED_PAGE")],
  }[tab.state];

  if (state.status === "loading") return end("busy", null, ["Skenuji stránku", "Výsledek se ukáže hned, jak bude hotový."]);
  if (state.status === "idle")
    return blocked ? end("blocked", ...blocked) : end("idle", SCAN, ["Stránka je připravená", "Spusť sken a uvidíš, co na stránce je."]);
  if (data) {
    if (state.display === "current")
      return end("ready", { kind: "show", label: "Zobrazit" },
        { partial: ["Sken je neúplný", "Část stránky se nepodařilo přečíst."], empty: ["Na stránce nic není", "Sken doběhl, ale nenašel nic, co AXO sleduje."] }[data.completeness] ??
          ["Sken je hotový", "Výsledek popisuje stránku v čase skenu."]);
    if (state.display === "outdated") return end("old", state.can.refresh ? AGAIN : GO, words(code, state.reason?.message));
    return end(code === "CHECKING" ? "checking" : "unsure", { kind: "show", label: "Zobrazit" }, words(code));
  }
  const text = words(code, state.reason?.message);
  if (blocked && state.status !== "error") return end("blocked", blocked[0], code && code !== "DOCUMENT_REPLACED" ? text : blocked[1]);
  if (code === "PERMISSION_LOST" || code === "PERMISSION_REQUIRED" || code === "TAB_DISCARDED") return end("blocked", GO, text);
  if (code === "TAB_CLOSED" || code === "NO_SOURCE_TAB") return end("blocked", CHOOSE, text);
  // The tab shows a supported page again although the last attempt met another one.
  if (state.can.refresh) return end(state.status === "error" ? "failed" : "gone", { ...AGAIN, label: state.status === "error" ? "Zkusit znovu" : "Skenovat znovu" }, code === "UNSUPPORTED_PAGE" ? ["Stránka je připravená", "Spusť sken a uvidíš, co na stránce je."] : text);
  return end("blocked", CHOOSE, text);
}

/** A check was asked for and the page has not answered yet: the numbers stay, no verdict does. */
export function unanswered(view) {
  if (view.phase !== "ready") return view;
  const [title, text] = words("CHECKING");
  return { ...view, phase: "checking", code: "CHECKING", verdicts: false, title, text };
}

// ---- numbers and verdicts of the overview ----

/** FAIL wins. A green mark needs every finding to pass, one unknown is enough to lose it. */
export function toneOf(findings) {
  const failed = findings.filter((f) => f.status === "FAIL");
  if (failed.length) return failed.some((f) => f.severity === "error") ? "bad" : "warn";
  const known = findings.filter((f) => f.status !== "NOT_APPLICABLE" && f.status !== "INFO");
  return known.length && known.every((f) => f.status === "PASS") ? "ok" : null;
}
/** An offer named in the title or the description is paired by its own rule, without the comparison of
 * whole conditions that prices got after Issue #25. So it stays a hint. */
const careful = (f) =>
  f?.ruleId !== "META.MATCH" ? f
  : f.status === "PASS" ? { ...f, status: "UNKNOWN", explanation: "Stejný údaj je i ve viditelném obsahu. Jestli platí za stejných podmínek, AXO zatím nepozná." }
  : f.status === "FAIL" ? { ...f, severity: "warning", explanation: "Údaj se možná liší od viditelného obsahu. Zkontroluj, jestli platí za stejných podmínek." }
  : f;
export const findingsOf = (data, ids, keep = () => true) => ids.map((id) => careful(data.findings[id])).filter((f) => f && keep(f));
/** Zero means "checked and there is none". An area that was not read whole cannot say that. */
const counted = (section, n) => (section.state === "unavailable" || (section.state === "partial" && !n) ? null : n);
const elements = (items) => new Set(items.map((i) => i.nodeId)).size;

/**
 * A found price is not a correct price (Issue #29). Three groups that never overlap and always add up:
 * a difference to look at, the same amount in another source, and no conclusion at all. Even the second
 * one says only that two places of the web agree, never that the amount itself is right.
 */
export const suspect = (p) => p.current && p.verdict.state === "mismatch";
export const agrees = (p) => p.current && p.verdict.state === "match";
/** One sentence for the numbers of the prices, so that none of them reads as a confirmation. */
export function priceNote({ current, suspect, same, open }) {
  if (current === null) return "Ceny se nepodařilo zjistit.";
  if (suspect === null) return "Nalezené ceny. Hodnocení patřilo předchozímu stavu stránky.";
  if (!current) return "Sken na stránce žádnou aktuální cenu nenašel.";
  if (!suspect && !same) return "Správnost žádné z nalezených cen není ověřená.";
  if (!same) return "Rozpory zkontroluj. Správnost cen není ověřená.";
  return `Stejná částka i v jiném zdroji: ${same}. Správnost cen tím není potvrzená.`;
}
/** Only a ban is certain. A missing one is no permission. */
export const searchNote = (signal) => (signal.color === "green" ? { tone: "", message: "Zákaz pro vyhledávače AXO ve stránce nenašlo. Povolení tím nepotvrzuje." } : { tone: signal.color ?? "", message: signal.message });

/** The numbers of the cards. Without valid verdicts they are left out, not guessed. */
export function summary({ data, verdicts }) {
  const { metadata, headings, links, actions, images, prices } = data.sections;
  const text = (key) => {
    const items = metadata.items.filter((i) => i.key === key);
    const own = findingsOf(data, metadata.findingIds, (f) => f.property === key);
    return {
      key,
      length: items[0]?.lengthUtf16 ?? null,
      state: items.length ? "present" : metadata.missing.includes(key) ? "missing" : "unknown",
      tone: verdicts ? toneOf(own) : null,
    };
  };
  const h1 = headings.items.filter((h) => h.level === 1);
  const first = h1.find((h) => h.visibility !== "hidden" && h.text) ?? h1[0] ?? null;
  const withAlt = images.items.filter((i) => i.alt.state !== "not-applicable");
  const alt = (state) => counted(images, elements(withAlt.filter((i) => i.alt.state === state)));
  return {
    title: text("title"),
    description: text("description"),
    h1: {
      text: first?.text ?? null,
      more: Math.max(0, h1.length - 1),
      state: first ? "present" : headings.missingH1 ? "missing" : "unknown",
      tone: verdicts ? toneOf(findingsOf(data, headings.findingIds, (f) => f.ruleId.startsWith("H1."))) : null,
    },
    links: {
      all: counted(links, links.count),
      internal: counted(links, links.items.filter((l) => l.kind === "internal").length),
      actions: counted(actions, actions.count),
    },
    // Only <img> can have an alternative text. Backgrounds and drawn icons are in the detail.
    images: { all: counted(images, elements(withAlt)), missing: alt("missing"), empty: alt("empty") },
    prices: {
      current: counted(prices, prices.summary.current),
      suspect: verdicts ? counted(prices, prices.items.filter(suspect).length) : null,
      same: verdicts ? counted(prices, prices.items.filter(agrees).length) : null,
      open: verdicts ? counted(prices, prices.items.filter((p) => p.current && !suspect(p) && !agrees(p)).length) : null,
    },
  };
}
