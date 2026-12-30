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
  const cases=obs.flatMap(v=>v.structured.filter(c=>c.status!=='PASS'&&c.status!=='FAIL'&&c.candidates?.length).map(c=>[v.amount,...c.candidates.map(c=>Number(c.price)).filter(n=>Number.isFinite(n)&&n>=0&&n<1000000)]));
  return {version:r.analyzerVersion,known,read,cases,count:r.priceSummary?.contradicted};
 });
 return {at:snapshot.time,fingerprint,out};
}
export function rendered(){
 // Independent of AXO. Use browser-rendered innerText only in the main content.
 const main=document.querySelector('main,[role=main]')||document.body;
 const flat=t=>t.normalize('NFKC').replace(/\s+/gu,' ').trim();
 const flags=t=>[...t.toLowerCase().matchAll(/bez dph|s dph|včetně dph|s daní|samostatně|o2 spolu|ročně|ročním?|měsíčně|měsíc|na 12 měsíců|licenc\p{L}*|hisense|neomezená|30 mb\/s|max 5g|televiz\p{L}*|\d+ gb|\d+ dní|uživatel\p{L}*|\bod\b|\bgb\b|basic|premium|standard|business|enterprise|copilot|komfort|neo\+|unity|sleva|ušetř\p{L}*|zařízení|splátk\p{L}*/gu)].map(m=>m[0]);
 const price=/\b(?:\d{1,3}(?: \d{3})+|\d+)(?:[,.]\d{1,2})?\s*(?:Kč|CZK)(?!\p{L})/giu;
 const prices=t=>[...t.matchAll(price)].map(m=>Number(m[0].replace(/[^\d,.]/g,'').replace(',','.'))).filter(x=>x>=0&&x<1000000);
 const regions=[];
 for(const root of main.querySelectorAll('.d3-tariff, .product-card, .d3-card, table, article')){
  if(root.closest('.d3-faq,footer,nav,header,dialog')||!root.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;
  const r=root.getBoundingClientRect();if(!r.width||r.left>=innerWidth||r.right<=0)continue;
  const t=flat(root.innerText);const a=prices(t);if(a.length)regions.push([a.slice(0,65),[...new Set(flags(t))].slice(0,22)]);
 }
 const text=flat(main.innerText);
 const faq=[...document.querySelectorAll('.d3-faq__question__content,.d3-faq details')];
 const visible=e=>{
  const r=e.getBoundingClientRect();
  if(!r.width||!r.height||!e.checkVisibility({opacityProperty:true,visibilityProperty:true}))return false;
  for(let a=e.parentElement;a&&a!==main;a=a.parentElement){
   const b=a.getBoundingClientRect(),css=getComputedStyle(a);
   if(/hidden|clip/.test(css.overflowY)&&(b.height<1||b.bottom<=r.top||b.top>=r.bottom))return false;
  }
  return true;
 };
 // Browser layout, including off-screen content reachable by scrolling. Exclude clipped FAQ and hidden panels.
 const amountsVisible=[],lines=[];
 const walker=document.createTreeWalker(main,NodeFilter.SHOW_TEXT);
 for(let n;(n=walker.nextNode());){
  const e=n.parentElement;
  if(!e||!/(?:Kč|CZK)/iu.test(n.nodeValue)||e.closest('header,footer,nav,dialog,script,style,noscript,template')||!visible(e))continue;
  let unit=e,handle=flat(n.nodeValue),q=prices(handle);
  for(let j=0;!q.length&&j<3&&unit!==main;j++){
   const prev=unit.previousElementSibling;
   if(prev&&visible(prev)&&/^\d[\d ,.]*$/u.test(flat(prev.innerText||'')))q=prices(flat(prev.innerText+' '+handle));
   if(q.length)break;
   unit=unit.parentElement;
   handle=flat(unit.innerText||'');
   if(handle.length>160)break;
   q=prices(handle);
  }
  if(!q.length||lines.length>100)continue;
  const row=unit.closest('.d3-tariff__price-comparison__box,td,p,li,.d3-tariff,article')??unit;
  const role=e.closest('del,s,strike')||getComputedStyle(e).textDecorationLine==='line-through'?'old':e.closest('.d3-faq')?'faq':e.closest('table')?'table':e.closest('.d3-tariff')?'card':'text';
  lines.push([role,q.slice(0,20),[...new Set(flags(flat(row.innerText||'')))].slice(0,12)]);
  amountsVisible.push(...q);
 }
 const switches=[...document.querySelectorAll('.d3-tariff__switch--active,.d3-switcher__btn--active')].map(e=>[...e.parentElement.querySelectorAll('button')].indexOf(e)+1);
 const sd=[];
 function walk(x,owner=''){
  if(!x||typeof x!=='object')return;
  if(x['@type']==='Product')owner=String(x.name||'');
  if(x.price!=null&&Number(x.price)>=0&&Number(x.price)<1000000){
   const attrs=['price','availability','name','description','validFrom','validThrough','priceValidUntil','billingDuration','billingIncrement','unitCode','unitText','valueAddedTaxIncluded'].filter(k=>x[k]!=null);
   sd.push([Number(x.price),flags(flat(owner)),flags(flat([x.name,x.description].join(' '))),attrs]);
  }
  for(const item of Object.values(x))walk(item,owner);
 }
 for(const s of document.querySelectorAll('script[type="application/ld+json"]'))try{walk(JSON.parse(s.textContent))}catch{}
 return {width:innerWidth,faq:[faq.length,faq.filter(e=>e.matches('details')?e.open:visible(e)).length],switches,lines,amountsVisible,amounts:prices(text).slice(0,220),regions,sd,
 intervals:/měsíčním nebo ročním|měsíční nebo roční/i.test(text),length:text.length,
 title:document.title,canonical:document.querySelector('link[rel="canonical"]')?.href};
}
export async function inspect(page,job){
 const {title,canonical,...plain}=await page.evaluate(rendered);
 return {...plain,titleKey:hash(title),canonicalKey:hash(canonical?new URL(canonical,job.url).pathname.replace(/\/$/,''):new URL(job.url).pathname)};
}
