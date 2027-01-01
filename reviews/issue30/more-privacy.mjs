// Same nine unmodified inputs as #19, on the integrated UI. No recorded values.
import { begin, until, board, save, pause } from './chrome.mjs';
import { plan, documentFor } from './matrix.mjs';
import { randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const src = execFileSync('git', ['show', '382215cce5f5d4135c5e36e7158f53ffd65fad0e:reviews/issue19/privacy.mjs'], {
  encoding: 'utf8',
});
const { cases } = await import(
  'data:text/javascript;base64,' +
    Buffer.from('export ' + src.slice(src.indexOf('const cases ='), src.indexOf('verifyPackage();'))).toString(
      'base64',
    )
);
const secrets = new Map(),
  output = {};
const env = await begin({ serve: () => ({ body: documentFor(plan(683)) }) });
try {
  const { ctx, load, icon } = env;
  const scan = (label, x) => {
    const s = JSON.stringify(x)?.toLowerCase() ?? '';
    for (const [id, pair] of secrets)
      if (pair.some((z) => s.includes(z)) && !output[id].hits.includes(label)) output[id].hits.push(label);
  };
  ctx.on('console', (e) => scan('console', e.text()));
  ctx.on('request', (r) => scan('request', [r.url(), r.headers(), r.postData()]));
  const tab = await load('/osobni/soukromi'),
    p = await icon(tab);
  for (const [id, fixture] of Object.entries(cases)) {
    const words = [0, 1].map(() => randomBytes(8).toString('hex'));
    secrets.set(id, words);
    const item = (output[id] = { hits: [] });
    const [body, head = ''] = fixture(words);
    await tab.setContent(documentFor(plan(683) + body, head));
    await pause(380);
    const prev = await board(p);
    if (prev.view === 'home') await p.click('#scan-action');
    else await p.click('#refresh');
    await p.waitForFunction((n) => Number(document.querySelector('#board').dataset.request) > n, prev.request);
    await until(p, ['ready']);
    if (prev.view === 'home') await p.click('#scan-action');
    await p.waitForSelector('#work:visible');
    await pause(250);
    await p.click('[data-card=prices]');
    item.retained = /683\s*Kč/.test(await p.locator('#detail').innerText());
    scan('panel', await p.content());
    await p.click('#detail-close');
    await p.click('[data-card=metadata]');
    scan('metadata', await p.content());
    await p.click('#detail-close');
    for (const target of [tab, p])
      scan(
        'storage',
        await target.evaluate(async () => [
          document.cookie,
          { ...localStorage },
          { ...sessionStorage },
          await indexedDB.databases(),
          await caches.keys(),
        ]),
      );
    item.request = (await board(p)).request;
    save('more-privacy', { info: env.info, output });
  }
} finally {
  await env.close();
}
console.log(output);
if (Object.values(output).some((x) => x.hits.length || !x.retained)) process.exitCode = 1;
