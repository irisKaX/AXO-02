// The packed extension in a real Chrome: unpacked from the ZIP, real service
// worker, real activeTab grant, real panel.
//   node tests/native/run.mjs [--browser path] [--zip AXO-x.y.z.zip] [--out file.json] [public address …]
// Without an address only the local checks run. No page of the web is needed.
// Exit: 0 all right, 1 the product failed, 2 the test itself failed,
// 3 the environment did not allow the check (no browser, no extension, no page).
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { isPublicUrl } from "../reference/lib/browser.mjs";
import { analyzeSnapshot, loadAnalyzer } from "../reference/lib/candidate.mjs";
import { asServed, finish } from "../issue13/component.mjs";

class Environment extends Error {}
class Product extends Error {}
const expect = (ok, text) => {
  if (!ok) throw new Product(text);
};
const manifest = JSON.parse(readFileSync("extension/manifest.json", "utf8"));
const { values: args, positionals: addresses } = parseArgs({
  allowPositionals: true,
  options: {
    browser: { type: "string", default: process.env.AXO_CHROMIUM },
    zip: { type: "string", default: `AXO-${manifest.version}.zip` },
    out: { type: "string" },
  },
});
const evidence = { checks: [] };
let context, folder;

async function start() {
  const require = createRequire(import.meta.url);
  let chromium;
  for (const name of ["playwright", "/opt/node-tools/node_modules/playwright"])
    try {
      chromium ??= require(name).chromium;
    } catch {}
  if (!chromium) throw new Environment("Chybí Playwright");
  const path = args.browser ?? ["/opt/pw-browsers/chromium", "/usr/bin/google-chrome", "/usr/bin/chromium"].find(existsSync);
  if (!path || !existsSync(path)) throw new Environment("Chybí Chrome, zadejte --browser");
  if (!existsSync(args.zip)) throw new Environment("Chybí " + args.zip + ", spusťte python tests/package.py");
  folder = mkdtempSync(join(tmpdir(), "axo-native-"));
  const extension = join(folder, "extension");
  execFileSync("python3", ["-I", "-c", "import sys,zipfile;zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])", args.zip, extension]);
  const browserArgs = ["--enable-unsafe-extension-debugging", ...(process.getuid?.() === 0 ? ["--no-sandbox"] : [])];
  const launch = (more, ignore) =>
    chromium.launchPersistentContext(mkdtempSync(join(folder, "profile-")), {
      executablePath: path, headless: true, locale: "cs-CZ", viewport: { width: 1048, height: 900 },
      ...(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {}),
      args: [...browserArgs, ...more], ...(ignore ? { ignoreDefaultArgs: ["--disable-extensions"] } : {}),
    });
  const worker = async (id) => {
    const of = (w) => w.url().startsWith("chrome-extension://") && (!id || w.url().includes(id));
    return context.serviceWorkers().find(of) ?? (await context.waitForEvent("serviceworker", { predicate: of, timeout: 15000 }).catch(() => null));
  };
  // Branded Chrome ignores --load-extension, older builds do not know the CDP
  // command. The way that worked is part of the evidence.
  const ways = [
    ["CDP Extensions.loadUnpacked", async () => {
      context = await launch([], true);
      const cdp = await context.browser().newBrowserCDPSession();
      const { id } = await cdp.send("Extensions.loadUnpacked", { path: extension });
      return worker(id);
    }],
    ["--load-extension", async () => {
      context = await launch([`--disable-extensions-except=${extension}`, `--load-extension=${extension}`]);
      return worker();
    }],
  ];
  const failures = [];
  for (const [way, load] of ways) {
    try {
      const found = await load();
      if (found) {
        const about = await context.newPage();
        await about.goto("chrome://version");
        evidence.environment = {
          distribution: execFileSync(path, ["--version"], { encoding: "utf8" }).trim(),
          version: context.browser().version(), path, headless: true, installed: way, refused: failures,
          system: `${process.platform} ${process.arch}`, node: process.version,
        };
        await about.close();
        return found;
      }
      failures.push(`${way}: service worker se nespustil`);
    } catch (error) {
      failures.push(`${way}: ${String(error.message).split("\n")[0]}`);
    }
    await context?.close().catch(() => {});
  }
  throw new Environment("Rozšíření nešlo nainstalovat. " + failures.join("; "));
}

/** Click the icon on this tab. Returns the panel and the ID of the tab. */
async function press(worker, tab) {
  await tab.bringToFront();
  const cdp = await context.browser().newBrowserCDPSession();
  const { targetInfos } = await cdp.send("Target.getTargets", { filter: [{ type: "tab" }] });
  const target = targetInfos.find((t) => t.url === tab.url());
  if (!target) throw new Environment("Karta pro ikonu nenalezena");
  const opened = context.waitForEvent("page", { timeout: 15000 });
  opened.catch(() => {});
  try {
    await cdp.send("Extensions.triggerAction", { id: worker.url().split("/")[2], targetId: target.targetId });
  } catch (error) {
    throw new Environment("Extensions.triggerAction: " + error.message.split("\n")[0]);
  }
  const panel = await opened;
  const log = [];
  panel.on("console", (m) => log.push(m.text()));
  panel.on("pageerror", (e) => log.push(String(e)));
  await panel.waitForFunction(() => /Hotovo|Částečně|selhala/.test(document.querySelector("#status")?.textContent ?? ""), null, { timeout: 30000 });
  return { panel, log, id: Number(panel.url().split("#")[1]) };
}
/** Everything the panel can show: every tab with every detail unfolded. */
async function shown(panel) {
  return panel.evaluate(async () => {
    const wait = () => new Promise((r) => setTimeout(r, 60));
    const unfold = async () => {
      for (const d of document.querySelectorAll("details")) d.open = true;
      await wait();
    };
    let text = "";
    const count = document.querySelectorAll("nav button").length;
    for (let i = 0; i < count; i++) {
      document.querySelectorAll("nav button")[i].click();
      await unfold();
      text += document.documentElement.outerHTML + "\n" + document.body.textContent;
    }
    return { text, status: document.querySelector("#status").textContent, tabs: [...document.querySelectorAll("nav button")].map((b) => b.textContent) };
  });
}
/** The packed collect.js, run by the extension itself with its activeTab grant. */
const collect = async (worker, id) => {
  const value = await worker.evaluate(async (tabId) => (await chrome.scripting.executeScript({ target: { tabId }, files: ["collect.js"] }))[0].result, id);
  expect(value?.version === manifest.version, `Collector v ZIP má verzi ${value?.version}`);
  return value;
};

const local = {};
async function page(name, html) {
  local["/axo-native/" + name] = html;
  const tab = await context.newPage();
  await tab.goto("https://www.o2.cz/axo-native/" + name);
  return tab;
}
const doc = (body, head = "") => `<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>Video</title>${head}</head><body><main><h1>Video</h1>${body}</main></body></html>`;
const card = (inner, name = "Jantar") => `<div class="d3-tariff"><h3>${name}</h3><p>${inner}</p></div>`;
const ld = (value) => `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", ...value })}</script>`;

async function check(id, what, run) {
  const row = { id, what };
  evidence.checks.push(row);
  try {
    Object.assign(row, await run(), { result: "PASS" });
  } catch (error) {
    row.result = error instanceof Product ? "PRODUCT" : error instanceof Environment ? "ENVIRONMENT" : "TEST";
    row.error = String(error.message).split("\n")[0].slice(0, 400);
  }
  console.log(`${row.result.padEnd(11)} ${id} ${what}${row.error ? ": " + row.error : ""}`);
}

try {
  const worker = await start();
  const analyzer = await loadAnalyzer(".");
  const analyze = (snapshot) => analyzeSnapshot(analyzer, snapshot);
  evidence.package = {
    zip: args.zip, sha256: createHash("sha256").update(readFileSync(args.zip)).digest("hex"),
    ...(await worker.evaluate(() => { const m = chrome.runtime.getManifest(); return { version: m.version, permissions: m.permissions, optional: m.optional_host_permissions, granted: null }; })),
    granted: await worker.evaluate(() => chrome.permissions.getAll()),
    analyzer: analyzer.version, note: "Panel používá vlastní extension/analyze.js. Nový Analyzer běží mimo rozšíření nad snímkem ze ZIP.",
  };
  console.log(JSON.stringify({ environment: evidence.environment, package: evidence.package }, null, 1));
  await context.route("https://www.o2.cz/axo-native/**", (route) => {
    const html = local[new URL(route.request().url()).pathname];
    return html ? route.fulfill({ contentType: "text/html; charset=utf-8", body: html }) : route.abort();
  });

  await check("N0", "ZIP má jen povolená oprávnění a správnou verzi", async () => {
    expect(evidence.package.version === manifest.version, "verze " + evidence.package.version);
    expect(evidence.package.permissions.slice().sort().join() === "activeTab,scripting", "oprávnění " + evidence.package.permissions);
    expect(!evidence.package.granted.origins?.length, "trvalý přístup k webům " + evidence.package.granted.origins);
  });
  await check("N1", "01 smyšlené heslo není v panelu, v konzoli, ve snímku ani ve výsledku", async () => {
    const secret = "Tajnyxylomer", s = `Heslo je ${secret}`;
    const tab = await page("secret", doc(
      `<p>${s}</p><p>Heslo je <b>Tajny</b><i>xylomer</i></p><p>Přihlaste se heslem ${secret}.</p><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="${s}"><p title="${s}" hidden>${s}</p><a href="/osobni?token=${secret}">${s}</a>${card("317 Kč měsíčně")}<p>Heslo je povinné.</p>`,
      `<meta name="description" content="${s}">` + ld({ "@type": "Product", name: "Video Jantar", description: s, offers: { "@type": "Offer", price: "317", priceCurrency: "CZK" } })));
    const { panel, log, id } = await press(worker, tab);
    const seen = await shown(panel);
    const snapshot = await collect(worker, id);
    const report = analyze(snapshot);
    for (const [where, text] of [["panel", seen.text], ["konzole", log.join("\n")], ["snímek", JSON.stringify(snapshot)], ["Analyzer", JSON.stringify(report)]])
      expect(!/xylomer/i.test(text), "hodnota zůstala: " + where);
    // The check must be able to see something at all.
    for (const [where, text] of [["panel", seen.text], ["snímek", JSON.stringify(snapshot)]])
      expect(text.includes("Heslo je povinné") && /317/.test(text) && text.includes("⟦AXO-skryto⟧"), "chybí pozitivní kontrola: " + where);
    expect(report.visiblePrices.some((v) => v.amount === "317" && v.product.name === "Jantar"), "cena 317 Kč zmizela");
    return { panel: seen.status, tabs: seen.tabs };
  });
  await check("N2", "02 vedle přeškrtnuté ceny platí jen současná, každá částka samostatně", async () => {
    const tab = await page("prices", doc(card("<del>417 Kč</del>317 Kč měsíčně") + card('<span style="text-decoration:line-through">589</span> 489 Kč měsíčně', "Onyx")));
    const { panel, id } = await press(worker, tab);
    const seen = await shown(panel);
    const got = analyze(await collect(worker, id)).visiblePrices.map((v) => `${v.product.name} ${v.amount} ${v.current ? "platí" : "neplatí"}`).sort();
    expect(got.join("|") === "Jantar 317 platí|Jantar 417 neplatí|Onyx 489 platí|Onyx 589 neplatí", got.join("|"));
    // The words of the page may stand side by side, an amount of the panel may not.
    const amounts = [...seen.text.matchAll(/"(?:amount|raw)": "([^"]*)"/g)].map((m) => m[1].replaceAll(/\D/g, ""));
    expect(amounts.length && amounts.every((a) => ["417", "317", "589", "489"].includes(a)), "panel spojil dvě částky " + amounts);
    return { got };
  });
  const counter = (n) => doc(
    `<div class="d3-tariff"><h3>Jantar</h3><p><span class="d3-show--number number">${n}</span> televizních kanálů</p><p>317 Kč měsíčně</p></div><div style="height:1600px"></div>`,
    ld({ "@type": "Product", name: "Video Jantar", additionalProperty: [{ "@type": "PropertyValue", name: "Kanály", value: `Tarif zahrnuje ${n} televizních kanálů` }], offers: { "@type": "Offer", price: "317", priceCurrency: "CZK" } }));
  const channels = (report) => report.results.filter((r) => r.propertyKey === "channels.total" && ["PASS", "FAIL"].includes(r.status)).map((r) => r.status);
  await check("N3", "06 pauza počítadla na 58 nehlásí rozdíl, doložený konec ano, dokument i kontext se obnoví", async () => {
    const tab = await page("counter", asServed(counter(110)));
    const { id } = await press(worker, tab);
    const documents = [];
    const read = async () => {
      const snapshot = await collect(worker, id);
      documents.push(snapshot.snapshot.documentId);
      return channels(analyze(snapshot));
    };
    expect((await read()).join() === "PASS", "číslo ze serveru");
    await tab.bringToFront();
    await tab.evaluate(() => { window.pauseAt = 58; runCounters(); document.querySelector(".number").scrollIntoView(); });
    await tab.waitForFunction(() => document.querySelector(".number").textContent === "58");
    await tab.waitForTimeout(700);
    const paused = await read();
    expect((await tab.textContent(".number")) === "58", "test nezachytil pauzu");
    expect(!paused.length, "při pauze rozhodl " + paused);
    await tab.waitForFunction(() => document.querySelector(".number").textContent === "110");
    await tab.waitForTimeout(300);
    const [first, second] = [await read(), await read()];
    expect(first.join() === "PASS" && second.join() === "PASS", `po konci ${first} a ${second}`);
    // A new document starts from nothing: no proof survives a reload.
    local["/axo-native/counter"] = counter(58).replace("Tarif zahrnuje 58", "Tarif zahrnuje 110");
    await tab.reload();
    const again = await press(worker, tab);
    const fresh = await collect(worker, again.id);
    expect(fresh.snapshot.documentId !== documents[0], "nový dokument má staré ID");
    expect(!channels(analyze(fresh)).length, "důkaz přežil načtení nového dokumentu");
    return { paused, after: first };
  });
  for (const address of addresses)
    await check("N4", address, async () => {
      if (!isPublicUrl(address)) throw new Environment("není veřejná adresa www.o2.cz");
      const tab = await context.newPage();
      const response = await tab.goto(address, { waitUntil: "load", timeout: 60000 }).catch((e) => { throw new Environment(e.message.split("\n")[0]); });
      if (!response?.ok()) throw new Environment("HTTP " + response?.status());
      await tab.waitForTimeout(4000);
      const { panel, id } = await press(worker, tab);
      const seen = await shown(panel);
      expect(/Hotovo/.test(seen.status), seen.status);
      const snapshot = await collect(worker, id);
      expect(!snapshot.errors.length, "chyby sběru " + JSON.stringify(snapshot.errors));
      const { visiblePrices, priceSummary } = analyze(snapshot);
      return { url: tab.url(), tabs: seen.tabs, current: visiblePrices.filter((v) => v.current).map((v) => `${v.product.name} ${v.variant.text ?? ""} ${v.amount}`), priceSummary };
    });
} catch (error) {
  evidence.stopped = String(error.message);
  evidence.checks.push({ id: "start", result: error instanceof Environment ? "ENVIRONMENT" : "TEST", error: evidence.stopped });
  console.log((error instanceof Environment ? "ENVIRONMENT " : "TEST ") + error.message);
} finally {
  await context?.close().catch(() => {});
  if (folder) rmSync(folder, { recursive: true, force: true });
}
const has = (result) => evidence.checks.some((c) => c.result === result);
evidence.code = has("PRODUCT") ? 1 : has("TEST") ? 2 : has("ENVIRONMENT") ? 3 : 0;
if (args.out) writeFileSync(args.out, JSON.stringify(evidence, null, 1) + "\n");
console.log("kód", evidence.code);
process.exit(evidence.code);
