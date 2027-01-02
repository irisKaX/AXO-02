// The independent findings of Issue #25 once more, over the package that is handed over.
//   node tests/phase2/replay25.mjs --from <zip|folder> [--only prices25,headers] [--out <json>]
// The scripts of the reviewer are read from git at their own commits and run as they are. Adapted is only what
// names the version: the version number of the Analyzer, and the way from the icon to the page (the old technical
// panel is not in this package). Expectations, pages and amounts are untouched.
// Needs the history with the review branches, Xvfb and a Chrome with a window.
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const arg = (name, other) => (process.argv.includes("--" + name) ? process.argv[process.argv.indexOf("--" + name) + 1] : other);
const root = fileURLToPath(new URL("../..", import.meta.url));
const from = resolve(arg("from", "extension-ui"));
const only = arg("only")?.split(",");
const REVIEW = { 19: "382215cce5f5d4135c5e36e7158f53ffd65fad0e", 23: "ff686d82603e224b81cbed5a5754b9ca4857d475", 25: "d38b94cdedcf0bc8f1a0d798355465848cc2d169" };
const OLD = { old: "237e7672df1552c5ea138b19d565a223e3c56520", a: "a29d83aff1953d951ecfbb9e878aaf85efa4b082" };
const show = (issue, name) => execFileSync("git", ["show", `${REVIEW[issue]}:reviews/issue${issue}/${name}`], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 });
const swap = (text, a, b) => { if (!text.includes(a)) throw new Error("nenalezeno: " + a); return text.replaceAll(a, b); };
const { analyze } = await import(join(root, "src/analyzer/index.js"));
const version = analyze({}).analyzerVersion;

const D = mkdtempSync(join(tmpdir(), "axo-25-"));
const seed = join(D, "rb/reviews/issue19"), prior = join(D, "prior"), lib = join(D, "r25");
for (const d of [seed, prior, lib, join(D, "pkg/b"), join(D, "node_modules")]) mkdirSync(d, { recursive: true });
symlinkSync(root, join(D, "b"));
symlinkSync(join(root, "interface"), join(D, "rb/interface"));
// The Collector that reads the pages is the one of the package.
symlinkSync(join(D, "pkg/b"), join(D, "rb/extension-core"));
const require = createRequire(import.meta.url);
const pw = [() => require.resolve("playwright/package.json"), () => "/opt/node-tools/node_modules/playwright/package.json"].map((f) => { try { return f(); } catch { return null; } }).find((f) => f && existsSync(f));
for (const name of ["playwright", "playwright-core"]) {
  const path = join(dirname(dirname(pw)), name);
  symlinkSync(existsSync(path) ? path : join(dirname(pw), "node_modules", name), join(D, "node_modules", name));
}
symlinkSync(join(root, "node_modules/ajv"), join(D, "node_modules/ajv"));
if (from.endsWith(".zip")) execFileSync("python3", ["-I", "-c", "import sys,zipfile;zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])", from, join(D, "pkg/b")]);
else cpSync(from, join(D, "pkg/b"), { recursive: true });
for (const [name, commit] of Object.entries(OLD)) {
  mkdirSync(join(D, name));
  execFileSync("bash", ["-c", `git -C "$1" archive ${commit} src extension-core package.json | tar x -C "$2"`, "-", root, join(D, name)]);
}
// As prepare.py of the review does it.
writeFileSync(join(seed, "matrix.mjs"), show(19, "matrix.mjs"));
writeFileSync(join(seed, "common.mjs"), show(19, "common.mjs"));
writeFileSync(join(seed, "checks.json"), show(19, "evidence/checks.json"));
writeFileSync(join(seed, "extra-checks.json"), show(19, "evidence/extra/checks.json"));
const p19 = show(19, "prices.mjs");
writeFileSync(join(seed, "assess.mjs"), "import {amount,final,trace,verdict} from './common.mjs';\n" + swap(p19.slice(p19.indexOf("const equal ="), p19.indexOf("\ntry {")), "function assess(s,", "export function assess(buildData,s,"));
// The same four columns as in spot.sh: the two former Analyzers, and this one as "next".
const H = join(D, "history");
mkdirSync(H);
for (const [name, to] of [["old", "old"], ["a", "a"], ["b", "a"], ["next", "b"], ["rb", "rb"]]) symlinkSync(join(D, to), join(H, name));
const collector = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version;
// The reviewed script gives one snapshot to every Analyzer. It comes from the Collector of this package. The
// former Analyzers do not know its number, its format has not changed, so for them alone it is renamed.
let past23 = swap(show(23, "prices.mjs"), "/ra/reviews/issue19/", "/rb/reviews/issue19/");
for (const [a, b] of [
  ["'1.4.2'", `k === 'next' ? '${version}' : '1.4.3'`],
  ["['old', 'a', 'b']", "['old', 'a', 'b', 'next']"],
  ["  assert(\n    fs", "  assert(k === 'next' ||\n    fs"],
  ["input.version, '1.1.7'", `input.version, '${collector}'`],
  ["const s = JSON.parse(wire),", `const mine = k === 'next' ? wire : wire.replace('"version":"${collector}"', '"version":"1.1.7"'),\n              s = JSON.parse(mine),`],
  ["JSON.stringify(s), wire", "JSON.stringify(s), mine"],
]) past23 = swap(past23, a, b);
writeFileSync(join(prior, "prices.mjs"), past23);
// The icon opens the application, which waits for the button. The reviewed script then makes its own client.
let panel = show(23, "panel.mjs");
panel = swap(panel, "const { trigger, verifyPackage } = await import(seed + 'mv3.mjs');", `const verifyPackage = () => ({});
async function trigger(app, tab) {
  await tab.bringToFront();
  const began = performance.now();
  const { targetInfos } = await app.cdp.send('Target.getTargets', { filter: [{ type: 'tab' }] });
  const mine = targetInfos.filter((t) => t.url === tab.url());
  assert.equal(mine.length, 1);
  const opened = app.context.waitForEvent('page');
  await app.cdp.send('Extensions.triggerAction', { id: app.id, targetId: mine[0].targetId });
  const panel = await opened;
  await panel.waitForFunction(() => document.querySelector('#board')?.dataset.phase === 'idle');
  return { panel, state: { display: 'current' }, tabId: Number(new URL(panel.url()).hash.slice(1)), full: performance.now() - began };
}`);
// The application has an address of its own in front, so the client needs the tab told by it.
writeFileSync(join(prior, "panel.mjs"), panel);
for (const name of ["conditions", "prices25", "oneplay", "display", "freshness", "headers"]) {
  let text = show(25, name + ".mjs");
  if (name === "prices25") text = swap(text, "'1.4.3'", `'${version}'`);
  writeFileSync(join(lib, name + ".mjs"), text);
}
const sha = (data) => createHash("sha256").update(data).digest("hex");
const env = { ...process.env, AXO_CHROMIUM: process.env.AXO_CHROMIUM ?? "/usr/bin/google-chrome", CHROME: process.env.AXO_CHROMIUM ?? "/usr/bin/google-chrome" };
const tasks = Object.entries({
  prices25: ["node", join(lib, "prices25.mjs"), D],
  history: ["node", join(prior, "prices.mjs"), H],
  oneplay: ["node", join(lib, "oneplay.mjs"), D],
  display: ["xvfb-run", "-a", "node", join(lib, "display.mjs"), D, "b"],
  freshness: ["xvfb-run", "-a", "node", join(lib, "freshness.mjs"), D, "b"],
  headers: ["xvfb-run", "-a", "node", join(lib, "headers.mjs"), D, "b"],
}).filter(([name]) => !only || only.includes(name));
const runs = {};
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let next; (next = tasks.shift()); ) {
    const [name, [command, ...args]] = next, began = Date.now();
    runs[name] = await new Promise((done) => {
      const child = spawn(command, args, { env, cwd: D });
      let log = "";
      child.stdout.on("data", (d) => (log += d));
      child.stderr.on("data", (d) => (log += d));
      child.on("close", (exit) => done({ exit, seconds: Math.round((Date.now() - began) / 1000), log: log.replaceAll(D, "<D>").slice(-2500) }));
    });
    console.log(name, "kód", runs[name].exit, runs[name].seconds + " s");
  }
}));
const read = (file) => (existsSync(join(D, file)) ? JSON.parse(readFileSync(join(D, file), "utf8")) : null);
const prices = read("prices25.json"), one = read("oneplay.json"), past = read("history/prices.json"), shown = read("display-b-zip.json"), fresh = read("freshness-b-zip.json"), head = read("headers-b-zip.json");
const report = {
  from: from.replace(root, ""), sha256: from.endsWith(".zip") ? sha(readFileSync(from)) : null, analyzer: version, reviews: REVIEW,
  exits: Object.fromEntries(Object.entries(runs).map(([k, v]) => [k, v.exit])),
  ...(prices && { prices25: {
    all: prices.length, right: prices.filter((r) => r.want === r.got && !r.errors.length).length,
    falseMatch: prices.filter((r) => r.got === "PASS" && r.want !== "PASS").length, falseMismatch: prices.filter((r) => r.got === "FAIL" && r.want !== "FAIL").length,
    lost: prices.filter((r) => r.want !== "NONE" && r.got !== r.want).length, alarmMiss: prices.filter((r) => r.alarmMiss).length,
  } }),
  ...(one && { oneplay: { all: one.length, right: one.filter((r) => r.ok).length } }),
  ...(past && { history: past }),
  ...(shown && { display: { browser: shown.version, changes: shown.changes, conditions: shown.conditions.map(({ id, q, want, display, prices: p }) => ({ id, q, want, display, prices: p })) } }),
  ...(fresh && { freshness: { noChange: fresh.noChange, automatic: fresh.automatic, manual: fresh.manual, later: fresh.later, refreshed: fresh.refreshed } }),
  ...(head && { headers: { all: head.rows.length, right: head.rows.filter((r) => r.want === r.result).length, rows: head.rows.map(({ id, want, result, color }) => ({ id, want, result, color })) } }),
};
for (const [name, r] of Object.entries(runs)) if (r.exit) console.log("----", name, "\n" + r.log);
console.log(JSON.stringify({ ...report, history: undefined, display: undefined, headers: undefined }, null, 1));
if (arg("out")) writeFileSync(arg("out"), JSON.stringify(report, null, 1) + "\n");
rmSync(D, { recursive: true, force: true });
process.exitCode = Object.values(runs).some((r) => r.exit) ? 1 : 0;
