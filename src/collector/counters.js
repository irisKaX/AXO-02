// An animated number has no end mark in the DOM: an unfinished 58 looks exactly
// like a finished one, and so does a pause on the way to 110. Standing still is
// therefore no proof, however long it takes. What proves the end is the way the
// component of the page works:
//
//   d3-show d3-show--number   not started: the text is the number the server sent
//   1, 2, 3 … (or 1, 11, 21)  one write per step, each in a task of its own
//   109, 110                  the last step and the final number in ONE task
//
// The first scan of a document starts watching, a later one reports the numbers
// whose final write was seen or that came back to the number of the server. A new isolated world, a replaced element, another
// kind of animation or a start missed by the watcher leave the number unproven.
// Kept between scans: weak handles, counts and the last two numbers of a running
// animation. No text and no page change.
const selector = ".d3-show--number";
const limit = 64;

const numeric = (text) => (/^\s*\d{1,9}\s*$/.test(text ?? "") ? Number(text) : null);
const strides = [1, 10];

const untouched = (el) => Element.prototype.matches.call(el, ".d3-show" + selector);

function start() {
  const states = new WeakMap(),
    targets = new WeakMap();
  let watched = [];
  const fresh = () => ({ last: null, steps: 0, stride: null, done: false });
  // Every write of the component replaces the whole text of the element.
  const watcher = new MutationObserver((records) => {
    const writes = new Map();
    for (const { type, target, addedNodes } of records) {
      if (!states.has(target)) {
        // Something inside changed in another way than the component does it.
        for (let n = target.parentNode; n; n = n.parentNode)
          if (states.has(n)) {
            states.set(n, { ...fresh(), broken: true });
            break;
          }
        continue;
      }
      if (type !== "childList" || !addedNodes.length) continue;
      if (!writes.has(target)) writes.set(target, []);
      writes.get(target).push(
        addedNodes.length === 1 && addedNodes[0].nodeType === Node.TEXT_NODE
          ? numeric(addedNodes[0].data)
          : null,
      );
    }
    for (const [el, values] of writes) step(el, values);
  });
  function step(el, values) {
    const state = states.get(el);
    const [value, final] = values;
    // hide() writes 0 before the animation, 1 begins it.
    if (values.length === 1 && (value === 0 || value === 1))
      return states.set(el, { ...fresh(), last: value, steps: value });
    const stride = state.last === null ? null : value - state.last;
    const follows =
      !state.broken &&
      (state.last === null ||
        (state.last === 0 && value === 1) ||
        (strides.includes(stride) && (state.stride ?? stride) === stride));
    if (value === null || !follows || values.length > 2)
      return states.set(el, { ...fresh(), broken: true });
    const next = {
      last: final ?? value,
      steps: state.steps + 1,
      stride: state.last ? stride : state.stride,
      done: false,
    };
    if (values.length === 2) {
      // The final number lies within one step. Two steps before it rule out a
      // script that happens to write twice.
      const within = final !== null && final >= value && final - value <= (next.stride ?? 10);
      if (!within || (value !== 1 && next.steps < 2))
        return states.set(el, { ...fresh(), broken: true });
      next.done = true;
    }
    states.set(el, next);
  }

  return {
    watch(el) {
      if (states.has(el)) return true;
      if (watched.length >= limit)
        watched = watched.filter((ref) => ref.deref()?.isConnected);
      if (watched.length >= limit) return false;
      watched.push(new WeakRef(el));
      states.set(el, fresh());
      // The animation only counts up to this number, a real zero included.
      if (untouched(el)) targets.set(el, numeric(el.textContent));
      watcher.observe(el, { childList: true, characterData: true, subtree: true });
      return true;
    },
    ended(el) {
      const state = states.get(el),
        value = numeric(el.textContent);
      if (!state || value === null || state.broken) return null;
      return (state.done && value === state.last) || value === targets.get(el) ? "completed" : null;
    },
  };
}

/** Returns a reader of the proof and how many counters could not be watched. */
export function observeCounters(root = document) {
  const found = Document.prototype.querySelectorAll.call(root, selector);
  if (!found.length) return { proof: () => null, found: 0, unwatched: 0 };
  const key = Symbol.for("axo.collector.1.1.7.counters");
  const counters = (globalThis[key] ??= start());
  let unwatched = 0;
  for (const el of found) if (!counters.watch(el)) unwatched++;
  return {
    proof: (el) =>
      untouched(el) ? (numeric(el.textContent) === null ? null : "source") : counters.ended(el),
    found: found.length,
    unwatched,
  };
}
