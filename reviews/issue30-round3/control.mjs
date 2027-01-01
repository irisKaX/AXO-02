// Diagnostic probes, never treated as another independent population.
// Probe only exported production functions at the pinned revision without changing them.
import { D, save } from './chrome.mjs';
import { randomInt } from 'node:crypto';
import { items } from './independent.mjs';
import assert from 'node:assert/strict';
const { onlyMeasures, offerText, useIn } = await import(D + '/b/src/analyzer/thresholds.js');
const { codeSpans, titleSpans } = await import(D + '/b/src/collector/codes.js');
const conditions = [];
for (const id of [
  'join-same',
  'parentheses',
  'colon',
  'plus',
  'spend-code',
  'vat-excluded',
  'with-cent',
  'three-services',
]) {
  const x = items.find((x) => x.id === id);
  const own = x.left.split('DELTA42. ')[1];
  assert(own);
  for (const input of [own, x.left]) {
    conditions.push({
      id,
      input,
      onlyMeasures: onlyMeasures(input),
      offerText: offerText(input),
      useIn: useIn(input),
    });
  }
}
const { privacy } = await import(D + '/b/src/collector/privacy.js');
const { publicStatement } = await import(D + '/b/src/collector/statements.js');
const titles = [];
for (const middle of [
  '',
  ' pro účet',
  ' pro účet č',
  ' pro účet č.',
  ' pro účet 42',
  ' pro účet č 42',
  ' pro účet č. 42',
  ' pro 2. zařízení',
  ' pro 3. zařízení',
  ' (platnost 3 minuty)',
  ' k účtu O2',
]) {
  const shape = 'Přihlašovací kód' + middle + ' je @';
  const outcomes = [];
  for (let i = 0; i < 5; i++) {
    const input = shape.replace('@', String(randomInt(410000, 949990)));
    const found = (fn) => fn(input).length > 0;
    const hidden = !privacy().title(input).includes(input.slice(-6));
    outcomes.push([
      found(codeSpans),
      found(titleSpans),
      titleSpans(input, publicStatement).some(([a, b]) => a <= input.length - 6 && b === input.length),
      hidden,
    ]);
  }
  titles.push({
    shape,
    runs: outcomes.length,
    bodyDetected: outcomes.filter((x) => x[0]).length,
    spanWithoutPublicTextCheck: outcomes.filter((x) => x[1]).length,
    titleContainsFullMask: outcomes.filter((x) => x[2]).length,
    hiddenByPrivacy: outcomes.filter((x) => x[3]).length,
  });
}
save('control', { conditions, titles });
console.table(titles);
console.table(conditions.filter((_, i) => !(i % 2)).map((x) => [x.id, x.onlyMeasures, x.offerText]));
