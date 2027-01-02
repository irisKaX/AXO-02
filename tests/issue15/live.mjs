// The 90 addresses of the review #15 on a desktop and a mobile width, before and
// after the page settled and with opened answers. Both Analyzers read the same
// snapshots. There is no reference for these pages: the output lists every
// verdict that differs and every mismatch, to be checked against the page.
//   node tests/issue15/live.mjs --snapshots dir [--capture] [--before git:4bf61ec] [--after .] [--out file.json]
// Exit: 0 compared, 3 a page could not be read (BLOCKED).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { gunzipSync, gzipSync } from "node:zlib";
import { VIEWPORTS, collect, isPublicUrl, launch, openPage, settle } from "../reference/lib/browser.mjs";
import { analyzeSnapshot, describe, loadAnalyzer, loadCollector } from "../reference/lib/candidate.mjs";

const { values: args } = parseArgs({
  options: {
    snapshots: { type: "string" },
    capture: { type: "boolean", default: false },
    before: { type: "string", default: "git:4bf61ec95c6703c196c6c09b51f3033940fc4e41" },
    after: { type: "string", default: "." },
    out: { type: "string" },
  },
});
const { urls } = JSON.parse(readFileSync(new URL("urls.json", import.meta.url), "utf8"));
const STATES = ["initial", "settled", "faq-open"];
const nameOf = (url) => new URL(url).pathname.replace(/^\/|\/$/g, "").replaceAll("/", "_");
const file = (url, view, state) => `${args.snapshots}/${nameOf(url)}.${view}.${state}.json.gz`;
const blocked = [];

if (args.capture) {
  mkdirSync(args.snapshots, { recursive: true });
  const { script } = await loadCollector(".");
  const browser = await launch();
  const jobs = urls.flatMap((url) => Object.keys(VIEWPORTS).map((view) => [url, view])).filter(([u, v]) => !existsSync(file(u, v, "faq-open")));
  const visit = async (url, view) => {
    const { page, context } = await openPage(browser, view);
    try {
      if (!isPublicUrl(url)) throw new Error("Adresa není veřejná stránka www.o2.cz");
      const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
      if (!response?.ok()) throw new Error("HTTP " + response?.status());
      await page.waitForTimeout(1500);
      const styled = await page.evaluate(() => [document.styleSheets.length, document.body.innerText.length]);
      if (!styled[0] || styled[1] < 300) throw new Error("Stránka se nevykreslila");
      for (const state of STATES) {
        if (state === "settled") await settle(page);
        if (state === "faq-open") {
          await page.evaluate(() => {
            for (const q of document.querySelectorAll(".d3-faq__question")) {
              const button = q.querySelector(".d3-faq__question__inner, button, [aria-expanded]");
              if (button && !button.closest("a[href]")) button.click();
            }
          });
          await page.waitForTimeout(700);
        }
        writeFileSync(file(url, view, state), gzipSync(JSON.stringify(await collect(page, script))));
      }
    } finally {
      await context.close();
    }
  };
  const work = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      let error;
      for (let i = 0; i < 2; i++) {
        error = await visit(...job).then(() => null, (e) => String(e.message).split("\n")[0].slice(0, 160));
        if (!error) break;
      }
      if (error) console.error("BLOCKED", ...job, error);
    }
  };
  await Promise.all([work(), work(), work()]);
  await browser.close();
}

const versions = [await loadAnalyzer(args.before), await loadAnalyzer(args.after)];
const totals = [{}, {}];
const changes = new Map(),
  mismatches = new Map();
const facts = (report) =>
  new Map(
    report.visiblePrices
      .filter((v) => v.current)
      .flatMap((v) =>
        ["structured", "faq"].map((source) => {
          const list = v.comparisons.filter((c) => (c.field ?? "price") === "price" && c.source === source);
          const decided = list.filter((c) => ["PASS", "FAIL"].includes(c.status));
          const said = decided.length
            ? [...new Set(decided.map((c) => c.status + (c.status === "FAIL" ? ` ${c.declared}` : "")))].sort().join("+")
            : [...new Set(list.map((c) => c.reasonCode))].join(",") || "-";
          return [`${v.sourceId} ${source}`, { said, what: `${v.product.name} | ${v.variant.text ?? ""} | ${v.amount} ${v.currency}`, source }];
        }),
      ),
  );
const kind = (said) => (/^PASS$/.test(said) ? "shoda" : /FAIL/.test(said) ? "rozdíl" : said === "-" ? "bez zdroje" : "neověřeno");
let snapshots = 0;
for (const url of urls)
  for (const view of Object.keys(VIEWPORTS))
    for (const state of STATES) {
      if (!existsSync(file(url, view, state))) {
        blocked.push([url, view, state]);
        continue;
      }
      snapshots++;
      const snapshot = JSON.parse(gunzipSync(readFileSync(file(url, view, state))));
      const [a, b] = versions.map((v) => facts(analyzeSnapshot(v, snapshot)));
      for (const [i, m] of [a, b].entries())
        for (const { said, source } of m.values()) {
          const key = `${source} ${kind(said)}`;
          totals[i][key] = (totals[i][key] ?? 0) + 1;
        }
      const note = (map, key) => map.set(key, [...(map.get(key) ?? []), `${view}.${state}`]);
      for (const key of new Set([...a.keys(), ...b.keys()])) {
        const [x, y] = [a.get(key), b.get(key)];
        if (x?.said !== y?.said) note(changes, `${nameOf(url)} | ${(y ?? x).what} | ${(y ?? x).source}: ${x?.said ?? "není cena"} → ${y?.said ?? "není cena"}`);
        if (/FAIL/.test(y?.said)) note(mismatches, `${nameOf(url)} | ${y.what} | ${y.source}: ${y.said} (dříve ${x?.said})`);
      }
    }
console.log(snapshots, "snímků,", blocked.length, "BLOCKED");
versions.forEach((v, i) => console.log(v.version, v.commit?.slice(0, 7), JSON.stringify(totals[i])));
console.log("Změny:");
for (const [k, v] of changes) console.log(`  ${v.length}× ${k}`);
console.log("Rozdíly na kartách:");
for (const [k, v] of mismatches) console.log(`  ${v.length}× ${k}`);
if (args.out)
  writeFileSync(args.out, JSON.stringify({ versions: versions.map(describe), snapshots, blocked, totals, changes: [...changes], mismatches: [...mismatches] }, null, 1));
process.exitCode = blocked.length ? 3 : 0;
