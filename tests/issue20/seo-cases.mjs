// Expectations written before the first run. `head`/`body` is the page at
// https://www.o2.cz/osobni/test, `then` runs in the page before reading.
const C = (href, more = "") => `<link rel="canonical" href="${href}"${more}>`;
const R = (content, name = "robots") => `<meta name="${name}" content="${content}">`;
const V = (content) => `<meta name="viewport" content="${content}">`;
const HERE = "https://www.o2.cz/osobni/test";
export const pages = [
  // canonical
  { name: "bez canonical", head: "", canonical: { state: "missing", count: 0, relation: null, declaredId: null } },
  { name: "shodná absolutní", head: C(HERE), canonical: { state: "single", relation: "same", problems: [] } },
  { name: "relativní", head: C("/osobni/jina"), canonical: { state: "single", relation: "other-address", problems: ["RELATIVE"] }, url: "https://www.o2.cz/osobni/jina" },
  { name: "relativní s base", head: `<base href="https://www.o2.cz/firmy/">` + C("tarify"), canonical: { state: "single", baseOverridden: true, problems: ["RELATIVE"] }, url: "https://www.o2.cz/firmy/tarify" },
  { name: "bez protokolu", head: C("//www.o2.cz/osobni/test"), canonical: { state: "single", relation: "same", problems: ["RELATIVE"] } },
  { name: "prázdná", head: C(""), canonical: { state: "empty", count: 1 } },
  { name: "jen mezery", head: C("  "), canonical: { state: "empty" } },
  { name: "bez href", head: `<link rel="canonical">`, canonical: { state: "empty" }, raw: null },
  { name: "neplatná", head: C("https://"), canonical: { state: "invalid" } },
  { name: "jiné schéma", head: C("javascript:void(0)"), canonical: { state: "invalid" } },
  { name: "opakovaná shodná", head: C(HERE) + C(HERE), canonical: { state: "repeated", count: 2, relation: "same" } },
  { name: "opakovaná shodná, jednou relativně", head: C(HERE) + C("/osobni/test"), canonical: { state: "repeated", problems: ["RELATIVE"] } },
  { name: "rozporná", head: C(HERE) + C("https://www.o2.cz/jina"), canonical: { state: "conflicting", relation: null, declaredId: null } },
  { name: "jedna platná a jedna prázdná", head: C(HERE) + C(""), canonical: { state: "single", problems: ["ALSO_EMPTY"] } },
  { name: "cizí doména není chyba", head: C("https://www.example.com/a"), canonical: { state: "single", relation: "other-host", problems: [], differs: ["host", "path"] } },
  { name: "jen kotva navíc", head: C(HERE + "#cenik"), canonical: { state: "single", relation: "same-without-fragment", problems: ["HAS_FRAGMENT"] } },
  { name: "jiný dotaz", head: C(HERE + "?a=1"), canonical: { state: "single", relation: "other-address", differs: ["query"] } },
  { name: "velká písmena a víc hodnot rel", head: `<LINK REL="Alternate  CANONICAL" HREF="${HERE}">`, canonical: { state: "single", relation: "same" } },
  { name: "rel jen podobné", head: `<link rel="canonical-x" href="${HERE}">`, canonical: { state: "missing" } },
  { name: "mimo head", body: C(HERE), canonical: { state: "ignored", problems: ["OUTSIDE_HEAD"] } },
  { name: "head a jiná v body", head: C(HERE), body: C("https://www.o2.cz/jina"), canonical: { state: "single", relation: "same", problems: ["OUTSIDE_HEAD"] } },
  { name: "omezující atribut", head: C(HERE, ` media="print"`), canonical: { state: "ignored", problems: ["IGNORED_ATTRIBUTES"] } },
  { name: "dynamická změna", head: C(HERE), then: () => { document.querySelector("link").href = "/nova"; }, canonical: { state: "single", relation: "other-address" }, url: "https://www.o2.cz/nova" },
  { name: "citlivá hodnota v adrese", head: C(HERE + "?token=Tajnyxylomer77"), canonical: { state: "single", differs: ["query"] }, hidden: "xylomer" },
  // robots: [index, follow] for robots and googlebot, colour without verified headers
  { name: "bez robots", head: "", robots: [true, true], google: [true, true], code: "HEADERS_NOT_CHECKED", sectionState: "empty", reason: "NO_TAG" },
  { name: "noindex", head: R("noindex"), robots: [false, true], google: [false, true], code: "NOINDEX_IN_PAGE", decided: ["robots:1"] },
  { name: "none s mezerami a velkými písmeny", head: `<META NAME=" Robots " CONTENT="  NONE ">`, robots: [false, false], google: [false, false], code: "NOINDEX_IN_PAGE" },
  { name: "nofollow", head: R("nofollow"), robots: [true, false], google: [true, false], code: "HEADERS_NOT_CHECKED" },
  { name: "index, follow", head: R("index, follow"), robots: [true, true], google: [true, true], code: "HEADERS_NOT_CHECKED", decided: ["robots:1"] },
  { name: "konflikt v jedné značce", head: R("index,noindex"), robots: [false, true], google: [false, true], conflict: true, code: "NOINDEX_IN_PAGE" },
  { name: "konflikt dvou značek", head: R("index, follow") + R("noindex"), robots: [false, true], google: [false, true], conflict: true, code: "NOINDEX_IN_PAGE", decided: ["robots:2"] },
  { name: "noindex jen pro googlebot", head: R("nofollow") + R("noindex", "googlebot"), robots: [true, false], google: [false, false], code: "NOINDEX_IN_PAGE", decided: ["robots:2"] },
  { name: "googlebot index nepřebije noindex pro všechny", head: R("noindex") + R("index", "googlebot"), robots: [false, true], google: [false, true], code: "NOINDEX_IN_PAGE", decided: ["robots:1"] },
  { name: "zákaz jen pro jiného robota", head: R("noindex", "bingbot"), robots: [true, true], google: [true, true], code: "HEADERS_NOT_CHECKED" },
  { name: "googlebot-news není webové vyhledávání", head: R("noindex", "googlebot-news"), robots: [true, true], google: [true, true], code: "HEADERS_NOT_CHECKED" },
  { name: "noindex v body platí", body: R("noindex"), robots: [false, true], google: [false, true], code: "NOINDEX_IN_PAGE" },
  { name: "nejasný zápis bez čárky", head: R("noindex nofollow"), robots: [null, null], google: [null, null], code: "UNCLEAR_RULE", decided: ["robots:1"] },
  { name: "neznámé slovo bez zákazu", head: R("noodp, max-snippet:-1"), robots: [true, true], google: [true, true], code: "HEADERS_NOT_CHECKED" },
  { name: "prázdný obsah", head: R(""), robots: [true, true], google: [true, true], code: "HEADERS_NOT_CHECKED" },
  { name: "uplynulý termín", head: R("unavailable_after: 2020-01-01"), robots: [false, true], google: [false, true], code: "EXPIRED" },
  { name: "budoucí termín s čárkou v datu", head: R("unavailable_after: Friday, 25-Jun-32 15:00:00 GMT, nofollow"), robots: [true, false], google: [true, false], code: "HEADERS_NOT_CHECKED" },
  { name: "robots změněné skriptem", head: R("index"), then: () => { document.querySelector("meta[name=robots]").content = "noindex"; }, robots: [false, true], google: [false, true], code: "NOINDEX_IN_PAGE" },
  // viewport
  { name: "bez viewportu", head: "", viewport: { state: "missing", deviceWidth: null } },
  { name: "běžný viewport", head: V("width=device-width, initial-scale=1"), viewport: { state: "valid", deviceWidth: true } },
  { name: "pevná šířka", head: V("width=1024"), viewport: { state: "valid", deviceWidth: false } },
  { name: "prázdný viewport", head: V(""), viewport: { state: "empty" } },
  { name: "nesmyslný viewport", head: V("width=sirka, abc"), viewport: { state: "invalid" } },
  { name: "opakovaný shodný viewport", head: V("width=device-width,initial-scale=1") + V("initial-scale=1, WIDTH=Device-Width"), viewport: { state: "repeated", deviceWidth: true } },
  { name: "rozporný viewport", head: V("width=device-width") + V("width=980"), viewport: { state: "conflicting", deviceWidth: false } },
];

// X-Robots-Tag as fetch() gives it: several headers joined by ", ".
const answer = (robots, more = {}) => ({ status: 200, redirected: false, url: HERE, robots, link: null, ...more });
export const headers = [
  { name: "bez hlavičky", answer: answer(null), color: "green", code: "ALLOWED", robots: 0 },
  { name: "noindex pro všechny", answer: answer("noindex"), color: "red", code: "NOINDEX_IN_HEADER" },
  { name: "None velkými", answer: answer("NONE"), color: "red", code: "NOINDEX_IN_HEADER" },
  { name: "jen googlebot", answer: answer("googlebot: noindex, nofollow"), color: "red", code: "NOINDEX_IN_HEADER" },
  { name: "jen jiný robot", answer: answer("otherbot: noindex"), color: "green", code: "ALLOWED" },
  { name: "jiný robot a dál nejasné", answer: answer("otherbot: nosnippet, noindex"), color: "orange", code: "UNCLEAR_RULE" },
  { name: "googlebot nofollow, pak noindex pro všechny", answer: answer("googlebot: nofollow, noindex"), color: "red", code: "NOINDEX_IN_HEADER" },
  { name: "nofollow neznamená noindex", answer: answer("nofollow"), color: "green", code: "ALLOWED" },
  { name: "uplynulý termín", answer: answer("unavailable_after: 25 Jun 2010 15:00:00 PST"), color: "red", code: "NOINDEX_IN_HEADER" },
  { name: "dvojtečka v hodnotě není robot", answer: answer("max-snippet: 20, max-image-preview: large"), color: "green", code: "ALLOWED" },
  { name: "přesměrování", answer: answer("noindex", { redirected: true, url: "https://www.o2.cz/jina" }), color: "orange", code: "HEADERS_OF_OTHER_ADDRESS" },
  { name: "chyba serveru", answer: answer(null, { status: 503 }), color: "orange", code: "HEADERS_CHECK_FAILED" },
  { name: "zákaz v HTML má přednost", head: R("noindex"), answer: answer(null), color: "red", code: "NOINDEX_IN_PAGE" },
  { name: "původní odpověď 404", response: { status: 404, own: true }, answer: answer(null), color: "orange", code: "PAGE_ERROR" },
  { name: "404 patřilo předchozí adrese", response: { status: 404, own: false }, answer: answer(null), color: "green", code: "ALLOWED" },
  { name: "canonical v hlavičce", answer: answer(null, { link: '</style.css>; rel=preload; as=style, <https://www.o2.cz/a,b>; rel="canonical"' }), color: "green", code: "ALLOWED", canonical: ["https://www.o2.cz/a,b"] },
];
