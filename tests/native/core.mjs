// The extension with the new core (extension-core/) in a real Chrome: real icon,
// real activeTab grant, real service worker, real panel page.
//   node tests/native/core.mjs [--from extension-core | AXO-….zip] [--browser path] [--out file.json] [public address …]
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
import { broken, empty, offers, png } from "../inspector/pages.mjs";

class Environment extends Error {}
class Product extends Error {}
const expect = (ok, text) => {
  if (!ok) throw new Product(text);
};
const { values: args, positionals: addresses } = parseArgs({
  allowPositionals: true,
  options: {
    from: { type: "string", default: "extension-core" },
    browser: { type: "string", default: process.env.AXO_CHROMIUM },
    out: { type: "string" },
    only: { type: "string" },
  },
});
const sha = (data) => createHash("sha256").update(data).digest("hex");
const evidence = { from: args.from, checks: [] };
const validate = new Ajv({ strict: false }).compile(JSON.parse(readFileSync("interface/state.schema.json", "utf8")));
let context, folder, id;

async function start() {
  const require = createRequire(import.meta.url);
  let chromium;
  for (const name of ["playwright", "/opt/node-tools/node_modules/playwright"])
    try {
      chromium ??= require(name).chromium;
    } catch {}
  if (!chromium) throw new Environment("Chybí Playwright");
  const path = args.browser ?? ["/opt/pw-browsers/chromium", "/usr/bin/google-chrome"].find(existsSync);
  if (!path || !existsSync(path)) throw new Environment("Chybí Chrome, zadejte --browser");
  if (!existsSync(args.from)) throw new Environment("Chybí " + args.from);
  folder = mkdtempSync(join(tmpdir(), "axo-core-"));
  const extension = join(folder, "extension");
  if (args.from.endsWith(".zip")) {
    evidence.zipSha256 = sha(readFileSync(args.from));
    execFileSync("python3", ["-I", "-c", "import sys,zipfile;zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])", args.from, extension]);
  } else cpSync(args.from, extension, { recursive: true });
  evidence.files = Object.fromEntries(readdirSync(extension).sort().map((f) => [f, sha(readFileSync(join(extension, f)))]));
  context = await chromium.launchPersistentContext(join(folder, "profile"), {
    executablePath: path, headless: true, locale: "cs-CZ", viewport: { width: 1048, height: 900 },
    ...(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {}),
    args: ["--enable-unsafe-extension-debugging", ...(process.getuid?.() === 0 ? ["--no-sandbox"] : [])],
    ignoreDefaultArgs: ["--disable-extensions"],
  });
  const cdp = await context.browser().newBrowserCDPSession();
  try {
    ({ id } = await cdp.send("Extensions.loadUnpacked", { path: extension }));
  } catch (error) {
    throw new Environment("Extensions.loadUnpacked: " + error.message.split("\n")[0]);
  }
  evidence.environment = {
    distribution: execFileSync(path, ["--version"], { encoding: "utf8" }).trim(), version: context.browser().version(),
    path, headless: true, system: `${process.platform} ${process.arch}`, node: process.version,
  };
}

const local = {};
async function page(name, html, origin = "https://www.o2.cz") {
  local["/axo-native/" + name] = html;
  const tab = await context.newPage();
  await tab.goto(`${origin}/axo-native/${name}`);
  return tab;
}
/** Click the icon on this tab. Returns the panel that Chrome opened or focused. */
async function press(tab, reused) {
  await tab.bringToFront();
  const cdp = await context.browser().newBrowserCDPSession();
  const { targetInfos } = await cdp.send("Target.getTargets", { filter: [{ type: "tab" }] });
  const target = targetInfos.find((t) => t.url === tab.url());
  if (!target) throw new Environment("Karta pro ikonu nenalezena");
  const opened = reused ? null : context.waitForEvent("page", { timeout: 15000 });
  opened?.catch(() => {});
  await cdp.send("Extensions.triggerAction", { id, targetId: target.targetId });
  await cdp.detach();
  if (reused) return reused;
  const panel = await opened;
  panel.log = [];
  panel.on("console", (m) => panel.log.push(m.text()));
  panel.on("pageerror", (e) => panel.log.push("pageerror " + e));
  await rest(panel);
  return panel;
}
const view = (panel) => panel.evaluate(() => ({ status: document.body.dataset.status, display: document.body.dataset.display, text: document.body.innerText }));
const until = async (panel, status, display) => {
  await panel
    .waitForFunction(([s, d]) => document.body.dataset.status === s && (!d || document.body.dataset.display === d), [status, display], { timeout: 15000 })
    .catch(async () => {
      const { status: s, display: d, text } = await view(panel);
      throw new Product(`čekal ${status}/${display ?? "*"}, je ${s}/${d}: ${text.slice(130, 420).replaceAll("\n", " ")}`);
    });
};
const rest = (panel) =>
  panel.waitForFunction(() => !["idle", "loading", undefined].includes(document.body.dataset.status) && !/CHECKING/.test(document.querySelector("#freshness").textContent), null, { timeout: 45000 });
/** A second consumer in the same page, as the new user interface will use the module. */
async function client(panel, options = {}) {
  await panel.evaluate(async (options) => {
    globalThis.api?.stop();
    const { createInspector } = await import("./inspector.js");
    globalThis.states = [];
    globalThis.api = createInspector(options);
    api.subscribe((s) => states.push(s));
    await api.start();
  }, options);
  const all = () => panel.evaluate(() => states);
  const last = () => panel.evaluate(() => api.getState());
  const settled = async (test, what = "stav") => {
    for (let i = 0; i < 150; i++) {
      const s = await last();
      if (test(s)) return s;
      await new Promise((r) => setTimeout(r, 100));
    }
    const s = await last();
    throw new Product(`${what}: je ${s.status}/${s.display} ${s.reason?.code ?? ""} ${s.freshness.reason ?? ""}`);
  };
  return { panel, all, last, settled, refresh: () => panel.evaluate(() => api.refresh()), check: () => panel.evaluate(() => api.checkFreshness()) };
}
const current = (s) => s.display === "current";
function lawful(states) {
  states.forEach((s, i) => {
    if (!validate(s)) throw new Product("stav neodpovídá schématu: " + JSON.stringify(validate.errors.slice(0, 2)));
    if (i && states[i - 1].sequence >= s.sequence && states[i - 1].requestId) throw new Product("pořadí stavů");
    if (i && states[i - 1].requestId > s.requestId) throw new Product("přišel výsledek starší analýzy");
  });
}
const price = (s, name) => {
  const item = s.data.sections.prices.items.find((p) => p.product?.name === name && p.current);
  if (!item) throw new Product("chybí cena " + name);
  return item;
};
const names = (s) => s.data.sections.prices.items.map((p) => p.product?.name);

async function check(name, what, run) {
  if (args.only && !args.only.split(",").includes(name)) return;
  const row = { id: name, what };
  evidence.checks.push(row);
  const before = new Set(context.pages());
  try {
    Object.assign(row, await run(), { result: "PASS" });
  } catch (error) {
    row.result = error instanceof Product ? "PRODUCT" : error instanceof Environment ? "ENVIRONMENT" : "TEST";
    row.error = String(error.message).split("\n")[0].slice(0, 500);
  }
  for (const p of context.pages()) if (!before.has(p)) await p.close().catch(() => {});
  console.log(`${row.result.padEnd(11)} ${name} ${what}${row.error ? ": " + row.error : ""}`);
}

try {
  await start();
  console.log(JSON.stringify(evidence.environment));
  const serve = (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname.endsWith(".png")) return route.fulfill({ contentType: "image/png", body: png });
    const html = local[pathname];
    return html ? route.fulfill({ contentType: "text/html; charset=utf-8", body: html }) : route.fulfill({ status: 404, body: "" });
  };
  await context.route("https://www.o2.cz/axo-native/**", serve);
  await context.route("https://www.o2.cz/ukazka/**", serve);
  await context.route("https://example.com/**", serve);

  await check("K00", "načtený kód je ten ze zdroje, oprávnění jsou jen activeTab a scripting", async () => {
    const panel = await press(await page("k0", offers()));
    const got = await panel.evaluate(async (files) => {
      const out = {};
      for (const f of files) {
        const d = await crypto.subtle.digest("SHA-256", await (await fetch(f)).arrayBuffer());
        out[f] = [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
      }
      const m = chrome.runtime.getManifest();
      return { out, version: m.version_name, permissions: m.permissions, all: await chrome.permissions.getAll() };
    }, Object.keys(evidence.files));
    expect(JSON.stringify(got.out) === JSON.stringify(evidence.files), "obsah souborů");
    expect(got.permissions.slice().sort().join() === "activeTab,scripting", "oprávnění " + got.permissions);
    expect(!got.all.origins?.length, "trvalý přístup k webům");
    return { version: got.version };
  });
  await check("K01", "ikona → karta → sběr → analýza → výsledek, rozdíl 317 a 324 i s důkazem, shoda, neověřeno", async () => {
    const panel = await press(await page("k1", offers()));
    await until(panel, "done", "current");
    const { text } = await view(panel);
    expect(/Atlas Alfa: na stránce 317 → mismatch \(data 324: FAIL\)/.test(text), "rozdíl není v panelu");
    const c = await client(panel);
    const s = await c.settled(current);
    lawful(await c.all());
    expect(s.example === false, "ostrá data označená jako ukázka");
    const alfa = price(s, "Atlas Alfa");
    const compared = alfa.comparisons.find((x) => x.field === "price");
    expect(alfa.amount === "317" && compared.declared === "324" && alfa.verdict.state === "mismatch", "rozdíl " + JSON.stringify(compared));
    const finding = s.data.findings[compared.resultId];
    expect(finding.status === "FAIL" && finding.evidenceIds.length && finding.evidenceIds.every((e) => s.data.evidence[e]), "vazba na důkaz");
    const offer = s.data.sections.prices.declared.find((o) => o.offerId === compared.offerId);
    expect(s.data.evidence[offer.priceEvidenceId]?.pointer, "ukazatel do zdrojových dat");
    expect(price(s, "Atlas Beta").verdict.state === "match", "shoda");
    expect(price(s, "Atlas Gama").verdict.state === "unverified", "neověřená");
    expect(s.versions && s.identity.chromeDocumentId, "verze a dokument");
    return { versions: s.versions, visible: alfa.amount, declared: compared.declared, pointer: s.data.evidence[offer.priceEvidenceId].pointer, summary: s.data.sections.prices.summary, freshness: s.freshness.state };
  });
  await check("K02", "přepnutí oblasti a filtru nespustí nový sběr", async () => {
    const tab = await page("k2", offers());
    const panel = await press(tab);
    const about = () => panel.textContent("#about");
    const before = await about();
    const areas = await panel.$$eval("#section option", (o) => o.map((x) => x.value));
    const shown = new Set();
    for (const a of areas) {
      await panel.selectOption("#section", a);
      for (const f of ["FAIL", "vše"]) await panel.selectOption("#filter", f);
      shown.add(await panel.textContent("#result"));
    }
    expect((await about()) === before, "změnil se snímek nebo pořadí analýzy");
    expect(shown.size > 5, "oblasti ukazují totéž");
    return { areas: areas.length };
  });
  await check("K03", "prázdná stránka je empty, částečně čitelná partial", async () => {
    const a = await press(await page("k3a", empty));
    await until(a, "empty", "current");
    lawful(await (await client(a)).all());
    const b = await press(await page("k3b", broken));
    await until(b, "partial", "current");
    lawful(await (await client(b)).all());
  });
  await check("K04", "změna ceny označí výsledek jako zastaralý, obnova vrátí novou cenu", async () => {
    const tab = await page("k4", offers());
    const panel = await press(tab);
    const c = await client(panel);
    const first = await c.settled(current);
    await tab.evaluate(() => { document.querySelector("strong").textContent = "299 Kč / měsíc"; });
    await until(panel, "stale", "outdated");
    const s = await c.settled((x) => x.status === "stale");
    expect(s.reason.code === "CONTENT_CHANGED" && s.freshness.areas.includes("prices"), "oblasti " + s.freshness.areas);
    expect(price(s, "Atlas Alfa").amount === "317" && s.identity.snapshotId === first.identity.snapshotId, "data mají zůstat");
    await tab.evaluate(() => { document.querySelector("strong").textContent = "317 Kč / měsíc"; });
    await c.check();
    await tab.waitForTimeout(1300);
    expect((await c.last()).status === "stale", "zastaralý výsledek se sám stal aktuálním");
    await tab.evaluate(() => { document.querySelector("strong").textContent = "299 Kč / měsíc"; });
    await panel.click("#refresh");
    await until(panel, "done", "current");
    await c.refresh();
    const again = await c.settled(current);
    expect(price(again, "Atlas Alfa").amount === "299" && again.identity.snapshotId !== first.identity.snapshotId, "nová cena");
    lawful(await c.all());
    return { areas: s.freshness.areas };
  });
  await check("K05", "změna bez významu pro obsah (třída, odpočet) výsledek neznehodnotí", async () => {
    const tab = await page("k5", offers().replace("<h4>", "<p id=t>Zbývá 01:10:09</p><h4>"));
    const panel = await press(tab);
    await tab.evaluate(async () => {
      document.querySelector("h3").className = "aktivni";
      for (let i = 0; i < 25; i++) {
        document.querySelector("#t").textContent = `Zbývá 01:09:${10 + i}`;
        await new Promise((r) => setTimeout(r, 100));
      }
    });
    expect((await view(panel)).display === "current", "falešné zastarání");
  });
  await check("K06", "SPA navigace a změna šířky", async () => {
    const tab = await page("k6", offers());
    const panel = await press(tab);
    await tab.evaluate(() => history.pushState({}, "", "/axo-native/k6-dalsi"));
    await until(panel, "stale", "outdated");
    expect(/ADDRESS_CHANGED|adres/.test((await view(panel)).text), "důvod");
    await panel.click("#refresh");
    await until(panel, "done", "current");
    expect((await panel.textContent("#about")).includes("k6-dalsi"), "nová adresa");
    // The whole content changes under a new address, as a router does it.
    await tab.evaluate(() => { history.pushState({}, "", "/axo-native/k6-treti"); document.querySelector("main").innerHTML = "<h1>Jiná</h1>"; });
    await until(panel, "stale", "outdated");
    await panel.click("#refresh");
    await rest(panel);
    await tab.setViewportSize({ width: 390, height: 844 });
    await until(panel, "stale", "outdated");
    expect(/[Šš]ířka/.test((await view(panel)).text), "důvod šířky");
  });
  await check("K07", "znovunačtení odstraní data, obnova přečte nový dokument", async () => {
    const tab = await page("k7", offers());
    const panel = await press(tab);
    const c = await client(panel);
    const first = await c.settled(current);
    local["/axo-native/k7"] = offers({ letter: "Delta", price: 271 });
    await tab.reload();
    await until(panel, "stale", "none");
    expect(!/317/.test(await panel.textContent("#result")), "stará cena zůstala");
    const s = await c.settled((x) => x.reason?.code === "DOCUMENT_REPLACED");
    expect(s.data === null, "stará data");
    await c.refresh();
    const again = await c.settled(current);
    expect(names(again).includes("Atlas Delta") && again.identity.documentId !== first.identity.documentId, "nový dokument");
    lawful(await c.all());
  });
  await check("K08", "přechod na jiný web: žádná stará data, obnova nic cizího nečte", async () => {
    const tab = await page("k8", offers());
    const panel = await press(tab);
    const c = await client(panel);
    await c.settled(current);
    local["/axo-native/cizi"] = offers({ letter: "Cizi" });
    await tab.goto("https://example.com/axo-native/cizi");
    await until(panel, "stale", "none");
    await c.refresh();
    const s = await c.settled((x) => x.status === "unavailable");
    expect(["PERMISSION_REQUIRED", "UNSUPPORTED_PAGE"].includes(s.reason.code) && !s.data, s.reason.code);
    lawful(await c.all());
    return { reason: s.reason.code };
  });
  await check("K09", "návrat z mezipaměti (Zpět) neoživí starý výsledek jako aktuální", async () => {
    const tab = await page("k9", offers());
    const panel = await press(tab);
    local["/axo-native/k9b"] = offers({ letter: "Druha" });
    await tab.goto("https://www.o2.cz/axo-native/k9b");
    await until(panel, "stale", "none");
    await tab.goBack();
    await tab.waitForTimeout(800);
    expect((await view(panel)).display === "none", "oživený výsledek");
    await panel.click("#refresh");
    await until(panel, "done", "current");
  });
  await check("K10", "zavřená karta", async () => {
    const tab = await page("k10", offers());
    const panel = await press(tab);
    await tab.close();
    await until(panel, "unavailable", "none");
    expect(/zavřená/.test((await view(panel)).text) && (await panel.isDisabled("#refresh")), "text a tlačítko");
    expect((await panel.textContent("#about")).includes("k10"), "zdroj má zůstat známý");
  });
  await check("K11", "dvě karty: každý výsledek patří své kartě", async () => {
    const [a, b] = [await page("k11a", offers({ letter: "Alfa" })), await page("k11b", offers({ letter: "Omega", price: 455 }))];
    const [pa, pb] = [await press(a), await press(b)];
    await Promise.all([pa.click("#refresh"), pb.click("#refresh")]);
    await Promise.all([until(pa, "done", "current"), until(pb, "done", "current")]);
    const [ta, tb] = [await view(pa), await view(pb)];
    expect(/Atlas Alfa/.test(ta.text) && !/Omega/.test(ta.text) && /Atlas Omega/.test(tb.text) && !/Alfa/.test(tb.text), "promíchané výsledky");
    await a.evaluate(() => { document.querySelector("strong").textContent = "1 Kč / měsíc"; });
    await until(pa, "stale", "outdated");
    await pb.waitForTimeout(500);
    expect((await view(pb)).display === "current", "změna první karty zasáhla druhou");
  });
  await check("K12", "rychlé opakování: platí jen poslední analýza", async () => {
    const tab = await page("k12", offers());
    const panel = await press(tab);
    const c = await client(panel);
    await panel.evaluate(() => { for (let i = 0; i < 6; i++) api.refresh(); });
    const s = await c.settled((x) => current(x) && x.requestId === 7);
    const all = await c.all();
    lawful(all);
    const ended = all.filter((x) => x.data).map((x) => x.requestId);
    expect(ended.every((n) => n === 1 || n === 7), "zveřejněné analýzy " + ended);
    // The page moves on while the collection runs.
    await panel.evaluate(() => void api.refresh());
    await tab.reload();
    const end = await c.settled((x) => !["loading"].includes(x.status) && x.freshness.reason !== "CHECKING");
    if (current(end)) {
      const live = await panel.evaluate(() => api.checkFreshness().then(() => new Promise((r) => setTimeout(r, 400))).then(() => api.getState().display));
      expect(live === "current", "výsledek starého dokumentu");
    } else expect(!end.data, "data starého dokumentu " + end.status);
    return { last: s.requestId, during: `${end.status} ${end.reason?.code ?? ""}` };
  });
  await check("K13", "uspaný service worker: výsledek zůstává hlídaný, ikona dál funguje", async () => {
    const tab = await page("k13", offers());
    const panel = await press(tab);
    const cdp = await context.browser().newBrowserCDPSession();
    const workers = async () => (await cdp.send("Target.getTargets", { filter: [{ type: "service_worker" }] })).targetInfos.filter((t) => t.url.includes(id));
    for (const w of await workers()) await cdp.send("Target.closeTarget", { targetId: w.targetId });
    await tab.waitForTimeout(500);
    expect(!(await workers()).length, "worker běží dál");
    await panel.click("#refresh");
    await until(panel, "done", "current");
    await tab.evaluate(() => { document.querySelector("strong").textContent = "5 Kč / měsíc"; });
    await until(panel, "stale", "outdated");
    expect(!(await workers()).length, "worker se probudil sám");
    await press(tab, panel);
    await until(panel, "done", "current");
    expect(/na stránce 5 /.test((await view(panel)).text), "nová cena");
    expect((await workers()).length === 1, "worker po kliknutí");
  });
  await check("K14", "druhé kliknutí použije stejný panel a obnoví ho, i z panelu samotného", async () => {
    const tab = await page("k14", offers());
    const panel = await press(tab);
    const count = context.pages().length;
    await press(tab, panel);
    await panel.waitForFunction(() => /"requestId": 2/.test(document.querySelector("#about").textContent));
    await until(panel, "done", "current");
    await press(panel, panel);
    await panel.waitForFunction(() => /"requestId": 3/.test(document.querySelector("#about").textContent));
    await until(panel, "done", "current");
    expect(context.pages().length === count, "přibyla karta");
  });
  await check("K15", "bez kliknutí v kartě chybí oprávnění, bez karty zdroj, cizí web se nečte", async () => {
    const tab = await page("k15", offers());
    const helper = await press(await page("k15b", offers()));
    const others = await helper.evaluate(async () => (await chrome.tabs.query({})).map((t) => [t.id, t.url ?? ""]));
    // Only the granted tabs show their address, so ours is one of the unnamed ones.
    const reasons = [];
    for (const [tabId, url] of others.filter(([, u]) => !u)) {
      const c = await client(helper, { tabId });
      const s = await c.settled((x) => x.status !== "loading");
      expect(!s.data, "data bez oprávnění " + url);
      reasons.push(s.reason.code);
    }
    expect(reasons.includes("PERMISSION_REQUIRED"), "důvody " + reasons);
    const none = await (await client(helper, { tabId: null })).last();
    expect(none.reason.code === "NO_SOURCE_TAB", none.reason.code);
    local["/axo-native/jiny"] = offers({ letter: "Jiny" });
    const foreign = await press(await page("jiny", offers({ letter: "Jiny" }), "https://example.com"));
    await until(foreign, "unavailable", "none");
    expect(/www\.o2\.cz/.test((await view(foreign)).text), "důvod");
    await tab.close();
  });
  await check("K16", "neodpovídající stránka: sběr skončí časovým limitem, nic se nezveřejní pozdě", async () => {
    const tab = await page("k16", offers());
    const panel = await press(tab);
    // The page is surely busy before anything is asked of it.
    const occupy = async (ms) => {
      await tab.evaluate((ms) => void setTimeout(() => { const end = performance.now() + ms; while (performance.now() < end); }, 0), ms);
      await tab.waitForTimeout(150);
    };
    await occupy(4000);
    const c = await client(panel, { limits: { collectMs: 1000, answerMs: 700 } });
    const s = await c.last();
    expect(s.status === "error" && s.reason.code === "TIMEOUT", s.status + " " + s.reason?.code);
    await tab.evaluate(() => 1); // answers when the page is free again
    await tab.waitForTimeout(700);
    expect((await c.last()).status === "error", "pozdní výsledek");
    await c.refresh();
    await c.settled(current);
    await occupy(3000);
    await c.check();
    const doubt = await c.settled((x) => x.display === "unconfirmed");
    expect(doubt.freshness.reason === "SOURCE_NOT_RESPONDING", doubt.freshness.reason);
    await tab.evaluate(() => 1);
    await c.settled(current, "po uvolnění");
    lawful(await c.all());
  });
  await check("K17", "citlivá hodnota není v panelu, ve stavu ani v konzoli, rozšíření nic neposílá", async () => {
    const secret = "Tajnyxylomer";
    const sent = [];
    const listen = (r) => { if (r.serviceWorker() || r.frame()?.url?.().startsWith("chrome-extension:")) sent.push(r.url()); };
    context.on("request", listen);
    const tab = await page("k17", offers().replace("<h4>", `<p>Heslo je ${secret}</p><a href="/osobni?token=${secret}">x</a><h4>`));
    const panel = await press(tab);
    const c = await client(panel);
    const s = await c.settled(current);
    for (const a of await panel.$$eval("#section option", (o) => o.map((x) => x.value))) {
      await panel.selectOption("#section", a);
      await panel.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
      await panel.waitForTimeout(50);
      expect(!(await panel.content()).includes("xylomer"), "panel " + a);
    }
    expect(!/xylomer/.test(JSON.stringify(s)) && JSON.stringify(s).includes("⟦AXO-skryto⟧"), "stav");
    expect(!panel.log.some((l) => /xylomer|pageerror/.test(l)), "konzole " + panel.log);
    context.off("request", listen);
    const out = sent.filter((u) => !u.startsWith("chrome-extension:"));
    expect(!out.length, "odeslané požadavky " + out);
  });
  await check("K18", "otevřené shadow DOM a skrytý text a cena přeškrtnutá jen stylem: změna se pozná", async () => {
    const tab = await page("k18", offers().replace("<h4>", '<div id=h></div><p id=s hidden>Navíc 10 Kč</p><h4>'));
    await tab.evaluate(() => { document.querySelector("#h").attachShadow({ mode: "open" }).innerHTML = "<p>Uvnitř</p>"; });
    const panel = await press(tab);
    await tab.evaluate(() => { document.querySelector("#h").shadowRoot.querySelector("p").textContent = "Jinak"; });
    await until(panel, "stale", "outdated");
    await panel.click("#refresh");
    await until(panel, "done", "current");
    await tab.evaluate(() => { document.querySelector("#s").hidden = false; });
    await until(panel, "stale", "outdated");
    await panel.click("#refresh");
    await until(panel, "done", "current");
    await tab.evaluate(() => { const e = document.createElement("style"); e.textContent = ".stara strong { text-decoration: line-through }"; document.head.append(e); });
    await tab.waitForTimeout(1300);
    expect((await view(panel)).display === "current", "nepoužitý styl");
    await tab.evaluate(() => document.querySelector("article").classList.add("stara"));
    await until(panel, "stale", "outdated");
  });
  await check("K19", "každý vstup sběru se hlídá (#19 S1)", async () => {
    const extra = `<a id=l aria-label="Původní" href="/osobni/x"></a><p id=t>Cena platí do 14. 7. 2027, 09:17.</p><div role=button id=b>Akce</div><div itemscope itemtype="https://schema.org/Product"><meta itemprop=name content=Mikro></div>`;
    const html = offers().replace("application/ld+json", "application/ld+json; charset=UTF-8").replace("<h4>", extra + "<h4>");
    const tab = await page("k19", html);
    const panel = await press(tab);
    const missed = [];
    const changes = {
      "deklarace s parametrem MIME": () => { const e = document.querySelector("script"); e.textContent = e.textContent.replace("324", "335"); },
      "čas platnosti": () => { document.querySelector("#t").textContent = "Cena platí do 14. 7. 2027, 13:43."; },
      "aria-label odkazu": () => document.querySelector("#l").setAttribute("aria-label", "Nový"),
      "zrušená role": () => document.querySelector("#b").removeAttribute("role"),
      "mikrodata": () => { document.querySelector("[itemprop]").content = "Jiné"; },
      "typ mikrodat": () => document.querySelector("[itemscope]").setAttribute("itemtype", "https://schema.org/Thing"),
      "cíl odkazu": () => { document.querySelector("a[href]").href = "/osobni/y"; },
      "target odkazu": () => document.querySelector("a[target]").removeAttribute("target"),
      "alt obrázku": () => { document.querySelector("img").alt = "Jiný"; },
      "zdroj obrázku": () => { document.querySelector("img").src = "/ukazka/jiny.png"; },
      "popis stránky": () => { document.querySelector("meta[name=description]").content = "Jiný"; },
      "OG": () => { document.querySelector("meta[property]").content = "Jiné"; },
      "titulek": () => { document.title = "Jiný"; },
      "úroveň nadpisu": () => { const h = document.querySelector("h4"), n = document.createElement("h5"); n.textContent = h.textContent; h.replaceWith(n); },
      "stejný text v jiném odkazu": () => { const [a, b] = document.querySelectorAll("main a[href^='/']"); [a.textContent, b.textContent] = [b.textContent, a.textContent]; },
    };
    for (const [name, change] of Object.entries(changes)) {
      await tab.goto("https://www.o2.cz/axo-native/k19");
      await panel.click("#refresh");
      await until(panel, "done", "current");
      await tab.evaluate(change);
      const seen = await panel.waitForFunction(() => document.body.dataset.status === "stale", null, { timeout: 1500 }).then(() => true, () => false);
      if (!seen) missed.push(name);
    }
    expect(!missed.length, "nezachyceno: " + missed.join(", "));
    return { changes: Object.keys(changes).length };
  });
  await check("K20", "po změně ceny přestane být výsledek aktuální hned, i na velké stránce (#19 S2)", async () => {
    const times = {};
    for (const [size, html] of Object.entries({ mala: offers(), velka: offers().replace("<h4>", Array.from({ length: 1500 }, (_, i) => `<p>Řádek ${i} <a href="/r${i}">Více</a> ${i} Kč</p>`).join("") + "<h4>") })) {
      const tab = await page("k20" + size, html);
      const panel = await press(tab);
      times[size] = [];
      for (const wait of [0, 100, 450, 1250]) {
        await panel.click("#refresh");
        await until(panel, "done", "current");
        const left = panel.evaluate(() => new Promise((r) => {
          const o = new MutationObserver(() => { if (document.body.dataset.display !== "current") { o.disconnect(); r(Date.now()); } });
          o.observe(document.body, { attributes: true });
          setTimeout(() => r(null), 5000);
        }));
        await tab.waitForTimeout(wait);
        const at = await tab.evaluate((n) => { document.querySelector("strong").textContent = 318 + n + " Kč / měsíc"; return Date.now(); }, wait);
        const ms = (await left) - at;
        times[size].push(ms);
        expect(ms >= 0 && ms < 150, `${size} po ${wait} ms: ${ms} ms`);
        await until(panel, "stale", "outdated");
      }
    }
    return { times };
  });
  await check("K21", "shoda s daty a rozdíl s FAQ ukážou každý svou částku (#19 UI1)", async () => {
    const answer = (n) => `<div class="d3-faq"><div class="d3-faq__question"><button aria-controls="f" aria-expanded="false">Kolik stojí?</button><div id="f" hidden><p>Atlas Alfa – ${n} Kč měsíčně</p></div></div></div><h4>`;
    for (const [declared, faq, shown] of [[317, 325, "data 317: PASS, FAQ 325: FAIL"], [325, 317, "data 325: FAIL, FAQ 317: PASS"], [317, 317, "data 317: PASS, FAQ 317: PASS"]]) {
      const panel = await press(await page("k21-" + declared + faq, offers({ declared }).replace("<h4>", answer(faq))));
      const { text } = await view(panel);
      const line = text.split("\n").find((l) => l.startsWith("Atlas Alfa")) ?? "";
      expect(line.includes(`na stránce 317 → ${shown.includes("FAIL") ? "mismatch" : "match"} (${shown})`), line);
    }
  });
  await check("K22", "prohozená viditelnost dvou cen beze změny textu (#23)", async () => {
    const box = (id, n, hidden) => `<section id=${id} class="fade ${hidden ? "off" : ""}"><div class="d3-tariff"><h3>Jiskra</h3><div class="d3-tariff__price-container"><div class="d3-tariff__price-comparison"><div class="d3-tariff__price-comparison__box"><strong>${n} Kč / měsíc</strong><div class="d3-text"><p>samostatně s DPH</p></div></div></div></div></div></section>`;
    const html = `<!doctype html><html lang=cs><title>Jiskra</title><style>.off{opacity:0} .slow .fade{transition:opacity .4s}</style><script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "Product", name: "Jiskra", offers: [{ "@type": "Offer", name: "měsíčně", price: "827", priceCurrency: "CZK" }] })}</script><h1>Tarify</h1><main>${box("one", 827)}${box("two", 854, true)}<div id=layer style="display:none;position:fixed;inset:0;background:#fff;z-index:9"></div></main>`;
    const tab = await page("k22", html);
    const panel = await press(tab);
    const missed = [];
    const swap = () => { for (const s of document.querySelectorAll("section")) s.classList.toggle("off"); };
    for (const [name, change] of Object.entries({
      "třída": swap,
      "přechod": () => { document.querySelector("main").className = "slow"; for (const s of document.querySelectorAll("section")) s.classList.toggle("off"); },
      "styl": () => { document.querySelector("#one").style.opacity = 0; document.querySelector("#two").style.opacity = 1; },
      "překrytí": () => { document.querySelector("#layer").style.display = "block"; },
      "průhledné písmo": () => { document.querySelector("#one strong").style.color = "transparent"; },
      // No change of the document at all, only the rules of a style sheet (#25).
      "pravidlo stylu": () => { const { sheet } = document.querySelector("style"); sheet.insertRule("#one{opacity:0}", sheet.cssRules.length); sheet.insertRule("#two{opacity:1}", sheet.cssRules.length); },
      "oříznutí": () => { document.querySelector("#one").style.cssText = "height:0;overflow:hidden"; },
    })) {
      await tab.goto("https://www.o2.cz/axo-native/k22");
      await panel.click("#refresh");
      await until(panel, "done", "current");
      await tab.evaluate(change);
      if (!(await panel.waitForFunction(() => document.body.dataset.status === "stale", null, { timeout: 2500 }).then(() => true, () => false))) missed.push(name);
    }
    expect(!missed.length, "nezachyceno: " + missed.join(", "));
  });
  await check("K23", "konec platnosti uplyne při otevřeném panelu beze změny stránky (#23)", async () => {
    const tab = await page("k23", offers());
    const panel = await press(tab);
    const end = await tab.evaluate(() => {
      const e = document.querySelector('script[type^="application/ld"]');
      const at = Date.now() + 6000;
      const data = JSON.parse(e.textContent);
      const walk = (x) => { if (x && typeof x === "object") { if (x["@type"] === "Offer") x.validThrough = new Date(at).toISOString(); Object.values(x).forEach(walk); } };
      walk(data);
      e.textContent = JSON.stringify(data);
      return at;
    });
    await panel.click("#refresh");
    await until(panel, "done", "current");
    const { at, text } = await panel.evaluate(() => new Promise((r) => {
      const o = new MutationObserver(() => { if (document.body.dataset.status === "stale") { o.disconnect(); r({ at: Date.now(), text: document.body.innerText }); } });
      o.observe(document.body, { attributes: true, attributeFilter: ["data-status"] });
      setTimeout(() => r({ at: 0, text: "" }), 12000);
    }));
    expect(at > end && at - end < 1000, `${at - end} ms po konci`);
    expect(/VALIDITY_CHANGED/.test(text), text.slice(0, 300));
    await panel.click("#refresh");
    await until(panel, "done", "current");
    return { afterEndMs: at - end };
  });
  await check("K24", "ruční kontrola skončí až odpovědí stránky, výsledek je hned po ní (#25)", async () => {
    const tab = await page("k24", offers());
    const c = await client(await press(tab));
    await c.settled((x) => x.display === "current");
    const same = await c.panel.evaluate(async () => { const before = Date.now(); const s = await api.checkFreshness(); return [s.display, api.getState() === s, Date.parse(s.freshness.checkedAt) >= before]; });
    expect(same.join() === "current,true,true", "beze změny: " + same);
    await tab.evaluate(() => { const s = new CSSStyleSheet(); s.insertRule("main, body > * { opacity: 0 }"); document.adoptedStyleSheets = [s]; });
    const now = await c.panel.evaluate(async () => { const s = await api.checkFreshness(); return [s.status, s.display, s.reason?.code]; });
    expect(now.join() === "stale,outdated,CONTENT_CHANGED", "po změně: " + now);
  });
  for (const address of addresses)
    await check("K90", address, async () => {
      if (!isPublicUrl(address)) throw new Environment("není veřejná adresa www.o2.cz");
      const tab = await context.newPage();
      const response = await tab.goto(address, { waitUntil: "load", timeout: 60000 }).catch((e) => { throw new Environment(e.message.split("\n")[0]); });
      if (!response?.ok()) throw new Environment("HTTP " + response?.status());
      await tab.waitForTimeout(4000);
      const panel = await press(tab);
      const c = await client(panel);
      const s = await c.settled((x) => x.data && x.freshness.reason !== "CHECKING");
      lawful(await c.all());
      await tab.waitForTimeout(10000);
      const later = await c.last();
      const { items, summary } = s.data.sections.prices;
      return { url: tab.url(), status: s.status, display: s.display, after10s: `${later.status} ${later.reason?.code ?? ""} ${later.freshness.areas}`, prices: items.filter((p) => p.current).length, offers: items.filter((p) => p.current).map((p) => `${p.product?.name} ${p.amount} ${p.verdict.state}`), versions: s.versions, summary };
    });
} catch (error) {
  evidence.stopped = String(error.message);
  evidence.checks.push({ id: "start", result: error instanceof Environment ? "ENVIRONMENT" : "TEST", error: evidence.stopped });
  console.log(error.message);
} finally {
  await context?.close().catch(() => {});
  if (folder) rmSync(folder, { recursive: true, force: true });
}
const has = (result) => evidence.checks.some((c) => c.result === result);
evidence.code = has("PRODUCT") ? 1 : has("TEST") ? 2 : has("ENVIRONMENT") ? 3 : 0;
if (args.out) writeFileSync(args.out, JSON.stringify(evidence, null, 1) + "\n");
console.log("kód", evidence.code);
process.exit(evidence.code);
