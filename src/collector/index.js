import { compact } from "./compact.js";
import { observeCounters } from "./counters.js";
import { indexDOM, content, heading, closest, matches } from "./dom.js";
import { visibility } from "./visibility.js";
import { privacy } from "./privacy.js";
import { markup, link } from "./markup.js";
import { images } from "./images.js";
import { textEvidence } from "./prices.js";

function collect() {
  const data = {
    version: "1.1.7",
    url: location.href,
    time: new Date().toISOString(),
    source: "Živý DOM",
    meta: [],
    blocks: [],
    headings: [],
    links: [],
    images: [],
    visible: [],
    hiddenTexts: [],
    priceSources: [],
    answers: [],
    errors: [],
    frames: 0,
  };
  const guard = privacy();
  const index = indexDOM(data, guard);
  const layout = visibility(index);
  const evidence = textEvidence(data, index, layout);
  const counters = observeCounters();
  if (counters.unwatched) data.snapshot.counters = { found: counters.found, unwatched: counters.unwatched };
  for (const entry of index.entries) {
    const { el, nodeId, path } = entry;
    const proof = counters.found ? counters.proof(el) : null;
    if (proof) data.nodes[nodeId].counter = proof;
    const add = (group, values) => {
      const row = {
        ...values,
        occurrenceId: group + ":" + (data[group].length + 1),
        nodeId,
        path,
        areas: index.locationFor(el),
        visibility: layout.inspect(el),
      };
      data[group].push(row);
      return row;
    };
    if (matches(el, "iframe,frame")) data.frames++;
    if (matches(el, '.d3-faq__question__content,[itemtype$="/Answer"]')) {
      const h = heading(
        closest(el, '.d3-faq__question,[itemtype$="/Question"]'),
      );
      const inner = Element.prototype.querySelector.call(
        el,
        ":scope > .d3-faq__question__content__inner",
      );
      add("answers", {
        question: content(h).trim(),
        headingId: index.id(h),
        contentId: index.id(inner),
        contentVisibility: index.id(inner) ? layout.inspect(inner) : null,
      });
    }
    const ctx = { ...entry, data, index, add, layout, privacy: guard };
    for (const task of [markup, link, images, evidence.collect]) {
      try {
        task(ctx);
      } catch (e) {
        data.errors.push({ nodeId, path, stage: task.name, message: e.name });
      }
    }
  }
  evidence.resolve();
  const sealed = guard.seal(data, index.omitted);
  index.markChanges(sealed);
  return compact(sealed);
}
export default collect();
