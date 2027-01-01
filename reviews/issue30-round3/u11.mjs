// Same U11 and same ZIP. Observe failed network calls or give Chrome a local HTTPS origin
// even for the first request opened by chrome.tabs.create outside Playwright's router.
import { chromium } from 'playwright';
import { D, save } from './chrome.mjs';
const { serve, lead } = await import(D + '/b/tests/issue20/server.mjs');
const { offers } = await import(D + '/b/tests/inspector/pages.mjs');
const local = process.argv[3] === 'local';
const server = local
  ? await serve(({ host, path }) =>
      host === 'www.o2.cz' && path === '/axo-ui/vyber-a' ? { body: offers({ letter: 'Alfa' }) } : null,
    )
  : null;
const orig = chromium.launchPersistentContext.bind(chromium);
const stats = { local, failures: [], routed: 0 };
chromium.launchPersistentContext = async (profile, opts) => {
  if (server) {
    opts.args.push(...lead(server.port));
    delete opts.proxy;
  }
  const ctx = await orig(profile, opts);
  ctx.on('requestfailed', (r) => {
    if (r.url().endsWith('/axo-ui/vyber-a')) stats.failures.push(r.failure()?.errorText);
  });
  const wrap = ctx.route.bind(ctx);
  ctx.route = (pattern, handler, ...rest) =>
    wrap(
      pattern,
      (r, ...args) => {
        if (r.request().url().endsWith('/axo-ui/vyber-a')) stats.routed++;
        return handler(r, ...args);
      },
      ...rest,
    );
  return ctx;
};
const tag = local ? 'u11-local' : 'u11-net';
process.argv = [
  'node',
  D + '/b/tests/ui/native.mjs',
  '--from',
  D + '/pkg/AXO-1.5.2-test.1.zip',
  '--only',
  'U11',
  '--out',
  D + '/' + tag + '.json',
];
try {
  await import(process.argv[1]);
} finally {
  stats.received =
    server?.seen.filter((x) => x.host === 'www.o2.cz' && x.path === '/axo-ui/vyber-a').length ?? null;
  stats.patchedLaunch = chromium.launchPersistentContext !== orig;
  save(tag + '-diag', stats);
  console.log(stats);
  await server?.close();
}
