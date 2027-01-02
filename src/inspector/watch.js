// Runs in the isolated world of the source page, right before the Collector and in
// the same injection. It remembers what the page looked like and tells the
// inspector that something changed, and in which area. No text, address or amount
// ever leaves the page this way.
import { visibility } from "../collector/visibility.js";
import { uniqueId } from "../collector/dom.js";

(() => {
  const KEY = "__axoWatch2";
  const world = globalThis;
  const hash = (text, seed = 5381) => {
    let h = seed;
    for (let i = 0; i < text.length; i++) h = (Math.imul(h, 33) ^ text.charCodeAt(i)) | 0;
    return h;
  };
  // Only a proven countdown runs by itself: an element that says so, or hours with
  // seconds that stand alone or behind "zbývá". Any other time is content, "platí do
  // 14. 7. 2027, 13:43" above all.
  const flat = (text) => text.replace(/\s+/g, " ").trim();
  const clock = /\d{1,2}:\d{2}:\d{2}/g;
  const counting =
    /(?:zbýv\S*|končí za|odpočet|už jen)\D{0,20}\d{1,2}:\d{2}:\d{2}|^\d{1,2}:\d{2}:\d{2}$/i;
  const timer = '[role="timer"],[class*="countdown" i],[class*="odpocet" i]';
  const steady = (text, element) => {
    const t = flat(text);
    if (!/\d/.test(t)) return t;
    if (element?.closest?.(timer)) return t.replace(/\d+/g, "0");
    return counting.test(t) ? t.replace(clock, "0:00:00") : t;
  };
  // Everything an element says about itself may be an input of the Collector, so
  // the exceptions are listed, not the inputs. A class and a style only matter when
  // they show, hide or strike something, which is looked at separately.
  const noise =
    /^(?:class|style|tabindex|nonce|data-(?!bg$|src$|srcset$).*|aria-(?:live|busy|current|selected|pressed|valuenow|valuetext|activedescendant))$/i;
  const JSON_LD = (e) =>
    e.localName === "script" &&
    (e.getAttribute("type") ?? "").split(";")[0].trim().toLowerCase() === "application/ld+json";
  // The addresses a page declares about itself. A stylesheet or a preload is no content.
  const RELATION = (e) =>
    e.localName === "link" &&
    /\b(?:canonical|alternate|amphtml|prev|next|shortlink)\b/i.test(e.getAttribute("rel") ?? "") &&
    !/stylesheet/i.test(e.getAttribute("rel"));
  function areaOf(e) {
    if (e.closest("head") || e.localName === "meta") return "metadata";
    if (e.hasAttribute("itemprop") || e.hasAttribute("itemscope") || e.hasAttribute("typeof"))
      return "structuredData";
    if (/^(?:img|source|picture|svg|image|use|video|object|embed)$/.test(e.localName))
      return "images";
    if (/^h[1-6]$/.test(e.localName)) return "headings";
    if (/^(?:a|area|button)$/.test(e.localName) || /^(?:button|link)$/.test(e.getAttribute("role")))
      return "links";
    return "text";
  }
  // A price that a style crosses out is a former price, although no word changed.
  const struck = (e) => {
    for (let i = 0; e && i < 5; i++, e = e.parentElement)
      if (getComputedStyle(e).textDecorationLine.includes("line-through")) return "–";
    return "";
  };
  const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"]);

  function roots() {
    const found = [document];
    for (const root of found)
      for (const el of root.querySelectorAll("*")) if (el.shadowRoot) found.push(el.shadowRoot);
    return found;
  }
  // Whether a customer sees a price is decided by the Collector's own rules: a price
  // may fade out, move under another layer or get clipped without a changed word.
  function judge(all) {
    const ids = new Map(all.map((el, i) => [el, i + 1]));
    const controlled = new Map();
    for (const el of all) {
      const tokens = el.getAttribute("aria-controls");
      const expanded = el.getAttribute("aria-expanded");
      if (!tokens?.trim() || expanded === null) continue;
      for (const token of tokens.trim().split(/\s+/)) {
        const target = uniqueId(el, token);
        if (target)
          controlled.set(target, [
            ...(controlled.get(target) ?? []),
            { el, nodeId: ids.get(el), expanded: expanded === "true" },
          ]);
      }
    }
    const layout = visibility({
      entries: all.map((el) => ({ el })),
      id: (el) => ids.get(el) ?? null,
      controlled,
    });
    return (el) => {
      const v = layout.inspect(el);
      const [x, , w] = v.rect;
      return [v.collapsed, v.hidden, v.clip, v.occlusion, x < -1 || x + w > innerWidth + 1].join();
    };
  }
  const shows = { checkOpacity: true, checkVisibilityCSS: true, contentVisibilityAuto: true };
  function look() {
    const parts = {
      metadata: [document.title],
      structuredData: [],
      headings: [],
      links: [],
      images: [],
      prices: [],
      text: [],
      visibility: [],
      files: [],
    };
    const places = roots();
    const seen = judge(places.flatMap((root) => [...root.querySelectorAll("*")]));
    for (const root of places) {
      for (const e of root.querySelectorAll("*")) {
        if (JSON_LD(e)) {
          parts.structuredData.push(e.textContent);
          continue;
        }
        if (e.localName === "link") {
          if (RELATION(e))
            for (const name of ["rel", "href", "hreflang", "media", "type"])
              parts.metadata.push(name, e.getAttribute(name) ?? "-");
          continue;
        }
        // Which file is shown is no content: only the sizes of the files depend on it.
        if (e.localName === "img") parts.files.push(e.currentSrc, e.complete && e.naturalWidth > 0);
        if (/^(?:script|style|noscript|template)$/.test(e.localName)) continue;
        const area = areaOf(e);
        // A role or a link that is gone leaves no attribute behind, only its element.
        if (area !== "text") parts[area].push(e.localName);
        for (const { name, value } of e.attributes)
          if (!noise.test(name)) parts[area].push(name, value);
          else if (name === "style" && value.includes("url("))
            parts.images.push((value.match(/url\([^)]*\)/g) ?? []).join());
        if (area === "headings" || area === "links") parts[area].push(steady(e.textContent, e));
      }
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (SKIP.has(n.parentElement?.tagName)) continue;
        const text = steady(n.data, n.parentElement);
        if (!text) continue;
        parts.text.push(text);
        parts.visibility.push(n.parentElement?.checkVisibility?.(shows) ?? "");
        if (/\d/.test(text) || /Kč|CZK|€/.test(text)) {
          if (
            /Kč|CZK|€/.test(text) ||
            /Kč|CZK|€/.test(n.parentElement?.parentElement?.textContent.slice(0, 400) ?? "")
          )
            parts.prices.push(text, struck(n.parentElement), seen(n.parentElement));
        }
      }
      const shown = root === document ? document.body : root.host;
      // Line by line, so that a countdown does not hide a change next to it.
      const lines = (shown?.innerText ?? "").split("\n");
      parts.visibility.push(...lines.map((line) => steady(line)));
    }
    const out = { address: hash(location.href), viewport: innerWidth + "/" + devicePixelRatio };
    for (const [key, list] of Object.entries(parts)) out[key] = hash(list.join("\u0001"));
    return out;
  }

  const watch = (world[KEY] ??= start());
  watch.remember();

  function start() {
    const memory = []; // [time, look] of the last few injections
    const ports = new Set();
    let last = 0,
      cost = 0,
      timer = 0;
    // A busy computer stretches every look, the page itself is no more demanding. The shortest
    // of the last few is what the look costs, so one slow moment does not postpone the next one.
    const costs = [];
    const measured = (ms) => {
      costs.push(ms);
      if (costs.length > 5) costs.shift();
      cost = Math.min(...costs);
    };
    const observed = new WeakSet();
    // Whether a record can change anything that was collected. When in doubt, yes.
    const matters = (record) => {
      const { type, target, attributeName: name } = record;
      const e = target.nodeType === 1 ? target : target.parentElement;
      if (type === "characterData") {
        if (/^(?:SCRIPT|STYLE)$/.test(e?.tagName) && !JSON_LD(e)) return false;
        return steady(record.oldValue ?? "", e) !== steady(target.data, e);
      }
      if (type === "childList") {
        const all = [...record.addedNodes, ...record.removedNodes];
        const texts = (list) => steady([...list].map((n) => n.textContent).join(""), e);
        if (all.every((n) => n.nodeType === 3))
          return texts(record.addedNodes) !== texts(record.removedNodes);
        return all.some((n) => !/^(?:SCRIPT|STYLE|LINK|#comment)$/.test(n.nodeName) || JSON_LD(n) || RELATION(n));
      }
      if (!noise.test(name)) return target.getAttribute(name) !== record.oldValue;
      // A class may strike or hide a price at once, an animation far from it may not.
      return (
        /^(?:class|style)$/.test(name) && /\d\s*(?:Kč|CZK|€)/.test(e.textContent.slice(0, 20000))
      );
    };
    const observer = new MutationObserver((records) => touched(records.some(matters)));
    const observe = () => {
      for (const root of roots())
        if (!observed.has(root)) {
          observed.add(root);
          for (const event of ["load", "error"]) root.addEventListener(event, (e) => e.target?.localName === "img" && touched(false), true);
          observer.observe(root, {
            subtree: true,
            childList: true,
            characterData: true,
            attributes: true,
            attributeOldValue: true,
            characterDataOldValue: true,
          });
        }
    };
    // At once when the page was quiet. Otherwise the panel hears at once that nobody
    // knows, and the answer follows. The timers of a tab in the background are slowed
    // down, so the panel asks for that answer itself.
    function touched(doubt = true) {
      if (!ports.size) return;
      // A demanding page is looked at less often: a twentieth of its time at most.
      const pause = Math.max(100, cost * 20) - (performance.now() - last);
      if (pause <= 0) return check();
      if (doubt)
        for (const entry of ports)
          if (!entry.doubted) {
            entry.doubted = true;
            send(entry, { type: "maybe", pause: Math.ceil(pause) });
          }
      if (!timer) timer = setTimeout(check, pause);
    }
    function send(entry, message) {
      try {
        entry.port.postMessage(message);
      } catch {
        ports.delete(entry);
      }
    }
    function check() {
      clearTimeout(timer);
      timer = 0;
      const begin = performance.now();
      observe();
      const now = look();
      last = performance.now();
      measured(last - begin);
      for (const entry of [...ports]) tell(entry, now);
    }
    // `id` names the question that this answers, a report of its own has none.
    function tell(entry, now, id) {
      const { base } = entry;
      entry.doubted = false;
      if (!base) return send(entry, { type: "lost", id });
      const areas = Object.keys(now).filter((k) => k !== "files" && now[k] !== base[k]);
      if (!areas.length && now.files !== base.files) {
        base.files = now.files;
        send(entry, { type: "images" });
      }
      send(entry, areas.length ? { type: "changed", areas, id } : { type: "same", id, cost });
      if (areas.length) ports.delete(entry); // said once, a new collection asks again
    }
    chrome.runtime.onConnect.addListener((port) => {
      if (port.name !== "axo-watch") return;
      const entry = { port, base: null };
      port.onDisconnect.addListener(() => ports.delete(entry));
      port.onMessage.addListener((message) => {
        if (message?.type === "watch") {
          // The look that was taken right before the snapshot with this time.
          entry.base = memory.filter(([time]) => time <= message.time).at(-1)?.[1] ?? null;
          entry.base &&= { ...entry.base };
          ports.add(entry);
        }
        const begin = performance.now();
        observe();
        const now = look();
        measured(performance.now() - begin);
        // The regular question is paced by the panel and does not delay a report.
        if (message?.type !== "poll") last = performance.now();
        tell(entry, now, message?.id);
      });
    });
    for (const event of ["popstate", "hashchange", "resize"])
      addEventListener(event, () => touched());
    // A fade that ended, a switch that shows other prices without any attribute.
    for (const event of ["transitionend", "animationend", "change", "toggle"])
      addEventListener(event, () => touched(false), { capture: true, passive: true });
    world.navigation?.addEventListener?.("currententrychange", () => touched());
    return {
      remember() {
        observe();
        const begin = performance.now();
        memory.push([new Date().toISOString(), look()]);
        measured(performance.now() - begin);
        if (memory.length > 8) memory.shift();
      },
    };
  }
})();
