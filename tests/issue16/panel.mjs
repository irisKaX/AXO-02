import assert from 'node:assert/strict';
import { start, capture, ok, wait } from './browser.mjs';
import { origin, html, targets, pathFor, empty, broken, privateTest } from './fixtures.mjs';
import { save, signature } from './lib.mjs';

export const cases = ['a', 'b', 'changed', 'c', 'narrow', 'broken', 'empty'];
export const expected = (key) => targets[key === 'narrow' ? 'c' : key];

async function detail(box) {
  await box.locator(':scope > summary').click();
  return JSON.parse(await box.locator(':scope > pre').innerText());
}
async function identity(panel) {
  return detail(panel.locator('#status details').last());
}
const tab = (panel, index) => panel.locator('nav button').nth(index).click();
const articles = (panel) => panel.locator('section article').allInnerTexts();
async function metadata(panel, t) {
  await tab(panel, 0);
  const values = await panel.locator('section article p').allInnerTexts();
  assert.deepEqual(values, [t.title, t.description]);
  return values;
}
async function sourceDOM(page, t) {
  await page.waitForFunction(() => [...document.images].every((x) => x.complete && x.naturalWidth));
  const values = await page.evaluate(() => {
    const el = (sel) => document.querySelector(sel);
    return {
      title: document.title,
      description: el('[name=description]').content,
      heading: el('h1').innerText,
      product: el('h3').innerText,
      amount: el('strong').innerText,
      cta: el('button').innerText,
      link: el('a').innerText,
      href: el('a').href,
      alt: el('img').alt,
      selected: el('picture img').currentSrc,
      social: el('[property="og:title"]').content,
      offer: JSON.parse(el('[type="application/ld+json"]').textContent)['@graph'][0].offers[0].price,
    };
  });
  const selected = origin + '/axo-local/' + (page.viewportSize().width <= 600 ? 'narrow' : 'wide') + '.png';
  assert.deepEqual(values, {
    title: t.title,
    description: t.description,
    heading: t.heading,
    product: t.name,
    amount: t.price + ' Kč / měsíc',
    cta: t.button,
    link: t.link,
    href: origin + t.href,
    alt: t.alt,
    selected,
    social: t.social,
    offer: String(t.declared),
  });
  return values;
}

// The oracle is authored HTML plus the rendered DOM, never the counts or a replay.
async function values(panel, s, t, dom) {
  assert.deepEqual(
    s.meta.map((r) => r.value),
    [dom.title, dom.description],
  );
  assert.deepEqual(
    s.headings.map((r) => [r.level, r.text]),
    [
      [1, dom.heading],
      [3, dom.product],
    ],
  );
  assert.equal(s.priceSources.length, 1);
  const price = s.priceSources[0];
  assert.equal(price.amount, String(t.price));
  assert.equal(price.currency, 'CZK');
  assert.equal(price.offer.name, t.name);
  assert.equal(
    JSON.parse(s.blocks.find((b) => b.kind === 'JSON-LD').raw)['@graph'][0].offers[0].price,
    dom.offer,
  );
  assert(s.blocks.some((b) => b.property === 'og:title' && b.evidence[0].value === dom.social));
  assert.equal(s.links.length, 2);
  assert.equal(s.links[0].url, dom.href);
  assert(s.links[1].action);
  assert(s.additionalTexts.some((r) => r.value === t.button));
  assert(s.images.some((r) => r.selected && r.url === dom.selected));
  const meta = await metadata(panel, t);
  await tab(panel, 1);
  const blocks = await articles(panel),
    declaration = t.name + ' – měsíčně · ' + dom.offer + ' CZK';
  assert(blocks.some((s) => s.includes(declaration) && s.includes('$.@graph[0].offers[0]')));
  assert(!blocks.join('').includes(dom.social));
  const social = await detail(panel.locator('section article').first().locator('details'));
  assert.equal(social.evidence[0].value, dom.social);
  const prices = await detail(panel.locator('section > details').nth(1));
  assert.deepEqual(prices, [
    { ...price, visibility: { clippers: [], disclosures: [], hiddenReasons: [], ...price.visibility } },
  ]);
  await tab(panel, 2);
  const headings = await articles(panel);
  assert(headings[0].includes('H1 ' + dom.heading));
  assert(headings[1].includes('H3 ' + dom.product) && headings[1].includes('Přeskočená úroveň'));
  await tab(panel, 3);
  const links = await articles(panel);
  assert(links[0].includes('Interní · ' + dom.link) && links[0].includes(t.href + ' → ' + dom.href));
  assert(links[0].includes('Neověřeno'));
  assert(links[1].includes('Akce · Přepnout ' + t.letter));
  assert(!links.join('').includes(t.button));
  await tab(panel, 4);
  const images = await articles(panel);
  assert(images[0].includes('Alt: ' + dom.alt) && images[0].includes('1 × 1 · zobrazené 96 × 48'));
  assert(images.some((text) => text.includes('vybraný zdroj') && text.includes(dom.selected)));
  await tab(panel, 0);
  return {
    meta,
    heading: headings[0].split('\n')[0],
    link: links[0].split('\n').filter(Boolean).slice(0, 2),
    action: links[1].split('\n')[0],
    buttonInLinks: false,
    alt: dom.alt,
    selected: dom.selected,
    declaration,
    detail: {
      amount: prices[0].amount,
      currency: prices[0].currency,
      source: prices[0].occurrenceId,
      og: social.evidence[0].value,
    },
  };
}

async function edge(panel, s, key) {
  const sections = [];
  for (let i = 0; i < 5; i++) {
    await tab(panel, i);
    sections.push(await panel.locator('section').innerText());
  }
  const [meta, blocks, headings, links, images] = sections;
  assert(headings.includes('Chybí H1'));
  if (key === 'broken') {
    assert.deepEqual(
      s.meta.map((r) => r.value),
      ['Kopie', 'Kopie', null, ''],
    );
    assert(meta.includes('Duplicita') && meta.includes('Chybí content') && meta.includes('Prázdné'));
    assert(blocks.includes('Nečitelné JSON-LD'));
    assert(headings.includes('Přeskočená úroveň') && links.includes('Prázdný odkaz'));
    assert(images.includes('Chybí alt') && images.includes('Prázdný alt'));
  } else {
    assert.equal(s.meta.length, 0);
    assert.equal(meta.match(/Chybí/g)?.length, 2);
    assert(sections.slice(1).every((t) => t.includes('Žádné výskyty')));
  }
  await tab(panel, 0);
  return sections;
}

export async function inspect(ext, kind, engines) {
  const app = await start(ext);
  const records = {},
    snapshots = {};
  try {
    async function first(key) {
      const page = await app.context.newPage();
      await page.goto(pathFor(key));
      const opened = await app.open(page);
      const initial = await metadata(opened.panel, targets[key]);
      const id = await identity(opened.panel);
      return { ...opened, page, first: { initial, id: id.id, documentId: id.documentId, tabId: opened.tabId } };
    }
    const a = await first('a'),
      b = await first('b');
    assert.notEqual(a.tabId, b.tabId);
    async function scan(pair, key, twice = false) {
      const { page, panel } = pair,
        t = expected(key);
      const dom = t ? await sourceDOM(page, t) : null;
      const { snapshot: s, trace } = await capture(app, pair, twice);
      assert.equal(await ok(panel, page.url()), 'complete');
      assert.equal(s.url, page.url());
      const shown = await identity(panel);
      assert.deepEqual(trace.returnValue.keys, Object.keys(engines.legacy(structuredClone(s))).sort());
      assert.deepEqual(shown, {
        version: s.version,
        ...s.snapshot,
        nodes: engines.legacy(structuredClone(s)).nodes,
      });
      const ui = t ? await values(panel, s, t, dom) : await edge(panel, s, key);
      const row = { trace, identity: [shown.id, shown.documentId], input: signature(s), dom, ui };
      records[key] = row;
      snapshots[key] = s;
      assert(!JSON.stringify(s).includes('sentinel'));
      save('synthetic/' + kind + '/' + key + '.json', s);
      return row;
    }
    const initial = await scan(a, 'a');
    assert.notEqual(initial.identity[0], a.first.id);
    assert.equal(initial.identity[1], a.first.documentId);
    const other = await scan(b, 'b');
    assert.notEqual(initial.identity[1], other.identity[1]);
    // Wrong values, same cardinalities and healthy status. The production scripts stay untouched.
    assert.deepEqual(
      await a.panel.locator('nav button').allInnerTexts(),
      await b.panel.locator('nav button').allInnerTexts(),
    );
    await assert.rejects(() => metadata(a.panel, targets.b), { code: 'ERR_ASSERTION' });
    const lastStatus = () => a.panel.locator('#status').innerText();
    const stale = async (t, previous) => {
      await a.panel.bringToFront();
      await a.panel.waitForTimeout(500);
      const status = await a.panel.locator('#status').innerText();
      const old = (await a.panel.locator('section article p').allInnerTexts())[0] === t.title;
      return {
        oldTitle: old ? t.title : null,
        stillComplete: status.includes('Hotovo'),
        statusUnchanged: previous === status,
      };
    };
    const beforecontent = await lastStatus();
    await a.page.setContent(html(targets.changed));
    const content = await stale(targets.a, beforecontent);
    await b.page.bringToFront();
    const update = await scan(a, 'changed', true);
    assert.equal(update.identity[1], initial.identity[1]);
    assert.equal(update.trace.transport.nativeDocument, initial.trace.transport.nativeDocument);
    await metadata(b.panel, targets.b);
    const beforenavigation = await lastStatus();
    await a.page.goto(pathFor('c'));
    const navigation = await stale(targets.changed, beforenavigation);
    const moved = await scan(a, 'c');
    assert.notEqual(moved.identity[1], update.identity[1]);
    assert.notEqual(moved.trace.transport.nativeDocument, update.trace.transport.nativeDocument);
    await a.page.setViewportSize({ width: 390, height: 844 });
    const narrow = await scan(a, 'narrow');
    assert.equal(narrow.identity[1], moved.identity[1]);
    assert.equal(snapshots.narrow.snapshot.viewport.width, 390);
    const beforeclosed = await lastStatus();
    await a.page.close();
    const closed = await stale(targets.c, beforeclosed);
    await a.panel.locator('#reload').click();
    await wait(a.panel);
    assert((await a.panel.locator('#status').innerText()).includes('selhala'));
    assert.equal(await a.panel.locator('nav button,section > *,#status h2').count(), 0);
    await metadata(b.panel, targets.b);
    for (const [key, body] of Object.entries({ broken, empty })) {
      await b.page.setContent(body);
      await scan(b, key);
    }
    assert.equal(new Set(Object.values(records).map((x) => x.identity[0])).size, cases.length);
    await b.page.setContent(privateTest);
    const { snapshot: safe } = await capture(app, b);
    assert(safe.redaction.applied);
    for (const obj of [
      safe,
      engines.legacy(structuredClone(safe)),
      engines.current.run(structuredClone(safe)),
      engines.candidate.run(structuredClone(safe)),
      await b.panel.locator('body').innerText(),
    ])
      assert(!/Axotest|sentinel/i.test(JSON.stringify(obj)), 'Redaction canary detected');
    const staleStates = { content, navigation, closed };
    const freshness = Object.values(staleStates).some((s) => s.oldTitle && s.stillComplete && s.statusUnchanged)
      ? 'FAIL'
      : 'PASS';
    const reportKeys = [
      'outputVersion',
      'analyzerVersion',
      'results',
      'sections',
      'evidence',
      'snapshotId',
      'visiblePrices',
    ];
    const newEngineInPanel = Object.values(records).every((r) =>
      reportKeys.every((k) => r.trace.returnValue.keys.includes(k)),
    )
      ? 'PASS'
      : 'FAIL';
    return {
      snapshots,
      report: {
        permissions: app.permissions,
        after: await app.grants(),
        firstActions: [a.first, b.first],
        records,
        tests: {
          open: 'PASS',
          refresh: 'PASS',
          tabs: 'PASS',
          overlap: 'PASS',
          sameOriginNavigationReload: 'PASS',
          closeThenReload: 'PASS',
          redactionCanary: 'PASS',
          sameCountsWrongValuesRejected: 'PASS',
          freshness,
          newEngineInPanel,
        },
        staleStates,
      },
    };
  } finally {
    await app.close();
  }
}
