// Public, signed-out O2 pages only. Do not retain HTML, URLs beyond the fixed inputs, or pixels.
import fs from 'node:fs';
import path from 'node:path';
const d = path.resolve(process.argv[2]),
  k = process.argv[3],
  dest = process.argv[4],
  seed = d + '/r' + k + '/reviews/issue19/';
const { trigger, verifyPackage, original, launch, delay } = await import(seed + 'mv3.mjs');
const { validate } = await import(seed + 'common.mjs');
const { live } = await import(d + '/' + k + '/tests/issue17/perf-pages.mjs');
verifyPackage();
const result = { started: new Date().toISOString(), rows: [] };
for (const [width, height, urls] of [
  [1440, 900, live],
  [390, 844, [live[0], live[1]]],
]) {
  const app = await launch(original, { width, height });
  result.browser = app.version;
  try {
    for (const address of urls) {
      const row = { address, width },
        tab = await app.context.newPage();
      result.rows.push(row);
      let panel;
      try {
        row.step = 'page';
        const response = await tab.goto(address, { timeout: 60000, waitUntil: 'domcontentloaded' });
        row.http = response?.status();
        if (!response?.ok()) continue;
        await delay(4500);
        if (!live.includes(tab.url())) {
          row.step = 'redirect';
          continue;
        }
        row.step = 'icon';
        const click = await trigger(app, tab);
        panel = click.panel;
        row.first = [
          Math.round(click.full),
          click.state.status,
          click.state.display,
          click.state.source?.tabId === click.tabId,
        ];
        row.step = 'subscription';
        await panel.evaluate(async () => {
          const { createInspector } = await import('./inspector.js');
          window.states = [];
          window.api = createInspector();
          api.subscribe((s) => states.push(s));
          await api.start();
        });
        await panel.waitForFunction(
          () =>
            api.getState().data &&
            api.getState().data.sections.images.fileSummary?.state !== 'pending' &&
            api.getState().freshness.reason !== 'CHECKING',
          null,
          { timeout: 45000 },
        );
        const s = await panel.evaluate(() => api.getState()),
          sec = s.data.sections,
          shown = sec.prices.items.filter((p) => p.current);
        row.state = [
          s.interfaceVersion,
          s.versions.collector,
          s.versions.analyzer,
          s.status,
          s.display,
          s.source.tabId === click.tabId,
        ];
        row.prices = shown.length;
        row.komfort = shown
          .filter((p) => /komfort/i.test(p.product?.name))
          .map((p) => [
            +p.amount,
            p.verdict.state,
            p.comparisons
              .filter((c) => c.source === 'faq')
              .map((c) => [c.status, c.reasonCode, c.declared != null ? +c.declared : null]),
          ]);
        row.step = 'compare';
        row.dom = await tab.evaluate(
          ({ prices, images, canon, robots, viewport }) => {
            const visible = (e) =>
              !!e &&
              e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
              e.getClientRects().length > 0;
            const find = (p) => {
              try {
                return document.querySelector(p.replace(/^\s*>\s*/, ''));
              } catch {
                return null;
              }
            };
            const stats = {
              nodes: prices.length,
              resolved: 0,
              visible: 0,
              amount: 0,
              images: 0,
              sameSrc: 0,
              bytesKnown: 0,
              sameBytes: 0,
            };
            for (const [p, a] of prices) {
              const e = find(p);
              if (!e) continue;
              stats.resolved++;
              if (!visible(e)) continue;
              stats.visible++;
              const text = (e.innerText || e.textContent).replace(/[\s\u00a0]/g, '').replaceAll(',', '.');
              if (text.includes(String(a))) stats.amount++;
            }
            const cards = [...document.querySelectorAll('article,.d3-tariff')].filter(
              (e) => visible(e) && /komfort/i.test(e.innerText),
            );
            stats.komfortCards = cards.map((e) => [
              ...new Set((e.innerText.match(/\b(?:199|249)\b/g) ?? []).map(Number)),
            ]);
            stats.faqOpen = document.querySelectorAll('.d3-faq [aria-expanded=true]').length;
            for (const [p, url, b] of images) {
              const e = find(p);
              if (!e || !e.currentSrc) continue;
              stats.images++;
              if (e.currentSrc !== url) continue;
              stats.sameSrc++;
              const sizes = new Set(
                performance
                  .getEntriesByName(e.currentSrc)
                  .map((x) => x.decodedBodySize)
                  .filter(Boolean),
              );
              if (sizes.size === 1 && b > 0) {
                stats.bytesKnown++;
                if (sizes.has(b)) stats.sameBytes++;
              }
            }
            for (const [n, input, els] of [
              ['canonical', canon, [...document.querySelectorAll('link[rel~="canonical" i]')].map((e) => e.href)],
              [
                'robots',
                robots,
                [...document.querySelectorAll('meta[name="robots" i],meta[name="googlebot" i]')].map(
                  (e) => e.content,
                ),
              ],
              [
                'viewport',
                viewport,
                [...document.querySelectorAll('meta[name="viewport" i]')].map((e) => e.content),
              ],
            ]) {
              if (input) stats[n] = [input.length, els.length, JSON.stringify(input) === JSON.stringify(els)];
            }
            return stats;
          },
          {
            prices: shown.map((p) => [p.path, p.amount]),
            images: sec.images.items
              .filter((i) => i.selected && i.kind === 'currentSrc')
              .map((i) => [i.path, i.url, i.file?.bytes]),
            canon: sec.metadata.canonical?.items?.map((c) => c.url),
            robots: sec.robots.items
              ?.filter((r) => ['robots', 'googlebot'].includes(r.agent))
              .map((r) => r.content),
            viewport: sec.metadata.viewport?.items?.map((m) => m.content),
          },
        );
        if (k === 'b') {
          const { shown, shownMeasured, files, totalBytes } = sec.images.fileSummary;
          row.files = { shown, shownMeasured, files, totalBytes };
          row.before = sec.robots.signal.code;
          row.step = 'headers';
          await panel.evaluate(() => api.checkHeaders());
          const after = await panel.evaluate(() => api.getState().data?.sections.robots);
          row.after = [after?.headers.state, after?.headers.status, after?.signal.code];
        }
        const states = await panel.evaluate(() => states);
        row.events = states.length;
        row.valid = states.every(
          (s, i) =>
            validate(s) &&
            (!s.data || s.source.tabId === click.tabId) &&
            (!i || (s.sequence > states[i - 1].sequence && s.requestId >= states[i - 1].requestId)),
        );
        row.step = 'done';
      } catch (e) {
        row.failure = e.name === 'TimeoutError' ? 'timeout' : 'check';
      } finally {
        await panel?.close().catch(() => {});
        await tab.close().catch(() => {});
        fs.writeFileSync(dest, JSON.stringify(result, null, 2) + '\n');
      }
    }
  } finally {
    await app.context.close();
  }
}
