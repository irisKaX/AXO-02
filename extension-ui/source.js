// The source tab: what Chrome lets us know about it, and the choice of another one.
// Only "activeTab" is asked for, so Chrome tells the address of a tab after the icon was
// clicked in it and of no other. Choosing or typing something never starts a scan.
import { publicTab, supportedPage } from "./inspector.js";
import { $, h, icon } from "./dom.js";

const own = (path) => chrome.runtime.getURL(path);
/** The address without the query and the fragment. Those may carry private values. */
export const plain = (address) => {
  try {
    const u = new URL(address);
    return u.origin + u.pathname;
  } catch {
    return "";
  }
};
// The title and the address of a tab pass through publicTab() and nowhere else, so that the head,
// the list, their names for a screen reader and the title of this window say the same.
const describe = (tab) =>
  !tab ? { state: "closed" }
  : tab.discarded ? { state: "asleep" }
  : !tab.url ? { state: "locked" }
  : !supportedPage(tab.url) ? { state: "unsupported" }
  : named(publicTab(tab));
/** The same for a page that was read. What the snapshot hid stays marked as hidden. */
export const titleOf = ({ url, title }) => (title?.includes("⟦AXO-skryto⟧") ? title : publicTab({ url, title: title ?? "" }).title ?? url);
const named = ({ url, title }) => ({ state: "ready", url, title: title ?? url });

export async function tabInfo(tabId) {
  if (!Number.isInteger(tabId)) return { state: "none" };
  return describe(await chrome.tabs.get(tabId).catch(() => null));
}
/** Brings a tab to the front. Chrome needs no further permission for it. */
export async function goTo(tabId) {
  const tab = await chrome.tabs.update(tabId, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
}
/** The page of AXO that already belongs to this tab, other than this very one. */
export async function panelOf(tabId) {
  const me = await chrome.tabs.getCurrent();
  const open = await chrome.runtime.getContexts({ contextTypes: ["TAB"] });
  return open.find((c) => c.documentUrl === `${own("index.html")}#${tabId}` && c.tabId !== me?.id) ?? null;
}

/** An address somebody typed: null when it does not look like one. */
export function readAddress(text) {
  const value = text.trim();
  if (!value || /\s/.test(value) || !/^(?:[a-z][a-z\d+.-]*:|[^/?#]+\.[^/?#]{2,})/i.test(value)) return null;
  const full = /^[a-z][a-z\d+.-]*:/i.test(value) && !/^[^/]+:\d/.test(value) ? value : "https://" + value;
  if (!URL.canParse(full)) return null;
  return { url: new URL(full).href, supported: supportedPage(full) };
}

export function createPicker({ current, choose, opened }) {
  const [form, input, list, head, use] = ["picker", "address-input", "address-list", "head", "use"].map($);
  let tabs = [],
    active = -1,
    back = null,
    mode = "tabs",
    loading = 0;

  async function load() {
    const mine = ++loading;
    const [all, here, panels] = await Promise.all([
      chrome.tabs.query({}),
      chrome.tabs.getCurrent(),
      chrome.runtime.getContexts({ contextTypes: ["TAB"] }),
    ]);
    if (mine !== loading || form.hidden) return;
    const before = JSON.stringify(tabs);
    const mineTabs = new Set(panels.map((p) => p.tabId));
    tabs = all
      .filter((t) => !mineTabs.has(t.id) && t.id !== here?.id)
      .map((t) => ({ id: t.id, place: `${t.index + 1}. karta ${t.windowId === here?.windowId ? "v tomto okně" : "v jiném okně"}`, near: t.windowId === here?.windowId, ...describe(t) }))
      .filter((t) => t.state !== "unsupported")
      .sort((a, b) => b.near - a.near);
    // Pages report a change many times a second. The list moves only when it differs.
    if (!list.children.length || JSON.stringify(tabs) !== before) draw();
  }
  const option = (run, selected, ...children) => h("div", { role: "option", id: "option-" + list.querySelectorAll("[role=option]").length, "aria-selected": String(!!selected), on: { click: run, mousedown: (e) => e.preventDefault() } }, ...children);
  const label = (name, text, side) => h("div.tabs-label", { role: "presentation" }, icon(name, 17), text, side && h("span", null, side));

  function draw() {
    const typed = input.value.trim();
    const address = readAddress(typed);
    const needle = typed.toLocaleLowerCase("cs");
    const ready = tabs.filter((t) => t.state === "ready" && (!typed || (t.title + " " + t.url).toLocaleLowerCase("cs").includes(address ? plain(address.url) : needle)));
    const locked = typed ? [] : tabs.filter((t) => t.state !== "ready");
    use.disabled = !address?.supported;
    form.querySelector(".address-input").classList.toggle("invalid", !!address && !address.supported);
    input.setAttribute("aria-invalid", String(!!address && !address.supported));
    list.replaceChildren();
    const add = (...nodes) => list.append(...nodes);
    if (address && !address.supported) add(h("p", { role: "alert" }, "AXO umí skenovat jen stránky na www.o2.cz."));
    if (address?.supported) {
      const row = option(() => open(address.url), false, icon("link2", 20), h("span", null, h("b", null, "Otevřít v nové kartě"), h("small", null, address.url)), icon("arrow-right", 18));
      row.classList.add("direct");
      add(row, h("p.hint", null, "Sken se sám nespustí. V nové kartě klikni na ikonu AXO a Chrome mu stránku zpřístupní."));
    }
    if (mode === "tabs" || ready.length) {
      if (ready.length || !typed) add(label("panel", "Dostupné stránky"));
      for (const t of ready) add(option(() => pick(t.id), t.id === current(), icon("globe", 20), h("span", null, h("b", null, t.title), h("small", null, t.url.replace(/^https?:\/\//, ""))), t.id === current() && icon("check", 18)));
      if (!ready.length && !typed) add(h("p.hint", null, "Chrome zatím AXO nepustil do žádné stránky O2. Otevři ji a klikni v ní na ikonu AXO."));
    }
    if (typed && !address && !ready.length) add(h("p.hint", null, "Mezi dostupnými stránkami nic takového není. Můžeš vložit celou adresu z www.o2.cz."));
    if (mode === "url" && !typed) add(h("p.hint", null, "Vlož adresu stránky na www.o2.cz. Otevře se v nové kartě."));
    if (mode === "tabs" && locked.length) {
      add(label("lock", "Další karty", "AXO nezná jejich obsah"));
      add(h("p.hint", null, "Přejdi na kartu a klikni v ní na ikonu AXO. Teprve tím ji Chrome zpřístupní."));
      for (const t of locked.slice(0, 30)) add(option(() => (close(false), goTo(t.id).catch(() => {})), false, icon("lock", 20), h("span", null, h("b", null, t.place), h("small", null, t.state === "asleep" ? "Chrome ji uspal" : "Bez přístupu")), h("span.go", null, "Přejít")));
    }
    active = -1;
    input.removeAttribute("aria-activedescendant");
  }
  function pick(id) {
    close();
    choose(id);
  }
  async function open(url) {
    close();
    await chrome.tabs.create({ url });
    opened();
  }
  function move(step) {
    const rows = [...list.querySelectorAll("[role=option]")];
    if (!rows.length) return;
    rows[active]?.classList.remove("active");
    active = (active + step + rows.length + (active < 0 && step < 0 ? 1 : 0)) % rows.length;
    rows[active].classList.add("active");
    rows[active].scrollIntoView({ block: "nearest" });
    input.setAttribute("aria-activedescendant", rows[active].id);
  }
  function show(next, from) {
    mode = next;
    back = from;
    head.hidden = true;
    form.hidden = list.hidden = false;
    input.value = "";
    input.placeholder = mode === "url" ? "Vlož adresu, třeba www.o2.cz/osobni/oneplay" : "Hledat v dostupných stránkách nebo vložit URL";
    input.setAttribute("aria-label", mode === "url" ? "Adresa stránky" : "Vybrat stránku");
    form.querySelector(".address-input use").setAttribute("href", "icons.svg#" + (mode === "url" ? "link2" : "search"));
    tabs = [];
    list.replaceChildren();
    input.focus();
    load();
  }
  function close(focus = true) {
    if (form.hidden) return;
    loading++;
    form.hidden = list.hidden = true;
    head.hidden = false;
    // What was offered or typed does not stay behind in the document.
    tabs = [];
    active = -1;
    input.value = "";
    input.removeAttribute("aria-activedescendant");
    list.replaceChildren();
    // The button of the card may be gone by now, the address block never is.
    if (focus) (back?.isConnected && back.offsetParent ? back : $("source")).focus();
  }
  input.addEventListener("input", draw);
  form.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
    else if (e.target === input && (e.key === "ArrowDown" || e.key === "ArrowUp")) move(e.key === "ArrowDown" ? 1 : -1);
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const row = list.querySelector(".active");
    const address = readAddress(input.value);
    if (row) row.click();
    else if (address?.supported) open(address.url);
  });
  $("picker-close").addEventListener("click", () => close());
  document.addEventListener("pointerdown", (e) => !form.hidden && !$("address").contains(e.target) && close(false));
  // A tab that came, went or got its access while the list is open.
  for (const event of [chrome.tabs.onUpdated, chrome.tabs.onRemoved, chrome.tabs.onCreated]) event.addListener(() => !form.hidden && load());
  return { show, close };
}
