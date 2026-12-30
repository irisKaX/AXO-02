// The JSON examples of interface/, made by the real Collector and Analyzer from
// made-up pages. node tests/inspector/examples.mjs --write
import { readFile, writeFile } from "node:fs/promises";
import { launch } from "../reference/lib/browser.mjs";
import { analyze } from "../../src/analyzer/index.js";
import { buildData, identityOf, versionsOf } from "../../src/inspector/model.js";
import { makeState } from "../../src/inspector/states.js";
import { broken, empty, offers, ORIGIN, png } from "./pages.mjs";

const TIME = "2027-01-15T09:00:00.000Z";
const script = await readFile(new URL("../../extension/collect.js", import.meta.url), "utf8");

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
  const pages = { ukazka: offers(), prazdna: empty, neuplna: broken };
  await context.route(/^https?:/, (route) => {
    const path = new URL(route.request().url()).pathname;
    const html = pages[path.replace("/osobni/", "")];
    if (html) return route.fulfill({ contentType: "text/html; charset=utf-8", body: html });
    if (path.startsWith("/ukazka/")) return route.fulfill({ contentType: "image/png", body: png });
    return route.abort();
  });
  const read = async (key) => {
    const page = await context.newPage();
    await page.goto(`${ORIGIN}/osobni/${key}`);
    const snapshot = steady(await page.evaluate(script));
    await page.close();
    const report = analyze({ inputVersion: "1.0", snapshot });
    const data = buildData(snapshot, report);
    return {
      data,
      identity: { ...identityOf(report), chromeDocumentId: "UKAZKA" },
      versions: versionsOf(report),
      source: { tabId: 1, url: data.page.url, title: data.page.title, collectedAt: data.page.collectedAt },
      requestId: 1,
      example: true,
    };
  };
  const [full, none, part] = [await read("ukazka"), await read("prazdna"), await read("neuplna")];
  await browser.close();
  const now = { freshness: { state: "current", checkedAt: TIME } };
  const later = "2027-01-15T09:05:00.000Z";
  const outdated = { checkedAt: later, since: later };
  const only = { source: full.source, requestId: 2, example: true };
  return {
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
