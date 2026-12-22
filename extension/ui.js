import { analyze } from "./analyze.js";
import { verify } from "./http.js";

const status = document.querySelector("#status"),
  nav = document.querySelector("nav"),
  panel = document.querySelector("section");
const tabs = {
  meta: "Metadata",
  blocks: "Strukturovaná data",
  headings: "Nadpisy",
  links: "Odkazy",
  images: "Obrázky",
};
let current,
  active = "meta";
function put(parent, tag, value = "") {
  const node = document.createElement(tag);
  node.textContent = value;
  parent.append(node);
  return node;
}
function detail(parent, label, obj) {
  const box = put(parent, "details");
  put(box, "summary", label);
  box.ontoggle = () => {
    if (box.open && !box.querySelector("pre"))
      put(box, "pre", JSON.stringify(obj, null, 2));
  };
}
function render(session) {
  const d = session.data;
  panel.replaceChildren();
  nav.replaceChildren();
  for (const [key, name] of Object.entries(tabs)) {
    const button = put(
      nav,
      "button",
      name + " · " + d[key].filter((x) => x.path).length,
    );
    button.setAttribute("aria-pressed", key === active);
    button.onclick = () => {
      active = key;
      render(session);
    };
  }
  put(panel, "h1", tabs[active]);
  if (active === "headings" && d.missing) put(panel, "b", "Chyba · Chybí H1");
  if (active === "blocks") {
    const collapsed = d.visible.filter((t) => t.visibility?.collapsed).length;
    detail(
      panel,
      "Texty a ceny · " +
        d.visible.length +
        " (z toho ve sbaleném obsahu " +
        collapsed +
        ")",
      d.visible,
    );
    detail(panel, "Původ cen · " + d.priceSources.length, d.priceSources);
    detail(
      panel,
      "Další skryté texty · " + d.hiddenTexts.length,
      d.hiddenTexts,
    );
    detail(panel, "Odpovědi · " + d.answers.length, d.answers);
  }
  if (active === "images")
    put(
      panel,
      "small",
      "Počet zdrojů včetně alternativ. Rozměry v CSS px · ? = neověřeno.",
    );
  if (active === "links") {
    put(
      panel,
      "p",
      d.links.length + " výskytů · " + d.unique + " unikátních adres",
    );
    const targets = d.links.map((x) => x.target).filter(Boolean);
    const origins = [
      ...new Set(
        targets.map(
          (url) => new URL(url).protocol + "//" + new URL(url).hostname + "/*",
        ),
      ),
    ];
    if (origins.length) {
      const check = put(
        panel,
        "button",
        session.busy ? "Ověřuji…" : "Ověřit HTTP cíle",
      );
      check.disabled = session.busy;
      put(
        panel,
        "small",
        "HEAD bez cookies · vynechává akce, citlivé adresy a dotazy. Přístup povolte jen pro důvěryhodné weby.",
      );
      detail(panel, "Požadované weby", origins);
      check.onclick = async () => {
        session.busy = true;
        check.disabled = true;
        try {
          if (!(await chrome.permissions.request({ origins }))) throw Error();
          if (current !== session) return;
          session.error = "";
          check.textContent = "Ověřuji…";
          await verify(targets, session.controller.signal, (url, msg) => {
            session.results.set(url, msg);
            if (session === current && active === "links") {
              for (const label of panel.querySelectorAll("small[data-i]"))
                if (d.links[label.dataset.i].target === url)
                  label.textContent = msg;
            }
          });
        } catch {
          session.error = "Neověřeno · přístup nebyl udělen";
        } finally {
          session.busy = false;
          if (current === session && active === "links") render(session);
        }
      };
      if (session.error) put(panel, "b", session.error);
    }
  }
  if (!d[active].length) put(panel, "p", "Žádné výskyty v dokumentu.");
  d[active].forEach((row, i) => {
    const card = put(panel, "article");
    if (row.warning) put(card, "b", row.warning);
    switch (active) {
      case "meta":
        put(card, "h2", row.key);
        put(card, "p", row.value ?? "—");
        break;
      case "blocks":
        put(card, "h2", row.kind + " · " + (row.type || "Blok " + (i + 1)));
        if (row.fields && !row.offers.length)
          put(card, "p", Object.values(row.fields).join(" · "));
        for (const offer of row.offers) {
          put(
            card,
            "h2",
            (offer.name ?? "Bez názvu") +
              " · " +
              (offer.price ?? "Cena neuvedena") +
              (offer.highPrice != null ? " – " + offer.highPrice : "") +
              " " +
              (offer.currency ?? ""),
          );
          put(card, "p", offer.description ?? "");
          if (row.kind === "JSON-LD") put(card, "small", offer.path);
        }
        break;
      case "headings":
        put(
          card,
          "h2",
          "H" + row.level + "   " + (row.text || "Prázdný nadpis"),
        );
        break;
      case "links":
        put(card, "h2", row.kind + " · " + (row.text || "Bez textu"));
        put(card, "p", row.raw + " → " + row.url);
        if (row.target)
          put(
            card,
            "small",
            session.results.get(row.target) || "Neověřeno",
          ).dataset.i = i;
        else if (["Interní", "Externí"].includes(row.kind))
          put(card, "small", "Neověřeno · vynecháno");
        break;
      case "images":
        put(card, row.flag ? "b" : "span", row.format + " · " + row.method);
        put(
          card,
          "h2",
          row.kind +
            " · " +
            (row.kind === "SVG"
              ? "vložený prvek"
              : row.selected
                ? "vybraný zdroj"
                : row.kind === "CSS"
                  ? "pozadí"
                  : "deklarovaný zdroj") +
            " " +
            row.descriptor,
        );
        put(card, "p", row.url.slice(0, 320));
        put(card, "p", row.altStatus);
        const availability = {
          loaded: "načteno",
          failed: "načtení selhalo",
          pending: "čeká na načtení",
          unknown: "dostupnost neověřena",
          inline: "vložené SVG",
        };
        put(
          card,
          "small",
          [row.pseudo, row.variant?.media, availability[row.availability]]
            .filter(Boolean)
            .join(" · "),
        );
        put(
          card,
          "small",
          "Přirozené " +
            (row.natural?.join(" × ") || "?") +
            " · zobrazené " +
            row.size.join(" × "),
        );
    }
    if (row.path) detail(card, "Zdroj a umístění", row);
  });
}
async function scan() {
  current?.controller.abort();
  const session = (current = {
    controller: new AbortController(),
    results: new Map(),
  });
  panel.replaceChildren();
  nav.replaceChildren();
  status.textContent = "Probíhá analýza…";
  try {
    const tabId = Number(location.hash.slice(1));
    const [frame] = await chrome.scripting.executeScript({
      target: { tabId },
      files: ["collect.js"],
    });
    if (current !== session) return;
    const d = (session.data = analyze(frame.result));
    status.replaceChildren();
    put(status, "h2", d.url);
    put(
      status,
      "p",
      (d.errors.length ? "Částečně dokončeno" : "Hotovo") +
        " · " +
        new Date(d.time).toLocaleString("cs-CZ") +
        " · " +
        d.source,
    );
    put(
      status,
      "small",
      "Původní HTML není dostupné. Bez nového stažení, nenačteného obsahu a uzavřených shadow roots. Vynechané rámce: " +
        d.frames,
    );
    if (d.errors.length) detail(status, "Chyby sběru", d.errors);
    if (d.redaction.applied)
      put(status, "small", "Citlivé hodnoty označeny " + d.redaction.marker);
    detail(status, "Snímek a identita prvků", {
      version: d.version,
      ...d.snapshot,
      nodes: d.nodes,
    });
    render(session);
  } catch {
    if (current === session)
      status.textContent =
        "Analýza selhala. Na cílové webové stránce klikněte znovu na ikonu AXO.";
  }
}
document.querySelector("#reload").onclick = scan;
scan();
