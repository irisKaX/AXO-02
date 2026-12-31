# Nálezy nad PR #18

Posuzovaný strom [237e767](https://github.com/irisKaX/AXO-02/tree/237e7672df1552c5ea138b19d565a223e3c56520). P0 jsem nedoložil. P1 znamená nepravdivý výrok o ceně, nesprávnou dvojici důkazů před editorem nebo neaktuální výsledek vydávaný za aktuální. P2 níže vyžaduje uměle porušenou vazbu či simulovanou událost. P3 omezuje auditovatelnost sady. Příklady jsou vytvořené pro kontrolu a nepopisují obchodní jednání O₂.

Průběžná hlášení jsou v [#19 A](https://github.com/irisKaX/AXO-02/issues/19#issuecomment-8251072694), [S1 a UI1](https://github.com/irisKaX/AXO-02/issues/19#issuecomment-8251177195), [S2](https://github.com/irisKaX/AXO-02/issues/19#issuecomment-8251287894) a v PR [A](https://github.com/irisKaX/AXO-02/pull/18#issuecomment-8251073173), [S1 a UI1](https://github.com/irisKaX/AXO-02/pull/18#issuecomment-8251177661), [S2](https://github.com/irisKaX/AXO-02/pull/18#issuecomment-8251288476).

## P1 A1 · Podmínka nabídky se ztratí při srovnání

**Rozsah a kroky.** Analyzer 1.4.0 i 1.4.1, obě šířky. Na kartě Severka 683 Kč měsíčně, samostatně s DPH. V nabídce za 683 nebo 691 přidat do popisu „Platí jen po zadání slevového kódu.“ Totéž v řádku FAQ za částkou v obou stavech rozbalení. Další dvojice používají „Cena je určena výlučně držitelům průkazu ISIC.“ a „Tato cena není platná pro nákupy na prodejně.“

**Očekávání a dopad.** Bez doložení stejného omezení na kartě neporovnávat. Místo toho 10× falešná shoda a 10× falešný rozdíl. Editor může přehlédnout podmínku slevy nebo opravovat správnou obecnou cenu. Částka na kartě zůstala správná. [Příklady](evidence/examples.json), [řádky](evidence/checks.json) `voucher`, `faq-terms`, `idcard` a `excluded`.

**Příčina a kontrola opravy.** [Rozpoznání omezení](../../src/analyzer/restrictions.js#L7) vyžaduje určité výrazy a předložky. „Jen po“, „výlučně“ i záporné vymezení zde propadnou. [Výběr nabídky](../../src/analyzer/offers.js#L610) pak nemá co porovnat s podmínkami karty. Ukládat spolu s částkou, komu, kdy a za jakých podmínek sazba náleží. Rozpoznaný signál omezení s nevyřešeným rozsahem musí srovnání zastavit. Zachovat pozitivní kontroly `same-condition`, `direct`, `gift` a výslovné omezení `port`. Zopakovat i celou #15, zejména případy vedlejšího benefitu.

## P1 A2 · Popřená platnost se vyloží jako začátek

**Rozsah a kroky.** Obě verze, obě šířky. Stejná karta a dvojice částek. Doplnit „Od 14. 7. 2027 nebude tato cena platná.“ Číst 14. 7. ve 12 hodin v Praze. V [řádcích](evidence/checks.json) `futureNegative` se porovnává. Výsledkem jsou další dvě falešné shody a dvě falešné neshody s cenou, jejíž platnost byla výslovně popřena.

**Příčina a kontrola opravy.** [stated-validity.js](../../src/analyzer/stated-validity.js#L147) používá pro text za datem výraz `ended`. Mezi „nebude“ a „platná“ připouští nejvýše jedno slovo, „tato cena“ má dvě. [Směr omezení](../../src/analyzer/stated-validity.js#L260) pak vyjde opačně. Určit předmět a polaritu celé cenové věty před uložením období. Při neurčité polaritě ponechat NEOVĚŘENO. Vedle `futureNegative` ověřit `denied`, platnou kladnou větu a okamžiky okolo obou mezí. Nevydávat cenu za aktuální ani v okamžiku vyloučení.

## P1 S1 · Hlídané údaje nepokrývají vstupy sběru

**Rozsah a kroky.** Složka i původní ZIP, nový Inspector. Po načtení karty se strukturovanou cenou 691 v `<script type="application/ld+json; charset=UTF-8">` přepsat pouze deklaraci na 735. Čekat 1 450 ms, vyžádat kontrolu aktuálnosti a až poté nový sběr. [Složka](evidence/native-source.json) a [ZIP](evidence/native-zip.json), pole `watch`, zkouška `ld-charset`. Obě kontroly ukazují `done/current`. Nový sběr už vrátí 735. Stejná změna bez parametru vede k `stale/outdated`.

**Očekávání a dopad.** Editor musí vidět, že údaj 691 už není ověřen vůči dnešnímu dokumentu. Obdobně se nezachytí výměna `aria-label` u odkazu bez textu ani odstranění `role=button`, které změní počet akcí ze dvou na jednu. Také textový údaj 09:17 → 13:43 ve větě o platnosti zůstane bez reakce. V tomto posledním případě jde o výslovně nastavený text DOM, zkouška nedokládá změnu konkrétního výroku Analyzeru.

**Příčina a kontrola opravy.** [Collector](../../src/collector/dom.js#L724) přijímá i parametr MIME, [hlídač](../../src/inspector/watch.js#L49) testuje přesnou hodnotu. Nezahrnuje všechny přístupné štítky a role. [Normalizace](../../src/inspector/watch.js#L14) navíc nahradí všechny časy stejně jako odpočty. Sdílet definici sledovaných polí s Collectorem, automatický čas odfiltrovat pouze s doloženou rolí odpočtu. U každé položky `watch` vyžadovat zrušení `current` a po obnově správný nový údaj. Zachovat K05 pro nevýznamnou změnu.

## P1 S2 · I u běžné editace zůstane předchozí výsledek potvrzený

**Rozsah a kroky.** [Měření](perf.mjs) v původním ZIPu. Po obnově na Alfě ihned zvýšit 317 na 318 ve stejném uzlu. Čas se odečítá od zápisu v dokumentu po změnu atributu panelu. Ve dvou pokusech po potvrzení je nejbližší čtení stále `current` a starý výsledek ztrácí potvrzení až za 961,8 a 974,2 ms. Po 1 250 ms klidu stačilo 11,7 ms. [První záznam](evidence/delay.json) a [celé měření](evidence/perf.json). Editor může mezitím převzít právě zneplatněný údaj.

**Příčina a kontrola opravy.** [Plánování kontroly](../../src/inspector/watch.js#L113) čeká od předchozího čtení alespoň sekundu nebo 20násobek jeho trvání. Panel mezitím nedostává signál o nejistotě. Při relevantní mutaci okamžitě odeslat zneplatnění s identitou čtení, dražší přepočet lze sloučit. Testovat po 0, 100, 450 i 1 250 ms, i na velké stránce. Po doručení informace o změně nesmí následovat žádný další `current` bez ověření. Rozlišit latenci zprávy mezi procesy od záměrného čekání celé sekundy.

## P1 UI1 · Rozpor se ukáže u shodných částek

**Rozsah a kroky.** Obě instalace. Karta i JSON-LD za 683 Kč, nezávislá současná FAQ 691. [Scénář](native.mjs) a pole `mixed` v [ZIPu](evidence/native-zip.json). Výsledek `r21` je shoda s daty a `r28` rozdíl s FAQ. V panelu je „na stránce 683, v datech 683 → mismatch“. Editor vidí nesprávnou deklaraci a nepozná zdroj rozporu. Samostatná neshoda 683 proti 691 v JSON-LD projde celou cestou správně včetně rozdílu +8.

**Příčina a kontrola opravy.** [Testovací panel](../../extension-core/ui.js#L71) přiřadí souhrnný verdikt prvnímu porovnání. Vztah k rozhodujícímu údaji zachovat výběrem přes `resultId` nebo ukázat jednotlivá porovnání s jejich vlastním stavem. Ověřit oba směry rozdílu, pořadí zdrojů, shodu obou i nenalezený protějšek. Jde o chybu zobrazení v kandidátovi. Jádro v tomto případě správně předalo oba výsledky.

## P2 I1 · Při vnitřní záměně projdou i odporující si vazby

**Rozsah a kroky.** Pouze [izolovaná injekce chyb](contract.mjs), [výsledky](evidence/contract.json) v `checks`. V kopii skutečného reportu z `fixture.json` ponechat identitu, přepsat částku první ceny druhou nebo přiřadit výsledek druhé ceny. Projde „317 Kč“ s částkou 562, porovnání FAIL spojené s nálezem PASS i cizí existující uzel důkazu. Přijme se též neexistující `offerId`, duplicitní ID nálezu, cizí odkaz sekce a po vynechání `links` úplné pokrytí nulou. Výstupní formát 9.0 se odmítne, změna samotné verze Analyzeru při formátu 1.0 projde. Pro přejímku je proto nutná i kontrola očekávané verze.

**Dopad, příčina a kontrola opravy.** [pair](../../src/inspector/model.js#L44) ověřuje identitu a existenci části klíčů. Význam vztahu ani jedinečnost všech klíčů takto nezaručí. Budoucí chyba producenta může uživateli spojit doklad s jinou cenou. V běžném toku toto poškození nebylo pozorováno. Při sestavení modelu ověřit vazbu vlastník–uzel–výsledek, shodu hodnot a stavů, neznámou kolekci odlišit od prázdné. Vadná spojení odmítnout nebo znepřístupnit. Opakovat všechny mutace, ponechat 12 platných ukázek a pozitivní živé stavy.

## P2 S3 · Opožděné potvrzení může přebít ztrátu oprávnění

**Rozsah a kroky.** [Simulace API](contract.mjs) s reálným `createInspector`. Po úspěchu vyvolat odebrání oprávnění, odmítnout čtení dokumentu a na stávajícím portu dodat opožděné `same`. V [záznamu](evidence/contract.json) `simulated` je přechod `unconfirmed → current`. Obnova potom správně vrátí `PERMISSION_REQUIRED` bez dat. V běžném Chrome prošly K08 a K15. Doručení této konkrétní posloupnosti samotným Chromem nebylo prokázáno.

**Dopad, příčina a kontrola opravy.** [Odebrání oprávnění](../../src/inspector/index.js#L267) zpochybní aktuálnost, ale [posluchač](../../src/inspector/index.js#L113) může opět potvrdit výsledek bez nové kontroly přístupu. Zneplatnit port nebo jeho generaci do nového ověření oprávnění. Opakovat s opožděným potvrzením, přístup obnovit skutečnou akcí. Historická hlavička `source` bez `data` po zavření je [součást kontraktu](../../interface/README.md#L89).

## P3 T1 · Třetí úpravu důvodu nelze přiřadit

[Dokumentace](../../ANALYZER-1.4.1.md#L20) zmiňuje dvě změny očekávání a další upřesnění důvodu. V [historii sady](https://github.com/irisKaX/AXO-02/compare/6a4a873...8daf9a5) jsou pouze dvě nahrazené původní testovací řádky. Chybí identifikovatelná třetí změna s dvojicí původní a nový důvod. Výrok `OPEN` přijímá tři různé stavy, `UNKNOWN` slučuje více příčin. Ověření konkrétního vysvětlení pro editora tak nelze z průchodu odvodit. Uvést případ a původní i nový `reasonCode` a ověřovat jej přímo. [Opakování původní sady](TESTS.md) odlišuje změnu chování od úprav testů.
