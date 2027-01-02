// Made-up pages. Nothing here was copied from a real one.
export const ORIGIN = "https://www.o2.cz";
const ld = (...products) =>
  `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": products })}</script>`;
const product = (name, price, more = {}) => ({
  "@type": "Product",
  name,
  offers: [{ "@type": "Offer", name: `${name} – měsíčně`, price: String(price), priceCurrency: "CZK", ...more }],
});
const card = (name, price, label = "samostatně s DPH") =>
  `<article class="d3-tariff"><h3>${name}</h3><div class="d3-tariff__price-container"><div class="d3-tariff__price-comparison"><div class="d3-tariff__price-comparison__box"><strong>${price} Kč / měsíc</strong><div class="d3-text"><p>${label}</p></div></div></div></div></article>`;
const doc = (head, body) =>
  `<!doctype html><html lang="cs"><head><meta charset="utf-8">${head}</head><body>${body}</body></html>`;

/** Alfa: the card says 317, the data 324. Beta agrees. Gama is declared nowhere. */
export const offers = ({ letter = "Alfa", price = 317, declared = price + 7 } = {}) =>
  doc(
    `<title>Tarify ${letter}</title><meta name="description" content="Ukázkové tarify ${letter} pro vývoj rozhraní.">` +
      `<meta name="robots" content="noindex"><link rel="canonical" href="${ORIGIN}/osobni/ukazka">` +
      `<meta property="og:title" content="Sdílení ${letter}"><meta property="og:image" content="/ukazka/sdileni.png">` +
      ld(product(`Atlas ${letter}`, declared), product("Atlas Beta", 562)),
    `<main><h1>Tarify ${letter}</h1>${card(`Atlas ${letter}`, price)}${card("Atlas Beta", 562)}${card("Atlas Gama", 641)}` +
      `<h4>Další možnosti</h4><p>Vyberte si podle svého.</p>` +
      `<a href="/osobni/ukazka-detail">Zjistit více</a> <a href="https://example.com/partner" target="_blank" rel="noopener">Partner</a> ` +
      `<a href="#cenik">Ceník</a> <a href="tel:+420000000000">Zavolat</a> <a role="button" href="/osobni/ukazka-objednat">Objednat</a> <a href="">Bez cíle</a>` +
      `<button type="button">Zvolit ${letter}</button>` +
      `<img src="/ukazka/signal.png" width="96" height="48" alt="Signál ${letter}"><img src="/ukazka/pozadi.png" width="40" height="20" alt=""><img src="/ukazka/bez-popisu.png" width="40" height="20"></main>`,
  );
/** A small page with a relative canonical, a viewport and no rule for robots. */
export const allowed = doc(
  `<title>Povolená ukázka</title><meta name="description" content="Malá stránka pro vývoj rozhraní."><meta name="viewport" content="width=device-width, initial-scale=1">` +
    `<link rel="canonical" href="/osobni/povolena"><link rel="alternate" hreflang="cs" href="${ORIGIN}/osobni/povolena">`,
  `<main><h1>Povolená ukázka</h1><img src="/ukazka/signal.png" width="96" height="48" alt="Signál"><img src="/ukazka/signal.png" width="48" height="24" alt="Signál malý"><img src="/ukazka/chybi.png" width="40" height="20" alt="Chybí"></main>`,
);
export const empty = doc("", "<p>Bez nabídky</p>");
export const broken = doc(
  `<title>Neúplná stránka</title><script type="application/ld+json">{"@type":</script>`,
  `<main><h2>Úvod</h2><h4>Konec</h4><a href="/osobni/ukazka">Zpět</a></main>`,
);
export const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);
