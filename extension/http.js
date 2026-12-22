export async function verify(targets, signal, update, timeout = 8000) {
  const queue = [...new Set(targets)];
  async function run() {
    while (queue.length && !signal.aborted) {
      const url = queue.shift();
      const timer = AbortSignal.timeout(timeout);
      try {
        const response = await fetch(url, {
          method: "HEAD",
          credentials: "omit",
          cache: "no-store",
          referrerPolicy: "no-referrer",
          signal: AbortSignal.any([signal, timer]),
        });
        const status = response.status;
        const prefix = [401, 403, 405, 429, 501].includes(status)
          ? "Neověřeno · "
          : "";
        update(
          url,
          prefix + (response.redirected ? "Přesměrováno → " : "") + status,
        );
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
