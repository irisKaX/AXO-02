// Compare Chrome properties, known response bytes and controlled HTTP headers, independently of AXO.
import { setup, k, save, image } from './panel.mjs';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
const url = 'https://www.o2.cz/osobni/zrcadlo',
  size = 31237,
  png = image(67, 53, [250, 128, 60], size);
let headers = {};
const env = await setup(({ path }) => {
  if (path === '/osobni/zrcadlo')
    return {
      headers: { 'cache-control': 'no-store', ...headers },
      body: '<!doctype html><html lang="cs"><head><title>Kontrola</title></head><body><h1>Kontrola</h1><picture><source media="(min-width:500px)" srcset="/wide.png"><img alt="frame" src="/narrow.png"></picture><img src="/wide.png" alt="copy"><img src="https://images.example.test/no.png" alt="third"></body></html>',
    };
  if (path === '/wide.png' || path === '/no.png')
    return { headers: { 'content-type': 'image/png' }, body: png, gzip: true };
  return null;
});
const cases = [
  [
    'relative',
    './plan',
    'nofollow',
    'width=device-width, initial-scale=1',
    { Link: '</origin>; rel="canonical"' },
  ],
  [
    'same-scheme',
    'https:plan',
    'index',
    'width=device-width, initial-scale=xxx',
    { Link: '</other>; rel="canonical"; anchor="/different"' },
  ],
  [
    'one-slash',
    'https:/osobni/zrcadlo',
    'unavailable_after: neurceno',
    'minimum-scale=wrong, width=device-width',
    {},
  ],
  ['header', '/osobni/zrcadlo', 'index', 'width=device-width', { 'X-Robots-Tag': 'googlebot: noindex' }],
  [
    'unknown-date',
    '//www.o2.cz/osobni/zrcadlo',
    'index',
    'width=0',
    { 'X-Robots-Tag': 'unavailable_after: invalid' },
  ],
  [
    'scope',
    '/next',
    'index',
    'width=device-width',
    { 'X-Robots-Tag': 'bingbot: noindex, unavailable_after: 2020-03-01T10:00:00Z' },
  ],
  [
    'two-fields',
    '/next',
    'index',
    'width=device-width',
    { 'X-Robots-Tag': ['bingbot: noindex', 'unavailable_after: 2020-03-01T10:00:00Z'] },
  ],
  ['valid-expired', '/next', 'unavailable_after: 2020-03-01T10:00:00Z', 'initial-scale=1', {}],
  [
    'mixed',
    '/next',
    'index',
    'width=device-width',
    { Link: '</one>; title="intro; rel=canonical; word"; rel="alternate"' },
  ],
  ['missing', null, null, null, {}],
];
const out = { ...env.info, rows: [] };
try {
  const { tab, p, state, ready, check } = await env.open('zrcadlo');
  const img = (await state()).data.sections.images;
  out.images = {
    size,
    gzipBytes: gzipSync(png).length,
    requests: env.server.seen.filter((r) => r.path.endsWith('.png')).map((r) => r.path),
    oracle: await tab.evaluate(() =>
      [...document.images].map((i) => {
        const r = performance.getEntriesByName(i.currentSrc).at(-1);
        return [i.alt, i.currentSrc, i.naturalWidth, r?.decodedBodySize, r?.encodedBodySize, r?.transferSize];
      }),
    ),
    rows: img.items.map((i) => [
      i.id,
      i.alt.value,
      i.selected,
      i.file.state,
      i.file.bytes,
      i.file.fileId,
      i.file.reason,
    ]),
    files: img.files,
    summary: img.fileSummary,
  };
  for (const [id, href, robots, viewport, http] of cases) {
    headers = http;
    const actual = await tab.evaluate(
      ({ href, robots, viewport, id }) => {
        document.head.querySelectorAll('base,link,meta').forEach((e) => e.remove());
        const add = (name, attrs) => {
          const el = document.createElement(name);
          Object.assign(el, attrs);
          document.head.appendChild(el);
          return el;
        };
        add('base', { href: '/novy/' });
        let link;
        if (href !== null) link = add('link', { rel: 'CaNoNiCaL', href });
        if (robots !== null) add('meta', { name: 'robots', content: robots });
        if (viewport !== null) add('meta', { name: 'viewport', content: viewport });
        if (id === 'mixed') {
          add('link', { rel: 'canonical', href: '/jina' });
          add('meta', { name: 'viewport', content: 'width=320' });
          add('meta', { name: 'GoogleBot', content: 'none' });
        }
        return link?.href ?? null;
      },
      { href, robots, viewport, id },
    );
    await p.evaluate(() => api.refresh());
    await ready();
    const pre = (await state()).data,
      unverified = pre.sections.robots.signal;
    const start = env.server.seen.length;
    await p.evaluate(() => api.checkHeaders());
    const s = await state(),
      d = s.data.sections,
      m = d.metadata,
      bot = d.robots,
      seen = m.canonical.items[0]?.url ?? null;
    const row = {
      id,
      href,
      actual,
      seen,
      same: actual === seen,
      canonical: [m.canonical.state, m.canonical.relation, m.canonical.items.map((x) => x.url)],
      viewport: [m.viewport.state, m.viewport.items.map((x) => [x.values, x.invalid])],
      before: [unverified.code, unverified.color],
      rules: bot.items.map((x) => x.rules),
      after: [bot.signal.code, bot.signal.color, bot.signal.decidedBy],
      headers: bot.headers,
      requests: env.server.seen
        .slice(start)
        .filter((x) => x.path === '/osobni/zrcadlo')
        .map((r) => [r.method, !!r.headers.cookie]),
    };
    out.rows.push(row);
    console.log(id, actual, seen, row.before, row.after, row.viewport[0]);
    save('seo', out);
  }
  out.events = await check();
  save('seo', out);
  assert(out.images.oracle[0][1].endsWith('/wide.png'));
} finally {
  await env.close();
}
