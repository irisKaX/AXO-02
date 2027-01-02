// The joined check of phase 2 itself: a failure of one part neither stops the others nor gets lost.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { runAll } from "./all.mjs";

const dir = mkdtempSync(join(tmpdir(), "axo-vse-"));
const part = (name, body) => [name, process.execPath, ["-e", `require("fs").appendFileSync(${JSON.stringify(join(dir, "log"))}, ${JSON.stringify(name + " ")});${body}`]];
const run = async (...parts) => { writeFileSync(join(dir, "log"), ""); const r = await runAll(parts, { stdio: "ignore", say: () => {} }); return { ...r, ran: readFileSync(join(dir, "log"), "utf8").trim() }; };

test("první část selže: další běží a celek je neúspěch", async () => {
  const { failed, ran, results } = await run(part("a", "process.exit(1)"), part("b", ""), part("c", "process.exitCode=3"));
  assert.equal(ran, "a b c");
  assert.deepEqual(failed, ["a", "c"]);
  assert.deepEqual(results.map((r) => r.code), [1, 0, 3]);
});
test("pád signálem a příkaz, který nejde spustit, jsou neúspěch", async () => {
  const { failed, ran } = await run(part("a", "process.kill(process.pid, 'SIGTERM');setTimeout(()=>{},9999)"), ["b", "/neexistuje/prikaz", []], part("c", ""));
  assert.equal(ran, "a c");
  assert.deepEqual(failed, ["a", "b"]);
});
test("všechno prošlo", async () => assert.deepEqual((await run(part("a", ""), part("b", ""))).failed, []));
