// The same calls as the real inspector, fed by the JSON examples. For the
// development of a user interface without Chrome:
//   import { createInspector } from "./interface/sample.js";
//   const inspector = createInspector({ load: "done" });
//   inspector.subscribe((state) => render(state));
//   await inspector.start();
// Runs in any browser from a local server and in Node. Never ship it: every
// state it gives says example: true.
const NAMES = [
  "idle",
  "loading",
  "done",
  "empty",
  "partial",
  "unconfirmed",
  "stale-content",
  "stale-document",
  "unavailable-closed",
  "unavailable-permission",
  "unavailable-page",
  "error",
  "search-unverified",
  "search-allowed",
  "previews-running",
  "previews-ready",
  "previews-problems",
];
async function read(name) {
  if (!NAMES.includes(name)) throw new Error("Neznámá ukázka: " + name);
  const at = new URL(`./examples/${name}.json`, import.meta.url);
  if (at.protocol === "file:") {
    const { readFile } = await import("node:fs/promises");
    return JSON.parse(await readFile(at, "utf8"));
  }
  return (await fetch(at)).json();
}
export const examples = NAMES;

/** `load` is the example that a start or a refresh ends with, `delay` the time it takes in ms. */
export function createInspector({ load = "done", delay = 300 } = {}) {
  const listeners = new Set();
  let state = null,
    run = 0,
    sequence = 0,
    stopped = false;
  const publish = (next) => {
    state = Object.freeze({ ...next, sequence: ++sequence, requestId: run });
    for (const listener of [...listeners]) listener(state);
  };
  async function go() {
    if (stopped) return;
    const mine = ++run;
    const [loading, end] = await Promise.all([read("loading"), read(load)]);
    if (mine !== run || stopped) return;
    publish(loading);
    await new Promise((done) => setTimeout(done, delay));
    if (mine === run && !stopped) publish(end);
  }
  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      if (state) listener(state);
      return () => listeners.delete(listener);
    },
    start: go,
    refresh: go,
    checkFreshness: async () => {},
    /** The pictures of the examples appear at whatever is shown now. */
    async capture() {
      if (!state?.data) return;
      const mine = run;
      const [running, ready] = await Promise.all([read("previews-running"), read("previews-ready")]);
      for (const { previews } of [running, ready]) {
        if (mine !== run || stopped) return;
        publish({ ...state, can: { ...state.can, capture: previews.state !== "running" }, previews });
        await new Promise((done) => setTimeout(done, delay));
      }
    },
    cancelCapture() {},
    /** Shows the example with checked headers. */
    async checkHeaders() {
      await this.show("search-allowed");
    },
    /** Only here: show an example at once, for instance "stale-content". */
    async show(name) {
      run++;
      publish(await read(name));
    },
    stop() {
      stopped = true;
      run++;
      listeners.clear();
    },
  };
}
