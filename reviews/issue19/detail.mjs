import fs from 'node:fs';
import { root, browser, inject, save, parse, hash } from './common.mjs';
import { openPage, isPublicUrl, collect, settle } from '../../tests/reference/lib/browser.mjs';
import { buildData } from '../../src/inspector/model.js';
import { observed, evaluate } from '../../tests/visible/evaluate.mjs';
import { html, targets } from '../../tests/issue17/perf-pages.mjs';
const get = (f) => JSON.parse(fs.readFileSync(root + '/tests/' + f + '.json')).pages;
const known = new Map(
  ['puvodni-15', ...Array.from({ length: 6 }, (_, i) => 'kontrolni-' + (i + 1))]
    .flatMap((set) => get('visible/sets/' + set))
    .map((p) => [p.page, p]),
);
import { unseen } from '../../src/analyzer/visibility.js';
const numbers = process.argv.includes('--numbers');
const diagnose = process.argv.includes('--diagnose');
const smoke = process.argv.includes('--smoke');
const compare = await parse(),
  b = await browser();
const result = { started: new Date().toISOString(), browser: b.version(), views: [], blocked: [] };
// Confirm display using the actual DOM node in a fresh capture. Return counts and controlled categories only.
async function inspect(page, p, view, phase) {
  const s = await collect(page, inject);
  const [old, r] = compare(s);
  const sec = buildData(s, r).sections;
  const prices = s.priceSources
    .filter((x) => x.visibility.check)
    .map((x) => {
      const v = r.visiblePrices.find((t) => t.sourceId === x.occurrenceId);
      return {
        path: x.path,
        amount: x.amount,
        visibility: x.visibility.state,
        clip: x.visibility.clip,
        status: v?.status,
        role: v?.role,
        kind: v?.kind,
        reason: v?.reasonCode,
        origin: v?.origin,
        current: v?.current,
        card: x.offer?.cardId,
        product: v?.product?.name,
        placed: !!v && String(v.amount).replace(',', '.') === String(x.amount).replace(',', '.'),
        comparisons: v?.comparisons.map((c) => [c.source, c.status, c.reasonCode]),
      };
    });
  if (numbers) {
    const counts = {},
      verify = (n) => Number(String(n).replace(/\s/g, '').replace(',', '.'));
    const sources = s.priceSources.filter((x) => x.visibility.check);
    const coords = [];
    for (const x of sources) {
      const v = r.visiblePrices.find((t) => t.sourceId === x.occurrenceId);
      const reason = ['header', 'footer', 'menu', 'navigation', 'megamenu', 'dialog', 'search'].some(
        (k) => x.areas[k],
      )
        ? 'OUTSIDE_CONTENT'
        : unseen(x, s.snapshot.viewport.width);
      const key = v
        ? String(v.amount).replace(',', '.') === String(x.amount).replace(',', '.')
          ? 'EQUAL'
          : verify(v.amount) === verify(x.amount)
            ? 'FORMATTING'
            : 'CHANGED'
        : reason || 'NO_REASON';
      counts[key] = (counts[key] ?? 0) + 1;
      if (!v && x.visibility.state === 'offscreen')
        coords.push({
          reason,
          x: Math.round(x.visibility.rect[0]),
          width: Math.round(x.visibility.rect[2]),
          viewport: s.snapshot.viewport.width,
          clip: x.visibility.clip,
          occlusion: x.visibility.occlusion,
        });
    }
    return {
      page: p.page,
      view,
      phase,
      utc: new Date().toISOString(),
      sources: sources.length,
      reported: r.visiblePrices.length,
      counts,
      coords,
    };
  }
  const args = {
    og: sec.openGraph.items.map((x) => [x.path, x.value, x.property, !!x.evidenceId]),
    actions: sec.actions.items.map((x) => [x.path, x.text, x.element, x.url]),
    ld: s.blocks.filter((x) => x.kind === 'JSON-LD').map((x) => [x.path, x.raw]),
    prices,
    refs: p.prices.filter((x) => x.views.includes(view)).map((x) => [x.id, x.amount]),
    focus: ['oneplay', 'smart-tv'].includes(p.page),
  };
  const audit = await page.evaluate(({ og, actions, ld, prices, refs, focus }) => {
    const clean = (x) =>
      String(x ?? '')
        .normalize('NFKC')
        .replace(/\s+/g, ' ')
        .trim();
    const el = (path) => {
      try {
        return document.querySelector(path.replace(/^\s*>\s*/, ''));
      } catch {
        return null;
      }
    };
    const text = clean(document.body.innerText);
    const number = (x) => clean(x).replace(/(?<=\d) (?=\d{3}(?:\D|$))/g, '');
    const present = (t, a) => {
      const n = Number(String(a).replace(',', '.'));
      if (!Number.isFinite(n)) return false;
      const pattern = String(n).replace('.', '[.,]') + (Number.isInteger(n) ? '([.,]0+)?' : '0*');
      return new RegExp('(?:^|[^0-9])' + pattern + '(?![0-9])').test(number(t));
    };
    const dom = {
      og: [og.length, 0],
      cta: [actions.length, 0],
      ctaDiff: [],
      buckets: {},
      ld: [ld.length, 0, 0, 0],
      prices: [prices.length, 0, 0],
      absent: refs.filter(([, a]) => !present(text, a)).map(([id]) => id),
      ldDiff: [],
      details: [],
    };
    for (const [path, value, name, proof] of og) {
      const node = el(path);
      if (node && clean(node.content) === clean(value) && proof && node.getAttribute('property')?.endsWith(name))
        dom.og[1]++;
    }
    for (const [path, label, kind, url] of actions) {
      const node = el(path);
      if (!node) {
        dom.ctaDiff.push({ missing: true });
        continue;
      }
      const exact = clean(node.textContent).includes(clean(label));
      const element = kind === 'link' ? node.href === url : node.matches('button,[role="button"]');
      if (exact && element) dom.cta[1]++;
      else {
        const tight = (t) => clean(t).replace(/\s+/g, '');
        const words = clean(label).split(' ');
        const names = (node.getAttribute('aria-labelledby') || '')
          .split(' ')
          .map((n) => document.getElementById(n)?.textContent)
          .join(' ');
        dom.ctaDiff.push({
          kind,
          exact,
          element,
          button: node.matches('button'),
          role: node.getAttribute('role') === 'button',
          empty: !clean(label),
          visible: node.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
          compact: tight(node.textContent).includes(tight(label)),
          words: words.every((w) => node.textContent.includes(w)),
          content: clean(node.innerText).includes(clean(label)),
          aria: [node.getAttribute('aria-label'), node.title, names, node.querySelector('img')?.alt].some(
            (t) => clean(t) === clean(label),
          ),
          masked: /skryt|redact|\*\*\*|…|citliv/i.test(String(label)),
          menu: /menu|nabídka|navigace/i.test(String(label)),
          svg: !!node.querySelector('svg'),
          digits: /[0-9]/.test(String(label)),
        });
      }
    }
    for (const [path, raw] of ld) {
      const full = el(path)?.textContent;
      if (!full || !raw) continue;
      if (clean(full) === clean(raw)) dom.ld[1]++;
      try {
        const a = JSON.parse(full),
          z = JSON.parse(raw);
        if (JSON.stringify(a) === JSON.stringify(z)) dom.ld[2]++;
        const nums = (o) =>
          !o || typeof o !== 'object'
            ? []
            : Object.entries(o).flatMap(([k, x]) =>
                /^(?:price|highPrice|lowPrice)$/.test(k) ? [Number(x)] : nums(x),
              );
        if (JSON.stringify(nums(a)) === JSON.stringify(nums(z))) dom.ld[3]++;
        if (clean(full) !== clean(raw)) {
          let change = 0,
            urls = 0,
            masked = 0,
            strings = 0,
            other = 0,
            space = 0,
            encoding = 0;
          function diff(a, z) {
            if (a === z) return;
            if (a && z && typeof a === 'object' && typeof z === 'object') {
              for (const k of new Set([...Object.keys(a), ...Object.keys(z)])) diff(a[k], z[k]);
              return;
            }
            change++;
            if (typeof a === 'string' && typeof z === 'string') {
              strings++;
              if (clean(a) === clean(z)) space++;
              if (/https?:|www\./.test(a)) urls++;
              if (/skryt|redact|\*\*\*|…|citliv/i.test(z)) masked++;
              if (/&(?:[a-z]+|#\d+);/i.test(a)) encoding++;
            } else other++;
          }
          diff(a, z);
          dom.ldDiff.push({ change, urls, masked, strings, other, space, encoding });
        }
      } catch {
        dom.ldDiff.push({ unparsed: true });
      }
    }
    for (const x of prices) {
      const node = el(x.path);
      const ok = node && present(node.innerText || node.textContent, x.amount);
      if (ok) dom.prices[1]++;
      if (x.placed) dom.prices[2]++;
      const bucket = [x.visibility, x.status ? (x.placed ? 'equal' : 'different') : 'outside', x.clip].join('/');
      dom.buckets[bucket] = (dom.buckets[bucket] ?? 0) + 1;
      if (!focus) continue;
      const a = Number(x.amount);
      if (![109, 136, 199, 1000, 12940, 17960, 9140, 399, 349, 599, 499, 799, 699].includes(a)) continue;
      let owner = '-',
        term = false,
        advance = false,
        customer = false,
        scope = node;
      for (let i = 0; scope && i < 10; i++, scope = scope.parentElement) {
        const t = clean(scope.innerText);
        if (t.length > 900) break;
        term ||= /60\s*měs/i.test(t);
        advance ||= /akontac|předem/i.test(t);
        customer ||= /pro naše/i.test(t);
        if (owner === '-')
          owner = /65E81Q/i.test(t) ? '65' : /50E79S/i.test(t) ? '50' : /komfort/i.test(t) ? 'komfort' : '-';
      }
      let clipped = false;
      const rect = node?.getBoundingClientRect();
      for (let n = node?.parentElement; n && rect; n = n.parentElement) {
        const b = n.getBoundingClientRect();
        if (
          /hidden|clip|scroll|auto/.test(getComputedStyle(n).overflowX) &&
          (rect.left >= b.right || rect.right <= b.left)
        )
          clipped = true;
      }
      const { path, card, product, amount, ...safe } = x;
      dom.details.push({
        amount: a,
        owner,
        term,
        advance,
        customer,
        clipped,
        ariaHidden: !!node?.closest('[aria-hidden="true"]'),
        carousel: !!node?.closest(
          '[class*="carousel" i],[class*="swiper" i],[class*="slide" i],[class*="slick" i]',
        ),
        visualParent: !!node?.closest('[hidden]'),
        inWidth: !!rect && rect.left < innerWidth && rect.right > 0,
        visible: !!node?.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
        name: !product
          ? null
          : /65E81Q/i.test(product)
            ? '65'
            : /50E79S/i.test(product)
              ? '50'
              : /komfort/i.test(product)
                ? 'komfort'
                : 'other',
        slot: card ? prices.findIndex((y) => y.card === card) : null,
        ...safe,
      });
    }
    return dom;
  }, args);
  const check = (report) =>
    evaluate(p, view, observed(s, report), s)
      .rows.filter((x) => x.outcome !== 'read')
      .map((x) => [x.id, x.outcome, x.reason]);
  return {
    page: p.page,
    view,
    phase,
    utc: new Date().toISOString(),
    sha256: hash(JSON.stringify(s)),
    audit,
    before: check(old),
    after: check(r),
    redaction: s.redaction.applied,
    reported: r.visiblePrices.length,
  };
}
async function run(p, view) {
  const { context, page } = await openPage(b, view, { offline: smoke });
  let stage = 'open';
  try {
    if (smoke)
      await context.route('**/*', (r) =>
        r.request().isNavigationRequest()
          ? r.fulfill({
              contentType: 'text/html; charset=utf-8',
              body: '<style>article{display:block}</style>' + html(targets.a, 5),
            })
          : r.abort(),
      );
    if (!isPublicUrl(p.url)) throw Error('URL');
    const resp = await page.goto(p.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    if (!resp?.ok() || new URL(page.url()).pathname !== new URL(p.url).pathname) throw Error('response');
    await page.waitForTimeout(1700);
    await settle(page);
    if (!(await page.evaluate(() => document.styleSheets.length && document.body.innerText.length > 300)))
      throw Error('layout');
    stage = 'inspect';
    const entries = [await inspect(page, p, view, 'settled')];
    if (p.page === 'smart-tv') {
      await page.waitForTimeout(5000);
      entries.push(await inspect(page, p, view, 'after5s'));
      const anchor = await page.evaluate(() => {
        const e = [...document.querySelectorAll('h1,h2,h3,h4,h5,p,strong,span')].find(
          (x) => x.getClientRects().length && /65E81Q/i.test(x.innerText),
        );
        e?.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
        return !!e;
      });
      await page.waitForTimeout(1300);
      entries.push(await inspect(page, p, view, anchor ? 'scroll65' : 'noAnchor'));
    }
    return entries;
  } catch (e) {
    if (smoke) console.log(e);
    return { page: p.page, view, stage, reason: e.name };
  } finally {
    await context.close();
  }
}
const jobs = (smoke ? ['oneplay'] : get('issue14/pages')).flatMap((name) =>
  ['desktop', 'mobile'].map((view) => [known.get(name), view]),
);
try {
  await Promise.all(
    [0, 1, 2, 3].map(async () => {
      for (let job; (job = jobs.shift()); ) {
        let entry = await run(...job);
        if (entry.stage) entry = await run(...job);
        if (Array.isArray(entry)) result.views.push(...entry);
        else result.blocked.push(entry);
        console.log(job[0].page, job[1], entry.stage || 'ok');
      }
    }),
  );
} finally {
  await b.close();
}
result.views.sort((a, b) => a.page.localeCompare(b.page) || a.view.localeCompare(b.view));
if (!diagnose && !numbers) {
  for (const row of result.views) {
    delete row.audit.ctaDiff;
    delete row.audit.buckets;
  }
}
save(smoke ? 'detail-smoke.json' : numbers ? 'numbers.json' : diagnose ? 'diagnosis.json' : 'detail.json', result);
if (result.blocked.length) process.exitCode = 3;
