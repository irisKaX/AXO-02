// Small helpers. Texts of the scanned page go through textContent only, never as HTML.
export const $ = (id) => document.getElementById(id);

/** h("p.note", { title }, "text", child). `on` holds listeners, null children are left out. */
export function h(name, props, ...children) {
  const [tag, ...classes] = name.split(".");
  const node = document.createElement(tag);
  if (classes.length) node.className = classes.join(" ");
  if (tag === "button") node.type = "button";
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value == null || value === false) continue;
    if (key === "on") for (const [type, fn] of Object.entries(value)) node.addEventListener(type, fn);
    else node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.flat(Infinity).filter((c) => c != null && c !== false));
  return node;
}
const SVG = "http://www.w3.org/2000/svg";
export function icon(name, size = 24) {
  const svg = document.createElementNS(SVG, "svg");
  for (const [key, value] of Object.entries({ viewBox: "0 0 24 24", width: size, height: size, "aria-hidden": "true" })) svg.setAttribute(key, value);
  const use = document.createElementNS(SVG, "use");
  use.setAttribute("href", "icons.svg#" + name);
  svg.append(use);
  return svg;
}
export const dots = () => h("span.dots", { "aria-hidden": "true" }, h("i"), h("i"), h("i"));

/** Replaces the children and leaves the keyboard where it was, when that place still exists. */
export function redraw(box, ...children) {
  const key = box.contains(document.activeElement) ? document.activeElement.dataset.key : null;
  box.replaceChildren(...children.flat(Infinity).filter(Boolean));
  if (key) box.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
}

let hide = 0;
/** One short message. The next one replaces it. */
export function notify(text) {
  const box = $("notice");
  clearTimeout(hide);
  box.textContent = text;
  box.hidden = false;
  hide = setTimeout(() => (box.hidden = true), 4200);
}

const date = new Intl.DateTimeFormat("cs-CZ", { day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
const clock = new Intl.DateTimeFormat("cs-CZ", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
export const when = (iso) => date.format(new Date(iso));
export const at = (iso) => clock.format(new Date(iso));
const plural = new Intl.PluralRules("cs-CZ");
/** count(2, "odkaz", "odkazy", "odkazů") */
export const count = (n, one, few, many) => `${n.toLocaleString("cs-CZ")} ${{ one, few }[plural.select(n)] ?? many}`;
