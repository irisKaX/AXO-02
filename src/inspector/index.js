// One inspection of one source tab: collects, analyzes, watches and says what is
// known. The user interface only draws the state it gets. See interface/README.md.
import { analyze } from "../analyzer/index.js";
import { buildData, CoreError, identityOf, versionsOf } from "./model.js";
import { makeState } from "./states.js";
import { filesPending, notObserved, readHeaders, wantedFiles, withFiles, withHeaders, withSignals } from "./extras.js";
import { createPreviews, refuseSource } from "./previews.js";
import { secretValue } from "../collector/labels.js";
import { marker, privacy } from "../collector/privacy.js";

export { INTERFACE_VERSION, SECTIONS } from "./model.js";
export { REASONS, STATUSES } from "./states.js";
export { formatBytes } from "./extras.js";
export { PROFILES } from "./previews.js";

const HOST = "www.o2.cz";
export function supportedPage(address) {
  try {
    const u = new URL(address);
    return (
      /^https?:$/.test(u.protocol) && u.hostname === HOST && !u.port && !u.username && !u.password
    );
  } catch {
    return false;
  }
}
/** The source tab that the icon wrote into the address of the page: "index.html#123". */
export const tabFromAddress = (hash = globalThis.location?.hash ?? "") =>
  /^#\d+$/.test(hash) ? Number(hash.slice(1)) : null;

/** One address on its own, protected by the rules of the snapshot. */
const seal = (address) => privacy().seal({ blocks: [], meta: [], links: [{ raw: address, url: address }] }).links[0].url;
const withoutQuery = (address) => {
  try {
    const u = new URL(address);
    return u.origin + u.pathname;
  } catch {
    return "";
  }
};
// A word that no page would put into its name for people. Once the page is read, the rules of
// the snapshot also know which of them a field or a label calls a secret. Before that nobody does.
const opaqueWord = (word) =>
  word.includes("_") || /\p{L}[^\s]*[,;]\S/u.test(word) || (secretValue(word) && !/^\d+\p{L}{1,4}(?:\/\p{L}{1,4})?$/u.test(word));
// "Váš kód: 4821", "heslo je slunce": short or ordinary, yet said to be one.
const told = /(?<!\p{L})(?:hesl\p{L}*|passw\p{L}*|passcode|pin\p{L}{0,2}|puk|token\p{L}*|k[oó]d\p{L}{0,3}|code)(?!\p{L})(?:\s*[:=–-]|\s+(?:je|zní|is)(?!\p{L})|\D{0,20}\d)/iu;
/**
 * What may be shown about a tab that was not read: its address without the query, and its
 * title, or null when the title may hold something private. The only way from the raw data of
 * Chrome to the screen.
 */
export function publicTab({ url = "", title = "" } = {}) {
  const shown = { url: seal(withoutQuery(url)), title: null };
  const text = title.replace(/\s+/gu, " ").trim();
  // Before the page names itself Chrome shows its whole address there.
  const address = url.replace(/^https?:\/\//i, "");
  const host = address.split(/[/?#]/)[0];
  if (!text || /^[a-z][a-z\d+.-]*:\/\//i.test(text) || (host && text.toLowerCase().startsWith(host.toLowerCase()) && /^[/?#:]|^$/.test(text.slice(host.length)))) return shown;
  const safe = privacy().seal({ blocks: [], meta: [{ key: "title", value: text }], links: [] }).meta[0].value;
  const words = text.split(" ").map((w) => w.replace(/^[^\p{L}\p{N}_]+|[^\p{L}\p{N}_]+$/gu, ""));
  if (safe === text && !told.test(text) && !words.some(opaqueWord)) shown.title = text;
  return shown;
}
const bare = (address) => address.split("#")[0];
const WITHOUT_COOKIES = { credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer" };
// The moments at which a verdict may change although the page does not. Every source
// of such a moment belongs into this one list.
const momentsOf = (report, data) => [report.scope?.nextMoment, ...robotsMoments(data)];
// "unavailable_after" in the page and in the headers that were checked later. A term that
// ran out between the reading and now is still in the list, so nothing slips through.
const robotsMoments = ({ sections: { robots } }) =>
  [...(robots.items ?? []), ...(robots.headers?.robots ?? [])].flatMap((d) =>
    d.rules.filter((r) => r.until && !r.expired).map((r) => r.until),
  );
const firstOf = (moments) => {
  const known = moments.map((m) => (m ? Date.parse(m) : NaN)).filter(Number.isFinite);
  return known.length ? Math.min(...known) : Infinity;
};

const stamp = () => new Date().toISOString();
const within = (promise, ms) => {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, no) => (timer = setTimeout(() => no(new CoreError("TIMEOUT")), ms))),
  ]).finally(() => clearTimeout(timer));
};

export function createInspector({
  tabId = tabFromAddress(),
  chrome = globalThis.chrome,
  limits: { collectMs = 30000, answerMs = 2000, pollMs = 1000, extraMs = 8000, previews: previewLimits } = {},
} = {}) {
  const listeners = new Set();
  let run = 0,
    sequence = 0,
    stopped = false,
    port = null,
    waiting = 0,
    beat = 0,
    question = 0,
    alarm = 0;
  // Those who wait for the answer to a question: [its number, what to call].
  let asking = [],
    heard = 0;
  // Only an answer to this question or to a later one may confirm the result. What the page said
  // before somebody came back proves nothing about what it shows now.
  let needed = 0;
  function answered(id = question) {
    heard = Math.max(heard, id);
    const ready = asking.filter(([n]) => n <= id);
    asking = asking.filter(([n]) => n > id);
    for (const [, done] of ready) done();
  }
  // Everything that belongs to the shown result. Never mixed with the next one.
  let held = null;
  let last = { status: "idle" };
  const previews = createPreviews({
    chrome, seal, source: previewSource, allowed: supportedPage, limits: previewLimits,
    changed: () => publish(last),
  });
  let state = makeState({ ...last, previews: previews.get() });

  function publish(next) {
    if (stopped) return;
    last = next;
    state = makeState({ ...next, previews: previews.get(), requestId: run, sequence: ++sequence });
    for (const listener of [...listeners])
      try {
        listener(state);
      } catch (error) {
        console.error(error);
      }
  }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function freshness(next) {
    if (!held || held.status === "stale") return;
    const { checkedAt: _, ...before } = held.freshness;
    const { checkedAt: __, ...after } = { reason: null, areas: [], since: null, ...next };
    held.freshness = { ...after, checkedAt: next.checkedAt ?? held.freshness.checkedAt };
    if (!same(before, after)) publish(held);
  }
  const confirm = () => overdue() || freshness({ state: "current", checkedAt: stamp() });
  const doubt = (reason) => freshness({ state: "unknown", reason });

  // "Platí do 31. 1.": the result was right for its time and that time is over. The
  // clock of the computer decides, a timer may sleep together with it.
  function overdue() {
    if (!held || held.status === "stale" || Date.now() < held.until) return false;
    outdate("VALIDITY_CHANGED");
    return true;
  }
  function guard() {
    clearTimeout(alarm);
    if (!held || !Number.isFinite(held.until) || overdue()) return;
    alarm = setTimeout(guard, Math.min(held.until - Date.now(), 30000));
  }
  /** The page went on. `keep`: the data still describe the same page and may stay, marked. */
  function outdate(reason, areas = [], keep = true) {
    if (!held) return;
    if (held.status === "stale" && keep) return;
    const now = stamp();
    close();
    // Changed words leave the pictures valid, they are of another load anyway.
    if (!keep || reason === "ADDRESS_CHANGED") previews.discard();
    held = {
      ...held,
      status: "stale",
      reason,
      data: keep ? held.data : null,
      identity: keep ? held.identity : null,
      freshness: { state: "outdated", reason, areas, checkedAt: now, since: now },
    };
    publish(held);
    if (!keep) held = null;
  }
  function gone(reason) {
    const source = held?.source ?? state.source;
    if (state.status === "unavailable" && state.reason.code === reason) return;
    run++;
    close();
    previews.discard();
    held = null;
    publish({ status: "unavailable", reason, source });
  }
  function close() {
    clearTimeout(waiting);
    clearTimeout(alarm);
    clearTimeout(beat);
    answered();
    const old = port;
    port = null;
    try {
      old?.disconnect();
    } catch {}
  }

  function listen(mine) {
    const { chromeDocumentId } = held.identity;
    const own = (port = chrome.tabs.connect(tabId, {
      name: "axo-watch",
      ...(chromeDocumentId ? { documentId: chromeDocumentId } : { frameId: 0 }),
    }));
    own.onMessage.addListener((message) => {
      if (own !== port || mine !== run) return;
      if (message.type === "same" && message.id < needed) return answered(message.id);
      clearTimeout(waiting);
      if (message.type === "same") {
        confirm();
        // A rule added to a style sheet by a script shows another price and leaves no
        // trace in the document. Only looking again finds it.
        clearTimeout(beat);
        beat = setTimeout(
          () => ask({ type: "poll" }),
          Math.min(Math.max(pollMs, (message.cost ?? 0) * 25), 10000),
        );
      } else if (message.type === "images") measureFiles(mine);
      else if (message.type === "maybe") {
        // Something changed a moment ago. Nobody knows yet whether it matters.
        doubt("CHECKING");
        clearTimeout(waiting);
        waiting = setTimeout(() => ask({ type: "check" }), Math.min(message.pause ?? 0, 1000));
      } else if (message.type === "lost") doubt("NOT_WATCHED");
      else if (message.type === "changed") {
        const areas = message.areas.filter((a) => a !== "address" && a !== "viewport");
        outdate(
          message.areas.includes("address")
            ? "ADDRESS_CHANGED"
            : areas.length
              ? "CONTENT_CHANGED"
              : "VIEWPORT_CHANGED",
          areas,
        );
      }
      if (message.id) answered(message.id);
    });
    own.onDisconnect.addListener(() => {
      void chrome.runtime.lastError;
      if (own !== port || mine !== run) return;
      port = null;
      lost(mine, true);
    });
    ask({ type: "watch", time: held.source.collectedAt });
  }
  function ask(message) {
    if (!port) return;
    clearTimeout(waiting);
    clearTimeout(beat);
    const silent = () => {
      doubt("SOURCE_NOT_RESPONDING");
      answered();
    };
    waiting = setTimeout(silent, answerMs);
    try {
      port.postMessage({ ...message, id: ++question });
    } catch {
      silent();
    }
  }
  const answer = () =>
    new Promise((done) => (heard >= question ? done() : asking.push([question, done])));
  // The connection ends when the document does. Ask Chrome what is there now.
  async function lost(mine, disconnected = false) {
    clearTimeout(waiting);
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (mine !== run || !held) return;
    if (!tab) return gone("TAB_CLOSED");
    if (tab.discarded) return gone("TAB_DISCARDED");
    const alive = await sameDocument();
    if (mine !== run || !held) return;
    // A document that went away and that Chrome does not let us ask about any more
    // is not the one we read: the tab went to another site.
    if (alive === false || (alive === null && disconnected))
      return outdate("DOCUMENT_REPLACED", [], false);
    if (held.status === "stale") return;
    if (alive === null) return doubt("PERMISSION_LOST");
    if (disconnected) {
      if (held.reconnected) return doubt("NOT_WATCHED");
      held.reconnected = true;
    }
    listen(mine);
  }
  /** true, false, or null when Chrome does not let us ask. */
  async function sameDocument() {
    const id = held?.identity?.chromeDocumentId;
    if (!id) return null;
    try {
      const [frame] = await chrome.scripting.executeScript({
        target: { tabId, documentIds: [id] },
        func: () => true,
      });
      return frame?.result === true;
    } catch (error) {
      return /cannot access|permission|must request/i.test(error?.message ?? "") ? null : false;
    }
  }

  async function refresh() {
    if (stopped) return;
    const mine = ++run;
    const current = () => mine === run && !stopped;
    close();
    previews.discard();
    const before = held?.source ?? state.source;
    held = null;
    if (!Number.isInteger(tabId))
      return publish({ status: "unavailable", reason: "NO_SOURCE_TAB" });
    publish({ status: "loading", source: before });
    try {
      const tab = await chrome.tabs.get(tabId).catch(() => null);
      if (!current()) return;
      if (!tab) return gone("TAB_CLOSED");
      if (tab.discarded) return gone("TAB_DISCARDED");
      // Other pages are not read at all. Without a grant the address is unknown and
      // the injection itself gives the answer.
      if (tab.url && !supportedPage(tab.url)) return gone("UNSUPPORTED_PAGE");
      let frame;
      try {
        [frame] = await within(
          chrome.scripting.executeScript({ target: { tabId }, files: ["watch.js", "signals.js", "collect.js"] }),
          collectMs,
        );
      } catch (error) {
        if (error instanceof CoreError) throw error;
        if (!current()) return;
        const still = await chrome.tabs.get(tabId).catch(() => null);
        if (!current()) return;
        if (!still) return gone("TAB_CLOSED");
        if (/cannot access|permission|must request|cannot be scripted/i.test(error?.message ?? ""))
          return gone("PERMISSION_REQUIRED");
        throw new CoreError("COLLECTION_FAILED", error?.message);
      }
      if (!current()) return;
      const snapshot = frame?.result;
      if (!snapshot?.snapshot?.id) throw new CoreError("COLLECTION_FAILED");
      const reading = inDocument(frame.documentId, (time) => globalThis.__axoSignals1.take(time), [snapshot.time]).catch(() => null);
      let report, data;
      try {
        report = analyze({ inputVersion: "1.0", snapshot });
        data = buildData(snapshot, report);
      } catch (error) {
        if (error?.code === "UNSUPPORTED_INPUT" && !supportedPage(snapshot.url))
          return gone("UNSUPPORTED_PAGE");
        throw error?.code === "INCONSISTENT_RESULT"
          ? error
          : new CoreError("ANALYSIS_FAILED", error?.code ?? error?.name);
      }
      const signals = await reading;
      if (!current()) return;
      data = filesPending(withSignals(data, signals?.error || Array.isArray(signals?.canonical) ? signals : null));
      held = {
        status: { full: "done", partial: "partial", empty: "empty" }[data.completeness],
        data,
        source: {
          tabId,
          url: data.page.url,
          title: data.page.title,
          collectedAt: data.page.collectedAt,
        },
        identity: { ...identityOf(report), chromeDocumentId: frame.documentId ?? null },
        versions: versionsOf(report),
        until: firstOf(momentsOf(report, data)),
        freshness: {
          state: "unknown",
          reason: "CHECKING",
          areas: [],
          checkedAt: null,
          since: null,
        },
      };
      publish(held);
      listen(mine);
      guard();
      measureFiles(mine);
    } catch (error) {
      if (!current()) return;
      held = null;
      close();
      console.error("AXO", error?.code ?? error?.name ?? "error");
      publish({ status: "error", reason: error?.code ?? "ANALYSIS_FAILED", source: before });
    }
  }

  /** A call into the very document that was analyzed. It fails when that document is gone. */
  async function inDocument(id, func, values) {
    const [answer] = await within(
      chrome.scripting.executeScript({ target: { tabId, ...(id ? { documentIds: [id] } : {}) }, func, args: values }),
      extraMs,
    );
    return answer?.result ?? null;
  }
  // The sizes come on their own, the analysis never waits for them.
  let measuring = 0;
  async function measureFiles(mine) {
    const own = ++measuring;
    const rows = await inDocument(held.identity.chromeDocumentId, (wanted) => globalThis.__axoSignals1.measure(wanted), [wantedFiles(held.data)]).catch(() => null);
    if (mine !== run || own !== measuring || !held?.data || stopped) return;
    held = { ...held, data: withFiles(held.data, Array.isArray(rows) ? rows : null) };
    publish(held);
  }

  /** Asks the server for the same public address once more, only when the user wants it. */
  async function checkHeaders() {
    if (!state.can.checkHeaders || !held?.data || overdue()) return;
    const mine = run;
    const set = (headers) => {
      if (mine !== run || !held?.data || stopped) return;
      const data = withHeaders(held.data, headers);
      held = { ...held, data, until: Math.min(held.until, firstOf(robotsMoments(data))) };
      publish(held);
      guard();
    };
    set(notObserved("CHECKING"));
    const control = new AbortController();
    const timer = setTimeout(() => control.abort(), extraMs);
    try {
      const { address } = await previewSource();
      const answer = await fetch(address, { ...WITHOUT_COOKIES, signal: control.signal });
      const got = { status: answer.status, redirected: answer.redirected, url: answer.url, robots: answer.headers.get("x-robots-tag"), link: answer.headers.get("link"), checkedAt: stamp() };
      control.abort(); // the body is of no interest
      const again = await previewSource();
      set(again.address === address ? readHeaders(got, seal) : notObserved("SOURCE_CHANGED"));
    } catch (error) {
      set(notObserved({ ADDRESS_HIDDEN: "ADDRESS_HIDDEN", SOURCE_CHANGED: "SOURCE_CHANGED" }[error?.code] ?? "REQUEST_FAILED"));
    } finally {
      clearTimeout(timer);
    }
  }

  /** The public address that the analyzed document still has. Its real form never enters the state. */
  async function previewSource() {
    const own = held;
    if (!own?.data) refuseSource("NO_ANALYSIS");
    if (own.source.url.includes(marker)) refuseSource("ADDRESS_HIDDEN");
    const same = await sameDocument();
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!same || !tab || held?.identity?.snapshotId !== own.identity.snapshotId) refuseSource("SOURCE_CHANGED");
    if (!supportedPage(tab.url)) refuseSource("SOURCE_CHANGED");
    if (seal(tab.url).includes(marker)) refuseSource("ADDRESS_HIDDEN");
    if (bare(tab.url) !== bare(own.source.url)) refuseSource("SOURCE_CHANGED");
    return { address: bare(tab.url), snapshotId: own.identity.snapshotId };
  }

  function look() {
    if (stopped || !held || overdue()) return;
    if (port) ask({ type: "check" });
    else return lost(run);
  }
  /** Ends when the source page has answered, or when it is known that it will not. The
   * state it returns, and has published, is the result of this check. */
  async function checkFreshness() {
    if (port) needed = question + 1;
    await look();
    if (port && held && held.status !== "stale") await answer();
    if (held && state.freshness.checkedAt !== held.freshness.checkedAt) publish(held);
    return state;
  }

  // What Chrome says about the tab without any further permission.
  const removed = (id) => id === tabId && gone("TAB_CLOSED");
  const replaced = (_, id) => id === tabId && gone("TAB_CLOSED");
  const updated = (id, info) => {
    if (id !== tabId) return;
    // An outdated result is no longer watched, but its pictures may still be shown.
    if (info?.url && held && bare(info.url) !== bare(held.source.url) && previews.discard()) publish(held);
    look();
  };
  const revoked = async () => {
    const mine = run;
    if (!held || (await sameDocument()) !== null || mine !== run) return;
    // What the page says later is no proof any more: ask Chrome again first.
    close();
    doubt("PERMISSION_LOST");
  };
  // What was confirmed in the background is no proof of what the page shows on return,
  // however short the time was.
  const seen = () => {
    if (globalThis.document?.visibilityState !== "visible") return;
    if (port) needed = question + 1;
    if (held?.freshness.state === "current") doubt("CHECKING");
    look();
  };
  // The icon was clicked again on the source page, which renews the access.
  const asked = (message, sender) => {
    if (sender?.id === chrome.runtime.id && message?.type === "axo-open" && message.tabId === tabId)
      refresh();
  };
  let bound = false;
  function bind(on) {
    if (bound === on) return;
    bound = on;
    const how = on ? "addListener" : "removeListener";
    chrome.tabs.onRemoved[how](removed);
    chrome.tabs.onReplaced[how](replaced);
    chrome.tabs.onUpdated[how](updated);
    chrome.permissions?.onRemoved?.[how](revoked);
    chrome.runtime.onMessage[how](asked);
    globalThis.document?.[on ? "addEventListener" : "removeEventListener"](
      "visibilitychange",
      seen,
    );
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      listener(state);
      return () => listeners.delete(listener);
    },
    start() {
      if (stopped) return Promise.resolve();
      if (chrome?.tabs) bind(true);
      return refresh();
    },
    refresh,
    checkFreshness,
    checkHeaders,
    /** "desktop", "tablet", "mobile", or a list. Without a name all three. */
    capture: (names) => previews.capture(names),
    cancelCapture: () => previews.cancel(),
    stop() {
      run++;
      previews.discard();
      stopped = true;
      bind(false);
      close();
      held = null;
      listeners.clear();
    },
  };
}
