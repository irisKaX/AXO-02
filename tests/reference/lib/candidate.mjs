// Load a Collector build and an Analyzer without switching the working tree.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const ROOT = resolve(fileURLToPath(new URL("../../../", import.meta.url)));
const temporary = [];
process.on("exit", () => temporary.forEach((path) => rmSync(path, { recursive: true, force: true })));

const git = (...args) => execFileSync("git", ["-C", ROOT, ...args], { encoding: "utf8" }).trim();
const sha256 = (data) => createHash("sha256").update(data).digest("hex");

/** `git:<ref>` exports a commit, anything else is a directory with a checkout. */
function directory(spec) {
  if (!spec.startsWith("git:")) {
    const path = resolve(spec);
    if (!existsSync(join(path, "extension/collect.js")) && !existsSync(join(path, "src/analyzer/index.js")))
      throw new Error(`V ${path} není extension/collect.js ani src/analyzer/index.js.`);
    let commit = null;
    try {
      commit = execFileSync("git", ["-C", path, "rev-parse", "HEAD"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
      const dirty = execFileSync("git", ["-C", path, "status", "--porcelain", "--", "src", "extension"], { encoding: "utf8" }).trim();
      if (dirty) commit += "+neuložené změny";
    } catch {}
    return { path, commit };
  }
  const commit = git("rev-parse", "--verify", spec.slice(4) + "^{commit}");
  const path = mkdtempSync(join(tmpdir(), "axo-candidate-"));
  temporary.push(path);
  const available = git("ls-tree", "--name-only", commit, "extension", "src", "package.json").split("\n").filter(Boolean);
  const archive = execFileSync("git", ["-C", ROOT, "archive", commit, ...available], { maxBuffer: 1 << 28 });
  const tar = spawnSync("tar", ["-x", "-C", path], { input: archive });
  if (tar.status !== 0) throw new Error("Export commitu selhal: " + tar.stderr);
  return { path, commit };
}

export async function loadCollector(spec) {
  const { path, commit } = directory(spec);
  const script = readFileSync(join(path, "extension/collect.js"), "utf8");
  return { spec, commit, sha256: sha256(script), version: /version: "(\d+\.\d+\.\d+)"/.exec(script)?.[1] ?? null, script };
}

export async function loadAnalyzer(spec) {
  const { path, commit } = directory(spec);
  const entry = join(path, "src/analyzer/index.js");
  const { analyze } = await import(pathToFileURL(entry));
  const empty = analyze({});
  return { spec, commit, version: empty.analyzerVersion ?? null, analyze };
}

export const describe = ({ spec, commit, version, sha256 }) => ({ spec, commit, version, ...(sha256 ? { sha256 } : {}) });

/** Analyze one snapshot. `alias` presents a newer Collector as the version the
 * Analyzer accepts. It is a test aid and is always reported. */
export function analyzeSnapshot(analyzer, snapshot, alias) {
  const input = alias && snapshot.version !== alias ? { ...snapshot, version: alias } : snapshot;
  return analyzer.analyze({ inputVersion: "1.0", snapshot: input, rulesetVersion: "1.0", policy: { version: "1.0" } });
}
