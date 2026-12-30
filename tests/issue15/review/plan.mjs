// Frozen reference. No imports from AXO, no calls to the candidate.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const tag=(name,p,extra={})=>({'@type':'Offer',name,price:String(p),priceCurrency:'CZK',...extra});
const spec=(p,more)=>({'@type':'UnitPriceSpecification',price:String(p),priceCurrency:'CZK',...more});
const ld=x=>'<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org',...x})+'</script>';
const product=(name,...offers)=>ld({'@type':'Product',name,offers});
const box=(value,label='samostatně s DPH')=>'<div class="d3-tariff__price-comparison__box"><strong>'+value+'</strong><div class="d3-text"><p>'+label+'</p></div></div>';
const card=(name,p,suffix='',amount=p+' Kč / měsíc',label)=>'<div class="d3-tariff"><h3>'+name+'</h3><div class="d3-tariff__price-container"><div class="d3-tariff__price-comparison">'+box(amount,label)+suffix+'</div></div></div>';
const page=(body,head='')=>'<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>Video</title>'+head+'</head><body><main><h1>Video</h1>'+body+'</main></body></html>';
const dt=t=>Date.parse(t+'Z'), iso=t=>new Date(t).toISOString();
const A=dt('2027-01-31T23:00:00'), Z=dt('2027-03-31T22:00:00');
const edge=t=>[t-1,t,t+1], dates=(a=A,z=Z)=>[...edge(a),...edge(z)];
const cmp=(p,q)=>p===q?'PASS':'FAIL';
const state=(p,q,t,a=A,z=Z)=>t<a?'FUTURE':t>=z?'PAST':cmp(p,q);
export const plan=[];
function add(id,html,time,p,q,want,why,source='structured',spolu=false){
 const key=createHash('sha256').update(html).digest('hex').slice(0,16);
 plan.push({id,key,time:iso(time),p,q,want,why,source,spolu,html});
}
// Exact #13 explicit fixture matrix and clock instants.
for(const [n,[label,a,z]] of [
 ['od 01.02.2027 do 31.03.2027',A,Z],['od 1. 2. 2027 do 31. 3. 2027',A,Z],
 ['do 30. 9. 2026',0,dt('2026-09-30T22:00:00')],['od 1. 2. 2027',A,Infinity],
 ['od 1. února 2027',A,Infinity],['do 30. září 2026',0,dt('2026-09-30T22:00:00')]
].entries()){
 const html=page(card('Jantar',273),ld({'@type':'ProductGroup',name:'Video',hasVariant:[{'@type':'Product',name:'Video Jantar',offers:[tag('Video Jantar – měsíčně – cena platí '+label,274)]}]}));
 for(const day of ['2026-09-10','2026-12-30','2027-02-02','2027-04-02']){
  const t=dt(day+'T09:00:00');
  add('old-'+n,html,t,273,274,state(273,274,t,a,z),label);
 }
}
for(const delta of [0,1]){
 const p=386,q=p+delta, name='Safír', title='měsíčně', offer=(extra={},label=title)=>tag(label,q,extra);
 const html=(...o)=>page(card(name,p),product(name,...o));
 function run(id,fields,why,want='AUTO',times=[A-1],label=title,a=A,z=Z){
  for(const t of times)add(id+'-'+delta,html(offer(fields,label)),t,p,q,want==='AUTO'?state(p,q,t,a,z):want==='NOW'?cmp(p,q):want,why);
 }
 for(const t of dates()){
  const w='měsíčně – cena platí od 1. 2. 2027 do 31. 3. 2027';
  add('jantar-'+delta,page(card('Jantar',273),product('Jantar',tag(w,273+delta))),t,273,273+delta,state(273,273+delta,t),w);
 }
 const w='Cena platí od 1. února 2027 do 31. března 2027.';
 const period={validFrom:'2027-02-01',validThrough:'2027-03-31'};
 for(const [id,f] of Object.entries({
  words:{description:w},fields:period, nested:{priceSpecification:spec(q,period)},nestedText:{priceSpecification:spec(q,{description:w})},
  intersection:{description:'Cena platí od 1. 2. 2027.',priceValidUntil:'2027-03-31'},
  same:{description:w,...period},document:{description:'Aktualizováno 5. 8. 2026. '+w},
  document2:{description:w+' Aktualizováno 5. 8. 2026.'},
  offset:{validFrom:'2027-02-01T04:30:00+05:30',validThrough:'2027-03-31T17:59:59.999-04:00'},
  textOffset:{description:'Cena platí od 2027-02-01T04:30:00+05:30 do 2027-03-31T17:59:59.999-04:00'},
 }))run(id,f,'Praha 1. 2. až 31. 3. včetně','AUTO',dates());
 for(const key of ['priceValidUntil','validThrough'])run(key,{[key]:'2027-03-31'},'Celý poslední den','AUTO',edge(Z),title,0);
 run('validFrom',{validFrom:'2027-02-01'},'Jen začátek','AUTO',edge(A),title,A,Infinity);
 for(const [id,day,start,end,change] of [
  ['spring','2027-03-28','2027-03-27T23:00:00','2027-03-28T22:00:00','2027-03-28T01:00:00'],
  ['fall','2027-10-31','2027-10-30T22:00:00','2027-10-31T23:00:00','2027-10-31T01:00:00'],
  ['leap','2028-02-29','2028-02-28T23:00:00','2028-02-29T23:00:00','2028-02-29T12:00:00']]){
  const a=dt(start),z=dt(end);
  run(id,{validFrom:day,validThrough:day},'Místní den '+day,'AUTO',[...dates(a,z),...edge(dt(change))],title,a,z);
 }
 for(const [id,fields,why] of [
  ['invalid',{description:'Cena platí od 29. 2. 2027'},'Neexistující den'],
  ['yearless',{description:'Cena platí od 2. 3.'},'Bez roku'],
  ['noOffset',{validFrom:'2027-02-01T12:20:00'},'Bez pásma'],
  ['invalidField',{priceValidUntil:'2027-04-31'},'Neexistující den'],
  ['conflict',{description:w,validFrom:'2027-01-01'},'Dva začátky'],
  ['contradiction',{validFrom:'2027-03-02',priceSpecification:spec(q,{validThrough:'2027-02-17'})},'Prázdný průnik'],
  ['activation',{description:'Objednejte do 2. 12. 2026.'},'Mimo dobu objednání'],
  ['available',{description:'Služba dostupná od 1. 7. 2027.'},'Mimo dostupnost'],
  ['availableBefore',{availabilityStarts:'2027-05-01'},'Mimo dostupnost'],
  ['availableAfter',{availabilityEnds:'2026-10-01'},'Mimo dostupnost'],
  ['limited',{description:'Cena platí od poloviny února 2027.'},'Datum není přesné'],
  ['negated',{description:'Cena neplatí od 15. 1. 2027 do 1. 3. 2027.'},'Výluka'],
  ['missingDay',{description:'Cena platí od února 2027.'},'Chybí konkrétní den']
 ])run(id,fields,why,'UNKNOWN');
 run('noDate',{},'Žádná mez','NOW');
 run('possible',{description:'Objednejte do 3. 2. 2027. Služba dostupná od 1. 1. 2027.'},'Uvnitř obou dob','NOW');
 for(const [id,d] of [
  ['after','Od 1. února 2027 bude platit tato cena.'],
  ['effective','Cena je účinná od 1. února 2027.'],
  ['start','Cena platí počínaje dnem 1. února 2027.'],
  ['only','Cena platí až od 1. února 2027.'],
  ['from','Platnost ceny od 1. 2. 2027.'],
  ['futureTime','Cena platí od 1. 2. 2027 v 00:00.'],
  ['suffix','Cena platí od 1. 2. 2027 včetně. Bonus obdržíte do 7. 1. 2027.']
 ])run(id,{description:d},d,'AUTO',[A-1,A],title,A,Infinity);
 // Disjoint intervals for the same amount, not the intersection of two restrictions.
 for(const [id,d] of [
  ['twice','Cena platí od 1. 1. 2027 do 31. 1. 2027 nebo od 1. 3. 2027 do 31. 3. 2027.'],
  ['twiceAmount','Cena '+q+' Kč platí od 1. 1. 2027 do 31. 1. 2027 a znovu od 1. 3. 2027 do 31. 3. 2027.']
 ]){
  run(id,{description:d},d,'NOW',[A-1,Z-1]);
  run(id,{description:d},'Mezera mezi obdobími','INACTIVE',[A]);
 }
 for(const [id,d] of [
  ['bonus','Cena je stálá a bonus získáte do 4. 1. 2027.'],
  ['contract','Cena je stejná i pro smlouvy uzavřené do 1. 3. 2027.'],
  ['gift','Dárek do 3. 1. 2027. Cena je stálá.']
 ])run(id,{description:d},d,'NOW');
 for(const reverse of [false,true]){
  const order=(x,y)=>reverse?[y,x]:[x,y];
  const future=tag(title,519,{validFrom:'2027-02-01'});
  const pair=order(offer({validThrough:'2027-01-31'}),future);
  for(const [id,h] of [
   ['order',html(...pair)],['specOrder',html({...offer(),price:undefined,priceSpecification:order(spec(q,{validThrough:'2027-01-31'}),spec(519,{validFrom:'2027-02-01'}))})],
   ['wordsOrder',html(...order(offer({description:'Cena platí do 31. 1. 2027.'}),tag(title,519,{description:'Cena platí od 1. 2. 2027.'})))],
   ['adjacent',page(card(name,p)+card('Měď',521),order(product(name,offer()),product('Měď',future)).join(''))]
  ]){
   for(const t of [A-1,A]){
    const value=t<A||id==='adjacent'?q:519;
    add(id+'-'+(+reverse)+'-'+delta,h,t,p,value,cmp(p,value),'Jednoznačná aktivní nabídka');
    if(id==='adjacent')add('other-'+(+reverse)+'-'+delta,h,t,521,519,t<A?'FUTURE':'FAIL','Sousední produkt má vlastní čas');
   }
  }
  const decoy=product('Safír Plus',tag('Safír Plus – měsíčně',p));
  const ok=product(name,tag('Safír – měsíčně',q));
  add('variant-'+(+reverse)+'-'+delta,page(card(name,p),order(decoy,ok).join('')),A,p,q,cmp(p,q),'Rozhoduje varianta, ne shodná částka');
 }
 for(const [id,label,why] of [
  ['annual','ročně','Roční proti měsíční'],['annual12','cena za 12 měsíců','Roční proti měsíční'],
  ['net','měsíčně bez DPH','Jiná DPH'],['unit','měsíčně za 5 licencí','Počet licencí'],
  ['discount','sleva na prvních 12 měsíců','Cena bez doložené slevy'],
  ['starting','měsíčně od '+q+' Kč','Pevná proti nejnižší ceně']
 ])run(id,{},why,'UNKNOWN',[A],label);
 for(const [id,amount,caption,label,want] of [
  ['license','386 Kč / měsíc','samostatně s DPH za 1 licenci','měsíčně s DPH za 1 licenci','NOW'],
  ['seats','386 Kč / měsíc','samostatně s DPH za 1 licenci','měsíčně s DPH za 5 licencí','UNKNOWN'],
  ['bothFloor','od 386 Kč / měsíc','samostatně s DPH','měsíčně s DPH od '+q+' Kč','NOW'],
  ['floor','od 386 Kč / měsíc','samostatně s DPH','měsíčně s DPH','UNKNOWN'],
  ['bothNet','386 Kč / měsíc','samostatně bez DPH','měsíčně bez DPH','NOW'],
  ['bothGross','386 Kč / měsíc','samostatně s DPH','měsíčně s DPH','NOW']
 ])add(id+'-'+delta,page(card(name,p,'',amount,caption),product(name,offer({},label))),A,p,q,want==='NOW'?cmp(p,q):want,caption+' × '+label);
 const promo=card(name,p,'','<s>515 Kč</s> 386 Kč','na 12 měsíců');
 for(const [id,term,want] of [['promo',' na 12 měsíců',cmp(p,q)],['short',' na 6 měsíců','UNKNOWN'],['missing','', 'UNKNOWN']])
  add(id+'-'+delta,page(promo,product(name,tag('Safír – běžná cena',515),tag('Safír – akční cena'+term+' (sleva z ceny 515 Kč)',q))),A,p,q,want,'Délka akce na kartě 12 měsíců');
 add('wrong-'+delta,page(card(name,p),product('Safír Plus',offer({},'Safír Plus – měsíčně'))),A,p,q,'UNKNOWN','Pouze jiná varianta');
}
const faq=(open,content)=>'<div class="d3-faq"><div class="d3-faq__question"><button aria-controls="a" aria-expanded="'+open+'">Kolik stojí Oneplay?</button><div id="a"'+(open?'':' hidden')+'>'+content+'</div></div></div>';
const basic='<p>Od 1. února 2027 se změní ceny:</p><p>Komfort – <b>249 Kč</b> měsíčně</p>';
const line=(amount,extra={})=>tag('Komfort – běžná cena na měsíc',amount,extra);
for(const st of ['open','closed','absent'])for(const p of [199,249])for(const t of [A-1,A]){
 const present=st!=='absent';
 const body=card('Komfort',p,box('Výhodněji','v O₂ Spolu'))+(present?faq(st==='open',basic):'');
 for(const [id,offers,decl] of [
  ['no',[],null],['old',[line(199)],199],['change',[line(199,{validThrough:'2027-01-31'}),line(249,{validFrom:'2027-02-01'})],t<A?199:249],
  ['reverse',[line(249,{validFrom:'2027-02-01'}),line(199,{validThrough:'2027-01-31'})],t<A?199:249],
  ['independent',[line(237)],237],['duplicate',[line(249),line(249)],249]
 ]){
  const h=page(body,offers.length?product('Komfort',...offers):'');
  const key='one-'+st+'-'+p+'-'+id;
  add(key,h,t,p,decl,decl===null?'ABSENT':cmp(p,decl),id+' JSON-LD','structured',true);
  add(key,h,t,p,present?249:null,!present?'ABSENT':t<A?'FUTURE':cmp(p,249),'Samostatný odstavec FAQ '+st,'faq',true);
 }
}
for(const st of ['open','closed'])for(const t of [A-1,A]){
 for(const [id,answer] of [
  ['double',basic+basic],
  ['words','<p>Cena platí od 1. 2. 2027.</p><p>Komfort – 249 Kč měsíčně</p>'],
  ['context','<p>Cena platí od 1. 2. 2027.</p><p>Komfort – 249 Kč měsíčně</p><p>Od 1. 4. 2027 platí nová cena:</p><p>Maxi – 675 Kč měsíčně</p>']
 ]){
  const h=page(card('Komfort',199)+(id==='context'?card('Maxi',674):'')+faq(st==='open',answer));
  add('faq-'+st+'-'+id,h,t,199,249,t<A?'FUTURE':'FAIL','První odstavec','faq');
  if(id==='context')add('faq-'+st+'-next',h,t,674,675,'FUTURE','Jiná cena má vlastní termín','faq');
 }
}
// Include an explicit one-crown control for each FAQ state.
for(const st of [true,false]){
 const h=page(card('Komfort',248)+faq(st,basic));
 add('control-faq-'+st,h,A,248,249,'FAIL','Půlnoc, první platná milisekunda','faq');
}
export const frozen=plan.map(({html,...x})=>JSON.stringify(x)).join('\n')+'\n';
if(process.argv.includes('--freeze'))fs.writeFileSync(new URL('expectations.jsonl',import.meta.url),frozen);
