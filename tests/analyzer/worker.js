// Playwright evaluates this function on its offline synthetic table page.
// Include the cost of structured cloning both input and the complete report.
async ([snapshot, measure]) => {
  const request = { inputVersion: "1.0", snapshot };
  const { analyze } = await import("/src/analyzer/index.js");
  const expected = JSON.stringify(analyze(request));
  const worker = new Worker("/worker.js", { type: "module" });
  const core = [],
    roundTrip = [];
  try {
    for (let i = 0; i < (measure ? 23 : 1); i++) {
      const start = performance.now();
      const { data } = await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error("worker timeout")), 15000);
        worker.onmessage = (event) => {
          clearTimeout(timeout);
          resolve(event);
        };
        worker.onerror = (event) => {
          clearTimeout(timeout);
          reject(new Error(event.message));
        };
        worker.postMessage(request);
      });
      const elapsed = performance.now() - start;
      if (JSON.stringify(data.report) !== expected) throw new Error("worker report differs");
      if (i >= 3) {
        core.push(data.core);
        roundTrip.push(elapsed);
      }
    }
  } finally {
    worker.terminate();
  }
  function median(values) {
    const sorted = values.toSorted((a, b) => a - b);
    return ((sorted[9] + sorted[10]) / 2).toFixed(2);
  }
  return measure
    ? {
        coreMs: median(core),
        roundTripMs: median(roundTrip),
        outsideCoreMs: median(core.map((v, i) => roundTrip[i] - v)),
      }
    : { identical: true };
};
