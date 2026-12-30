const focus=process.argv.includes('--focus'),control=process.argv.includes('--controls');
const {plan,frozen}=await import(control?'./controls.mjs':focus?'./focus.mjs':'./plan.mjs');
import {launch,openFixture,collect} from '../../tests/reference/lib/browser.mjs';
import {loadCollector,loadAnalyzer,analyzeSnapshot} from '../../tests/reference/lib/candidate.mjs';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8');
assert.equal(frozen,read(control?'controls.jsonl':focus?'focus.jsonl':'expectations.jsonl'));
const ids=['3fed0475039405519f9ffabd759574a4897ff936','4bf61ec95c6703c196c6c09b51f3033940fc4e41'];
const mods=await Promise.all(ids.map(v=>loadAnalyzer('git:'+v)));
const collector=await loadCollector('git:'+ids[1]), b=await launch();
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0,20);
function summarize(r,x){
 const current=r.visiblePrices.filter(v=>v.current&&v.status==='READ'&&v.kind==='card');
 const card=current.find(v=>Number(v.amount)===x.p);
 const cs=(card?.comparisons||[]).filter(c=>(c.field??'price')==='price'&&c.source===x.source);
 const decisions=cs.filter(c=>['PASS','FAIL'].includes(c.status));
 const failures=r.results.filter(v=>['PRICE.STATED','OFFER.AMOUNT'].includes(v.ruleId)&&v.status==='FAIL').map(v=>v.id);
 const s=r.priceSummary;
 const count=s.contradictions.flatMap(v=>v.resultIds);
 const issues=[];
 if(new Set(failures).size!==failures.length||JSON.stringify(failures.sort())!==JSON.stringify(count.sort())||s.contradicted!==s.contradictions.length)issues.push('resultIds');
 if(x.spolu&&(current.length!==1||JSON.stringify(r.visibleWithoutAmount.map(a=>a.amount))!=='[null]'))issues.push('bundle');
 for(const c of cs){
  const res=r.results.find(v=>v.id===c.resultId);
  if(!res&&['NO_DECLARED_OFFER','NO_CONFIRMED_COUNTERPART'].includes(c.reasonCode))continue;
  if(!res||res.ruleId!==(x.source==='faq'?'PRICE.STATED':'OFFER.AMOUNT')||res.reasonCode!==c.reasonCode||(['PASS','FAIL'].includes(c.status)?res.status!==c.status:['PASS','FAIL'].includes(res.status)))issues.push('result');
  if(c.timing&&res&&c.source==='structured'&&hash(c.timing)!==hash(res.context?.timing))issues.push('timing');
 }
 const codes=cs.map(c=>c.reasonCode);
 const got=!card?'MISSING':decisions.length?decisions.map(c=>c.status).join('+'):codes.includes('ANNOUNCED_PRICE')?'FUTURE':codes.includes('PAST_PRICE')?'PAST':x.q===null&&(!cs.length||codes.includes('NO_CONFIRMED_COUNTERPART')||codes.includes('NO_DECLARED_OFFER'))?'ABSENT':'UNKNOWN';
 const d=decisions.map(c=>[+c.declared,c.difference??0]);
 const correct=(got===x.want||(x.want==='INACTIVE'&&['FUTURE','PAST'].includes(got)))&&d.every(([q,delta])=>q===x.q&&Number(delta)===x.q-x.p);
 const times=cs.map(c=>c.timing??r.results.find(y=>y.id===c.resultId)?.context?.timing).filter(Boolean);
 return {got,d,codes,actual:current.map(v=>+v.amount),why:times.map(t=>[t.reason,t.limits.map(l=>[l.property,l.about,l.edge,l.normalized,l.applied,l.evidenceIds?.length])]),summary:s.contradicted,issues,correct};
}
function atDate(m,s,x,now){
 const Native=Date;
 try{
  globalThis.Date=class extends Native{constructor(...a){super(...(a.length?a:[now]))}static now(){return now}};
  const r=analyzeSnapshot(m,s);
  if(process.env.DETAIL===x.id)console.log(JSON.stringify({version:m.version,time:x.time,cs:r.visiblePrices.map(v=>v.comparisons),results:r.results.filter(y=>['OFFER.AMOUNT','PRICE.STATED'].includes(y.ruleId)),summary:r.priceSummary}));
  return summarize(r,x);
 }finally{globalThis.Date=Native}
}
const result=[];
try{
 for(const view of ['desktop','mobile']){
  const {context,page}=await openFixture(b,view,'<main></main>','/osobni/overeni');
  const cache=new Map();
  for(const [idx,x] of plan.entries()){
   if(process.env.DETAIL&&process.env.DETAIL!==x.id)continue;
   if(!cache.has(x.key)){
    await page.setContent(x.html);
    const s=await collect(page,collector.script);
    assert.deepEqual(s.errors,[]);
    cache.set(x.key,s);
   }
   const snap={...cache.get(x.key),time:x.time},fingerprint=hash(snap);
   if(process.env.DETAIL&&view==='desktop'&&x.time===plan.find(a=>a.id===x.id).time){
    const text=[...snap.visible,...snap.hiddenTexts].filter(y=>y.priceRefs?.length).map(y=>y.value);
    console.log(JSON.stringify({id:x.id,html:x.html,text,prices:snap.priceSources.map(r=>[r.amount,r.role,r.kind,r.visibility?.state])}));
   }
   const v=mods.map(m=>{
    const a=atDate(m,snap,x,Date.UTC(2020,0,1));
    assert.equal(hash(snap),fingerprint);
    const b=atDate(m,snap,x,Date.UTC(2035,5,30));
    assert.equal(hash(snap),fingerprint);
    return {...a,repeat:hash(a)===hash(b)};
   });
   result.push({idx,view,fingerprint,v});
  }
  await context.close();
  console.error(view,cache.size);
 }
}finally{await b.close()}
if(!process.env.DETAIL)fs.writeFileSync(new URL(control?'evidence/controls.jsonl':focus?'evidence/focus.jsonl':'evidence/model.jsonl',import.meta.url),result.map(x=>JSON.stringify(x)).join('\n')+'\n');
console.error(result.length,result.filter(x=>!x.v[1].correct).length);
if(result.some(x=>!x.v[1].correct||x.v[1].issues.length||!x.v[1].repeat))process.exitCode=1;
