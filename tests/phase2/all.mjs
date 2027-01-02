// Everything that belongs to phase 2, in one command (npm run check:phase2).
//   node tests/phase2/all.mjs [--from <zip>] [--only testy,30-3] [--out <folder>]
// Every part runs, also behind one that failed, and has its own line and its own result file. The command
// fails when any part failed, did not start or was ended by a signal.
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** Runs `parts` one after another: [name, command, arguments]. Returns the codes, never stops early. */
export async function runAll(parts, { stdio = "inherit", say = console.log } = {}) {
  const results = [];
  for (const [name, command, args] of parts) {
    const began = Date.now();
    say(`\n=== ${name}`);
    const code = await new Promise((done) => {
      const child = spawn(command, args, { stdio });
      child.on("error", (e) => done(e.code ?? "nespuštěno"));
      child.on("close", (code, signal) => done(code ?? signal));
    });
    results.push({ name, code, seconds: Math.round((Date.now() - began) / 1000) });
  }
  say("\n=== souhrn");
  for (const r of results) say(`${r.code === 0 ? "prošlo " : "SELHALO"} ${r.name} (kód ${r.code}, ${r.seconds} s)`);
  return { results, failed: results.filter((r) => r.code !== 0).map((r) => r.name) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (name, other) => (process.argv.includes("--" + name) ? process.argv[process.argv.indexOf("--" + name) + 1] : other);
  const from = arg("from", `AXO-${JSON.parse(readFileSync("extension-ui/manifest.json", "utf8")).version_name}.zip`);
  const out = arg("out"), only = arg("only")?.split(",");
  if (out) mkdirSync(out, { recursive: true });
  const node = (file, ...rest) => [process.execPath, [file, ...rest]];
  const to = (name) => (out ? ["--out", `${out}/${name}.json`] : []);
  const parts = [
    ["testy", ...node("--test", ...["thresholds", "review30", "review30b", "review30c", "all.test"].map((n) => `tests/phase2/${n}.mjs`))],
    ["25", ...node("tests/phase2/replay25.mjs", "--from", from, ...to("replay25"))],
    ["30-1", ...node("tests/phase2/replay30.mjs", "--round", "1", "--from", from, ...to("replay30-1"))],
    ["30-2", ...node("tests/phase2/replay30.mjs", "--round", "2", "--from", from, ...to("replay30-2"))],
    ["30-3", ...node("tests/phase2/replay30.mjs", "--round", "3", "--from", from, ...to("replay30-3"))],
    // The return from a tab that Chrome has really hidden. It stands for return.mjs of the first review,
    // which cannot hide a tab (the reviewer proved that with focus.mjs).
    ["navrat", ...node("tests/ui/native.mjs", "--only", "U27,U29", "--from", from, ...to("navrat"))],
  ].filter(([name]) => !only || only.includes(name));
  const { results, failed } = await runAll(parts);
  if (out) writeFileSync(`${out}/souhrn.json`, JSON.stringify({ from, results, failed }, null, 1) + "\n");
  process.exitCode = failed.length || !results.length ? 1 : 0;
}
