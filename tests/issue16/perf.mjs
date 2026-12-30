import fs from 'node:fs';
import assert from 'node:assert/strict';
import { args, number } from './lib.mjs';
import { start, ok, capture, line } from './browser.mjs';
import { live, pathFor } from './fixtures.mjs';

export function stats(rows) {
  const summary = {};
  if (!rows.length) return summary;
  for (const key of Object.keys(rows[0])) {
    const x = rows.map((r) => r[key]).sort((a, b) => a - b);
    const n = x.length;
    assert(x.every(Number.isFinite), key);
    const mean = x.reduce((s, v) => s + v, 0) / n;
    summary[key] = {
      n,
      min: x[0],
      median: number((x[Math.floor((n - 1) / 2)] + x[Math.floor(n / 2)]) / 2),
      p95: x[Math.ceil(0.95 * n) - 1],
      max: x[n - 1],
      variance: number(x.reduce((s, v) => s + (v - mean) ** 2, 0) / n),
    };
  }
  return summary;
}
const block = (rows) => ({ rows, stats: stats(rows) });
const clean = (x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, number(v)]));

async function marks(app, panel) {
  const debug = await app.context.newCDPSession(panel);
  await debug.send('Debugger.enable');
  let last = 0;
  for (const [name, needle] of [
    ['send', 'const [frame]'],
    ['receive', 'if (current !== session)'],
    ['analyze', 'analyze(frame.result)'],
    ['status', 'status.replaceChildren()'],
    ['render', 'render(session);'],
  ]) {
    last = line(app.ext + '/ui.js', needle, last);
    const bp = await debug.send('Debugger.setBreakpointByUrl', {
      url: app.base + 'ui.js',
      lineNumber: last,
      condition: "(performance.mark('axo16-" + name + "'),false)",
    });
    assert.equal(bp.locations.length, 1);
    assert.equal(bp.locations[0].lineNumber, last);
  }
  return debug;
}

// Observe the first and last executable expressions inside the injected file.
// Only durations are subtracted, so no synchronisation of renderer clocks is assumed.
async function collectorMarks(app, session) {
  let contextId;
  const url = app.base + 'collect.js';
  session.on('Debugger.scriptParsed', (s) => {
    if (s.url === url) contextId = s.executionContextId;
  });
  await session.send('Runtime.enable');
  await session.send('Debugger.enable');
  for (const [name, needle] of [
    ['begin', 'var snapshot ='],
    ['end', 'return snapshot.default'],
  ]) {
    const pos = line(app.ext + '/collect.js', needle);
    const bp = await session.send('Debugger.setBreakpointByUrl', {
      url,
      lineNumber: pos,
      condition: "(performance.mark('axo16-" + name + "'),false)",
    });
    assert(bp.locations.every((l) => l.lineNumber === pos)); // Script may be GCed. Require both marks on each subsequent scan.
  }
  return async () => {
    assert(contextId);
    const expression =
      '["axo16-begin","axo16-end"].map(k=>{const a=performance.getEntriesByName(k);' +
      'performance.clearMarks(k);return a.length===1?a[0].startTime:null})';
    const { result } = await session.send('Runtime.evaluate', { contextId, expression, returnByValue: true });
    const [start, end] = result.value;
    assert(Number.isFinite(start) && Number.isFinite(end) && end >= start);
    return number(end - start);
  };
}

// The observer runs after synchronous render(). Two rAFs are an opportunity to paint, not proof of display.
async function refresh(panel, instrumented) {
  return panel.evaluate(
    (marked) =>
      new Promise((resolve, reject) => {
        const deadline = setTimeout(() => reject(Error('refresh timeout')), 45000);
        const now = () => performance.now();
        const status = document.querySelector('#status');
        const observer = new MutationObserver(() => {
          if (!/Hotovo|Částečně|selhala/.test(status.textContent)) return;
          clearTimeout(deadline);
          observer.disconnect();
          const committed = now();
          if (!status.querySelector('h2')) return reject(Error('collection failed'));
          document.querySelector('section').getBoundingClientRect();
          const layout = now();
          const m = (k) => performance.getEntriesByName('axo16-' + k)[0]?.startTime;
          const timings = marked
            ? {
                collectTransfer: m('receive') - m('send'),
                legacy: m('status') - m('analyze'),
                statusDOM: m('render') - m('status'),
                metaDOM: committed - m('render'),
                layout: layout - committed,
              }
            : {};
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              resolve({ ...timings, clickToDOM: committed - t, clickToFrames: now() - t });
            }),
          );
        });
        observer.observe(status, { childList: true, subtree: true });
        performance.clearMarks();
        const t = now();
        document.querySelector('#reload').click();
      }),
    instrumented,
  );
}

async function mem(session) {
  await session.send('HeapProfiler.collectGarbage');
  const { usedSize } = await session.send('Runtime.getHeapUsage');
  const { nodes, documents, jsEventListeners } = await session.send('Memory.getDOMCounters');
  return { bytes: usedSize, nodes, documents, listeners: jsEventListeners };
}

// A separate invocation of the identical expression in an isolated world.
// Only numbers leave the renderer. JSON size/time is a proxy, not the native IPC format.
async function paired(ext, session, n) {
  const { frameTree } = await session.send('Page.getFrameTree');
  const { executionContextId } = await session.send('Page.createIsolatedWorld', {
    frameId: frameTree.frame.id,
    worldName: 'axo16-benchmark',
  });
  const src = fs.readFileSync(ext + '/collect.js', 'utf8');
  const expression =
    '(()=>{const t=performance.now();const d=' +
    src +
    '\nconst u=performance.now();const wire=JSON.stringify(d);const v=performance.now();' +
    'return {isolatedCollect:u-t,stringify:v-u,utf8Bytes:new TextEncoder().encode(wire).length}})()';
  const rows = [];
  for (let i = 0; i < n; i++) {
    const result = await session.send('Runtime.evaluate', {
      expression,
      contextId: executionContextId,
      returnByValue: true,
    });
    assert(!result.exceptionDetails);
    const row = result.result.value;
    assert(row.utf8Bytes > 0);
    rows.push(clean(row));
  }
  return block(rows);
}
function replayTimes(snapshot, engines, n) {
  const input = JSON.stringify(snapshot);
  const runners = { legacyNode: engines.legacy, currentNode: engines.current.run };
  if (engines.distinct) runners.candidateNode = engines.candidate.run;
  const rows = [];
  for (let i = 0; i <= n; i++) {
    const row = {};
    const keys = Object.keys(runners);
    for (const k of i % 2 ? keys : keys.reverse()) {
      const s = JSON.parse(input),
        t = performance.now(),
        result = runners[k](s);
      row[k] = number(performance.now() - t);
      if (k === 'legacyNode') assert(result.snapshot.id === s.snapshot.id);
      else assert(result.snapshotId === s.snapshot.id);
    }
    if (i > 0) rows.push(row);
  }
  return block(rows);
}

async function warm(app, page, opened, engines, n) {
  const { panel } = opened;
  const source = await app.context.newCDPSession(page);
  const rawPanel = await app.context.newCDPSession(panel);
  await panel.bringToFront();
  const heap = [],
    unmarked = [],
    measured = [],
    states = [];
  async function memory(after) {
    heap.push({ after, panel: await mem(rawPanel), source: await mem(source) });
  }
  await memory(0);
  for (let i = 1; i <= n; i++) {
    unmarked.push(clean(await refresh(panel, false)));
    states.push(await ok(panel, page.url()));
    if (i === Math.ceil(n / 2) || i === n) await memory(i);
  }
  const readCollection = await collectorMarks(app, source);
  const debug = await marks(app, panel);
  for (let i = 0; i < n; i++) {
    const row = clean(await refresh(panel, true));
    row.collect = await readCollection();
    row.dispatchAndReturn = number(row.collectTransfer - row.collect);
    assert(Object.values(row).every((v) => Number.isFinite(v) && v >= 0));
    measured.push(row);
    states.push(await ok(panel, page.url()));
  }
  await debug.detach();
  await source.send('Debugger.disable');
  const { snapshot: s } = await capture(app, opened);
  assert(s.url.replace(/\/$/, '') === page.url().replace(/\/$/, ''));
  const dimensions = Object.fromEntries(
    ['meta', 'blocks', 'headings', 'links', 'images', 'priceSources', 'errors'].map((k) => [k, s[k].length]),
  );
  if (page.url() === pathFor('heavy'))
    assert(dimensions.headings >= 92 && dimensions.links >= 92 && dimensions.images >= 93);
  const size = {
    ...dimensions,
    nodes: Object.keys(s.nodes).length,
    wireUTF8: Buffer.byteLength(JSON.stringify(s)),
  };
  const replay = replayTimes(s, engines, n);
  const isolated = await paired(app.ext, source, n);
  return { size, heap, states, plain: block(unmarked), marked: block(measured), isolated, replay };
}

export async function bench(ext, engines) {
  const n = Number(args.warm),
    cold = Number(args.cold);
  for (const k of [n, cold]) assert(Number.isSafeInteger(k) && k >= 1);
  const jobs = [
    { url: pathFor('a'), local: true },
    { url: pathFor('heavy'), local: true },
  ];
  if (args.live) jobs.push(...live.map((url) => ({ url, local: false })));
  const results = [];
  for (const job of jobs) {
    const entry = { ...job, attempts: [], status: 'BLOCKED' },
      samples = [];
    const { url, local } = job;
    results.push(entry);
    for (let i = 0; i < cold; i++) {
      const attempt = { stage: 'launch' };
      entry.attempts.push(attempt);
      let app;
      try {
        app = await start(ext, !local);
        const page = await app.context.newPage();
        attempt.stage = 'navigation';
        const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
        attempt.http = response.status();
        if (!response.ok() || page.url() !== url) continue;
        if (!local) await page.waitForTimeout(2000);
        else await page.waitForLoadState('load');
        attempt.stage = 'content';
        const valid = await page.evaluate(
          () => document.querySelectorAll('h1,h2,h3').length >= 2 && !!document.title,
        );
        if (!valid) continue;
        attempt.stage = 'action';
        const opened = await app.open(page);
        attempt.state = opened.state;
        samples.push(opened.times);
        if (!entry.warm) {
          attempt.stage = 'warm';
          entry.warm = await warm(app, page, opened, engines, n);
        }
        attempt.stage = 'done';
      } catch (e) {
        if (local) throw e;
        // Never emit network messages, exception details, DOM or input data for public pages.
        attempt.error =
          e.name === 'TimeoutError' ? 'timeout' : e.code === 'ERR_ASSERTION' ? 'assertion' : 'runtime';
      } finally {
        if (app) await app.close();
      }
    }
    entry.cold = block(samples);
    if (entry.attempts.some((a) => ['launch', 'action', 'warm'].includes(a.stage))) entry.status = 'FAIL';
    else if (entry.warm && samples.length === cold) entry.status = 'PASS';
    console.log(url, entry.status, samples.length, entry.warm?.plain.stats.clickToDOM.median);
  }
  return { cold, n, results };
}
