// Read the unmodified zip in Chrome after real, visible changes. No mutation of the extension.
import assert from 'node:assert/strict';
import {generate,plan,documentFor,ld,off,name,p as price,D} from './conditions.mjs';
const {setup,save}=await import(D+'/prior/panel.mjs');
const inputs=generate();
const tests=['open-below','same-age-below','age-order-below','age-order-split','other-code-folded','short-code-label','different-second-on-claim-below','joint-or-expanded'];
const plain=plan(price,name);
const documentOf=(suffix='')=>documentFor(
 '<section id="one">'+plain+'</section><section id="two">'+plan(641,name)+'</section>',
 '<style id="initial">#two {opacity:0}</style><style id="rule"></style>'+ld([off(price)],name)+suffix
);
const env=await setup(({path})=>path.startsWith('/osobni/')?{body:documentOf()}:null);
const out={...env.info,conditions:[],changes:[]};
try{
 const {tab,p,check,ready,state}=await env.open('jantar');
 const brief=s=>({status:s.status,display:s.display,reason:s.reason?.code??s.freshness.reason,
   request:s.requestId,signal:s.data?.sections.robots.signal.code,check:s.can.checkHeaders,
   prices:s.data?.sections.prices.items.filter(x=>x.current).map(x=>[x.amount,x.verdict.state,x.comparisons.filter(c=>c.field==='price').map(c=>[c.source,c.status,c.declared,c.resultId])])});
 async function refresh(){
   await p.evaluate(()=>api.refresh());
   await ready();
   return brief(await state());
 }
 const set=async html=>tab.evaluate((html)=>{
  const frag=new DOMParser().parseFromString(html,'text/html');
  document.head.replaceChildren(...frag.head.childNodes);
  document.body.replaceChildren(...frag.body.childNodes);
 },html);
 for (const id of tests)for(const item of inputs.filter(x=>x.id===id)){
    await set(item.html);
    const fresh=await refresh();
    const row={id,q:item.q,want:item.tests[0].want,card:await tab.locator('article').first().innerText(),...fresh};
    out.conditions.push(row);
 }
 const observe=async ()=>tab.evaluate(()=>[...document.querySelectorAll('section')].filter(s=>s.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})).map(s=>s.querySelector('strong').innerText));
 for(const mode of ['color','classes','cssom','replacedSheet','cssom-return','attribute']){
    await set(documentOf());
    const before=await refresh(),shown=await observe();
    assert.deepEqual(shown,['619 Kč / měsíc']);
    const swap=await tab.evaluate(mode=>{
      const css='#one{opacity:0} #two{opacity:1}';
      const text=document.body.innerText;
      const style=document.querySelector('#rule');
      if(mode==='color') document.querySelector('#one').style.color='blue';
      else if(mode==='classes') {
        style.textContent='.swap #one {opacity:0} .swap #two {opacity:1}';
        document.body.classList.add('swap');
      }else if(mode==='attribute'){
        document.querySelector('#one').style.opacity=0;
        document.querySelector('#two').style.opacity=1;
      }else if(mode==='replacedSheet')style.textContent=css;
      else {
        style.sheet.insertRule('#one {opacity:0}',0);
        style.sheet.insertRule('#two {opacity:1}',1);
      }
      return text===document.body.innerText;
    },mode);
    if(mode==='cssom-return'){
      await tab.bringToFront();
      await tab.waitForTimeout(500);
      await p.bringToFront();
    }
    await p.waitForTimeout(1900);
    const automatic=brief(await state()),visible=await observe();
    await p.evaluate(()=>api.checkFreshness());
    await p.waitForTimeout(1100);
    const manual=brief(await state());
    const fresh=await refresh();
    const row={mode,shown,before,swap,visible,automatic,manual,fresh};
    out.changes.push(row);
    console.log(mode,visible,automatic.display,manual.display,fresh.prices.map(x=>x[0]));
    save('display',out);
 }
 out.events=await check();
 save('display',out);
}finally{await env.close();}
