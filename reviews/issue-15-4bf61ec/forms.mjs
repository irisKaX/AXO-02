import {launch,openPage,settle} from '../../tests/reference/lib/browser.mjs';
import {list} from './public.mjs';
const b=await launch();
const pages=[0,2,3,4,8,9,11,12,17,14,49,60,70];
await Promise.all([0,1,2].map(async()=>{
 for(let i;(i=pages.shift())!=null;){
  const {context,page}=await openPage(b,'desktop');
  try{
   await page.goto(list[i].url,{waitUntil:'domcontentloaded'});
   await settle(page);
   const p=await page.evaluate(()=>{
    const code=e=>e?e.tagName+'.'+[...e.classList].filter(x=>/^[a-zA-Z_-]{1,39}$/.test(x)||x.startsWith('d3-')).slice(0,4).join('.'):'';
    const word=t=>[...String(t).toLowerCase().matchAll(/bez dph|s dph|měsíční|ročn\p{L}*|měsíčně|o[₂2] spolu|samostatně|pro firmy|tarif|licenc\p{L}*|uživatel\p{L}*|business|enterprise|basic|premium|standard|copilot|internet|oneplay|sleva|ceny|stávající|nové|výhodněji|volání|balíčky|data|předplacen\p{L}*|\d+ gb|\d+ mb\/s/giu)].map(m=>m[0]).slice(0,15);
    const faq=document.querySelector('.d3-faq__question');
    const info=[faq?.outerHTML?code(faq):null,...[...faq?.querySelectorAll('*')||[]].slice(0,12).map(e=>[code(e),e.getAttribute('aria-expanded'),e.getAttribute('role'),e.offsetHeight])];
    const opts=[...document.querySelectorAll('button,label,[role=tab],[role=switch],input[type=checkbox],.d3-switch,[class*=tabs] a,[class*=toggle],[class*=switch]')].filter(e=>!e.closest('header,footer,nav,dialog,.d3-faq')&&e.offsetWidth);
    const buttons=[...new Set(opts.map(e=>[code(e),code(e.parentElement),word(e.innerText).join(' ')].join('|')))].slice(0,32);
    const sd=[];
    function walk(x,owner=''){
     if(!x||typeof x!=='object')return;
     if(x['@type']==='Product')owner=String(x.name||'');
     if(x.price!=null&&+x.price>=0&&+x.price<10000)sd.push([+x.price,word(owner),word(x.name),word(x.description),Object.keys(x).filter(k=>/^[A-Za-z]+$/.test(k))]);
     for(const v of Object.values(x))walk(v,owner);
    }
    for(const s of document.querySelectorAll('script[type="application/ld+json"]'))try{walk(JSON.parse(s.textContent))}catch{}
    const other=[...document.querySelectorAll('[class*=faq]')].slice(0,12).map(e=>[code(e),e.offsetHeight]);
    const modes=[...document.querySelectorAll('p,li')].filter(e=>/měsíčním nebo ročním|měsíční nebo roční/.test(e.textContent)).slice(0,3).map(e=>[word(e.textContent),e.offsetHeight]);
    return {info,other,buttons,sd,modes};
   });
   console.log('::notice title=Controls '+i+'::'+i+' '+JSON.stringify(p).slice(0,6200));
  }catch{console.log('::notice::BLOCKED '+i)}
  finally{await context.close()}
 }
}));
await b.close();
