// Independent readback of new failures in the original UI. Also record how the packaged
// public model classifies the lines. No substitution of source code into the application.
import { begin, board, until, save, pause, sum } from './chrome.mjs';
import { cases } from './multiple.mjs';
import assert from 'node:assert/strict';
const chosen = cases.filter(x=>['blocks-same','absent-source','absent-card','unrelated','next','first','double','separate'].includes(x.id) || (['list-same','blocks-other'].includes(x.id) && x.q===753));
assert.equal(chosen.length,18);
const env = await begin({
  serve: ({ path }) => {
    const i = path.match(/^\/osobni\/price-(\d+)$/)?.[1];
    return chosen[i] ? { body: chosen[i].html } : null;
  },
});
const report = { info: env.info, rows: [] };
try {
  for (const [i, item] of chosen.entries()) {
    const { id, source, q, want, html } = item;
    const tab = await env.load('/osobni/price-' + i);
    const article = (await tab.locator('article').allInnerTexts()).join(' / ');
    assert(article.includes('753 Kč / měsíc'));
    const p = await env.icon(tab);
    await p.click('#scan-action');
    await until(p, ['ready']);
    await p.click('#scan-action');
    await p.waitForSelector('#work:visible');
    await until(p, ['ready']);
    await pause(200);
    const row = {
      id,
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
              x.verdict.explanation,
            ]) ?? [],
        };
      } finally {
        inspect.stop();
      }
    });
    report.rows.push(row);
    save('multi-ui', report);
    console.log(id, source, row.folds.length, row.model.items);
    await p.close();
    await tab.close();
  }
} finally {
  await env.close();
}
