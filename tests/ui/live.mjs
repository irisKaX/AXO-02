// The real www.o2.cz in the package that is handed over, several pages at once.
//   node tests/ui/live.mjs --from <zip> [--widths 1440,390] [--browser <path>] [--shots <folder>] [--out <json>]
// Needs access to the web, results change with it. The reference is the page itself, read beside AXO.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { launch, phase, sha } from "./chrome.mjs";

const arg = (name) => (process.argv.includes("--" + name) ? process.argv[process.argv.indexOf("--" + name) + 1] : undefined);
const from = arg("from"), shots = arg("shots");
if (shots) mkdirSync(shots, { recursive: true });
const PAGES = [
  ["oneplay", "https://www.o2.cz/osobni/oneplay"], ["hbo-max", "https://www.o2.cz/osobni/oneplay/hbo-a-max"],
  ["mobilni-tarify", "https://www.o2.cz/osobni/volani/mobilni-tarify"], ["internet", "https://www.o2.cz/osobni/internet"],
];
// The width of the page that is read. AXO itself stays a window for a computer.
const widths = (arg("widths") ?? "1440,390").split(",").map(Number);
async function walk([name, url, width]) {
  const c = await launch({ live: true, from, browser: arg("browser") });
  const text = (p, q) => p.evaluate((s) => document.querySelector(s)?.innerText.replace(/\s+/g, " ") ?? "", q);
  try {
    const tab = await c.context.newPage();
    await tab.setViewportSize({ width, height: width < 600 ? 844 : 900 });
    const reply = await tab.goto(url, { waitUntil: "load", timeout: 60000 });
    await tab.waitForTimeout(3000);
    const p = await c.icon(tab);
    const cdp = await c.context.newCDPSession(p);
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: shots ? 2 : 1, mobile: false });
    const shot = async (n) => { if (shots) { await p.mouse.move(700, 899); await p.waitForTimeout(400); await p.screenshot({ path: `${shots}/${name}-${width}-${n}.png` }); } };
    const began = Date.now();
    await p.click("#scan-action");
    // A page that is still moving may leave the first result behind. That is said, and a new scan is asked for.
    await phase(p, "ready", "old", "unsure");
    const scanMs = Date.now() - began;
    const first = await p.evaluate(() => document.querySelector("#board").dataset.phase);
    await shot("1-plocha");
    await p.click(".nav-item[data-view-to=inspector]");
    if (first === "old") { await p.click("[data-key=again]"); await phase(p, "ready"); }
    await shot("2-prehled");
    const before = Number(await p.evaluate(() => document.querySelector("#board").dataset.request));
    const head = await text(p, ".content-head"), prices = await text(p, "[data-card=prices]");
    await p.click("[data-card=metadata]");
    const title = await p.evaluate(() => document.querySelector(".fold.open .value")?.textContent);
    await p.click("#detail-close");
    await p.click("[data-card=prices]");
    await shot("3-ceny");
    const found = await p.evaluate(() => [...document.querySelectorAll("#detail .fold-head")].map((b) => [b.querySelector("b").innerText, b.querySelector("small").innerText]));
    // The reference: the text that Chrome draws on the page, without AXO.
    const drawn = (await tab.evaluate(() => document.body.innerText)).replace(/\s+/g, " ");
    const missing = found.filter(([, s]) => !drawn.includes(s.split("·")[0].replace(/\s+/g, " ").trim().match(/^[\d ,]+Kč/)?.[0] ?? "?"));
    await p.click("#detail-close");
    await p.click(".nav-item[data-view-to=home]"); await p.click("#scan-action");
    const back = Number(await p.evaluate(() => document.querySelector("#board").dataset.request));
    await p.click("#refresh"); await phase(p, "ready", "old", "unsure");
    const again = Number(await p.evaluate(() => document.querySelector("#board").dataset.request));
    return { name, width, url, status: reply.status(), at: new Date().toISOString(), scanMs, firstResult: first, head, prices, found, amountsNotDrawn: missing, titleMatches: title === (await tab.title()).trim(), returnWithoutScan: back === before, refreshIsNewScan: again === back + 1, repeatedClicks: c.lost.length, log: c.log, environment: c.environment };
  } catch (e) { return { name, width, url, error: e.message }; } finally { await c.close().catch(() => {}); }
}
const results = [];
for (const width of widths) results.push(...(await Promise.all(PAGES.map(([name, url]) => walk([name, url, width])))));
for (const r of results) console.log(r.name, r.width, r.error ?? [r.status, r.firstResult, r.scanMs + " ms", r.prices, "nevykreslené částky " + r.amountsNotDrawn.length, "Title " + r.titleMatches, "návrat bez skenu " + r.returnWithoutScan, "obnova " + r.refreshIsNewScan, "konzole " + r.log.length].join(" · "));
if (arg("out")) writeFileSync(arg("out"), JSON.stringify({ from, sha256: sha(readFileSync(from)), when: new Date().toISOString(), note: "Skutečný web www.o2.cz. Část cizích serverů (měření, souhlas s cookies) je v tomhle prostředí blokovaná.", results }, null, 1) + "\n");
process.exitCode = results.some((r) => r.error || !r.titleMatches || !r.returnWithoutScan || !r.refreshIsNewScan || r.amountsNotDrawn.length || r.log.length) ? 1 : 0;
