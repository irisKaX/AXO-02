import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
const d = path.resolve(process.argv[2]),
  seed = d + '/ra/reviews/issue19/';
const { matrix, supplemental, documentFor, faq, ld, off, plan } = await import(seed + 'matrix.mjs');
const { browser, views, locale, collect, host, hash } = await import(seed + 'common.mjs');
const { assess } = await import(seed + 'assess.mjs');
function fresh() {
  const cases = [],
    p = 827,
    name = 'Jiskra',
    iso = (date, x = 0) => new Date(Date.parse(date) + x).toISOString(),
    now = iso('2027-07-14T12:00:00+02:00');
  const code = 'Platí jen po zadání slevového kódu.',
    isic = 'Pouze pro držitele průkazu ISIC.',
    extra = 'Tuto cenu získáte výhradně při současném nákupu tabletu.',
    neg = 'Od 14. 7. 2027 už tato cena nebude v platnosti.';
  for (const q of [827, 854]) {
    const cmp = q === p ? 'PASS' : 'FAIL',
      edge = (t) => [-1, 0, 1].map((x) => ({ time: iso(t, x), want: x < 0 ? 'NONE' : cmp }));
    const card = (text = '', above = false) =>
      plan(p, name).replace(
        above ? '<strong>' : '</article>',
        '<p>' + text + '</p>' + (above ? '<strong>' : '</article>'),
      );
    const inline = (text) => plan(p, name).replace('s DPH', 's DPH. ' + text);
    const add = (id, body, head, want = 'NONE', source = 'structured') =>
      cases.push({
        id: id + '-' + q,
        html: documentFor(body, head),
        p,
        q,
        source,
        tests: Array.isArray(want) ? want : [{ time: now, want }],
      });
    const decl = (description = '', params = {}, label = 'měsíčně') =>
      ld([off(q, { description, ...params }, label)], name);
    add('control', plan(p, name), decl(), cmp);
    add('neutral', plan(p, name), decl('Služba zahrnuje zákaznickou podporu.'), cmp);
    if (p === q) add('absent', plan(p, name), '');
    for (const [id, text] of Object.entries({ code, isic, extra, neg })) {
      add('card-label-' + id, inline(text), decl());
      add('card-above-' + id, card(text, true), decl());
      add('card-after-' + id, card(text), decl());
      add('desc-' + id, plan(p, name), decl(text));
      add('name-' + id, plan(p, name), decl('', {}, 'měsíčně. ' + text));
    }
    add('opposite', inline('Tato cena neplatí pro držitele průkazu ISIC.'), decl(isic));
    add('both-isic', inline(isic), decl(isic), cmp);
    for (const t of ['2027-03-28T03:00:00+02:00', '2027-10-31T02:30:00+01:00', '2027-10-31T02:30:00+02:00']) {
      add('edge-' + t, plan(p, name), decl('', { validFrom: t }), edge(t));
    }
    const line = 'Jiskra – ' + q + ' Kč měsíčně';
    for (const open of [false, true]) {
      const f = (id, h, w = 'NONE') =>
        add('faq-' + id + (open ? '-open' : '-fold'), plan(p, name) + faq(h, open), '', w, 'faq');
      f('control', '<p>' + line + '</p>', cmp);
      for (const [id, text] of Object.entries({ code, neg })) {
        f('after-' + id, '<p>' + line + '</p><p>' + text + '</p>');
        f('above-' + id, '<p>' + text + '</p><p>' + line + '</p>');
        f('inline-' + id, '<p>' + line + '. <span>' + text + '</span></p>');
      }
    }
  }
  for (const open of [true, false])
    for (const q of [199, 249]) {
      const line = '<p>Komfort – <b>' + q + '</b> Kč měsíčně</p>',
        t = '2027-02-01T00:00:00+01:00';
      const html = documentFor(
        plan(199, 'Komfort') + faq('<p>Od 1. 2. 2027 platí nové ceny:</p>' + line, open),
        '',
        'Oneplay',
      );
      cases.push({
        id: 'numeric-' + q + (open ? '-open' : '-fold'),
        p: 199,
        q,
        source: 'faq',
        html,
        tests: [-1, 0, 1].map((x) => ({ time: iso(t, x), want: x < 0 ? 'NONE' : q === 199 ? 'PASS' : 'FAIL' })),
      });
    }
  return cases;
}
const mods = {};
for (const k of ['old', 'a', 'b']) {
  const base = d + '/' + k + '/src/';
  mods[k] = [
    (await import(base + 'analyzer/index.js')).analyze,
    (await import(base + 'inspector/model.js')).buildData,
  ];
  assert.equal(mods[k][0]({}).analyzerVersion, k === 'old' ? '1.4.1' : '1.4.2');
  assert(
    fs
      .readFileSync(d + '/' + k + '/extension-core/collect.js')
      .equals(fs.readFileSync(d + '/a/extension-core/collect.js')),
  );
}
const chrome = await browser(),
  data = {},
  counts = {};
try {
  for (const [set, cases] of [
    ['new', fresh()],
    ['matrix', matrix()],
    ['extra', supplemental()],
  ]) {
    const rows = [],
      expect =
        set === 'new'
          ? null
          : JSON.parse(fs.readFileSync(seed + (set === 'extra' ? 'extra-' : '') + 'checks.json'));
    for (const [view, viewport] of Object.entries(views)) {
      const ctx = await chrome.newContext({ ...locale, viewport }),
        page = await ctx.newPage();
      await page.route('**/*', (r) =>
        r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html>' }),
      );
      await page.goto(host + '/osobni/nezavisla-kontrola');
      for (const item of cases) {
        const { html, id, p, q, source, tests } = item;
        await page.setContent(html);
        assert((await page.locator('article strong').first().innerText()).startsWith(p + ' Kč'));
        const input = await collect(page);
        assert.equal(input.version, '1.1.7');
        assert.deepEqual(input.errors, []);
        for (const { time, want } of tests) {
          const wire = JSON.stringify({ ...input, time }),
            row = { view, id, p, q, source, time, want };
          if (expect) assert.deepEqual(Object.values(row), expect[rows.length].slice(0, 7));
          row.key =
            id.startsWith('conflict-') && time.startsWith('2027-07-15') ? (q === p ? 'PASS' : 'FAIL') : want;
          row.input = hash(wire);
          for (const [k, [analyze, build]] of Object.entries(mods)) {
            const s = JSON.parse(wire),
              r = analyze({ inputVersion: '1.0', snapshot: s });
            assert.equal(r.snapshotId, s.snapshot.id);
            assert.equal(r.documentId, s.snapshot.documentId);
            assert.equal(JSON.stringify(s), wire);
            const result = assess(build, s, r, item, want),
              ui = build(s, r).sections.prices.items.find(
                (i) => i.priceId === r.visiblePrices.find((v) => v.current && v.amount === String(p))?.id,
              );
            row[k] = {
              got: result.got,
              ui: ui?.verdict.state,
              reasons: result.reasons,
              errors: result.errors,
              amounts: result.declared,
              proof: result.details.map((x) => [x.result, x.priceProof, x.claimProof, x.claimPath]),
            };
          }
          assert.deepEqual(row.a, row.b);
          rows.push(row);
        }
      }
      await ctx.close();
    }
    if (expect) assert.equal(rows.length, expect.length);
    data[set] = rows;
    const ct = (counts[set] = { n: rows.length });
    for (const k of Object.keys(mods)) {
      const n = (f) => rows.filter((r) => f(r[k], r)).length;
      ct[k] = {
        raw: n((x, r) => x.got === r.want),
        key: n((x, r) => x.got === r.key),
        falseMatch: n((x, r) => x.got === 'PASS' && r.key !== 'PASS'),
        falseMismatch: n((x, r) => x.got === 'FAIL' && r.key !== 'FAIL'),
        missed: n((x, r) => x.got === 'NONE' && r.key !== 'NONE'),
        lost: n((x, r) => x.got !== r.key && r.old.got === r.key),
        missing: n((x) => x.got === 'MISSING'),
        errors: n((x) => x.errors.length),
      };
    }
    console.log(set, ct);
    fs.writeFileSync(d + '/prices-' + set + '.json', JSON.stringify(rows) + '\n');
  }
  fs.writeFileSync(d + '/prices.json', JSON.stringify(counts, null, 2) + '\n');
} finally {
  await chrome.close();
}
