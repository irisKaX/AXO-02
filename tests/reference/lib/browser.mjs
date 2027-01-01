// Chromium helpers shared by the offline suite, the live run and `observe`.
import { createRequire } from "node:module";
import { existsSync } from "node:fs";

const require = createRequire(import.meta.url);

function playwright() {
  for (const name of ["playwright", "playwright-core", "/opt/node-tools/node_modules/playwright"]) {
    try {
      return require(name);
    } catch (error) {
      if (error.code !== "MODULE_NOT_FOUND") throw error;
    }
  }
  throw new Error("Chybí Playwright. Spusťte: npm install --prefix tests/reference");
}

export async function launch() {
  const executablePath =
    process.env.AXO_CHROMIUM ??
    ["/opt/pw-browsers/chromium"].find((path) => existsSync(path));
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined;
  return playwright().chromium.launch({ ...(executablePath ? { executablePath } : {}), proxy });
}

export const VIEWPORTS = {
  desktop: { width: 1048, height: 900, dpr: 2 },
  mobile: { width: 390, height: 844, dpr: 1 },
};

const LIVE_HOST = "www.o2.cz";
export const isPublicUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === LIVE_HOST && !url.port && !url.username;
  } catch {
    return false;
  }
};

/** A clean, signed-out context. `serve` returns HTML for offline documents. */
export async function openPage(browser, viewport, { offline = false } = {}) {
  const { width, height, dpr } = VIEWPORTS[viewport];
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: dpr,
    locale: "cs-CZ",
    timezoneId: "Europe/Prague",
    serviceWorkers: "block",
  });
  const blocked = new Map();
  if (!offline)
    await context.route("**/*", (route) => {
      const request = route.request();
      if (request.method() === "GET" && isPublicUrl(request.url())) return route.continue();
      let host = "?";
      try {
        host = new URL(request.url()).hostname;
      } catch {}
      blocked.set(host, (blocked.get(host) ?? 0) + 1);
      return route.abort();
    });
  return { context, page: await context.newPage(), blocked };
}

/** Serve one fixture as https://www.o2.cz/… without touching the network. */
export async function openFixture(browser, viewport, html, path) {
  const opened = await openPage(browser, viewport, { offline: true });
  await opened.context.route("**/*", (route) =>
    route.request().isNavigationRequest()
      ? route.fulfill({ contentType: "text/html; charset=utf-8", body: html })
      : route.abort(),
  );
  await opened.page.goto(`https://${LIVE_HOST}${path}`);
  return opened;
}

/** Run a collect.js build the way chrome.scripting does: in an isolated world. */
export async function collect(page, script) {
  const session = await page.context().newCDPSession(page);
  try {
    const { frameTree } = await session.send("Page.getFrameTree");
    const { executionContextId } = await session.send("Page.createIsolatedWorld", {
      frameId: frameTree.frame.id,
      worldName: "axo-reference",
    });
    const { result, exceptionDetails } = await session.send("Runtime.evaluate", {
      expression: script,
      contextId: executionContextId,
      returnByValue: true,
      timeout: 30000,
    });
    if (exceptionDetails)
      throw new Error(`Collector selhal: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`);
    return result.value;
  } finally {
    await session.detach().catch(() => {});
  }
}

/** Scroll through the page so that lazy content and counters settle, then return to the top. */
export async function settle(page) {
  await page.evaluate(async () => {
    const step = Math.round(innerHeight * 0.6);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      scrollTo({ top: y, behavior: "instant" });
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
  });
  await page.waitForTimeout(2500);
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForTimeout(200);
}
