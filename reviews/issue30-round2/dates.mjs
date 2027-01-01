// Pin tests to the candidate's pure functions. No local timezone dependence.
import { parseRules, parseHeader } from '../../src/inspector/seo.js';
import { save } from './chrome.mjs';
const T = Date.parse('2028-02-29T11:24:37.000Z');
const rows = [];
for (const [kind, parse] of Object.entries({
  meta: parseRules,
  header: (s, t) => parseHeader(s, t).flatMap((d) => d.rules),
})) {
  for (const [stamp, valid] of [
    ['2028-02-29T11:24:37.000Z', true],
    ['2028-02-29T12:24:37+01:00', true],
    ['Tue, 29 Feb 2028 11:24:37 GMT', true],
    ['Tuesday, 29-Feb-28 11:24:37 GMT', true],
    ['2027-02-29T11:24:37Z', false],
    ['2100-02-29T10:00:00Z', false],
    ['2028-02-30T00:02:36+01:00', false],
    ['2029-04-31T23:00:00-03:00', false],
    ['2028-11-31', false],
    ['29 Feb 2099 16:00:00 GMT', false],
    ['31-Apr-27 15:15:50 GMT', false],
    ['2028-10-11T04:60:00Z', false],
    ['2028-12-00', false],
    ['2028-13-01', false],
    ['2028-10-12T11:32:00+0290', false],
    ['2028-01-21T11:62:00Z', false],
  ]) {
    for (const ms of valid ? [-1, 0, 1] : [0]) {
      const [r] = parse('unavailable_after: ' + stamp, T + ms);
      const ok =
        r?.name === 'unavailable_after' &&
        (valid
          ? r.state === 'valid' && Date.parse(r.until) === T && r.expired === ms >= 0
          : r.state === 'invalid' && r.restrictive && !r.expired);
      rows.push({ kind, stamp, valid, ms, r, ok });
    }
  }
}
save('dates', rows);
console.log(
  rows.length,
  rows.filter((r) => !r.ok),
);
if (rows.some((r) => !r.ok)) process.exitCode = 1;
