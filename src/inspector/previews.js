// Pictures of the whole source page as a new load of its public address looks in
// three widths. Chrome itself lays the page out for every width in a temporary
// anonymous window in the background, apart from the session of the user. Needs the
// `debugger` permission and the user's consent with anonymous windows.
// The source tab is never touched, the focus never moved, nothing is stored.
export const PROFILES = {
  desktop: { width: 1440, height: 810, mobile: false },
  tablet: { width: 768, height: 1024, mobile: true },
  mobile: { width: 390, height: 844, mobile: true },
};
export const PREVIEW_REASONS = {
  NEEDS_PREVIEW_PACKAGE: "Snímky umí jen testovací balíček AXO se snímky, který má oprávnění debugger.",
  NO_ANALYSIS: "Snímky patří k analyzované stránce. Nejdřív spusťte analýzu.",
  SOURCE_CHANGED: "Zdrojová karta už ukazuje jinou stránku. Spusťte analýzu znovu.",
  ADDRESS_HIDDEN: "Adresa stránky obsahuje citlivý údaj, proto se znovu nenačítá.",
  ANONYMOUS_NOT_ALLOWED: "Snímky vznikají v anonymním okně, aby v nich nebyl obsah vašeho účtu. V podrobnostech rozšíření AXO na chrome://extensions zapněte Povolit v anonymním režimu.",
  ANONYMOUS_IN_USE: "Je otevřené jiné anonymní okno, ve kterém může být někdo přihlášený. Zavřete ho a pořiďte snímek znovu.",
  NOT_ISOLATED: "Chrome stránku neotevřel odděleně od přihlášení, snímek proto nevznikl.",
  REDIRECTED_AWAY: "Adresa vede na stránku, kterou AXO nesnímá.",
  LOAD_FAILED: "Stránku se nepodařilo znovu načíst.",
  HTTP_ERROR: "Server vrátil místo stránky chybu.",
  NOT_HTML: "Na adrese není webová stránka.",
  TIMEOUT: "Snímek se nepodařilo pořídit včas.",
  WRONG_VIEWPORT: "Chrome stránku nevykreslil v požadované šířce.",
  NAVIGATED: "Stránka během snímání přešla jinam.",
  TAB_CLOSED: "Dočasná karta byla zavřená.",
  DEBUGGER_REFUSED: "Chrome nedovolil připojení k dočasné kartě.",
  DEBUGGER_DETACHED: "Snímání ukončil Chrome nebo uživatel v liště o ladění.",
  CAPTURE_FAILED: "Chrome snímek nevytvořil.",
  CANCELLED: "Snímání bylo zrušené.",
};
export const PREVIEW_LIMITS = {
  HEIGHT_LIMIT: "Stránka je delší než limit, snímek ukazuje jen její začátek.",
  STILL_GROWING: "Stránka při rolování stále přidávala obsah, snímek ukazuje jen část.",
  CONTENT_CHANGED: "Výška stránky se během snímání změnila, konec snímku nemusí odpovídat.",
  IMAGES_NOT_LOADED: "Některé obrázky se do snímání nenačetly.",
  LOAD_NOT_FINISHED: "Stránka se nenačetla celá v časovém limitu.",
  HORIZONTAL_OVERFLOW: "Obsah přesahuje šířku zařízení, přesah na snímku není.",
  NO_DEVICE_WIDTH: "Stránka se nepřizpůsobila šířce zařízení, snímek ji ukazuje zmenšenou jako telefon.",
  REDIRECTED: "Adresa přesměrovala na jinou.",
};
const PARTIAL = new Set(["HEIGHT_LIMIT", "STILL_GROWING"]);
const LIMITS = { loadMs: 30000, stepMs: 20000, scrollMs: 40000, imagesMs: 6000, maxHeight: 30000, maxPixels: 40e6, tile: 4000 };

class Stop extends Error {
  constructor(code, detail) {
    super(code);
    [this.code, this.detail] = [code, detail];
  }
}
const said = (table, code) => code && { code, message: table[code] };
const bare = (address) => address?.split("#")[0];

const blank = (name) => ({ profile: name, viewport: { width: PROFILES[name].width, height: PROFILES[name].height }, state: "idle", step: null, progress: null, reason: null, run: null, image: null, limits: [] });
export function initialPreviews(available = false) {
  return {
    available, state: available ? "idle" : "unavailable",
    reason: available ? null : said(PREVIEW_REASONS, "NEEDS_PREVIEW_PACKAGE"),
    runId: 0, snapshotId: null,
    profiles: Object.fromEntries(Object.keys(PROFILES).map((name) => [name, blank(name)])),
  };
}

/**
 * source(): { address, snapshotId } of the analyzed page as it is now, or throws a code.
 * allowed(address), seal(address): the rules of the inspector. changed(previews): publish.
 */
export function createPreviews({ chrome, source, allowed, seal, changed, limits: own = {} }) {
  const limits = { ...LIMITS, ...own };
  const available = !!chrome?.debugger;
  let now = initialPreviews(available), job = null, runs = 0, keeper = null;
  const urls = new Set();

  function put(next) {
    now = next;
    changed(now);
  }
  const over = (profiles) => {
    const list = Object.values(profiles).filter((p) => p.state !== "idle");
    const some = (s) => list.some((p) => p.state === s);
    return some("waiting") || some("running") ? "running" : !list.length ? "idle" : some("error") ? "error" : some("cancelled") ? "cancelled" : some("partial") ? "partial" : "ready";
  };
  function profile(name, change) {
    const profiles = { ...now.profiles, [name]: { ...now.profiles[name], ...change } };
    put({ ...now, profiles, state: over(profiles) });
  }
  function free(image) {
    for (const url of [image?.url, image?.thumbnail?.url]) if (url && urls.delete(url)) URL.revokeObjectURL(url);
  }
  const keep = (blob) => {
    const url = URL.createObjectURL(blob);
    urls.add(url);
    return url;
  };

  // The worker closes the temporary tab when this page disappears in the middle.
  function guard(message) {
    try {
      if (!keeper) {
        keeper = chrome.runtime.connect({ name: "axo-previews" });
        const mine = keeper;
        keeper.onDisconnect.addListener(() => {
          void chrome.runtime.lastError;
          if (keeper === mine) keeper = null;
        });
      }
      keeper.postMessage(message);
    } catch {
      keeper = null;
    }
  }
  function unload() {
    if (job?.tabId) chrome.tabs.remove(job.tabId).catch(() => {});
  }

  /**
   * The session of a user must never get into a picture. A comparison of addresses or
   * answers proves nothing about that, so the page is only ever loaded in an anonymous
   * window that has no other: Chrome gives it empty cookies and storages of its own and
   * throws them away with it. Where this cannot be had, there is no picture.
   */
  async function isolated() {
    if (!(await chrome.extension.isAllowedIncognitoAccess())) throw new Stop("ANONYMOUS_NOT_ALLOWED");
    // All anonymous windows share one session and somebody may be signed in there.
    if ((await chrome.windows.getAll()).some((w) => w.incognito)) throw new Stop("ANONYMOUS_IN_USE");
  }

  /** One profile in one temporary tab. Always cleans up after itself. */
  async function shoot(name, mine, address) {
    const { width, height, mobile } = PROFILES[name];
    const started = Date.now();
    const found = [];
    const limit = (code) => found.some((l) => l.code === code) || found.push(said(PREVIEW_LIMITS, code));
    let target = null, stopped = null, wake = [];
    const seen = { loaded: false, loader: null, address: null, status: null, redirects: 0 };
    const stop = (code) => {
      stopped ??= new Stop(code);
      for (const f of wake.splice(0)) f();
    };
    mine.stop = stop;
    const alive = () => {
      if (mine.cancelled) throw new Stop("CANCELLED");
      if (stopped) throw stopped;
    };
    /** Waits for a promise, but never longer than the limit and not after a cancellation. */
    const wait = async (promise, ms = limits.stepMs, code = "TIMEOUT") => {
      alive();
      let timer, wakeup;
      try {
        return await Promise.race([
          promise,
          new Promise((_, no) => (timer = setTimeout(() => no(new Stop(code)), ms))),
          new Promise((done) => wake.push((wakeup = done))).then(alive),
        ]);
      } finally {
        clearTimeout(timer);
        wake = wake.filter((f) => f !== wakeup);
      }
    };
    const send = (method, params = {}, ms) =>
      wait(chrome.debugger.sendCommand(target, method, params).catch((error) => {
        alive();
        throw new Stop("CAPTURE_FAILED", error.message);
      }), ms);
    const nap = (ms) => wait(new Promise((r) => setTimeout(r, ms)), ms + 5000);
    const step = (text, progress) => job === mine && profile(name, { step: text, progress });

    const loaded = [];
    const onEvent = (from, method, params) => {
      if (from.tabId !== target?.tabId || from.sessionId) return;
      if (method === "Page.screencastFrame") chrome.debugger.sendCommand(target, "Page.screencastFrameAck", { sessionId: params.sessionId }).catch(() => {});
      else if (method === "Page.javascriptDialogOpening") chrome.debugger.sendCommand(target, "Page.handleJavaScriptDialog", { accept: params.type === "beforeunload" }).catch(() => {});
      else if (method === "Network.requestWillBeSent" && params.type === "Document" && params.frameId === seen.frame && params.redirectResponse) seen.redirects++;
      else if (method === "Network.responseReceived" && params.type === "Document" && params.frameId === seen.frame) seen.status = params.response.status;
      else if (method === "Page.frameNavigated" && !params.frame.parentId) {
        // Before anything is drawn: a page we must not read is left at once.
        if (seen.loader && seen.fixed) return stop("NAVIGATED");
        if (params.frame.url !== "about:blank" && !allowed(params.frame.url)) return stop(params.frame.unreachableUrl ? "LOAD_FAILED" : "REDIRECTED_AWAY");
        Object.assign(seen, { loader: params.frame.loaderId, address: params.frame.url, loaded: false });
      } else if (method === "Page.navigatedWithinDocument" && params.frameId === seen.frame) {
        if (seen.fixed && bare(params.url) !== bare(seen.address)) return stop("NAVIGATED");
        if (!allowed(params.url)) return stop("REDIRECTED_AWAY");
        seen.address = params.url;
      } else if (method === "Page.loadEventFired") {
        seen.loaded = true;
        for (const f of loaded.splice(0)) f();
      }
    };
    const onDetach = (from, reason) => from.tabId === target?.tabId && stop(reason === "target_closed" ? "TAB_CLOSED" : "DEBUGGER_DETACHED");

    // Another anonymous tab shares the session of ours from the moment it opens.
    const others = new Set();
    const mixed = () => target && [...others].some((id) => id !== target.tabId) && stop("ANONYMOUS_IN_USE");
    const onTab = (tab) => {
      if (tab.incognito) others.add(tab.id);
      mixed();
    };

    try {
      step("opening", 0);
      chrome.tabs.onCreated.addListener(onTab);
      await isolated();
      alive();
      const window = await chrome.windows.create({ incognito: true, focused: false, url: "about:blank", width: 480, height: 480 }).catch(() => null);
      const fresh = window?.tabs?.[0];
      if (fresh) {
        target = { tabId: (mine.tabId = fresh.id) };
        guard({ opened: fresh.id });
      }
      if (!window?.incognito || !fresh?.incognito) throw new Stop("NOT_ISOLATED");
      mixed();
      alive();
      chrome.debugger.onEvent.addListener(onEvent);
      chrome.debugger.onDetach.addListener(onDetach);
      await wait(chrome.debugger.attach(target, "1.3").catch((e) => { throw new Stop("DEBUGGER_REFUSED", e.message); }));
      await send("Page.enable");
      await send("Network.enable");
      seen.frame = (await send("Page.getFrameTree")).frameTree.frame.id;
      await send("Emulation.setScrollbarsHidden", { hidden: true });
      await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile, screenWidth: width, screenHeight: height });
      if (mobile) await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
      // Without these two a tab in the background draws and counts time only now and then.
      await send("Emulation.setFocusEmulationEnabled", { enabled: true });
      await send("Page.startScreencast", { format: "jpeg", quality: 1, maxWidth: 32, maxHeight: 32 });

      step("loading", 0.1);
      const loading = new Promise((r) => loaded.push(r));
      const went = await send("Page.navigate", { url: address }, limits.loadMs);
      if (went.errorText) throw new Stop("LOAD_FAILED", went.errorText);
      // The zoom that the user has for this web belongs to the user's tabs only.
      await wait(chrome.tabs.setZoomSettings(target.tabId, { mode: "automatic", scope: "per-tab" }).then(() => chrome.tabs.setZoom(target.tabId, 1)).catch(() => {}));
      await wait(loading, limits.loadMs, "LOAD").catch((e) => {
        if (e.code !== "LOAD") throw e;
        limit("LOAD_NOT_FINISHED");
      });
      if (seen.status >= 400) throw new Stop("HTTP_ERROR");
      await nap(300); // a redirect made by a script comes right after the load
      let world, inWorld;
      const run = async (body, ...values) => {
        if (world !== seen.loader) {
          ({ executionContextId: inWorld } = await send("Page.createIsolatedWorld", { frameId: seen.frame, worldName: "axo-previews" }));
          world = seen.loader;
        }
        const { result, exceptionDetails } = await send("Runtime.evaluate", { expression: `(${body})(${values.map((v) => JSON.stringify(v)).join()})`, contextId: inWorld, returnByValue: true, awaitPromise: true });
        if (exceptionDetails) throw new Stop("CAPTURE_FAILED", "evaluate");
        return result.value;
      };
      if (!/html/.test(await run(() => document.contentType))) throw new Stop("NOT_HTML");
      seen.fixed = true; // from here on any other document ends the profile

      const most = Math.floor(Math.min(limits.maxHeight, limits.maxPixels / width));
      const until = Date.now() + limits.scrollMs;
      /** Scrolls and waits until the page was really drawn there: only then it asks for more. */
      const goTo = async (top) => {
        const move = async (y) => {
          scrollTo({ top: y, left: 0, behavior: "instant" });
          const drawn = await new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => r(true), 30))); setTimeout(() => r(false), 700); });
          return [drawn, Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight ?? 0)];
        };
        let [drawn, tall] = await run(move, top);
        if (!drawn) {
          // A busy browser leaves out the frames of a tab in the background. A picture makes one.
          await send("Page.captureScreenshot", { format: "jpeg", quality: 1 });
          [, tall] = await run(move, top);
        }
        return tall;
      };
      let y = 0, full = 0, first = 0, late = false;
      for (;;) {
        full = await goTo(y);
        first ||= full;
        step("scrolling", 0.2 + 0.4 * Math.min(1, y / Math.min(full, most)));
        if (Date.now() > until) { late = true; break; }
        if (y + height < Math.min(full, most)) y += Math.round(height * 0.75);
        else {
          // The end counts only when nothing more comes. A page without an end stops at the limit.
          if (full >= most) break;
          await nap(500);
          if ((await goTo(y)) <= full) break;
        }
      }
      const reached = Math.min(full, y + height);
      const endless = late || (full >= most && full > first * 1.5);
      step("settling", 0.6);
      await run(() => Promise.race([document.fonts?.ready.then(() => 1), new Promise((r) => setTimeout(r, 3000))]));
      const absent = () => run((bottom) => {
        const list = [...document.images].filter((i) => {
          // Images beside the screen, as in a carousel, never load and are not in the picture.
          const { top, left, right, width } = i.getBoundingClientRect();
          return !i.complete && width && right > 0 && left < innerWidth && top + scrollY < bottom && i.checkVisibility({ visibilityProperty: true, opacityProperty: true });
        });
        return [list.length, list[0] ? Math.max(0, Math.round(list[0].getBoundingClientRect().top + scrollY - innerHeight / 2)) : 0];
      }, most);
      const imagesUntil = Date.now() + limits.imagesMs;
      let [missing, at] = await absent();
      while (missing && Date.now() < imagesUntil) {
        await goTo(at);
        await nap(100);
        [missing, at] = await absent();
      }
      if (missing) limit("IMAGES_NOT_LOADED");
      await goTo(0);
      await nap(350);

      const look = () => run(() => {
        const e = document.documentElement;
        return {
          innerWidth, innerHeight, layoutWidth: e.clientWidth, dpr: devicePixelRatio, screenWidth: screen.width,
          pageWidth: Math.max(e.scrollWidth, document.body?.scrollWidth ?? 0), pageHeight: Math.max(e.scrollHeight, document.body?.scrollHeight ?? 0),
          touch: navigator.maxTouchPoints > 0, coarsePointer: matchMedia("(pointer: coarse)").matches, visible: document.visibilityState === "visible",
        };
      });
      const measured = await look();
      if (measured.dpr !== 1 || (measured.layoutWidth !== width && !(mobile && measured.layoutWidth > width))) throw new Stop("WRONG_VIEWPORT");
      const scale = width / measured.layoutWidth;
      if (scale !== 1) limit("NO_DEVICE_WIDTH");
      if (measured.pageWidth > measured.layoutWidth + 1) limit("HORIZONTAL_OVERFLOW");
      const whole = Math.max(measured.pageHeight, Math.round(height / scale));
      let bottom = Math.min(whole, Math.floor(most / scale));
      if (late) bottom = Math.min(bottom, reached);
      if (bottom < whole || late) limit(endless ? "STILL_GROWING" : "HEIGHT_LIMIT");

      // Every part is one drawing of the page scrolled to its top, so a fixed or a
      // sticky bar is in its first place only.
      const parts = [];
      for (let top = 0; top < bottom; top += limits.tile) {
        step("capturing", 0.7 + (0.25 * top) / bottom);
        const { data } = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: top, width: measured.layoutWidth, height: Math.min(limits.tile, bottom - top), scale } });
        parts.push(await (await fetch("data:image/png;base64," + data)).blob());
      }
      const after = await look();
      if (after.layoutWidth !== measured.layoutWidth) throw new Stop("WRONG_VIEWPORT");
      if (after.pageHeight !== measured.pageHeight) limit("CONTENT_CHANGED");
      alive();
      if (!allowed(seen.address)) throw new Stop("REDIRECTED_AWAY");
      const open = (await chrome.windows.getAll({ populate: true })).filter((w) => w.incognito).flatMap((w) => w.tabs);
      if (open.some((t) => t.id !== target.tabId)) throw new Stop("ANONYMOUS_IN_USE");
      if (bare(seen.address) !== bare(address)) limit("REDIRECTED");
      const picture = await join(parts, width, Math.min(width / measured.layoutWidth, 1) * bottom, height);
      alive();
      return {
        limits: found,
        state: found.some((l) => PARTIAL.has(l.code)) ? "partial" : "ready",
        picture: { ...picture, complete: bottom >= whole && !late, pageHeightCssPx: whole, capturedHeightCssPx: bottom },
        run: {
          requestedUrl: seal(address), finalUrl: seal(seen.address), redirected: bare(seen.address) !== bare(address), redirects: seen.redirects, status: seen.status,
          startedAt: new Date(started).toISOString(), capturedAt: new Date().toISOString(), durationMs: Date.now() - started,
          load: "new-load", session: "anonymous",
          mode: { mobile, touch: measured.touch, userAgent: "desktop" },
          measured: { innerWidth: measured.innerWidth, innerHeight: measured.innerHeight, layoutWidth: measured.layoutWidth, dpr: measured.dpr, pageWidth: measured.pageWidth, pageHeight: measured.pageHeight, coarsePointer: measured.coarsePointer },
        },
      };
    } finally {
      mine.stop = null;
      chrome.tabs.onCreated.removeListener(onTab);
      if (target) {
        chrome.debugger.onEvent.removeListener(onEvent);
        chrome.debugger.onDetach.removeListener(onDetach);
        await chrome.debugger.detach(target).catch(() => {});
        await chrome.tabs.remove(target.tabId).catch(() => {});
        if (job === mine) guard({ closed: target.tabId });
        mine.tabId = null;
      }
    }
  }

  async function join(parts, width, expected, viewportHeight) {
    const bitmaps = [];
    try {
      for (const part of parts) bitmaps.push(await createImageBitmap(part));
      const height = bitmaps.reduce((n, b) => n + b.height, 0);
      if (bitmaps.some((b) => b.width !== width) || Math.abs(height - expected) > parts.length) throw new Stop("CAPTURE_FAILED", "size");
      let blob = parts[0];
      if (parts.length > 1) {
        const canvas = new OffscreenCanvas(width, height);
        const paint = canvas.getContext("2d");
        let y = 0;
        for (const b of bitmaps) {
          paint.drawImage(b, 0, y);
          y += b.height;
        }
        blob = await canvas.convertToBlob({ type: "image/png" });
        canvas.width = canvas.height = 0;
      }
      // The first screen in a small size, for an overview.
      const shown = Math.min(viewportHeight, bitmaps[0].height), small = Math.min(width, 240);
      const thumb = new OffscreenCanvas(small, Math.round((shown * small) / width));
      thumb.getContext("2d").drawImage(bitmaps[0], 0, 0, width, shown, 0, 0, thumb.width, thumb.height);
      return { blob, width, height, small: await thumb.convertToBlob({ type: "image/png" }), smallWidth: thumb.width, smallHeight: thumb.height };
    } finally {
      for (const b of bitmaps) b.close();
    }
  }

  function end(mine) {
    if (job !== mine) return;
    job = null;
    globalThis.removeEventListener?.("pagehide", unload);
    clearInterval(mine.beat);
    const old = keeper;
    keeper = null;
    old?.disconnect();
  }

  async function capture(names = Object.keys(PROFILES)) {
    if (!available) return;
    names = [].concat(names).filter((n) => PROFILES[n]);
    if (job || !names.length) return;
    const mine = (job = { cancelled: false, names, stop: null, tabId: null });
    globalThis.addEventListener?.("pagehide", unload);
    mine.beat = setInterval(() => guard({ alive: true }), 20000); // the worker must not fall asleep
    const runId = ++runs;
    const fail = (name, code) => profile(name, { state: code === "CANCELLED" ? "cancelled" : "error", step: null, progress: null, reason: said(PREVIEW_REASONS, code) });
    for (const name of names) free(now.profiles[name].image);
    const waiting = Object.fromEntries(names.map((name) => [name, { ...blank(name), state: "waiting" }]));
    put({ ...now, runId, state: "running", reason: null, profiles: { ...now.profiles, ...waiting } });
    try {
      for (const name of names) {
        if (job !== mine) return;
        try {
          if (mine.cancelled) throw new Stop("CANCELLED");
          profile(name, { state: "running", step: "opening", progress: 0 });
          const { address, snapshotId } = await source();
          if (now.snapshotId !== snapshotId) put({ ...now, snapshotId });
          const { picture, ...result } = await shoot(name, mine, address);
          if (job !== mine) return;
          // The page may have gone on while its picture was being made.
          const still = await source();
          if (job !== mine) return;
          if (still.snapshotId !== snapshotId || still.address !== address) throw new Stop("SOURCE_CHANGED");
          const { blob, small, smallWidth, smallHeight, ...sizes } = picture;
          profile(name, {
            ...result, step: null, progress: null, reason: null,
            image: { url: keep(blob), type: "image/png", bytes: blob.size, ...sizes, thumbnail: { url: keep(small), width: smallWidth, height: smallHeight } },
          });
        } catch (error) {
          if (job !== mine) return;
          if (!(error instanceof Stop) && !error?.code) console.error("AXO snímek", error?.name ?? "error");
          fail(name, PREVIEW_REASONS[error?.code] ? error.code : "CAPTURE_FAILED");
        }
      }
    } finally {
      end(mine);
    }
  }
  function cancel() {
    if (!job) return;
    job.cancelled = true;
    job.stop?.("CANCELLED");
  }
  /** The pictures no longer belong to what the source tab shows. */
  function discard() {
    const mine = job;
    cancel();
    if (mine) end(mine);
    for (const p of Object.values(now.profiles)) free(p.image);
    const had = Object.values(now.profiles).some((p) => p.state !== "idle");
    now = { ...initialPreviews(available), runId: runs };
    return had;
  }
  return { get: () => now, capture, cancel, discard };
}
export const refuseSource = (code) => {
  throw new Stop(code);
};
