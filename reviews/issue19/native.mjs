import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { save, host, validate, hash, root, trace, amount, final } from './common.mjs';
import { plan, ld, off, faq, documentFor } from './matrix.mjs';
import {
  verifyPackage,
  original,
  launch,
  read,
  trigger,
  instrument,
  scripts,
  nav,
  delay,
  reload,
} from './mv3.mjs';
const files = verifyPackage();
const icon = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);
const page = (p = 683, q = 691, extra = '', head = '') =>
  documentFor(
    plan(p) +
      '<a href="/osobni/test-cen">Více o Severce</a><a role="button" href="/osobni/prejit">Změnit tarif</a>' +
      '<button type="button">Přidat službu</button><img width="71" height="43" src="/obraz.png" alt="Připojení">' +
      '<p id="deadline">Cena platí do 14. 7. 2027, 09:17.</p>' +
      extra,
    '<meta name="description" content="Dvě možnosti"><meta name="robots" content="noindex"><meta property="og:title" content="Přehled programů">' +
      '<meta property="og:image" content="/obraz.png">' +
      ld([off(q)]) +
      head,
    'Ceník ' + p,
  );
const small = (x) => ({
  status: x.status,
  display: x.display,
  title: x.source?.title,
  request: x.requestId,
  text: x.text,
});
const status = (panel) => panel.evaluate(() => [document.body.dataset.status, document.body.dataset.display]);
function validateState(s) {
  assert(validate(s), JSON.stringify(validate.errors?.slice(0, 2)));
  assert.equal(s.example, false);
  assert.equal(s.versions.analyzer, '1.4.1');
  assert.equal(s.versions.collector, '1.1.7');
  assert.equal(s.interfaceVersion, '1.0');
}
async function inspect(kind, folder) {
  const app = await launch(folder);
  const { context } = app;
  const report = { kind, files, chrome: app.version, real: app.real, permissions: app.perms };
  const sentinel = 'AxR' + randomBytes(8).toString('hex');
  const privacy = {
    console: 0,
    requests: 0,
    storage: 0,
    snapshot: 0,
    report: 0,
    state: 0,
    body: 0,
    externalRequests: 0,
  };
  const scan = (key, text) => {
    if (text.toLowerCase().includes(sentinel.toLowerCase())) privacy[key]++;
  };
  context.on('console', (m) => scan('console', m.text()));
  context.on('request', (req) => {
    const u = new URL(req.url());
    if (/^https?:$/.test(u.protocol) && ![nav, nav + '-b', host + '/obraz.png'].includes(u.href))
      privacy.externalRequests++;
    scan('requests', req.url() + JSON.stringify(req.headers()) + (req.postData() ?? ''));
  });
  await context.route(/^https?:/, (r) => {
    const url = r.request().url();
    if (url === host + '/obraz.png') return r.fulfill({ contentType: 'image/png', body: icon });
    if (url === nav || url === nav + '-b')
      return r.fulfill({ contentType: 'text/html; charset=utf-8', body: page() });
    return r.abort();
  });
  try {
    const tab = await context.newPage();
    await tab.goto(nav);
    const first = await trigger(app, tab),
      p = first.panel;
    assert.equal(first.state.display, 'current');
    assert.equal(first.state.source.url, nav);
    assert.equal(first.state.source.tabId, first.tabId);
    assert(
      first.state.text[0].includes('683') &&
        first.state.text[0].includes('691') &&
        first.state.text[0].includes('mismatch'),
    );
    const source = await scripts(app, tab, ['collect.js', 'watch.js']);
    await source.session.detach();
    const monitor = await instrument(app, p);
    const worker = await app.worker.evaluate(async () => ({
      source: await (await fetch(chrome.runtime.getURL('worker.js'))).text(),
      manifest: chrome.runtime.getManifest().version_name,
    }));
    assert.equal(hash(worker.source), files['worker.js']);
    assert.equal(worker.manifest, '1.2.0-test.1');
    report.loaded = {
      ...source.hashes,
      ...monitor.hashes,
      workerResource: hash(worker.source),
      manifest: worker.manifest,
      lines: monitor.lines,
    };
    const restored = await reload(p);
    const { state, snapshot, report: r, transitions } = await monitor.full();
    validateState(state);
    assert.equal(state.identity.snapshotId, snapshot.snapshot.id);
    assert.equal(state.identity.documentId, r.documentId);
    assert.equal(state.source.tabId, first.tabId);
    assert.equal(state.requestId, restored.requestId);
    assert.notEqual(first.state.identity.snapshotId, state.identity.snapshotId);
    assert(transitions.some((x) => x[2] === 'unconfirmed' && x[3] === 'CHECKING'));
    const d = state.data,
      sections = d.sections,
      price = sections.prices.items.find((x) => x.current);
    const decl = sections.prices.declared[0];
    const c = price.comparisons.find((x) => amount(x) && final(x));
    const proofs = trace(
      r,
      r.visiblePrices.find((x) => x.id === price.priceId),
      c,
    );
    assert.equal(price.amount, '683');
    assert.equal(decl.price, '691');
    assert.equal(price.verdict.state, 'mismatch');
    assert.equal(c.difference, 8);
    assert.equal(c.offerId, decl.offerId);
    assert.equal(c.resultId, proofs.result);
    assert.equal(decl.priceEvidenceId, proofs.claimProof);
    assert.equal(d.evidence[proofs.priceProof].occurrenceId, price.id);
    assert.equal(proofs.claimPath, '/offers/0/price');
    const groups = Object.fromEntries(Object.entries(sections).map(([k, g]) => [k, g.count]));
    for (const group of Object.values(sections)) {
      assert.equal(group.count, group.items.length);
      for (const id of group.findingIds) assert(d.findings[id]);
      for (const item of group.items) for (const id of item.findingIds ?? []) assert(d.findings[id]);
    }
    for (const f of Object.values(d.findings)) for (const id of f.evidenceIds) assert(d.evidence[id]);
    assert.deepEqual(
      sections.metadata.items.map((x) => x.value),
      ['Ceník 683', 'Dvě možnosti'],
    );
    assert.equal(sections.openGraph.items[0].value, 'Přehled programů');
    const og = sections.openGraph.items.find((x) => x.property === 'og:image');
    assert.equal(og.absoluteUrl, host + '/obraz.png');
    assert(d.evidence[og.evidenceId]);
    assert.equal(sections.headings.items[0].text, 'Ceník 683');
    assert.equal(sections.links.items[0].url, host + '/osobni/test-cen');
    assert(sections.links.items.every((l) => l.http.state === 'unavailable'));
    assert.equal(sections.robots.indexed.value, null);
    assert.equal(sections.robots.directive.index, null);
    assert(sections.actions.items.some((x) => x.element === 'button' && x.text === 'Přidat službu'));
    assert(sections.actions.items.some((x) => x.element === 'link' && x.text === 'Změnit tarif'));
    assert.equal(sections.images.items[0].alt.value, 'Připojení');
    assert.equal(sections.images.items[0].renderedSizeCssPx.width, 71);
    assert(sections.structuredData.items.some((b) => b.kind === 'JSON-LD' && b.readable === true));
    const detail = p.locator('#result details').filter({ hasText: 'FAIL' }).first();
    await detail.locator('summary').click();
    const parsed = JSON.parse(await detail.locator('pre').innerText());
    assert.equal(parsed.finding.id, c.resultId);
    assert(parsed.evidence.some((e) => e.id === proofs.claimProof));
    assert(parsed.evidence.some((e) => e.id === proofs.priceProof));
    for (const name of Object.keys(sections)) await p.selectOption('#section', name);
    for (const filter of ['PASS', 'FAIL', 'UNKNOWN', 'vše']) await p.selectOption('#filter', filter);
    const count = (await monitor.full()).count;
    assert.equal(count, 1);
    assert.equal((await read(p)).identity.snapshotId, state.identity.snapshotId);
    report.path = {
      first: small(first.state),
      after: small(restored),
      tab: first.tabId,
      identity: state.identity,
      versions: state.versions,
      transitions,
      groups,
      proofs,
      filterAndTabsAnalysisCalls: count,
      price: price.amount,
      declared: decl.price,
      verdict: price.verdict.state,
      og: og.absoluteUrl,
      evidenceCount: Object.keys(d.evidence).length,
      findings: Object.keys(d.findings).length,
    };
    // Establish the ID of the new tab while its address is still unique, then give it the very same URL.
    const second = await context.newPage();
    await second.goto(nav + '-b');
    const target = (await app.cdp.send('Target.getTargets', { filter: [{ type: 'tab' }] })).targetInfos.find(
      (t) => t.url === nav + '-b',
    );
    await second.evaluate(() => history.replaceState({}, '', location.pathname.slice(0, -2)));
    await second.setContent(page(748, 748));
    assert.equal(second.url(), tab.url());
    const created = context.waitForEvent('page');
    created.catch(() => {});
    await app.cdp.send('Extensions.triggerAction', { id: app.id, targetId: target.targetId });
    const b = await created;
    await b.waitForFunction(() => document.body.dataset.display === 'current');
    const other = await read(b);
    assert.notEqual(other.source.tabId, first.tabId);
    assert.equal(other.source.url, nav);
    assert.equal(other.source.title, 'Ceník 748');
    assert.equal(other.identity.documentId === state.identity.documentId, false);
    await p.bringToFront();
    const a = await reload(p);
    assert.equal(a.source.title, 'Ceník 683');
    assert.equal((await read(b)).source.title, 'Ceník 748');
    report.sameURL = [small(a), small(other)];
    await second.close();
    await b.waitForFunction(() => document.body.dataset.status === 'unavailable');
    assert.equal((await read(b)).text.length, 0);
    await b.close();
    const response = [];
    for (const test of ['time', 'label', 'role', 'price', 'href', 'offer', 'ld-charset', 'alt', 'heading']) {
      const extra = test === 'label' ? '<a id="label" aria-label="Původní" href="/osobni/x"></a>' : '';
      const html = page(683, 691, extra);
      await tab.setContent(
        test === 'ld-charset' ? html.replace('application/ld+json', 'application/ld+json; charset=UTF-8') : html,
      );
      await reload(p);
      const before = (await monitor.full()).state;
      await tab.evaluate((k) => {
        const $ = (s) => document.querySelector(s);
        if (k === 'time') $('#deadline').textContent = 'Cena platí do 14. 7. 2027, 13:43.';
        if (k === 'label') $('#label').setAttribute('aria-label', 'Revidovaný');
        if (k === 'role') $('a[role]').removeAttribute('role');
        if (k === 'price') $('strong').textContent = '751 Kč / měsíc';
        if (k === 'href') $('a').href = '/osobni/nove';
        if (k === 'offer' || k === 'ld-charset')
          $('script').textContent = $('script').textContent.replace('691', '735');
        if (k === 'alt') $('img').alt = 'Nové připojení';
        if (k === 'heading') $('h1').textContent = 'Upravené programy';
      }, test);
      const immediate = await status(p);
      await delay(1450);
      const automatic = await status(p);
      await p.evaluate(() => document.querySelector('#check').click());
      await delay(450);
      const forced = await status(p);
      await reload(p);
      const after = (await monitor.full()).state;
      const value = (s) => {
        const x = s.data.sections;
        return {
          time: s.data.findings,
          role: x.actions.count,
          price: x.prices.items[0]?.amount,
          href: x.links.items[0].url,
          label: x.links.items.at(-1)?.text,
          offer: x.prices.declared[0]?.price,
          'ld-charset': x.prices.declared[0]?.price,
          alt: x.images.items[0].alt.value,
          heading: x.headings.items[0].text,
        }[test];
      };
      response.push({
        test,
        immediate,
        automatic,
        forced,
        old: test === 'time' ? '09:17' : value(before),
        fresh: test === 'time' ? '13:43' : value(after),
      });
    }
    report.watch = response;
    await tab.setContent(page(683, 683, faq('<p>Severka – 691 Kč měsíčně</p>', false)));
    const mixed = await reload(p),
      actual = (await monitor.full()).state;
    const claims = actual.data.sections.prices.items[0].comparisons.filter(amount);
    report.mixed = {
      line: mixed.text[0],
      claims: claims.map((x) => [x.source, x.status, x.declared, x.resultId]),
      verdict: actual.data.sections.prices.items[0].verdict.state,
    };
    await tab.setContent(
      page(
        683,
        691,
        '<p>Heslo je <b>' +
          sentinel.slice(0, 7) +
          '</b>' +
          sentinel.slice(7) +
          '</p><input type="password" value="' +
          sentinel +
          '"><a href="/?token=' +
          sentinel +
          '">Odkaz</a>',
      ),
    );
    await reload(p);
    const protectedScan = await monitor.full();
    assert(protectedScan.snapshot.redaction.applied);
    for (const k of ['snapshot', 'report', 'state']) scan(k, JSON.stringify(protectedScan[k]));
    scan('body', await p.locator('body').textContent());
    for (const target of [tab, p]) {
      const stored = await target.evaluate(async () => ({
        local: { ...localStorage },
        session: { ...sessionStorage },
        caches: await caches.keys(),
        db: await indexedDB.databases(),
        cookie: document.cookie,
      }));
      scan('storage', JSON.stringify(stored));
      assert.equal(
        stored.caches.length +
          stored.db.length +
          Object.keys(stored.local).length +
          Object.keys(stored.session).length,
        0,
      );
    }
    report.privacy = privacy;
    await monitor.session.detach();
    report.status =
      Object.values(privacy).some(Boolean) ||
      response.some((x) => x.forced[1] === 'current') ||
      (claims.some((c) => c.status === 'FAIL') && !mixed.text[0]?.includes('691'))
        ? 'FAIL'
        : 'PASS';
    save('native-' + kind + '.json', report);
    console.log(
      kind,
      report.status,
      response.map((x) => [x.test, x.forced[1]]),
      report.mixed,
      privacy,
    );
    return report.status;
  } finally {
    await context.close();
  }
}
const states = [];
for (const [kind, path] of [
  ['source', root + '/extension-core'],
  ['zip', original],
])
  states.push(await inspect(kind, path));
if (states.includes('FAIL')) process.exitCode = 1;
