// Drill down on the exact new inputs saved in the first acceptance commit.
import { execFileSync } from 'node:child_process';
const src = execFileSync('git', ['show', 'c57d7352a44fc76e916b0515cd6dd37a6418140f:reviews/issue23/prices.mjs'], {
  encoding: 'utf8',
});
const generator =
  src.slice(0, src.indexOf('const mods = {}')) + '\nexport {d, browser, collect, locale, views, host, fresh};';
const { d, browser, collect, locale, views, host, fresh } = await import(
  'data:text/javascript;base64,' +
    Buffer.from(generator.replaceAll('await import(seed', 'await import("file://"+seed')).toString('base64')
);
import fs from 'node:fs';
const browserInstance = await browser(),
  out = [];
try {
  const ctx = await browserInstance.newContext({ ...locale, viewport: views.desktop });
  const tab = await ctx.newPage();
  await tab.route('**/*', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html>' }));
  await tab.goto(host + '/osobni/nezavisla-kontrola');
  for (const item of fresh().filter((x) =>
    [
      'card-label-neg-827',
      'card-label-neg-854',
      'card-label-isic-827',
      'card-above-neg-854',
      'faq-inline-code-fold-827',
      'faq-after-code-open-854',
      'desc-code-827',
      'both-isic-827',
    ].includes(x.id),
  )) {
    await tab.setContent(item.html);
    const snapshot = { ...(await collect(tab)), time: item.tests[0].time };
    const row = {
      id: item.id,
      text: await tab.locator('article').innerText(),
      input: snapshot.priceSources
        .filter((x) => ['827', '854'].includes(x.amount))
        .map((x) => [x.amount, x.offer?.name, x.role, x.visibility?.check]),
    };
    for (const k of ['a', 'b']) {
      const { analyze } = await import(d + '/' + k + '/src/analyzer/index.js'),
        { buildData } = await import(d + '/' + k + '/src/inspector/model.js');
      const r = analyze({ inputVersion: '1.0', snapshot });
      row[k] = buildData(snapshot, r).sections.prices.items.map((x) => [
        x.amount,
        x.role,
        x.current,
        x.verdict.state,
        x.verdict.reasonCode,
      ]);
    }
    out.push(row);
  }
  fs.writeFileSync(d + '/details.json', JSON.stringify(out, null, 2) + '\n');
} finally {
  await browserInstance.close();
}
