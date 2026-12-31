// Separate pure-function comparison after changes to the head of #21, without building any archive.
import { execFileSync } from 'node:child_process';
const rows = {};
for (const ref of [
  '545a6b852cbf5cc62d0b965c59502c59d164f22f',
  '8a1c0c493977960241847e498f5f17c5fceaff5e',
  'd800d42806e4c9c27cd11b6a5ea29f3054184329',
]) {
  const src = execFileSync('git', ['show', ref + ':src/inspector/seo.js']);
  const { parseViewport, summarizeViewport } = await import(
    'data:text/javascript;base64,' + src.toString('base64')
  );
  rows[ref] = [
    'width=device-width, initial-scale=xxx',
    'width=device-width, initial-scale=1',
    'minimum-scale=wrong, width=device-width',
    'width=0',
  ].map((content) => {
    const declaration = parseViewport(content);
    return { content, declaration, summary: summarizeViewport([declaration]) };
  });
}
console.log(JSON.stringify(rows, null, 2));
