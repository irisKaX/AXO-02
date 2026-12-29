import { launch, openFixture, collect } from "./tests/reference/lib/browser.mjs";
import { loadAnalyzer, loadCollector, analyzeSnapshot } from "./tests/reference/lib/candidate.mjs";
const b = await launch(), a = await loadAnalyzer("."), c = await loadCollector(".");
const box = (value, label="samostatně") =>
  `<div class="d3-tariff__price-comparison__box"><strong>${value}</strong><div class="d3-text"><p>${label}</p></div></div>`;
const card = boxes => `<div class="d3-tariff"><h3>Jantar</h3><div class="d3-tariff__price-container"><div class="d3-tariff__price-comparison">${boxes}</div></div></div>`;
const faq = s => `<div class="d3-faq"><div class="d3-faq__question"><button aria-controls="a" aria-expanded="false">Kolik stojí tarify?</button><div id="a" hidden><p>Jantar – ${s}</p></div></div></div>`;
const data = (price, settings={}) => '<script type="application/ld+json">'+ JSON.stringify({
  "@context":"https://schema.org", "@type":"ProductGroup", name:"Video",
  hasVariant:[{"@type":"Product", name:"Video Jantar", offers:[{
    "@type":"Offer", name:"Video Jantar – běžná cena na měsíc",
    price:String(price), priceCurrency:"CZK", ...settings
  }]}]
}) + '</script>';
const mon = card(box("317 Kč / měsíc"));
const marker = "xylomer";
const cases = {
  genuine: [card(box("530 317 Kč"))],
  mismatch: [mon,data(318)],
  faqMismatch: [mon+faq("318 Kč / měsíc")],
  started: [mon,data(390,{validFrom:"2026-02-01"})],
  strikeDel: [card(box("<del>530</del> <span>317</span> Kč"))],
  strikeOther: [card(box("<s>1 499</s> <span>999</span> Kč"))],
  control: [mon,data(317)],
  secret: [mon+"<p>Heslo je Tajny"+marker+"</p>"],
  strike: [card(box("<s>530</s> <span>317</span> Kč"))],
  annual: [mon+faq("317 Kč / rok")],
  annualDiff: [mon+faq("3804 Kč / rok")],
  usage: [card(box("317 Kč / GB")),data(317)],
  future: [mon,data(390,{validFrom:"2027-02-01"})],
  expired: [mon,data(390,{validThrough:"2025-02-01"})],
  label: [card(box("317 Kč")+box("399 Kč","od 1. 2. 2027"))+faq("317 Kč měsíčně")],
  inline: [card(box("317 Kč první 3 měsíce, poté 490 Kč měsíčně"))],
  split: [card(box("317 Kč první 3 měsíce<br>poté 490 Kč měsíčně"))]
};
let failures=0, total=0;
try {
  for (const view of ["desktop","mobile"]) {
    for (const [id,[body,sd=""]] of Object.entries(cases)) {
      const html = `<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>Video</title>${sd}</head><body><main><h1>Video</h1>${body}</main></body></html>`;
      const o=await openFixture(b,view,html,"/osobni/overeni");
      try {
        const s=await collect(o.page,c.script);
        s.time="2026-12-29T11:00:00Z";
        const r=analyzeSnapshot(a,s);
        const rows=r.visiblePrices;
        const expected={genuine:530317,strikeOther:999}[id]??317;
        const selected=id==="usage"?rows.filter(x=>x.role==="usage"):rows.filter(x=>x.current);
        const errors=[];
        if(selected.length!==1||selected[0]?.status!=="READ"||Number(selected[0]?.amount)!==expected) errors.push("amount/role");
        if(id==="secret" && JSON.stringify([s,r]).toLowerCase().includes(marker)) errors.push("privacy");
        if(id==="inline"||id==="split"){
          if(!rows.some(x=>Number(x.amount)===490 && x.role==="following" && !x.current))errors.push("next phase");
        }
        const comparisons=x=>x.comparisons.filter(y=>y.field==="price"&&["PASS","FAIL"].includes(y.status));
        const required={
          control:["structured","PASS",317],mismatch:["structured","FAIL",318],
          started:["structured","FAIL",390],faqMismatch:["faq","FAIL",318]
        }[id];
        if(required&&!selected.some(x=>comparisons(x).some(y=>y.source===required[0]&&y.status===required[1]&&Number(y.declared)===required[2]))) errors.push("missing verdict");
        if(["annual","annualDiff","usage","future","expired"].includes(id)&&selected.some(x=>comparisons(x).length))errors.push("invalid comparison");
        total++;
        if(errors.length)failures++;
        console.log(view,id,errors.length?errors.join(", "):"OK");
      } finally {await o.context.close()}
    }
  }
} finally {await b.close()}
console.log({total,failures});
if(failures||total!==34) process.exitCode=1;
