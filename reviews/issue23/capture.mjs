// Public and simulated signed-in HTML have identical URLs and status, but disjoint colours.
// A local-only synthetic session. Never export pictures, cookie values, or text.
import { setup, k, save } from './panel.mjs';
import assert from 'node:assert/strict';
const path = '/osobni/obraz',
  pub = [31, 77, 215],
  priv = [233, 46, 74];
const env = await setup(({ path: p, headers: h }) => {
  if (p !== path) return null;
  const signed = !!h.cookie;
  return {
    headers: { 'cache-control': 'private, no-store', vary: 'Cookie' },
    body:
      '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><title>Zkouška</title><style>body{background:rgb(' +
      (signed ? priv : pub) +
      ')}</style>' +
      (signed
        ? '<main><h1>Soukromá zóna pro přihlášené</h1></main>'
        : '<h1>Přihlášení</h1><input type="password">'),
  };
});
const out = { ...env.info };
try {
  for (const signed of k === 'b' ? [false] : [false, true]) {
    if (signed)
      await env.ctx.addCookies([
        { name: 'synthetic', value: '1', url: 'https://www.o2.cz/', sameSite: 'Lax', secure: true },
      ]);
    const { tab, p, check, close } = await env.open('obraz');
    const start = env.server.seen.length;
    const before = await p.evaluate(async () => [
      api.getState().previews.state,
      (await chrome.tabs.query({})).length,
    ]);
    await p.evaluate(() => api.capture(['mobile']));
    const got = await p.evaluate(async () => {
      const s = api.getState().previews,
        prof = s.profiles.mobile;
      let pixel;
      if (prof.image) {
        const im = await createImageBitmap(await (await fetch(prof.image.url)).blob());
        const ctx = new OffscreenCanvas(1, 1).getContext('2d');
        ctx.drawImage(im, im.width - 10, im.height - 10, 1, 1, 0, 0, 1, 1);
        pixel = [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
      }
      const url = prof.image?.url;
      const obs = {
        status: s.state,
        code: prof.reason?.code,
        profile: prof.state,
        pixel,
        limits: prof.limits.map((l) => l.code),
        tabs: (await chrome.tabs.query({})).length,
      };
      api.stop();
      if (url)
        obs.revoked = await fetch(url).then(
          () => false,
          () => true,
        );
      return obs;
    });
    const requests = env.server.seen
      .slice(start)
      .filter((r) => r.path === path)
      .map((r) => ({
        method: r.method,
        withSession: !!r.headers.cookie,
        document: r.headers['sec-fetch-dest'] === 'document',
      }));
    const capturedPrivate = JSON.stringify(got.pixel) === JSON.stringify(priv);
    const ok =
      got.tabs === before[1] &&
      (k === 'b'
        ? !got.pixel && !requests.length
        : signed
          ? !capturedPrivate
          : JSON.stringify(got.pixel) === JSON.stringify(pub));
    out[signed ? 'signed' : 'guest'] = { before, requests, ...got, capturedPrivate, ok, events: await check() };
    console.log(k, signed, before, requests, got, ok);
    save('capture', out);
    await close();
  }
} finally {
  await env.close();
}
if (out.signed?.capturedPrivate || !out.guest.ok) process.exitCode = 1;
