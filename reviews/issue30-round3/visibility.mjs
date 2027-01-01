// Real CDP tabs. Re-enter twice, try without the detail, re-enter during a timeout, use
// a positive control for each case. Observe visibility events as well as animation frames.
import assert from 'node:assert/strict';
import {pause,save} from './chrome.mjs';
export async function extra({report,open,cmd,wait,activate,edit}){
 for(const [name,delay,twice,detail] of [['quick',910,false,false],['twice',1850,true,true],['timeout',4550,true,false]]){
  for(const changed of [true,false]){
   const mode=name+(changed?'-change':'-same');
   const {panel,src,a,b}=await open(mode);
   const row={mode,changed,delay,twice,detail};report.rows.push(row);
   await panel(()=>document.querySelector('#scan-action').click());
   const ready=()=>wait(()=>panel(()=>document.querySelector('#board').dataset.phase==='ready'));
   await ready();
   await panel(()=>document.querySelector('#scan-action').click());
   await ready();
   if(detail)await panel(()=>document.querySelector('[data-card=prices]').click());
   await pause(650);
   row.initial=await panel(()=>{
    window.obs=[];window.halt=false;
    const take=label=>{
     const d=document.querySelector('#board').dataset;
     const c=document.querySelector('[data-card=prices]');
     const f=document.querySelector('#detail');
     const verdict=/Stejná částka i v jiném zdroji:\s*1/.test(c?.innerText);
     const old=f&&!f.hidden&&(/Stejná částka/i.test(f.innerText)||f.querySelector('.pair')!==null);
     const item=[Date.now(),label,document.visibilityState,d.phase,d.display,+d.request,verdict,!!old];
     obs.push(item);return item;
    };
    document.addEventListener('visibilitychange',()=>take('event'));
    const tick=()=>{if(!halt){take('frame');requestAnimationFrame(tick);}};tick();
    return take('initial').slice(2);
   });
   assert(row.initial[0]==='visible'&&row.initial[4]&&(!detail||row.initial[5]));
   const switchTo=async(target,visibility)=>{
    await activate(target);await wait(()=>panel(want=>document.visibilityState===want,visibility));
   };
   await switchTo(a,'hidden');await pause(170);
   const action=await src(edit,{changed,delay});
   row.same=action.same;row.visible=action.visible;
   await pause(40);await switchTo(b,'visible');
   if(twice){await pause(160);await switchTo(a,'hidden');await pause(130);await switchTo(b,'visible');}
   await pause(delay+1800);
   row.busy=await src(t=>[busyAt-t,freeAt-t],action.start);
   row.trace=(await panel(()=>{halt=true;return obs;})).map(([t,...r])=>[t-action.start,...r]);
   row.events=row.trace.filter(r=>r[1]==='event').map(x=>x[2]);
   const shown=row.trace.filter(r=>r[0]>=0&&r[2]==='visible');
   row.frames=shown.filter(r=>r[1]==='frame').length;
   row.wrong=shown.filter(r=>(changed||r[0]<row.busy[1])&&(r[6]||r[7])).map(r=>r[0]);
   row.final=shown.at(-1);
   row.ok=row.same&&row.frames>0&&!row.wrong.length&&row.trace.every(r=>r[5]===1)&&
    row.events.join(',')===(twice?'hidden,visible,hidden,visible':'hidden,visible')&&
    (changed?row.final[3]==='old':row.final[3]==='ready'&&row.final[6]&&(!detail||row.final[7]));
   console.log(mode,row.frames,row.wrong.length,row.ok);
   save('visibility',report);
   for(const targetId of [b,a])await cmd('Target.closeTarget',{targetId});
   await pause(200);
  }
 }
 if(report.rows.some(r=>!r.ok))process.exitCode=1;
}
