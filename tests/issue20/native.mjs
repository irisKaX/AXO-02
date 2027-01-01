// The new parts of the core in a real Chrome against a real local HTTPS server:
// real icon, real permission, real cache, headers, compression and redirects.
//   node tests/issue20/native.mjs --from extension-previews | extension-core | AXO-….zip
//     [--browser path] [--only N01,N02] [--headless] [--out file.json] [public address …]
// Exit: 0 all right, 1 the product failed, 2 the test failed, 3 the environment did not allow it.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import Ajv from "ajv/dist/2020.js";
import { isPublicUrl } from "../reference/lib/browser.mjs";
import { lead, serve } from "./server.mjs";
import { BAND, bandColor, BYTES, COLORS, web } from "./pages.mjs";

class Environment extends Error {}
class Product extends Error {}
const expect = (ok, text) => { if (!ok) throw new Product(text); };
const equal = (a, b, text) => expect(JSON.stringify(a) === JSON.stringify(b), `${text}: ${JSON.stringify(a)} místo ${JSON.stringify(b)}`);
const { values: args, positionals: addresses } = parseArgs({ allowPositionals: true, options: { from: { type: "string", default: "extension-previews" }, browser: { type: "string", default: process.env.AXO_CHROMIUM }, only: { type: "string" }, out: { type: "string" }, headless: { type: "boolean", default: false }, pictures: { type: "string" } } });
const sha = (data) => createHash("sha256").update(data).digest("hex");
const evidence = { from: args.from, checks: [] };
const validate = new Ajv({ strict: false }).compile(JSON.parse(readFileSync("interface/state.schema.json", "utf8")));
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
let context, folder, id, server, full;

async function start() {
  const { chromium } = createRequire(import.meta.url)("/opt/node-tools/node_modules/playwright");
  const path = args.browser ?? ["/opt/pw-browsers/chromium", "/usr/bin/google-chrome"].find(existsSync);
  if (!args.headless && !process.env.DISPLAY) throw new Environment("Chybí obrazovka, spusťte přes xvfb-run nebo s --headless");
  folder = mkdtempSync(join(tmpdir(), "axo-20-"));
  const extension = join(folder, "extension");
  if (args.from.endsWith(".zip")) {
    evidence.zipSha256 = sha(readFileSync(args.from));
    execFileSync("python3", ["-I", "-c", "import sys,zipfile;zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])", args.from, extension]);
  } else cpSync(args.from, extension, { recursive: true });
  evidence.files = Object.fromEntries(readdirSync(extension).sort().map((f) => [f, sha(readFileSync(join(extension, f)))]));
  full = JSON.parse(readFileSync(join(extension, "manifest.json"))).permissions.includes("debugger");
  server = await serve(web());
  const live = addresses.length > 0;
  context = await chromium.launchPersistentContext(join(folder, "profile"), {
    executablePath: path, headless: args.headless, locale: "cs-CZ", viewport: null,
    ...(live && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {}),
    args: ["--enable-unsafe-extension-debugging", "--window-size=1200,760", ...(process.getuid?.() === 0 ? ["--no-sandbox"] : []), ...(live ? [] : lead(server.port))],
    ignoreDefaultArgs: ["--disable-extensions"],
  });
  const cdp = await context.browser().newBrowserCDPSession();
  try {
    ({ id } = await cdp.send("Extensions.loadUnpacked", { path: extension, enableInIncognito: full }));
  } catch (error) {
    throw new Environment("Extensions.loadUnpacked: " + error.message.split("\n")[0]);
  }
  // A click right after the installation is lost until the worker ran for the first time.
  if (!context.serviceWorkers().length) await context.waitForEvent("serviceworker", { timeout: 10000 }).catch(() => {});
  await pause(300);
  evidence.environment = { distribution: execFileSync(path, ["--version"], { encoding: "utf8" }).trim(), version: context.browser().version(), headless: args.headless, system: `${process.platform} ${process.arch}`, node: process.version };
}
/** One page adds an image by its own script after the load. That is a change of content like any other. */
const complete = (tab) => tab.waitForFunction(() => { const i = document.querySelector("#blob"); return !i || i.naturalWidth; });
async function open(path, search = "") {
  const tab = await context.newPage();
  await tab.goto(path.startsWith("http") ? path : `https://www.o2.cz/osobni/${path}${search}`, { waitUntil: "load", timeout: 60000 });
  await complete(tab);
  return tab;
}
/** Clicks the icon and returns the panel with a few helpers over the state it shows. */
async function press(tab) {
  await tab.bringToFront();
  const cdp = await context.browser().newBrowserCDPSession();
  const { targetInfos } = await cdp.send("Target.getTargets", { filter: [{ type: "tab" }] });
  const same = targetInfos.filter((t) => t.url === tab.url());
  // Two tabs with one address: the one whose page answers is ours.
  let target = same[0];
  if (same.length > 1) {
    const own = await context.newCDPSession(tab);
    const { targetInfo } = await own.send("Target.getTargetInfo");
    const pages = (await cdp.send("Target.getTargets", { filter: [{ type: "page" }] })).targetInfos.filter((t) => t.url === tab.url());
    target = same[pages.findIndex((t) => t.targetId === targetInfo.targetId)];
  }
  const opened = context.waitForEvent("page", { timeout: 15000 });
  await cdp.send("Extensions.triggerAction", { id, targetId: target.targetId });
  const panel = await opened;
  panel.log = [];
  panel.on("console", (m) => panel.log.push(m.text()));
  panel.on("pageerror", (e) => panel.log.push("pageerror " + e));
  await panel.waitForFunction(() => !["idle", "loading", undefined].includes(document.body?.dataset.status), null, { timeout: 45000 });
  // The module is one for the whole page, but the state belongs to an inspector: ask for one of our own.
  await panel.evaluate(async () => {
    const { createInspector } = await import("./inspector.js");
    globalThis.states = [];
    globalThis.api = createInspector();
    api.subscribe((s) => states.push(s));
    await api.start();
  });
  const get = () => panel.evaluate(() => api.getState());
  const until = async (test, what, ms = 20000) => {
    const end = Date.now() + ms;
    let s;
    do {
      s = await get();
      if (test(s)) return s;
      await pause(80);
    } while (Date.now() < end);
    throw new Product(`${what}: ${s.status}/${s.display} ${s.reason?.code ?? ""} ${s.freshness.areas.join()} soubor blob ${s.data?.sections.images.items.find((i) => i.alt?.value === "l")?.url ?? "-"} požadavek ${s.requestId} snímky ${s.previews.state} ${Object.values(s.previews.profiles).map((p) => p.state + (p.reason?.code ?? "")).join()} soubory ${s.data?.sections.images.fileSummary.state}`);
  };
  return Object.assign(panel, { get, until, ready: () => until((s) => s.display === "current" && s.data.sections.images.fileSummary.state === "ready", "analýza"), shots: (names) => panel.evaluate((n) => api.capture(n), names), lawful: async () => {
    const [bad, count] = [await panel.evaluate(() => states), 0];
    for (const [i, s] of bad.entries()) {
      if (!validate(s)) throw new Product("schéma: " + JSON.stringify(validate.errors.slice(0, 2)));
      if (i && s.requestId < bad[i - 1].requestId) throw new Product("stav starší analýzy");
    }
    return bad.length + count;
  } });
}
/** Colours of a picture in given places, read from the very file that the user would save. */
const pixels = (panel, profile, points) =>
  panel.evaluate(async ([profile, points]) => {
    const { image } = api.getState().previews.profiles[profile];
    const bitmap = await createImageBitmap(await (await fetch(image.url)).blob());
    const canvas = new OffscreenCanvas(1, 1), paint = canvas.getContext("2d", { willReadFrequently: true });
    const out = points.map(([x, y]) => {
      paint.drawImage(bitmap, -(x < 0 ? bitmap.width + x : x), -(y < 0 ? bitmap.height + y : y));
      return [...paint.getImageData(0, 0, 1, 1).data.slice(0, 3)];
    });
    const size = [bitmap.width, bitmap.height];
    bitmap.close();
    return { size, out };
  }, [profile, points]);
/** Lengths of the runs of one colour in a column of the picture. */
const column = (panel, profile, x, color) =>
  panel.evaluate(async ([profile, x, color]) => {
    const { image } = api.getState().previews.profiles[profile];
    const bitmap = await createImageBitmap(await (await fetch(image.url)).blob());
    const runs = [];
    let from = -1;
    for (let top = 0; top < bitmap.height; top += 2000) {
      const h = Math.min(2000, bitmap.height - top);
      const canvas = new OffscreenCanvas(1, h), paint = canvas.getContext("2d");
      paint.drawImage(bitmap, -(x < 0 ? bitmap.width + x : x), -top);
      const { data } = paint.getImageData(0, 0, 1, h);
      for (let y = 0; y < h; y++) {
        const is = color.every((c, i) => data[y * 4 + i] === c);
        if (is && from < 0) from = top + y;
        if (!is && from >= 0) { runs.push([from, top + y - from]); from = -1; }
      }
    }
    if (from >= 0) runs.push([from, bitmap.height - from]);
    return runs;
  }, [profile, x, color]);
const tabs = (panel) => panel.evaluate(async () => (await chrome.tabs.query({})).length);
const ended = (s) => !["running", "idle"].includes(s.previews.state);
const file = (s, el) => {
  const item = s.data.sections.images.items.find((i) => (i.alt.value === el || (el === "bg" && i.kind === "CSS" && /pozadi/.test(i.url))) && (i.selected || i.kind === "CSS" || i.file.state !== "not-applicable"));
  if (!item) throw new Product("chybí obrázek " + el);
  return item.file;
};

async function check(name, what, run, only = null) {
  if (args.only && !args.only.split(",").includes(name)) return;
  if (only !== null && only !== full) return;
  const row = { id: name, what };
  evidence.checks.push(row);
  const before = new Set(context.pages());
  const began = Date.now();
  try {
    Object.assign(row, await run(), { result: "PASS" });
  } catch (error) {
    row.result = error instanceof Product ? "PRODUCT" : error instanceof Environment ? "ENVIRONMENT" : "TEST";
    row.error = String(error.message).split("\n")[0].slice(0, 600);
  }
  row.ms = Date.now() - began;
  for (const p of context.pages()) if (!before.has(p)) await p.close().catch(() => {});
  console.log(`${row.result.padEnd(11)} ${name} ${what} (${row.ms} ms)${row.error ? ": " + row.error : ""}`);
}

try {
  await start();
  console.log(JSON.stringify(evidence.environment));

  await check("N00", "oprávnění balíčku", async () => {
    const panel = await press(await open("kratka"));
    const got = await panel.evaluate(async () => ({ m: chrome.runtime.getManifest(), all: await chrome.permissions.getAll() }));
    equal(got.m.permissions, full ? ["activeTab", "scripting", "debugger"] : ["activeTab", "scripting"], "oprávnění");
    expect(!got.all.origins?.length && !got.m.host_permissions && !got.m.optional_host_permissions, "přístup k webům");
    return { version: got.m.version_name, permissions: got.m.permissions };
  });
  await check("N01", "velikosti souborů proti známým bajtům, sdílení, důvody", async () => {
    const tab = await open("obrazky");
    const panel = await press(tab);
    const s = await panel.ready();
    const { files, items } = s.data.sections.images;
    const wide = { a: "plain", b: "plain", c: "vector", d: "wide", e: "one", g: "cors", h: "moved", k: "data", l: "blob", o: "secret", bg: "background" };
    for (const [el, key] of Object.entries(wide)) equal([el, file(s, el).state, file(s, el).bytes], [el, "measured", BYTES[key]], "velikost");
    for (const [el, reason] of Object.entries({ f: "NOT_EXPOSED", i: "NOT_EXPOSED", j: "LOAD_FAILED", m: "SEVERAL_VERSIONS", n: "SEVERAL_VERSIONS", p: "NOT_LOADED" })) equal([el, file(s, el).reason, file(s, el).bytes], [el, reason, null], "důvod");
    const shared = files.find((f) => f.id === file(s, "a").fileId);
    expect(file(s, "b").fileId === shared.id && shared.usedBy.length === 2, "sdílené měření " + JSON.stringify(shared));
    const packed = files.find((f) => f.id === file(s, "c").fileId);
    expect(packed.encodedBytes > 0 && packed.encodedBytes < 500 && packed.bytes === BYTES.vector && packed.transferredBytes > packed.encodedBytes, "komprimovaný přenos " + JSON.stringify(packed));
    expect(items.filter((i) => i.kind === "SVG").every((i) => i.file.reason === "NOT_A_FILE"), "vložené SVG");
    expect(items.some((i) => i.kind === "CSS" && i.file.reason === "ADDRESS_HIDDEN"), "skrytá adresa pozadí");
    expect(!JSON.stringify(s).includes("xylomer") && !(await panel.content()).includes("xylomer"), "citlivá hodnota");
    await panel.lawful();
    // From the cache the size of the file stays, only the transfer is nothing.
    await tab.reload();
    await complete(tab);
    await panel.evaluate(() => api.refresh());
    const again = await panel.ready();
    const cached = again.data.sections.images.files.find((f) => f.id === file(again, "a").fileId);
    expect(cached.bytes === BYTES.plain && cached.transferredBytes < BYTES.plain, "z mezipaměti " + JSON.stringify(cached));
    return { summary: s.data.sections.images.fileSummary, compressed: packed, cached };
  });
  await check("N02", "odložený obrázek a změna varianty: přeměří se jen soubor, analýza zůstane aktuální", async () => {
    const tab = await open("obrazky");
    await tab.evaluate(() => { document.querySelector("#picture").previousElementSibling.media = "(max-height: 300px)"; });
    const panel = await press(tab);
    const first = await panel.ready();
    const from = server.seen.length;
    await tab.bringToFront();
    await tab.evaluate(() => scrollTo(0, 1e6));
    const s = await panel.until((x) => file(x, "p").state === "measured", "odložený obrázek");
    equal([file(s, "p").bytes, s.status, s.display, s.identity.snapshotId], [BYTES.lazy, "done", "current", first.identity.snapshotId], "po načtení");
    // Another file for the same element, only the height of the window changes: nothing that was collected does.
    const size = await tab.evaluate(() => ({ width: innerWidth, deviceScaleFactor: devicePixelRatio }));
    await (await context.newCDPSession(tab)).send("Emulation.setDeviceMetricsOverride", { ...size, height: 250, mobile: false });
    const changed = await panel.until((x) => file(x, "d").state === "outdated", "jiná varianta");
    equal([file(changed, "d").reason, file(changed, "d").bytes, file(changed, "a").bytes], ["SOURCE_CHANGED", null, BYTES.plain], "neplatná velikost");
    const settled = await panel.until((x) => x.display === "current", "analýza platí dál");
    equal([settled.status, settled.identity.snapshotId], ["done", first.identity.snapshotId], "analýza");
    await panel.evaluate(() => api.refresh());
    equal(file(await panel.ready(), "d").bytes, BYTES.narrow, "nová varianta");
    const asked = server.seen.slice(from).filter((r) => /o2\.cz|example\.com/.test(r.host)).map((r) => r.path); // Chrome has requests of its own
    equal(asked.filter((p) => !["/i/pozdni.png", "/i/uzky.png"].includes(p)), [], "požadavky navíc");
  });
  await check("N03", "jiná hustota obrazovky vybere jiný soubor", async () => {
    const tab = await open("obrazky");
    const panel = await press(tab);
    await panel.ready();
    const cdp = await context.newCDPSession(tab);
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 600, height: 700, deviceScaleFactor: 2, mobile: false });
    await panel.until((x) => x.status === "stale", "zastarání po změně šířky");
    // Chrome keeps a loaded file when only the density changes, a new load chooses again.
    await tab.reload();
    await complete(tab);
    await panel.evaluate(() => api.refresh());
    const s = await panel.ready();
    equal([file(s, "e").bytes, file(s, "d").bytes], [BYTES.two, BYTES.narrow], "varianty");
  });
  await check("N04", "hlavičky: bez dotazu nezjištěné, po dotazu zákaz, dotaz je bez cookies", async () => {
    const panel = await press(await open("hlavicky"));
    const s = await panel.ready();
    equal([s.data.sections.robots.signal.color, s.data.sections.robots.signal.code, s.data.sections.robots.headers.state], ["orange", "HEADERS_NOT_CHECKED", "not-observed"], "před dotazem");
    equal([s.data.page.response.status, s.data.page.response.own], [200, true], "původní odpověď");
    const from = server.seen.length;
    await panel.evaluate(() => api.checkHeaders());
    const { signal, headers } = (await panel.get()).data.sections.robots;
    equal([signal.color, signal.code, headers.state, headers.status], ["red", "NOINDEX_IN_HEADER", "checked", 200], "po dotazu");
    equal(headers.canonical.map((c) => c.url), ["https://www.o2.cz/osobni/z-hlavicky"], "canonical z hlavičky");
    const asked = server.seen.slice(from).filter((r) => r.host === "www.o2.cz");
    equal(asked.map((r) => [r.path, r.headers.cookie ?? null, r.headers.referer ?? null]), [["/osobni/hlavicky", null, null]], "dotaz");
    const clean = await press(await open("bez-hlavicek"));
    await clean.ready();
    await clean.evaluate(() => api.checkHeaders());
    equal((await clean.get()).data.sections.robots.signal.color, "green", "ověřené povolení");
    await panel.lawful();
    await clean.lawful();
  });
  await check("N05", "změna canonical, robots a viewportu skriptem výsledek označí", async () => {
    for (const change of [
      () => { const l = document.createElement("link"); l.rel = "canonical"; l.href = "/x"; document.head.append(l); },
      () => { const m = document.createElement("meta"); m.name = "robots"; m.content = "noindex"; document.head.append(m); },
      () => { document.querySelector("meta[name=viewport]").content = "width=500"; },
    ]) {
      const tab = await open("kratka");
      const panel = await press(tab);
      await panel.ready();
      await tab.evaluate(change);
      const s = await panel.until((x) => x.status === "stale", "zastarání");
      equal(s.freshness.areas, ["metadata"], "oblast");
      await panel.evaluate(() => api.refresh());
      await panel.ready();
      await panel.lawful();
    }
  });
  await check("N09", "změna deklarace hned po obnovení: výsledek přestane být aktuální okamžitě, styl ani stylopis ho neruší", async () => {
    const times = {};
    for (const [what, area, change] of [
      ["canonical, nový prvek", "metadata", () => { const l = document.createElement("link"); l.rel = "canonical"; l.href = "/y"; document.head.append(l); }],
      ["canonical, adresa", "metadata", () => { document.querySelector("link[rel=canonical]").href = "/z"; }],
      ["robots", "metadata", () => { const m = document.createElement("meta"); m.name = "robots"; m.content = "noindex"; document.head.append(m); }],
      ["viewport", "metadata", () => { document.querySelector("meta[name=viewport]").content = "width=500"; }],
    ]) {
      const tab = await open("kratka");
      await tab.evaluate(() => { if (!document.querySelector("link[rel=canonical]")) { const l = document.createElement("link"); l.rel = "canonical"; l.href = "/a"; document.head.append(l); } });
      const panel = await press(tab);
      await panel.ready();
      await panel.evaluate(() => { globalThis.left = new Promise((r) => { api.subscribe((s) => s.requestId === 2 && s.freshness?.reason !== "CHECKING" && s.display === "current" && (globalThis.was = true)); api.subscribe((s) => globalThis.was && s.display !== "current" && r(Date.now())); }); api.refresh(); });
      await panel.waitForFunction(() => globalThis.was);
      const at = await tab.evaluate((run) => { const now = Date.now(); (0, eval)("(" + run + ")")(); return now; }, String(change));
      times[what] = (await panel.evaluate(() => globalThis.left)) - at;
      expect(times[what] >= 0 && times[what] < 150, `${what}: ${times[what]} ms`);
      equal((await panel.until((x) => x.status === "stale", "zastarání")).freshness.areas, [area], "oblast");
    }
    const tab = await open("kratka");
    const panel = await press(tab);
    await panel.ready();
    await tab.evaluate(() => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "data:text/css,"; document.head.append(l); document.body.dataset.x = "1"; });
    await pause(1500);
    equal([(await panel.get()).status, (await panel.get()).display], ["done", "current"], "nepodstatná změna");
    return { times };
  });
  await check("N10", "termín unavailable_after uplyne při otevřeném panelu, ve stránce i v hlavičce (#23)", async () => {
    const out = {};
    for (const [what, page] of [["stránka", "kratka"], ["hlavička", "termin"]]) {
      const tab = await open(page);
      let end = await tab.evaluate((own) => {
        const at = Date.now() + 7000, m = document.createElement("meta");
        [m.name, m.content] = ["robots", "unavailable_after: " + new Date(at).toISOString()];
        if (own) document.head.append(m);
        return own && at;
      }, page === "kratka");
      const panel = await press(tab);
      await panel.ready();
      await panel.evaluate(() => api.checkHeaders());
      const before = await panel.get();
      equal([before.data.sections.robots.signal.code, before.display], ["ALLOWED", "current"], what + " před koncem");
      end ||= Date.parse(before.data.sections.robots.headers.robots[0].rules[0].until);
      const s = await panel.until((x) => x.status === "stale", what + " po konci", 9000);
      const late = Date.parse(s.freshness.since) - end;
      equal([s.reason.code, s.display, s.can.checkHeaders], ["VALIDITY_CHANGED", "outdated", false], what);
      expect(late >= 0 && late < 1000, `${what}: ${late} ms`);
      out[what] = late;
      if (page === "kratka") {
        await panel.evaluate(() => api.refresh());
        await panel.ready();
        await panel.evaluate(() => api.checkHeaders());
        const again = (await panel.get()).data.sections.robots.signal;
        equal([again.code, again.color], ["EXPIRED", "red"], "po obnovení");
      }
      await panel.lawful();
    }
    return { lateMs: out };
  });
  await check("N11", "neexistující datum v robots nedá zelenou, ve stránce ani v hlavičce (#25)", async () => {
    for (const [what, page] of [["stránka", "kratka"], ["hlavička", "neexistujici-den"]]) {
      const tab = await open(page);
      if (page === "kratka") await tab.evaluate(() => { const m = document.createElement("meta"); [m.name, m.content] = ["robots", "unavailable_after: 2099-02-29T08:00:00Z"]; document.head.append(m); });
      const panel = await press(tab);
      await panel.ready();
      await panel.evaluate(() => api.checkHeaders());
      const s = await panel.get();
      equal([s.data.sections.robots.signal.code, s.data.sections.robots.signal.color, s.display], ["UNCLEAR_RULE", "orange", "current"], what);
      await panel.lawful();
    }
  });
  await check("N06", "dvě karty se stejnou adresou a různým obsahem", async () => {
    const [a, b] = [await open("dvojce"), await open("dvojce")];
    const [pa, pb] = [await press(a), await press(b)];
    const [sa, sb] = await Promise.all([pa.ready(), pb.ready()]);
    const of = async (tab, s) => [s.data.sections.metadata.canonical.items[0].raw, s.data.sections.images.files[0].bytes, await tab.evaluate(() => document.querySelector("link").getAttribute("href"))];
    const [ra, rb] = [await of(a, sa), await of(b, sb)];
    expect(ra[0] === ra[2] && rb[0] === rb[2] && ra[0] !== rb[0] && ra[1] !== rb[1], JSON.stringify([ra, rb]));
    await pa.lawful();
  });
  await check("N07", "rychlé obnovy: velikosti i hlavičky patří poslední analýze", async () => {
    const panel = await press(await open("obrazky"));
    await panel.ready();
    await panel.evaluate(() => { api.checkHeaders(); for (let i = 0; i < 5; i++) api.refresh(); });
    const s = await panel.until((x) => x.requestId === 6 && x.display === "current" && x.data.sections.images.fileSummary.state === "ready", "poslední analýza");
    await pause(800);
    const last = await panel.get();
    equal([last.data.sections.robots.headers.state, last.identity.snapshotId, file(last, "a").bytes], ["not-observed", s.identity.snapshotId, BYTES.plain], "pozdní odpověď");
    await panel.lawful();
  });
  await check("N08", "standardní balíček: snímky nedostupné s důvodem, zbytek funguje", async () => {
    const panel = await press(await open("dlouha"));
    const s = await panel.ready();
    equal([s.previews.available, s.previews.state, s.previews.reason.code, s.can.capture], [false, "unavailable", "NEEDS_PREVIEW_PACKAGE", false], "snímky");
    const count = await tabs(panel);
    await panel.shots();
    expect((await panel.get()).previews.state === "unavailable" && (await tabs(panel)) === count, "otevřel kartu");
    expect(await panel.isDisabled("#all"), "tlačítko");
  }, false);

  // ---- pictures ----
  await check("P01", "tři profily: rozměry, breakpoint nahoře i dole, sticky a patička jednou, odložené obrázky, zdrojová karta beze změny", async () => {
    const tab = await open("dlouha");
    await tab.evaluate(() => { document.querySelector("details").open = true; scrollTo(0, 1234); });
    const place = () => tab.evaluate(() => [scrollY, innerWidth, devicePixelRatio, document.querySelector("details").open]);
    const before = await place();
    const panel = await press(tab);
    const s0 = await panel.ready();
    const count = await tabs(panel);
    await panel.shots();
    const s = await panel.get();
    const out = {};
    for (const [name, [w, h]] of Object.entries({ desktop: [1440, 810], tablet: [768, 1024], mobile: [390, 844] })) {
      const p = s.previews.profiles[name];
      equal([p.state, p.reason?.code ?? null, p.limits.map((l) => l.code)], ["ready", null, []], name);
      equal([p.run.measured.layoutWidth, p.run.measured.innerWidth, p.run.measured.innerHeight, p.run.measured.dpr, p.run.measured.coarsePointer], [w, w, h, 1, name !== "desktop"], name + " vykreslení");
      const { size, out: colors } = await pixels(panel, name, [[5, 5], [-5, 5], [5, -5], [20, 700]]);
      equal(size, [w, p.run.measured.pageHeight], name + " rozměr souboru");
      equal([p.image.width, p.image.height, p.image.complete], [...size, true], name + " údaje");
      equal(colors.slice(0, 3), [COLORS[name], COLORS[name], COLORS[name]], name + " barvy");
      equal((await column(panel, name, -30, COLORS.sticky)), [[60, 30]], name + " sticky");
      equal((await column(panel, name, -30, COLORS.fixed)), [[h - 20, 20]], name + " patička");
      equal((await column(panel, name, 20, COLORS.lazy)).length, 14, name + " odložené obrázky");
      out[name] = { size, bytes: p.image.bytes, durationMs: p.run.durationMs, measured: p.run.measured };
      expect(p.run.measured.pageHeight < 7400, "snímek převzal rozbalený prvek");
      equal([p.image.thumbnail.width, p.run.load], [240, "new-load"], "ukázka");
    }
    equal(await place(), before, "zdrojová karta");
    equal([await tabs(panel), s.identity.snapshotId, s.display, s.previews.snapshotId], [count, s0.identity.snapshotId, "current", s0.identity.snapshotId], "úklid a vazba");
    const size = JSON.stringify(s).length;
    expect(!/data:image\/png/.test(JSON.stringify(s.previews)), "obrázek ve stavu");
    await panel.lawful();
    return { profiles: out, stateBytes: size };
  }, true);
  await check("P02", "dlouhá stránka 28 000 px: žádné opakování ani posun na švech", async () => {
    const panel = await press(await open("pasy"));
    await panel.ready();
    await panel.shots(["mobile", "desktop"]);
    const s = await panel.get();
    for (const name of ["mobile", "desktop"]) {
      const p = s.previews.profiles[name];
      const most = name === "desktop" ? 27777 : 28000;
      equal([p.state, p.image?.height, p.image?.complete], [name === "desktop" ? "partial" : "ready", most, name !== "desktop"], name + " " + p.reason?.code);
      const points = Array.from({ length: 40 }, (_, i) => [[7, i * BAND], [7, i * BAND + BAND - 1]]).flat().filter(([, y]) => y < most);
      const { out } = await pixels(panel, name, points);
      out.forEach((c, i) => equal(c, bandColor(i >> 1), `${name} řádek ${points[i][1]}`));
    }
    equal(s.previews.profiles.desktop.limits.map((l) => l.code), ["HEIGHT_LIMIT"], "limit");
    return { mobile: s.previews.profiles.mobile.image.bytes, ms: [s.previews.profiles.mobile.run.durationMs, s.previews.profiles.desktop.run.durationMs] };
  }, true);
  await check("P03", "příliš dlouhá a nekonečná stránka: označený částečný výsledek", async () => {
    const out = {};
    for (const [page, code] of [["obri", "HEIGHT_LIMIT"], ["nekonecna", "STILL_GROWING"]]) {
      const panel = await press(await open(page));
      await panel.ready();
      await panel.shots("mobile");
      const p = (await panel.get()).previews.profiles.mobile;
      equal([p.state, p.image?.complete], ["partial", false], page + " " + p.reason?.code);
      expect(p.limits.some((l) => l.code === code) && p.image.height <= 30000 && p.image.height > 5000, page + JSON.stringify([p.limits, p.image.height]));
      if (code === "HEIGHT_LIMIT") {
        await panel.click('[data-key="mobile-make"]');
        const line = await panel.waitForSelector('[data-profile="mobile"][data-state="partial"]', { timeout: 30000 });
        expect(/ČÁSTEČNÝ/.test(await line.textContent()) && /delší než limit/.test(await panel.textContent("#facts")), "označení v panelu");
      }
      out[page] = [p.image.height, p.run.durationMs];
    }
    return out;
  }, true);
  await check("P04", "stránka bez viewportu, s přesahem a kratší než okno", async () => {
    const shot = async (page) => {
      const panel = await press(await open(page));
      await panel.ready();
      await panel.shots("mobile");
      return [panel, (await panel.get()).previews.profiles.mobile];
    };
    const [a, pa] = await shot("bez-viewportu");
    equal([pa.state, pa.limits.map((l) => l.code), pa.image?.width], ["ready", ["NO_DEVICE_WIDTH"], 390], "bez viewportu " + pa.reason?.code);
    const bar = await column(a, "mobile", 100, [200, 0, 0]);
    expect(bar.length === 1 && Math.abs(bar[0][1] - 100 * 390 / 980) <= 1, "zmenšení " + JSON.stringify(bar));
    const [b, pb] = await shot("presah");
    equal([pb.state, pb.limits.map((l) => l.code), pb.image?.width, pb.run?.measured.layoutWidth], ["ready", ["HORIZONTAL_OVERFLOW"], 390, 390], "přesah " + pb.reason?.code);
    equal(await column(b, "mobile", -2, [200, 0, 0]), [[0, 100]], "přesah není zmenšený");
    const [, pc] = await shot("kratka");
    equal([pc.state, pc.image?.width, pc.image?.height], ["ready", 390, 844], "krátká");
  }, true);
  await check("P05", "nové načtení vede jinam nebo selže: důvod, žádný snímek", async () => {
    for (const [page, code] of [["podruhe-ven", "REDIRECTED_AWAY"], ["podruhe-skriptem", "REDIRECTED_AWAY"], ["podruhe-chyba", "HTTP_ERROR"]]) {
      const panel = await press(await open(page));
      await panel.ready();
      const count = await tabs(panel);
      await panel.shots("mobile");
      const s = await panel.get(), p = s.previews.profiles.mobile;
      equal([p.state, p.reason?.code, p.image, s.display, await tabs(panel)], ["error", code, null, "current", count], page);
    }
    const panel = await press(await open("podruhe-jinde"));
    await panel.ready();
    await panel.shots("mobile");
    const p = (await panel.get()).previews.profiles.mobile;
    equal([p.state, p.run?.redirected, p.run?.redirects, p.run?.finalUrl, p.limits.map((l) => l.code)], ["ready", true, 1, "https://www.o2.cz/osobni/kratka", ["REDIRECTED"]], "přesměrování uvnitř webu");
  }, true);
  await check("P13", "přihlášený obsah není na snímku: cookies, soubory ani úložiště (#23)", async () => {
    const colors = async (panel) => (await pixels(panel, "mobile", [[380, 5], [50, 60], [50, 180], [50, 300], [50, 420], [50, 540]])).out;
    await context.addCookies([{ name: "clen", value: "1", url: "https://www.o2.cz/" }]);
    try {
      const tab = await open("ucet");
      await tab.evaluate(async () => { localStorage.clen = "1"; await caches.open("clen"); await new Promise((r) => { indexedDB.open("clen").onsuccess = r; }); });
      await tab.reload();
      await pause(300);
      const own = await tab.evaluate(() => [document.body, ...document.querySelectorAll("i")].map((e) => getComputedStyle(e).backgroundColor));
      equal(own, Array(5).fill(`rgb(${COLORS.private.join(", ")})`), "zdrojová karta je přihlášená");
      const panel = await press(tab);
      await panel.ready();
      const count = await tabs(panel), from = server.seen.length;
      for (const time of ["poprvé", "podruhé"]) {
        await panel.shots("mobile");
        const p = (await panel.get()).previews.profiles.mobile;
        equal([p.state, p.reason?.code ?? null], ["ready", null], time);
        equal(await colors(panel), Array(6).fill(COLORS.public), "barvy " + time);
        equal(p.run.session, "anonymous", "údaj o relaci");
      }
      const asked = server.seen.slice(from).filter((r) => /o2\.cz/.test(r.host));
      expect(asked.length >= 4 && asked.every((r) => !/clen/.test(r.headers.cookie ?? "")), "cookies v požadavcích " + asked.length);
      equal([await tabs(panel), await tab.evaluate(() => [localStorage.clen, document.cookie.includes("clen")])], [count, ["1", true]], "úklid a relace uživatele");
      for (const [page, state, code] of [["jen-prihlaseni", "ready", "REDIRECTED"], ["jen-prihlaseni-jinde", "error", "REDIRECTED_AWAY"]]) {
        const other = await press(await open(page));
        await other.ready();
        await other.shots("mobile");
        const p = (await other.get()).previews.profiles.mobile;
        equal([p.state, p.reason?.code ?? p.limits[0]?.code], [state, code], page);
      }
      return { requests: asked.length };
    } finally {
      await context.clearCookies({ name: "clen" });
    }
  }, true);
  await check("P14", "bez záruky oddělené relace se nic nenačte: cizí anonymní okno předem i během snímání, nepovolený režim (#23)", async () => {
    const tab = await open("pomala");
    const panel = await press(tab);
    await panel.ready();
    const count = await tabs(panel);
    const anonymous = () => panel.evaluate(async () => (await chrome.windows.create({ incognito: true, focused: false, url: "about:blank" })).id);
    const shut = (n) => panel.evaluate((n) => chrome.windows.remove(n), n);
    const result = async () => { const p = (await panel.get()).previews.profiles.mobile; return [p.state, p.reason?.code, p.image]; };
    const asked = () => server.seen.filter((r) => r.path === "/osobni/pomala").length;
    let other = await anonymous();
    const before = asked();
    await panel.shots("mobile");
    equal([await result(), asked()], [["error", "ANONYMOUS_IN_USE", null], before], "okno předem");
    await shut(other);
    await pause(300);
    await panel.evaluate(() => void api.capture("mobile"));
    await panel.until((s) => s.previews.profiles.mobile.step === "loading", "načítání");
    other = await anonymous();
    await panel.until(ended, "ukončení");
    equal(await result(), ["error", "ANONYMOUS_IN_USE", null], "okno během snímání");
    equal(await tabs(panel), count + 1, "cizí okno zůstalo, naše ne");
    await shut(other);
    await panel.lawful();
    // The consent is taken back: Chrome loads the extension again without it.
    const cdp = await context.browser().newBrowserCDPSession();
    const load = async (enableInIncognito) => { await cdp.send("Extensions.loadUnpacked", { path: join(folder, "extension"), enableInIncognito }); await pause(1200); };
    await load(false);
    try {
      const without = await press(await open("kratka"));
      await without.ready();
      const from = server.seen.length;
      await without.shots();
      const s = await without.get();
      equal(Object.values(s.previews.profiles).map((p) => [p.reason?.code, p.image]), Array(3).fill(["ANONYMOUS_NOT_ALLOWED", null]), "nepovolený režim");
      equal([server.seen.slice(from).filter((r) => r.host === "www.o2.cz").length, s.display], [0, "current"], "požadavky a analýza");
      await without.click("#all");
      await without.waitForSelector('[data-profile="mobile"][data-state="error"]', { timeout: 10000 });
      expect(/Povolit v anonymním režimu/.test(await without.textContent("body")), "návod v panelu");
      await without.lawful();
    } finally {
      await load(true);
    }
  }, true);
  await check("P06", "zrušení, opakování jednoho profilu, zavřená dočasná karta", async () => {
    const panel = await press(await open("pomala"));
    await panel.ready();
    const count = await tabs(panel);
    await panel.evaluate(() => void api.capture());
    await panel.until((s) => s.previews.profiles.desktop.step === "loading", "načítání");
    const at = Date.now();
    await panel.evaluate(() => api.cancelCapture());
    const s = await panel.until(ended, "zrušení");
    expect(Date.now() - at < 1500, "zrušení trvalo " + (Date.now() - at));
    equal(Object.values(s.previews.profiles).map((p) => [p.state, p.image]), Array(3).fill(["cancelled", null]), "zrušené profily");
    await panel.until((x) => x.can.capture, "možnost opakovat");
    equal(await tabs(panel), count, "karty po zrušení");
    await panel.shots("tablet");
    const again = (await panel.get()).previews;
    equal([again.profiles.tablet.state, again.profiles.mobile.state], ["ready", "cancelled"], "opakování");
    await panel.evaluate(() => void api.capture("mobile"));
    await panel.until((x) => x.previews.profiles.mobile.step === "loading", "načítání");
    await panel.evaluate(async () => { const all = await chrome.tabs.query({}); await chrome.tabs.remove(Math.max(...all.map((t) => t.id))); });
    const closed = (await panel.until(ended, "zavřená karta")).previews.profiles;
    equal([closed.mobile.state, closed.mobile.reason?.code, closed.tablet.state], ["error", "TAB_CLOSED", "ready"], "zavřená karta");
    await panel.lawful();
  }, true);
  await check("P07", "navigace zdroje během snímání i po něm výsledek zahodí", async () => {
    const tab = await open("pomala");
    const panel = await press(tab);
    await panel.ready();
    const count = await tabs(panel);
    await panel.evaluate(() => void api.capture("mobile"));
    await panel.until((s) => s.previews.profiles.mobile.step === "loading", "načítání");
    await tab.goto("https://www.o2.cz/osobni/kratka");
    await panel.until((s) => s.reason?.code === "DOCUMENT_REPLACED" && s.previews.state === "idle", "zahození");
    await pause(4000);
    equal([(await panel.get()).previews.state, await tabs(panel)], ["idle", count], "pozdní snímek");
    await panel.evaluate(() => api.refresh());
    await panel.ready();
    await panel.shots("mobile");
    const url = (await panel.get()).previews.profiles.mobile.image.url;
    // Outdated by its content first, then another address: the pictures go too.
    await tab.evaluate(() => { document.querySelector("h1").textContent = "Jiný"; });
    const stale = await panel.until((s) => s.status === "stale", "změna obsahu");
    expect(stale.previews.profiles.mobile.image, "změna obsahu snímek neruší");
    await tab.evaluate(() => history.pushState({}, "", "/osobni/kratka-dalsi"));
    await panel.until((s) => !s.previews.profiles.mobile.image, "zahození po změně adresy");
    equal(await panel.evaluate((u) => fetch(u).then(() => "žije", () => "uvolněn"), url), "uvolněn", "paměť snímku");
    await panel.lawful();
  }, true);
  await check("P08", "zavření panelu během snímání zavře i dočasnou kartu", async () => {
    const panel = await press(await open("pomala"));
    const helper = await press(await open("kratka"));
    await panel.ready();
    const count = await tabs(helper);
    await panel.evaluate(() => void api.capture("mobile"));
    await panel.until((s) => s.previews.profiles.mobile.step === "loading", "načítání");
    equal(await tabs(helper), count + 1, "dočasná karta");
    await panel.close();
    await pause(1500);
    equal(await tabs(helper), count - 1, "karty po zavření");
  }, true);
  await check("P09", "uživatel přejde jinam a má zvětšený web: fokus ani zoom se nezmění, snímek má přesnou šířku", async () => {
    const tab = await open("dlouha");
    const panel = await press(tab);
    const source = await panel.evaluate(async () => { const id = Number(location.hash.slice(1)); await chrome.tabs.setZoom(id, 1.5); return id; });
    await pause(600);
    await panel.evaluate(() => api.refresh());
    await panel.ready();
    const width = await tab.evaluate(() => innerWidth);
    const other = await open("kratka");
    await panel.evaluate(() => void api.capture("mobile"));
    await panel.until((s) => s.previews.state === "running", "běh");
    await other.bringToFront();
    const s = await panel.until(ended, "snímek", 40000);
    const p = s.previews.profiles.mobile;
    equal([p.state, p.run?.measured.innerWidth, p.run?.measured.dpr, p.image?.width], ["ready", 390, 1, 390], "šířka " + p.reason?.code);
    equal([await other.evaluate(() => document.visibilityState), await tab.evaluate(() => innerWidth), await panel.evaluate((id) => chrome.tabs.getZoom(id), source)], ["visible", width, 1.5], "fokus a zoom");
    // #23: Chrome may forget "this tab only" when the page changes. Even a zoom for the whole web
    // that is set in an anonymous window must not reach the tabs of the user.
    const worst = await panel.evaluate(async (id) => {
      const w = await chrome.windows.create({ incognito: true, focused: false, url: "https://www.o2.cz/osobni/kratka" });
      await new Promise((r) => setTimeout(r, 1200));
      await chrome.tabs.setZoom(w.tabs[0].id, 1);
      await new Promise((r) => setTimeout(r, 300));
      const out = [await chrome.tabs.getZoom(w.tabs[0].id), await chrome.tabs.getZoom(id)];
      await chrome.windows.remove(w.id);
      return out;
    }, source);
    equal([worst, await tab.evaluate(() => innerWidth)], [[1, 1.5], width], "zvětšení celého webu v anonymním okně");
    await panel.evaluate((id) => chrome.tabs.setZoom(id, 1), source);
  }, true);
  await check("P10", "adresa s citlivým údajem se znovu nenačítá a nikde není", async () => {
    const panel = await press(await open("kratka", "?token=Tajnyxylomer77"));
    await panel.ready();
    const from = server.seen.length;
    await panel.shots();
    await panel.evaluate(() => api.checkHeaders());
    const s = await panel.get();
    equal([s.previews.profiles.mobile.reason?.code, s.data.sections.robots.headers.reason], ["ADDRESS_HIDDEN", "ADDRESS_HIDDEN"], "důvod");
    equal(server.seen.slice(from).filter((r) => r.host === "www.o2.cz").length, 0, "požadavky");
    expect(!JSON.stringify(await panel.evaluate(() => states)).includes("xylomer") && !(await panel.content()).includes("xylomer") && !panel.log.some((l) => /xylomer|pageerror/.test(l)), "únik");
    equal(await panel.evaluate(async () => [localStorage.length, sessionStorage.length, (await indexedDB.databases()).length, (await caches.keys()).length]), [0, 0, 0, 0], "úložiště");
  }, true);
  await check("P11", "ovládání v panelu: pořízení, přepnutí měřítka, stažení, malá ukázka", async () => {
    const panel = await press(await open("dlouha"));
    await panel.bringToFront();
    await panel.click('[data-key="mobile-make"]');
    await panel.waitForSelector('[data-profile="mobile"][data-state="ready"] a[download]', { timeout: 40000 });
    const img = panel.locator("#view img");
    const fit = (await img.boundingBox()).width;
    await panel.uncheck("#fit");
    const box = await img.boundingBox();
    expect(box.width === 390 && fit > 600, `měřítko ${fit} → ${box.width}`);
    expect(await panel.evaluate(() => { const v = document.querySelector("#view"); v.scrollTop = 1e6; return v.scrollTop > 1000; }), "rolování");
    const [saved] = await Promise.all([panel.waitForEvent("download"), panel.click('[data-profile="mobile"] a[download]')]);
    const data = readFileSync(await saved.path());
    equal([saved.suggestedFilename(), data.readUInt32BE(16), data.readUInt32BE(20)], [`axo-mobile-390x${data.readUInt32BE(20)}.png`, 390, Math.round(box.height)], "soubor");
    expect(await panel.evaluate(() => { const i = document.querySelector("#small"); return !i.hidden && i.naturalWidth === 240; }), "malá ukázka");
    return { fileName: saved.suggestedFilename(), bytes: data.length };
  }, true);
  await check("P12", "opakování: karty, paměť a posluchači nerostou", async () => {
    const tab = await open("dlouha");
    const panel = await press(tab);
    await panel.ready();
    const count = await tabs(panel);
    const cdp = await context.newCDPSession(panel);
    const heap = async () => { for (let i = 0; i < 3; i++) await cdp.send("HeapProfiler.collectGarbage"); return { kib: Math.round((await cdp.send("Runtime.getHeapUsage")).usedSize / 1024), listeners: (await cdp.send("Memory.getDOMCounters")).jsEventListeners }; };
    // The record of states is a tool of this test, not of the product.
    const run = async (n) => { for (let i = 0; i < n; i++) await panel.shots(); await panel.evaluate(() => { states.length = 0; }); return heap(); };
    const first = await run(1), later = await run(4);
    equal(await tabs(panel), count, "karty");
    expect(later.kib - first.kib < 500 && later.listeners - first.listeners < 10, JSON.stringify([first, later]));
    return { afterOneTrio: first, afterFiveTrios: later };
  }, true);

  for (const address of addresses)
    await check("L01", address, async () => {
      if (!isPublicUrl(address)) throw new Environment("není veřejná adresa www.o2.cz");
      const tab = await open(address).catch((e) => { throw new Environment(e.message.split("\n")[0]); });
      await tab.waitForTimeout(3000);
      const panel = await press(tab);
      const s = await panel.until((x) => x.data && x.freshness.reason !== "CHECKING" && x.data.sections.images.fileSummary.state !== "pending", "analýza", 45000);
      const { metadata, robots, images, prices } = s.data.sections;
      const row = {
        url: tab.url(), status: s.status, display: s.display,
        canonical: [metadata.canonical.state, metadata.canonical.relation, metadata.canonical.items.map((c) => c.url)],
        robots: robots.items.map((r) => `${r.agent}: ${r.content}`), signal: robots.signal.code,
        viewport: metadata.viewport.items.map((v) => v.content), response: s.data.page.response,
        files: images.fileSummary, largest: [...images.files].sort((a, b) => b.bytes - a.bytes).slice(0, 3).map((f) => [images.items.find((i) => i.id === f.usedBy[0]).url.slice(0, 160), f.bytes, f.encodedBytes, f.transferredBytes]),
        prices: prices.items.filter((p) => p.current).length,
      };
      // A live page may change while it is being read. Then a new analysis is needed first.
      let checked;
      for (row.refreshes = 0; ; row.refreshes++) {
        await panel.evaluate(() => api.checkHeaders());
        checked = (await panel.get()).data.sections.robots;
        if (checked.headers.state === "checked") break;
        if (row.refreshes === 3) throw new Environment("hlavičky neověřené: " + checked.headers.reason + ", stránka se stále mění");
        await panel.evaluate(() => api.refresh());
        await panel.until((x) => x.data && x.freshness.reason !== "CHECKING", "nová analýza", 45000);
      }
      row.headers = [checked.headers.state, checked.headers.status, checked.headers.robots.length, checked.signal.code, checked.signal.color];
      if (full) {
        await panel.shots();
        const p = await panel.get();
        row.previews = Object.fromEntries(Object.values(p.previews.profiles).map((x) => [x.profile, { state: x.state, reason: x.reason?.code, size: x.image && [x.image.width, x.image.height], bytes: x.image?.bytes, durationMs: x.run?.durationMs, measured: x.run?.measured, limits: x.limits.map((l) => l.code) }]));
        if (args.pictures)
          for (const x of Object.values(p.previews.profiles)) if (x.image)
            writeFileSync(join(args.pictures, `${new URL(address).pathname.split("/").at(-1)}-${x.profile}.png`), Buffer.from(await panel.evaluate(async (u) => { const b = new Uint8Array(await (await fetch(u)).arrayBuffer()); let t = ""; for (let i = 0; i < b.length; i += 32768) t += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(t); }, x.image.url), "base64"));
        row.after = [p.status, p.reason?.code ?? null, p.freshness.areas];
      }
      await panel.lawful();
      return row;
    });
} catch (error) {
  evidence.stopped = String(error.message);
  evidence.checks.push({ id: "start", result: error instanceof Environment ? "ENVIRONMENT" : "TEST", error: evidence.stopped });
  console.log(error.stack);
} finally {
  await context?.close().catch(() => {});
  await server?.close();
  if (folder) rmSync(folder, { recursive: true, force: true });
}
const has = (result) => evidence.checks.some((c) => c.result === result);
evidence.code = has("PRODUCT") ? 1 : has("TEST") ? 2 : has("ENVIRONMENT") || !evidence.checks.length ? 3 : 0;
if (args.out) writeFileSync(args.out, JSON.stringify(evidence, null, 1) + "\n");
console.log("kód", evidence.code);
process.exit(evidence.code);
