// An animated number has no end mark in the DOM: an unfinished 58 looks exactly
// like a finished one. The end is proven only by watching it. The first scan of
// a document starts watching, a later one reports the numbers that moved in the
// meantime and then stood still while the page was being painted.
// Kept between scans: weak handles and counts. No text, value or page change.
const selector = ".d3-show--number";
const quietFrames = 30;
const limit = 64;

function start() {
  const states = new WeakMap();
  const running = new Set();
  let scheduled = false;
  const watcher = new MutationObserver((records) => {
    const touched = new Set();
    for (const { target } of records)
      for (let n = target; n; n = n.parentNode)
        if (states.has(n)) {
          touched.add(n);
          break;
        }
    for (const el of touched) {
      const state = states.get(el);
      state.moves++;
      state.quiet = 0;
      state.settled = false;
      running.add(el);
    }
    schedule();
  });
  // Frames are painted only in a visible page. A hidden tab stops the animation
  // and this count together, so a paused number never looks finished.
  function schedule() {
    if (scheduled || !running.size) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      for (const el of running) {
        const state = states.get(el);
        if (!el.isConnected) running.delete(el);
        else if (++state.quiet >= quietFrames) {
          state.settled = true;
          running.delete(el);
        }
      }
      schedule();
    });
  }
  let count = 0;
  return {
    watch(el) {
      if (states.has(el) || count >= limit) return;
      count++;
      states.set(el, { moves: 0, quiet: 0, settled: false });
      watcher.observe(el, { childList: true, characterData: true, subtree: true });
    },
    // One change can be any script writing a label. An animation moves often.
    settled(el) {
      // Changes that were not delivered yet belong to a running animation.
      const state = states.get(el);
      return Boolean(state && state.settled && state.moves >= 3);
    },
  };
}

export function observeCounters(root = document) {
  const found = Document.prototype.querySelectorAll.call(root, selector);
  if (!found.length) return () => false;
  const key = Symbol.for("axo.collector.1.1.counters");
  const counters = (globalThis[key] ??= start());
  for (const el of found) counters.watch(el);
  return (el) => counters.settled(el);
}
