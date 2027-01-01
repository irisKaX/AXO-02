// The application page of AXO. It draws the state of the core and passes on what the
// person asks for. One page belongs to one source tab, "index.html#<tab>" (worker.js).
import { createInspector, tabFromAddress } from "./inspector.js";
import { $, at, dots, h, notify } from "./dom.js";
import { createPicker, goTo, panelOf, tabInfo, titleOf } from "./source.js";
import { accepts, present, searchNote, unanswered } from "./state.js";
import { renderDetail, renderIntro, renderOverview } from "./overview.js";

const CHECKING_SHOWN_AFTER = 500;
let session = null;
let screen = "home";
let detail = null;
let slow = 0;
let drawn = "";
let resume = false;

// ---------------------------------------------------------------- one source tab
/** Everything about one tab in one object. An answer for a former one finds nobody here. */
function bind(tabId) {
  session?.leave();
  session?.inspector.stop();
  closeDetail(false);
  const mine = { tabId, tab: { state: Number.isInteger(tabId) ? "checking" : "none" }, state: null, started: false, slow: false };
  mine.inspector = createInspector({ tabId });
  session = mine;
  mine.leave = mine.inspector.subscribe((next) => {
    if (session !== mine || !accepts(mine.state, next, tabId)) return;
    const before = mine.state;
    mine.state = next;
    clearTimeout(slow);
    mine.slow = false;
    if (next.freshness.reason === "CHECKING")
      slow = setTimeout(() => session === mine && ((mine.slow = true), draw()), CHECKING_SHOWN_AFTER);
    if (before && (before.status !== next.status || before.reason?.code !== next.reason?.code)) look();
    draw();
  });
  look();
}
/**
 * The core asks the page about once a second. Before a result is read, it is asked right now.
 * All verdicts leave at once, in the same step that uncovers the result, and come back only with
 * the answer to this very question. A living page answers in a few milliseconds.
 */
function withhold() {
  session.verified = (session.verified ?? 0) + 1;
  session.waiting = true;
  draw();
  return session.verified;
}
async function verify() {
  const mine = session;
  const asked = withhold();
  clearTimeout(mine.late);
  mine.late = setTimeout(() => session === mine && mine.waiting && ((mine.slow = true), draw()), CHECKING_SHOWN_AFTER);
  await mine.inspector.checkFreshness().catch(() => {});
  // Somebody left again or asked once more: only the last question counts.
  if (session !== mine || asked !== mine.verified) return;
  clearTimeout(mine.late);
  mine.waiting = false;
  if (mine.state.freshness.reason !== "CHECKING") mine.slow = false;
  draw();
}
/** Asks Chrome what the tab shows now. */
async function look() {
  const mine = session;
  const asked = (mine.asked = (mine.asked ?? 0) + 1);
  const tab = await tabInfo(mine.tabId);
  if (session !== mine || asked !== mine.asked) return;
  mine.tab = tab;
  draw();
}
const viewNow = () => {
  const known = present(session.state, session.tab);
  const view = session.waiting ? unanswered(known) : known;
  view.slow = session.slow;
  view.canRefresh = session.state.can.refresh && session.tab.state === "ready";
  return view;
};

function scan() {
  const mine = session;
  // A scan that is running is only watched. Nobody starts a second one over it.
  if (mine.state.status === "loading") return;
  closeDetail(false);
  if (mine.started) return mine.inspector.refresh();
  mine.started = true;
  return mine.inspector.start();
}
function run() {
  const { action } = viewNow();
  if (action?.kind === "scan" || action?.kind === "refresh") scan();
  else if (action?.kind === "show") show("inspector");
  else if (action?.kind === "choose") picker.show("tabs", document.activeElement);
  else if (action?.kind === "go") goTo(session.tabId).catch(look);
}

async function choose(tabId) {
  if (tabId === session.tabId) return look();
  const other = await panelOf(tabId).catch(() => null);
  if (other) return goTo(other.tabId);
  // The icon finds this page by the number in its address.
  history.replaceState(null, "", "#" + tabId);
  bind(tabId);
}

// ---------------------------------------------------------------- drawing
function draw() {
  const view = viewNow();
  const { state, tab } = session;
  // The title of a result has gone through the rules of the snapshot. Here it may say no more than before it.
  const source = view.data ? { ...state.source, title: titleOf(state.source) } : tab;
  const title = source.title || { checking: "Zjišťuji stránku", none: "Vyber stránku", closed: "Karta je zavřená", locked: "Karta bez přístupu", asleep: "Karta je uspaná", unsupported: "Jiná stránka" }[tab.state] || "Stránka bez názvu";
  const address = source.url ?? { locked: "Klikni v ní na ikonu AXO", unsupported: "AXO skenuje www.o2.cz", none: "Otevři stránku na www.o2.cz" }[tab.state] ?? "";
  $("source-title").textContent = title;
  $("source-url").textContent = address;
  $("source").title = source.url ? `${title}\n${address}` : "";
  // The sentence about search engines belongs to a current result only.
  const robots = view.verdicts ? view.data.sections.robots.signal : null;
  const signal = robots && searchNote(robots);
  $("signal").className = signal?.tone ?? "";
  $("source").setAttribute("aria-label", `Vybrat stránku · ${title}${signal ? " · " + signal.message : ""}`);
  $("signal").title = signal?.message ?? "";
  $("copy").disabled = !source.url;
  document.title = source.title ? `${source.title} – AXO` : "AXO";

  drawCard(view);
  Object.assign($("board").dataset, { phase: view.phase, status: state.status, display: view.phase === "checking" && state.display === "current" ? "unconfirmed" : state.display, request: state.requestId });
  drawPane(view);
}

function drawCard(view) {
  const text = $("scan-text"), button = $("scan-action");
  const time = view.data && session.state.source.collectedAt;
  const idle = view.phase === "idle";
  const words = idle ? "Kontrola obsahu, metadat a odkazů na aktivní stránce."
    : view.phase === "ready" ? `${view.title}. Výsledek z ${at(time)}.`
    : view.phase === "checking" && !view.slow ? `Sken je hotový. Výsledek z ${at(time)}.`
    : view.phase === "blocked" ? `${view.title}. ${view.text}`
    : view.title + ".";
  if (text.textContent !== words) text.textContent = words;
  const busy = view.phase === "busy";
  // A button that is switched off loses the keyboard. It gets it back, unless the person went on.
  if (busy && document.activeElement === button) resume = true;
  const label = busy ? "Skenuji" : view.action?.label ?? "Skenovat";
  button.disabled = busy || session.tab.state === "checking" && idle;
  button.setAttribute("aria-busy", String(busy));
  button.dataset.action = busy ? "busy" : view.action?.kind ?? "";
  if (button.dataset.label !== label) {
    button.dataset.label = label;
    button.replaceChildren(label, ...(busy ? [dots()] : []));
  }
  if (resume && !button.disabled) {
    resume = false;
    if (screen === "home" && document.activeElement === document.body) button.focus({ preventScroll: true });
  }
}
for (const sign of ["pointerdown", "keydown", "focusin"]) document.addEventListener(sign, () => (resume = false), true);

function drawPane(view) {
  const { state } = session;
  const details = !!view.data || view.phase === "busy";
  // Results, findings and their marks leave together, before anything new is drawn.
  if (detail && (!view.data || detail.snapshotId !== view.snapshotId)) closeDetail(false);
  const key = JSON.stringify([session.tabId, view.phase, view.code, view.title, view.slow, view.verdicts, view.snapshotId, view.canRefresh, view.action, view.data?.sections.images.fileSummary]);
  if (key === drawn) return;
  const first = drawn === "";
  drawn = key;
  const box = $("overview");
  const top = box.querySelector(".content")?.scrollTop ?? 0;
  if (details) renderOverview(box, view, { source: state.source }, { open: openDetail, close: () => closeDetail(), refresh: scan });
  else renderIntro(box, view, run);
  const content = box.querySelector(".content");
  if (content) content.scrollTop = top;
  if (detail) renderDetail($("detail"), detail.key, view, state, detail.kept, closeDetail);
  // The button that started the scan is gone. The keyboard continues at the heading.
  if (!first && screen === "inspector" && document.activeElement === document.body) $("overview-title")?.focus({ preventScroll: true });
}

function openDetail(key) {
  const view = viewNow();
  if (!view.data) return;
  detail = { key, snapshotId: view.snapshotId, kept: { open: new Set([0]) }, from: document.activeElement?.dataset.key };
  if (key === "scope") detail.kept.open.clear();
  const box = $("detail");
  box.hidden = false;
  box.replaceChildren();
  renderDetail(box, key, view, session.state, detail.kept, closeDetail);
  $("detail-title").focus({ preventScroll: true });
}
function closeDetail(focus = true) {
  if (!detail) return;
  const { from } = detail;
  const box = $("detail");
  const inside = box.contains(document.activeElement);
  detail = null;
  box.hidden = true;
  box.replaceChildren();
  if (focus !== false && inside) ($("overview").querySelector(`[data-key="${from}"]`) ?? $("overview-title"))?.focus({ preventScroll: true });
}

// ---------------------------------------------------------------- the application around
/** Only what is visible changes. Going there and back never touches the result. */
function show(next) {
  picker.close(false);
  if (screen === next) return;
  screen = next;
  const inside = next === "inspector";
  if (inside) verify();
  else closeDetail(false);
  $("board").dataset.view = next;
  $("home").hidden = $("modules").hidden = inside;
  $("work").hidden = !inside;
  // There is one address block. It moves with the screen.
  (inside ? $("work-head") : document.querySelector("#home .context")).prepend($("address"));
  for (const item of document.querySelectorAll(".nav-item[data-view-to]"))
    if (item.dataset.viewTo === next) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  if (inside) $("overview-title")?.focus({ preventScroll: true });
  else $("scan-action").focus({ preventScroll: true });
}

function time() {
  const now = new Date();
  const [hours, minutes] = [now.getHours(), now.getMinutes()].map((n) => String(n).padStart(2, "0"));
  const clock = $("clock");
  const key = `${now.toDateString()} ${hours}:${minutes}`;
  if (clock.dataset.now === key) return;
  clock.dataset.now = key;
  clock.replaceChildren(h("span", null, hours), h("b", null, ":"), h("span", null, minutes));
  clock.setAttribute("aria-label", `Čas ${hours}:${minutes}`);
  const part = (options) => new Intl.DateTimeFormat("cs-CZ", options).format(now);
  $("date").replaceChildren(h("time.day-sheet", { datetime: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}` }, h("span", null, String(now.getDate()))),
    h("span.daily-text", null, h("b", null, part({ weekday: "long" }).replace(/^./, (c) => c.toUpperCase())), h("small", null, part({ month: "long", year: "numeric" }))));
  $("date").setAttribute("aria-label", part({ weekday: "long", day: "numeric", month: "long", year: "numeric" }));
}

/** The dock grows under the pointer and takes its neighbours along (schváleno v katalogu, Pohyb). */
function dock(group) {
  const slots = [...group.querySelectorAll(".dock-slot")];
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const grow = (at) => slots.forEach((slot, i) => {
    const far = at === null ? 9 : Math.abs(i - at);
    slot.style.setProperty("--grow", still.matches ? 1 : { 0: 1.6, 1: 1.35, 2: 1.1 }[far] ?? 1);
    slot.style.setProperty("--push", still.matches || at === null || i === at ? "0px" : `${Math.sign(i - at) * { 1: 7, 2: 9 }[Math.min(far, 2)]}px`);
  });
  slots.forEach((slot, i) => {
    slot.addEventListener("pointerenter", () => grow(i));
    slot.addEventListener("focusin", (e) => e.target.matches(":focus-visible") && grow(i));
  });
  group.addEventListener("pointerleave", () => grow(null));
  group.addEventListener("focusout", () => grow(null));
}

const picker = createPicker({
  current: () => session.tabId,
  choose,
  opened: () => notify("Stránka se otevřela v nové kartě. Klikni v ní na ikonu AXO."),
});
$("source").addEventListener("click", () => picker.show("tabs", $("source")));
$("custom").addEventListener("click", () => picker.show("url", $("custom")));
$("copy").addEventListener("click", async () => {
  const text = $("source-url").textContent;
  notify(await navigator.clipboard.writeText(text).then(() => "Adresa je zkopírovaná.", () => "Adresu se nepodařilo zkopírovat."));
});
$("scan-action").addEventListener("click", run);
for (const node of document.querySelectorAll("[data-view-to]")) node.addEventListener("click", () => show(node.dataset.viewTo));
// Parts that are not built yet keep their place and say so. They never pretend a result.
document.addEventListener("click", (e) => {
  const off = e.target.closest("button[data-off]");
  if (off) notify(off.dataset.offText ?? `${off.dataset.off}: tuhle část teprve připravujeme.`);
});
document.querySelector("form.searchbox").addEventListener("submit", (e) => (e.preventDefault(), notify("Průzkumník: tuhle část teprve připravujeme.")));
$("help-open").addEventListener("click", () => $("help").showModal());
$("help-close").addEventListener("click", () => $("help").close());
$("help").addEventListener("click", (e) => e.target === $("help") && $("help").close());
$("version").textContent = `AXO ${chrome.runtime.getManifest().version_name}`;
document.addEventListener("keydown", (e) => e.key === "Escape" && detail && !$("help").open && closeDetail());

const dark = (on) => {
  $("shell").classList.toggle("dark", on);
  $("theme").setAttribute("aria-pressed", String(on));
};
dark(localStorage.getItem("axo-theme") === "dark");
$("theme").addEventListener("click", () => {
  const on = $("theme").getAttribute("aria-pressed") !== "true";
  localStorage.setItem("axo-theme", on ? "dark" : "light");
  dark(on);
});
document.querySelectorAll(".dock-group").forEach(dock);

// The title and the address of the source before the first scan, and its loss.
chrome.tabs.onUpdated.addListener((id, info) => id === session.tabId && (info.url || info.title || info.status || info.discarded !== undefined) && look());
chrome.tabs.onRemoved.addListener((id) => id === session.tabId && look());
// The icon was clicked on the source again. That renewed the access. Once a scan ran
// here, the core itself reacts with a new one.
chrome.runtime.onMessage.addListener((message, sender) => {
  if (sender.id === chrome.runtime.id && message?.type === "axo-open" && message.tabId === session.tabId) look();
});
// The verdicts leave already on the way out, so the first picture on return has none.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return void withhold();
  time();
  look();
  verify();
});
addEventListener("hashchange", () => tabFromAddress() !== session.tabId && bind(tabFromAddress()));

time();
setInterval(time, 1000);
bind(tabFromAddress());
