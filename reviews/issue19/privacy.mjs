import { randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';
import { root, save, validate } from './common.mjs';
import { original, nav, launch, trigger, reload, instrument, verifyPackage } from './mv3.mjs';
import { plan, documentFor } from './matrix.mjs';
const cases = {
  split: (s) => ['<p>Vaše heslo zní <span>' + s[0] + '</span><i>' + s[1] + '</i>.</p>'],
  meta: (s) => ['', '<meta name="description" content="Heslo je ' + s.join('') + '">'],
  ld: (s) => [
    '',
    '<script type="application/ld+json">' +
      JSON.stringify({ '@type': 'Article', description: 'Heslo je ' + s.join('') }) +
      '</script>',
  ],
  hidden: (s) => ['<details><summary>Kontrola</summary><p>Vaše heslo je ' + s.join('') + '</p></details>'],
  control: (s) => ['<input type="password" value="' + s.join('') + '"><textarea>' + s.join('') + '</textarea>'],
  login: (s) => ['<a href="/osobni/overeni?token=' + s.join('') + '">Přihlásit</a>'],
  alt: (s) => ['<img alt="Heslo je ' + s.join('') + '">'],
  aria: (s) => ['<a aria-label="Heslo je ' + s.join('') + '" href="/osobni/overeni"></a>'],
  instructions: (s) => ['<p>Zadejte prosím své heslo. Heslo je na štítku modemu.</p>'],
};
verifyPackage();
const evidence = {};
for (const [kind, path] of [
  ['source', root + '/extension-core'],
  ['zip', original],
]) {
  const app = await launch(path);
  try {
    const c = app.context;
    const tests = (evidence[kind] = {});
    const canaries = new Map();
    function scan(channel, x) {
      const text = JSON.stringify(x)?.toLowerCase() || '';
      for (const [id, words] of canaries) {
        if (words.some((w) => text.includes(w.toLowerCase())) && !tests[id].hits.includes(channel))
          tests[id].hits.push(channel);
      }
    }
    c.on('console', (e) => scan('console', e.text()));
    c.on('request', (req) => scan('request', [req.url(), req.headers(), req.postData()]));
    await c.route(/^https?:/, (r) =>
      r.request().url() === nav
        ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: documentFor(plan()) })
        : r.abort(),
    );
    const tab = await c.newPage();
    await tab.goto(nav);
    const { panel } = await trigger(app, tab);
    const monitor = await instrument(app, panel);
    for (const [id, fixture] of Object.entries(cases)) {
      const secrets = [0, 1].map(() => randomBytes(8).toString('hex'));
      canaries.set(id, secrets);
      tests[id] = { hits: [] };
      const [body, head = ''] = fixture(secrets);
      await tab.setContent(documentFor(plan(683) + body, head));
      await reload(panel);
      const { snapshot, report, state } = await monitor.full();
      assert(validate(state));
      tests[id].redacted = snapshot.redaction.applied;
      tests[id].retained = state.data.sections.prices.items.some((x) => x.current && x.amount === '683');
      for (const [channel, item] of Object.entries({
        snapshot,
        report,
        evidence: report.evidence,
        state,
        panel: await panel.locator('body').textContent(),
      }))
        scan(channel, item);
      for (const target of [tab, panel])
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
    }
    await monitor.session.detach();
  } finally {
    await app.context.close();
  }
}
save('privacy.json', evidence);
console.log(evidence.zip);
if (Object.values(evidence).some((tests) => Object.values(tests).some((x) => x.hits.length || !x.retained)))
  process.exitCode = 1;
