import { generate,D } from './conditions.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const seed=D+'/rb/reviews/issue19/';
const {browser,locale,views,collect,host}=await import(seed+'common.mjs');
const {assess}=await import(seed+'assess.mjs');
const {analyze}=await import(D+'/b/src/analyzer/index.js');
const {buildData}=await import(D+'/b/src/inspector/model.js');
const c=await browser(), rows=[];
try {
 for (const [view,viewport] of Object.entries(views)){
  const ctx=await c.newContext({...locale,viewport});
  const page=await ctx.newPage();
  await page.route('**/*',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html>'}));
  await page.goto(host+'/osobni/jantar');
  for(const item of generate()){
    const {id,html,p,q,source,tests}=item;
    await page.setContent(html);
    const price=page.locator('article strong').first();
    assert.ok((await price.innerText()).startsWith(p+' Kč') && await price.isVisible());
    const snapshot=await collect(page);
    assert.deepEqual(snapshot.errors,[]);
    for (const {time,want,change} of tests){
      const s={...snapshot,time};
      const r=analyze({inputVersion:'1.0',snapshot:s});
      assert.equal(r.analyzerVersion,'1.4.3');
      const {got,errors,details,reasons}=assess(buildData,s,r,item,want);
      const model=buildData(s,r).sections.prices.items.find(x=>x.current&&x.amount===String(p));
      const next=r.scope.nextMoment;
      const row={view,id,p,q,source,time,want,got,ui:model?.verdict.state,errors,reasons,
         pairs:details.map(x=>[x.result,x.priceProof,x.claimProof,x.claimPath]),
         ...(change===undefined?{}:{next,change,alarmMiss:change!==null&&(!next||Date.parse(next)>change)})};
      rows.push(row);
      if (got!==want||errors.length||row.alarmMiss) console.log(view,id,q,want,got,row.ui,row.alarmMiss??'');
    }
    fs.writeFileSync(D+'/prices25.json',JSON.stringify(rows)+'\n');
  }
  await ctx.close();
 }
} finally { await c.close(); }
console.log({n:rows.length,correct:rows.filter(r=>r.want===r.got&&!r.errors.length).length});
if(rows.some(r=>r.want!==r.got||r.errors.length||r.alarmMiss))process.exitCode=1;
