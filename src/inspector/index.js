// One inspection of one source tab: collects, analyzes, watches and says what is
// known. The user interface only draws the state it gets. See interface/README.md.
import { analyze } from "../analyzer/index.js";
import { buildData, CoreError, identityOf, versionsOf } from "./model.js";
import { makeState } from "./states.js";

export { INTERFACE_VERSION, SECTIONS } from "./model.js";
export { REASONS, STATUSES } from "./states.js";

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

// The moments at which a verdict may change although the page does not. Every source
// of such a moment belongs into this one list.
const momentsOf = (report) => [report.scope?.nextMoment];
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
  limits: { collectMs = 30000, answerMs = 2000, pollMs = 1000 } = {},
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
  function answered(id = question) {
    heard = Math.max(heard, id);
    const ready = asking.filter(([n]) => n <= id);
    asking = asking.filter(([n]) => n > id);
    for (const [, done] of ready) done();
  }
  // Everything that belongs to the shown result. Never mixed with the next one.
  let held = null;
  let state = makeState({ status: "idle" });

  function publish(next) {
    if (stopped) return;
    state = makeState({ ...next, requestId: run, sequence: ++sequence });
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
      } else if (message.type === "maybe") {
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
          chrome.scripting.executeScript({ target: { tabId }, files: ["watch.js", "collect.js"] }),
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
        until: firstOf(momentsOf(report)),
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
    } catch (error) {
      if (!current()) return;
      held = null;
      close();
      console.error("AXO", error?.code ?? error?.name ?? "error");
      publish({ status: "error", reason: error?.code ?? "ANALYSIS_FAILED", source: before });
    }
  }

  function look() {
    if (stopped || !held || overdue()) return;
    if (port) ask({ type: "check" });
    else return lost(run);
  }
  /** Ends when the source page has answered, or when it is known that it will not. The
   * state it returns, and has published, is the result of this check. */
  async function checkFreshness() {
    await look();
    if (port && held && held.status !== "stale") await answer();
    if (held && state.freshness.checkedAt !== held.freshness.checkedAt) publish(held);
    return state;
  }

  // What Chrome says about the tab without any further permission.
  const removed = (id) => id === tabId && gone("TAB_CLOSED");
  const replaced = (_, id) => id === tabId && gone("TAB_CLOSED");
  const updated = (id) => id === tabId && look();
  const revoked = async () => {
    const mine = run;
    if (!held || (await sameDocument()) !== null || mine !== run) return;
    // What the page says later is no proof any more: ask Chrome again first.
    close();
    doubt("PERMISSION_LOST");
  };
  // Timers of a panel in the background sleep. What it shows on return is an old
  // confirmation until the page answers.
  const seen = () => {
    if (globalThis.document?.visibilityState !== "visible") return;
    const { checkedAt, state: known } = held?.freshness ?? {};
    if (known === "current" && Date.now() - Date.parse(checkedAt) > 3 * pollMs) doubt("CHECKING");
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
    stop() {
      run++;
      stopped = true;
      bind(false);
      close();
      held = null;
      listeners.clear();
    },
  };
}
