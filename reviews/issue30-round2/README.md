# AXO · Druhá nezávislá přejímka fáze 2 · 1. 1. 2027

**FAIL. Fázi 2 ponechat otevřenou, tento ZIP nepředávat k praktickému převzetí.** Čtyři původní reprodukce P1 prošly, ale při obměnách jsem přímo v rozhraní prokázal tři blokující chyby. Detail Metadata odhalí označený přihlašovací kód. V Cenách může hlavní tarifka zmizet nebo se z částky v podmínce stát další cena. I při správném počtu cen může být nepravdivý důvod, proč porovnání chybí.

[Zadání #30](https://github.com/irisKaX/AXO-02/issues/30) · [Nové předání #29](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8285473876) · [První kolo](https://github.com/irisKaX/AXO-02/blob/016a732823bb37d891da1cc08bb782844b8137c8/reviews/issue30/README.md) · [Reprodukce a systémová opatření](FINDINGS.md) · [Živé stránky](FIELD.md) · [Příkazy](METHOD.md)

## Jediný posuzovaný balíček

| Údaj | Výsledek |
|---|---|
| Původní soubor | [AXO-1.5.1-test.1.zip](https://github.com/irisKaX/AXO-02/blob/cbabbc254876b3d01b5e75a7d554fdd0c80723c8/AXO-1.5.1-test.1.zip), 881 665 B, gitový objekt `cb52223c2fa75c898c3a3b6a0fbc43a43cb22771` |
| SHA-256 | `7962d6875dd087e7b29fd143e463e43f02552396a286678e61509343c24eb981` |
| Zdroj | [PR #31](https://github.com/irisKaX/AXO-02/pull/31), commit `cbabbc254876b3d01b5e75a7d554fdd0c80723c8`, Collector 1.1.7, Analyzer 1.4.6, rozhraní 1.1, UI 1.5.1-test.1 |
| Integrita | Staženo před sestavením. SHA-256 shodné s předáním, kontrolním souborem, obsahem gitu i čistě znovu vytvořeným ZIPem. Binárně totožný archiv, [29/29 položek](evidence/integrity.json) i rozbalená složka bez rozdílu. |

**Z** znamená spuštěný původní ZIP v Google Chrome. **S** jsou zdroje, jejich sestavení a technické testy. **Kombinace** používá sběr z originálního ZIPu s Analyzerem a modelem ze zdrojů stejného commitu. Živý web je výslovně označen. Ostatní vstupy jsou řízené nebo uložené. Dopady cenových P1 a nepravdivé vysvětlení jsem potvrdil i v Z. Testovací sady se překrývají, neuvádím zavádějící celkový součet.

## Opravy od prvního kola

| Co má platit | 1.5.0-test.1 | Naměřeno v 1.5.1-test.1 | Důkaz a závěr |
|---|---|---|---|
| Stejná ochrana titulku před skenem i po něm Z | „Heslo je …“ bylo čitelné | 6/6 kroků bez původní hodnoty. 9/9 dalších kontrol zachovalo cenu. Přepnutí zdroje a běžné titulky v pořádku. V nové sadě je přihlašovací kód v detailu čitelný 3/3 a únik má i dvě další formulace. | [Původní](evidence/privacy30.json) · [varianty](evidence/titles.json) · [přímé potvrzení](evidence/otp.json). **FAIL P1** |
| Rozdílné kódy nesmějí vytvořit jistý výrok, stejné se dál porovnají | 14 falešných shod a 14 rozporů, dalších 8 a 8 u děleného textu | 0 + 0 v každé sadě. Pevných 152/152 proti 116/152. Dělený text 32/32 proti 16/32. Podmínka se dvěma kupóny uvnitř boxu skryje 647 v 48 nových případech. | [Srovnání](evidence/comparison.json) · [skutečné UI](evidence/extra-ui.json). **PASS původní identita, FAIL P1 úplnost** |
| Jen 583 Kč, žádná cena 900 Kč v label-two | 8 nadbytečných částek, 4 rozhodnutí se ztratila | 8/8 jen 583, žádná ztráta, správné shody i rozpory. Po kódu končícím číslicí přibyde 945 Kč z podmínky ve 32 nových případech. | [Původní matice](evidence/new-prices.json) · [přímý odečet](evidence/editor.json) · [nová](evidence/novel.json). **FAIL P1 pro obecné pravidlo** |
| Ani při čekání nesmí být vidět stará shoda Z | Při Zobrazit 6/3/5 vzorků, při návratu 85/84 | 0/0/0 a 0/0. Zdroj po změně CSSOM zobrazuje 591 místo 537. Zůstává jediný požadavek. Nezměněná stránka získá shodu zpět až po potvrzení. | [Zobrazit](evidence/return.json) · [skutečný návrat](evidence/background.json) · [dalších 6/6](evidence/visibility.json). **PASS** |
| U11 a U21 mají fungovat opakovaně Z | Selhání přístupu u U11 a nestabilní příprava termínu U21 | U11 i U21 prošly 10/10 při souběhu. U21 po skenu zbývalo 3 481–6 909 ms, zneplatnění 146–2 647 ms po termínu. | [Samostatné U11](evidence/u11.json) · [síť](evidence/u11-net-diag.json) · [10 běhů](evidence/repeat.json). **PASS v měřených podmínkách** |
| Klávesnice má pokračovat na Zobrazit Z | Z Plochy ke Skenovat 19× Tab, po skenu k Zobrazit 33× | 19 a **0**. Po dokončení stačí Enter. Escape vrátí fokus na kartu, U30 potvrzuje zachování mezitím přemístěného fokusu. | [Klávesnice](evidence/editor.json) · [U30](evidence/original.json). **PASS oprava**, P3 delší první cesta zůstává |

## Další kontroly

| Oblast | Očekávání | Měření a výsledek |
|---|---|---|
| Původ a main S | Všechny větve začleněny, žádná ztráta aktuálních změn | **PASS.** [Výpočet stromu](evidence/trees.json) a [otisky](evidence/integrity.json) včetně šesti společných souborů jádra. |
| Oprávnění a síť Z | Jen activeTab a scripting, snímky bez přístupu, žádný nevyžádaný přenos | **PASS v měřeném rozsahu.** [Snímání](evidence/capture-b-zip.json) nedostupné, žádný pokus odeslat požadavek nebo zachytit anonymní obsah. [Soukromí požadavků](evidence/confidential-b-zip.json), [devět zkoušek](evidence/more-privacy.json). Lokální únik v Title má vlastní P1. |
| Rozhraní S a kombinace | Odmítnout cizí či poškozené důkazy | **PASS.** 147/147 rozhraní. [17 příkladů a 14 odmítnutých porušení](evidence/contract.json). |
| Technické jádro S | Samostatná regrese rozhraní a signálů | **PASS.** Složka extension-core, [25/25 K](evidence/k.json) včetně K03, K20, K21 a [12/12 N](evidence/n.json). Technická složka není předaný produkt. |
| U01–U30 Z a S | Průchod a stavy skutečného UI | **PASS v obou úplných bězích.** [Originál 30/30](evidence/original.json) a [čisté sestavení 30/30](evidence/rebuilt-ui.json), stavové a cenové testy check:ui 80/80. Další pokusy U29 jsou níže. |
| Původní reprodukce #25 S a kombinace | Zachovat původní klíče, včetně případů odložených jako omezení | **PASS.** [150/150](evidence/gates.json) z původní revize. [432/432](evidence/prices25.json), 80 shod, 80 rozporů, 272 oprávněně bez porovnání. Nula falešných shod, falešných rozporů a ztracených rozhodnutí. |
| Historie #19 a #23, kombinace | Zachovat doložené výsledky | **PASS podle doložené platnosti.** [214/214](evidence/prices-new.json), [258/258 podle průniku období](evidence/prices-matrix.json), [8/8](evidence/prices-extra.json). Doslovně 254/258 v prostřední sadě, vysvětlení níže. |
| Oneplay, čas, FAQ, kombinace a Z | Přednost viditelné tarifky i při zavřeném FAQ. Odlišit oznámení a konec platnosti ±1 ms | **PASS.** [48/48](evidence/oneplay.json) k 1. 2. 2027 v Praze včetně stavů s otevřeným a zavřeným FAQ a změn dat, [přechod bez zásahu](evidence/period-b-zip.json), U21. [Živě](FIELD.md) Komfort 199 Kč, 249 jej nenahradilo. |
| Vlastní cenové případy, kombinace a Z | Úplnost, žádná přidaná cena, správný počet rozhodnutí | **FAIL.** [672/768](evidence/novel.json). 0 falešných shod, 0 falešných rozporů, 32 ztracených závěrů, 48 chybějících hlavních a 32 nadbytečných cen. [Rozpad a překryvy](FINDINGS.md), včetně 24 dřívějších omezení. |
| Důvod nejistoty, kombinace a Z | Existence nabídky se nesmí popřít, když chybí jen potvrzené srovnání | **FAIL P2.** [16/192](evidence/explain.json) chybných vysvětlení při prokazatelně načteném objektu Offer. V novém rozsahu útraty navíc 16 chybějících rozhodnutí již zahrnutých výše. |
| Aktuálnost Z | CSSOM i bez změny HTML, přerušení komunikace a návraty | **PASS pro přezkoušené přechody.** [16 vstupů a šest změn](evidence/display-b-zip.json), z toho pět mění cenu, pouhá změna barvy ponechá current. [Čerstvost](evidence/freshness-b-zip.json) · [zpožděné odpovědi](evidence/background.json). |
| Robots a hlavičky Z a S | Neplatné datum nesmí dát zelený výsledek, při vypršení včas odebrat závěr | **PASS.** [14/14](evidence/headers-b-zip.json) včetně 4 dřívějších chyb nyní UNCLEAR_RULE. [48/48](evidence/dates.json) pro kalendář a ±1 ms. [Navigace, přesměrování a 404](evidence/navigation-b-zip.json). UI nepotvrzuje skutečné zařazení do indexu. |
| Canonical, viewport, obrázky Z a S | Identita URL a velikosti s rozlišením nedostupnosti | **PASS.** [10/10 sestav](evidence/seo-b-zip.json), [4 viewporty](evidence/viewport.json). Dvě užití jediného souboru 31 237 B se nesečtou, komprimováno 224 B. 2× NOT_SELECTED a 1× NOT_EXPOSED. |
| Karty a oprávnění Z | Oddělit dokumenty, zahodit starou odpověď, nespouštět sken bez pokynu | **PASS v tomto rozsahu.** [U01, U06–11, U14, U18, U26](evidence/original.json) a [relace](evidence/sessions-b-zip.json) zahrnují stejnou URL, zavření, navigaci, ztrátu přístupu, cizí i vlastní URL a pozdní odpovědi. |
| Význam 7/0/7 a desktop Z | Rozlišit dokončení sběru od ověření, nejistotu od rozporu | **PASS.** [Přehled a detail](evidence/editor.json) uvádějí 7 nalezených, 0 rozporů, 7 bez závěru. Při návratu stejný čas i sken 1, po změně outdated, ruční obnova přinese 689 místo 533 a nový čas i sken 2. Žádné vodorovné přetečení při 1280 × 720, 1366 × 768 a 1440 × 900. [Malé okno](evidence/readability.png) vyžaduje svislé posouvání. Snímek pořídila automatizace na umělém obsahu. |
| Živý web Z | Ikona, Plocha, Skenovat, Zobrazit, Přehled, detail, návrat, Obnovit | **PASS pro [6 průchodů na 4 adresách](FIELD.md)**. 46/46 cenových řádků nalezeno ve viditelné nabídce včetně opakování. Dalších 29 otevřených detailů, 26 správných párů. Doplněno původní živou sadou 4/4. |

## Integrace, původ a síť

Předky kandidáta jsou #18 `773b813`, #21 `0f69126`, #27 `5fbcd74`, první kandidát `d27a503` i výchozí main `9f9f748`. Proti #21 se v src změnilo 7 souborů Analyzeru a vstupní soubor Inspectoru, proti #27 osm souborů v extension-ui. Čistě sestavený Collector, sledování změn, Inspector, signály, worker a licence jsou po bajtech společné s technickým jádrem. Při přechodu z prvního kandidáta nenastala změna zdrojů Collectoru. Prohledání spustitelných souborů a porovnání odlišných vstupů nenaznačily pevně vložené výsledky ukázek. Omezený slovník v referenčním testu živých stránek se do ZIPu nedostává.

Během přejímky se main posunul na `ff45f64e15bf51d51a1283372ec0d5c2b7fa0cd9`. Tři novější commity změnily prototyp 27 včetně #32, jeden upravil workflow Pages. Příkaz `git merge-tree --write-tree` spočítal bez konfliktu strom `193f6f1009c084f0cd6546039d523169b7e4d3f1`. Obsah prototypu i axo-pages.yml je po bajtech shodný s aktuálním main. Výsledný rozdíl proti main obsahuje 419 nových a 15 měněných souborů, žádné smazání. Z existujících souborů se mění dokumentace, sestavení, Collector a jeho testy. Katalog, prototyp, plán i workflow by zůstaly zachovány. Kontrola mezer v rozdílu proti základu našla formální mezery na konci dvou řádků licence fontů a ve dvou textových výsledcích starších testů. Kontrola zdrojů a UI proti prvnímu kandidátovi je čistá. PR zůstává otevřený jako koncept. Ke sloučení nedošlo.

V manifestu V3 chybí debugger, trvalé hosty i volitelná oprávnění. V kódu zůstala sdílená větev pro debugger a zpracování obrázku data:, která je zde nedostupná. Další fetch čte místní blob a explicitní dotaz na hlavičky používá GET bez cookies. Testovací klient rozhraní ho vyžádal zvlášť. Při průchodu dodaným UI jsem dotaz na hlavičky nezaznamenal. Ruční otevření povolené adresy má upozornění a navigační požadavek, sken se tím nespustí. Veřejné průchody neukázaly nehlášený HTTP(S) požadavek z rámce AXO. Ukládání motivu využívá axo-theme. Statická kontrola a záznamy vymezují rozsah tohoto tvrzení, nepředstavují audit všech možných cest ani síťový odposlech veškerého provozu počítače.

## Úplnost regresí a rozdíly v měření

[Celé check:final --offline](evidence/gates.json) nad čistou revizí skončilo **0, všech 17 kroků prošlo**. Zahrnuje starší samostatný Collector AXO-1.1.7.zip. Jeho otisk není identifikátorem posuzovaného ZIPu UI. Projektové skupiny Node mají jednotlivě 234/234, 120/120, 279/279, 243/243, 137/137 a 436/436. Bez vynechaných testů. Offline porovnání 76 běhů bez chyb nástroje, nových falešných rozhodnutí nebo ztrát.

Referenční sada obsahuje 111 tvrzení. Správně rozhodnuto 56/60 s přesností 56/56, dalších 51 oprávněně bez závěru. Čtyři animovaná počítadla postrádala potvrzený konec. Po doložení konce vyšly všechny čtyři kontroly správně. [Řízené zpomalení a zastavení](evidence/counters.json) ukázalo změnu 64 → 80 před konečnými 108 a zdánlivě stabilních 58 před konečnými 110. Předčasné hodnoty nedostaly jistý závěr. Po dokončení AXO odhalilo nesoulad u 108 a shodu u 110. Pevná pauza sama o sobě nedokládá dokončení.

V [technickém měření](../../tests/reference/performance.mjs) nad jedním podkladem činily mediány Analyzeru 1.4.6 ve třech sériích po 20 vzorcích při velikosti 200 celkem 45,56–52,11 ms a při 800 pak 177,39–198,82 ms. Starší referenční 1.0.2 měl 29,83–33,62 a 119,81–124,86 ms. Jde o čas zdrojového výpočtu bez startu prohlížeče, sběru a serializace. Proti prvnímu kandidátovi 1.4.5 toto měření změnu rychlosti neprokazuje.

[Historický klíč](evidence/prices-matrix.json) uchovává doslovné i časově správné očekávání. U conflict-683 a conflict-691 začíná Offer 14. 7. v 09:17 a UnitPriceSpecification ve 13:43 pražského času. V poledne platí jen první, následující den oba. Z toho vycházejí [čtyři dříve vysvětlené odchylky dvou šířek](https://github.com/irisKaX/AXO-02/blob/ff686d82603e224b81cbed5a5754b9ca4857d475/reviews/issue23/REGRESSIONS.md). Dříve správné výsledky zůstaly zachované.

**P2 pro reprodukovatelnost sad.** `check:phase2` má návratový kód **1**. Samostatně prošlo všech 68 testů zdrojů a všech šest přehrání #25. [Přehrání #30](evidence/phase.json) má osm z devíti příkazů s kódem nula. Neúspěšný `return.mjs` při pokusu o návrat zaznamenal 28 vzorků se shodou a u nezměněné kontroly 45. V [mém samostatném opakování](evidence/return.json) jich bylo 54 a 60. V obou bězích dokument po pokusu o skrytí zůstal **visible**. Chybí podmínka návratu. Tato čísla nelze použít jako důkaz o chování při znovuotevření.

Vysvětlení jsem ověřil [bez instalace AXO](focus.mjs) na dvou prázdných kartách. [Skutečné přepnutí](evidence/focus.json) bez emulace vedlo z visible do hidden a zpět. Po zapnutí emulace fokusu jedním klientem stejně jako v Playwrightu 1.66.1 zůstala karta viditelná, i když druhý klient emulaci vypnul stejně jako v return.mjs. Teprve vypnutí původním klientem obnovilo hidden. Doporučuji v přehrání vyžadovat pozorovaný přechod a při jeho absenci označit měření za neplatné. Pro rozhodnutí jsem použil samostatný Chrome a přímo aktivoval cílovou kartu přes CDP bez syntetické události.

- [Zobrazit](evidence/return.json) má při čekání 45, 41 a 168 viditelných vzorků s otevřeným pracovním panelem. Ani v jednom stará shoda. [Dva návraty](evidence/background.json) po přibližně 350 ms a 4,2 s se zpožděním zdroje 1,45 s nepřinesly starou shodu do Přehledu ani detailu. U pozitivní kontroly je shoda poprvé zpět za 1 483 ms, zdroj uvolněn v 1 454 ms.
- [Dalších šest běhů](evidence/visibility.json) zahrnuje samotný přehled, detail, dvojí rychlé přepnutí i překročení prodlevy a párové kontroly beze změny. V součtu 1 328 viditelných vzorků po návratech, nula předčasných nebo zastaralých shod, číslo požadavku vždy 1. Jde o časované vzorky DOM, nikoli záruku o každém fyzickém snímku.
- [U29](evidence/repeat.json) ve společných opakováních uspěl 4/10. Zbylých šest pokusů nedosáhlo požadovaných více než 20 vzorků. Naměřeno 20, 17, 9, 13, 9 a 18 při nule vzorků staré shody. U29 navíc sám nahrazuje visibilityState pro návrat. Je vhodné odečítat také trvání platného pozorování, oddělit nedostatek vzorků od zjištěného úniku a vyžadovat skutečné přepnutí. U28 a U30 vyšly 10/10.
- [Bez souběhu](evidence/isolated.json) prošly tři celé skupiny U11, U21, U28, U29 a U30 a dvě samostatná opakování U29. U29 tedy 5/5, ve 25 měřených intervalech po 61–206 vzorcích, vždy nula starých shod. U21 odebral hodnocení 69–96 ms po termínu.
- [U11](evidence/u11-net.json) používá místní HTTPS již při navigaci otevřené kartou. [Diagnostika](evidence/u11-net-diag.json) nehlásí selhaný požadavek. U21 nastaví termín až po otevření aplikace, takže spuštění Chromu nespotřebuje rezervu. U originálu přímo v sadě zbylo 7 225 ms, fáze se změnila 289 ms po konci. [Dvanáct časných aktivací](evidence/early.json) v samostatné sérii bylo úspěšných. Při check:ui nad čistou kopií byl u U23 jednou potřeba druhý pokus o vyvolání ikony. U originálu v plné sadě ani v deseti cílených bězích k opakování nedošlo. Příčinu jednotlivého nedoručení neumím tímto přiřadit aplikaci.

## Odezva a režie sledování

Při umělém zadržení odpovědi zůstal [checkFreshness](evidence/background.json) po 190 ms nedokončený. Výsledky přišly za 639 ms bez změny, 787 ms po změně a 2 843 ms při výpadku. Poslední vrátil unconfirmed a po obnovení komunikace se správně vrátil current. Stav publikovaný při dokončení souhlasil s vrácenou hodnotou. Poslední dřívější stav API samotný během čekání ještě není potvrzením. U otevřeného pohledu bez přepnutí při zablokování zdroje na 5,3 s zmizelo hodnocení v 2 986 ms a vrátilo se v 5 898 ms. Při práci ve dvou stále viditelných oknech existuje do příští kontroly prodleva.

| Zdroj | Před sledováním | Při sledování | Změna CSSOM → označení starého výsledku |
|---|---:|---:|---:|
| [Malá stránka při souběhu](evidence/watch.json) | 0,02 % | 0,24 % | 1 600 ms |
| [550 dalších odstavců při souběhu](evidence/watch.json) | 0,01 % | 4,52 % | 2 188 ms |
| [Malá stránka samostatně, 2 běhy](evidence/quiet.json) | 0,05 % a 0,02 % | 0,28 % a 0,17 % | 725 a 733 ms |
| [550 dalších odstavců samostatně, 2 běhy](evidence/quiet.json) | 0,01 % a 0,01 % | 2,00 % a 1,45 % | 732 a 752 ms |

Údaje představují čas úloh hlavního vlákna zdrojové karty vůči uplynulému času v přibližně desetisekundových oknech. Při souběhu se o čtyři CPU dělí několik sad. Z měření nelze vyvodit garantované maximum. Místní Chrome 159.0.8154.112 na Debianu 13 x86_64 s Xvfb a headless podle testu. Živý web prošel ve stejném Chrome na Linuxu v GitHub Actions. Šířka 390 je responzivní rozložení v desktopovém prohlížeči. Mac, Windows, fyzický telefon a akcelerované okno na běžném monitoru zde ověřeny nebyly.

## Podmínky dalšího převzetí

V #29 doporučuji opravit sdílené zacházení s titulkem, role peněžních údajů i důvod nejistoty a přidat oboustranné kontroly. Vyžadovat zachování přesného počtu a identity aktuálních částek i porovnatelných závěrů. Žádnou chybu neskrýt prostým potlačením výsledku. Po předání nové verze, commitu, ZIPu a SHA-256 zopakovat přejímku se stejnými klíči, variantami i živým UI. Do té doby bez schválení, merge, vydání nebo zahájení #28.

### Praktická zkouška pro Iris na Macu až po úspěšné přejímce dalšího ZIPu

1. V čistém profilu Chrome ověřit `shasum -a 256 název.zip` proti novému předání. Rozbalit a přes `chrome://extensions` v režimu vývojáře načíst složku s manifestem.
2. Otevřít Oneplay a HBO Max v samostatných kartách. U každé kliknout na ikonu AXO, zkontrolovat správný zdroj bez skenu, poté Skenovat a klávesou Enter přejít na Zobrazit. Porovnat viditelnou tarifku s detailem včetně Spolu a období.
3. Přepnout karty a vrátit se k otevřenému detailu. Před potvrzením nesmí zůstat starý závěr. Zpět na Plochu nesmí měnit čas skenu. Po změně zdroje ověřit upozornění a nový výsledek až po Obnovit sken. Vyzkoušet také zavření zdrojové karty a čitelnost na menším okně. Konečné praktické převzetí patří Iris.
