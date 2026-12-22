// Runs in Chrome's isolated world. No network, clicks or form reads.
(() => {
  const clean = (s) =>
    typeof s === "string"
      ? s
          .replace(/[\w.+-]{1,64}@[\w.-]+\.[a-z]+/gi, "[e-mail]")
          .replace(
            /([?&](?:token|key|password|auth|session|code|signature)=)[^&#"\s]*/gi,
            "$1…",
          )
          .replace(/(?:\+420[ -]?)?\b\d{3}[ -]?\d{3}[ -]?\d{3}\b/g, "[telefon]")
          .replace(/(https?:\/\/)[^/\s]+@/gi, "$1")
      : s;
  // Keep valid JSON valid when masking numbers or contact details.
  function jsonSource(raw) {
    const privateKey =
      /^(password|token|email|telephone|secret|authorization|access_token)$/i;
    try {
      let changed = false;
      const value = JSON.parse(raw, (key, v) => {
        const safe = privateKey.test(key)
          ? "…"
          : typeof v === "number"
            ? v
            : clean(v);
        if (safe !== v) changed = true;
        return safe;
      });
      return changed ? JSON.stringify(value) : raw;
    } catch {
      return clean(
        raw.replace(
          /("(?:password|token|email|telephone|secret|authorization|access_token)"\s*:\s*)"(?:[^"\\]|\\.)*"/gi,
          '$1"…"',
        ),
      );
    }
  }
  function candidates(value) {
    const list = [];
    // Commas inside URLs (especially data: images) are part of the URL.
    const re = /[^,\s]\S*/g;
    for (let m; (m = re.exec(value)); ) {
      const url = m[0];
      if (url.endsWith(",")) list.push([url.replace(/,+$/, ""), ""]);
      else {
        const comma = value.indexOf(",", re.lastIndex);
        const end = comma < 0 ? value.length : comma;
        list.push([url, value.slice(re.lastIndex, end).trim()]);
        re.lastIndex = end + 1;
      }
    }
    return list;
  }
  const data = {
    url: clean(location.href),
    time: new Date().toISOString(),
    source: "Živý DOM",
    meta: [],
    blocks: [],
    headings: [],
    links: [],
    images: [],
    visible: [],
    errors: [],
    frames: 0,
  };
  const skip =
    "input,textarea,select,option,[contenteditable]:not([contenteditable=false]),[data-private]";
  function content(el, visible = false) {
    if (el.matches(skip)) return "";
    if (visible && !el.querySelector(skip))
      return el.innerText ?? el.textContent;
    if (!el.querySelector(skip + ",script,style"))
      return visible ? (el.innerText ?? el.textContent) : el.textContent;
    const copy = el.cloneNode(true);
    copy.querySelectorAll(skip + ",script,style").forEach((x) => x.remove());
    return copy.textContent;
  }
  function visit(el, path) {
    if (el.matches(skip)) return;
    const tag = el.localName;
    const attr = (k) => el.getAttribute(k);
    const text = () => clean(content(el).trim());
    const add = (group, values) => data[group].push({ path, ...values });
    try {
      if (tag === "iframe" || tag === "frame") data.frames++;
      if (tag === "title" && el.namespaceURI.endsWith("xhtml"))
        add("meta", { key: "title", value: clean(el.textContent) });
      if (el.matches('meta[name="description" i]'))
        add("meta", { key: "description", value: clean(attr("content")) });
      if (/^h[1-6]$/.test(tag))
        add("headings", { level: +tag[1], text: text() });
      if (
        el.matches("script[type]") &&
        attr("type").split(";")[0].trim().toLowerCase() ===
          "application/ld+json"
      )
        add("blocks", { kind: "JSON-LD", raw: jsonSource(el.textContent) });
      for (const [kind, scope, prop, type] of [
        ["Microdata", "itemscope", "itemprop", "itemtype"],
        ["RDFa", "typeof", "property", "typeof"],
      ]) {
        if (
          !el.hasAttribute(scope) &&
          !(el.hasAttribute(prop) && !el.closest("[" + scope + "]"))
        )
          continue;
        const fields = {},
          evidence = [];
        const nodes = el.hasAttribute(scope)
          ? el.querySelectorAll("[" + prop + "]")
          : [el];
        for (const node of nodes) {
          if (
            node.closest(skip) ||
            (node !== el &&
              node.parentElement.closest("[" + scope + "]") !== el)
          )
            continue;
          for (const name of node.getAttribute(prop).split(/\s+/)) {
            const key = name.split(/[/:#]/).pop();
            evidence.push({
              property: clean(name),
              element: node.localName,
              value: clean(
                node.getAttribute("content") ?? content(node).trim(),
              ),
            });
            if (
              [
                "name",
                "price",
                "priceCurrency",
                "description",
                "lowPrice",
                "highPrice",
              ].includes(key)
            )
              fields[key] = clean(
                node.getAttribute("content") ??
                  node.getAttribute("datetime") ??
                  content(node).trim(),
              );
          }
        }
        add("blocks", {
          kind,
          fields,
          evidence,
          type: clean(attr(type)),
          raw: clean(
            el
              .cloneNode(false)
              .outerHTML.replace(/\s(?:value|nonce|data-[\w-]+)="[^"]*"/gi, ""),
          ),
        });
      }
      if (el.matches("a[href],area[href],a[xlink\\:href]")) {
        const raw = attr("href") ?? attr("xlink:href");
        let url;
        try {
          url = new URL(raw, el.baseURI);
        } catch {}
        const anchor =
          raw.trim().startsWith("#") ||
          (url &&
            url.hash &&
            url.href.split("#")[0] === location.href.split("#")[0]);
        const action =
          el.hasAttribute("download") ||
          el.hasAttribute("onclick") ||
          attr("role") === "button";
        add("links", {
          text:
            text() ||
            clean(attr("aria-label") || el.querySelector("img")?.alt || ""),
          raw: clean(raw),
          url: clean(url?.href ?? ""),
          action,
          anchor: !!anchor || raw === "#",
          private: clean(raw) !== raw || clean(url?.href) !== url?.href,
        });
      }
      const style = getComputedStyle(el);
      const image = (kind, src, selected = false, descriptor = "") => {
        let url;
        try {
          url = src ? new URL(src, el.baseURI).href : "";
        } catch {}
        const rect = el.getBoundingClientRect();
        add("images", {
          kind,
          declared: tag === "img" ? clean(attr("src")) : undefined,
          src: clean(src),
          url: clean(url ?? ""),
          selected,
          descriptor,
          alt: tag === "img" && kind !== "CSS" ? clean(attr("alt")) : undefined,
          natural:
            tag === "img" && selected && el.naturalWidth
              ? [el.naturalWidth, el.naturalHeight]
              : null,
          size: [Math.round(rect.width), Math.round(rect.height)],
        });
      };
      if (tag === "img") {
        if (el.currentSrc) image("currentSrc", el.currentSrc, true);
        const sources =
          el.parentElement?.localName === "picture"
            ? [...el.parentElement.querySelectorAll("source"), el]
            : [el];
        for (const node of sources)
          for (const a of node.attributes) {
            if (/^(src|data-(lazy-)?(src|original|lazy|url))$/.test(a.name))
              if (
                a.name !== "src" ||
                !el.currentSrc ||
                el.src !== el.currentSrc
              )
                image(a.name, a.value);
            if (/^(data-(lazy-)?)?srcset$/.test(a.name))
              for (const [url, desc] of candidates(a.value))
                image(
                  node.localName === "source" ? "picture " + a.name : a.name,
                  url,
                  false,
                  desc,
                );
          }
        if (!el.currentSrc && !el.hasAttribute("src")) image("img", "");
      }
      if (tag === "svg") image("SVG", "", true);
      if (tag === "image" && el.href) image("SVG image", el.href.baseVal, true);
      for (const match of style.backgroundImage.matchAll(/url\("([^"]+)"\)/g))
        image("CSS", match[1]);
      if (
        el.matches(
          'h1,h2,h3,h4,h5,h6,p,span,strong,li,article,section,[class*="price" i],[class*="card" i],div',
        ) &&
        el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
      ) {
        const value = el.querySelector(skip)
          ? ""
          : clean(content(el, true).trim());
        if (
          value &&
          (value.length <= 500 || el.matches('article,[class*="card" i]'))
        ) {
          const prices = value.match(/\d[\d .,]*\s*(?:Kč|CZK|€|EUR)/gi) || [];
          const context = el
            .closest('article,section,[class*="card" i]')
            ?.querySelector("h1,h2,h3,h4,h5,h6");
          add("visible", {
            value,
            prices,
            context: context ? clean(content(context).trim()) : "",
          });
        }
      }
    } catch (e) {
      add("errors", { message: e.name });
    }
    if (el.shadowRoot) walk(el.shadowRoot, path + " › shadow");
    walk(el, path);
  }
  function walk(root, path) {
    let i = 0;
    for (const child of root.children)
      visit(child, path + " > " + child.localName + ":nth-child(" + ++i + ")");
  }
  walk(document, "");
  return data;
})();
