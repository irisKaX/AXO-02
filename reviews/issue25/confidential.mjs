// Artificial values only. No raw URL, header, DOM, cookie value or client identifier in the evidence.
import { randomBytes } from 'node:crypto';
import { D, documentFor, plan } from './conditions.mjs';
import assert from 'node:assert/strict';
const { setup, save } = await import(D + '/prior/panel.mjs');
const key = () => randomBytes(12).toString('hex');
const query = key(),
  link = key(),
  user = key(),
  secret = key(),
  serverCookie = key();
const codes = [query, link, user, secret, serverCookie];
const represented = (s) => codes.some((x) => s.includes(x));
const env = await setup(({ path }) =>
  path === '/osobni/overeni'
    ? {
        body: documentFor(
          plan(619, 'Jantar') +
            '<input type="password" value="' +
            secret +
            '"><textarea>' +
            secret +
            '</textarea>',
          '<meta name="robots" content="index"><link rel="canonical" href="/osobni/overeni?token=' + link + '">',
        ),
        headers: {
          Link: '</osobni/overeni?token=' + link + '>; rel="canonical"',
          'X-Robots-Tag': 'index',
          'Cache-Control': 'no-store',
          'Set-Cookie': 'probe=' + serverCookie + '; Path=/; Secure; SameSite=Lax',
        },
      }
    : null,
);
const out = { ...env.info, trials: [] };
try {
  for (const hidden of [true, false]) {
    let consoleHits = 0;
    const observe = (e) => {
      if (represented(e.text())) consoleHits++;
    };
    env.ctx.on('console', observe);
    const { tab, p, state, check, close } = await env.open('overeni' + (hidden ? '?token=' + query : ''));
    const cookieVisible = await tab.evaluate((user) => {
      document.cookie = 'fixture=' + user + '; Path=/; Secure; SameSite=Lax';
      return document.cookie.includes(user);
    }, user);
    const before = env.server.seen.length;
    await p.evaluate(async () => {
      await api.capture('mobile');
      await api.checkHeaders();
    });
    await p.waitForTimeout(400);
    const requests = env.server.seen
      .slice(before)
      .filter((r) => r.path === '/osobni/overeni')
      .map((x) => [x.method, !!x.headers.cookie, !!x.headers.referer, represented(JSON.stringify(x))]);
    const s = await state();
    const trial = {
      hidden,
      cookieVisible,
      requests,
      header: s.data.sections.robots.headers.state,
      why: s.data.sections.robots.headers.reason,
      previews: s.previews.state,
      prices: s.data.sections.prices.items.filter((x) => x.current).map((x) => x.amount),
      events: await check(),
      consoleHits,
      exposed: represented(
        await p.evaluate(() =>
          JSON.stringify([
            rows,
            document.body.innerText,
            location.href,
            { ...localStorage },
            { ...sessionStorage },
          ]),
        ),
      ),
    };
    out.trials.push(trial);
    await close();
    env.ctx.off('console', observe);
  }
  save('confidential', out);
  for (const x of out.trials) {
    console.log(x.hidden, x.header, x.why, x.requests, x.consoleHits, x.exposed);
    assert.deepEqual(x.requests, x.hidden ? [] : [['GET', false, false, false]]);
    assert.equal(x.previews, 'unavailable');
    assert.deepEqual(x.prices, ['619']);
    if (x.hidden) assert.equal(x.why, 'ADDRESS_HIDDEN');
    else assert.equal(x.header, 'checked');
    assert(x.cookieVisible && !x.consoleHits && !x.exposed);
  }
} finally {
  await env.close();
}
