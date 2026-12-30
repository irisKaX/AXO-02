# Reprodukce a měření · 3fed047

Skripty v dokumentaci spouštěné jednotlivě v kořeni kandidáta jako dočasné soubory .mjs s AXO_CHROMIUM. Produkt a existující testy zůstaly beze změn. Pokusy se smyšlenými daty jsou lokální. Živé odečty viz tabulky v [závěru](REVIEW.md).

## explicit

```js
import {card,box,read,page,current,verdicts,browser,data,analyze,decided} from './tests/issue13/lib.mjs'
let rows=[]
for (let view of ['desktop','mobile'])
for(let label of ['měsíčně – cena platí od 01.02.2027 do 31.03.2027','měsíčně – cena platí od 1. 2. 2027 do 31. 3. 2027','měsíčně – cena platí do 30. 9. 2026','měsíčně – cena platí od 1. 2. 2027','měsíčně – cena platí od 1. února 2027','měsíčně – cena platí do 30. září 2026']){
const {snapshot}=await read(page(card(box('273 Kč / měsíc','samostatně s DPH'),'Jantar'),data(['Jantar',274,{},label])),{view})
for(let time of ['2026-09-10','2026-12-30','2027-02-02','2027-04-02']){
const report=analyze(snapshot,time+'T09:00:00Z')
rows.push({view,label,time,kept:JSON.stringify(snapshot.blocks).includes(label),current:current(report),verdicts:verdicts(report),offers:decided(report).map(x=>x.status),summary:report.priceSummary.contradicted})
}}
console.log(JSON.stringify(rows));await browser.close()

```

## probe

```js
import {card,box,read,page,current,verdicts,browser,data,analyze} from './tests/issue13/lib.mjs'
let rows=[]
for (let view of ['desktop','mobile']){
 for(let [description,settings,label] of [['control',{},'běžná cena za měsíc'],['before',{availabilityStarts:'2027-02-01'},'běžná cena za měsíc'],['after',{availabilityEnds:'2026-10-30'},'běžná cena za měsíc'],['future',{validFrom:'2027-02-01'},'běžná cena za měsíc'],['expired',{validThrough:'2026-10-30'},'běžná cena za měsíc'],['name-date',{},'měsíčně od 1. února 2027'],['name-range',{},'měsíčně od 01.02.2027 do 31.03.2027'],['name-end',{},'měsíčně do 30. 9. 2026'],['year',{},'cena za 12 měsíců'],['week',{},'cena za týden'],['day',{},'cena za den'],['tax',{},'cena za měsíc bez DPH'],['annual',{},'cena ročně']]){
 for(const amount of [273,274]){
 const {snapshot,report}=await read(page(card(box('273 Kč / měsíc','samostatně s DPH'),'Jantar'),data(['Jantar',amount,settings,label])),{view,time:'2026-12-30T09:00:00Z'})
 rows.push([description,view,amount,current(report),verdicts(report),Object.keys(settings).every(k=>JSON.stringify(snapshot.blocks).includes(k))])
 }}
}
console.log(JSON.stringify(rows));await browser.close()

```

## edge

```js
import {card,box,read,page,current,verdicts,browser,data,analyze,decided} from './tests/issue13/lib.mjs'
let rows=[]
for (let view of ['desktop','mobile'])
for(let price of ['<del>1 499 Kč</del> 1 199 Kč','<s>499</s><br>349 Kč','<s>499,00 Kč</s> 349,00 Kč','<span style="display:none">999 Kč</span>349 Kč','<span style="visibility:hidden">999 Kč</span>349 Kč','<span style="opacity:0">999 Kč</span>349 Kč','<span style="color:transparent">999 Kč</span>349 Kč','<span style="font-size:0">999 Kč</span>349 Kč','<span style="clip-path:inset(100%)">999 Kč</span>349 Kč','<span style="text-decoration:line-through">499,-</span> 349,- Kč','<s>499 Kč</s> <span>349 Kč</span> / měsíc']){
const {snapshot,report}=await read(page(card(box(price),'Jantar')),{view})
rows.push({view,price,current:current(report),sources:snapshot.priceSources.map(r=>[r.amount,r.visibility?.state,r.visibility?.hidden,r.role])})
}
console.log(JSON.stringify(rows));await browser.close()

```

## independent

```js
import {card,box,read,page,current,verdicts,browser} from './tests/issue13/lib.mjs'
for(const view of ['desktop','mobile']){
 for(const date of ['1. 2. 2027','1. února 2027']){
 const faq='<div class="d3-faq"><div class="d3-faq__question"><button aria-controls="a" aria-expanded="true">Jak se změní ceny Oneplay od '+date+'?</button><div id="a"><table><thead><tr><th>Tarif / balíček</th><th>Stávající cena</th><th>Nová cena od '+date+'</th><th>Cena v O₂ Spolu</th></tr></thead><tbody><tr><td>Komfort</td><td>199 Kč</td><td>249 Kč</td><td>149 Kč</td></tr><tr><td>Extra Zábava</td><td>399 Kč</td><td>449 Kč</td><td>349 Kč</td></tr></tbody></table></div></div></div>'
 const body=card(box("199 Kč"),'Komfort')+card(box("399 Kč"),"Extra Zábava")
 const {report}=await read(page(body+faq),{view})
 console.log(view,date,current(report),verdicts(report))
 }
 for(const body of ['<s>1 399 Kč</s> 1 199 Kč','<del>1 399</del> <b>1 199 Kč</b>','<s>499 Kč</s><strong>349 Kč</strong>']){
 const {report}=await read(page(card(box(body),'NEO+')),{view});console.log(view,body,current(report))
 }
}
await browser.close()

```

## additional

```js
import {card,box,read,page,current,verdicts,browser} from './tests/issue13/lib.mjs'
for(const view of ['desktop','mobile']){
 for(const sentence of ['Heslo je <span>Tajny</span>foxarion','Vaše heslo pro přístup do aplikace je „Foxarion“','Nové heslo bylo změněno na Foxarion','Přihlašovací heslo: <strong>Foxarion</strong>','Použijte prosím heslo Foxarion pro přihlášení.','Vaše dočasné heslo zní: Foxarion','Heslo k Wi-Fi je Foxarion.']){
 const {report,snapshot}=await read(page('<p>'+sentence+'</p>'+card(box('349 Kč'))),{view})
 if(/foxarion/i.test(JSON.stringify([snapshot,report])))console.log('LEAK',view,sentence,Object.keys(snapshot).filter(k=>/foxarion/i.test(JSON.stringify(snapshot[k]))))
 }
}
await browser.close()

```

## Nezávislé časové kontroly

V každé buňce je počet neshod podle priceSummary. Jedna pozorovaná karta 273 Kč a jedna deklarace 274 Kč. Datum v názvu se dochovalo v každém příslušném snímku.

|Název|Pohled|Datum UTC|Cena karty|Verdikt|OFFER.AMOUNT|Souhrn|
|---|---|---|---:|---|---|---:|
| měsíčně od 01.02.2027 do 31.03.2027 | desktop | 2026-09-10 | 273 | FAIL | FAIL | 1 |
| měsíčně od 01.02.2027 do 31.03.2027 | desktop | 2026-12-30 | 273 | FAIL | FAIL | 1 |
| měsíčně od 01.02.2027 do 31.03.2027 | desktop | 2027-02-02 | 273 | FAIL | FAIL | 1 |
| měsíčně od 01.02.2027 do 31.03.2027 | desktop | 2027-04-02 | 273 | FAIL | FAIL | 1 |
| měsíčně od 1. 2. 2027 do 31. 3. 2027 | desktop | 2026-09-10 | 273 | FAIL | FAIL | 1 |
| měsíčně od 1. 2. 2027 do 31. 3. 2027 | desktop | 2026-12-30 | 273 | FAIL | FAIL | 1 |
| měsíčně od 1. 2. 2027 do 31. 3. 2027 | desktop | 2027-02-02 | 273 | FAIL | FAIL | 1 |
| měsíčně od 1. 2. 2027 do 31. 3. 2027 | desktop | 2027-04-02 | 273 | FAIL | FAIL | 1 |
| měsíčně do 30. 9. 2026 | desktop | 2026-09-10 | 273 | FAIL | FAIL | 1 |
| měsíčně do 30. 9. 2026 | desktop | 2026-12-30 | 273 | FAIL | FAIL | 1 |
| měsíčně do 30. 9. 2026 | desktop | 2027-02-02 | 273 | FAIL | FAIL | 1 |
| měsíčně do 30. 9. 2026 | desktop | 2027-04-02 | 273 | FAIL | FAIL | 1 |
| měsíčně od 1. 2. 2027 | desktop | 2026-09-10 | 273 | FAIL | FAIL | 1 |
| měsíčně od 1. 2. 2027 | desktop | 2026-12-30 | 273 | FAIL | FAIL | 1 |
| měsíčně od 1. 2. 2027 | desktop | 2027-02-02 | 273 | FAIL | FAIL | 1 |
| měsíčně od 1. 2. 2027 | desktop | 2027-04-02 | 273 | FAIL | FAIL | 1 |
| měsíčně od 1. února 2027 | desktop | 2026-09-10 | 273 | bez verdiktu | — | 0 |
| měsíčně od 1. února 2027 | desktop | 2026-12-30 | 273 | bez verdiktu | — | 0 |
| měsíčně od 1. února 2027 | desktop | 2027-02-02 | 273 | bez verdiktu | — | 0 |
| měsíčně od 1. února 2027 | desktop | 2027-04-02 | 273 | bez verdiktu | — | 0 |
| měsíčně do 30. září 2026 | desktop | 2026-09-10 | 273 | bez verdiktu | — | 0 |
| měsíčně do 30. září 2026 | desktop | 2026-12-30 | 273 | bez verdiktu | — | 0 |
| měsíčně do 30. září 2026 | desktop | 2027-02-02 | 273 | bez verdiktu | — | 0 |
| měsíčně do 30. září 2026 | desktop | 2027-04-02 | 273 | bez verdiktu | — | 0 |
| měsíčně od 01.02.2027 do 31.03.2027 | mobile | 2026-09-10 | 273 | FAIL | FAIL | 1 |
| měsíčně od 01.02.2027 do 31.03.2027 | mobile | 2026-12-30 | 273 | FAIL | FAIL | 1 |
| měsíčně od 01.02.2027 do 31.03.2027 | mobile | 2027-02-02 | 273 | FAIL | FAIL | 1 |
| měsíčně od 01.02.2027 do 31.03.2027 | mobile | 2027-04-02 | 273 | FAIL | FAIL | 1 |
| měsíčně od 1. 2. 2027 do 31. 3. 2027 | mobile | 2026-09-10 | 273 | FAIL | FAIL | 1 |
| měsíčně od 1. 2. 2027 do 31. 3. 2027 | mobile | 2026-12-30 | 273 | FAIL | FAIL | 1 |
| měsíčně od 1. 2. 2027 do 31. 3. 2027 | mobile | 2027-02-02 | 273 | FAIL | FAIL | 1 |
| měsíčně od 1. 2. 2027 do 31. 3. 2027 | mobile | 2027-04-02 | 273 | FAIL | FAIL | 1 |
| měsíčně do 30. 9. 2026 | mobile | 2026-09-10 | 273 | FAIL | FAIL | 1 |
| měsíčně do 30. 9. 2026 | mobile | 2026-12-30 | 273 | FAIL | FAIL | 1 |
| měsíčně do 30. 9. 2026 | mobile | 2027-02-02 | 273 | FAIL | FAIL | 1 |
| měsíčně do 30. 9. 2026 | mobile | 2027-04-02 | 273 | FAIL | FAIL | 1 |
| měsíčně od 1. 2. 2027 | mobile | 2026-09-10 | 273 | FAIL | FAIL | 1 |
| měsíčně od 1. 2. 2027 | mobile | 2026-12-30 | 273 | FAIL | FAIL | 1 |
| měsíčně od 1. 2. 2027 | mobile | 2027-02-02 | 273 | FAIL | FAIL | 1 |
| měsíčně od 1. 2. 2027 | mobile | 2027-04-02 | 273 | FAIL | FAIL | 1 |
| měsíčně od 1. února 2027 | mobile | 2026-09-10 | 273 | bez verdiktu | — | 0 |
| měsíčně od 1. února 2027 | mobile | 2026-12-30 | 273 | bez verdiktu | — | 0 |
| měsíčně od 1. února 2027 | mobile | 2027-02-02 | 273 | bez verdiktu | — | 0 |
| měsíčně od 1. února 2027 | mobile | 2027-04-02 | 273 | bez verdiktu | — | 0 |
| měsíčně do 30. září 2026 | mobile | 2026-09-10 | 273 | bez verdiktu | — | 0 |
| měsíčně do 30. září 2026 | mobile | 2026-12-30 | 273 | bez verdiktu | — | 0 |
| měsíčně do 30. září 2026 | mobile | 2027-02-02 | 273 | bez verdiktu | — | 0 |
| měsíčně do 30. září 2026 | mobile | 2027-04-02 | 273 | bez verdiktu | — | 0 |
| měsíčně – cena platí od 01.02.2027 do 31.03.2027 | desktop | 2026-09-10 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí od 01.02.2027 do 31.03.2027 | desktop | 2026-12-30 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí od 01.02.2027 do 31.03.2027 | desktop | 2027-02-02 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí od 01.02.2027 do 31.03.2027 | desktop | 2027-04-02 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí od 1. 2. 2027 do 31. 3. 2027 | desktop | 2026-09-10 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí od 1. 2. 2027 do 31. 3. 2027 | desktop | 2026-12-30 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí od 1. 2. 2027 do 31. 3. 2027 | desktop | 2027-02-02 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí od 1. 2. 2027 do 31. 3. 2027 | desktop | 2027-04-02 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí do 30. 9. 2026 | desktop | 2026-09-10 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí do 30. 9. 2026 | desktop | 2026-12-30 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí do 30. 9. 2026 | desktop | 2027-02-02 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí do 30. 9. 2026 | desktop | 2027-04-02 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí od 1. 2. 2027 | desktop | 2026-09-10 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí od 1. 2. 2027 | desktop | 2026-12-30 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí od 1. 2. 2027 | desktop | 2027-02-02 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí od 1. 2. 2027 | desktop | 2027-04-02 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí od 1. února 2027 | desktop | 2026-09-10 | 273 | bez verdiktu | — | 0 |
| měsíčně – cena platí od 1. února 2027 | desktop | 2026-12-30 | 273 | bez verdiktu | — | 0 |
| měsíčně – cena platí od 1. února 2027 | desktop | 2027-02-02 | 273 | bez verdiktu | — | 0 |
| měsíčně – cena platí od 1. února 2027 | desktop | 2027-04-02 | 273 | bez verdiktu | — | 0 |
| měsíčně – cena platí do 30. září 2026 | desktop | 2026-09-10 | 273 | bez verdiktu | — | 0 |
| měsíčně – cena platí do 30. září 2026 | desktop | 2026-12-30 | 273 | bez verdiktu | — | 0 |
| měsíčně – cena platí do 30. září 2026 | desktop | 2027-02-02 | 273 | bez verdiktu | — | 0 |
| měsíčně – cena platí do 30. září 2026 | desktop | 2027-04-02 | 273 | bez verdiktu | — | 0 |
| měsíčně – cena platí od 01.02.2027 do 31.03.2027 | mobile | 2026-09-10 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí od 01.02.2027 do 31.03.2027 | mobile | 2026-12-30 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí od 01.02.2027 do 31.03.2027 | mobile | 2027-02-02 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí od 01.02.2027 do 31.03.2027 | mobile | 2027-04-02 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí od 1. 2. 2027 do 31. 3. 2027 | mobile | 2026-09-10 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí od 1. 2. 2027 do 31. 3. 2027 | mobile | 2026-12-30 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí od 1. 2. 2027 do 31. 3. 2027 | mobile | 2027-02-02 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí od 1. 2. 2027 do 31. 3. 2027 | mobile | 2027-04-02 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí do 30. 9. 2026 | mobile | 2026-09-10 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí do 30. 9. 2026 | mobile | 2026-12-30 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí do 30. 9. 2026 | mobile | 2027-02-02 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí do 30. 9. 2026 | mobile | 2027-04-02 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí od 1. 2. 2027 | mobile | 2026-09-10 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí od 1. 2. 2027 | mobile | 2026-12-30 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí od 1. 2. 2027 | mobile | 2027-02-02 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí od 1. 2. 2027 | mobile | 2027-04-02 | 273 | FAIL | FAIL | 1 |
| měsíčně – cena platí od 1. února 2027 | mobile | 2026-09-10 | 273 | bez verdiktu | — | 0 |
| měsíčně – cena platí od 1. února 2027 | mobile | 2026-12-30 | 273 | bez verdiktu | — | 0 |
| měsíčně – cena platí od 1. února 2027 | mobile | 2027-02-02 | 273 | bez verdiktu | — | 0 |
| měsíčně – cena platí od 1. února 2027 | mobile | 2027-04-02 | 273 | bez verdiktu | — | 0 |
| měsíčně – cena platí do 30. září 2026 | mobile | 2026-09-10 | 273 | bez verdiktu | — | 0 |
| měsíčně – cena platí do 30. září 2026 | mobile | 2026-12-30 | 273 | bez verdiktu | — | 0 |
| měsíčně – cena platí do 30. září 2026 | mobile | 2027-02-02 | 273 | bez verdiktu | — | 0 |
| měsíčně – cena platí do 30. září 2026 | mobile | 2027-04-02 | 273 | bez verdiktu | — | 0 |

## Kontroly platnosti a variant

|Případ|Pohled|Deklarace|Karta|Pozorovaný verdikt|
|---|---|---:|---:|---|
| control | desktop | 273 | 273 | PASS |
| control | desktop | 274 | 273 | FAIL |
| before | desktop | 273 | 273 | PASS |
| before | desktop | 274 | 273 | FAIL |
| after | desktop | 273 | 273 | PASS |
| after | desktop | 274 | 273 | FAIL |
| future | desktop | 273 | 273 | bez verdiktu |
| future | desktop | 274 | 273 | bez verdiktu |
| expired | desktop | 273 | 273 | bez verdiktu |
| expired | desktop | 274 | 273 | bez verdiktu |
| name-date | desktop | 273 | 273 | bez verdiktu |
| name-date | desktop | 274 | 273 | bez verdiktu |
| name-range | desktop | 273 | 273 | PASS |
| name-range | desktop | 274 | 273 | FAIL |
| name-end | desktop | 273 | 273 | PASS |
| name-end | desktop | 274 | 273 | FAIL |
| year | desktop | 273 | 273 | bez verdiktu |
| year | desktop | 274 | 273 | bez verdiktu |
| week | desktop | 273 | 273 | bez verdiktu |
| week | desktop | 274 | 273 | bez verdiktu |
| day | desktop | 273 | 273 | bez verdiktu |
| day | desktop | 274 | 273 | bez verdiktu |
| tax | desktop | 273 | 273 | bez verdiktu |
| tax | desktop | 274 | 273 | bez verdiktu |
| annual | desktop | 273 | 273 | bez verdiktu |
| annual | desktop | 274 | 273 | bez verdiktu |
| control | mobile | 273 | 273 | PASS |
| control | mobile | 274 | 273 | FAIL |
| before | mobile | 273 | 273 | PASS |
| before | mobile | 274 | 273 | FAIL |
| after | mobile | 273 | 273 | PASS |
| after | mobile | 274 | 273 | FAIL |
| future | mobile | 273 | 273 | bez verdiktu |
| future | mobile | 274 | 273 | bez verdiktu |
| expired | mobile | 273 | 273 | bez verdiktu |
| expired | mobile | 274 | 273 | bez verdiktu |
| name-date | mobile | 273 | 273 | bez verdiktu |
| name-date | mobile | 274 | 273 | bez verdiktu |
| name-range | mobile | 273 | 273 | PASS |
| name-range | mobile | 274 | 273 | FAIL |
| name-end | mobile | 273 | 273 | PASS |
| name-end | mobile | 274 | 273 | FAIL |
| year | mobile | 273 | 273 | bez verdiktu |
| year | mobile | 274 | 273 | bez verdiktu |
| week | mobile | 273 | 273 | bez verdiktu |
| week | mobile | 274 | 273 | bez verdiktu |
| day | mobile | 273 | 273 | bez verdiktu |
| day | mobile | 274 | 273 | bez verdiktu |
| tax | mobile | 273 | 273 | bez verdiktu |
| tax | mobile | 274 | 273 | bez verdiktu |
| annual | mobile | 273 | 273 | bez verdiktu |
| annual | mobile | 274 | 273 | bez verdiktu |
