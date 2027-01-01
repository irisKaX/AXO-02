// Page Inspector: the overview of one result and the way from a number to its source.
// Everything shown comes from the state of the core, see interface/README.md.
import { count, dots, h, icon, redraw, when, at } from "./dom.js";
import { formatBytes } from "./inspector.js";
import { agrees, findingsOf, priceNote, searchNote, summary, suspect, toneOf } from "./state.js";

const AREAS = [
  ["Metadata", "nav-metadata"],
  ["Nadpisy", "nav-headings"],
  ["Odkazy a CTA", "nav-links"],
  ["Ceny a nabídky", "nav-prices"],
  ["Obrázky", "nav-images"],
  ["Responzivní náhledy", "nav-previews"],
  ["OG Social", "nav-social"],
];
const SECTION_NAMES = { metadata: "Metadata", openGraph: "OG Social", robots: "Robots", headings: "Nadpisy", links: "Odkazy", actions: "CTA a tlačítka", images: "Obrázky", structuredData: "Strukturovaná data", prices: "Ceny a nabídky" };
const VISIBILITY = { "in-viewport": "Viditelné v okně", "outside-viewport": "Mimo viditelnou část okna", hidden: "Skryté" };
const STATUS = {
  FAIL: ["warning", "warn", "Ke kontrole"],
  UNKNOWN: ["minus", null, "Nejde ověřit"],
  PASS: ["ok", "ok", "V pořádku"],
  INFO: ["info", null, "Informace"],
  NOT_APPLICABLE: ["minus", null, "Nevztahuje se"],
};
const TONES = { bad: "Chyba", warn: "Ke kontrole", ok: "V pořádku" };
const UNKNOWN = "Nezjištěno";
// Why an area was not read whole. The code stays next to the words, so that it can be looked up.
const REASONS = {
  INVALID_JSON_OMITTED: "Blok dat má chybu v zápisu a nejde přečíst",
  LIMIT_REACHED: "Stránka má víc údajů, než AXO najednou přečte",
  NUMBER_PRECISION: "Číslo v datech nejde přečíst přesně",
  UNSUPPORTED_STRUCTURE: "Data mají tvar, kterému AXO nerozumí",
  INVALID_SCOPE: "Data mají rozsah, kterému AXO nerozumí",
  UNRESOLVED_REFERENCE: "Data odkazují na položku, která na stránce není",
  RELATION_CONFLICT: "Vazby v datech si odporují",
  COLLECTOR_ERROR: "Čtení téhle části skončilo chybou",
  DOCUMENT_LOADING: "Stránka se při skenu ještě načítala",
  MISSING_COLLECTION: "Tahle část se nepřečetla",
  INVALID_PRICE_REFERENCE: "Vazba ceny na nabídku nejde spolehlivě určit",
  INVALID_IMAGE_REFERENCE: "Adresa obrázku nejde spolehlivě určit",
  CONFLICTING_HTML: "Stránka uvádí víc různých hodnot",
};
const PAGE = 40;

// ---------------------------------------------------------------- overview
const dot = (tone) => tone && h(`i.dot.${tone}`, { title: TONES[tone], role: "img", "aria-label": TONES[tone] });
/** null is "not known" and never looks like a zero. While a scan runs there are dots. */
const number = (value, busy) => (busy ? dots() : value === null ? h("span.unknown", { title: UNKNOWN, "aria-label": UNKNOWN }, "–") : value.toLocaleString("cs-CZ"));

function card({ key, name, text, section, open, wide }, ...body) {
  const partial = section?.state === "partial";
  return h(`button.card${wide ? ".wide" : ""}`, { "data-key": "card-" + key, "data-card": key, disabled: !open, "aria-haspopup": "dialog", on: { click: () => open(key) } },
    h("span.card-top", null, name, partial && h("span.part", null, "Částečně"), icon("chevron-right", 18)),
    h("span.card-text", null, text),
    ...body);
}
function length(name, item, busy) {
  const missing = item?.state === "missing";
  return h("span", null,
    h("b", null, !busy && dot(item.tone), busy ? dots() : missing ? "Chybí" : number(item.length), !busy && item.length !== null && h("small", null, " znaků")),
    name);
}
const bento = (busy, [all, allName], ...rest) =>
  h("span.stats.bento", null, h("span", null, h("b", null, number(all, busy)), allName),
    ...rest.map(([value, name, tone]) => h("span", null, h("b", null, !busy && dot(tone), number(value, busy)), name)));

export function renderOverview(box, view, { source }, act) {
  const busy = view.phase === "busy";
  const sections = view.data?.sections;
  const s = busy ? null : summary(view);
  const open = busy ? null : act.open;
  const look = view.verdicts && s.prices.suspect ? "warn" : null;
  const scope = view.data && { full: "Sken přečetl celou stránku. Správnost údajů tím není potvrzená.", partial: "Sken přečetl jen část stránky.", empty: "Sken přečetl celou stránku a nic nenašel." }[view.data.completeness];
  redraw(box,
    h("div.layout", null,
      h("nav.areas", { "aria-label": "Page Inspector" },
        h("h2", null, "Page Inspector"),
        h("button.active", { "aria-current": "page", "data-key": "area-overview", on: { click: act.close } }, icon("layout-grid"), "Přehled"),
        h("p", null, "Oblasti analýzy"),
        AREAS.map(([name, sign]) => h("button", { "data-key": "area-" + name, "data-off": name, "data-off-text": `Samostatná sekce ${name} se připravuje. Co o ní AXO ví teď, najdeš v Přehledu.` }, icon(sign), name))),
      h("div.content", null,
        h("header.content-head", null,
          h("div.grow", null,
            h("h1", { tabindex: "-1", id: "overview-title" }, "Přehled analýzy"),
            h("p", null, busy ? "Skenuji stránku" : [scope, " ", h("button.textlink", { "data-key": "scope", "aria-haspopup": "dialog", on: { click: () => act.open("scope") } }, "Rozsah kontroly")])),
          h("div.taken", null, h("small", null, busy ? "Probíhá sken" : "Čas skenu"), h("b", busy ? null : { title: at(source.collectedAt) }, busy ? dots() : h("time", { datetime: source.collectedAt }, when(source.collectedAt)))),
          h("button.round", { "data-key": "refresh", id: "refresh", "aria-label": "Obnovit sken", "data-tip": "Obnovit sken", disabled: busy || !view.canRefresh, on: { click: act.refresh } }, icon("refresh", 18)),
          h("button.round", { "data-key": "history", "aria-label": "Historie skenů", "data-tip": "Historie skenů", "data-off": "Historie skenů" }, icon("history", 18))),
        banner(view, act),
        h("div.grid" + (view.verdicts || busy ? "" : ".past"), { "aria-busy": String(busy) },
          card({ key: "headings", name: "Nadpisy", text: "Hlavní nadpis stránky v době skenu.", section: sections?.headings, open, wide: true },
            h("span.h1", null, h("span.level", null, "H1"), h("span.line"),
              h("strong", null, busy ? dots() : { present: s.h1.text || "Nadpis je bez textu", missing: "Stránka nemá hlavní nadpis", unknown: UNKNOWN }[s.h1.state]),
              !busy && s.h1.more > 0 && h("span.more", null, "+ " + count(s.h1.more, "další", "další", "dalších")))),
          card({ key: "metadata", name: "Metadata", text: "Délka titulku a popisu ve znacích.", section: sections?.metadata, open },
            h("span.stats.twin", null, length("Title", s?.title, busy), length("Description", s?.description, busy))),
          card({ key: "links", name: "Odkazy a CTA", text: "Odkazy a tlačítka v obsahu stránky.", section: sections?.links, open },
            bento(busy, [s?.links.all ?? null, "Odkazy"], [s?.links.internal ?? null, "Interní"], [s?.links.actions ?? null, "CTA a tlačítka"])),
          card({ key: "prices", name: "Ceny a nabídky", text: s ? priceNote(s.prices) : "Ceny na stránce a co u nich ověřit.", section: sections?.prices, open },
            bento(busy, [s?.prices.current ?? null, "Nalezené ceny"], [s?.prices.suspect ?? null, "Možné rozpory", look], [s?.prices.open ?? null, "Bez závěru"])),
          card({ key: "images", name: "Obrázky", text: "Obrázky v textu a jejich alternativní texty.", section: sections?.images, open },
            bento(busy, [s?.images.all ?? null, "Obrázky"], [s?.images.missing ?? null, "Bez altu"], [s?.images.empty ?? null, "Prázdný alt"])),
          h("section.card.shot", { "aria-label": "Mobilní náhled" },
            h("span.card-top", null, "Mobilní náhled"),
            h("span.card-text", null, "Snímek stránky při analýze."),
            h("span.stage", null, h("span.phone", null, icon("phone", 34), h("b", null, "Snímek tu zatím není"), h("span", null, "Tahle testovací verze stránku nefotí. Snímky vyžadují další oprávnění Chromu."))),
            h("span.card-foot", null, h("span", null, "390 × 844 px"), h("button", { "data-key": "previews", "data-off": "Responzivní náhledy" }, "Všechny náhledy", icon("chevron-right", 15))))))));
}

function banner(view, act) {
  const note = (tone, sign, title, text, button) =>
    h(`div.note.${tone}`, { role: "status" }, icon(sign, 20), h("div.grow", null, h("b", null, title), h("small", null, text)), button);
  const again = view.canRefresh && h("button.primary.low", { "data-key": "again", on: { click: act.refresh } }, "Obnovit sken");
  if (view.phase === "old") return note("warn", "warning", view.title, "Čísla jsou z předchozího skenu, hodnocení jsou skrytá.", again);
  if (view.phase === "unsure" || (view.phase === "checking" && view.slow)) return note("info", "info", view.title, view.text, view.phase === "unsure" && again);
  if (view.phase !== "ready") return null;
  if (view.data.completeness === "partial") {
    const parts = Object.entries(view.data.sections).filter(([, s]) => s.state === "partial").map(([n]) => SECTION_NAMES[n]);
    return note("warn", "warning", "Část stránky se nepodařilo přečíst", parts.length ? `Neúplné oblasti: ${parts.join(", ")}. Pomlčka znamená, že hodnotu AXO nezná.` : "Chybějící hodnoty poznáš podle pomlčky.",
      h("button.textlink", { "data-key": "why", on: { click: () => act.open("scope") } }, "Zobrazit důvody"));
  }
  if (view.data.completeness === "empty") return note("info", "info", "Na stránce není nic, co AXO sleduje", "Stránka se přečetla celá. Prázdný výsledek neznamená, že je v pořádku.");
  return null;
}

/** Page Inspector without a result: what to do next. */
export function renderIntro(box, view, run) {
  const art = h("div.scan-art");
  art.append(document.getElementById("scan-art").content.cloneNode(true));
  redraw(box,
    h("div.intro", null,
      h("section.hero", null,
        h("div.hero-copy", null,
          h("h1", { tabindex: "-1", id: "overview-title" }, "Page Inspector"),
          view.phase === "idle"
            ? h("p", null, "Prozkoumej obsah, strukturu a technická data aktuální webové stránky na jednom místě.")
            : h("div", { role: "status" }, h("p", null, h("b", null, view.title)), h("p", null, view.text)),
          view.action && h("button.hero-action", { "data-key": "intro", id: "intro-action", on: { click: run } }, view.action.kind === "scan" ? "Spustit analýzu" : view.action.label, icon("arrow-right", 18))),
        art),
      h("section.past-scans", null,
        h("h2", null, "Historie analýz"),
        h("p", null, "Vrať se k výsledkům předchozích kontrol."),
        h("div.empty", null, icon("history", 26), h("div", null, h("b", null, "Historie se zatím neukládá"), h("p", null, "Výsledek zůstává jen v této kartě, dokud ji nezavřeš nebo nespustíš další sken."))))));
}

// ---------------------------------------------------------------- detail
const row = (name, value) => value != null && value !== "" && h("div.row", null, h("span", null, name), h("b", null, value));
const quote = (text) => h("p.value", null, text);

/** Where a value was read. The path is a selector, so it can be tried in DevTools. */
function origin(e) {
  const path = e.path?.trim().replace(/^>\s*/, "");
  const where = e.pointer ? `${path}\n${e.pointer}` : path;
  return h("div.origin", { "data-origin": e.id },
    e.excerpt ? h("p.excerpt", null, e.excerpt) : null,
    where && h("pre", { tabindex: "0", "aria-label": "Cesta ke zdroji" }, where),
    h("small", null, [e.sourceKind && { html: "HTML stránky", metadata: "Hlavička dokumentu", structured: "Strukturovaná data" }[e.sourceKind] || e.sourceKind, e.sourceKind !== "metadata" && VISIBILITY[e.visibility], e.redacted && "Citlivá hodnota je skrytá"].filter(Boolean).join(" · ")));
}
function origins(data, ids) {
  const list = [...new Set(ids)].map((id) => data.evidence[id]).filter((e) => e?.path);
  // Several findings about one element lead to the same place.
  const seen = new Set();
  return list.filter((e) => { const k = [e.path, e.pointer, e.excerpt].join("|"); return !seen.has(k) && seen.add(k); }).map(origin);
}
const verdictsOf = (view, ids) => (view.verdicts ? findingsOf(view.data, ids) : []);
const findings = (list) =>
  list.length > 0 && [h("h4", null, "Zjištění"), h("ul.findings", null, list.map((f) => {
    const [sign, tone, name] = STATUS[f.status] ?? STATUS.INFO;
    return h("li" + (tone ? "." + (f.status === "FAIL" && f.severity === "error" ? "bad" : tone) : ""), null, icon(sign, 17), h("span", null, h("b", null, name), f.explanation ?? f.reasonCode));
  }))];
const sources = (nodes) => nodes.length > 0 && [h("h4", null, nodes.length > 1 ? "Zdroje" : "Zdroj"), ...nodes];
const ofItem = (view, item, extra = []) => {
  const found = verdictsOf(view, item.findingIds);
  const ids = [...extra, ...item.findingIds.flatMap((id) => view.data.findings[id]?.evidenceIds ?? [])];
  const list = origins(view.data, ids);
  return [findings(found), sources(list.length ? list : [origin({ ...item, excerpt: null })])];
};
const entry = (title, sub, tone, body) => ({ title, sub, tone, body });
const money = (amount, currency) => `${Number(amount).toLocaleString("cs-CZ")} ${{ CZK: "Kč", EUR: "€" }[currency] ?? currency ?? ""}`.trim();

const DETAILS = {
  metadata(view) {
    const { metadata, robots } = view.data.sections;
    const named = { title: "Title", description: "Description" };
    return {
      title: "Metadata",
      entries: [
        ...metadata.items.filter((i) => named[i.key]).map((i) =>
          entry(named[i.key], i.value || "Bez textu", toneOf(verdictsOf(view, i.findingIds)), () => [quote(i.value || "Bez textu"), row("Délka", i.lengthUtf16 === null ? UNKNOWN : count(i.lengthUtf16, "znak", "znaky", "znaků")), ofItem(view, i)])),
        ...metadata.missing.map((key) => entry(named[key], "Na stránce chybí", view.verdicts ? "warn" : null, () => [quote("Stránka tento prvek v hlavičce nemá."), findings(verdictsOf(view, metadata.findingIds).filter((f) => f.property === key))])),
        metadata.canonical && entry("Canonical", metadata.canonical.message, null, () => [quote(metadata.canonical.message), metadata.canonical.items.map((c) => h("div.origin", null, h("p.excerpt", null, c.raw ?? "Bez adresy"), h("pre", { tabindex: "0" }, c.url ?? "Adresu nejde přečíst")))]),
        robots.signal && entry("Robots", view.verdicts ? searchNote(robots.signal).message : "Pravidla pro vyhledávače", null, () => [
          quote(view.verdicts ? searchNote(robots.signal).message : "Hodnocení patřilo předchozímu stavu stránky."),
          robots.items.map((r) => row(r.agent, r.content)),
          h("p.hint", null, "AXO čte jen značky ve vykreslené stránce. Nezjišťuje hlavičky serveru, robots.txt ani to, jestli je stránka ve vyhledávači."),
        ]),
        metadata.viewport && entry("Viewport", metadata.viewport.message, null, () => [quote(metadata.viewport.message), metadata.viewport.items.map((v) => row("Hodnota", v.content ?? "Bez hodnoty"))]),
      ].filter(Boolean),
    };
  },
  headings(view) {
    const { headings } = view.data.sections;
    return {
      title: "Nadpisy",
      entries: [
        ...(headings.missingH1 ? [entry("Hlavní nadpis H1 chybí", "Stránka žádný nemá", view.verdicts ? "bad" : null, () => [findings(verdictsOf(view, headings.findingIds).filter((f) => f.ruleId === "H1.PRESENT"))])] : []),
        ...headings.items.map((i) => entry(i.text || "Nadpis bez textu", "H" + i.level, toneOf(verdictsOf(view, i.findingIds)), () => [ofItem(view, i)])),
      ],
    };
  },
  links(view) {
    const { links, actions } = view.data.sections;
    const kinds = { internal: "Interní odkaz", external: "Externí odkaz", anchor: "Odkaz v rámci stránky", phone: "Telefon", email: "E-mail", empty: "Odkaz bez adresy", invalid: "Neplatná adresa", other: "Jiný odkaz" };
    const button = (i) => entry(i.text || "Tlačítko bez textu", "Tlačítko", null, () => [row("Účel", "AXO ho nezjišťuje"), sources([origin({ ...i, excerpt: null })])]);
    return {
      title: "Odkazy a CTA",
      hint: "Jestli odkazy vedou na funkční stránku, AXO zatím neověřuje.",
      entries: [
        ...links.items.map((i) => entry(i.text || "Odkaz bez textu", (i.action ? "CTA · " : "") + (kinds[i.kind] ?? i.kind), null, () => [row("Cíl", i.url ?? i.href ?? UNKNOWN), sources([origin({ ...i, excerpt: null })])])),
        ...actions.items.filter((a) => a.element === "button").map(button),
      ],
    };
  },
  prices(view) {
    const { prices } = view.data.sections;
    const sourcesOf = { structured: "V datech stránky", faq: "V častých dotazech" };
    const rank = (p) => (view.verdicts ? { mismatch: 0, match: 2 }[p.verdict.state] ?? 1 : 0);
    return {
      title: "Ceny a nabídky",
      hint: "AXO porovnává částku na stránce s jejími daty a s častými dotazy, jen když obě strany uvádějí stejné podmínky. Správnost ceny to nepotvrzuje, před úpravou webu si ji ověř.",
      lead: h("p.value", null, priceNote(summary(view).prices)),
      entries: prices.items.filter((p) => p.current).sort((a, b) => rank(a) - rank(b)).map((p) => {
        // The pair that made the verdict, with its own amount. Not the first one in order.
        const decided = { mismatch: "FAIL", match: "PASS" }[p.verdict.state];
        const pair = view.verdicts && decided ? p.comparisons.find((c) => c.field === "price" && c.status === decided) : null;
        const offer = pair && prices.declared.find((o) => o.offerId === pair.offerId);
        const name = p.product?.name ?? p.subject?.name ?? "Cena bez názvu nabídky";
        const state = !view.verdicts ? null : suspect(p) ? "Možný rozpor" : agrees(p) ? "Stejná částka i v jiném zdroji" : "Bez závěru";
        return entry(name, [money(p.amount, p.currency) + (p.period?.text ? " " + p.period.text : ""), state].filter(Boolean).join(" · "), state && suspect(p) ? "warn" : null, () => [
          pair && h("div.pair", null, h("span", null, "Na stránce", h("b", null, money(p.amount, p.currency))), h(suspect(p) ? "span.warn" : "span", null, sourcesOf[pair.source] ?? "V jiném zdroji", h("b", null, money(pair.declared, p.currency)))),
          view.verdicts && h("p.hint", null, { mismatch: "Zkontroluj, jestli obě ceny platí za stejných podmínek.", match: "Stejnou částku uvádí i jiný zdroj na téhle stránce. Jestli je správná, AXO neví." }[p.verdict.state] ?? p.verdict.explanation),
          row("Text na stránce", p.raw),
          row("Varianta", p.variant?.text),
          sources(origins(view.data, [...p.evidenceIds.slice(0, 1), ...(pair ? [offer?.priceEvidenceId, ...(offer ? [] : view.data.findings[pair.resultId]?.evidenceIds ?? [])] : [])].filter(Boolean))),
        ]);
      }),
    };
  },
  images(view) {
    const { images } = view.data.sections;
    const alts = { missing: "Bez altu", empty: "Prázdný alt", present: "Alt vyplněný", "not-applicable": "Alt se nevztahuje" };
    const seen = new Set();
    const name = (i) => (i.url?.startsWith("data:") ? "Vložený obrázek" : decodeName(i.url) || (i.kind === "SVG" ? "Vložené SVG" : "Obrázek bez adresy"));
    const order = { missing: 0, empty: 1, present: 2, "not-applicable": 3 };
    return {
      title: "Obrázky",
      entries: images.items
        // One element may list several files. The one that the browser chose comes first.
        .toSorted((a, b) => order[a.alt.state] - order[b.alt.state] || Number(b.selected) - Number(a.selected))
        .filter((i) => !seen.has(i.nodeId) && seen.add(i.nodeId))
        .map((i) => entry(name(i), alts[i.alt.state], toneOf(verdictsOf(view, i.findingIds)), () => [
          row("Alternativní text", i.alt.value || alts[i.alt.state]),
          row("Velikost souboru", i.file?.bytes != null ? formatBytes(i.file.bytes) : i.file?.state === "pending" ? "Zjišťuji" : UNKNOWN),
          row("Rozměr na stránce", i.renderedSizeCssPx && `${Math.round(i.renderedSizeCssPx.width)} × ${Math.round(i.renderedSizeCssPx.height)} px`),
          ofItem(view, i),
        ])),
    };
  },
  scope(view, { source, versions }) {
    const { page, limits, sections, diagnostics } = view.data;
    const states = { ready: "Přečteno celé", empty: "Přečteno, nic tu není", partial: "Přečteno jen částečně", unavailable: "Nezjištěno" };
    return {
      title: "Rozsah kontroly",
      lead: [
        row("Stránka", source.url),
        row("Čas skenu", `${when(source.collectedAt)} (${at(source.collectedAt)})`),
        row("Okno stránky", page.viewportCssPx ? `${page.viewportCssPx.width} × ${page.viewportCssPx.height} px` : UNKNOWN),
        row("Vynechané vložené rámy", String(limits.skippedFrames)),
        row("Jádro", `Collector ${versions.collector}, Analyzer ${versions.analyzer}`),
        h("p.hint", null, "AXO čte stránku tak, jak je vykreslená v téhle kartě. Nezná původní HTML, obsah, který se ještě nenačetl, hlavičky serveru ani skutečné zařazení ve vyhledávači."),
        h("p.hint", null, "Výsledek platí k času skenu. Některé změny stránky AXO samo nepozná, před důležitým rozhodnutím sken obnov."),
      ],
      entries: Object.entries(sections).map(([key, s]) =>
        entry(SECTION_NAMES[key], states[s.state], s.state === "partial" ? "warn" : null, () => [
          row("Nalezeno", s.state === "unavailable" ? UNKNOWN : count(s.count, "položka", "položky", "položek")),
          ...(s.coverage?.reasons ?? []).map((code) => row("Důvod", REASONS[code] ? `${REASONS[code]} (${code})` : code)),
          s.coverage?.reasons?.length > 0 && sources(origins(view.data, diagnostics.filter((d) => s.coverage.reasons.includes(d.code) && d.evidenceId && d.collection in s.coverage.groups).map((d) => d.evidenceId).slice(0, 5))),
        ])),
    };
  },
};
function decodeName(address) {
  try {
    return decodeURIComponent(new URL(address).pathname.split("/").pop());
  } catch {
    return null;
  }
}

/** The side panel. `kept` remembers what is unfolded inside one snapshot. */
export function renderDetail(box, key, view, more, kept, close) {
  const { title, hint, lead, entries } = DETAILS[key](view, more);
  const areas = key === "scope" ? [] : key === "links" ? ["links", "actions"] : [key];
  // "Nothing found" is a statement only about an area that was read whole.
  const unread = areas.some((name) => ["partial", "unavailable"].includes(view.data.sections[name].state));
  const shown = entries.slice(0, kept.limit ?? PAGE);
  const again = () => renderDetail(box, key, view, more, kept, close);
  const top = box.querySelector(".detail-body")?.scrollTop ?? 0;
  redraw(box,
    h("header", null, h("h2", { id: "detail-title", tabindex: "-1" }, title),
      h("button.round", { "data-key": "detail-close", id: "detail-close", "aria-label": "Zavřít detail", on: { click: close } }, icon("x", 18))),
    h("div.detail-body", { tabindex: "-1" },
      key !== "scope" && row("Čas skenu", `${when(more.source.collectedAt)} (${at(more.source.collectedAt)})`),
      lead, hint && h("p.hint", null, hint),
      unread && h("p.hint", null, "Tahle oblast je přečtená jen částečně, něco tu může chybět. Důvod najdeš v Rozsahu kontroly."),
      !entries.length && !unread && h("p.hint", null, "Sken tu nic nenašel."),
      h("div.folds", null, shown.map((e, i) => {
        const open = kept.open.has(i);
        const body = h("div.fold-in", null, open ? e.body() : null);
        const head = h("button.fold-head", { "data-key": "fold-" + i, "aria-expanded": String(open), "aria-controls": "fold-" + i, on: { click: () => {
          const now = !kept.open.has(i);
          kept.open[now ? "add" : "delete"](i);
          if (now) body.replaceChildren(...[e.body()].flat(Infinity).filter(Boolean));
          head.setAttribute("aria-expanded", String(now));
          fold.classList.toggle("open", now);
        } } }, dot(e.tone), h("span.grow", null, h("b", null, e.title), h("small", null, e.sub)), icon("chevron-down", 18));
        const fold = h("div.fold" + (open ? ".open" : ""), { id: "fold-" + i, role: "region", "aria-label": e.title }, h("div", null, body));
        if (open) body.replaceChildren(...[e.body()].flat(Infinity).filter(Boolean));
        return h("div.fold-item", null, h("h3", null, head), fold);
      })),
      shown.length < entries.length && h("button.textlink", { "data-key": "more", on: { click: () => ((kept.limit = shown.length + PAGE), again()) } }, `Zobrazit další (zbývá ${entries.length - shown.length})`)));
  box.querySelector(".detail-body").scrollTop = top;
}
