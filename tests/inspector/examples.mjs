// The JSON examples of interface/, made by the real Collector and Analyzer from
// made-up pages. node tests/inspector/examples.mjs --write
import { readFile, writeFile } from "node:fs/promises";
import { launch } from "../reference/lib/browser.mjs";
import { analyze } from "../../src/analyzer/index.js";
import { buildData, identityOf, versionsOf } from "../../src/inspector/model.js";
import { makeState } from "../../src/inspector/states.js";
import { readHeaders, wantedFiles, withFiles, withHeaders, withSignals } from "../../src/inspector/extras.js";
import { initialPreviews, PREVIEW_LIMITS, PREVIEW_REASONS } from "../../src/inspector/previews.js";
import { image } from "../issue20/server.mjs";
import { allowed, broken, empty, offers, ORIGIN, png } from "./pages.mjs";

const TIME = "2027-01-15T09:00:00.000Z";
const script = await readFile(new URL("../../extension/collect.js", import.meta.url), "utf8");

const signalsScript = await readFile(new URL("../../extension-core/signals.js", import.meta.url), "utf8");

/** Random identities and the time of a run become fixed ones. Everything else stays. */
export function steady(snapshot) {
  const text = JSON.stringify({ ...snapshot, time: TIME });
  const address = /"addressId":"([a-z]+)-u\d+"/.exec(text)?.[1];
  let out = text
    .replaceAll(snapshot.snapshot.documentId, "ukazkovydokumentaaaa")
    .replaceAll(snapshot.snapshot.id, "ukazkovysnimekaaaaaa");
  if (address) out = out.replaceAll(address + "-u", "ukazkaadresy-u");
  return JSON.parse(out);
}

export async function make() {
  const browser = await launch();
  const context = await browser.newContext({ viewport: { width: 1048, height: 900 }, locale: "cs-CZ", timezoneId: "Europe/Prague" });
  const pages = { ukazka: offers(), prazdna: empty, neuplna: broken, povolena: allowed };
  await context.route(/^https?:/, (route) => {
    const path = new URL(route.request().url()).pathname;
    const html = pages[path.replace("/osobni/", "")];
    if (html) return route.fulfill({ contentType: "text/html; charset=utf-8", body: html });
    if (path === "/ukazka/chybi.png") return route.fulfill({ status: 404, body: "" });
    if (path.startsWith("/ukazka/")) return route.fulfill({ contentType: "image/png", body: png });
    return route.abort();
  });
  const read = async (key) => {
    const page = await context.newPage();
    await page.goto(`${ORIGIN}/osobni/${key}`);
    await page.evaluate(signalsScript);
    const raw = await page.evaluate(script);
    const [real, fixed] = [raw.snapshot.documentId, "ukazkovydokumentaaaa"];
    const signals = JSON.parse(JSON.stringify(await page.evaluate((time) => globalThis.__axoSignals1.take(time), raw.time)).replaceAll(real, fixed));
    const snapshot = steady(raw);
    const report = analyze({ inputVersion: "1.0", snapshot });
    let data = withSignals(buildData(snapshot, report), signals);
    const wanted = JSON.parse(JSON.stringify(wantedFiles(data)).replaceAll(fixed, real));
    const files = await page.evaluate((rows) => globalThis.__axoSignals1.measure(rows), wanted);
    // Times and the size of the made-up transfer differ from run to run.
    data = withFiles(data, files.map((f) => (f.reason ? f : { ...f, loadedAt: f.loadedAt && TIME, measuredAt: TIME, transferredBytes: f.transferredBytes === null ? null : 0 })));
    await page.close();
    return {
      data,
      identity: { ...identityOf(report), chromeDocumentId: "UKAZKA" },
      versions: versionsOf(report),
      source: { tabId: 1, url: data.page.url, title: data.page.title, collectedAt: data.page.collectedAt },
      requestId: 1,
      example: true,
    };
  };
  const [full, none, part, open] = [await read("ukazka"), await read("prazdna"), await read("neuplna"), await read("povolena")];
  await browser.close();
  const now = { freshness: { state: "current", checkedAt: TIME } };
  const later = "2027-01-15T09:05:00.000Z";
  const outdated = { checkedAt: later, since: later };
  const only = { source: full.source, requestId: 2, example: true };
  const checked = { ...open, data: withHeaders(open.data, readHeaders({ status: 200, redirected: false, url: open.source.url, robots: "max-image-preview: large", link: null, checkedAt: later }, (a) => a)) };
  const start = { ...initialPreviews(true), runId: 1, snapshotId: open.identity.snapshotId };
  const made = (name, height, color, more = {}) => {
    const { width, height: seen } = start.profiles[name].viewport;
    const touch = name !== "desktop";
    const png = image(width, height, color);
    const small = [240, Math.round((seen * 240) / width)];
    const url = (data) => "data:image/png;base64," + data.toString("base64");
    return {
      ...start.profiles[name], state: "ready",
      run: { requestedUrl: open.source.url, finalUrl: open.source.url, redirected: false, redirects: 0, status: 200, startedAt: TIME, capturedAt: later, durationMs: 4200, load: "new-load", session: "browser-profile", mode: { mobile: touch, touch, userAgent: "desktop" }, measured: { innerWidth: width, innerHeight: seen, layoutWidth: width, dpr: 1, pageWidth: width, pageHeight: height, coarsePointer: touch } },
      image: { url: url(png), type: "image/png", bytes: png.length, width, height, complete: true, pageHeightCssPx: height, capturedHeightCssPx: height, thumbnail: { url: url(image(...small, color)), width: small[0], height: small[1] } },
      ...more,
    };
  };
  const [desktop, tablet, mobile] = [made("desktop", 2400, [30, 60, 160]), made("tablet", 3000, [20, 120, 90]), made("mobile", 4200, [150, 60, 40])];
  const said = (table, code) => ({ code, message: table[code] });
  const part30 = { ...made("mobile", 3000, [150, 60, 40]), state: "partial", limits: [said(PREVIEW_LIMITS, "HEIGHT_LIMIT")] };
  Object.assign(part30.image, { complete: false, pageHeightCssPx: 42000 });
  part30.run.measured.pageHeight = 42000;
  const pictures = (state, profiles) => ({ ...start, state, profiles: { ...start.profiles, ...profiles } });
  return {
    "search-unverified": makeState({ status: "done", ...open, ...now }),
    "search-allowed": makeState({ status: "done", ...checked, ...now }),
    "previews-running": makeState({ status: "done", ...open, ...now, previews: pictures("running", { desktop, tablet: { ...start.profiles.tablet, state: "running", step: "scrolling", progress: 0.4 }, mobile: { ...start.profiles.mobile, state: "waiting" } }) }),
    "previews-ready": makeState({ status: "done", ...open, ...now, previews: pictures("ready", { desktop, tablet, mobile }) }),
    "previews-problems": makeState({ status: "done", ...open, ...now, previews: pictures("error", { desktop: { ...start.profiles.desktop, state: "error", reason: said(PREVIEW_REASONS, "TIMEOUT") }, tablet: { ...start.profiles.tablet, state: "cancelled", reason: said(PREVIEW_REASONS, "CANCELLED") }, mobile: part30 }) }),
    idle: makeState({ status: "idle", example: true }),
    loading: makeState({ status: "loading", requestId: 1, example: true }),
    done: makeState({ status: "done", ...full, ...now }),
    empty: makeState({ status: "empty", ...none, ...now }),
    partial: makeState({ status: "partial", ...part, ...now }),
    unconfirmed: makeState({ status: "done", ...full, freshness: { state: "unknown", reason: "SOURCE_NOT_RESPONDING", checkedAt: TIME } }),
    "stale-content": makeState({ status: "stale", reason: "CONTENT_CHANGED", ...full, freshness: { ...outdated, reason: "CONTENT_CHANGED", areas: ["prices", "text"] } }),
    "stale-document": makeState({ status: "stale", reason: "DOCUMENT_REPLACED", ...only, freshness: { ...outdated, reason: "DOCUMENT_REPLACED" } }),
    "unavailable-closed": makeState({ status: "unavailable", reason: "TAB_CLOSED", ...only }),
    "unavailable-permission": makeState({ status: "unavailable", reason: "PERMISSION_REQUIRED", ...only }),
    "unavailable-page": makeState({ status: "unavailable", reason: "UNSUPPORTED_PAGE", requestId: 1, example: true }),
    error: makeState({ status: "error", reason: "COLLECTION_FAILED", requestId: 1, example: true }),
  };
}

export const folder = new URL("../../interface/examples/", import.meta.url);
if (process.argv[1]?.endsWith("examples.mjs") && process.argv.includes("--write")) {
  for (const [name, state] of Object.entries(await make()))
    await writeFile(new URL(name + ".json", folder), JSON.stringify(state, null, 1) + "\n");
  console.log("Ukázky zapsané do interface/examples/");
}
