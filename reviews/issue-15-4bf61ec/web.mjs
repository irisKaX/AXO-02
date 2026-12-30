import {launch,openPage,collect,settle} from '../../tests/reference/lib/browser.mjs';
import {loadCollector} from '../../tests/reference/lib/candidate.mjs';
import {both,inspect,list} from './public.mjs';
import fs from 'node:fs';
const index=Number(process.argv[2]||0);
const b=await launch(),c=await loadCollector('git:4bf61ec95c6703c196c6c09b51f3033940fc4e41');
const jobs=list.filter(x=>x.i%3===index).flatMap(job=>['desktop','mobile'].map(view=>({job,view})));
async function go({job,view}){
 const {context,page}=await openPage(b,view);
 let step='navigation';
 const trace={i:job.i,view,at:new Date().toISOString(),states:[]};
 try{
  const resp=await page.goto(job.url,{waitUntil:'domcontentloaded',timeout:38000});
  if(!resp?.ok())throw Error('http'+resp?.status());
  if(page.url().split(/[?#]/)[0].replace(/\/$/,'')!==job.url)throw Error('redirect');
  await page.waitForTimeout(1500);
  for(const phase of ['initial','settled','scroll']){
   if(phase==='settled')await settle(page);
   if(phase==='scroll'){
    await page.evaluate(()=>document.querySelector('.d3-tariff, [class*=tariff], table, [class*=card]')?.scrollIntoView({behavior:'instant',block:'start'}));
    await page.waitForTimeout(400);
   }
   step='render';
   const ref=await inspect(page,job);
   if(ref.length<300)throw Error('short');
   step='collect';
   const s=await collect(page,c.script);
   step='analysis';
   const result=both(s,job,view);
   trace.states.push({phase,ref,errors:s.errors.length,...result});
  }
 }catch(e){trace.blocked=/^(http\d+|redirect|short)$/.test(e.message)?e.message:step;}
 finally{await context.close()}
 return trace;
}
const results=[];
try{
 await Promise.all([0,1,2].map(async()=>{
  for(let j;(j=jobs.shift());){
   let row=await go(j);
   if(row.blocked&&row.blocked!=='redirect')row=await go(j);
   results.push(row);console.log(row.i,row.view,row.blocked||'OK');
  }
 }));
}finally{await b.close()}
fs.mkdirSync('out',{recursive:true});
fs.writeFileSync('out/web-'+index+'.json',JSON.stringify(results.sort((a,b)=>a.i-b.i||a.view.localeCompare(b.view)))+'\n');
for(const row of results){
 const minimal=row.states.map(s=>[s.phase,s.ref.amounts,s.out.map(o=>o.known.filter(r=>r[5]&&r[5]!=='none').length)]);
 console.log('::notice title=View '+row.i+' '+row.view+'::'+JSON.stringify(minimal).slice(0,4000));
}
