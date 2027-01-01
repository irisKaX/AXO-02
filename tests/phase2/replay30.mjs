// The independent findings of Issue #30 once more, over the package that is handed over.
//   node tests/phase2/replay30.mjs --from <zip> [--only matrix,split] [--times 1] [--out <json>]
// The scripts of the reviewer are read from git at their own commit and run as they are. Adapted is only what
// names the version: the name, the hash and the version of the package. Expectations and pages are untouched.
// U11 runs in the mode "net": the test now has its own local HTTPS origin, a second one would shadow it.
// In return.mjs the document stays visible (the reviewer did not use it as evidence of a return), a real return
// is measured by background.mjs. So "return" ends with 1 because of its two rows without a hidden tab.
// Needs the history with the review branches, Xvfb and a Chrome with a window.
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const arg = (name, other) => (process.argv.includes("--" + name) ? process.argv[process.argv.indexOf("--" + name) + 1] : other);
const root = fileURLToPath(new URL("../..", import.meta.url));
const from = resolve(arg("from"));
const only = arg("only")?.split(",");
const REVIEW = { 19: "382215cce5f5d4135c5e36e7158f53ffd65fad0e", 30: "016a732823bb37d891da1cc08bb782844b8137c8" };
const FORMER = { sha: "58ed3484c10d306e0add9a33baffabc7bda888d4f0ac099987f206f16c36012a", name: "AXO-1.5.0-test.1.zip", version: "1.5.0-test.1" };
const show = (issue, name) => execFileSync("git", ["show", `${REVIEW[issue]}:reviews/issue${issue}/${name}`], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 });
const sha = (data) => createHash("sha256").update(data).digest("hex");
// The sources that build the package: this tree, or another checkout for the state before the repair.
const sources = resolve(arg("sources", root));

const D = mkdtempSync(join(tmpdir(), "axo-30-"));
const seed = join(D, "rb/reviews/issue19"), lib = join(D, "x/r30"), app = join(D, "pkg/app");
for (const d of [seed, lib, app, join(D, "node_modules")]) mkdirSync(d, { recursive: true });
symlinkSync(sources, join(D, "b"));
symlinkSync(join(sources, "src"), join(D, "src"));
symlinkSync(join(root, "interface"), join(D, "rb/interface"));
symlinkSync(app, join(D, "rb/extension-core"));
copyFileSync(from, join(D, "pkg", basename(from)));
execFileSync("python3", ["-I", "-c", "import sys,zipfile;zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])", from, app]);
const { version_name: version } = JSON.parse(readFileSync(join(app, "manifest.json"), "utf8"));
const hash = sha(readFileSync(from));
const require = createRequire(import.meta.url);
const pw = [() => require.resolve("playwright/package.json"), () => "/opt/node-tools/node_modules/playwright/package.json"].map((f) => { try { return f(); } catch { return null; } }).find((f) => f && existsSync(f));
for (const name of ["playwright", "playwright-core"]) {
  const path = join(dirname(dirname(pw)), name);
  symlinkSync(existsSync(path) ? path : join(dirname(pw), "node_modules", name), join(D, "node_modules", name));
}
symlinkSync(join(root, "node_modules/ajv"), join(D, "node_modules/ajv"));
writeFileSync(join(seed, "matrix.mjs"), show(19, "matrix.mjs"));
writeFileSync(join(seed, "common.mjs"), show(19, "common.mjs"));
writeFileSync(join(seed, "checks.json"), show(19, "evidence/checks.json"));
writeFileSync(join(seed, "extra-checks.json"), show(19, "evidence/extra/checks.json"));
const p19 = show(19, "prices.mjs");
const assess = p19.slice(p19.indexOf("const equal ="), p19.indexOf("\ntry {"));
if (!assess.includes("function assess(s,")) throw new Error("assess nenalezeno");
writeFileSync(join(seed, "assess.mjs"), "import {amount,final,trace,verdict} from './common.mjs';\n" + assess.replace("function assess(s,", "export function assess(buildData,s,"));
const inside = JSON.parse(execFileSync("python3", ["-I", "-c", "import sys,zipfile,json,hashlib;z=zipfile.ZipFile(sys.argv[1]);print(json.dumps({n:hashlib.sha256(z.read(n)).hexdigest() for n in z.namelist()}))", from], { encoding: "utf8" }));
writeFileSync(join(D, "integrity.json"), JSON.stringify({ sha256: hash, files: inside }));
const named = (text) => text.replaceAll(FORMER.sha, hash).replaceAll(FORMER.name, basename(from)).replaceAll(FORMER.version, version);
for (const name of ["adapter", "chrome", "matrix", "split", "privacy", "more-privacy", "editor", "return", "background", "u11", "dates"]) writeFileSync(join(lib, name + ".mjs"), named(show(30, name + ".mjs")));

const chrome = process.env.AXO_CHROMIUM ?? "/usr/bin/google-chrome";
const env = { ...process.env, AXO_CHROMIUM: chrome, CHROME: chrome };
const shown = (name, ...rest) => ["xvfb-run", "-a", "node", join(lib, name + ".mjs"), D, ...rest];
const plain = (name, ...rest) => ["node", join(lib, name + ".mjs"), D, ...rest];
const all = { matrix: plain("matrix", "run"), split: plain("split"), dates: plain("dates"), background: shown("background"), return: shown("return"), privacy: shown("privacy"), "more-privacy": shown("more-privacy"), editor: shown("editor"), u11: plain("u11", "net") };
const tasks = Object.entries(all).filter(([name]) => !only || only.includes(name));
const runs = {};
// Those that measure time never run beside another one.
const quiet = new Set(["background", "return"]);
const run = async ([name, [command, ...args]]) => {
  const began = Date.now();
  runs[name] = await new Promise((done) => {
    const child = spawn(command, args, { env, cwd: sources });
    let log = "";
    for (const s of [child.stdout, child.stderr]) s.on("data", (d) => (log += d));
    child.on("close", (exit) => done({ exit, seconds: Math.round((Date.now() - began) / 1000), log: log.replaceAll(D, "<D>").slice(-2500) }));
  });
  console.log(name, "kód", runs[name].exit, runs[name].seconds + " s");
};
const beside = tasks.filter(([name]) => !quiet.has(name));
await Promise.all(Array.from({ length: 3 }, async () => { for (let next; (next = beside.shift()); ) await run(next); }));
for (const task of tasks.filter(([name]) => quiet.has(name))) await run(task);

const read = (file) => (existsSync(join(D, file)) ? JSON.parse(readFileSync(join(D, file), "utf8")) : null);
const count = (rows) => {
  const fixed = rows.filter((r) => r.want !== "LIMIT"), limits = rows.filter((r) => r.want === "LIMIT");
  // An amount that is not the price of the card counts also on its own.
  const wrong = (r, state) => r.current.some(([amount, s]) => s === state && amount !== "583");
  return {
    all: fixed.length, right: fixed.filter((r) => r.ok).length,
    falseMatch: fixed.filter((r) => (r.got === "PASS" && r.want !== "PASS") || wrong(r, "match")).length,
    falseMismatch: fixed.filter((r) => (r.got === "FAIL" && r.want !== "FAIL") || wrong(r, "mismatch")).length,
    lost: fixed.filter((r) => r.want !== "NONE" && r.got === "NONE").length, extraPrices: rows.filter((r) => r.current.length !== 1).length,
    ...(limits.length && { limits: { all: limits.length, right: limits.filter((r) => r.ok).length, open: limits.filter((r) => r.got === "NONE").length } }),
    bad: fixed.filter((r) => !r.ok).map((r) => [r.view, r.id, r.source, r.q, r.want, r.got, r.current]),
  };
};
const matrix = read("new-prices.json"), split = read("split.json"), priv = read("privacy30.json"), more = read("more-privacy.json"), ret = read("return.json"), back = read("background.json"), editor = read("editor.json"), dates = read("dates.json");
const report = {
  from: basename(from), sha256: hash, version, review: REVIEW[30],
  exits: Object.fromEntries(Object.entries(runs).map(([k, v]) => [k, v.exit])),
  ...(matrix && { matrix: count(matrix) }), ...(split && { split: count(split) }),
  ...(priv && { privacy: { leaks: priv.rows.map((r) => [r.step, Object.entries(r.found).filter(([, v]) => v.length)]), console: priv.consoleHits } }),
  ...(more && { morePrivacy: more }),
  ...(ret && { return: ret.rows.map((r) => ({ mode: r.mode, sourceBusy: r.sourceBusy, staleSamples: r.paintedOld, after: r.after?.phase })) }),
  ...(back && { background: back.rows.map((r) => ({ mode: r.mode, retry: back.retry, staleSamples: r.staleSamples, samples: r.trace?.length, after: r.after, elapsed: r.elapsed, reply: r.reply?.value.slice(0, 3) })) }),
  ...(editor && { editor: editor.trials.map(({ id, q, source, tabToScan, tabToShow, folds }) => ({ id, q, source, tabToScan, tabToShow, folds })) }),
  ...(dates && { dates: Array.isArray(dates) ? { all: dates.length } : dates }),
};
for (const [name, r] of Object.entries(runs)) if (r.exit) console.log("----", name, "\n" + r.log);
console.log(JSON.stringify({ ...report, morePrivacy: undefined, dates: undefined }, (k, v) => (k === "bad" ? v.length : v)));
if (arg("out")) writeFileSync(arg("out"), JSON.stringify(report, null, 1) + "\n");
if (arg("keep")) console.log(D); else rmSync(D, { recursive: true, force: true });
process.exitCode = Object.values(runs).some((r) => r.exit) ? 1 : 0;
