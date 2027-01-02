// Independent paired counterexamples to a one-crown mismatch in fully specified offers.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
export const plan=[];
const time='2027-01-31T23:00:00.001Z';
function add(id,name,p,q,why,want='FAIL',opt={}){
 const label=opt.label??'samostatně bez DPH',unit=opt.unit??'/ měsíc';
 const card='<div class="d3-tariff"><h3>'+name+'</h3><div class="d3-tariff__price-container"><div class="d3-tariff__price-comparison"><div class="d3-tariff__price-comparison__box"><strong>'+(opt.from?'od ':'')+p+' Kč '+unit+'</strong><div class="d3-text"><p>'+label+'</p></div></div></div></div></div>';
 const offer={'@type':'Offer',price:String(q),priceCurrency:'CZK',name:opt.title??(name+' – měsíčně bez DPH'),...opt.extra};
 const ld={'@context':'https://schema.org','@type':'Product',name:opt.name??name,offers:[offer]};
 const html='<!doctype html><meta charset="UTF-8"><title>Kontrola</title><main><h1>Nabídka</h1>'+card+(opt.answer?'<div class="d3-faq"><div class="d3-faq__question"><button aria-controls="a" aria-expanded="false">Co se mění?</button><div id="a" hidden><p>'+opt.answer+'</p><p>'+name+' – '+q+' Kč měsíčně</p></div></div></div>':'<script type="application/ld+json">'+JSON.stringify(ld)+'</script>')+'</main>';
 const key=createHash('sha256').update(html).digest('hex').slice(0,16);
 plan.push({id,key,time,p,q,want,why,source:opt.answer?'faq':'structured',html});
}
const modes=['Kancelář Basic','Kancelář Standard','Kancelář Premium','Asistent Business','Asistent Enterprise'];
for(const [i,name] of modes.entries()){
 const p=[149,289,459,399,635][i];
 add('license-unknown-'+i,name,p,p+1,'Neurčená perioda a od','UNKNOWN',{from:true,title:name+' – cena bez DPH'});
 add('license-complete-'+i,name,p,p+1,'Pevná měsíční sazba stejné edice bez DPH');
}
for(const [i,[name,p]] of [['YOU 3 GB',349],['YOU 10 GB',499],['YOU NEO 30 Mb/s',749],['YOU NEO Max 5G',899],['Komfort',199],['Extra Zábava',399],['Extra Sport',599],['Maximum',799],['Asistent',0]].entries()){
 add('full-'+i,name,p,p+1,'Shodný název, měsíční sazba a DPH','FAIL',{label:'samostatně s DPH',title:name+' – měsíčně s DPH'});
}
for(const [id,title,want] of [['year','ročně bez DPH','UNKNOWN'],['tax','měsíčně s DPH','UNKNOWN'],['good','měsíčně bez DPH','FAIL']])
 add('payment-'+id,'Internet Plus',631,632,'Pevná měsíční sazba bez DPH proti '+title,want,{title});
for(const [id,extra,want] of [
 ['clockEqual',{validFrom:'2027-02-01T00:00:00+01:00',description:'Cena platí od 2027-01-31T23:00:00Z'},'FAIL'],
 ['clockConflict',{validFrom:'2027-02-01T10:00:00+01:00',description:'Cena platí od 2027-02-01T00:00:00+01:00'},'UNKNOWN'],
 ['days',{validFrom:'2027-02-01',priceSpecification:{'@type':'PriceSpecification',price:'632',priceCurrency:'CZK',validThrough:'2027-02-28'}},'FAIL'],
 ['availability',{availabilityStarts:'2027-02-01',availabilityEnds:'2027-02-28'},'FAIL'],
 ['order',{description:'Objednejte do 28. 2. 2027.'},'FAIL']
])add('window-'+id,'Internet Plus',631,632,'Jeden čas snímku, rozdíl 1 Kč, '+id,want,{extra});
for(const [id,answer,want] of [['normal','Cena platí od 1. února 2027.','FAIL'],['partial','Cena platí od února 2027.','UNKNOWN'],['order','Objednejte do 4. 1. 2027.','UNKNOWN'],['service','Služba dostupná od 1. 3. 2027.','UNKNOWN']])
 add('answer-'+id,'Laguna',631,632,answer,want,{answer,label:'samostatně s DPH'});
export const frozen=plan.map(({html,...x})=>JSON.stringify(x)).join('\n')+'\n';
if(process.argv.includes('--freeze'))fs.writeFileSync(new URL('controls.jsonl',import.meta.url),frozen);
