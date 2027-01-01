// The application in extension-ui/ runs the core of extension-core/ byte for byte.
//   node build-ui.mjs [--check]   --check: only compare, exit 1 when it differs
import { readFile, writeFile } from "node:fs/promises";

const check = process.argv.includes("--check");
const files = ["inspector.js", "watch.js", "signals.js", "collect.js", "worker.js", "THIRD-PARTY.txt"];
for (const name of files) {
  const core = await readFile("extension-core/" + name);
  if (!check) await writeFile("extension-ui/" + name, core);
  else if (!core.equals(await readFile("extension-ui/" + name).catch(() => Buffer.alloc(0)))) {
    console.error(`extension-ui/${name} neodpovídá jádru, spusťte npm run build:ui`);
    process.exitCode = 1;
  }
}
console.log(check ? "ověřeno" : "převzato", files.length, "souborů jádra");
