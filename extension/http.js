// Treat the snapshot, callers and Location as untrusted. Keep the same policy
// at link selection and immediately before every HEAD, including redirects.
export function allowedHost(url) {
  return (
    ["http:", "https:"].includes(url.protocol) &&
    url.hostname === "www.o2.cz" &&
    !url.port &&
    !url.username &&
    !url.password
  );
}

export function eligible(url) {
  if (!allowedHost(url) || url.search || url.hash) return false;
  let path;
  try {
    path = decodeURIComponent(url.pathname);
  } catch {
    return false;
  }
  return !/%|[?&#;\\@]|⟦|logout|signout|odhl[aá]|delete|remove|unsubscribe|cancel|checkout|cart|basket|k[oó]š|buy|order|confirm|activate|reset|submit|add-to|purchase|token|password|session|secret|verify|auth|login|invite|recovery/i.test(
    path,
  );
}

async function head(initial, signal) {
  let url = new URL(initial);
  const seen = new Set();
  while (eligible(url) && !seen.has(url.href) && seen.size < 6) {
    seen.add(url.href);
    const response = await fetch(url.href, {
      method: "HEAD",
      redirect: "manual",
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      signal,
    });
    // Browser Fetch generally hides Location. Never retry with auto-follow.
    if (
      response.type === "opaqueredirect" ||
      response.redirected ||
      !response.status
    )
      return "Neověřeno · nepřístupné přesměrování";
    const status = response.status;
    if ([301, 302, 303, 307, 308].includes(status)) {
      const location = response.headers.get("location");
      if (!location) return "Neověřeno · chybí cíl přesměrování";
      url = new URL(location, url);
      continue;
    }
    const prefix = [401, 403, 405, 429, 501].includes(status)
      ? "Neověřeno · "
      : "";
    return prefix + (seen.size > 1 ? "Přesměrováno → " : "") + status;
  }
  return "Neověřeno · nepovolený cíl nebo přesměrování";
}

export async function verify(targets, signal, update, timeout = 8000) {
  const queue = [...new Set(targets)];
  async function run() {
    while (queue.length && !signal.aborted) {
      const url = queue.shift();
      const timer = AbortSignal.timeout(timeout);
      try {
        const msg = await head(url, AbortSignal.any([signal, timer]));
        if (!signal.aborted) update(url, msg);
      } catch {
        if (!signal.aborted)
          update(
            url,
            "Neověřeno · " +
              (timer.aborted ? "timeout" : "blokováno nebo chyba sítě"),
          );
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, run));
}
