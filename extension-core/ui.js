// The smallest possible view of the interface state. It draws and decides nothing.
// A new user interface replaces index.html and this file, see interface/README.md.
import { createInspector, formatBytes, SECTIONS } from "./inspector.js";

const $ = (id) => document.getElementById(id);
const el = (tag, text, ...children) => {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  e.append(...children);
  return e;
};
const inspector = createInspector();
const FILTERS = ["vše", "PASS", "FAIL", "UNKNOWN", "INFO", "NOT_APPLICABLE"];
for (const name of SECTIONS) $("section").append(el("option", name));
for (const name of FILTERS) $("filter").append(el("option", name));
$("section").value = "prices";

function draw() {
  const state = inspector.getState();
  document.body.dataset.status = state.status;
  document.body.dataset.display = state.display;
  $("status").textContent =
    `${state.status} / ${state.display}` + (state.reason ? ` – ${state.reason.message}` : "");
  const f = state.freshness;
  $("freshness").textContent =
    `aktuálnost: ${f.state}` +
    (f.reason ? ` (${f.reason})` : "") +
    (f.areas.length ? `, změněno: ${f.areas.join(", ")}` : "");
  $("refresh").disabled = !state.can.refresh;
  const { source, identity, versions, requestId } = state;
  $("about").textContent = JSON.stringify({ source, identity, versions, requestId }, null, 1);
  const list = [];
  const { data } = state;
  if (data) {
    const section = data.sections[$("section").value];
    list.push(
      el("p", `${section.state}, položek: ${section.count}, úplnost: ${data.completeness}`),
    );
    if ($("section").value === "prices") list.push(...prices(data));
    const wanted = $("filter").value;
    for (const id of section.findingIds) {
      const finding = data.findings[id];
      if (wanted !== "vše" && finding.status !== wanted) continue;
      list.push(details(data, finding, `${finding.status}: ${finding.explanation}`));
    }
  }
  $("result").replaceChildren(...list);
  pictures(state);
}
function details(data, finding, title) {
  const box = el("details", null, el("summary", title));
  // The evidence is written out only when somebody opens it.
  box.addEventListener("toggle", () => {
    if (box.open && box.children.length === 1)
      box.append(
        el(
          "pre",
          JSON.stringify(
            { finding, evidence: finding.evidenceIds.map((id) => data.evidence[id]) },
            null,
            1,
          ),
        ),
      );
  });
  return box;
}
function prices(data) {
  return data.sections.prices.items
    .filter((item) => item.current)
    .map((item) => {
      // One amount can be compared with several sources. Each of them has a verdict
      // of its own, the one of the item is the worst of them.
      const compared = item.comparisons
        .filter((c) => c.field === "price")
        .map((c) => `${SOURCES[c.source] ?? c.source} ${c.declared ?? "–"}: ${c.status}`);
      const line = el(
        "p",
        `${item.product?.name ?? "?"}: na stránce ${item.amount} → ${item.verdict.state}` +
          ` (${compared.join(", ") || "bez protějšku"}). ${item.verdict.explanation ?? ""}`,
      );
      line.className = "price";
      return line;
    });
}
const SOURCES = { structured: "data", faq: "FAQ" };

// ---- search engines, sizes and pictures: one place of the state for each value ----
const NAMES = { desktop: "Desktop", tablet: "Tablet", mobile: "Mobil" };
const STEPS = { opening: "otevírám kartu", loading: "načítám", scrolling: "procházím stránku", settling: "čekám na písma a obrázky", capturing: "snímám" };
const STATES = { idle: "zatím nepořízeno", waiting: "čeká", running: "probíhá", ready: "hotovo", partial: "ČÁSTEČNÝ SNÍMEK", error: "chyba", cancelled: "zrušeno" };
let chosen = "desktop",
  shown = null,
  drawn = "";

function seo({ data, can }) {
  $("headers").disabled = !can.checkHeaders;
  const signal = data?.sections.robots.signal;
  $("signal").dataset.color = signal?.color ?? "";
  $("signal").textContent = signal ? `${signal.message} (${signal.code})` : "Bez dat";
  const rows = [];
  if (data) {
    const { metadata, robots } = data.sections;
    const { canonical, viewport } = metadata;
    const rules = (r) => `index ${r.index ?? "?"}, follow ${r.follow ?? "?"}${r.conflict ? ", rozpor" : ""} ← ${[...new Set([...r.indexDecidedBy, ...r.followDecidedBy])].join(", ") || "výchozí"}`;
    rows.push(["Canonical", canonical.message], ...canonical.items.map((c) => [c.id, `${c.raw ?? "(bez href)"} → ${c.url ?? c.state}${c.differs?.length ? `, liší se: ${c.differs}` : ""}`]));
    if (canonical.problems.length) rows.push(["Upozornění", canonical.problems.join(", ")]);
    rows.push(...robots.items.map((r) => [r.id, `${r.agent}: ${r.content}`]), ...robots.effective.map((r) => ["Pravidla " + r.agent, rules(r)]));
    rows.push(["Viewport", viewport.message], ...viewport.items.map((v) => [v.id, v.content ?? "(bez content)"]));
    const { response } = data.page;
    rows.push(["Původní odpověď", response ? `HTTP ${response.status ?? "?"}, přesměrování ${response.redirectCount}${response.own ? "" : ", patří předchozí adrese"}` : "nezjištěno"]);
    rows.push(["Hlavičky", `${robots.headers.message}${robots.headers.state === "checked" ? ` HTTP ${robots.headers.status}, X-Robots-Tag: ${robots.headers.robots.length || "není"}, canonical v hlavičce: ${robots.headers.canonical.map((c) => c.url).join() || "není"}` : ""}`]);
  }
  $("seo").replaceChildren(...rows.flatMap(([a, b]) => [el("dt", a), el("dd", b)]));
}
function files({ data }) {
  const images = data?.sections.images;
  $("filesummary").textContent = images
    ? `Zobrazené obrázky img se známou velikostí: ${images.fileSummary.shownMeasured} z ${images.fileSummary.shown}. Všechny zápisy: změřeno ${images.fileSummary.measured}, nezjištěno ${images.fileSummary.unavailable}, netýká se ${images.fileSummary.notApplicable}. Souborů ${images.files.length}, celkem ${formatBytes(images.fileSummary.totalBytes)}. 1 kB = 1 000 B, 1 MB = 1 000 kB.`
    : "";
  const box = $("files");
  while (box.children.length > 1) box.lastChild.remove();
  if (!images || !box.open) return;
  const byId = Object.fromEntries(images.files.map((f) => [f.id, f]));
  for (const item of images.items) {
    if (item.file.state === "not-applicable") continue;
    const file = byId[item.file.fileId];
    const row = el("div", null, el("b", formatBytes(item.file.bytes)), el("span", `${(item.url ?? "").slice(0, 160)} [${item.kind}] ` + (file ? `${file.bytes} B, ${file.method}, ${file.loadedAt ?? file.measuredAt}, použito ${file.usedBy.length}×` : item.file.message)));
    row.className = "file";
    box.append(row);
  }
}
function pictures({ previews, can }) {
  $("previews").textContent = previews.reason?.message ?? `Stav: ${STATES[previews.state] ?? previews.state}. Snímek je nové načtení veřejné adresy, ne obraz rozbalené původní karty.`;
  $("all").disabled = !can.capture;
  $("cancel").disabled = previews.state !== "running";
  const now = Object.values(previews.profiles);
  // The buttons are redrawn only when they change, so the keyboard keeps its place.
  const key = JSON.stringify([now.map((p) => [p.state, p.step, p.reason?.code, p.image?.url]), can.capture, chosen]);
  if (key === drawn) return;
  drawn = key;
  const had = document.activeElement?.dataset?.key;
  const button = (name, text, run, off) => {
    const b = el("button", text);
    b.type = "button";
    b.disabled = off;
    b.dataset.key = name;
    b.onclick = run;
    return b;
  };
  $("profiles").replaceChildren(
    ...now.map((p) => {
      const line = el("p", `${NAMES[p.profile]} ${p.viewport.width}×${p.viewport.height}: ${STATES[p.state]}${p.step ? ` – ${STEPS[p.step]}` : ""}${p.reason ? ` – ${p.reason.message}` : ""} `);
      line.dataset.profile = p.profile;
      line.dataset.state = p.state;
      line.append(button(p.profile + "-make", p.state === "idle" ? "Pořídit" : "Pořídit znovu", () => inspector.capture(p.profile), !can.capture));
      if (p.image) {
        line.append(button(p.profile + "-show", "Zobrazit", () => { chosen = p.profile; draw(); }, false));
        const save = el("a", ` Stáhnout PNG (${formatBytes(p.image.bytes)})`);
        save.href = p.image.url;
        save.download = `axo-${p.profile}-${p.image.width}x${p.image.height}${p.image.complete ? "" : "-castecny"}.png`;
        line.append(save);
      }
      return line;
    }),
  );
  if (had) document.querySelector(`[data-key="${had}"]`)?.focus();
  const view = previews.profiles[chosen].image ? previews.profiles[chosen] : now.find((p) => p.image);
  $("view").hidden = !view;
  $("facts").textContent = view
    ? `${NAMES[view.profile]}: ${view.image.width}×${view.image.height} px, zachyceno ${view.run.capturedAt}, ${view.run.finalUrl}, okno ${view.run.measured.layoutWidth}×${view.run.measured.innerHeight}, DPR ${view.run.measured.dpr}. ${view.limits.map((l) => l.message).join(" ")}`
    : "";
  if (shown !== (view?.image.url ?? null)) {
    shown = view?.image.url ?? null;
    const img = view && new Image(view.image.width, view.image.height);
    if (img) [img.src, img.alt] = [shown, `Snímek stránky, ${NAMES[view.profile]}`];
    $("view").replaceChildren(...(img ? [img] : []));
  }
  const thumb = previews.profiles.mobile.image?.thumbnail;
  $("small").hidden = !thumb;
  if (thumb) $("small").src = thumb.url;
  else $("small").removeAttribute("src");
}
inspector.subscribe((state) => {
  draw();
  seo(state);
  files(state);
});
$("files").ontoggle = () => files(inspector.getState());
$("headers").onclick = () => inspector.checkHeaders();
$("all").onclick = () => inspector.capture();
$("cancel").onclick = () => inspector.cancelCapture();
$("fit").onchange = () => $("view").classList.toggle("fit", $("fit").checked);
$("section").onchange = $("filter").onchange = draw;
$("refresh").onclick = () => inspector.refresh();
$("check").onclick = () => inspector.checkFreshness();
inspector.start();
