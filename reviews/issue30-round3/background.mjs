// Real Chrome tab visibility without Playwright's focus emulation. No changes inside AXO.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { D, save, sum, sha, pause } from './chrome.mjs';
import { documentFor, plan, ld, off } from './matrix.mjs';
import { verifyPackage } from './adapter.mjs';
assert.equal(sum(fs.readFileSync(D + '/pkg/AXO-1.5.2-test.1.zip')), sha);
verifyPackage();
const { serve, lead } = await import(D + '/b/tests/issue20/server.mjs');
const name = 'Řeka',
  doc = documentFor(
    '<section id="one">' + plan(537, name) + '</section><section id="two">' + plan(591, name) + '</section>',
    '<style>#two{opacity:0}</style><style id="rule"></style>' + ld([off(537)], name),
    'Voda',
  );
const server = await serve(() => ({ body: doc })),
  dir = fs.mkdtempSync(tmpdir() + '/axo-bg-');
const chrome = spawn(
  process.env.AXO_CHROMIUM,
  [
    '--user-data-dir=' + dir,
    '--remote-debugging-pipe',
    '--enable-unsafe-extension-debugging',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--disable-default-apps',
    '--password-store=basic',
    '--no-sandbox',
    ...lead(server.port),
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
const report = { sha, fixture: true, rows: [] },
  state = () => [document.visibilityState, document.querySelector('#board')?.dataset.phase];
const activate = (targetId) => cmd('Target.activateTarget', { targetId });
async function open(mode) {
  const url = 'https://www.o2.cz/osobni/' + mode;
  const { targetId: a } = await cmd('Target.createTarget', { url });
  const src = await attach(a);
  await wait(() => src((u) => location.href === u && document.readyState === 'complete', url));
  await pause(500);
  const tab = await wait(async () =>
    (await cmd('Target.getTargets', { filter: [{ type: 'tab' }] })).targetInfos.find((t) => t.url === url),
  );
  const find = async () =>
    (await cmd('Target.getTargets')).targetInfos.find(
      (t) => t.type === 'page' && t.url.startsWith('chrome-extension://' + id + '/index.html'),
    );
  const click = () => cmd('Extensions.triggerAction', { id, targetId: tab.targetId });
  await click();
  const { targetId: b } = await wait(find, 6000).catch(async () => {
    report.retry = mode;
    await click();
    return wait(find);
  });
  const panel = await attach(b);
  await wait(() => panel(() => document.querySelector('#board')?.dataset.phase === 'idle'));
  assert(await panel(async (u) => (await chrome.tabs.get(+location.hash.slice(1))).url === u, url));
  return { panel, src, a, b };
}
const edit = ({ changed, delay }) => {
  const dom = document.documentElement.outerHTML;
  if (changed) {
    const sh = document.getElementById('rule').sheet;
    sh.insertRule('#one{opacity:0}', 0);
    sh.insertRule('#two{opacity:1}', 1);
  }
  const same = document.documentElement.outerHTML === dom;
  const visible = [...document.querySelectorAll('section')]
    .filter((e) => e.checkVisibility({ opacityProperty: true }))
    .map((e) => e.querySelector('strong').innerText);
  const start = Date.now();
  setTimeout(() => {
    window.busyAt = Date.now();
    while (Date.now() - busyAt < delay) {}
    window.freeAt = Date.now();
  }, 0);
  return { start, same, visible };
};
let id;
try {
  report.chrome = (await cmd('Browser.getVersion')).product;
  await pause(800);
  id = (await cmd('Extensions.loadUnpacked', { path: D + '/pkg/app' })).id;
  if(process.argv[3]==='extra') await (await import('./visibility.mjs')).extra({report,open,cmd,wait,activate,edit});
  else for (const [mode, changed, delay] of [
    ['return-short', true, 1450],
    ['return-long', true, 1450],
    ['return-control', false, 1450],
    ['api-same', false, 820],
    ['api-change', true, 820],
    ['api-timeout', false, 4100],
  ]) {
    const row = { mode, changed, delay };
    report.rows.push(row);
    const { panel, src, a, b } = await open(mode);
    const ui = mode.startsWith('return');
    if (ui) {
      await panel(() => document.querySelector('#scan-action').click());
      await wait(() => panel(() => document.querySelector('#board').dataset.phase === 'ready'));
      await panel(() => document.querySelector('#scan-action').click());
      await pause(550);
      await panel(() => document.querySelector('[data-card=prices]').click());
      await pause(250);
      await panel(() => {
        window.frames = [];
        window.halt = false;
        const take = (label) => {
          const d = document.querySelector('#board').dataset,
            price = document.querySelector('[data-card=prices]'),
            detail = document.querySelector('#detail');
          const verdict = /Stejná částka i v jiném zdroji:\s*1/.test(price?.innerText);
          const old = /537 Kč.*Stejná částka/i.test(detail?.innerText.replace(/\s+/g, ' '));
          frames.push([Date.now(), label, document.visibilityState, d.phase, d.display, verdict, old]);
        };
        document.addEventListener('visibilitychange', () => take('event'));
        const tick = () => {
          if (!halt) {
            take('frame');
            requestAnimationFrame(tick);
          }
        };
        tick();
      });
    } else {
      await panel(async () => {
        const { createInspector } = await import('./inspector.js');
        window.test = createInspector({ tabId: +location.hash.slice(1) });
        window.extract = (s = test.getState()) => [
          s.status,
          s.display,
          s.freshness.reason,
          s.freshness.checkedAt,
          s.requestId,
          s.sequence,
        ];
        await test.start();
      });
      await wait(() => panel(() => test.getState().display === 'current'));
      await pause(280);
    }
    row.before = await panel(state);
    await activate(a);
    await wait(() => panel(() => document.visibilityState === 'hidden'));
    await pause(mode === 'return-short' ? 350 : mode === 'return-long' || mode === 'return-control' ? 4200 : 220);
    row.background = await panel(state);
    const action = await src(edit, { changed, delay });
    row.sameDOM = action.same;
    row.visible = action.visible;
    await pause(35);
    if (ui) {
      await activate(b);
      await wait(() => panel(() => document.visibilityState === 'visible'));
      await pause(2600);
      row.after = await panel(state);
      row.trace = await panel(() => {
        halt = true;
        return frames;
      });
      row.trace = row.trace
        .filter((r) => r[0] >= action.start - 40 || r[1] === 'event')
        .map(([t, ...rest]) => [t - action.start, ...rest]);
      row.staleSamples = row.trace
        .filter(
          ([dt, event, v, , , verdict, old]) =>
            dt >= 0 && event === 'frame' && v === 'visible' && (verdict || old),
        )
        .map((r) => r[0]);
      console.log(mode, row.before, row.background, row.after, row.staleSamples.slice(0, 9));
    } else {
      row.sent = await panel(() => {
        const before = extract();
        window.replied = null;
        const start = Date.now();
        test
          .checkFreshness()
          .then((s) => (window.replied = { end: Date.now(), value: extract(s), published: extract() }));
        return { start, before, afterSend: extract() };
      });
      await pause(190);
      row.during = await panel(() => [!!replied, extract()]);
      row.reply = await wait(() => panel(() => replied));
      row.elapsed = row.reply.end - row.sent.start;
      row.sent.start -= action.start;
      row.reply.end -= action.start;
      console.log(mode, row.during[0], row.elapsed, row.reply.value.slice(0, 3));
    }
    row.sourceBusy = await src((t) => [busyAt - t, freeAt - t], action.start);
    if (!ui) {
      await pause(1500);
      row.later = await panel(() => extract());
    }
    save('background', report);
    for (const targetId of [b, a]) await cmd('Target.closeTarget', { targetId });
    await pause(200);
  }
} finally {
  save(process.argv[3]==='extra'?'visibility':'background', report);
  const exit = once(chrome, 'exit');
  await cmd('Browser.close').catch(() => {});
  await exit;
  await server.close();
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
}
if(process.argv[3]!=='extra')for (const row of report.rows) {
  assert.equal(row.background[0], 'hidden');
  assert.equal(row.sameDOM, true);
  if (row.reply) {
    assert(!row.during[0]);
    assert.deepEqual(row.reply.value, row.reply.published);
  }
  if (row.changed && row.staleSamples?.length) process.exitCode = 1;
}
