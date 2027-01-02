// Connect #23 and #25 to the new idle app. A separate observer tests the public Inspector API.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
const D=resolve(process.argv[2]);
export function verifyPackage(){
 const {files,sha256}=JSON.parse(readFileSync(D+'/integrity.json'));
 assert.equal(sha256,'a39a63bbf196282b535eeebb23f3d18035ea4ab63aace3db167216e8d37a2c19');
 for(const [name,sha] of Object.entries(files))
   assert.equal(createHash('sha256').update(readFileSync(D+'/pkg/app/'+name)).digest('hex'),sha);
 return files;
}
export async function trigger(app,tab){
 await tab.bringToFront();
 const began=performance.now();
 const targets=(await app.cdp.send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos.filter(t=>t.url===tab.url());
 assert.equal(targets.length,1);
 const opening=app.context.waitForEvent('page',{timeout:14000});
 await app.cdp.send('Extensions.triggerAction',{id:app.id,targetId:targets[0].targetId});
 const panel=await opening;
 await panel.waitForFunction(()=>document.querySelector('#board')?.dataset.phase==='idle');
 const tabId=Number(new URL(panel.url()).hash.slice(1));
 assert.equal(await panel.evaluate(async id=>(await chrome.tabs.get(id)).url,tabId),tab.url());
 return {panel,tabId,phase:await panel.locator('#board').getAttribute('data-phase'),full:performance.now()-began};
}
