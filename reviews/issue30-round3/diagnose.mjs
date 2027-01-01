// Compare input HTML fingerprints of the original 176 cases.
// The previous package is not loaded. Content is synthetic.
import { D, sum, save } from './chrome.mjs';
import { scenario } from './matrix.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const initial = JSON.parse(fs.readFileSync(D + '/new-prices.json'));
const groups = {};
for (const x of initial) {
  const s = scenario(x.id, x.q, x.source);
  assert.equal(s.want, x.want);
  const sha = sum(s.html);
  (groups[sha] ??= []).push([x.id, x.view, x.source, x.q, x.want]);
}
save('inputs', groups);
