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
const forms = [
  'Pro přihlášení opište @ z SMS',
  'Opište @ pro přihlášení',
  'Pro přihlášení opište kód @ z SMS',
  'K přihlášení do Moje O₂ zadejte @',
  'Zadejte @ k přihlášení do Moje O₂',
  'To sign in, enter @ from the text message',
  'Enter @ to sign in',
  'SMS pro přihlášení – použijte @',
  'Pro ověření účtu č. 7 použijte @',
];
const original = [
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
].map((middle) => 'Přihlašovací kód' + middle + ' je @');
for (const shape of [...original, ...forms]) {
  const outcomes = [];
  for (let i = 0; i < 5; i++) {
    const key = String(randomInt(410000, 949990));
    const input = shape.replace('@', key);
    const at = input.indexOf(key);
    const found = (fn) => fn(input).some(([a, b]) => a <= at && b >= at + key.length);
    const hidden = !privacy().title(input).includes(key);
    outcomes.push([
      found(codeSpans),
      found(titleSpans),
      titleSpans(input, publicStatement).some(([a, b]) => a <= at && b >= at + key.length),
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
