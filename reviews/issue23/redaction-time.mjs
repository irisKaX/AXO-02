// Separate process time from wall time without changing the project's threshold or test.
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
const root = resolve(process.argv[2]);
const results = [];
for (const k of ['a', 'b']) {
  const { privacy } = await import(pathToFileURL(root + '/' + k + '/src/collector/privacy.js'));
  const original = readFileSync(root + '/' + k + '/tests/redaction.mjs', 'utf8').split(
    'test("adversarial repetitions stay fast"',
  )[1];
  const units = JSON.parse(
    original
      .slice(original.indexOf('['), original.indexOf(']') + 1)
      .replace(/,\s*\]$/, ']')
      .replace(/'([^']*)'/g, (_, s) => JSON.stringify(s.replaceAll('\\'.repeat(2), '\\'))),
  );
  for (const [index, unit] of units.entries()) {
    const value = unit.repeat(60000 / unit.length);
    const cpu = process.cpuUsage(),
      start = performance.now();
    privacy().seal({ blocks: [], visible: [{ value }], links: [{ raw: value, url: value }] });
    const ms = performance.now() - start,
      end = process.cpuUsage(cpu);
    results.push({
      k,
      index,
      length: value.length,
      wall: Math.round(ms),
      cpu: Math.round((end.user + end.system) / 1000),
      ok: ms < 1500,
    });
  }
}
console.log(JSON.stringify(results, null, 2));
