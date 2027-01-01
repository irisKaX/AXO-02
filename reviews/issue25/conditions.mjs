// Orthogonal factors that can change the identity of a price. The expected side is fixed before collection.
import { resolve } from 'node:path';
export const D=resolve(process.argv[2]);
const seed=D+'/rb/reviews/issue19/';
export const {plan,documentFor,ld,off,faq}=await import(seed+'matrix.mjs');
export const p=619, name='Jantar';
const isic='Pouze pro držitele průkazu ISIC.', direct='Cena platí při úhradě inkasem.';
const age=(word,n=26)=>'Nabídka pouze pro zákazníky '+word+' '+n+' let.';
const code=t=>'Cena platí jen se slevovým kódem '+t+'.';
export const pairs=[
  ['open','','',true],
  ['isic',isic,isic,true],
  ['same-age',age('do'),age('do'),true],
  ['same-code',code('PRAMENJARO'),code('PRAMENJARO'),true],
  ['age-order',age('do'),age('od'),false],
  ['age-order-back',age('od'),age('do'),false],
  ['age-number',age('do',23),age('do',29),false],
  ['other-code',code('PRAMENJARO'),code('PRAMENZIMA'),false],
  ['short-code',code('AB'),code('CD'),false],
  ['opposite',isic,'Tato cena neplatí pro držitele průkazu ISIC.',false],
  ['different-second-on-card',isic+' '+direct,isic,false],
  ['different-second-on-claim',isic,isic+' '+direct,false],
  ['extra-early',direct+' '+isic,isic,false],
  ['both-two',isic+' '+direct,isic+' '+direct,true],
  ['joint-or','Pouze pro držitele průkazu ISIC a předplatitele.','Pouze pro držitele průkazu ISIC nebo předplatitele.',false],
  ['positive-neutral','Neomezené volání a SMS.','',true],
  ['card-only',direct,'',false],
  ['claim-only','',direct,false],
];
const stamp='2027-05-04T10:00:00.000Z';
function card(text,format) {
 const base=plan(p,name);
 const row = format==='split'? '<p>'+text.split(' ').map(w=>'<span>'+w+'</span>').join(' ')+'</p>':'<p>'+text+'</p>';
 return format==='label'?base.replace('s DPH','s DPH'+(text?'. '+text:'')):base.replace('</article>',(text?row:'')+'</article>');
}
export function generate(){
 const items=[];
 for(const q of [619,641]){
   const add=(id,body,head,compare,source='structured',times=null)=>{
     const answer = compare ? q===p?'PASS':'FAIL':'NONE';
     items.push({id,p,q,source,html:documentFor(body,head),tests:times??[{time:stamp,want:answer}]});
   };
   for(const [id,left,right,same] of pairs){
     const data=ld([off(q,right?{description:right}:{})],name);
     for(const f of ['below','label','split'])add(id+'-'+f,card(left,f),data,same);
     for(const open of [false,true]){
       const answer='<p>'+name+' – '+q+' Kč měsíčně.</p>'+(right?'<p>'+right+'</p>':'');
       add(id+(open?'-expanded':'-folded'),card(left,'below')+faq(answer,open),'',same,'faq');
     }
   }
   for (const [id,validFrom,validThrough,a,b,inclusive] of [
     ['summer-day','2027-03-28','2027-03-28','2027-03-27T23:00:00Z','2027-03-28T22:00:00Z',false],
     ['winter-day','2027-10-31','2027-10-31','2027-10-30T22:00:00Z','2027-10-31T23:00:00Z',false],
     ['precise','2027-06-02T18:14:00+02:00','2027-06-02T18:15:00+02:00','2027-06-02T16:14:00Z','2027-06-02T16:15:00Z',true],
   ]) {
     const events=[];
     for (const edge of [Date.parse(a),Date.parse(b)]) for (const delta of [-1,0,1]){
       const now=edge+delta;
       const active=now>=Date.parse(a)&&now<Date.parse(b)+Number(inclusive);
       events.push({time:new Date(now).toISOString(),want:active?(q===p?'PASS':'FAIL'):'NONE',
         change:now<Date.parse(a)?Date.parse(a):active?Date.parse(b)+Number(inclusive):null});
     }
     add(id,plan(p,name),ld([off(q,{validFrom,validThrough})],name),true,'structured',events);
   }
 }
 return items;
}
