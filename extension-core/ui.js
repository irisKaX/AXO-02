// The smallest possible view of the interface state. It draws and decides nothing.
// A new user interface replaces index.html and this file, see interface/README.md.
import { createInspector, SECTIONS } from "./inspector.js";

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
inspector.subscribe(draw);
$("section").onchange = $("filter").onchange = draw;
$("refresh").onclick = () => inspector.refresh();
$("check").onclick = () => inspector.checkFreshness();
inspector.start();
