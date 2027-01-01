// Confirmatory tests. Independent expectations for the second wave only.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
export const plan=[];
const at='2027-01-31T23:00:00.000Z',eve='2027-01-31T22:59:59.999Z',later='2027-03-31T22:00:00.000Z';
const card=(name,p,body,caption='samostatně s DPH')=>'<div class="d3-tariff"><h3>'+name+'</h3><div class="d3-tariff__price-container"><div class="d3-tariff__price-comparison">'+(body??'<div class="d3-tariff__price-comparison__box"><strong>'+p+' Kč / měsíc</strong><div class="d3-text"><p>'+caption+'</p></div></div>')+'</div></div></div>';
const page=body=>'<!doctype html><meta charset="utf-8"><title>Kontrola</title><main><h1>Nabídka</h1>'+body+'</main>';
const put=(id,body,time,p,q,want,why,source='structured')=>{
 const html=page(body);
 plan.push({id,key:createHash('sha256').update(html).digest('hex').slice(0,16),time,p,q,want,why,source,html});
};
for(const delta of [0,1]){
 const p=462,q=p+delta,cmp=delta?'FAIL':'PASS';
 const product=(...offers)=>'<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@type':'Product',name:'Laguna',offers})+'</script>';
 const tag=(v=q,name='měsíčně',extra={})=>({'@type':'Offer',price:String(v),priceCurrency:'CZK',name,...extra});
 const check=(id,want,description,extra={},time=at,why=description)=>put(id+'-'+delta,card('Laguna',p)+product(tag(q,'měsíčně',{...extra,description})),time,p,q,want,why);
 check('control',cmp,'Cena platí od 1. 2. 2027.');
 check('activeOr',cmp,'Cena platí od 1. 2. 2027 do 28. 2. 2027 nebo od 1. 4. 2027 do 30. 4. 2027.');
 check('bonusTogether',cmp,'Cena je stálá a bonus získáte do 4. 1. 2027.');
 check('bonusSeparate',cmp,'Cena je stálá. Bonus získáte do 4. 1. 2027.');
 check('bonusOnly',cmp,'Bonus získáte do 4. 1. 2027.');
 check('until',cmp,'Cena platí do 28. 2. 2027.');
 check('ended','PAST','Cena platí do 4. 1. 2027.');
 check('conflictExact','UNKNOWN','Cena platí od 2027-02-01T00:00:00+01:00.',{validFrom:'2027-02-01T10:00:00+01:00'},'2027-02-01T11:00:00Z','Nesouhlas začátků ve stejném dni');
 check('sameExact',cmp,'Cena platí od 2027-02-01T00:00:00+01:00',{validFrom:'2027-01-31T23:00:00Z'});
 check('missingYear','UNKNOWN','Cena platí od 1. února.');
 check('cut','UNKNOWN','Cena platí od 1. 2. 2027 do 1. 1. 2027.');
 check('wrongDay','UNKNOWN','Cena platí od 30. 2. 2027.');
 check('wrongHour','UNKNOWN','Cena platí od 2027-01-21T27:60:00+01:00.');
 check('half','UNKNOWN','Cena platí od poloviny března 2027.');
 check('half2','UNKNOWN','Cena platí od příštího pondělí.');
 check('validLater','FUTURE','Cena platí od 1. února 2027.',{},eve);
 check('fieldsReverse','UNKNOWN',undefined,{validFrom:'2027-03-02',priceValidUntil:'2027-02-17'},at,'Vylučující se meze nabídky a ceny');
 check('fieldsMeet',cmp,undefined,{validFrom:'2027-02-01',priceValidUntil:'2027-02-17'},at,'Společné období nabídky a ceny');
 for(const [id,n,want] of [['one','1 licenci',cmp],['other','4 licence','UNKNOWN'],['many','12 licencí','UNKNOWN']]){
  const h=card('Laguna',p,undefined,'samostatně s DPH za 1 licenci')+product(tag(q,'měsíčně s DPH za '+n));
  put('seats-'+id+'-'+delta,h,at,p,q,want,'1 licence proti '+n);
 }
 for(const copies of [1,2]){
  const h=card('Laguna',p)+product(...Array.from({length:copies},()=>tag()));
  put('copies-'+copies+'-'+delta,h,at,p,q,cmp,'Identické nabídky × '+copies);
 }
 for(const box of [false,true]){
  const content='<s>591 Kč</s> <strong>462 Kč</strong><div><p>na 12 měsíců</p></div>';
  const h=card('Laguna',p,'<div'+(box?' class="d3-tariff__price-comparison__box"':'')+'>'+content+'</div>')+product(tag(591,'Laguna – běžná cena'),tag(q,'Laguna – akční cena na 12 měsíců (sleva z ceny 591 Kč)'));
  put('mark-'+box+'-'+delta,h,at,p,q,cmp,'Shodná akce na 12 měsíců');
 }
 for(const open of [false,true])for(const t of [eve,at,later]){
  const item='<p>Od 1. 4. 2027 platí nová cena:</p><p>Laguna – '+q+' Kč měsíčně</p>';
  const first='<p>Cena platí od 1. 2. 2027.</p><p>Pobřeží – 322 Kč měsíčně</p>';
  for(const [kind,text] of [['solo',item],['pair',first+item],['split',first+'\n'+item],['reversed',item+first],['vague','<p>Cena platí od února 2027.</p><p>Laguna – '+q+' Kč měsíčně</p>']]){
   const h=card('Laguna',p)+card('Pobřeží',321)+'<div class="d3-faq"><div class="d3-faq__question"><button aria-controls="a" aria-expanded="'+open+'">Kolik stojí tarify?</button><div id="a"'+(open?'':' hidden')+'>'+text+'</div></div></div>';
   put('answer-'+kind+'-'+open+'-'+delta,h,t,p,q,kind==='vague'?'UNKNOWN':t===later?cmp:'FUTURE',kind==='vague'?'Pouze měsíc, bez dne':'Platí od 1. dubna','faq');
  }
 }
}
export const frozen=plan.map(({html,...x})=>JSON.stringify(x)).join('\n')+'\n';
if(process.argv.includes('--freeze'))fs.writeFileSync(new URL('focus.jsonl',import.meta.url),frozen);
