import {CASES} from './cases.mjs'
import {launch,openFixture,collect} from './lib/browser.mjs'
import {loadCollector,loadAnalyzer,analyzeSnapshot} from './lib/candidate.mjs'
import {evaluate} from './lib/evaluate.mjs'
import assert from 'node:assert/strict'
import {test,after} from 'node:test'
const b=await launch(),c=await loadCollector("git:5007156"),a=await loadAnalyzer(".")
after(()=>b.close())
async function capture(html,collector=c,v="desktop"){
 const o=await openFixture(b,v,html,"/osobni/test")
 try{return await collect(o.page,collector.script)}finally{await o.context.close()}
}
const run=s=>analyzeSnapshot(a,s)
const sample=id=>CASES.find(x=>x.page===id)
const amounts=s=>run(s).results.filter(x=>x.ruleId==="OFFER.AMOUNT")
for(const id of ["n1-running-counter","n2-before-wrapper-25","n2-increment-list-110","n3-brand-prefix-210","n6-optional-199","n10-contradiction","n5-family-alias-changed","n5-subheading-name","n7-future-price-table","n8-open-panel-below-fold","n4-valid-for-249","n9-unit-price-changed"]){
 test(id,async()=>{
 const item=sample(id),s=await capture(item.html)
 for(const x of evaluate(item,"offline",s,run(s)).rows)
 assert.equal(x.outcome,x.expected==="uncertain"?"justifiedUnknown":"correct",x.id)
 })
}
test("a counter can pass through the declared value",async()=>{
 const s=await capture(sample("n1-running-counter").html.replace(">58<",">110<"))
 assert.equal(run(s).results.find(r=>r.ruleId==="PROPERTY.MATCH").status,"UNKNOWN")
})
test("version and range with masked context",async()=>{
 const s=await capture('<div class="d3-tariff"><h3>Komfort</h3><h4>Podmínky platby</h4><p>od 200 do 400 Kč</p><p>test@example.com</p></div>',await loadCollector("git:45f0251"))
 assert.equal(s.priceSources[0].kind,"range")
 assert.equal(s.priceSources[0].offer.nameStatus,"unknown")
 assert.equal(run(s).collectorVersion,"1.1.3")
 assert.ok(run(s).results.length)
 assert.ok(!JSON.stringify(run(s)).includes("test@example.com"))
 assert.ok(!amounts(s).some(x=>x.status==="PASS"))
 assert.equal(run({...s,version:"9.9.9"}).results.length,0)
})
test("future table cannot establish current discrepancy",async()=>{
 const s=await capture(sample("n7-future-price-table").html.replaceAll("2099","2027"))
 const at=time=>amounts({...s,time}).find(x=>x.offerId)
 assert.equal(at("2027-01-31T22:59:59Z").status,"UNKNOWN")
 assert.equal(at("2027-01-31T23:00:00Z").status,"FAIL")
})
test("missing price owner invalidates the dependent group",async()=>{
 const s=await capture(sample("control-campaign").html)
 s.priceSources[0].offer.cardId="nonexistent"
 assert.ok(run(s).diagnostics.some(d=>d.code==="INVALID_PRICE_REFERENCE"))
 assert.ok(!amounts(s).some(x=>x.status==="PASS"))
})
