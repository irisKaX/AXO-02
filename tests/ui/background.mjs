// A real Chrome driven through its own pipe, for what the test tool cannot do: hide a tab.
// Playwright emulates the focus of every page, so a tab behind another one still says "visible"
// and its timers and frames go on. Here Chrome itself hides the tab and shows it again.
import { spawn } from "node:child_process";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { lead, serve } from "../issue20/server.mjs";

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launchPlain({ from, browser } = {}) {
  const path = browser ?? process.env.AXO_CHROMIUM ?? ["/opt/pw-browsers/chromium", "/usr/bin/google-chrome"].find(existsSync);
  const folder = mkdtempSync(join(tmpdir(), "axo-hide-")), extension = join(folder, "extension");
  if (from.endsWith(".zip")) execFileSync("python3", ["-I", "-c", "import sys,zipfile;zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])", from, extension]);
  else cpSync(from, extension, { recursive: true });
  const pages = {};
  // A page that asks for this address waits with its whole thread until the test lets it go.
  let gate = null;
  const server = await serve(async ({ path }) => path === "/axo-ui/podrzet" ? (await gate?.open, { body: "ok", headers: { "cache-control": "no-store" } }) : (pages[path] ? { body: pages[path], headers: { "cache-control": "no-store" } } : null));
  const chrome = spawn(path, ["--headless=new", "--user-data-dir=" + join(folder, "profile"), "--remote-debugging-pipe", "--enable-unsafe-extension-debugging", "--no-first-run", "--no-default-browser-check", "--disable-background-networking", "--disable-default-apps", "--password-store=basic", "--window-size=1440,900", ...(process.getuid?.() === 0 ? ["--no-sandbox"] : []), ...lead(server.port), "about:blank"], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
  const waiting = new Map();
  let seq = 0, rest = "";
  chrome.stdio[4].setEncoding("utf8").on("data", (data) => {
    const parts = (rest + data).split("\0");
    rest = parts.pop();
    for (const part of parts) {
      const { id, result, error } = JSON.parse(part), w = waiting.get(id);
      if (!w) continue;
      waiting.delete(id);
      clearTimeout(w.timer);
      error ? w.fail(new Error(error.message)) : w.done(result);
    }
  });
  const send = (method, params = {}, sessionId) => new Promise((done, fail) => {
    const id = ++seq, timer = setTimeout(() => { waiting.delete(id); fail(new Error("bez odpovědi: " + method)); }, 30000);
    waiting.set(id, { done, fail, timer });
    chrome.stdio[3].write(JSON.stringify({ id, method, params, ...(sessionId && { sessionId }) }) + "\0");
  });
  const until = async (read, text, ms = 20000) => {
    for (const end = Date.now() + ms; ; await pause(40)) {
      const value = await read();
      if (value) return value;
      if (Date.now() > end) throw new Error("nedočkal jsem se: " + text);
    }
  };
  async function attach(targetId) {
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    const evaluate = async (fn, data) => {
      const answer = await send("Runtime.evaluate", { expression: `(${fn})(${JSON.stringify(data)})`, returnByValue: true, awaitPromise: true }, sessionId);
      if (answer.exceptionDetails) throw new Error(answer.exceptionDetails.exception?.description ?? answer.exceptionDetails.text);
      return answer.result.value;
    };
    return { targetId, evaluate, show: () => send("Target.activateTarget", { targetId }), close: () => send("Target.closeTarget", { targetId }) };
  }
  await pause(500);
  const { id } = await send("Extensions.loadUnpacked", { path: extension });
  return {
    until,
    /** Keep the page busy: every second of it is a second without an answer. `free()` ends it. */
    async hold(tab) {
      let free;
      gate = { open: new Promise((r) => (free = r)) };
      const began = await tab.evaluate(() => {
        setTimeout(() => { const x = new XMLHttpRequest(); x.open("GET", "/axo-ui/podrzet", false); x.send(); window.freeAt = Date.now(); });
        return Date.now();
      });
      return { began, free };
    },
    version: (await send("Browser.getVersion")).product,
    async page(name, html) {
      pages["/axo-ui/" + name] = html;
      const url = "https://www.o2.cz/axo-ui/" + name;
      const tab = await attach((await send("Target.createTarget", { url })).targetId);
      await until(() => tab.evaluate((u) => location.href === u && document.readyState === "complete", url), "stránka " + name);
      return { ...tab, url };
    },
    async icon(tab) {
      const own = await until(async () => (await send("Target.getTargets", { filter: [{ type: "tab" }] })).targetInfos.find((t) => t.url === tab.url), "karta pro ikonu");
      const before = new Set((await send("Target.getTargets")).targetInfos.map((t) => t.targetId));
      const opened = async () => (await send("Target.getTargets")).targetInfos.find((t) => !before.has(t.targetId) && t.type === "page" && t.url.startsWith(`chrome-extension://${id}/`));
      const click = () => send("Extensions.triggerAction", { id, targetId: own.targetId });
      await click();
      // The first click after the installation is now and then not delivered, see chrome.mjs.
      const target = await until(opened, "aplikace", 6000).catch(async () => { await click(); return until(opened, "aplikace po druhém kliknutí"); });
      const panel = await attach(target.targetId);
      await until(() => panel.evaluate(() => !!document.querySelector("#board")?.dataset.phase), "aplikace je připravená");
      return panel;
    },
    async close() {
      const gone = chrome.exitCode === null ? once(chrome, "exit") : null;
      await send("Browser.close").catch(() => chrome.kill());
      await gone;
      await server.close();
      rmSync(folder, { recursive: true, force: true, maxRetries: 3 });
    },
  };
}
