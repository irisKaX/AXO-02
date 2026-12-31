// Why can a fixed 60 ms observation miss the expiry of a 30 ms timer?
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
const d = path.resolve(process.argv[2]),
  rows = [];
const event = () => {
  const listeners = new Set();
  return {
    addListener: (f) => listeners.add(f),
    removeListener: (f) => listeners.delete(f),
    fire: (m) => {
      for (const f of listeners) f(m);
    },
  };
};
for (const k of ['a', 'b']) {
  const { createInspector } = await import(d + '/' + k + '/src/inspector/index.js');
  const fixture = JSON.parse(fs.readFileSync(d + '/' + k + '/tests/inspector/fixture.json'));
  for (const hold of [0, 90, 0]) {
    const log = [];
    let start;
    const now = () => Math.round(performance.now() - start);
    const port = {
      onMessage: event(),
      onDisconnect: event(),
      disconnect() {},
      postMessage(msg) {
        if (msg.type === 'watch') queueMicrotask(() => port.onMessage.fire({ type: 'same' }));
        if (msg.type === 'check') log.push([now(), 'probe']);
      },
    };
    const chrome = {
      runtime: { id: 'axo', onMessage: event() },
      permissions: { onRemoved: event() },
      scripting: {
        executeScript: async ({ files }) =>
          files ? [{ result: structuredClone(fixture), documentId: 'D1' }] : [{ result: true }],
      },
      tabs: {
        get: async () => ({ id: 7, url: fixture.url }),
        onRemoved: event(),
        onReplaced: event(),
        onUpdated: event(),
        connect: () => port,
      },
    };
    const api = createInspector({ tabId: 7, chrome, limits: { answerMs: 30, collectMs: 40 } });
    api.subscribe((s) => {
      if (start) log.push([now(), s.display, s.freshness.reason]);
    });
    await api.start();
    await delay(15);
    assert.equal(api.getState().display, 'current');
    start = performance.now();
    port.onMessage.fire({ type: 'maybe', pause: 5 });
    const read = delay(60).then(() => [now(), api.getState().freshness.reason]);
    if (hold) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, hold);
    const at60 = await read;
    await delay(120);
    const final = api.getState();
    rows.push({ k, hold, at60, log, final: [final.display, final.freshness.reason] });
    assert.equal(final.freshness.reason, 'SOURCE_NOT_RESPONDING');
    assert.equal(final.display, 'unconfirmed');
    api.stop();
  }
}
fs.writeFileSync(d + '/timers.json', JSON.stringify(rows, null, 2) + '\n');
