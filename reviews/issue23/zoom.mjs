// Same fixture as P09. Observe zoom in an isolated profile, without altering the extension.
import { setup, D, save } from './panel.mjs';
const { web } = await import(D + '/b/tests/issue20/pages.mjs');
const env = await setup(web()),
  out = { ...env.info, trials: [] };
try {
  const { tab, p, ready, id } = await env.open('dlouha');
  await p.evaluate((id) => {
    window.zoomEvents = [];
    chrome.tabs.onZoomChange.addListener((e) =>
      zoomEvents.push([
        e.tabId === id ? 'source' : 'other',
        e.oldZoomFactor,
        e.newZoomFactor,
        e.zoomSettings.scope,
      ]),
    );
  }, id);
  const get = async () => [
    await tab.evaluate(() => innerWidth),
    ...(await p.evaluate(
      async (id) => [await chrome.tabs.getZoom(id), (await chrome.tabs.getZoomSettings(id)).scope],
      id,
    )),
  ];
  for (const capture of [false, true, true, true]) {
    await p.evaluate((id) => chrome.tabs.setZoom(id, 1.5), id);
    await p.waitForTimeout(600);
    await p.evaluate(() => api.refresh());
    await ready();
    const before = await get();
    const other = await env.ctx.newPage();
    await other.goto('https://www.o2.cz/osobni/kratka');
    await p.evaluate(() => (window.zoomEvents = []));
    if (capture) {
      await p.evaluate(() => {
        window.finished = api.capture('mobile');
      });
      await p.waitForFunction(() => api.getState().previews.state === 'running');
    }
    await other.bringToFront();
    if (capture) await p.evaluate(() => finished);
    await p.waitForTimeout(600);
    const after = await get(),
      focus = await other.evaluate(() => document.visibilityState);
    const details = await p.evaluate(() => {
      const profile = api.getState().previews.profiles.mobile;
      return { events: zoomEvents, state: profile.state, px: profile.image?.width, reason: profile.reason?.code };
    });
    const row = { capture, before, after, focus, ...details };
    console.log(row);
    out.trials.push(row);
    save('zoom', out);
    await other.close();
    await p.evaluate((id) => chrome.tabs.setZoom(id, 1), id);
  }
} finally {
  await env.close();
}
