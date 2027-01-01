// The made-up web of the native test and what is known about it in advance.
// Corrected after the first run: Chrome 159 tells the size of a file from another
// host only with Timing-Allow-Origin, CORS alone is not enough.
import { image } from "./server.mjs";
const png = (bytes, color, w = 40, h = 20) => ({ headers: { "content-type": "image/png" }, body: image(w, h, color, bytes) });
const svg = (bytes) => { const [a, b] = ['<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="green"/><!--', "--></svg>"]; return a + "x".repeat(bytes - a.length - b.length) + b; };
const doc = (head, body) => `<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>Zkouška</title>${head}</head><body>${body}</body></html>`;
const VIEW = '<meta name="viewport" content="width=device-width, initial-scale=1">';
const PIXEL = image(4, 4, [1, 2, 3], 300);

export const BYTES = { plain: 12345, vector: 5000, wide: 30001, narrow: 9001, one: 4001, two: 8002, lazy: 6789, background: 7777, cors: 3456, moved: 2222, secret: 1717, data: 300, dataText: 5, blob: 300 };
const images = doc(
  VIEW + "<style>#bg{width:50px;height:50px;background:url(/i/pozadi.png)}#tajne{width:9px;height:9px;background:url(/i/tajne.png?token=Tajnyxylomer77)}img{max-width:40px}</style>",
  `<h1>Obrázky</h1>
  <img id=plain src="/i/prosty.png" alt=a><img id=again src="/i/prosty.png" alt=b>
  <img id=vector src="/i/vektor.svg" alt=c>
  <picture><source media="(max-width: 700px)" srcset="/i/uzky.png"><img id=picture src="/i/siroky.png" alt=d></picture>
  <img id=density srcset="/i/jedna.png 1x, /i/dve.png 2x" src="/i/jedna.png" alt=e>
  <img id=cdn src="https://cdn.example.com/i/cizi.png" alt=f>
  <img id=cors crossorigin src="https://cdn.example.com/i/sdileny.png" alt=g>
  <img id=moved src="/i/presun.png" alt=h><img id=movedaway src="/i/presun-ven.png" alt=i>
  <img id=broken src="/i/chybi.png" alt=j>
  <img id=data src="data:image/png;base64,${PIXEL.toString("base64")}" alt=k>
  <img id=blob alt=l><svg width=9 height=9><rect width=9 height=9 /></svg>
  <img id=versions src="/i/verze.png" alt=m><img id=versions2 crossorigin src="/i/verze.png" alt=n>
  <img id=token src="/i/tajne2.png?token=Tajnyxylomer77" alt=o>
  <div id=bg></div><div id=tajne></div><div style="height:9000px"></div>
  <img id=lazy loading=lazy width=40 height=20 src="/i/pozdni.png" alt=p>
  <script>fetch("data:image/png;base64,${PIXEL.toString("base64")}").then(r=>r.blob()).then(b=>{document.querySelector("#blob").src=URL.createObjectURL(b)})</script>`,
);

// Colours that a picture is read by. Every width has its own bar on the top and at the end.
export const COLORS = { desktop: [200, 0, 0], tablet: [0, 150, 0], mobile: [0, 0, 200], sticky: [255, 0, 255], fixed: [0, 255, 255], lazy: [255, 128, 0], private: [233, 46, 74], public: [31, 77, 215], font: null };
const rgb = (c) => `rgb(${c})`;
const long = (blocks = 14) => doc(
  VIEW + `<style>body{margin:0}#top,#end{height:60px;background:${rgb(COLORS.desktop)}}@media(max-width:1000px){#top,#end{background:${rgb(COLORS.tablet)}}}@media(max-width:500px){#top,#end{background:${rgb(COLORS.mobile)}}}
  #bar{position:sticky;top:0;height:30px;background:${rgb(COLORS.sticky)}}#foot{position:fixed;bottom:0;left:0;right:0;height:20px;background:${rgb(COLORS.fixed)}}.b{height:500px}.b img{display:block}details div{height:777px}</style>`,
  `<div id=top></div><div id=bar></div><details><summary>Více</summary><div>Rozbalené</div></details>${`<div class=b><img loading=lazy width=40 height=20 src="/i/oranzovy.png" alt=""></div>`.repeat(blocks)}<div id=end></div><div id=foot></div>`,
);
export const BAND = 700;
export const bandColor = (i) => [40 + ((i * 37) % 200), 255 - ((i * 53) % 200), (i * 91) % 256];
const bands = (n) => doc(VIEW + "<style>body{margin:0}div{height:" + BAND + "px}</style>", Array.from({ length: n }, (_, i) => `<div style="background:${rgb(bandColor(i))}"></div>`).join(""));

/** A new world for every run: some answers depend on how many times they were asked for. */
export function web() {
  const asked = {};
  const turn = (key) => (asked[key] = (asked[key] ?? 0) + 1);
  return ({ host, path, url, headers }) => {
    if (host === "cdn.example.com") return path === "/i/cizi.png" ? png(4444, [1, 1, 1]) : path === "/i/sdileny.png" ? { ...png(BYTES.cors, [2, 2, 2]), headers: { "content-type": "image/png", "access-control-allow-origin": "*", "timing-allow-origin": "*" } } : path === "/i/venku.png" ? png(3333, [3, 3, 3]) : null;
    if (host !== "www.o2.cz") return { body: doc("", "<h1>Cizí web</h1>") };
    const file = {
      "/i/prosty.png": () => png(BYTES.plain, [9, 9, 9]),
      "/i/vektor.svg": () => ({ headers: { "content-type": "image/svg+xml" }, body: svg(BYTES.vector), gzip: true }),
      "/i/siroky.png": () => png(BYTES.wide, [8, 8, 8]), "/i/uzky.png": () => png(BYTES.narrow, [7, 7, 7]),
      "/i/jedna.png": () => png(BYTES.one, [6, 6, 6]), "/i/dve.png": () => png(BYTES.two, [5, 5, 5], 80, 40),
      "/i/pozadi.png": () => png(BYTES.background, [4, 4, 4]), "/i/pozdni.png": () => png(BYTES.lazy, [3, 3, 3]),
      "/i/tajne.png": () => png(999, [1, 5, 9]), "/i/tajne2.png": () => png(BYTES.secret, [1, 5, 9]),
      "/i/presun.png": () => ({ status: 302, headers: { location: "/i/cil.png" } }), "/i/cil.png": () => png(BYTES.moved, [2, 4, 6]),
      "/i/presun-ven.png": () => ({ status: 302, headers: { location: "https://cdn.example.com/i/venku.png" } }),
      "/i/verze.png": () => ({ ...png(1000 + 500 * turn("verze"), [1, 1, 9]), headers: { "content-type": "image/png", "cache-control": "no-store", "access-control-allow-origin": "*" } }),
      "/i/oranzovy.png": () => png(0, COLORS.lazy),
      "/osobni/obrazky": () => ({ body: images }),
      "/osobni/dlouha": () => ({ body: long() }),
      "/osobni/pasy": () => ({ body: bands(40) }), // 28 000 px
      "/osobni/obri": () => ({ body: bands(60) }), // 42 000 px, over the limit
      "/osobni/nekonecna": () => ({ body: long(4) + "<script>addEventListener('scroll',()=>{if(scrollY+innerHeight>document.documentElement.scrollHeight-900)for(let i=0;i<4;i++){const d=document.createElement('div');d.className='b';document.body.append(d)}})</script>" }),
      "/osobni/bez-viewportu": () => ({ body: doc("<style>body{margin:0}#top{height:100px;background:rgb(200,0,0)}</style>", "<div id=top></div><p>Text</p>") }),
      "/osobni/presah": () => ({ body: doc(VIEW + "<style>body{margin:0}#w{width:1100px;height:100px;background:rgb(200,0,0)}</style>", "<div id=w></div><p>Text</p>") }),
      "/osobni/kratka": () => ({ body: doc(VIEW, "<h1>Krátká</h1>") }),
      "/osobni/hlavicky": () => ({ body: doc("", "<h1>Hlavičky</h1>"), headers: { "x-robots-tag": ["googlebot: nofollow", "noindex"], link: '<https://www.o2.cz/osobni/z-hlavicky>; rel="canonical"', "set-cookie": "relace=1; Path=/" } }),
      "/osobni/termin": () => ({ body: doc("", "<h1>Termín</h1>"), headers: { "cache-control": "no-store", "x-robots-tag": "unavailable_after: " + new Date(Date.now() + 4000).toISOString() } }),
      "/osobni/neexistujici-den": () => ({ body: doc("", "<h1>Den</h1>"), headers: { "x-robots-tag": "unavailable_after: 31 Apr 2099 08:00:00 GMT" } }),
      "/osobni/bez-hlavicek": () => ({ body: doc("", "<h1>Bez hlaviček</h1>") }),
      "/osobni/dvojce": () => { const n = turn("dvojce"); return { headers: { "cache-control": "no-store" }, body: doc(`<link rel=canonical href="/osobni/dvojce-${n}">`, `<h1>Dvojče ${n}</h1><img src="/i/${n % 2 ? "jedna" : "dve"}.png" alt="">`) }; },
      "/osobni/podruhe-ven": () => (turn("ven") === 1 ? { headers: { "cache-control": "no-store" }, body: doc("", "<h1>Poprvé</h1>") } : { status: 302, headers: { location: "https://www.example.com/jinam", "cache-control": "no-store" } }),
      "/osobni/podruhe-skriptem": () => ({ headers: { "cache-control": "no-store" }, body: doc("", "<h1>Skript</h1>" + (turn("skript") === 1 ? "" : "<script>setTimeout(()=>location.replace('https://www.example.com/jinam'),50)</script>")) }),
      "/osobni/podruhe-chyba": () => ({ headers: { "cache-control": "no-store" }, status: turn("chyba") === 1 ? 200 : 503, body: doc("", "<h1>Chyba</h1>") }),
      "/osobni/podruhe-jinde": () => (turn("jinde") === 1 ? { headers: { "cache-control": "no-store" }, body: doc("", "<h1>Poprvé</h1>") } : { status: 302, headers: { location: "/osobni/kratka", "cache-control": "no-store" } }),
      // One address, always 200: signed in it is a private page, by the server, a file or any storage of the browser.
      "/osobni/ucet": () => ({ headers: { "cache-control": "private, no-store", vary: "Cookie" }, body: doc(VIEW + `<style>body{margin:0;background:rgb(${/clen=1/.test(headers.cookie ?? "") ? COLORS.private : COLORS.public})}i,img{display:block;width:100px;height:100px;margin-top:20px;background:rgb(${COLORS.public})}</style>`, `<img src="/i/ucet.png" alt=""><i id=local></i><i id=cache></i><i id=db></i><i id=js></i><script>
        const red = (id) => document.getElementById(id).style.background = "rgb(${COLORS.private})";
        if (localStorage.clen) red("local");
        if (/clen/.test(document.cookie)) red("js");
        caches.has("clen").then((x) => x && red("cache"));
        indexedDB.databases().then((l) => l.some((d) => d.name === "clen") && red("db"));
      </script>`) }),
      "/i/ucet.png": () => ({ ...png(0, /clen=1/.test(headers.cookie ?? "") ? COLORS.private : COLORS.public), headers: { "content-type": "image/png", "cache-control": "private, max-age=600" } }),
      // Only a signed-in visitor sees the page, the others are sent to the form of the same web.
      "/osobni/jen-prihlaseni": () => (/clen=1/.test(headers.cookie ?? "") ? { headers: { "cache-control": "no-store" }, body: doc("", "<h1>Soukromé</h1>") } : { status: 302, headers: { location: "/osobni/kratka", "cache-control": "no-store" } }),
      "/osobni/jen-prihlaseni-jinde": () => (/clen=1/.test(headers.cookie ?? "") ? { headers: { "cache-control": "no-store" }, body: doc("", "<h1>Soukromé</h1>") } : { status: 302, headers: { location: "https://www.example.com/prihlaseni", "cache-control": "no-store" } }),
      "/osobni/pomala": () => ({ delay: turn("pomala") === 1 ? 0 : 3000, headers: { "cache-control": "no-store" }, body: doc("", "<h1>Pomalá</h1>") }),
    }[path];
    return file ? file(url) : null;
  };
}
