// Alternate both analyzers over a single Chromium snapshot. Do not retain
// reports between samples. GC and serialization stay outside the timer.
import { execFileSync } from "node:child_process";
import { launch, openFixture, collect } from "./lib/browser.mjs";
import { loadAnalyzer, loadCollector, analyzeSnapshot } from "./lib/candidate.mjs";
import assert from "node:assert/strict";
const analyzers = await Promise.all(["git:0745cf2", "."].map(loadAnalyzer));
const collector = await loadCollector("git:5007156");
const browser = await launch();
try {
  for (const size of [200, 800]) {
    const markup = execFileSync(
      "python",
      [
        "-B",
        "-c",
        "import sys; sys.path.insert(0,'tests'); from analyzer_snapshot import table; print(table(" +
          size +
          "))",
      ],
      { encoding: "utf8" },
    );
    const opened = await openFixture(browser, "desktop", markup, "/osobni/test");
    const snapshot = await collect(opened.page, collector.script);
    await opened.context.close();
    for (let batch = 0; batch < 3; batch++) {
      const times = [[], []];
      for (let i = -3; i < 20; i++) {
        for (const j of (i + batch) % 2 ? [1, 0] : [0, 1]) {
          const started = performance.now();
          const report = analyzeSnapshot(analyzers[j], snapshot);
          const elapsed = performance.now() - started;
          if (i >= 0) times[j].push(elapsed);
          assert.equal(
            report.results.filter((r) => r.ruleId === "OFFER.AMOUNT" && r.status === "PASS").length,
            size - 1,
          );
        }
      }
      for (const [j, t] of times.entries()) {
        t.sort((a, b) => a - b);
        console.log(
          size,
          batch + 1,
          analyzers[j].version,
          ((t[9] + t[10]) / 2).toFixed(2),
          t[18].toFixed(2),
        );
      }
    }
  }
} finally {
  await browser.close();
}
