// An explicit distinction between a tariff and two other sources on either side of midnight.
import { D, plan, ld, off, faq, documentFor } from './conditions.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const base = D + '/rb/reviews/issue19/';
const { browser, views, locale, collect, host } = await import(base + 'common.mjs');
const { assess } = await import(base + 'assess.mjs');
const { analyze } = await import(D + '/b/src/analyzer/index.js');
const { buildData } = await import(D + '/b/src/inspector/model.js');
const c = await browser(),
  rows = [];
const midnight = Date.parse('2027-02-01T00:00:00+01:00');
try {
  for (const [view, viewport] of Object.entries(views)) {
    const context = await c.newContext({ ...locale, viewport });
    const tab = await context.newPage();
    await tab.route('**/*', (r) =>
      r.fulfill({ body: '<!doctype html>', contentType: 'text/html; charset=utf-8' }),
    );
    await tab.goto(host + '/osobni/overeni-nabidky');
    for (const open of [false, true])
      for (const structured of [null, 199, 249])
        for (const [ms, p] of [
          [-1, 199],
          [0, 199],
          [1, 199],
          [1, 249],
        ]) {
          const time = new Date(midnight + ms).toISOString();
          await tab.setContent(
            documentFor(
              plan(p, 'Komfort') +
                faq('<p>Od 1. 2. 2027 platí nové ceny:</p><p>Komfort – <b>249</b> Kč měsíčně</p>', open),
              structured === null ? '' : ld([off(structured)], 'Komfort'),
              'Oneplay',
            ),
          );
          assert.equal(await tab.locator('#ans').isVisible(), open);
          const strong = tab.locator('article strong');
          assert(await strong.isVisible());
          assert.equal(await strong.innerText(), p + ' Kč / měsíc');
          const snapshot = { ...(await collect(tab)), time };
          assert.deepEqual(snapshot.errors, []);
          const r = analyze({ inputVersion: '1.0', snapshot });
          const ui = buildData(snapshot, r).sections.prices.items.filter((x) => x.current);
          const row = {
            view,
            open,
            structured,
            ms,
            p,
            time,
            visible: ui.map((u) => u.amount),
            verdict: ui.map((u) => u.verdict.state),
            checks: [],
          };
          for (const [source, q] of [
            ['structured', structured],
            ['faq', 249],
          ]) {
            const want = q === null || (source === 'faq' && ms < 0) ? 'NONE' : q === p ? 'PASS' : 'FAIL';
            const { got, reasons, errors, details } = assess(
              buildData,
              snapshot,
              r,
              { id: 'time', source, p, q },
              want,
            );
            row.checks.push({
              source,
              want,
              got,
              reasons,
              errors,
              proof: details.map((x) => [x.result, x.priceProof, x.claimProof, x.claimPath]),
            });
          }
          const states = row.checks.map((x) => x.want);
          row.expected = states.includes('FAIL') ? 'mismatch' : states.includes('PASS') ? 'match' : 'unverified';
          row.ok =
            row.visible.length === 1 &&
            row.visible[0] === String(p) &&
            row.verdict[0] === row.expected &&
            row.checks.every((t) => t.got === t.want && !t.errors.length);
          rows.push(row);
        }
    await context.close();
  }
} finally {
  await c.close();
}
fs.writeFileSync(D + '/oneplay.json', JSON.stringify(rows, null, 2) + '\n');
console.log(
  rows.length,
  rows.filter((r) => r.ok).length,
  rows.find((r) => !r.ok),
);
if (rows.some((r) => !r.ok)) process.exitCode = 1;
