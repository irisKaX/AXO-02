import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { parseArgs } from 'node:util';
export const dir = path.dirname(fileURLToPath(import.meta.url));
export const root = path.resolve(dir, '../..');
export const base = '4bf61ec95c6703c196c6c09b51f3033940fc4e41';
export const sha = (data) => createHash('sha256').update(data).digest('hex');
export const signature = (x) => sha(JSON.stringify(x));
export const fileHash = (p) => sha(fs.readFileSync(p));
export const number = (x) => Math.round(x * 1000) / 1000;
const git = (cwd, ...args) =>
  execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
export const args = parseArgs({
  options: {
    out: { type: 'string', default: './issue16-out' },
    browser: { type: 'string', default: process.env.AXO_CHROMIUM },
    candidate: { type: 'string', default: root },
    live: { type: 'boolean' },
    perf: { type: 'boolean' },
    source: { type: 'boolean' },
    cold: { type: 'string', default: '3' },
    warm: { type: 'string', default: '10' },
    strict: { type: 'boolean' },
    replay: { type: 'string' },
    checkCft: { type: 'boolean' },
    negative: { type: 'boolean' },
  },
}).values;
export function save(file, record) {
  const filename = path.join(args.out, file);
  fs.mkdirSync(path.dirname(filename), { recursive: true });
  fs.writeFileSync(filename, JSON.stringify(record, null, 2) + '\n');
}
export function identify(folder) {
  let commit = null,
    dirty = null;
  try {
    commit = git(folder, 'rev-parse', 'HEAD');
    dirty = !!git(folder, 'status', '--porcelain', '--', 'src/analyzer');
  } catch {}
  const files = fs
    .readdirSync(path.join(folder, 'src/analyzer'), { recursive: true })
    .sort()
    .filter((x) => fs.statSync(path.join(folder, 'src/analyzer', x)).isFile());
  return {
    commit,
    dirty,
    analyzerHash: signature(files.map((f) => [f, fileHash(path.join(folder, 'src/analyzer', f))])),
  };
}
export function inputs() {
  const source = path.join(root, 'extension'),
    archive = path.join(root, 'AXO-1.1.7.zip');
  const digest = fileHash(archive);
  assert.equal(digest, '1018c0c8a4c023235d6e79b674951302295ceb52a62a93665810ee6e0498d877');
  const zip = fs.mkdtempSync(path.join(os.tmpdir(), 'axo16-ext-'));
  const cleanup = () => fs.rmSync(zip, { force: true, recursive: true });
  process.on('exit', cleanup);
  execFileSync('unzip', ['-q', archive, '-d', zip]);
  const hashes = (folder) =>
    Object.fromEntries(
      fs
        .readdirSync(folder)
        .sort()
        .map((f) => [f, fileHash(path.join(folder, f))]),
    );
  const files = hashes(source);
  assert.deepEqual(files, hashes(zip));
  for (const [file, hash] of Object.entries(files))
    assert.equal(hash, sha(execFileSync('git', ['-C', root, 'show', base + ':extension/' + file])));
  return { source, zip, manifest: JSON.parse(fs.readFileSync(zip + '/manifest.json')), digest, files };
}
export function env() {
  const browser = execFileSync(args.browser, ['--version'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
  const cft = browser.includes('Chrome for Testing');
  if (args.checkCft && !cft) throw Error('Requires Chrome for Testing');
  return {
    browser,
    cft,
    platform: os.platform(),
    arch: os.arch(),
    release: os.release(),
    cores: os.availableParallelism(),
    node: process.version,
    playwright: JSON.parse(fs.readFileSync(dir + '/node_modules/playwright/package.json')).version,
    viewport: [1048, 900],
    timeZone: 'Europe/Prague',
    locale: 'cs-CZ',
    headless: true,
  };
}
export async function engines(ext) {
  const legacy = await import(pathToFileURL(ext + '/analyze.js'));
  const load = async (folder) => {
    const entry = path.resolve(folder, 'src/analyzer/index.js');
    const m = await import(pathToFileURL(entry));
    const version = m.analyze({}).analyzerVersion;
    return {
      version,
      ...identify(folder),
      run: (snapshot) =>
        m.analyze({ inputVersion: '1.0', snapshot, rulesetVersion: '1.0', policy: { version: '1.0' } }),
    };
  };
  const current = await load(root);
  assert.equal(current.version, '1.3.0');
  const candidate = await load(args.candidate);
  return {
    legacy: (s) => legacy.analyze(s),
    current,
    candidate,
    distinct: current.analyzerHash !== candidate.analyzerHash,
  };
}
