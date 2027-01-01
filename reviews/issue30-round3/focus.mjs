// Control experiment with two blank pages, two sessions and no AXO installed.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { save, pause } from './chrome.mjs';
const dir = fs.mkdtempSync(tmpdir() + '/axo-focus-');
const chrome = spawn(
  process.env.AXO_CHROMIUM,
  [
    '--user-data-dir=' + dir,
    '--remote-debugging-pipe',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--disable-default-apps',
    '--password-store=basic',
    '--no-sandbox',
    'about:blank',
  ],
  { stdio: ['ignore', 'ignore', 'inherit', 'pipe', 'pipe'] },
);
const pending = new Map();
let seq = 0,
  buf = '';
chrome.stdio[4].setEncoding('utf8').on('data', (x) => {
  buf += x;
  const all = buf.split('\0');
  buf = all.pop();
  for (const part of all) {
    const { id, result, error } = JSON.parse(part);
    if (!pending.has(id)) continue;
    const { done, fail, t } = pending.get(id);
    clearTimeout(t);
    pending.delete(id);
    if (error) fail(Error(error.message));
    else done(result);
  }
});
function cmd(method, params = {}, sessionId) {
  return new Promise((done, fail) => {
    const id = ++seq,
      t = setTimeout(() => fail(Error(method)), 18000);
    pending.set(id, { done, fail, t });
    chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
  });
}
async function wait(read, timeout = 14000) {
  const t = Date.now();
  while (Date.now() - t < timeout) {
    const v = await read();
    if (v) return v;
    await pause(45);
  }
  throw Error('timeout ' + read.toString().slice(0, 120));
}
async function attach(targetId) {
  const { sessionId } = await cmd('Target.attachToTarget', { targetId, flatten: true });
  return async (fn, data) => {
    const answer = await cmd(
      'Runtime.evaluate',
      { expression: '(' + fn + ')(' + JSON.stringify(data) + ')', returnByValue: true, awaitPromise: true },
      sessionId,
    );
    if (answer.exceptionDetails)
      throw Error(answer.exceptionDetails.exception?.description ?? answer.exceptionDetails.text);
    return answer.result.value;
  };
}
try {
  const version = (await cmd('Browser.getVersion')).product;
  const blank = async () => (await cmd('Target.createTarget', { url: 'about:blank' })).targetId;
  const source = await blank();
  const target = await blank();
  const check = await attach(target);
  const session = async () => (await cmd('Target.attachToTarget', { targetId: target, flatten: true })).sessionId;
  const a = await session(),
    b = await session();
  const focus = (id, enabled) => cmd('Emulation.setFocusEmulationEnabled', { enabled }, id);
  const select = async (targetId) => {
    await cmd('Target.activateTarget', { targetId });
    await pause(450);
    return check(() => document.visibilityState);
  };
  const rows = [];
  for (const [name, owner, other] of [
    ['no-emulation', null, null],
    ['owner-on', true, null],
    ['second-off', true, false],
    ['owner-off', false, false],
  ]) {
    if (owner !== null) await focus(a, owner);
    if (other !== null) await focus(b, other);
    const seen = [await select(target), await select(source), await select(target)];
    rows.push({ name, owner, other, seen });
    console.log(name, seen);
    save('focus', { version, rows });
  }
  assert.deepEqual(
    rows.map((x) => x.seen[1]),
    ['hidden', 'visible', 'visible', 'hidden'],
  );
} finally {
  const exit = once(chrome, 'exit');
  await cmd('Browser.close').catch(() => {});
  await exit;
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
}
