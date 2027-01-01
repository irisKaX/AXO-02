// The 1 366 checks of the independent review #15 with unchanged expectations.
// Both versions read the same snapshots. Usage:
//   node tests/issue15/replay.mjs [--before git:<ref>] [--after .] [--id <id>] [--list]
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { gunzipSync, gzipSync } from "node:zlib";
import { collect, launch, openFixture } from "../reference/lib/browser.mjs";
import { analyzeSnapshot, loadAnalyzer, loadCollector } from "../reference/lib/candidate.mjs";

const { values: args } = parseArgs({
  options: {
    before: { type: "string", default: "git:4bf61ec95c6703c196c6c09b51f3033940fc4e41" },
    after: { type: "string", default: "." },
    id: { type: "string" },
    out: { type: "string" },
    list: { type: "boolean", default: false },
    cache: { type: "string" },
  },
});
const hash = (x) => createHash("sha256").update(JSON.stringify(x)).digest("hex").slice(0, 20);
const sets = [];
for (const [module, file] of [["plan", "expectations"], ["focus", "focus"], ["controls", "controls"]]) {
  const { plan, frozen } = await import(`./review/${module}.mjs`);
  assert.equal(frozen, readFileSync(new URL(`review/${file}.jsonl`, import.meta.url), "utf8"));
  sets.push(...plan.map((x) => ({ ...x, set: module })));
}
const collector = await loadCollector(".");
const versions = [await loadAnalyzer(args.before), await loadAnalyzer(args.after)];
// The former Analyzer knows the same format under the number of an earlier Collector.
const alias = versions[0].analyze && args.before.startsWith("git:") && collector.version !== "1.1.7" ? "1.1.7" : undefined;
if (alias) console.log(`Srovnávací Analyzer čte snímek Collectoru ${collector.version} jako ${alias}.`);

function read(report, x) {
  const current = report.visiblePrices.filter((v) => v.current && v.status === "READ" && v.kind === "card");
  const card = current.find((v) => Number(v.amount) === x.p);
  const list = (card?.comparisons ?? []).filter((c) => (c.field ?? "price") === "price" && c.source === x.source);
  const decided = list.filter((c) => ["PASS", "FAIL"].includes(c.status));
  const codes = list.map((c) => c.reasonCode);
  const statuses = [...new Set(decided.map((c) => c.status))];
  let got = "UNKNOWN";
  if (!card) got = "MISSING";
  else if (statuses.length) got = statuses.join("+");
  else if (codes.includes("ANNOUNCED_PRICE")) got = "FUTURE";
  else if (codes.includes("PAST_PRICE")) got = "PAST";
  else if (x.q === null && list.every((c) => ["NO_CONFIRMED_COUNTERPART", "NO_DECLARED_OFFER"].includes(c.reasonCode)))
    got = "ABSENT";
  const issues = [];
  if (decided.some((c) => Number(c.declared) !== x.q || Number(c.difference ?? 0) !== x.q - x.p)) issues.push("amount");
  const failed = report.results
    .filter((r) => ["PRICE.STATED", "OFFER.AMOUNT"].includes(r.ruleId) && r.status === "FAIL")
    .map((r) => r.id);
  if (JSON.stringify(failed.sort()) !== JSON.stringify(report.priceSummary.contradictions.flatMap((c) => c.resultIds).sort()))
    issues.push("summary");
  if (x.spolu && (current.length !== 1 || JSON.stringify(report.visibleWithoutAmount.map((a) => a.amount)) !== "[null]"))
    issues.push("bundle");
  for (const c of list) {
    const r = report.results.find((y) => y.id === c.resultId);
    if (!r && ["NO_DECLARED_OFFER", "NO_CONFIRMED_COUNTERPART"].includes(c.reasonCode)) continue;
    if (!r || r.reasonCode !== c.reasonCode) issues.push("result");
  }
  const right = got === x.want || (x.want === "INACTIVE" && ["FUTURE", "PAST"].includes(got));
  return { got, right: right && !issues.length, codes, issues, list };
}

const store = args.cache && `${args.cache}/${collector.sha256.slice(0, 12)}`;
if (store) mkdirSync(store, { recursive: true });
let browser;
const rows = [];
const plan = sets.filter((x) => !args.id || x.id === args.id);
for (const view of ["desktop", "mobile"]) {
  let page, context;
  const snapshots = new Map();
  for (const x of plan) {
    if (!snapshots.has(x.key)) {
      const file = store && `${store}/${view}-${x.key}.json.gz`;
      let snapshot = file && existsSync(file) && JSON.parse(gunzipSync(readFileSync(file)));
      if (!snapshot) {
        browser ??= await launch();
        if (!page) ({ context, page } = await openFixture(browser, view, "<main></main>", "/osobni/overeni"));
        await page.setContent(x.html);
        snapshot = await collect(page, collector.script);
        if (file) writeFileSync(file, gzipSync(JSON.stringify(snapshot)));
      }
      assert.deepEqual(snapshot.errors, []);
      snapshots.set(x.key, snapshot);
    }
    const snapshot = { ...snapshots.get(x.key), time: x.time };
    const before = hash(snapshot);
    const read2 = versions.map((v, i) => read(analyzeSnapshot(v, snapshot, i ? undefined : alias), x));
    assert.equal(hash(snapshot), before, "Analyzer změnil vstup");
    rows.push({ x, view, before: read2[0], after: read2[1] });
  }
  await context?.close();
}
await browser?.close();

const tally = (key) => {
  const t = { správné: 0, "falešné shody": 0, "falešné rozdíly": 0, "zmeškané rozdíly": 0, "nadbytečné nejistoty": 0, "jiné chyby": 0 };
  for (const { x, [key]: r } of rows) {
    if (r.right) t.správné++;
    else {
      const false_ = r.got === "PASS" ? "falešné shody" : r.got === "FAIL" ? "falešné rozdíly" : null;
      if (false_) t[false_]++;
      if (x.want === "FAIL") t["zmeškané rozdíly"]++;
      if (r.got === "UNKNOWN") t["nadbytečné nejistoty"]++;
      if (r.issues.length || (!false_ && r.got !== "UNKNOWN")) t["jiné chyby"]++;
    }
  }
  return t;
};
console.log(rows.length, "kontrol");
for (const [i, key] of ["before", "after"].entries())
  console.log(versions[i].version, versions[i].commit?.slice(0, 7), JSON.stringify(tally(key)));
const worse = rows.filter((r) => r.before.right && !r.after.right);
console.log("zhoršené:", worse.length, "opravené:", rows.filter((r) => !r.before.right && r.after.right).length);
const line = (r) => `${r.x.set}/${r.x.id} ${r.view} ${r.x.time} chce ${r.x.want}: ${r.before.got} → ${r.after.got} ${r.after.codes} ${r.after.issues}`;
if (args.list || args.id) for (const r of rows.filter((r) => args.id || !r.after.right)) console.log(line(r));
if (args.id) console.log(JSON.stringify(rows[0].after.list, null, 1));
if (args.out)
  writeFileSync(
    args.out,
    ["sada;ID;pohled;čas;karta;deklarace;zdroj;očekávání;před;po", ...rows.map((r) =>
      [r.x.set, r.x.id, r.view, r.x.time, r.x.p, r.x.q, r.x.source, r.x.want, r.before.got, r.after.got].join(";"))].join("\n") + "\n",
  );
process.exitCode = rows.some((r) => !r.after.right) ? 1 : 0;
