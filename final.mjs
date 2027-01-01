// Every check of a candidate at one clean commit, in one command.
// node final.mjs --out /tmp/axo [--offline] [--base git:c1fea316]
// Exit: 0 all passed, 1 a failure, 2 not a clean commit, 3 something could not be measured.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, openSync, closeSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const { values: args } = parseArgs({
  options: {
    out: { type: "string", default: "/tmp/axo-final" },
    base: { type: "string", default: "git:c1fea316" },
    offline: { type: "boolean", default: false },
  },
});
const root = fileURLToPath(new URL(".", import.meta.url));
const out = resolve(args.out);
mkdirSync(out, { recursive: true });
const git = (...a) => spawnSync("git", a, { cwd: root, encoding: "utf8" }).stdout.trim();
// The Inspector test redraws its screenshots, so evidence/ is no input.
const dirty = () => git("status", "--porcelain", "--", ".", ":!evidence");
const version = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).version;
const zip = `AXO-${version}.zip`;
const sha = (file) => createHash("sha256").update(readFileSync(resolve(root, file))).digest("hex");
const fingerprint = () => ({ zip: sha(zip), collect: sha("extension/collect.js"), src: git("rev-parse", "HEAD:src"), tests: git("rev-parse", "HEAD:tests") });

if (dirty()) {
  console.error("Pracovní strom není čistý. Nejdřív commit, potom měření.");
  process.exit(2);
}
// The technical ZIP is not kept in the repository. A clean clone builds it first, "same-zip" then
// proves that a second build gives the same bytes.
if (!existsSync(resolve(root, zip))) spawnSync("bash", ["-c", "python -B tests/package.py"], { cwd: root, stdio: "ignore" });
const commit = git("rev-parse", "HEAD");
const before = fingerprint();
const sets = ["puvodni-15", "kontrolni-1", "kontrolni-2", "kontrolni-3", "kontrolni-4", "kontrolni-5", "kontrolni-6"];
const steps = [
  ["build", "npm run build"],
  ["package", "python -B tests/package.py"],
  ["same-zip", null],
  ["zip-equals-sources", "python -B tests/check.py --zip"],
  ["analyzer", "npm run check:analyzer"],
  ...["security", "dom", "context", "collector", "prices", "images", "live_guard", "run", "compare"]
    .map((n) => ["python-" + n, `python -B tests/${n}.py`]),
  ["performance", "node tests/reference/performance.mjs"],
  ["native", `node tests/native/run.mjs --zip ${zip} --out ${out}/native.json${args.offline ? "" : " https://www.o2.cz/osobni/oneplay https://www.o2.cz/osobni/volani/mobilni-tarify https://www.o2.cz/podnikatele-a-firmy/internet/internet-v-notebooku"}`],
  ["reference-offline", `node tests/reference/run.mjs offline --base ${args.base} --candidate . --out ${out}/reference`],
];
if (!args.offline) {
  steps.push(["reference-live", `node tests/reference/run.mjs live --base ${args.base} --candidate . --out ${out}/reference-live`]);
  steps.push(["plus-one-crown", "node tests/reference/isolated.mjs --all"]);
  for (const set of sets) steps.push([`live-${set}`, `node tests/visible/run.mjs --set ${set} --before ${args.base} --after . --out ${out}/visible`]);
}
const results = [];
for (const [name, command] of steps) {
  const started = Date.now();
  let exit;
  if (command) {
    const log = openSync(`${out}/${name}.log`, "w");
    exit = spawnSync("bash", ["-c", command], { cwd: root, stdio: ["ignore", log, log] }).status ?? 1;
    closeSync(log);
  } else exit = JSON.stringify(fingerprint()) === JSON.stringify(before) ? 0 : 1;
  results.push({ name, command: command ?? "sestavený ZIP a collect.js mají stejný SHA-256 jako v commitu", exit, seconds: Math.round((Date.now() - started) / 1000) });
  console.log(`${exit === 0 ? "OK  " : "KÓD " + exit} ${name} (${results.at(-1).seconds} s)`);
}
const clean = !dirty() && git("rev-parse", "HEAD") === commit;
if (!clean) console.log("KÓD 1 strom se během měření změnil");
const code = !clean || results.some((r) => r.exit !== 0 && r.exit !== 3) ? 1 : results.some((r) => r.exit === 3) ? 3 : 0;
writeFileSync(`${out}/final.json`, JSON.stringify({ commit, clean, sha256: before, zip, node: process.version, at: new Date().toISOString(), code, results }, null, 1) + "\n");
console.log(`Commit ${commit}\n${zip} ${before.zip}\nKód ${code}`);
process.exitCode = code;
