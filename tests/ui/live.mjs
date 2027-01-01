// The real www.o2.cz: three pages at once, one of them with the screenshots of the evidence.
//   node tests/ui/live.mjs      needs access to the web, results change with it
import {launch,phase} from './chrome.mjs';
import {writeFileSync} from 'node:fs';
const Z='AXO-1.4.0-test.1.zip',dir='evidence/ui-1.4.0-test.1/';
const run=async(url,shots)=>{const c=await launch({from:Z});try{const t=await c.context.newPage();await t.goto(url,{waitUntil:'load',timeout:60000});await t.waitForTimeout(2500);
const p=await c.icon(t);const cdp=await c.context.newCDPSession(p);await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:2,mobile:false});await p.waitForTimeout(500);
const s=async n=>shots&&p.screenshot({path:dir+n+'.png'});
await s('1-plocha');const t0=Date.now();
if(shots){ const busy=p.waitForFunction(()=>document.querySelector('#board').dataset.phase==='busy');await p.evaluate(()=>{document.querySelector('#scan-action').click()});await busy;await s('2-sken-probiha');}
else await p.click('#scan-action');
await phase(p,'ready','old','unsure');const ms=Date.now()-t0;await p.waitForTimeout(500);await s('3-sken-hotovy');
const ph=await p.evaluate(()=>document.querySelector('#board').dataset.phase);
await p.click('.nav-item[data-view-to=inspector]');await p.mouse.move(700,899);await p.waitForTimeout(600);await s('4-prehled');
await p.click('[data-card=metadata]');await p.mouse.move(700,899);await p.waitForTimeout(500);await s('5-dukaz-title');
const title=await p.evaluate(()=>document.querySelector('.fold.open .value')?.textContent);const real=await t.title();
await p.click('#detail-close');await p.click('[data-card=prices]');await p.waitForTimeout(400);await s('6-ceny');
return {url,phase:ph,ms,titleMatches:title===real.trim(),request:await p.evaluate(()=>document.querySelector('#board').dataset.request),cards:await p.evaluate(()=>[...document.querySelectorAll('button.card')].map(c=>c.innerText.replace(/\s*\n\s*/g,' | '))),log:c.log,browser:c.environment.browser}}catch(e){return{url,error:e.message}}finally{await c.close()}};
const r=await Promise.all([run('https://www.o2.cz/osobni/oneplay',true),run('https://www.o2.cz/osobni/volani/mobilni-tarify'),run('https://www.o2.cz/osobni/internet')]);
writeFileSync('tests/ui/results/live.json',JSON.stringify({from:Z,when:new Date().toISOString(),note:'Skutečný web www.o2.cz. Část cizích serverů je v tomhle prostředí blokovaná.',results:r},null,2)+'\n');console.log(JSON.stringify(r,null,1));
