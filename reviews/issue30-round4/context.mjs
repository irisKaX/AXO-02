// Check the reverse direction, including savings and non-tariff amounts.
import { begin, board, until, save, sha, pause } from './chrome.mjs';
import assert from 'node:assert/strict';
const report = { sha, run: process.env.GITHUB_RUN_ID ?? null, when: new Date().toISOString(), rows: [] };
function reverse() {
  const clean = (s) => s.replace(/\s+/g, ' ').trim();
  const kb = /(\d{1,3}(?: \d{3})+|\d+)(?:[,.]00)?\s*Kč/gi;
  const near = [],
    faq = [],
    seen = new Set(),
    w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const clues = (s) =>
    Array.from(
      new Set(
        clean(s).match(
          /HBO Max|Oneplay|Komfort|Extra Zábava|Extra Sport|Maximum|Neomezeně|O[₂2]|Spolu|samostatně|balíč\S*|sleva|slev[auy]|ušetř\S*|úspor\S*|výhod\S*|měsíč\S*|měsíc\S*|[0-9]+ (?:GB|Mb\/s)|[0-9]{1,2} měsíc\S*|napořád|navíc|od \d+\. \d+\. 2027|zdarma|příplat\S*|zvýhod\S*|prvních|aktivac\S*|hardware|zařízen\S*|telefon\S*|poukaz\S*|kupón\S*|odměn\S*|(?:\d+ )?\d+ Kč/gi,
        ) || [],
      ),
    )
      .filter((t) => /^[ \p{L}\d.,₂/]+$/u.test(t) && t.length <= 30)
      .slice(0, 20);
  while (w.nextNode()) {
    if (!/Kč/i.test(w.currentNode.nodeValue)) continue;
    const start = w.currentNode.parentElement;
    if (!start || start.closest('script,style,noscript,nav,form,footer,header,dialog,[role=dialog],template'))
      continue;
    if (start.closest('[class*="faq" i],[id*="faq" i],details')) {
      const el = start.closest('p,li,td,tr') || start;
      const hit = clues(el.textContent);
      if (hit.some((z) => /199 Kč|249 Kč|200 Kč|399 Kč|449 Kč/.test(z)))
        faq.push({ visible: el.checkVisibility({ opacityProperty: true, visibilityProperty: true }), hit });
      continue;
    }
    if (
      !start.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ||
      !start.getClientRects().length
    )
      continue;
    const contexts = [];
    let first = null;
    for (let e = start; e && e !== document.body; e = e.parentElement) {
      const t = clean(e.innerText);
      if (t.length > 660) break;
      const cash = Array.from(t.matchAll(kb), (m) => Number(m[1].replace(/ /g, '')));
      if (cash.length === 0) continue;
      if (!first) {
        first = e;
        if (seen.has(first)) break;
        seen.add(first);
      }
      const hit = clues(t);
      if (!contexts.length || JSON.stringify(contexts.at(-1).hit) !== JSON.stringify(hit))
        contexts.push({ node: e.tagName, cash, hit });
    }
    if (contexts.length)
      near.push({
        strike:
          !!start.closest('s,strike,del') || getComputedStyle(start).textDecorationLine.includes('line-through'),
        contexts,
      });
  }
  return { near: near.slice(0, 80), faq: faq.slice(0, 18) };
}
for (const path of [
  '/osobni/oneplay/hbo-a-max',
  '/osobni/oneplay',
  '/osobni/volani/mobilni-tarify',
  '/osobni/internet',
]) {
  let env;
  const row = { path, stage: 'start' };
  report.rows.push(row);
  try {
    env = await begin({ headless: true, width: 1440, height: 900 });
    row.info = env.info;
    row.stage = 'load';
    const tab = await env.load(path);
    await pause(3200);
    assert.equal(new URL(tab.url()).origin, 'https://www.o2.cz');
    row.facts = await tab.evaluate(reverse);
    row.stage = 'icon';
    const p = await env.icon(tab);
    row.stage = 'scan';
    await p.click('#scan-action');
    await until(p, ['ready', 'old', 'unsure']);
    assert.equal((await board(p)).phase, 'ready');
    await p.click('#scan-action');
    await pause(650);
    await p.click('[data-card=prices]');
    row.stage = 'detail';
    const folds = p.locator('#detail .fold-head');
    row.detail = [];
    for (let i = 0; i < (await folds.count()); i++) {
      const f = folds.nth(i);
      if ((await f.getAttribute('aria-expanded')) !== 'true') await f.click();
      row.detail.push(
        await f.evaluate((el) => {
          const text = el.closest('.fold-item').querySelector('.fold-in').innerText.replace(/\s+/g, ' ');
          const group =
            el
              .querySelector('b')
              .innerText.match(
                /Komfort|Extra Zábava|Extra Sport|Maximum|Neomezeně|Rychlost|10\s*GB|6\s*GB/i,
              )?.[0] ?? null;
          const match = (s) =>
            Array.from(s.matchAll(/(\d{1,3}(?: \d{3})+|\d+)\s*Kč/gi), (m) => Number(m[1].replace(/ /g, '')));
          return {
            group,
            amount: match(el.querySelector('small').innerText.replace(/\s+/g, ' '))[0],
            spolu: /[Ss]polu/.test(text),
            solo: /samostatně/i.test(text),
            hbo: /HBO Max/i.test(el.innerText),
            variant: /Varianta/.test(text),
            pair: match(el.closest('.fold-item').querySelector('.pair')?.innerText.replace(/\s+/g, ' ') || ''),
          };
        }),
      );
    }
    row.stage = 'client';
    // This is a separate, explicitly started API client after reading the UI.
    row.model = await p.evaluate(async () => {
      const { createInspector } = await import('./inspector.js');
      const inspect = createInspector({ tabId: +location.hash.slice(1) });
      try {
        await inspect.start();
        const s = inspect.getState();
        return {
          status: s.status,
          items:
            s.data?.sections.prices.items.map((x) => [
              Number(x.amount),
              x.role,
              x.current,
              x.verdict.state,
              x.verdict.reasonCode,
              !!x.variant?.text,
            ]) ?? [],
        };
      } finally {
        inspect.stop();
      }
    });
    row.stage = 'done';
  } catch (e) {
    row.error = e.message.match(/net::ERR_[A-Z_]+|[Tt]imeout/)?.[0] ?? e.name;
  } finally {
    await env?.close().catch(() => {});
  }
  const json = JSON.stringify(report);
  assert(!/authorization:|cookie:|bearer |<html|data:image|[?&][a-z]+=|https?:|@/i.test(json));
  save('context', report);
  console.log(path, row.stage);
}
if (report.rows.some((r) => r.stage !== 'done')) process.exitCode = 1;
