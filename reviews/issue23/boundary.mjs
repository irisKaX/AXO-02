// Same document without mutations across a real Offer boundary. No clock or Inspector mocks.
import { setup, seed, save } from './panel.mjs';
const { plan, documentFor, ld, off } = await import(seed + 'matrix.mjs');
const env = await setup(({ path }) =>
  path === '/osobni/mez' ? { body: documentFor(plan(827, 'Jiskra'), ld([off(827)], 'Jiskra')) } : null,
);
const sample = (s, cut) => ({
  display: s.display,
  status: s.status,
  request: s.requestId,
  scanDelta: Date.parse(s.source.collectedAt) - cut,
  nowDelta: Date.now() - cut,
  prices: s.data?.sections.prices.items.map((p) => [
    p.current,
    p.amount,
    p.verdict.state,
    p.comparisons.map((c) => c.reasonCode),
  ]),
});
try {
  const { tab, p, check, ready, state } = await env.open('mez');
  const cut = await tab.evaluate(() => {
    const t = Date.now() + 15000,
      el = document.querySelector('script[type="application/ld+json"]'),
      data = JSON.parse(el.textContent);
    data.offers[0].validThrough = new Date(t).toISOString();
    el.textContent = JSON.stringify(data);
    return t;
  });
  await p.evaluate(() => api.refresh());
  await ready();
  const before = sample(await state(), cut);
  await tab.waitForTimeout(Math.max(0, cut - Date.now() + 2000));
  const automatic = sample(await state(), cut);
  await p.evaluate(() => api.checkFreshness());
  await p.waitForTimeout(1000);
  const checked = sample(await state(), cut);
  await p.evaluate(() => api.refresh());
  await ready();
  const after = sample(await state(), cut);
  const result = { before, automatic, checked, after, events: await check() };
  save('period', result);
  console.log(JSON.stringify({ before, automatic, checked, after }));
} finally {
  await env.close();
}
