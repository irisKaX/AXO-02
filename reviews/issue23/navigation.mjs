// Compare the original response with a later anonymous fetch and cross a robots date in the open panel.
import { setup, save } from './panel.mjs';
let stateOnServer = 'ordinary';
const env = await setup(({ path }) => {
  if (path === '/osobni/odkaz') return { status: 302, headers: { location: '/osobni/cil' }, body: '' };
  if (path === '/osobni/cil' || path === '/osobni/chyba') {
    const missing = path.endsWith('/chyba') && stateOnServer === 'ordinary';
    const headers = { 'cache-control': 'no-store' };
    if (stateOnServer === 'other') headers['X-Robots-Tag'] = 'noindex';
    return {
      status: missing ? 404 : 200,
      headers,
      body: '<!doctype html><html lang="cs"><head><base href="/puvodni/"><title>Cíl</title><link rel="alternate CaNoNiCaL" href="cil"></head><body><h1>Cíl</h1></body></html>',
    };
  }
  return null;
});
const out = { ...env.info };
try {
  const page = await env.open('odkaz');
  const { tab, p, state, ready } = page;
  const read = async (probe = page, target = null) => {
    const s = await probe.state(),
      r = s.data?.sections.robots;
    return {
      status: [s.status, s.display, s.freshness.reason],
      response: s.data?.page.response,
      canonical: s.data?.sections.metadata.canonical.items[0]?.url,
      browser: await probe.tab.evaluate(() => document.querySelector('link').href),
      headers: [r?.headers.state, r?.headers.status],
      decision: [r?.signal.code, r?.signal.color],
      offset: target ? Date.now() - target : null,
    };
  };
  out.first = await read();
  await p.evaluate(() => api.checkHeaders());
  out.anonymous = await read();
  await tab.evaluate(() => (document.querySelector('base').href = '/zmena/'));
  await tab.waitForTimeout(1400);
  out.base = await read();
  await p.evaluate(() => api.checkFreshness());
  await tab.waitForTimeout(650);
  out.baseChecked = await read();
  const end = Date.now() + 15000;
  await tab.evaluate((ms) => {
    const node = document.createElement('meta');
    node.name = 'robots';
    node.content = 'unavailable_after: ' + new Date(ms).toISOString();
    document.head.append(node);
  }, end);
  await p.evaluate(() => api.refresh());
  await ready();
  await p.evaluate(() => api.checkHeaders());
  out.early = await read(page, end);
  if (out.early.offset >= 0) throw new Error('missed date');
  await tab.waitForTimeout(end - Date.now() + 1400);
  out.late = await read(page, end);
  await p.evaluate(() => api.checkFreshness());
  await tab.waitForTimeout(850);
  out.lateChecked = await read(page, end);
  await p.evaluate(() => api.checkHeaders());
  out.lateHeaders = await read(page, end);
  await p.evaluate(() => api.refresh());
  await ready();
  out.refreshed = await read(page, end);
  out.events = await page.check();
  save('navigation', out);
  await page.close();
  const failure = await env.open('chyba');
  out.error = await read(failure);
  stateOnServer = 'changed';
  await failure.p.evaluate(() => api.checkHeaders());
  out.changed = await read(failure);
  stateOnServer = 'other';
  await failure.p.evaluate(() => api.checkHeaders());
  out.denied = await read(failure);
  out.errorEvents = await failure.check();
  save('navigation', out);
  console.log(
    Object.entries(out)
      .filter(([, v]) => v?.decision)
      .map(([k, v]) => [k, v.status[1], v.decision[0], v.offset]),
  );
} finally {
  await env.close();
}
