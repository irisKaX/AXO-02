import fs from 'node:fs';
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { hash, options, views, locale, root, expectedZip, host } from './common.mjs';

export const nav = host + '/osobni/overeni-prenosu';
export const original = process.env.ORIGINAL || '/tmp/axo19/original';
const hashes = (directory) =>
  Object.fromEntries(
    fs
      .readdirSync(directory)
      .sort()
      .map((f) => [f, hash(fs.readFileSync(directory + '/' + f))]),
  );
export function verifyPackage() {
  const files = hashes(root + '/extension-core');
  assert.equal(hash(fs.readFileSync(root + '/AXO-1.2.0-test.1.zip')), expectedZip);
  assert.deepEqual(hashes(original), files);
  assert.deepEqual(Object.keys(files), [
    'THIRD-PARTY.txt',
    'collect.js',
    'index.html',
    'inspector.js',
    'manifest.json',
    'ui.js',
    'watch.js',
    'worker.js',
  ]);
  return files;
}
export async function launch(path, viewport = views.desktop) {
  const context = await chromium.launchPersistentContext('', {
    ...options,
    ...locale,
    serviceWorkers: 'allow',
    viewport,
    args: ['--enable-unsafe-extension-debugging'],
    ignoreDefaultArgs: ['--disable-extensions'],
  });
  context.setDefaultTimeout(30000);
  try {
    const cdp = await context.browser().newBrowserCDPSession();
    const { id } = await cdp.send('Extensions.loadUnpacked', { path });
    const origin = 'chrome-extension://' + id + '/';
    const worker =
      context.serviceWorkers().find((w) => w.url() === origin + 'worker.js') ??
      (await context.waitForEvent('serviceworker', (w) => w.url() === origin + 'worker.js'));
    const perms = await worker.evaluate(() => chrome.permissions.getAll());
    assert.deepEqual(perms.permissions.sort(), ['activeTab', 'scripting']);
    assert(!perms.origins?.length);
    const version = execFileSync(options.executablePath, ['--version'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    const real = /^Google Chrome \d/.test(version);
    return { context, cdp, id, path, origin, worker, perms, version, real };
  } catch (error) {
    await context.close();
    throw error;
  }
}
export const read = async (panel) =>
  panel.evaluate(() => ({
    status: document.body.dataset.status,
    display: document.body.dataset.display,
    ...JSON.parse(document.querySelector('#about').textContent),
    text: [...document.querySelectorAll('.price')].map((e) => e.innerText),
  }));
export async function ready(panel) {
  await panel.waitForFunction(
    () =>
      ['current', 'outdated'].includes(document.body?.dataset.display) ||
      ['error', 'unavailable'].includes(document.body?.dataset.status),
    null,
    { polling: 15, timeout: 60000 },
  );
  return read(panel);
}
export async function trigger(app, tab) {
  await tab.bringToFront();
  const session = await app.context.newCDPSession(tab);
  const info = (await session.send('Target.getTargetInfo')).targetInfo;
  await session.detach();
  const targets = (await app.cdp.send('Target.getTargets', { filter: [{ type: 'tab' }] })).targetInfos.filter(
    (t) => t.url === tab.url(),
  );
  const target = targets.find((t) => t.targetId === info.parentId) ?? (targets.length === 1 ? targets[0] : null);
  // With equal URLs, use a CDP session attached to the tab target itself.
  let targetId = target?.targetId;
  if (!targetId) {
    const channel = await app.context.browser().newBrowserCDPSession();
    const pageTarget = (await channel.send('Target.getTargets', { filter: [{ type: 'page' }] })).targetInfos.find(
      (t) => t.targetId === info.targetId,
    );
    targetId = pageTarget?.parentId;
    await channel.detach();
  }
  assert(targetId, 'cannot determine tab target');
  const opening = app.context.waitForEvent('page', { timeout: 30000 });
  opening.catch(() => {});
  const before = performance.now();
  await app.cdp.send('Extensions.triggerAction', { id: app.id, targetId });
  const panel = await opening;
  const opened = performance.now() - before;
  const state = await ready(panel);
  const full = performance.now() - before;
  const tabId = Number(new URL(panel.url()).hash.slice(1));
  assert.equal(panel.url(), app.origin + 'index.html#' + tabId);
  assert(tabId > 0);
  return { panel, tabId, state, opened, full };
}

export async function reload(panel) {
  await panel.evaluate(() => document.querySelector('#refresh').click());
  return ready(panel);
}
export const delay = (ms) => new Promise((r) => setTimeout(r, ms));
export const findLine = (path, word) =>
  fs
    .readFileSync(path, 'utf8')
    .split('\n')
    .findIndex((l) => l.includes(word));
export async function scripts(app, page, expect) {
  const session = await app.context.newCDPSession(page),
    parsed = new Map();
  session.on('Debugger.scriptParsed', (s) => {
    if (s.url.startsWith(app.origin)) parsed.set(s.url.slice(app.origin.length), s.scriptId);
  });
  await session.send('Debugger.enable');
  const hashes = {};
  for (const [file, scriptId] of parsed) {
    const script = await session.send('Debugger.getScriptSource', { scriptId });
    hashes[file] = hash(script.scriptSource);
    assert.equal(hashes[file], hash(fs.readFileSync(app.path + '/' + file)));
  }
  for (const name of expect) assert(Object.hasOwn(hashes, name), name);
  assert(!parsed.has('analyze.js'));
  return { session, hashes };
}

// Observe the actual result read by draw(). No second createInspector(), mocked API or altered assets.
export async function instrument(app, panel) {
  const { session, hashes } = await scripts(app, panel, ['ui.js', 'inspector.js']);
  const mark = async (file, needle, expression) => {
    const lineNumber = findLine(app.path + '/' + file, needle);
    assert(lineNumber >= 0);
    const response = await session.send('Debugger.setBreakpointByUrl', {
      url: app.origin + file,
      lineNumber,
      condition: '(' + expression + ',false)',
    });
    assert(response.locations.some((r) => r.lineNumber === lineNumber));
    return lineNumber + 1;
  };
  const call = await mark(
    'inspector.js',
    'report = analyze({',
    'globalThis.__count19=(globalThis.__count19||0)+1',
  );
  const model = await mark(
    'inspector.js',
    'data = buildData(snapshot, report)',
    'globalThis.__model19={snapshot,report}',
  );
  const view = await mark(
    'ui.js',
    'document.body.dataset.status =',
    'globalThis.__view19=state,(globalThis.__states19??=[]).push([state.requestId,state.status,state.display,state.freshness.reason,state.identity?.snapshotId])',
  );
  const full = () =>
    panel.evaluate(() => ({
      state: globalThis.__view19,
      count: globalThis.__count19,
      transitions: globalThis.__states19,
      ...globalThis.__model19,
    }));
  return { hashes, lines: { call, model, view }, full, session };
}
