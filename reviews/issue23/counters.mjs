// Compare the fixed 1600 ms reading with a witnessed end of the actual #13 counter.
// The server value and the statement are independent. Never infer completion from elapsed time.
import fs from 'node:fs';
import path from 'node:path';
const d = path.resolve(process.argv[2]);
const { browser, collect, host, locale, views } = await import(d + '/rb/reviews/issue19/common.mjs');
const { asServed } = await import(d + '/b/tests/issue13/component.mjs');
const analyze = (await import(d + '/b/src/analyzer/index.js')).analyze;
const chrome = await browser(),
  rows = [];
try {
  const ctx = await chrome.newContext({ ...locale, viewport: views.desktop });
  const tab = await ctx.newPage();
  await tab.route('**/*', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html>' }));
  await tab.goto(host + '/osobni/overeni');
  for (const [server, slow, pause] of [
    [108, 1, false],
    [108, 3, false],
    [110, 1, true],
  ]) {
    const data = {
      '@context': 'https://schema.org',
      '@type': 'ProductGroup',
      name: 'Televize',
      hasVariant: [
        {
          '@type': 'Product',
          name: 'Osm',
          additionalProperty: [
            { '@type': 'PropertyValue', name: 'Počet kanálů', value: 'Tarif zahrnuje 110 televizních kanálů' },
          ],
        },
      ],
    };
    await tab.setContent(
      asServed(
        '<!doctype html><html lang="cs"><head><title>Televize</title><script type="application/ld+json">' +
          JSON.stringify(data) +
          '</script></head><body><main><h1>Televize</h1><div style="height:2500px"></div><div class="d3-tariff"><h3>Osm</h3><div><span class="number d3-show--number">' +
          server +
          '</span> <span>Televizních kanálů</span></div></div><div style="height:900px"></div></main></body></html>',
      ),
    );
    await tab.evaluate(() => scrollTo(0, 0));
    const read = async () => {
      const before = await tab.evaluate(() => Number(document.querySelector('.number').textContent));
      const snapshot = await collect(tab),
        r = analyze({ inputVersion: '1.0', snapshot }).results.find((x) => x.propertyKey === 'channels.total');
      const after = await tab.evaluate(() => Number(document.querySelector('.number').textContent));
      return { before, after, status: r?.status, code: r?.reasonCode };
    };
    const initial = await read();
    await tab.evaluate(
      ({ server, slow, pause }) => {
        const node = document.querySelector('.number');
        const start = performance.now();
        window.log23 = {};
        const obs = new MutationObserver(() => {
          const value = Number(node.textContent);
          if (value === 58) log23.at58 = performance.now() - start;
          if (value > 58 && !log23.resume) log23.resume = performance.now() - start;
          if (value === server) {
            log23.end = performance.now() - start;
            obs.disconnect();
          }
        });
        obs.observe(node, { childList: true, subtree: true, characterData: true });
        window.pauseAt = pause ? 58 : null;
        runCounters(slow);
        node.scrollIntoView({ block: 'center' });
        setTimeout(() => (log23.at1600 = Number(node.textContent)), 1600);
      },
      { server, slow, pause },
    );
    if (pause) await tab.waitForFunction(() => window.log23?.at58);
    await tab.waitForTimeout(pause ? 700 : 1600);
    const sampled = await read();
    await tab.waitForFunction(() => log23.end && log23.at1600 != null, null, { timeout: 60000 });
    await tab.waitForTimeout(500);
    const completed = await read(),
      clock = await tab.evaluate(() => log23);
    rows.push({ server, slow, pause, initial, clock, sampled, completed });
    fs.writeFileSync(d + '/counters.json', JSON.stringify(rows, null, 2) + '\n');
  }
} finally {
  await chrome.close();
}
