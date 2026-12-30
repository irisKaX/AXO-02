// Fixed vocabulary for comparing product identity and conditions. No arbitrary text.
export function words(t){
 const s=String(t??'').normalize('NFKC').replace(/\s+/gu,' ').toLowerCase();
 return [...s.matchAll(/\b(?:o2 spolu|spolu|microsoft|365|business|enterprise|standard|basic|premium|copilot|chat|hisense|oneplay|komfort|extra|maximum|neo\+?|you|unity|max 5g|5g|mb\/s|gb|data|dph|od|bez|samostatně|pro|na|za|tarif|internet|cena|aktivace|první|doplňku|ke|k|ročním?|měsíčním?)\b|licenc\p{L}*|uživatel\p{L}*|platb\p{L}*|neomezen\p{L}*|doplň\p{L}*|televiz\p{L}*|měsí\p{L}*|ročn\p{L}*|závaz\p{L}*|předplat\p{L}*|zdarma|zahrnut\p{L}*|potřeb\p{L}*|zákazní\p{L}*|\b(?:\d{1,4}(?:[.,]\d\d?)?) ?(?:kč|mb\/s|gb|dn[ií]|měsíc\p{L}*|licenc\p{L}*|uživatel\p{L}*)/gu)].map(m=>m[0]).slice(0,55);
}
export async function facts(tab,s){
 const r=await tab.evaluate(()=>{
  const offers=[];
  function walk(x,owner=''){
   if(!x||typeof x!=='object')return;
   if(x['@type']==='Product')owner=String(x.name||'');
   if(x.price!=null&&Number(x.price)>=0&&Number(x.price)<10000){
    offers.push([Number(x.price),owner,x.name||'',x.description||'',Object.keys(x).filter(k=>['price','availability','name','description','sku','validFrom','validThrough','priceValidUntil','billingDuration','billingIncrement','unitCode','unitText','valueAddedTaxIncluded','priceSpecification','eligibleQuantity','priceCurrency','url'].includes(k))]);
   }
   for(const t of Object.values(x))walk(t,owner);
  }
  for(const n of document.querySelectorAll('script[type="application/ld+json"]'))try{walk(JSON.parse(n.textContent))}catch{}
  const visible=e=>e&&e.offsetHeight&&e.offsetWidth&&e.checkVisibility({opacityProperty:true,visibilityProperty:true});
  const cards=[...document.querySelectorAll('.d3-tariff')].filter(visible).map(e=>[e.querySelector('h2,h3,h4')?.innerText??'',e.innerText,[...e.querySelectorAll('button.d3-tariff__switch')].filter(visible).map(b=>[b.classList.contains('d3-tariff__switch--active'),b.innerText])]);
  const terms=[...document.querySelectorAll('main p,main li,main td')].filter(e=>/licenc|uživatel|měsíčním nebo ročním|měsíční nebo roční|hisense|30 mb\/s/i.test(e.innerText||'')&&(e.innerText||'').length<580).map(e=>[!!(visible(e)&&(!e.closest('.d3-faq__question__content')||e.closest('.d3-faq__question__content').offsetHeight)),e.innerText]);
  return {offers,cards,terms};
 });
 const captured=[...new Set(s.visible.filter(t=>!t.visibility?.hidden&&!t.visibility?.collapsed&&/neomezená|30 mb\/s|licenc|měsíčním nebo ročním|hisense/i.test(t.value)&&t.value?.length<600).map(t=>words(t.value).join(' ')))].filter(Boolean).slice(0,25);
 return {offers:r.offers.map(([q,n,l,d,k])=>[q,words(n),words(l),words(d),k]),cards:r.cards.map(([h,t,b])=>[words(h),words(t),b.map(([a,l])=>[a,words(l)])]),terms:r.terms.map(([v,t])=>[v,words(t)]).slice(0,38),captured};
}
