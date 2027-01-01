// A real Chrome with the extension: the icon, the activeTab grant, the service worker and
// the page of the application. Same way as tests/native/core.mjs, for more than one file.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { png } from "../inspector/pages.mjs";
import { lead, serve as https } from "../issue20/server.mjs";

export const sha = (data) => createHash("sha256").update(data).digest("hex");
const filesIn = (root, at = root) => readdirSync(at, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? filesIn(root, join(at, f.name)) : [relative(root, join(at, f.name))])).sort();

export async function launch({ from = "extension-ui", browser, viewport = { width: 1440, height: 900 }, headless = true, live = false } = {}) {
  const require = createRequire(import.meta.url);
  let chromium;
  for (const name of ["playwright", "/opt/node-tools/node_modules/playwright"])
    try {
      chromium ??= require(name).chromium;
    } catch {}
  if (!chromium) throw new Error("Chybí Playwright");
  const path = browser ?? process.env.AXO_CHROMIUM ?? ["/opt/pw-browsers/chromium", "/usr/bin/google-chrome"].find(existsSync);
  const folder = mkdtempSync(join(tmpdir(), "axo-ui-"));
  const extension = join(folder, "extension");
  // The package is tried unpacked from the very ZIP that is handed over.
  if (from.endsWith(".zip")) execFileSync("python3", ["-I", "-c", "import sys,zipfile;zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])", from, extension]);
  else cpSync(from, extension, { recursive: true });
  // Made-up pages come from a local HTTPS server under the name www.o2.cz. A route of the test tool
  // does not see the first request of a tab that the extension itself opens (U11, finding of #30).
  const pages = {};
  const server = live ? null : await https(({ path }) => {
    if (path.endsWith(".png")) return { body: png, headers: { "content-type": "image/png" } };
    return pages[path] ? { body: pages[path], headers: { "cache-control": "no-store" } } : null;
  });
  const context = await chromium.launchPersistentContext(join(folder, "profile"), {
    executablePath: path, headless, locale: "cs-CZ", timezoneId: "Europe/Prague", viewport,
    ...(live && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {}),
    args: ["--enable-unsafe-extension-debugging", ...(process.getuid?.() === 0 ? ["--no-sandbox"] : []), ...(server ? lead(server.port) : [])],
    ignoreDefaultArgs: ["--disable-extensions"],
  });
  const cdp = await context.browser().newBrowserCDPSession();
  const { id } = await cdp.send("Extensions.loadUnpacked", { path: extension });
  const log = [], lost = [];

  /** A made-up page on the address of O2. */
  async function page(name, html, origin = "https://www.o2.cz") {
    pages["/axo-ui/" + name] = html;
    const tab = await context.newPage();
    await tab.goto(`${origin}/axo-ui/${name}`);
    return tab;
  }
  async function targets() {
    const { targetInfos } = await cdp.send("Target.getTargets", { filter: [{ type: "tab" }] });
    return targetInfos;
  }
  /** Click the icon on this tab. Returns the page of AXO that Chrome opened, or the one given. */
  async function icon(tab, reused) {
    await tab.bringToFront();
    // Two tabs may show the same address. The one in front is asked by its own target.
    const own = await context.newCDPSession(tab);
    const { targetInfo } = await own.send("Target.getTargetInfo");
    await own.detach();
    const same = (await targets()).filter((t) => t.url === tab.url());
    let target = same[0];
    if (same.length > 1) for (const t of same) {
      const s = await cdp.send("Target.attachToTarget", { targetId: t.targetId, flatten: false });
      const inside = new Promise((done) => {
        const listen = (m) => m.sessionId === s.sessionId && (cdp.off("Target.receivedMessageFromTarget", listen), done(JSON.parse(m.message)));
        cdp.on("Target.receivedMessageFromTarget", listen);
      });
      await cdp.send("Target.sendMessageToTarget", { sessionId: s.sessionId, message: JSON.stringify({ id: 1, method: "Target.getTargets", params: {} }) });
      const answer = await Promise.race([inside, new Promise((r) => setTimeout(r, 1000))]);
      await cdp.send("Target.detachFromTarget", { sessionId: s.sessionId }).catch(() => {});
      if (answer?.result?.targetInfos?.some((i) => i.targetId === targetInfo.targetId)) target = t;
    }
    if (!target) throw new Error("Karta pro ikonu nenalezena: " + tab.url());
    const opened = reused ? null : context.waitForEvent("page", { timeout: 15000 });
    opened?.catch(() => {});
    await cdp.send("Extensions.triggerAction", { id, targetId: target.targetId });
    if (reused) return reused;
    // Right after the installation Google Chrome grants the access in about one of a hundred cases and
    // never tells the worker about the click (measured in #29: the worker runs, its listener is not called).
    // A person clicks again. So does the test, and it writes the repetition into its result.
    const first = await Promise.race([opened.then(() => true, () => true), new Promise((r) => setTimeout(r, 6000, false))]);
    if (!first) { lost.push(tab.url()); await cdp.send("Extensions.triggerAction", { id, targetId: target.targetId }); }
    const panel = await opened;
    watch(panel);
    await panel.waitForFunction(() => document.querySelector("#board")?.dataset.phase, null, { timeout: 15000 });
    return panel;
  }
  function watch(panel) {
    panel.on("console", (m) => m.type() === "error" && log.push(m.text()));
    panel.on("pageerror", (e) => log.push("pageerror " + e));
  }
  return {
    context, id, log, lost, pages, page, icon, watch, cdp,
    files: Object.fromEntries(filesIn(extension).map((f) => [f, sha(readFileSync(join(extension, f)))])),
    environment: { browser: execFileSync(path, ["--version"], { encoding: "utf8" }).trim(), headless, system: `${process.platform} ${process.arch}`, node: process.version },
    async close() {
      await context.close();
      await server?.close();
      rmSync(folder, { recursive: true, force: true });
    },
  };
}
export const phase = (panel, ...names) =>
  panel.waitForFunction((n) => n.includes(document.querySelector("#board").dataset.phase), names, { timeout: 45000 })
    .catch(async () => { throw new Error(`čekal ${names}, je ${await panel.evaluate(() => JSON.stringify({ ...document.querySelector("#board").dataset }))}`); });
