// Runs in the isolated world of the source page, right before the Collector and in
// the same injection. It remembers what the page looked like and tells the
// inspector that something changed, and in which area. No text, address or amount
// ever leaves the page this way.
(() => {
  const KEY = "__axoWatch1";
  const world = globalThis;
  const hash = (text, seed = 5381) => {
    let h = seed;
    for (let i = 0; i < text.length; i++) h = (Math.imul(h, 33) ^ text.charCodeAt(i)) | 0;
    return h;
  };
  // "12:41:07" runs by itself and is no change of the content.
  const steady = (text) =>
    text
      .replace(/\d{1,2}:\d{2}(?::\d{2})?/g, "0:00")
      .replace(/\s+/g, " ")
      .trim();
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
    for (const root of roots()) {
      const each = (selector, read) => root.querySelectorAll(selector).forEach(read);
      each("meta[name],meta[property]", (e) =>
        parts.metadata.push(e.getAttribute("name") ?? e.getAttribute("property"), e.content),
      );
      each("link[rel],base[href]", (e) => {
        const rel = (e.getAttribute("rel") ?? "base").toLowerCase();
        if (/\b(?:base|canonical|alternate|amphtml|prev|next|shortlink)\b/.test(rel) && !/stylesheet/.test(rel))
          parts.metadata.push(rel, ...["href", "hreflang", "media", "type"].map((a) => e.getAttribute(a) ?? "-"));
      });
      each('script[type="application/ld+json"]', (e) => parts.structuredData.push(e.textContent));
      each("[itemprop],[property]:not(meta)", (e) =>
        parts.structuredData.push(
          e.getAttribute("itemprop") ?? e.getAttribute("property"),
          e.getAttribute("content") ?? "",
        ),
      );
      each("h1,h2,h3,h4,h5,h6", (e) => parts.headings.push(e.tagName, steady(e.textContent)));
      each("a[href],area[href]", (e) =>
        parts.links.push(e.getAttribute("href"), steady(e.textContent)),
      );
      each("img,source,svg", (e) =>
        parts.images.push(
          e.tagName,
          e.getAttribute("src") ?? "",
          e.getAttribute("srcset") ?? "",
          e.getAttribute("alt") ?? "-",
        ),
      );
      // Which file is shown is no content: only the sizes of the files depend on it.
      each("img", (e) => parts.files.push(e.currentSrc, e.complete && e.naturalWidth > 0));
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (SKIP.has(n.parentElement?.tagName)) continue;
        const text = steady(n.data);
        if (!text) continue;
        parts.text.push(text);
        if (/\d/.test(text) || /Kč|CZK|€/.test(text)) {
          if (
            /Kč|CZK|€/.test(text) ||
            /Kč|CZK|€/.test(n.parentElement?.parentElement?.textContent.slice(0, 400) ?? "")
          )
            parts.prices.push(text, struck(n.parentElement));
        }
      }
      const shown = root === document ? document.body : root.host;
      parts.visibility.push(steady(shown?.innerText ?? ""));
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
    const observed = new WeakSet();
    const observer = new MutationObserver(() => touched());
    const observe = () => {
      for (const root of roots())
        if (!observed.has(root)) {
          observed.add(root);
          for (const event of ["load", "error"]) root.addEventListener(event, (e) => e.target?.localName === "img" && touched(), true);
          observer.observe(root, {
            subtree: true,
            childList: true,
            characterData: true,
            attributes: true,
          });
        }
    };
    // At once when the page was quiet. The timers of a tab in the background are
    // slowed down to a minute, so they only collect what follows.
    function touched() {
      if (!ports.size) return;
      // A demanding page is looked at less often: a twentieth of its time at most.
      const pause = Math.max(1000, cost * 20) - (performance.now() - last);
      if (pause <= 0) check();
      else if (!timer) timer = setTimeout(check, pause);
    }
    function check() {
      clearTimeout(timer);
      timer = 0;
      const begin = performance.now();
      observe();
      const now = look();
      last = performance.now();
      cost = last - begin;
      for (const entry of [...ports]) tell(entry, now);
    }
    function tell(entry, now) {
      const { port, base } = entry;
      try {
        if (!base) return port.postMessage({ type: "lost" });
        const areas = Object.keys(now).filter((k) => k !== "files" && now[k] !== base[k]);
        if (!areas.length && now.files !== base.files) {
          base.files = now.files;
          port.postMessage({ type: "images" });
        }
        port.postMessage(areas.length ? { type: "changed", areas } : { type: "same" });
        if (areas.length) ports.delete(entry); // said once, a new collection asks again
      } catch {
        ports.delete(entry);
      }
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
        observe();
        const now = look();
        last = performance.now();
        tell(entry, now);
      });
    });
    for (const event of ["popstate", "hashchange", "resize"]) addEventListener(event, touched);
    world.navigation?.addEventListener?.("currententrychange", touched);
    return {
      remember() {
        observe();
        memory.push([new Date().toISOString(), look()]);
        if (memory.length > 8) memory.shift();
      },
    };
  }
})();
