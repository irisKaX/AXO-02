// Inputs are signed-out public price pages. Only numeric prices, fixed categories,
// paths from the preselected list, timestamps and codes leave the runner.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {loadAnalyzer, analyzeSnapshot} from '../../tests/reference/lib/candidate.mjs';
import {evaluate,observed} from '../../tests/visible/evaluate.mjs';
const file=f=>JSON.parse(fs.readFileSync(new URL(f,import.meta.url)));
export const past=file('prior.json'), fresh=file('new.json');
const seen=new Set([...past.repeat,...past.exclude]);
if(fresh.some(u=>seen.has(u))||new Set(fresh).size!==fresh.length)throw Error('Overlapping URLs');
const archive=new Map();
for(const name of ['puvodni-15',...Array.from({length:6},(_,i)=>'kontrolni-'+(i+1))])
 for(const p of file('../../tests/visible/sets/'+name+'.json').pages)archive.set(p.url,p);
export const list=[...past.repeat,...fresh].map((url,i)=>({url,i,ref:i<24?archive.get(url):null}));
export const modules=await Promise.all(['3fed0475039405519f9ffabd759574a4897ff936','4bf61ec95c6703c196c6c09b51f3033940fc4e41'].map(v=>loadAnalyzer('git:'+v)));
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0,20);
function comparison(row){
 const c=row.compared?.structured, f=row.compared?.faq;
 return [row.id,row.amount,row.outcome,row.assigned,c?.truth,c?.seen,c?.reason,c?.error,f?.seen,f?.error];
}
export function both(snapshot,job,view){
 const fingerprint=hash(snapshot);
 const out=modules.map(m=>{
  const r=analyzeSnapshot(m,snapshot);
  if(hash(snapshot)!==fingerprint)throw Error('Input changed');
  const obs=observed(snapshot,r);
  const known=job.ref?evaluate(job.ref,view,obs,snapshot).rows.map(comparison):[];
  // Keep the offer category but not arbitrary text or any node IDs.
  const read=obs.filter(v=>v.origin!=='faq'&&v.currency==='CZK'&&v.amount>=0&&v.amount<1000000).map(v=>
    [v.amount,v.mode,v.tax,v.role,v.status,v.current,v.from,
    [...v.structured,...v.faq].map(c=>[c.source,c.status,c.reasonCode,c.declared!=null&&Number(c.declared)<1000000?Number(c.declared):null])]);
  return {version:r.analyzerVersion,known,read,count:r.priceSummary?.contradicted};
 });
 return {at:snapshot.time,fingerprint,out};
}
export function rendered(){
 // Independent of AXO. Use browser-rendered innerText only in the main content.
 const main=document.querySelector('main,[role=main]')||document.body;
 const flat=t=>t.normalize('NFKC').replace(/\s+/gu,' ').trim();
 const flags=t=>[...t.toLowerCase().matchAll(/bez dph|s dph|včetně dph|s daní|samostatně|o2 spolu|ročně|ročním?|měsíčně|měsíc|na 12 měsíců|licenc\p{L}*|uživatel\p{L}*|\bod\b|\bgb\b|basic|premium|standard|business|enterprise|copilot|komfort|neo\+|unity|sleva|ušetř\p{L}*|zařízení|splátk\p{L}*/gu)].map(m=>m[0]);
 const price=/\b(?:\d{1,3}(?: \d{3})+|\d+)(?:[,.]\d{1,2})?\s*(?:Kč|CZK)(?!\p{L})/giu;
 const prices=t=>[...t.matchAll(price)].map(m=>Number(m[0].replace(/[^\d,.]/g,'').replace(',','.'))).filter(x=>x>=0&&x<1000000);
 const regions=[];
 for(const root of main.querySelectorAll('.d3-tariff, .product-card, .d3-card, table, article')){
  if(root.closest('.d3-faq,footer,nav,header,dialog')||!root.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;
  const r=root.getBoundingClientRect();if(!r.width||r.left>=innerWidth||r.right<=0)continue;
  const t=flat(root.innerText);const a=prices(t);if(a.length)regions.push([a.slice(0,65),[...new Set(flags(t))].slice(0,22)]);
 }
 const text=flat(main.innerText);
 const faq=Array.from(document.querySelectorAll('.d3-faq__question [aria-expanded],.d3-faq details'));
 const sd=[];
 function walk(x,owner=''){
  if(!x||typeof x!=='object')return;
  if(x['@type']==='Product')owner=String(x.name||'');
  if(x.price!=null&&Number(x.price)>=0&&Number(x.price)<1000000){
   const attrs=['validFrom','validThrough','priceValidUntil','billingDuration','billingIncrement','unitCode','unitText','valueAddedTaxIncluded'].filter(k=>x[k]!=null);
   sd.push([Number(x.price),flags(flat(owner)),flags(flat([x.name,x.description].join(' '))),attrs]);
  }
  for(const item of Object.values(x))walk(item,owner);
 }
 for(const s of document.querySelectorAll('script[type="application/ld+json"]'))try{walk(JSON.parse(s.textContent))}catch{}
 return {width:innerWidth,faq:[faq.length,faq.filter(e=>e.open||e.getAttribute('aria-expanded')==='true').length],amounts:prices(text).slice(0,220),regions,sd,
 intervals:/měsíčním nebo ročním|měsíční nebo roční/i.test(text),length:text.length,
 title:document.title,canonical:document.querySelector('link[rel="canonical"]')?.href};
}
export async function inspect(page,job){
 const {title,canonical,...plain}=await page.evaluate(rendered);
 return {...plain,titleKey:hash(title),canonicalKey:hash(canonical?new URL(canonical,job.url).pathname.replace(/\/$/,''):new URL(job.url).pathname)};
}
