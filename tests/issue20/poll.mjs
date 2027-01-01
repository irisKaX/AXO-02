// What the regular question of an open panel costs the source page (#25): the time of
// one look in the page, and how often it comes. Two builds side by side.
//   node tests/issue20/poll.mjs --before folder [--out file.json] address …
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";

const { values: args, positionals } = parseArgs({ allowPositionals: true, options: { before: { type: "string" }, out: { type: "string" } } });
const { chromium } = createRequire(import.meta.url)("/opt/node-tools/node_modules/playwright");
const round = (x) => Math.round(x * 10) / 10;
const median = (x) => round([...x].sort((a, b) => a - b)[x.length >> 1]);
const rows = [];
for (const url of positionals)
  for (const [build, folder] of [["before", args.before], ["now", "extension-core"]]) {
    const dir = mkdtempSync(join(tmpdir(), "axo-poll-"));
    cpSync(folder, join(dir, "extension"), { recursive: true });
    const context = await chromium.launchPersistentContext(join(dir, "profile"), {
      executablePath: "/opt/pw-browsers/chromium", headless: true, locale: "cs-CZ", viewport: { width: 1048, height: 900 },
      ...(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {}),
      args: ["--enable-unsafe-extension-debugging", "--no-sandbox"], ignoreDefaultArgs: ["--disable-extensions"],
    });
    const cdp = await context.browser().newBrowserCDPSession();
    const { id } = await cdp.send("Extensions.loadUnpacked", { path: join(dir, "extension") });
    const tab = await context.newPage();
    await tab.goto(url, { waitUntil: "load", timeout: 60000 });
    await tab.waitForTimeout(4000);
    const { targetInfos } = await cdp.send("Target.getTargets", { filter: [{ type: "tab" }] });
    const opened = context.waitForEvent("page");
    await cdp.send("Extensions.triggerAction", { id, targetId: targetInfos.find((t) => t.url === tab.url()).targetId });
    const panel = await opened;
    await panel.waitForFunction(() => document.body?.dataset.display === "current", null, { timeout: 45000 });
    // The panel's next connection is the one that is listened to.
    await panel.evaluate(() => {
      globalThis.heard = [];
      const connect = chrome.tabs.connect.bind(chrome.tabs);
      chrome.tabs.connect = (...a) => {
        const port = connect(...a);
        port.onMessage.addListener((m) => m.type === "same" && heard.push([performance.now(), m.cost]));
        return port;
      };
      document.querySelector("#refresh").click();
    });
    await panel.waitForTimeout(12000);
    const heard = await panel.evaluate(() => globalThis.heard);
    const gaps = heard.slice(1).map(([t], i) => t - heard[i][0]);
    rows.push({ page: new URL(url).pathname, build, elements: await tab.evaluate(() => document.querySelectorAll("*").length), answers: heard.length, costMs: { median: median(heard.map((h) => h[1])), max: round(Math.max(...heard.map((h) => h[1]))) }, everyMs: median(gaps) });
    console.log(JSON.stringify(rows.at(-1)));
    await context.close();
    rmSync(dir, { recursive: true, force: true });
  }
if (args.out) writeFileSync(args.out, JSON.stringify({ browser: "Chromium 159 bez okna", rows }, null, 1) + "\n");
