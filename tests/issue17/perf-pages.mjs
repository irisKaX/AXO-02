// The pages of the preparation #16 (tests/issue16/fixtures.mjs, commit cbada1e), unchanged.
// Fabricated, signed-out pages. No network request is used to serve these paths.
export const origin = 'https://www.o2.cz';
export const pathFor = (key) => origin + '/osobni/axo-check-' + key;
export const live = [
  '/osobni/oneplay',
  '/osobni/volani/mobilni-tarify',
  '/podnikatele-a-firmy/cloud/office-365',
  '/osobni/oneplay/smart-tv',
].map((p) => origin + p);
export const data = (letter, price) => ({
  letter,
  price,
  declared: price + 7,
  name: 'Atlas ' + letter,
  title: 'Přehled ' + letter,
  heading: 'Připojení ' + letter,
  description: 'Popis nabídky ' + letter,
  link: 'Zjistit více ' + letter,
  href: '/osobni/ukazka-' + letter,
  alt: 'Signál ' + letter,
  button: 'Zvolit ' + letter,
  social: 'Sdílení ' + letter,
});
export const targets = {
  a: data('Alfa', 317),
  changed: data('Delta', 428),
  b: data('Beta', 562),
  c: data('Gama', 641),
  heavy: data('Sigma', 735),
};
const json = (o) => '<script type="application/ld+json">' + JSON.stringify(o) + '</script>';
function card(name, price) {
  return (
    '<article class="d3-tariff"><h3>' +
    name +
    '</h3><div class="d3-tariff__price-container"><div class="d3-tariff__price-comparison"><div class="d3-tariff__price-comparison__box"><strong>' +
    price +
    ' Kč / měsíc</strong><div class="d3-text"><p>samostatně s DPH</p></div></div></div></div></article>'
  );
}
const product = (name, price) => ({
  '@type': 'Product',
  name,
  offers: [{ '@type': 'Offer', name: name + ' – měsíčně', price: String(price), priceCurrency: 'CZK' }],
});
export function html(t, size = 0) {
  const catalogue = Array.from({ length: size }, (_, i) => product('Vlna ' + i, 120 + i));
  const table = catalogue
    .map(
      (p, i) =>
        '<tr><th>Volba ' +
        i +
        '</th><td>' +
        (120 + i) +
        ' Kč</td><td><a href="/osobni/vlna-' +
        i +
        '">Více ' +
        i +
        '</a></td></tr>',
    )
    .join('');
  const gallery = catalogue
    .map(
      (p, i) =>
        card(p.name, 120 + i) +
        '<img width="80" height="46" src="/axo-local/' +
        i +
        '.png" alt="Schéma ' +
        i +
        '">',
    )
    .join('');
  return (
    '<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>' +
    t.title +
    '</title><meta name="description" content="' +
    t.description +
    '">' +
    '<meta property="og:title" content="' +
    t.social +
    '"><meta property="og:image" content="/axo-local/social.png">' +
    '<meta name="robots" content="noindex"><link rel="canonical" href="' +
    origin +
    '/osobni/kanonicka">' +
    json({ '@context': 'https://schema.org', '@graph': [product(t.name, t.declared), ...catalogue] }) +
    '<style>img{display:block}main{max-width:680px}td{padding:4px}</style></head><body><main>' +
    '<h1>' +
    t.heading +
    '</h1>' +
    card(t.name, t.price) +
    '<a href="' +
    t.href +
    '">' +
    t.link +
    '</a> <a role="button" href="/osobni/prepnout">Přepnout ' +
    t.letter +
    '</a>' +
    '<button type="button">' +
    t.button +
    '</button><img width="96" height="48" src="/axo-local/' +
    t.letter +
    '.png" alt="' +
    t.alt +
    '">' +
    '<picture><source media="(max-width: 600px)" srcset="/axo-local/narrow.png"><img alt="Profil" src="/axo-local/wide.png"></picture>' +
    '<table><tbody>' +
    table +
    '</tbody></table>' +
    gallery +
    '</main></body></html>'
  );
}
export const empty = '<!doctype html><html lang="cs"><body><p>Bez nabídky</p></body></html>';
export const broken =
  '<!doctype html><html lang="cs"><head><title>Kopie</title><title>Kopie</title><meta name="description"><meta name="description" content=""><script type="application/ld+json">{</script></head><body><h2>Úvod</h2><h4>Konec</h4><a href="">Prázdný</a><img width="12" height="18" src="/axo-local/none.png"><img width="9" height="8" alt="" src="/axo-local/empty.png"></body></html>';
export const privateTest =
  '<!doctype html><meta charset="utf-8"><title>Kontrola</title><main><h1>Přístup</h1><p>Vaše heslo je <b>Axotest</b>sentinel.</p></main>';
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);
export async function limitNetwork(context, online) {
  await context.route(/^https?:/, (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (req.method() !== 'GET' || url.origin !== origin) return route.abort();
    if (online) {
      if (req.isNavigationRequest() && !live.includes(req.url())) return route.abort();
      return route.continue();
    }
    const key = url.pathname.split('/axo-check-')[1];
    if (url.href === pathFor(key) && Object.hasOwn(targets, key))
      return route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: html(targets[key], key === 'heavy' ? 90 : 0),
      });
    if (url.pathname.startsWith('/axo-local/')) return route.fulfill({ contentType: 'image/png', body: png });
    return route.abort();
  });
}
