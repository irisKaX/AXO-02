import fs from 'node:fs';
import assert from 'node:assert/strict';
import { root, parse, browser, hash, inject, save, amount, final, trace } from './common.mjs';
import { openPage, isPublicUrl, collect, settle } from '../../tests/reference/lib/browser.mjs';
import { evaluate, observed, totals, regressions } from '../../tests/visible/evaluate.mjs';
import { buildData } from '../../src/inspector/model.js';
import { html, targets } from '../../tests/issue17/perf-pages.mjs';
const smoke = process.argv.includes('--smoke');
const get = (f) => JSON.parse(fs.readFileSync(root + '/tests/' + f + '.json')).pages;
const known = new Map(
  ['puvodni-15', ...Array.from({ length: 6 }, (_, i) => 'kontrolni-' + (i + 1))]
    .flatMap((set) => get('visible/sets/' + set))
    .map((p) => [p.page, p]),
);
const pages = get('issue14/pages').map((n) => known.get(n));
assert(pages.length === 24 && pages.every((p) => isPublicUrl(p.url)));
const historic = pages.flatMap((p) => p.prices).filter((p) => p.declared != null);
const gap = /^(?:office-365\.[123]|copilot\.[23]|mobilni-tarify\.neo-10gb\.akcni|smart-tv\.(?:9|1[0-5]))$/;
const byView = {};
for (const view of ['desktop', 'mobile']) {
  const all = pages.flatMap((p) => p.prices).filter((p) => p.views.includes(view));
  const refs = historic.filter((p) => p.views.includes(view));
  const open = refs.filter((p) => gap.test(p.id));
  byView[view] = {
    all: all.length,
    withDeclaration: refs.length,
    open: open.length,
    remainder: refs.length - open.length,
  };
}
const ids = historic.filter((p) => gap.test(p.id)).map((p) => [p.id, p.amount, p.declared, p.views]);
save('reference.json', {
  origin:
    'tests/issue14/pages + tests/visible/sets; exclusions according to CANDIDATE-1.1.7-1.4.0.md, no source captures',
  byView,
  ids,
});
if (process.argv.includes('--reference')) {
  console.log(byView);
  process.exit(0);
}
const compare = await parse(),
  b = await browser();
const result = { started: new Date().toISOString(), browser: b.version(), views: [], blocked: [], errors: [] };
// Match known public facts only. Never return page text, arbitrary attributes or raw JSON-LD.
async function dom(page, s, ref) {
  const rows = [
    ...s.meta.map((m) => [m.key.startsWith('og:') ? 'og' : 'meta', m.path, m.value]),
    ...s.headings.map((h) => ['heading', h.path, h.text, h.level]),
    ...s.links
      .filter((l) => !l.private && l.url)
      .map((l) => [l.action ? 'cta' : 'link', l.path, l.url, l.labelSource === 'textContent' ? l.text : null]),
    ...s.images.filter((i) => i.kind === 'currentSrc' && i.url).map((i) => ['image', i.path, i.url, i.alt]),
    ...s.blocks.filter((v) => v.kind === 'JSON-LD' && v.raw).map((v) => ['ld', v.path, v.raw]),
    ...s.priceSources.filter((p) => p.visibility?.check).map((p) => ['price', p.path, p.amount]),
  ];
  return page.evaluate(
    ({ rows, refs }) => {
      const clean = (x) =>
        String(x ?? '')
          .replace(/\s+/g, ' ')
          .trim();
      const number = (x) => String(x ?? '').replace(/(?<=\d)[\s\u00a0\u202f](?=\d{3}(?:\D|$))/g, '');
      const present = (t, a) =>
        new RegExp('(?:^|[^0-9])' + String(a).replace('.', '[.,]') + '(?![0-9])').test(number(t));
      const stats = {};
      for (const [kind, path, expected, extra] of rows) {
        const rec = (stats[kind] ??= { checked: 0, equal: 0, unresolved: 0 });
        let el;
        try {
          el = document.querySelector(path.replace(/^\s*>\s*/, ''));
        } catch {}
        if (!el || expected == null) {
          rec.unresolved++;
          continue;
        }
        rec.checked++;
        let ok = false;
        if (kind === 'heading') ok = clean(el.textContent) === clean(expected) && el.tagName === 'H' + extra;
        if (kind === 'og' || kind === 'meta')
          ok = [el.content, el.href, el.textContent].some((v) => clean(v) === clean(expected));
        if (kind === 'link' || kind === 'cta')
          ok = el.href === expected && (extra == null || clean(el.textContent) === clean(extra));
        if (kind === 'image') ok = el.currentSrc === expected && (extra == null || el.alt === extra);
        if (kind === 'ld') ok = clean(el.textContent) === clean(expected);
        if (kind === 'price') ok = present(el.innerText || el.textContent, expected);
        if (ok) rec.equal++;
      }
      const ld = [...document.querySelectorAll('script[type^="application/ld+json" i]')];
      let invalid = 0;
      const offers = [];
      function walk(o, owner = '') {
        if (!o || typeof o !== 'object') return;
        if (o.price != null && typeof o.price !== 'object') {
          const context = [o.name, o.description, o.unitText, o.priceType, o.billingDuration].join(' ');
          offers.push({
            amount: Number(String(o.price).replace(',', '.')),
            hisense: /hisense/i.test(context + ' ' + owner),
            business: /business/i.test(o.name || ''),
            enterprise: /enterprise/i.test(owner),
            period: /měsí|month|P\d+M|rok|an(nu|nuál)|MON\b/i.test(context),
            length12: /12\s*(měs|month)|P12M/i.test(context),
          });
        }
        for (const v of Object.values(o)) walk(v, o.name || owner);
      }
      for (const el of ld) {
        try {
          walk(JSON.parse(el.textContent));
        } catch {
          invalid++;
        }
      }
      const text = document.body.innerText;
      return {
        stats,
        blocks: ld.length,
        invalid,
        refs: refs.map(([id, n, d, detail]) => [
          id,
          present(text, n),
          d == null ? null : offers.some((o) => o.amount === d),
          detail ? offers.filter((o) => o.amount === d) : undefined,
        ]),
      };
    },
    { rows, refs: ref.map((p) => [p.id, p.amount, p.declared, gap.test(p.id)]) },
  );
}
async function visit(p, view) {
  const { context, page } = await openPage(b, view, { offline: smoke });
  if (smoke)
    await context.route('**/*', (r) =>
      r.request().isNavigationRequest()
        ? r.fulfill({
            contentType: 'text/html; charset=utf-8',
            body: '<style>article{display:block}</style>' + html(targets.a, 5),
          })
        : r.abort(),
    );
  let stage = 'goto';
  try {
    const resp = await page.goto(p.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    if (!resp?.ok()) throw Error('HTTP ' + resp?.status());
    if (new URL(page.url()).pathname !== new URL(p.url).pathname) throw Error('redirect');
    stage = 'layout';
    await page.waitForTimeout(1700);
    if (!(await page.evaluate(() => document.styleSheets.length && document.body.innerText.length > 300)))
      throw Error('layout');
    stage = 'settle';
    await settle(page);
    stage = 'collect';
    const s = await collect(page, inject);
    const ref = p.prices.filter((p) => p.views.includes(view));
    stage = 'dom';
    const checks = await dom(page, s, ref);
    stage = 'compare';
    const both = compare(s),
      r = both[1];
    const rows = both.map((r) => evaluate(p, view, observed(s, r), s).rows);
    const show = (x) => [
      x.outcome,
      x.compared?.structured.seen ?? '-',
      x.compared?.structured.reason ?? x.reason,
      x.compared?.faq.seen ?? '-',
      x.compared?.structured.error ?? x.compared?.faq.error ?? null,
    ];
    const diff = regressions(...rows);
    const byId = rows[1].map((x, i) => [x.id, ...checks.refs[i].slice(1), show(rows[0][i]), show(x)]);
    assert(rows[1].every((x, i) => x.id === checks.refs[i][0]));
    const links = [];
    for (const v of r.visiblePrices)
      for (const c of v.comparisons.filter((c) => amount(c) && final(c))) {
        const t = trace(r, v, c);
        links.push([c.source, c.status, !!t.priceProof, !!t.claimProof, t.status === c.status]);
      }
    stage = 'bridge';
    const data = buildData(s, r);
    const sections = Object.fromEntries(
      Object.entries(data.sections).map(([k, a]) => [
        k,
        [
          a.count,
          a.state,
          a.items.filter((x) => x.nodeId && !s.nodes[x.nodeId]).length,
          a.items.flatMap((x) => x.findingIds ?? []).filter((id) => !data.findings[id]).length,
        ],
      ]),
    );
    const row = {
      page: p.page,
      view,
      url: p.url,
      utc: new Date().toISOString(),
      sha256: hash(JSON.stringify(s)),
      dom: checks.stats,
      ld: [checks.blocks, checks.invalid],
      sections,
      links,
      reference: rows.map(totals),
      diff,
      byId,
    };
    return row;
  } catch (e) {
    if (smoke) console.log(e);
    const reason = String(e.message).match(/HTTP \d+|net::ERR_[A-Z_]+|redirect|layout|timeout/i)?.[0] ?? e.name;
    return { page: p.page, view, url: p.url, stage, reason };
  } finally {
    await context.close();
  }
}
const jobs = (smoke ? pages.slice(0, 1) : pages).flatMap((p) => ['desktop', 'mobile'].map((view) => [p, view]));
try {
  await Promise.all(
    [0, 1, 2].map(async () => {
      for (let job; (job = jobs.shift()); ) {
        let entry = await visit(...job);
        if (entry.stage && !entry.reason.includes('TUNNEL')) entry = await visit(...job);
        result[
          !entry.stage ? 'views' : ['goto', 'layout', 'settle'].includes(entry.stage) ? 'blocked' : 'errors'
        ].push(entry);
        console.log(entry.page, entry.view, entry.stage || entry.reference[1].compared, entry.reason || '');
      }
    }),
  );
} finally {
  await b.close();
}
for (const list of [result.views, result.blocked, result.errors])
  list.sort((l, r) => l.page.localeCompare(r.page) || l.view.localeCompare(r.view));
result.exit = result.errors.length ? 2 : result.blocked.length ? 3 : 0;
save(smoke ? 'smoke.json' : 'live.json', result);
process.exitCode = result.exit;
