// Offline run: every minimal page goes through the shipped Collector in
// Chromium and through the public analyze(), without any network.
import { collect, openFixture } from "./browser.mjs";
import { analyzeSnapshot } from "./candidate.mjs";
import { evaluate } from "./evaluate.mjs";
import { probe } from "./probe.mjs";

export async function runOffline(browser, cases, candidates, { alias, mutateReport } = {}) {
  const jobs = [...cases.entries()];
  const output = [];
  async function worker() {
    for (let job; (job = jobs.shift()); ) {
      const [index, item] = job;
      const base = { page: item.page, finding: item.finding, origin: item.origin === "observed" ? "pozorovaná struktura" : "syntetická změna", title: item.title };
      let opened;
      try {
        opened = await openFixture(browser, "desktop", item.html, "/osobni/reference/" + item.page);
        // A fixture that does not contain its own claims is a broken tool.
        const probes = await probe(opened.page, item, item.claims);
        const hidden = [...item.products.values()].some((p) => p.hiddenInFixture || !p.cardText);
        const wrong = probes.filter((p) => !p.sd || (!p.html && !hidden));
        if (wrong.length) throw new Error("Ukázka neobsahuje tvrzení " + wrong.map((p) => p.id).join(", "));
        const snapshots = new Map();
        const results = {};
        for (const { name, collector, analyzer } of candidates) {
          if (!snapshots.has(collector)) snapshots.set(collector, await collect(opened.page, collector.script));
          const report = analyzeSnapshot(analyzer, snapshots.get(collector), alias);
          results[name] = evaluate(item, "offline", snapshots.get(collector), mutateReport ? mutateReport(report) : report);
        }
        output[index] = { ...base, results };
      } catch (error) {
        output[index] = { ...base, toolError: String(error.message).split("\n")[0].slice(0, 200) };
      } finally {
        await opened?.context.close();
      }
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker));
  return output;
}
