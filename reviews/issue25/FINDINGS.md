# Nálezy a rozhodnutí o správnosti

Hodnocen je výhradně původní základní ZIP na [7f18ae3](https://github.com/irisKaX/AXO-02/tree/7f18ae3e903e7c05e6858a29149a280fc81355d0). P1 označuje riziko přesvědčivého chybného rozhodnutí, P2 úzce vymezenou chybu. Počty pocházejí z cílených, často vzájemně příbuzných případů. Nelze z nich odhadnout podíl chybných cen na celém webu. **Tři P1, jedna P2.** V měřeném rozsahu jsem nezjistil P0 ani samostatnou P3.

## P1 · Jiná podmínka se posoudí jako stejná

Vytvořit tarif Jantar 619 Kč měsíčně samostatně s DPH. Pod cenu dát „Nabídka pouze pro zákazníky **do** 26 let.“ Do popisu stejného produktu v Offer dát „Nabídka pouze pro zákazníky **od** 26 let.“ Při deklaraci 619 se vrátí `match`, při 641 `mismatch` s rozdílem +22 Kč. Rozdílná cílová skupina nedokládá shodu ani rozpor. Očekávám zachovanou viditelnou cenu a důvod, proč nelze vynést výrok. Stejnou chybu vyvolá opačný směr. Nepomůže přesun do popisku, rozdělení slov do spanů ani složené či otevřené FAQ.

| Rozdíl mezi kartou a protistranou | Falešné shody | Falešné neshody |
|---|---:|---:|
| Směr hranice do / od, obě orientace | 20 | 20 |
| Kódy PRAMENJARO / PRAMENZIMA, AB / CD | 20 | 20 |
| Průkaz ISIC **a** předplatné oproti **nebo** | 10 | 10 |
| V popisu navíc podmínka úhrady inkasem po větě o ISIC | 6 | 6 |
| **Součet** | **56** | **56** |

V nové sadě je **320/432 správných cenových rozhodnutí**, z nich 80 shod, 80 oprávněných neshod a 160 správně bez výroku. Zbytek tvoří výhradně 112 neoprávněných výroků. Ani jedna sledovaná viditelná cena nezmizela. Kontroly číselných párů, odkazů na obě strany, počtu rozhodnutí a projekce do modelu nenašly technickou chybu. I přes existující důkaz k oběma částkám jde o významově jinou nabídku. V původním ZIPu potvrzeno na 16 vybraných případech, z toho 12 chybných a 4 správné kontroly. Jde o výběr z matice, výsledky se nesčítají.

**Příčina.** [restrictions.js](https://github.com/irisKaX/AXO-02/blob/7f18ae3e903e7c05e6858a29149a280fc81355d0/src/analyzer/restrictions.js#L113-L138) vyřazuje krátká slova bez číslic a z delších ponechává šest znaků. `says` porovnává přítomnost zbylých částí. Mizí směr, celé krátké kódy, rozlišení delších kódů i vztahy mezi pojmy. Rozpoznání záporu neřeší logický vztah. [První nalezené omezení](https://github.com/irisKaX/AXO-02/blob/7f18ae3e903e7c05e6858a29149a280fc81355d0/src/analyzer/restrictions.js#L80-L87) a [výběr přes find](https://github.com/irisKaX/AXO-02/blob/7f18ae3e903e7c05e6858a29149a280fc81355d0/src/analyzer/offers.js#L612-L618) mohou ztratit další část podmínky.

**Doporučení.** Před porovnáním vyžadovat obousměrnou ekvivalenci všech relevantních podmínek. Zachovat přesné kódy, meze, zápor, spojky a rozsah každé věty. Nerozpoznanou část přenést jako důvod nejistoty. Samostatně měřit, zda při potlačení falešných výroků zůstaly správné shody i rozpory. Zablokovat automatické závěry i skóre odvozené z těchto výroků.

[Ohlášeno ihned](https://github.com/irisKaX/AXO-02/issues/25#issuecomment-8279722377) · [vstupy a očekávání](conditions.mjs) · [432 rozhodnutí](evidence/prices25.json) · [skutečné rozšíření](evidence/display-b-zip.json)

## P1 · Viditelná cena se změnila, shoda zůstává aktuální

Dvě sekce stejného tarifu za 619 a 641, data uvádějí 619. Při skenu má druhá sekce průhlednost nula. Do prázdného stylopisu přidat obě pravidla.

```js
sheet.insertRule('#one {opacity:0}', 0)
sheet.insertRule('#two {opacity:1}', 1)
```

Chrome nyní při ověřování viditelnosti včetně průhlednosti hlásí pouze cenu 641. Po 1,9 s i v dalším běhu po 2 s zůstává `done/current` s částkou 619. Očekávám stažení potvrzení, stejně jako při záměně přes třídu, atribut nebo text stylu. Tyto tři varianty prošly, pouhá změna barvy správně nic nezneplatnila. V obou pokusech s CSSOM byla nutná další kontrola. Jeden zahrnoval aktivaci zdroje a návrat, bez záznamu události visibilitychange z něj nelze odvodit, zda se skutečně změnila viditelnost panelu.

**Důvod.** [Hlídač](https://github.com/irisKaX/AXO-02/blob/7f18ae3e903e7c05e6858a29149a280fc81355d0/src/inspector/watch.js#L192-L277) porovnává i viditelnost, ale zápis do CSSOM nemusí vyvolat DOM mutaci, změnu rozměrů ani konec animace. Kontrolní přepočet následně změnu pozná. [checkFreshness](https://github.com/irisKaX/AXO-02/blob/7f18ae3e903e7c05e6858a29149a280fc81355d0/src/inspector/index.js#L379-L383) s otevřeným portem jen odesílá zprávu. V [samostatném klientu](evidence/freshness-b-zip.json) i po await trvá pořadí 4 s cenou 619, následuje 5 s `stale/outdated`, po novém skenu 9 se 641. Pokud se stav nezmění, [nemusí se zveřejnit nové pořadí](https://github.com/irisKaX/AXO-02/blob/7f18ae3e903e7c05e6858a29149a280fc81355d0/src/inspector/index.js#L90-L98).

**Doporučení.** Před opětovným potvrzením výsledku vyžadovat odpověď vázanou na požadavek, dokument a výsledek, včetně odpovědi beze změny a vypršení limitu. Doba čekání má odebrat jistotu. Při dlouhém zobrazení omezit stáří potvrzení a ověřovat vykreslení cen i bez DOM události, s měřením nákladů na velkých stránkách. Prozatím zobrazovat čas skenu s možností nové obnovy.

[Ohlášeno](https://github.com/irisKaX/AXO-02/issues/25#issuecomment-8279761104) · [šest změn stylů](display.mjs) · [časování kontroly](freshness.mjs) · [běžná změna 827 → 854 → 827 již prochází](evidence/sessions-b-zip.json)

## P1 · Neexistující datum dává zelené ALLOWED

`unavailable_after: 2099-02-29T08:00:00Z`, podruhé 31. dubna 2099. Nejprve meta robots a odpověď HTTP 200 bez dalšího omezení, poté meta index a totéž chybné datum v X-Robots-Tag. Očekávám `invalid` a oranžové `UNCLEAR_RULE`. Ve všech čtyřech případech přišlo `valid` a zelené `ALLOWED`. Výsledný termín je 1. března nebo 1. května. Ze čtrnácti kombinací desítka správně včetně platného přestupného dne, nečitelného textu, dvou polí, zákazu i přednosti uplynulé platnosti. Samostatně prošel souběh hlaviček.

**Důvod a náprava.** [seo.js](https://github.com/irisKaX/AXO-02/blob/7f18ae3e903e7c05e6858a29149a280fc81355d0/src/inspector/seo.js#L14-L31) ověřuje tvar a předává datum `Date.parse`. Ten přetečení dne normalizuje. Ověřit kalendář i čas před převodem, včetně přestupných roků a časového posunu. Nečitelné potenciální omezení nesmí být zelené. Rozlišovat deklaraci v HTML, stanovisko samostatné odpovědi a skutečnou indexaci.

[Ohlášeno](https://github.com/irisKaX/AXO-02/issues/25#issuecomment-8279834717) · [test](headers.mjs) · [jednotlivá pravidla a výsledky](evidence/headers-b-zip.json)

## P2 · Přesný konec validThrough bez dalšího termínu

U časové hodnoty `2027-06-02T18:15:00+02:00` je poslední milisekunda včetně platná. V ní výrok odpovídá očekávání, o 1 ms později už porovnání neplatí. Při sběru **přesně na konci** ale `scope.nextMoment` zůstane null místo další milisekundy. Čtyři výskyty v [matici](evidence/prices25.json) mají `alarmMiss=true`, dva rozměry a obě částky. Nejde o další čtyři špatná cenová rozhodnutí. Dokládám řízený čas Analyzeru. Pravděpodobnost přesného zásahu při běžném kliknutí neměřím.

[dates.js](https://github.com/irisKaX/AXO-02/blob/7f18ae3e903e7c05e6858a29149a280fc81355d0/src/analyzer/dates.js#L16-L25) vynechá všechny okamžiky rovné času snímku. Vést zvlášť vlastní čas snímku a hranice platnosti, konec včetně plánovat i při rovnosti. Všech 72 časových porovnání včetně 23hodinového a 25hodinového dne je správně podle okamžiku sběru. [Reálná změna platnosti bez mutace](evidence/period-b-zip.json) při startu přibližně 15 sekund před koncem fungovala. Při první pozdější kontrole za 2,03 s byl výsledek zastaralý, po obnově 827 zůstalo a vztah byl neověřený. Toto pozorování není přesná latence alarmu.

## Posuny během přejímky, oddělené od verdiktu

- [#18 · 0829c9d](https://github.com/irisKaX/AXO-02/commit/0829c9dff9d008b8d97cbf8dc9a950ce8fc863fc) pouze zdroje. [Další sloupec next](evidence/spot/prices.json) má 214/214, 258/258 podle průniku a 8/8. [Nová matice](evidence/spot/prices25.json) již dává 432/432 správných výroků a [Oneplay](evidence/spot/oneplay.json) 48/48. P2 u čtyř alarmů přetrvává, proto návratový kód 1.
- [#21 · e5afad2](https://github.com/irisKaX/AXO-02/commit/e5afad22734fa93624b0d99e814f9cdbf8be76a6) samostatná složka extension-core s označením 1.3.4-test.1. [14/14 odpovědí a souběh](evidence/spot/headers-b-source.json) v Chromu. Neexistující datum je nyní nejasné.
- [Příkazy](spot.sh) · [návratové kódy](evidence/spot/exit.json). Tyto dvě revize jsem nespojoval. Testy neposuzují nový společný ZIP ani UI. Před nasazením zopakovat přejímku na jednom přesně určeném balíčku včetně hlídání vykreslení.
