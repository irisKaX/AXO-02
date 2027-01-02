// Independent readback of new failures in the original UI. Also record how the packaged
// public model classifies the lines. No substitution of source code into the application.
import { begin, board, until, save, pause, sum } from './chrome.mjs';
import { items } from './novel.mjs';
import assert from 'node:assert/strict';
const tests = [
  ['pair', 'label', 'structured', 647],
  ['joined', 'label', 'faq', 647],
  ['pair', 'plain', 'structured', 647],
  ['prices', 'label', 'structured', 647],
  ['pair-other', 'first', 'faq', 713],
  ['joined', 'plain', 'structured', 713],
  ['two-clauses', 'inline', 'faq', 647],
  ['two-clauses', 'label', 'structured', 713],
  ['range', 'plain', 'structured', 647],
  ['range', 'plain', 'faq', 647],
  ['two-services', 'label', 'faq', 713],
  ['two-services', 'first', 'structured', 647],
];
const chosen = tests.map(([id, format, source, q]) =>
  items.find((x) => x.id === id && x.format === format && x.source === source && x.q === q),
);
const env = await begin({
  serve: ({ path }) => {
    const i = path.match(/^\/osobni\/price-(\d+)$/)?.[1];
    return chosen[i] ? { body: chosen[i].html } : null;
  },
});
const report = { info: env.info, rows: [] };
try {
  for (const [i, item] of chosen.entries()) {
    const { id, format, source, q, want, html } = item;
    const tab = await env.load('/osobni/price-' + i);
    const article = await tab.locator('article').innerText();
    assert(article.includes('647 Kč / měsíc'));
    const p = await env.icon(tab);
    await p.click('#scan-action');
    await until(p, ['ready']);
    await p.click('#scan-action');
    await p.waitForSelector('#work:visible');
    await until(p, ['ready']);
    await pause(200);
    const row = {
      id,
      format,
      source,
      q,
      want,
      article,
      sha: sum(html),
      scan: await board(p),
      overview: await p.locator('[data-card=prices]').innerText(),
    };
    await p.click('[data-card=prices]');
    row.detail = (await p.locator('#detail').innerText()).replace(/\s+/g, ' ');
    row.folds = await p.locator('#detail .fold-head small').allInnerTexts();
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
            ]) ?? [],
        };
      } finally {
        inspect.stop();
      }
    });
    report.rows.push(row);
    save('extra-ui', report);
    console.log(id, format, row.folds.length, row.model.items);
    await p.close();
    await tab.close();
  }
} finally {
  await env.close();
}
