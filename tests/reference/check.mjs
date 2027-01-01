// One HTML document per case. Cache each real build once so comparisons
// across Analyzer versions always receive identical sealed snapshots.
import { writeFile } from "node:fs/promises";
import { collect, launch, openFixture } from "./lib/browser.mjs";
import { asServed, finish } from "../issue13/component.mjs";
import { analyzeSnapshot, loadAnalyzer, loadCollector, describe } from "./lib/candidate.mjs";
import { runOffline } from "./lib/offline.mjs";
import { compareRows, summarize } from "./lib/evaluate.mjs";
import protectedIds from "./protected-103.json" with { type: "json" };
import { CASES } from "./cases.mjs";

const unproven = [
  "control-campaign.kanaly",
  "control-campaign-changed.kanaly",
  "n1-finished-counter.kanaly",
  "n1-finished-counter-changed.kanaly",
];
const current = await loadAnalyzer(".");
const original = await loadAnalyzer("git:0745cf2418ae9b0798190bdc8e7e9548221633e1");
const builds = await Promise.all([
  ...[
    "50071564433da9672383527525a92081609f3201",
    "45f025125c061d5dd826544187ee02f8784afd77",
    "2de9a48e0197b460651b05bdfe51813edd84adef",
  ].map((sha) => loadCollector("git:" + sha)),
  loadCollector("."),
]);
const matrix = [
  { name: "baseline", collector: builds[0], analyzer: original },
  ...builds.map((collector) => ({ name: collector.version, collector, analyzer: current })),
];
const browser = await launch();
try {
  const runs = await runOffline(browser, CASES, matrix);
  const expected = CASES.flatMap((x) => x.claims.map((c) => c.id));
  if (runs.length !== 76 || new Set(expected).size !== 111 || runs.some((r) => r.toolError)) {
    throw Error(
      "Incomplete suite: " +
        runs
          .filter((r) => r.toolError)
          .map((r) => r.page + ": " + r.toolError)
          .join(", "),
    );
  }
  const rows = (name) => runs.flatMap((r) => r.results[name].rows);
  const baseline = rows("baseline");
  const start = summarize(baseline);
  if (start.correct !== 32 || start.falseError !== 15 || start.falseMatch !== 21)
    throw Error("Baseline drift");
  let previous = baseline;
  for (const { name, collector, analyzer } of matrix) {
    const actual = rows(name);
    const byID = new Map(actual.map((x) => [x.id, x]));
    if (
      runs.some((r) => r.results[name].unsupported) ||
      actual.length !== 111 ||
      expected.some((id) => !byID.has(id))
    )
      throw Error("Unsupported input or missing IDs for " + name);
    const totals = summarize(actual);
    console.log(name, describe(collector), describe(analyzer), totals);
    if (name === "baseline") continue;
    // A new error outside the annotated target set also needs review.
    for (const run of runs) {
      const fingerprint = (x) =>
        JSON.stringify([x.rule, x.product, x.offer, x.property, x.reasonCode]);
      const known = new Set(
        run.results.baseline.unreferenced.filter((x) => x.status === "FAIL").map(fingerprint),
      );
      for (const row of run.results[name].unreferenced) {
        if (row.status === "FAIL" && !known.has(fingerprint(row))) {
          console.error("New unannotated failure", run.page, row.rule);
          process.exitCode = 1;
        }
      }
    }
    const diff = compareRows(previous, actual);
    // The historic comparator must still see the four disputed losses.
    // Also protect the new correct and justified IDs against later substitution.
    const regressed = protectedIds.filter(
      (id) => !["correct", "justifiedUnknown"].includes(byID.get(id)?.outcome),
    );
    const missing = actual.filter((r) => !r.resultId || r.conflict);
    // Two checks instead of one. A still picture of an animated number does not
    // prove that it is final: these four must say exactly that and nothing else.
    // The verdict of the reference is required below, on the same four pages with
    // the end proven.
    const lost = diff.lost.filter(
      ({ id }) =>
        !(unproven.includes(id) && byID.get(id).reasonCode === "UNSETTLED_COUNTER"),
    );
    for (const id of unproven)
      if (byID.get(id).reasonCode !== "UNSETTLED_COUNTER") {
        console.error("Rozhodnuto bez důkazu konce", id);
        process.exitCode = 1;
      }
    console.log({
      unproven: unproven.length,
      lost: lost.map((x) => x.id),
      regressed,
      fixed: diff.fixed.length,
      missing: missing.map((x) => x.id),
    });
    if (
      regressed.length ||
      lost.length ||
      diff.newErrors.length ||
      diff.removed.length ||
      diff.added.length ||
      totals.falseError ||
      totals.falseMatch ||
      totals.duplicates ||
      totals.coverage.denominator !== 60 ||
      totals.correct < 54 ||
      missing.length
    )
      process.exitCode = 1;
    previous = actual;
  }
  // The same pages, the same declarations and the verdicts of the reference, with
  // the end proven in both ways the page offers.
  const collector = await loadCollector(".");
  const verdictOf = { match: "PASS", mismatch: "FAIL" };
  for (const id of unproven) {
    const page = CASES.find((x) => x.claims.some((c) => c.id === id));
    const claim = page.claims.find((c) => c.id === id);
    const opened = await openFixture(browser, "desktop", asServed(page.html), "/osobni/oneplay");
    const read = async () =>
      analyzeSnapshot(current, await collect(opened.page, collector.script)).results.find(
        (r) => r.propertyKey === "channels.total",
      )?.status;
    const seen = { source: await read() };
    await finish(opened.page);
    seen.completed = await read();
    await opened.context.close();
    const wanted = verdictOf[claim.expected];
    const ok = seen.source === wanted && seen.completed === wanted;
    console.log("Doložený konec", id, wanted, seen, ok ? "v pořádku" : "CHYBA");
    if (!wanted || !ok) process.exitCode = 1;
  }
  if (process.argv[2]) await writeFile(process.argv[2], JSON.stringify(runs));
} finally {
  await browser.close();
}
