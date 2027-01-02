// The independent findings of Issue #30 once more, over the package that is handed over.
//   node tests/phase2/replay30.mjs --from <zip> [--round 2|3] [--only matrix,split] [--out <json>]
// --round 1 (default) runs the first review, --round 2 the second one with its 768 new inputs, --round 3 the third
// one with 1 024 new inputs and the titles with a login code.
// The scripts of the reviewer are read from git at their own commit and run as they are. Adapted is only what
// names the version: the name, the hash and the version of the package. Expectations and pages are untouched.
// U11 runs in the mode "net": the test now has its own local HTTPS origin, a second one would shadow it.
// return.mjs is left out: the reviewer proved with focus.mjs that it cannot hide the tab, so its two rows named
// "return" measure a page that never left. A real return is measured by background.mjs here and by U29 of
// tests/ui/native.mjs, which check:phase2 runs as a part of its own. --with-return runs the original all the same.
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
const round = Number(arg("round", "1"));
const ROUNDS = {
  1: { commit: "016a732823bb37d891da1cc08bb782844b8137c8", folder: "issue30", sha: "58ed3484c10d306e0add9a33baffabc7bda888d4f0ac099987f206f16c36012a", version: "1.5.0-test.1", more: [] },
  2: { commit: "dd4ca879bd6e095e6087101f86bd61d8f72163f2", folder: "issue30-round2", sha: "7962d6875dd087e7b29fd143e463e43f02552396a286678e61509343c24eb981", version: "1.5.1-test.1", more: ["novel", "explain", "otp", "titles", "check-ui", "visibility", "focus"] },
  3: { commit: "c5da6db07d6953cd4287a7ec7dbc4f0658d89db8", folder: "issue30-round3", sha: "de41bac80ed69afe71c25c4b0a67bc17ca846f50a36c7c9a31c987e3e16f99a3", version: "1.5.2-test.1", more: ["independent", "shield", "proof"] },
};
if (!ROUNDS[round]) throw new Error("--round 1, 2 nebo 3");
const second = round === 2, third = round === 3;
const REVIEW = { 19: "382215cce5f5d4135c5e36e7158f53ffd65fad0e", 30: ROUNDS[round].commit };
const FORMER = { ...ROUNDS[round], name: `AXO-${ROUNDS[round].version}.zip` };
const show = (issue, name) => execFileSync("git", ["show", `${REVIEW[issue]}:reviews/${issue === 30 ? ROUNDS[round].folder : "issue" + issue}/${name}`], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 });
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
for (const name of ["adapter", "chrome", "matrix", "split", "privacy", "more-privacy", "editor", "return", "background", "u11", "dates"].filter((name) => !third || ["adapter", "chrome", "matrix"].includes(name)).concat(ROUNDS[round].more)) writeFileSync(join(lib, name + ".mjs"), named(show(30, name + ".mjs")));

const chrome = process.env.AXO_CHROMIUM ?? "/usr/bin/google-chrome";
const env = { ...process.env, AXO_CHROMIUM: chrome, CHROME: chrome };
const shown = (name, ...rest) => ["xvfb-run", "-a", "node", join(lib, name + ".mjs"), D, ...rest];
const plain = (name, ...rest) => ["node", join(lib, name + ".mjs"), D, ...rest];
const all = { matrix: plain("matrix", "run"), split: plain("split"), dates: plain("dates"), background: shown("background"), return: shown("return"), privacy: shown("privacy"), "more-privacy": shown("more-privacy"), editor: shown("editor"), u11: plain("u11", "net") };
if (second) {
  // explain.mjs reads the output of novel.mjs.
  Object.assign(all, { novel: ["sh", "-c", `node ${join(lib, "novel.mjs")} ${D} novel; a=$?; node ${join(lib, "explain.mjs")} ${D}; b=$?; echo "novel $a, explain $b"; exit $((a | b))`], otp: shown("otp"), titles: shown("titles"), "check-ui": shown("check-ui"), visibility: shown("background", "extra"), focus: shown("focus") });

}
if (third) {
  // The third review put its own inputs beside the former ones. Each part ends with its own code.
  for (const name of Object.keys(all)) delete all[name];
  Object.assign(all, { independent: plain("independent", "independent"),
    // One Chrome gets twelve panels at most. After dozens of panels opened and closed within seconds Chrome is busy
    // giving their memory back and the next one opens late (measured in #29: it ends by itself within half a minute).
    "shield-1": shown("shield", "shield-1", "original,time,account,sentence,grouped,hyphens"), "shield-2": shown("shield", "shield-2", "after,before,question,diacritics,english,mobile"), "shield-3": shown("shield", "shield-3", "sms,short,pin,nonbreaking,second,multi"),
    ordinary: shown("shield", "ordinary", "tariff,shop,year,phone,how,login"), confirm: shown("shield", "confirm", "account,second"), proof: shown("proof") });
}
if (!process.argv.includes("--with-return")) delete all.return;
const tasks = Object.entries(all).filter(([name]) => !only || only.includes(name));
const runs = {};
// Those that measure time never run beside another one.
const quiet = new Set(["background", "return", "visibility"]);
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
const novel = read("novel.json"), explain = read("explain.json"), otp = read("otp.json"), titles = read("titles.json"), vis = read("visibility.json"), shownUi = read("extra-ui.json"), focus = read("focus.json");
// One input is right only with the one price of the card, its role and the expected verdict.
const inputs = (rows) => {
  const main = (r) => r.current.some(([a]) => a === "647");
  return {
    all: rows.length, right: rows.filter((r) => r.ok).length, want: Object.fromEntries(["PASS", "FAIL", "NONE"].map((w) => [w, rows.filter((r) => r.want === w).length])),
    falseMatch: rows.filter((r) => r.got === "PASS" && r.want !== "PASS").length, falseMismatch: rows.filter((r) => r.got === "FAIL" && r.want !== "FAIL").length,
    withoutMainPrice: rows.filter((r) => !main(r)).length, extraPrice: rows.filter((r) => r.current.length > 1).length, lostWithPrice: rows.filter((r) => main(r) && r.want !== "NONE" && r.got === "NONE").length,
    bad: rows.filter((r) => !r.ok).map((r) => [r.view, r.id, r.format, r.source, r.q, r.want, r.got, r.current]),
  };
};
const own = read("independent.json"), shields = ["shield-1", "shield-2", "shield-3", "ordinary", "confirm"].map((name) => [name, read(name + ".json")]).filter(([, r]) => r), proof = read("proof.json");
// A wrong role, a missing or an added price, a lost comparison and a wrong verdict are four different failures.
const told = (rows) => ({
  all: rows.length, right: rows.filter((r) => r.ok).length, want: Object.fromEntries(["PASS", "FAIL", "NONE"].map((w) => [w, rows.filter((r) => r.want === w && r.ok).length])),
  wrongRole: rows.filter((r) => r.roles.some((x) => x[1] && x[2] !== "current")).length, missingPrice: rows.filter((r) => !r.current.some(([a]) => a === "731")).length, addedPrice: rows.filter((r) => r.current.length > 1).length,
  lostComparison: rows.filter((r) => r.want !== "NONE" && r.got === "NONE").length, wrongVerdict: rows.filter((r) => r.got !== "NONE" && r.got !== r.want).length,
  bad: rows.filter((r) => !r.ok).map((r) => [r.view, r.id, r.format, r.source, r.q, r.want, r.got, r.current, r.reasons]),
});
const report = {
  ...(own && { independent: told(own) }),
  ...Object.fromEntries(shields.map(([name, r]) => [name, { all: r.rows.length, right: r.rows.filter((x) => x.ok).length, kept741: r.rows.filter((x) => x.price).length, bad: r.rows.filter((x) => !x.ok).map((x) => [x.id, x.copies]) }])),
  ...(proof && { proof: proof.rows.map((r) => [r.id, r.format, r.source, r.q, r.want, r.model.items.filter((x) => x[2]), r.detail.match(/(?:Porovnání|Důvod|Bez závěru)[^.]*\./g)?.slice(0, 4)]) }),
  ...(novel && { novel: inputs(novel) }),
  ...(explain && { explain: { all: explain.length, wrongAbsence: explain.filter((r) => r.incorrect).length } }),
  ...(otp && { otp: otp.rows.map((r) => [r.label, Object.entries(r).filter(([, v]) => v && typeof v === "object" && Object.values(v).some(Boolean)).map(([k]) => k)]), otpConsole: otp.consoleHits }),
  ...(titles && { titles: { rows: titles.rows.map((r) => [r.id, r.ok]), switching: titles.switching?.ok, console: titles.consoleHits } }),
  ...(vis && { visibility: vis.rows.map((r) => ({ mode: r.mode, frames: r.frames, stale: r.wrong?.length, events: r.events, ok: r.ok })) }),
  ...(shownUi && { ui: shownUi.rows.map((r) => [r.id, r.format, r.source, r.q, r.want, r.model.items.filter((x) => x[2])]) }),
  ...(focus && { focus: focus.rows.map((r) => [r.name, r.seen]) }),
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
