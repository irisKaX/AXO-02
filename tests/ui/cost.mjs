// What the repeated check costs the page that is watched, and how late a change is seen.
//   node tests/ui/cost.mjs --from <zip|folder> [--browser <path>] [--out <json>] <address> …
// The time of the main thread of the page comes from Chrome itself (Performance.getMetrics), ten seconds
// without a result beside it and ten seconds with the overview open.
import { writeFileSync } from "node:fs";
import { launch, phase } from "./chrome.mjs";

const args = process.argv.slice(2), take = (name) => { const i = args.indexOf("--" + name); return i < 0 ? undefined : args.splice(i, 2)[1]; };
const from = take("from"), browser = take("browser"), out = take("out");
const WINDOW = 10000;
const measure = async (url) => {
  const c = await launch({ live: true, from, browser });
  try {
    const tab = await c.context.newPage();
    await tab.goto(url, { waitUntil: "load", timeout: 60000 });
    await tab.waitForTimeout(3000);
    const p = await c.icon(tab);
    const cdp = await c.context.newCDPSession(tab);
    await cdp.send("Performance.enable");
    const busy = async () => {
      const read = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
      const a = await read(); await tab.waitForTimeout(WINDOW); const b = await read();
      return Math.round(((b.TaskDuration - a.TaskDuration) / (b.Timestamp - a.Timestamp)) * 1000) / 10;
    };
    const quiet = await busy();
    const began = Date.now();
    await p.click("#scan-action"); await phase(p, "ready", "old", "unsure", "checking");
    const scanMs = Date.now() - began;
    await p.click(".nav-item[data-view-to=inspector]");
    const watched = await busy();
    const state = await p.evaluate(() => document.querySelector("#board").dataset.phase);
    // The first paragraph disappears by a rule of a style sheet only.
    const changed = Date.now();
    let delayMs = null;
    if (state === "ready") {
      await tab.evaluate(() => { const s = new CSSStyleSheet(); document.adoptedStyleSheets = [...document.adoptedStyleSheets, s]; s.insertRule("h1,h2,h3,strong{visibility:hidden!important}", 0); });
      await phase(p, "old");
      delayMs = Date.now() - changed;
    }
    return { url, scanMs, mainThreadPercentWithout: quiet, mainThreadPercentWatched: watched, stateAfter: state, styleOnlyChangeSeenAfterMs: delayMs, environment: c.environment };
  } catch (e) { return { url, error: e.message }; } finally { await c.close(); }
};
const rows = [];
for (const url of args) rows.push(await measure(url)); // one after another, they would slow each other down
console.log(JSON.stringify(rows, null, 1));
if (out) writeFileSync(out, JSON.stringify({ from, when: new Date().toISOString(), rows }, null, 1) + "\n");
