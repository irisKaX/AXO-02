// How long the path from the icon to the result takes and what stays in memory:
// the distributed extension/ and the new extension-core/ side by side, on the six
// inputs and under the conditions of tests/issue16 (1048×900, 3 cold starts in new
// profiles, 10 refreshes in the first one, forced garbage collection before memory).
//   node tests/issue17/perf.mjs --out file.json [--local] [--before folder] [--only Alfa,Sigma]
// --before: compare extension-core/ with an earlier build of the new core instead.
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { cpus, tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import * as pages from "./perf-pages.mjs";
import { png } from "../inspector/pages.mjs";

const { values: args } = parseArgs({ options: { out: { type: "string" }, local: { type: "boolean", default: false }, before: { type: "string" }, only: { type: "string" } } });
const require = createRequire(import.meta.url);
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const median = (x) => { const s = [...x].sort((a, b) => a - b), n = s.length; return n ? Math.round(((s[(n - 1) >> 1] + s[n >> 1]) / 2) * 10) / 10 : null; };
const stat = (x) => ({ n: x.length, median: median(x), min: Math.round(Math.min(...x) * 10) / 10, max: Math.round(Math.max(...x) * 10) / 10 });
const KINDS = {
  old: { folder: "extension", done: () => /Hotovo|Částečně|selhala/.test(document.querySelector("#status")?.textContent ?? ""), button: "#reload" },
  new: { folder: "extension-core", done: () => ["done", "partial"].includes(document.body?.dataset.status) && document.body.dataset.display === "current", button: "#refresh" },
};
if (args.before) KINDS.old = { ...KINDS.new, folder: args.before };
const local = { [pages.pathFor("a")]: pages.html(pages.targets.a), [pages.pathFor("heavy")]: pages.html(pages.targets.heavy, 90) };
const inputs = [["Alfa", pages.pathFor("a")], ["Sigma", pages.pathFor("heavy")], ...(args.local ? [] : ["Oneplay", "Mobilní tarify", "Office 365", "Smart TV"].map((n, i) => [n, pages.live[i]]))].filter(([name]) => !args.only || args.only.split(",").includes(name));

async function session(kind, url) {
  const dir = mkdtempSync(join(tmpdir(), "axo-perf-"));
  const extension = join(dir, "extension");
  cpSync(KINDS[kind].folder, extension, { recursive: true });
  const context = await chromium.launchPersistentContext(join(dir, "profile"), {
    executablePath: "/opt/pw-browsers/chromium", headless: true, locale: "cs-CZ", viewport: { width: 1048, height: 900 },
    ...(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {}),
    args: ["--enable-unsafe-extension-debugging", "--no-sandbox"], ignoreDefaultArgs: ["--disable-extensions"],
  });
  const cdp = await context.browser().newBrowserCDPSession();
  const { id } = await cdp.send("Extensions.loadUnpacked", { path: extension });
  await context.route("https://www.o2.cz/axo-local/**", (r) => r.fulfill({ contentType: "image/png", body: png }));
  for (const [at, html] of Object.entries(local)) await context.route(at, (r) => r.fulfill({ contentType: "text/html; charset=utf-8", body: html }));
  const tab = await context.newPage();
  const response = await tab.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  if (!response.ok()) throw new Error("HTTP " + response.status() + " " + url);
  await tab.waitForTimeout(2000);
  const { targetInfos } = await cdp.send("Target.getTargets", { filter: [{ type: "tab" }] });
  const targetId = targetInfos.find((t) => t.url === tab.url()).targetId;
  const opened = context.waitForEvent("page");
  const t = performance.now();
  await cdp.send("Extensions.triggerAction", { id, targetId });
  const panel = await opened;
  await panel.waitForFunction(KINDS[kind].done, null, { polling: 10, timeout: 45000 });
  const first = performance.now() - t;
  return { context, tab, panel, first, close: async () => { await context.close(); rmSync(dir, { recursive: true, force: true }); } };
}
/** Clicks refresh in the panel, times it there. `first`: the data are drawn, `full`: confirmed as current. */
const refresh = (panel, which, kind = args.before ? "new" : which) =>
  panel.evaluate(
    ([kind, button]) =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("refresh")), 45000);
        const scripting = chrome.scripting;
        const original = scripting.executeScript;
        let returned = null, drawn = null;
        scripting.executeScript = (...a) => original.apply(scripting, a).then((r) => { returned ??= performance.now(); return r; });
        const status = document.querySelector("#status");
        const observer = new MutationObserver(() => {
          const now = performance.now();
          const ready = kind === "old" ? /Hotovo|Částečně/.test(status.textContent) : ["done", "partial"].includes(document.body.dataset.status);
          if (!ready) return;
          drawn ??= now;
          if (kind === "new" && document.body.dataset.display !== "current") return;
          clearTimeout(timer);
          observer.disconnect();
          scripting.executeScript = original;
          resolve({ collectAndReturn: returned === null ? null : returned - t, first: drawn - t, full: now - t });
        });
        observer.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true });
        const t = performance.now();
        document.querySelector(button).click();
      }),
    [kind, KINDS[which].button],
  );
async function heap(context, page) {
  const c = await context.newCDPSession(page);
  for (let i = 0; i < 3; i++) await c.send("HeapProfiler.collectGarbage");
  const { usedSize } = await c.send("Runtime.getHeapUsage");
  const { nodes, documents, jsEventListeners } = await c.send("Memory.getDOMCounters");
  await c.detach();
  return { kib: Math.round(usedSize / 1024), nodes, documents, listeners: jsEventListeners };
}

const out = { system: `${process.platform} ${process.arch}, ${cpus().length} CPU, Node ${process.version}`, inputs: {} };
for (const [name, url] of inputs) {
  const row = (out.inputs[name] = { url });
  for (const kind of ["old", "new"]) {
    const firsts = [], runs = [];
    let memory, stale;
    for (let cold = 0; cold < 3; cold++) {
      const s = await session(kind, url);
      firsts.push(s.first);
      out.chrome ??= s.context.browser().version();
      if (!cold) {
        const before = await heap(s.context, s.panel);
        for (let i = 0; i < 10; i++) runs.push(await refresh(s.panel, kind));
        const after = await heap(s.context, s.panel);
        for (let i = 0; i < 10; i++) await refresh(s.panel, kind);
        memory = { opened: before, after10: after, after20: await heap(s.context, s.panel), source: await heap(s.context, s.tab) };
        if (kind === "new") {
          // The cost of the watch on the source page, and how soon a change is known.
          const look = await s.panel.evaluate(async () => {
            const tabId = Number(location.hash.slice(1));
            const time = async (o) => { const t = performance.now(); await chrome.scripting.executeScript({ target: { tabId }, ...o }); return performance.now() - t; };
            const rows = [];
            for (let i = 0; i < 10; i++) rows.push((await time({ files: ["watch.js"] })) - (await time({ func: () => 1 })));
            return rows;
          });
          await refresh(s.panel, kind);
          await s.tab.waitForTimeout(1500);
          const seen = s.panel.evaluate(() => new Promise((r) => { const o = new MutationObserver(() => document.body.dataset.status === "stale" && (o.disconnect(), r(Date.now()))); o.observe(document.body, { attributes: true }); setTimeout(() => r(null), 10000); }));
          await s.tab.waitForTimeout(100);
          const at = await s.tab.evaluate(() => { document.querySelector("h1,h2").textContent = "Změna"; return Date.now(); });
          const got = await seen;
          stale = { baselineMs: stat(look), changeToStaleMs: got && got - at };
        }
      }
      await s.close();
    }
    row[kind] = { clickToResult: stat(firsts), collectAndReturn: runs[0].collectAndReturn === null ? null : stat(runs.map((r) => r.collectAndReturn)), refreshToData: stat(runs.map((r) => r.first)), refreshToConfirmed: stat(runs.map((r) => r.full)), memory, ...(stale ? { watch: stale } : {}) };
    console.log(name, kind, JSON.stringify(row[kind]));
  }
}
if (args.out) writeFileSync(args.out, JSON.stringify(out, null, 1) + "\n");
