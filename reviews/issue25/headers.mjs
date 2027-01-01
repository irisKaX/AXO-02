// Compare anonymous replies, original response and effective directives in an independent Chrome session.
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const D = resolve(process.argv[2]);
const { setup, save } = await import(D + '/prior/panel.mjs');
const unknown = 'UNCLEAR_RULE',
  yes = 'ALLOWED',
  no = 'NOINDEX_IN_HEADER';
const rule = (x) => 'unavailable_after: ' + x + 'T08:00:00Z';
const cases = [
  ['open', 'index, follow', null, yes],
  ['past', 'index', rule('2020-02-29'), no],
  ['later', rule('2096-02-29'), null, yes],
  ['meta-nonleap', rule('2099-02-29'), null, unknown],
  ['meta-april', rule('2099-04-31'), null, unknown],
  ['header-nonleap', 'index', rule('2099-02-29'), unknown],
  ['header-april', 'index', rule('2099-04-31'), unknown],
  ['meta-garbled', 'unavailable_after: neznámo', null, unknown],
  ['header-garbled', 'index', 'unavailable_after: unknown', unknown],
  ['conflict', 'index', ['googlebot: noindex', 'index'], no],
  ['elsewhere', 'index', 'bingbot: noindex', yes],
  ['two-lines', 'index', ['bingbot: noindex', 'noindex'], unknown],
  ['none', 'none', null, 'NOINDEX_IN_PAGE'],
  ['past-and-unknown', rule('2020-02-29'), rule('2099-04-31'), 'EXPIRED'],
];
const casesOut = [];
let reply = {},
  pending = null;
const env = await setup(({ path }) => {
  if (path !== '/osobni/odezva') return null;
  const answer = {
    body: '<!doctype html><html lang="cs"><head><title>Kontrola</title><meta name="robots" content="index"></head><body><h1>Kontrola</h1></body></html>',
    headers: { 'cache-control': 'no-store', ...reply },
    delay: pending?.delay || 0,
  };
  if (pending) pending.seen();
  return answer;
});
const out = { ...env.info, rows: casesOut };
try {
  const { tab, p, state, ready, check } = await env.open('odezva');
  await tab.evaluate(() => {
    document.cookie = 'fixture=present;Path=/;Secure;SameSite=Lax';
  });
  const refresh = async () => {
    await p.evaluate(() => api.refresh());
    await ready();
  };
  const measure = async () => {
    const s = await state(),
      bot = s.data?.sections.robots;
    return {
      request: s.requestId,
      sequence: s.sequence,
      status: s.status,
      display: s.display,
      header: bot?.headers.state,
      checked: bot?.headers.status,
      result: bot?.signal.code,
      color: bot?.signal.color,
      by: bot?.signal.decidedBy,
      rules: [...(bot?.items ?? []), ...(bot?.headers.robots ?? [])].flatMap((d) =>
        d.rules.map((r) => [d.agent, r.name, r.state, r.until ?? null]),
      ),
    };
  };
  for (const [id, meta, tag, want] of cases) {
    reply = tag ? { 'X-Robots-Tag': tag } : {};
    await tab.evaluate((v) => (document.querySelector('meta[name=robots]').content = v), meta);
    await refresh();
    const before = await measure();
    const n = env.server.seen.length;
    await p.evaluate(() => api.checkHeaders());
    const hits = env.server.seen
      .slice(n)
      .filter((x) => x.path === '/osobni/odezva')
      .map((x) => [x.method, !!x.headers.cookie, !!x.headers.referer]);
    const got = await measure();
    casesOut.push({ id, meta, tag, want, before: before.result, hits, ...got });
    assert.deepEqual(hits, [['GET', false, false]]);
    assert.equal(got.display, 'current');
    if (got.result !== want) console.log(id, got.result, want);
  }
  await tab.evaluate(() => (document.querySelector('meta[name=robots]').content = 'index'));
  await refresh();
  const start = await measure();
  const called = new Promise((r) => {
    pending = { seen: r, delay: 2600 };
  });
  reply = { 'X-Robots-Tag': 'noindex' };
  await p.evaluate(() => {
    window.earlier = api.checkHeaders();
  });
  await Promise.race([called, new Promise((_, no) => setTimeout(() => no(new Error('no request')), 5000))]);
  const waiting = await measure();
  pending = null;
  reply = { 'X-Robots-Tag': 'index' };
  await refresh();
  await p.evaluate(() => api.checkHeaders());
  const newer = await measure();
  await p.evaluate(() => earlier);
  const final = await measure();
  out.overlap = { start, waiting, newer, final };
  assert.equal(waiting.header, 'checking');
  assert.ok(newer.request > start.request);
  assert.equal(newer.result, 'ALLOWED');
  assert.deepEqual(newer, final);
  out.events = await check();
  save('headers', out);
  console.log('cases', casesOut.length, 'events', out.events.n);
  if (casesOut.some((row) => row.want !== row.result)) process.exitCode = 1;
} finally {
  await env.close();
}
