import { setup, seed, save } from './panel.mjs';
import assert from 'node:assert/strict';
const { plan, documentFor, ld, off } = await import(seed + 'matrix.mjs');
const product = (p) => plan(p, 'Jiskra');
const heads = '<style>.off{opacity:0}</style>' + ld([off(827)], 'Jiskra');
const body =
  '<section id="one">' + product(827) + '</section><section id="two" class="off">' + product(854) + '</section>';
const env = await setup(({ path }) =>
  path.startsWith('/osobni/')
    ? { body: documentFor(body, heads), headers: { 'cache-control': 'no-store' } }
    : null,
);
const out = { ...env.info };
const brief = (s) => [
  s.status,
  s.display,
  s.freshness.reason ?? s.reason?.code,
  s.requestId,
  s.data?.sections.prices.items.filter((x) => x.current).map((x) => [x.amount, x.verdict.state]) ?? null,
];
try {
  const { tab, p, check, ready, state, id, ms } = await env.open('prepnuti');
  out.firstMs = ms;
  out.initial = brief(await state());
  const delayed = async () => {
    await tab.waitForTimeout(1600);
    const automatic = brief(await state());
    await p.evaluate(() => api.checkFreshness());
    await p.waitForTimeout(750);
    const checked = brief(await state());
    await p.evaluate(() => api.refresh());
    await ready();
    return { automatic, checked, fresh: brief(await state()) };
  };
  const visible = () =>
    tab.evaluate(() =>
      [...document.querySelectorAll('section')]
        .filter((s) => getComputedStyle(s).opacity === '1')
        .map((s) => s.querySelector('strong').innerText),
    );
  const first = await visible();
  const identical = await tab.evaluate(() => {
    const t = document.body.innerText;
    document.querySelector('#one').className = 'off';
    document.querySelector('#two').className = '';
    return t === document.body.innerText;
  });
  out.swap = { first, second: await visible(), identical, ...(await delayed()) };
  save('sessions', out);
  await tab.evaluate(() => {
    document.querySelector('#one').style.opacity = 1;
    document.querySelector('#two').style.opacity = 0;
  });
  out.inline = { visible: await visible(), ...(await delayed()) };
  save('sessions', out);
  // Real permission boundary. User focuses a tab without clicking the extension there.
  const other = await env.ctx.newPage();
  await other.goto(tab.url());
  await other.bringToFront();
  out.other = await p.evaluate(async () => {
    const { createInspector, tabFromAddress } = await import('./inspector.js');
    const [ungranted] = await chrome.tabs.query({ active: true, currentWindow: true });
    async function inspect(opts) {
      const reader = createInspector(opts);
      await reader.start();
      const s = reader.getState();
      reader.stop();
      return [s.status, s.display, s.reason?.code, !!s.data, s.can];
    }
    return {
      urlVisible: !!ungranted.url,
      byId: await inspect({ tabId: ungranted.id }),
      manual: await inspect({ tabId: tabFromAddress('#https://www.o2.cz/osobni/prepnuti') }),
      absent: await inspect({ tabId: null }),
    };
  });
  await other.close();
  await p.evaluate(() => {
    window.two = Promise.all([api.refresh(), api.refresh()]);
  });
  await p.evaluate(() => two);
  await ready();
  out.winner = brief(await state());
  assert.equal((await state()).source.tabId, id);
  await tab.evaluate(() => history.pushState({}, '', '/osobni/jina'));
  await p.waitForFunction(() => api.getState().display !== 'current');
  await p.waitForTimeout(500);
  out.address = brief(await state());
  await tab.close();
  await p.waitForFunction(() => api.getState().status === 'unavailable');
  out.closed = brief(await state());
  out.events = await check();
  save('sessions', out);
  console.log(out.swap, out.inline, out.other, out.closed);
} finally {
  await env.close();
}
