import {facts} from './facts.mjs';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {both,inspect,list} from './public.mjs';
import {settle} from '../../tests/reference/lib/browser.mjs';
const {chromium}=createRequire(new URL('../../tests/reference/package.json',import.meta.url))('playwright');
const path=process.env.AXO_CHROMIUM, root=fs.mkdtempSync('/tmp/axo-15-'), extension=root+'/ext';
const smoke=process.argv.includes('--local');
const detail=process.argv.includes('--terms');
const indices=detail?[12,11,3,17,2,62,0]:smoke?[0,2]:[0,2,3,17,12,4,8,11,14,9,1,16,49,60,70,80,54];
const out=smoke?root+'/local':'out';
fs.mkdirSync(out,{recursive:true});
const zip='AXO-1.1.7.zip', digest=createHash('sha256').update(fs.readFileSync(zip)).digest('hex');
assert.equal(digest,'1018c0c8a4c023235d6e79b674951302295ceb52a62a93665810ee6e0498d877');
execFileSync('unzip',['-q',zip,'-d',extension]);
const line=fs.readFileSync(extension+'/ui.js','utf8').split('\n').findIndex(l=>l.includes('analyze(frame.result)'));
assert(line>0);
const ctx=await chromium.launchPersistentContext(root+'/clean',{executablePath:path,headless:true,locale:'cs-CZ',timezoneId:'Europe/Prague',viewport:{width:1048,height:900},args:['--enable-unsafe-extension-debugging'],ignoreDefaultArgs:['--disable-extensions'],...(process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
const cdp=await ctx.browser().newBrowserCDPSession();
const {id}=await cdp.send('Extensions.loadUnpacked',{path:extension});
const worker=ctx.serviceWorkers().find(w=>w.url().includes(id))??await ctx.waitForEvent('serviceworker',{timeout:15000});
const grants=()=>worker.evaluate(()=>chrome.permissions.getAll());
const before=await grants();
assert.deepEqual(before.permissions.sort(),['activeTab','scripting']);assert(!before.origins?.length);
const data={digest,distribution:execFileSync(path,['--version'],{encoding:'utf8'}).trim(),platform:process.platform,permissions:before,checks:[]};
const wait=async panel=>panel.waitForFunction(()=>/Hotovo|Částečně|selhala/.test(document.querySelector('#status')?.innerText??''),null,{timeout:35000});
const status=async panel=>({ok:await panel.locator('#status p').first().innerText().then(s=>s.includes('Hotovo')),counts:await panel.locator('nav button').allInnerTexts().then(ts=>ts.map(t=>Number(t.match(/\d+/)?.[0])))});
let switched=false,answered=false,other;
const pathOnly=value=>value.split(/[?#]/)[0].replace(/\/$/,'');
async function alternate(page,kind){
 const target=await page.evaluateHandle(kind=>{
  const options=kind==='faq'?'.d3-faq__question button, .d3-faq__question__inner, .d3-faq__question [aria-expanded], .d3-faq summary':
   '[role="tab"],button[role="switch"],.d3-tabs button,.d3-switch button,.d3-tab__header button,button';
  for(const el of document.querySelectorAll(options)){
   if(el.closest('a,form,nav,header,footer,dialog')||!el.checkVisibility({opacityProperty:true,visibilityProperty:true})||!el.offsetWidth)continue;
   if(kind==='faq'){
    const q=el.closest('.d3-faq__question');
    const topic=q?.querySelector('.d3-faq__question__inner')?.innerText||'';
    if(q&&q.querySelector('.d3-faq__question__content')?.offsetHeight===0&&(!location.pathname.endsWith('/oneplay')||/cen|zdraž|2027/i.test(topic)))return el;
    continue;
   }
   if(el.matches('button.d3-tariff__switch:not(.d3-tariff__switch--active),button.d3-switcher__btn:not(.d3-switcher__btn--active)'))return el;
  }
 },kind);
 const el=target.asElement();if(!el)return null;
 const state=()=>el.evaluate(e=>[e.getAttribute('aria-expanded'),e.getAttribute('aria-selected'),e.getAttribute('aria-checked'),e.className,e.closest('details')?.open,e.closest('.d3-faq__question')?.querySelector('.d3-faq__question__content')?.offsetHeight]).catch(()=>[]);
 const start=await state();
 await el.click({timeout:2200});
 await page.waitForTimeout(1200);
 return JSON.stringify(start)!==JSON.stringify(await state());
}
try{
 for(const i of indices){
  const job=list[i],t={i,checks:[]}; data.checks.push(t);
  const tab=await ctx.newPage();let panel,step='navigate';
  await tab.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(r.request().method()!=='GET'||u.origin!=='https://www.o2.cz'||(r.request().isNavigationRequest()&&u.pathname!==new URL(job.url).pathname))return r.abort();
   if(smoke)return r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><meta charset=utf-8><title>Test</title><main><h1>Test</h1><article class="product-card"><h2>Jantar</h2><strong>317 Kč</strong></article></main>'});
   return r.continue();
  });
  try{
   assert((await tab.goto(job.url,{waitUntil:'domcontentloaded',timeout:39000})).ok());await tab.waitForTimeout(1350);
   assert.equal(tab.url(),job.url);
   const initial=await inspect(tab,job);
   step='action';await tab.bringToFront();
   const target=(await cdp.send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos.find(x=>x.url===job.url);
   const created=ctx.waitForEvent('page',{timeout:16000});created.catch(()=>{});
   await cdp.send('Extensions.triggerAction',{id,targetId:target.targetId});
   panel=await created;await wait(panel);
   const tabId=Number(new URL(panel.url()).hash.slice(1));assert(tabId>0);
   const right=async()=>pathOnly(await panel.locator('#status h2').innerText())===job.url;
   assert(await right());t.first={...await status(panel),amounts:initial.amounts};assert(t.first.ok);
   if(other){
    t.isolated=pathOnly(await other.panel.locator('#status h2').innerText())===other.url&&other.tabId!==tabId;
    await other.panel.close();await other.tab.close();other=null;
   }
   // Read the *actual* frame at the existing call site, without replacing an API or changing the ZIP.
   const debug=await ctx.newCDPSession(panel);
   await debug.send('Debugger.enable');
   await debug.send('Debugger.setBreakpointByUrl',{url:'chrome-extension://'+id+'/ui.js',lineNumber:line});
   const scan=async phase=>{
    step=phase+'-path';assert.equal(pathOnly(tab.url()),job.url);
    const ref=await inspect(tab,job);
    let resolve;const captured=new Promise(r=>resolve=r);
    debug.once('Debugger.paused',async e=>{
     let s;
     try{s=(await debug.send('Debugger.evaluateOnCallFrame',{callFrameId:e.callFrames[0].callFrameId,expression:'frame.result',returnByValue:true})).result.value;}
     finally{await debug.send('Debugger.resume').catch(()=>{});resolve(s)}
    });
    let timer;
    await panel.bringToFront();await panel.locator('#reload').click({timeout:8000});
    const s=await Promise.race([captured,new Promise(r=>timer=setTimeout(()=>r(null),16000))]);clearTimeout(timer);
    step=phase+'-frame';assert(s&&s.version==='1.1.7');
    step=phase+'-source';assert(pathOnly(s.url)===job.url);
    step=phase+'-errors';assert(!s.errors.length);
    step=phase+'-panel';
    await wait(panel);assert(await right());const ui=await status(panel);
    assert(ui.ok);
    const counts=['meta','blocks','headings','links','images'].map(k=>s[k].filter(x=>x.path).length);
    assert.deepEqual(ui.counts,counts);
    const row={phase,ref,ui,fragment:tab.url().includes("#"),...(detail?{facts:await facts(tab,s)}:{}),...both(s,job,'desktop')};t.checks.push(row);
    return row;
   };
   await tab.bringToFront();await settle(tab);const ready=await scan('settled');
   if(detail){
    await tab.bringToFront();
    await tab.evaluate(()=>document.querySelector('.d3-tariff,[class*=tariff],table,[class*=card]')?.scrollIntoView({block:'start',behavior:'instant'}));
    await tab.waitForTimeout(1000);
    await scan('scroll');
   }
   step='screenshots';
   await panel.locator('nav button').nth(1).click();
   await panel.locator('section > details > summary').first().waitFor();
   const texts=await panel.locator('section > details > summary').allInnerTexts();
   if(texts.length>=4&&texts.slice(0,4).every(t=>/^(Texty a ceny|Původ cen|Další skryté texty|Odpovědi) · [0-9 ()a-zá-ž]+$/iu.test(t))){
    for(const n of [1,3])await panel.locator('section > details > summary').nth(n).screenshot({path:out+'/detail'+n+'-'+i+'.png',timeout:4500}).catch(()=>{});
   }
   const header=panel.locator('#status h2');
   if(await right())await header.screenshot({path:out+'/panel-'+i+'.png',timeout:6000});
   await panel.locator('nav').screenshot({path:out+'/tabs-'+i+'.png',timeout:6000});
   await panel.locator('#status p').first().screenshot({path:out+'/status-'+i+'.png',timeout:6000});
   await tab.bringToFront();
   const price=tab.locator('.d3-tariff strong:visible,.d3-tariff__price-comparison__box:visible').filter({hasText:/^\s*(?:od\s*)?\d[\s\d]*Kč(?:\s*\/\s*měsíc)?\s*$/iu}).first();
   if(await price.count()&&/^\s*(?:od\s*)?[\d\s]{1,9}Kč(?:\s*\/\s*měsíc)?\s*$/iu.test(await price.innerText()))await price.screenshot({path:out+'/price-'+i+'.png',timeout:3500}).catch(()=>{});
   for(const kind of ['faq','variant']){
    if(kind==='faq'?(detail||answered):!([3,12].includes(i)))continue;
    await tab.bringToFront();const changed=await alternate(tab,kind).catch(()=>null);
    if(changed===null)continue;
    const updated=await scan(kind);
    updated.stateChanged=changed;
    updated.pricesChanged=JSON.stringify(ready.ref.amounts)!==JSON.stringify(updated.ref.amounts);
    if(kind==='faq')answered=changed||ready.ref.faq[1]!==updated.ref.faq[1];
    if(kind==='variant')switched||=changed&&updated.pricesChanged;
   }
   if(i===0||i===2||i===3||i===70){
    step='reload';await tab.bringToFront();await tab.reload({waitUntil:'domcontentloaded',timeout:40000});await settle(tab);
    const next=await scan('reload');t.newSnapshot=next.fingerprint!==ready.fingerprint&&next.at!==ready.at;
   }
   await debug.detach();
   t.complete=true;
   other={tab,panel,url:job.url,tabId};
  }catch(e){t.blocked=step;t.error=e.name;t.line=Number(e.stack?.match(/chrome.mjs:(\d+):/)?.[1]);if(smoke)console.error(e.message.slice(0,200));await panel?.close().catch(()=>{});await tab.close().catch(()=>{});}
  console.log('::notice title=Chrome '+i+'::'+JSON.stringify({result:t.blocked??'OK',reads:t.checks.length,answered,switched}));
 }
 data.after=await grants();data.answered=answered;data.switched=switched;
 fs.writeFileSync(out+(detail?'/terms.json':'/chrome.json'),JSON.stringify(data)+'\n');
 console.log('Complete',data.checks.filter(t=>t.complete).length,answered,switched);
}finally{await ctx.close()}
