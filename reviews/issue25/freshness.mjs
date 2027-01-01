// Real client of the public interface, no implementation of a UI.
import assert from 'node:assert/strict';
import { D, plan, ld, off, documentFor, name } from './conditions.mjs';
const { setup, save } = await import(D + '/prior/panel.mjs');
const { validate } = await import(D + '/rb/reviews/issue19/common.mjs');
const body = documentFor(
  '<section id="one">' + plan(619, name) + '</section><section id="two">' + plan(641, name) + '</section>',
  '<style>#two{opacity:0}</style><style id="rule"></style>' + ld([off(619)], name),
);
const env = await setup(({ path }) => (path === '/osobni/obnova' ? { body } : null));
const out = { ...env.info };
try {
  const { tab, p, id, ms } = await env.open('obnova');
  out.iconMs = ms;
  await p.evaluate(async (tabId) => {
    api.stop();
    const { createInspector } = await import('./inspector.js');
    window.api = createInspector({ tabId });
    window.feed = [];
    window.off = api.subscribe((s) => feed.push([performance.now(), s]));
    window.small = () => {
      const s = api.getState();
      return [
        s.requestId,
        s.sequence,
        s.status,
        s.display,
        s.reason?.code ?? s.freshness.reason,
        s.data?.sections.prices.items.filter((x) => x.current).map((x) => x.amount) ?? [],
      ];
    };
  }, id);
  const ready = async () =>
    p.waitForFunction(
      () =>
        api.getState().display === 'current' &&
        api.getState().data.sections.images.fileSummary?.state !== 'pending',
    );
  const take = () => p.evaluate(() => small());
  out.before = await take();
  const t = performance.now();
  await p.evaluate(() => api.start());
  await ready();
  out.scanMs = Math.round(performance.now() - t);
  out.views = await p.evaluate(() => {
    const initial = api.getState();
    const read = () => {
      const s = api.getState();
      return {
        row: small(),
        sameData: s.data === initial.data,
        sameIdentity: s.identity === initial.identity,
        can: s.can,
      };
    };
    return [read(), read(), read()];
  });
  const verify = () =>
    p.evaluate(async () => {
      const s = api.getState(),
        beg = performance.now();
      await api.checkFreshness();
      return {
        elapsed: performance.now() - beg,
        returned: small(),
        sameCheck: s.freshness.checkedAt === api.getState().freshness.checkedAt,
      };
    });
  out.noChange = await verify();
  await p.waitForTimeout(1400);
  out.laterNoChange = await take();
  out.shown = await tab.evaluate(() => {
    const sheet = document.getElementById('rule').sheet;
    sheet.insertRule('#one{opacity:0}', 0);
    sheet.insertRule('#two{opacity:1}', 1);
    return [...document.querySelectorAll('section')]
      .filter((s) => s.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      .map((s) => s.querySelector('strong').innerText);
  });
  await p.waitForTimeout(2000);
  out.automatic = await take();
  out.manual = await verify();
  await p.waitForFunction(() => api.getState().display === 'outdated');
  out.later = await take();
  await p.evaluate(() => api.refresh());
  await ready();
  out.refreshed = await take();
  const feed = await p.evaluate(() => feed);
  out.flow = feed.map(([time, s], i) => {
    assert(validate(s), JSON.stringify(validate.errors?.slice(0, 1)));
    assert(!s.data || s.source.tabId === id);
    assert(!i || (s.sequence > feed[i - 1][1].sequence && s.requestId >= feed[i - 1][1].requestId));
    return {
      ms: Math.round(time - feed[0][0]),
      sequence: s.sequence,
      request: s.requestId,
      status: s.status,
      display: s.display,
      why: s.reason?.code ?? s.freshness.reason,
      hasData: !!s.data,
      can: s.can,
    };
  });
  const old = feed.find(([, s]) => s.display === 'current')[1],
    fresh = feed.at(-1)[1];
  out.sameDoc =
    old.identity.chromeDocumentId === fresh.identity.chromeDocumentId && !!fresh.identity.chromeDocumentId;
  out.distinctSnapshot = old.identity.snapshotId !== fresh.identity.snapshotId;
  out.teardown = await p.evaluate(async () => {
    off();
    const before = feed.length;
    await api.refresh();
    const after = feed.length,
      atStop = small();
    api.stop();
    await api.refresh();
    await api.start();
    return { before, after, atStop, afterStop: small(), afterStopEvents: feed.length };
  });
  save('freshness', out);
  assert(out.views.every((x) => x.sameIdentity && x.sameData));
  assert(out.sameDoc && out.distinctSnapshot);
  assert.equal(out.teardown.before, out.teardown.afterStopEvents);
  assert.deepEqual(out.teardown.atStop, out.teardown.afterStop);
  assert.deepEqual(out.shown, ['641 Kč / měsíc']);
  assert.deepEqual(out.refreshed.at(-1), ['641']);
  console.log(out.automatic, out.manual, out.later, out.refreshed);
  if (out.automatic[3] === 'current' || out.manual.returned[3] === 'current') process.exitCode = 1;
} finally {
  await env.close();
}
