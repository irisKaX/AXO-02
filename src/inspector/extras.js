// Joins the declarations for search engines and the sizes of image files to the
// data of one snapshot. Every part has a state and a reason of its own: when it
// fails, the rest of the analysis stays as it is.
import { indexingSignal, effective, parseHeader, parseLinks, readAddress, summarizeCanonical, summarizeViewport } from "./seo.js";

const CANONICAL = {
  missing: "Stránka nemá značku canonical.",
  empty: "Značka canonical nemá adresu.",
  invalid: "Adresa ve značce canonical není platná webová adresa.",
  ignored: "Canonical je zapsaný tak, že ho vyhledávače nepoužijí (mimo hlavičku nebo s omezujícím atributem).",
  single: "Stránka uvádí jednu adresu canonical.",
  repeated: "Canonical je uvedený vícekrát, vždy se stejnou adresou.",
  conflicting: "Stránka uvádí několik různých adres canonical.",
};
const VIEWPORT = {
  missing: "Stránka nemá značku viewport.",
  empty: "Značka viewport nemá obsah.",
  invalid: "Značka viewport neobsahuje žádnou platnou hodnotu.",
  valid: "Stránka má platnou značku viewport.",
  "partly-invalid": "Značka viewport platí jen zčásti, některá hodnota je zapsaná chybně.",
  repeated: "Značka viewport je na stránce vícekrát, hodnoty si neodporují.",
  conflicting: "Stránka má několik značek viewport s různými hodnotami.",
};
export const HEADERS = {
  NOT_OBSERVED: "Hlavičky původní odpovědi rozšíření nevidí. Ověřit je jde samostatným dotazem.",
  CHECKING: "Probíhá samostatný dotaz na adresu stránky.",
  REQUEST_FAILED: "Samostatný dotaz se nepodařil.",
  ADDRESS_HIDDEN: "Adresa stránky obsahuje citlivý údaj, proto se na ni AXO znovu neptá.",
  SOURCE_CHANGED: "Zdrojová stránka se mezitím změnila.",
};
export const notObserved = (reason = "NOT_OBSERVED") => ({
  state: { NOT_OBSERVED: "not-observed", CHECKING: "checking" }[reason] ?? "failed",
  reason, message: HEADERS[reason], checkedAt: null, status: null, redirected: null, url: null, robots: [], canonical: [],
});
/** A link may speak about another address than the one that was asked for (anchor in RFC 8288). */
function about(anchor, url) {
  if (anchor === null) return true;
  try {
    return new URL(anchor, url).href.split("#")[0] === new URL(url).href.split("#")[0];
  } catch {
    return false;
  }
}
/** What a separate response said. `seal(address)` hides the sensitive parts of an address. */
export function readHeaders({ status, redirected, url, robots, link, checkedAt }, seal) {
  return {
    state: "checked", reason: null, message: "Údaje pocházejí ze samostatného dotazu bez přihlášení, ne z původní odpovědi zobrazené stránky.",
    checkedAt, status, redirected, url: seal(url),
    robots: parseHeader(robots).map(({ content, ...row }, i) => ({ id: "header-robots:" + (i + 1), ...row })),
    canonical: parseLinks(link).filter((l) => l.rel.includes("canonical") && about(l.anchor, url)).map((l, i) => {
      const { url: full, ...row } = readAddress(l.address, url, url);
      return { id: "header-canonical:" + (i + 1), ...row, url: full && seal(full) };
    }),
  };
}

const failed = (reason) => ({ state: "unavailable", reason, message: "Údaj se ze stránky nepodařilo přečíst.", count: 0, items: [] });

/** The part of the data that depends on the headers, so a later check redraws only this. */
export function withHeaders(data, headers) {
  const { robots } = data.sections;
  const page = robots.directive.state === "ready" ? robots.items : null;
  return {
    ...data,
    sections: { ...data.sections, robots: { ...robots, headers, signal: indexingSignal({ page, response: data.page.response, headers }) } },
  };
}

export function withSignals(data, signals) {
  const ok = signals && !signals.error;
  const reason = signals?.error ? "READING_FAILED" : "NOT_READ";
  const { metadata, robots } = data.sections;
  const canonical = ok && summarizeCanonical(signals.canonical);
  const viewport = ok && summarizeViewport(signals.viewport);
  const all = ok && effective(signals.robots, "robots"), google = ok && effective(signals.robots, "googlebot");
  const next = {
    ...data,
    page: { ...data.page, response: ok && signals.response ? { ...signals.response, source: "navigation-timing" } : null },
    sections: {
      ...data.sections,
      metadata: {
        ...metadata,
        canonical: ok ? { ...canonical, reason: null, message: CANONICAL[canonical.state], baseOverridden: signals.base.overridden, items: signals.canonical } : { ...failed(reason), declaredId: null, relation: null, differs: null, problems: [], baseOverridden: null },
        viewport: ok ? { ...viewport, reason: null, message: VIEWPORT[viewport.state], items: signals.viewport } : { ...failed(reason), deviceWidth: null, invalid: [] },
        headLinks: ok ? signals.links : [],
        unavailable: metadata.unavailable.filter(({ key }) => !ok || !["canonical", "viewport", "hreflang"].includes(key)),
      },
      robots: {
        ...robots,
        state: ok ? (signals.robots.length ? "ready" : "empty") : "unavailable",
        count: ok ? signals.robots.length : 0,
        items: ok ? signals.robots : [],
        directive: ok
          ? { state: "ready", reason: signals.robots.length ? null : "NO_TAG", index: all.index, follow: all.follow }
          : { state: "unavailable", reason, index: null, follow: null },
        effective: ok ? [all, google] : [],
      },
    },
  };
  return withHeaders(next, notObserved());
}

export const FILE_REASONS = {
  PENDING: "Velikost se zjišťuje.",
  MEASURING_FAILED: "Měření velikostí se nepodařilo.",
  NOT_A_FILE: "Obrázek je vložený přímo v kódu stránky, není to samostatný soubor.",
  NOT_SELECTED: "Tuto variantu prohlížeč teď nezobrazuje, její velikost nezná.",
  NO_SOURCE: "Obrázek nemá adresu.",
  NOT_LOADED: "Obrázek se ještě nenačetl.",
  LOAD_FAILED: "Obrázek se nepodařilo načíst.",
  NO_RECORD: "Prohlížeč nemá o načtení souboru záznam.",
  RECORDS_FULL: "Stránka načetla víc souborů, než kolik záznamů prohlížeč uchovává.",
  NOT_EXPOSED: "Server cizí domény prohlížeči nedovolil velikost sdělit.",
  SEVERAL_VERSIONS: "Stejná adresa vrátila různé soubory, nejde určit, který je zobrazený.",
  SOURCE_CHANGED: "Prohlížeč mezitím vybral jiný soubor. Obnovte analýzu.",
  ELEMENT_GONE: "Obrázek už na stránce není.",
  ADDRESS_HIDDEN: "Adresa obsahuje skrytý citlivý údaj.",
  DATA_UNREADABLE: "Vložená data obrázku nejdou přečíst.",
  BLOB_GONE: "Dočasný soubor už stránka uvolnila.",
};
const MARK = "⟦AXO-skryto⟧";
const NOT_APPLICABLE = new Set(["NOT_A_FILE", "NOT_SELECTED", "NO_SOURCE"]);
const no = (reason) => ({
  state: NOT_APPLICABLE.has(reason) ? "not-applicable" : reason === "PENDING" ? "pending" : reason === "SOURCE_CHANGED" ? "outdated" : "unavailable",
  reason, message: FILE_REASONS[reason], bytes: null, fileId: null,
});
/** Images whose size makes sense to ask for. The others already have their answer. */
const answer = (item) =>
  item.kind === "SVG" ? "NOT_A_FILE"
  : item.kind === "img" ? "NO_SOURCE"
  : item.kind === "data-bg" ? "NOT_SELECTED"
  : null;
const isImg = (item) => item.alt.state !== "not-applicable";

export function filesPending(data) {
  return withFiles(data, null, "PENDING");
}
export function wantedFiles(data) {
  const items = data.sections.images.items;
  const shown = new Set(items.filter((i) => i.selected).map((i) => i.nodeId));
  return items
    .filter((item) => !answer(item) && !(isImg(item) && !item.selected && shown.has(item.nodeId)))
    .map((item) => ({ id: item.id, nodeId: item.nodeId, url: item.url && !item.url.includes(MARK) ? item.url : null, img: isImg(item), selected: item.selected }));
}
/** rows: the answer of signals.measure, or null with a reason for all. */
export function withFiles(data, rows, reason = "MEASURING_FAILED") {
  const { images } = data.sections;
  const measured = new Map((rows ?? []).map((r) => [r.id, r]));
  const wanted = new Set(wantedFiles(data).map((w) => w.id));
  const files = new Map();
  const items = images.items.map((item) => {
    const fixed = answer(item) ?? (wanted.has(item.id) ? null : "NOT_SELECTED");
    if (fixed) return { ...item, file: no(fixed) };
    const row = measured.get(item.id);
    if (!row) return { ...item, file: no(reason) };
    if (row.reason) return { ...item, file: no(FILE_REASONS[row.reason] ? row.reason : "MEASURING_FAILED") };
    const { id: _, key, ...file } = row;
    const fileId = "file:" + key;
    if (!files.has(fileId)) files.set(fileId, { id: fileId, ...file, usedBy: [] });
    files.get(fileId).usedBy.push(item.id);
    return { ...item, file: { state: "measured", reason: null, message: null, bytes: file.bytes, fileId } };
  });
  const list = [...files.values()];
  const reasons = {};
  for (const { file } of items) if (file.reason) reasons[file.reason] = (reasons[file.reason] ?? 0) + 1;
  const count = (state) => items.filter((i) => i.file.state === state).length;
  return {
    ...data,
    sections: {
      ...data.sections,
      images: {
        ...images, items, files: list,
        fileSummary: { state: rows ? "ready" : reason === "PENDING" ? "pending" : "unavailable", measured: count("measured"), unavailable: count("unavailable") + count("outdated"), notApplicable: count("not-applicable"), shown: items.filter((i) => i.selected).length, shownMeasured: items.filter((i) => i.selected && i.file.state === "measured").length, files: list.length, totalBytes: rows ? list.reduce((n, f) => n + f.bytes, 0) : null, reasons },
      },
    },
  };
}

/** 1 kB = 1 000 B, 1 MB = 1 000 000 B. null: the size is not known. */
export function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return "Nezjištěno";
  const text = (n, digits) => n.toLocaleString("cs-CZ", { maximumFractionDigits: digits });
  if (bytes < 1000) return text(bytes, 0) + " B";
  if (bytes < 999500) return text(bytes / 1000, bytes < 99950 ? 1 : 0) + " kB";
  return text(bytes / 1e6, 2) + " MB";
}
