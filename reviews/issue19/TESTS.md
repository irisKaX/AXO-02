# Technická přejímka

## Původ kódu a rozsah důkazů

Od `b520203` přibyly pouze `tests/issue17/results/google-chrome-dir.json` a `google-chrome-zip.json`. Vůči `4d05b1e` i `4bf61ec` je stejný zdroj Collectoru, `extension/collect.js` i distribuovaný ZIP 1.1.7. [Audit archivu](archive.py) kontroluje [původní archiv](evidence/archive.json), osm jmen bez duplicit, CRC, stažené bajty proti Gitu a dvěma sestavením. SHA-256 `e3722879c014029182f7b1e0f7bf6a64511ca7a4071b3676428b0ef88de6e80a`. MV3 `version=1.2.0`, `version_name=1.2.0-test.1`, Chrome nejméně 116. Oprávnění jen `activeTab` a `scripting`. Čtyři výstupy generátoru souhlasí po novém sestavení. Manifest, HTML, worker a skript panelu jsou přímo zdrojové soubory. Kontrola generátoru odmítla starý `analyze.js` namísto Inspectoru kódem 1. Nezávislá kontrola balíčku odhalila jiný manifest i starý ZIP.

[Worker](../../extension-core/worker.js#L6) při události ikony získá ID karty, otevře nebo obnoví odpovídající panel. [Panel](../../extension-core/ui.js) importuje Inspector. [Relace](../../src/inspector/index.js#L180) přidělí pořadí požadavku, vloží `watch.js` a `collect.js` a převezme výstup konkrétního rámce. Volá `analyze` a [buildData](../../src/inspector/model.js), zveřejní stav a naváže dohled nad dokumentem. Nová sekce i filtr čtou stejný výsledek.

[Spuštění](mv3.mjs) používá CDP `Extensions.loadUnpacked` a `Extensions.triggerAction`. Jde o skutečnou akci s přidělením activeTab v běžném Chrome s dočasným profilem. Ověření není ruční klik myší. Zdroj načtených skriptů stránky a panelu přečten přes `Debugger.getScriptSource`, u workeru odečten obsah jeho baleného zdroje ze samotného workeru. Při obnově nepozastavující podmíněné body zaznamenaly výstup skutečného volání a stav vykreslovaný panelem. Nešlo o druhou nezávislou instanci Inspectoru. Shodné otisky a nepřítomnost starého skriptu dokládá `loaded` v [instalaci ze složky](evidence/native-source.json) a [původním ZIPu](evidence/native-zip.json). Výstup má `example=false` a čerstvé ID. Ukázky jsou oddělené.

Vlastní cena 683 → deklarace 691 vede na +8 a rozdíl. Panel i detail ukazují odlišné údaje. Kontrolují se oba důkazy, stejná identita nabídky i cesta `/offers/0/price`. Přítomnost dvou různých zdrojů odhalila [UI1](FINDINGS.md#p1-ui1--rozpor-se-ukáže-u-shodných-částek).

## Co skutečně běželo

[Reprodukce](REPRO.md) · [strojový souhrn](evidence/suites.json). Původní testy a očekávání zůstaly beze změny. Oba průchody měly 17/17 kroků, kód 0 u obou příkazů, 18/18 v rozhraní, 38/38 nativních běhů nového jádra. Žádné přeskočené, zrušené ani TODO v souhrnech Node. V každém běhu také 76 referenčních odečtů offline bez ztráty nebo nové chyby. Počty nesčítám do jednoho skóre.

V obou dočasných kopiích se změnilo šest PNG pod `evidence/1.1.7/`. Testy je znovu vykreslují a [final.mjs](../../final.mjs#L22) je v kontrole čistoty výslovně vynechává. Ostatní verzované soubory včetně obou ZIPů zůstaly po sestavení shodné. Výrok `clean=true` platí v tomto vymezení.

| Část | Pokrytí v každém plném průchodu |
|---|---|
| `check:final --offline` | 17 kroků se starším ZIPem 1.1.7 včetně kontroly shody, Pythonu a původního nativního běhu. Živý režim vypíná přepínač. Nový balík ověřují samostatné brány níže. |
| `check:analyzer` uvnitř předchozího příkazu | 234 základních testů, 44 kontrol Collectoru, 120 referenčních a viditelných případů, #13 celkem 279 včetně ochrany, cen, počítadel a hodnoticího kódu. Kontroly z `tests/check.py` se provádějí také nad ZIPem. |
| #14, #15, #17 uvnitř téže brány | 243, 137 a 71 testů přes Node. Navíc běh 1 366 vyhodnocení #15. V něm je starším protějškem 1.3.0 se 1 198 správnými a 168 změněnými k lepšímu. |
| #15 přímo proti základu PR | [Páry 1.4.0 a 1.4.1](evidence/pairs.csv), obě 1 366/1 366, bez zhoršení. Stejná sada, odlišná základna. Z 291 různých HTML vzniká 683 kombinací včetně času na každé šířce, celkem 1 084 řádků plan, 220 focus, 62 controls. Soubory případů i očekávání shodné po bajtech s `f13fec5`. |
| #16 zvlášť | [14/14](evidence/issue16.json) z `cbada1e` vůči čistému `237e767`. Sedm situací a, b, c, changed, narrow, empty, broken ze složky i ZIPu. Vstupy z #16 znovu zpracovány. |
| `check:core` | Kontrola zdrojů, 18 testů rozhraní a relace, zabalení a K00–K18 dvakrát. Navíc samostatně K00–K18 ze [složky](evidence/k-source.json) a ze [staženého ZIPu](evidence/k-zip.json), 19/19 v obou. Opakování nezvyšují počet různých scénářů. |
| Web | Přímý 24 × 2, samostatný doplňkový odečet a K90 4 × 2. [Podrobnosti](WEB.md). |

U referenčních snímků `tests/reference/check.mjs` jsou čtyři nedoložené konce animace výslovně podmíněny `UNSETTLED_COUNTER`. Hlášené pokrytí v těchto průchodech je 56/60. Tytéž čtyři případy musí rozhodnout při doložení konce. Nejde o přeskočené testy. Jde o podmínku důkazu.

## Historie očekávání

Znovu jsem provedl původní [47 případů](https://github.com/irisKaX/AXO-02/blob/6a4a873ef1426ca498c2e1afee3d2428e24d685d/tests/issue17/fresh.mjs) z jejich vlastního checkoutu. Kód 1 v obou bězích je podstatný.

| Očekávání | 1.4.0 | 1.4.1 |
|---|---:|---:|
| Původní 47 | 36 správných, 11 odchylek | 45 správných, 2 odchylky |
| Konečných 71 včetně změn | 52 správných, 19 odchylek | 71 správných |

- Čas bez zóny. Dne 15. února je cena mezi 1. a 28. únorem v každé běžné zóně. Původní UNKNOWN byl příliš přísný. Nové očekávání na hraničních dnech je konzervativní, opodstatněné bez dohodnuté zóny. Totéž jsem ověřil pro 3. a 21. července. Na koncovém dni 1.4.0 předčasně porovnala, 1.4.1 ponechala výsledek neověřený. S výslovnou zónou ověřeny oba okraje po milisekundách.
- Cizí jméno mezi nabídkami jediného produktu narušuje identitu. Opatrnost je oprávněná. Když je cizí jméno u samostatného produktu, musí se správná nabídka dál hodnotit. `foreign` i `separate` obstály včetně rozdílu +8. Změny považuji za věcně obhajitelné. Třetí úpravu nelze dohledat, viz [T1](FINDINGS.md).
- [Limit](../../tests/reference/regression.mjs#L191) se zkouší nad skutečně různými položkami s čísly SKU. Při 64 zůstává nerozlišený výběr, při 65 ochrana proti příliš velkému počtu kandidátů. Samostatný test 64 kopií je správný. Vlastní `copies` také dává jediný výrok a 63 dalších výskytů u obou částek. `sku` neztotožňuje stejnou částku různých nabídek.

## Nezávislé případy

[První předpovědi](https://github.com/irisKaX/AXO-02/commit/21371832b77b88b7b7f8d651186d1ffa689cd9ec) · [první běh](https://github.com/irisKaX/AXO-02/commit/8c98941300a44ad5ed3b271be184802b86c69856) · [dodatek před dalšími případy](ADDENDUM.md) · [generátor](matrix.mjs) · [vyhodnocení](prices.mjs) · [součty](evidence/totals.json). Do obou verzí se vloží stejná serializace snímku. Čas je vědomě nastaven pro příslušnou hranici. Ověřuji i neměnnost vstupu. [Řádek](evidence/checks.json) má položky pohled, ID, karta, deklarace, zdroj, čas, očekávání, počet zdrojů karty, SHA-256 vstupu, před a po. Poslední dva záznamy obsahují výrok, deklarované hodnoty, důvody, chyby a vazby důkazů.

| Na 258 vstupech z 85 HTML | 1.4.0 | 1.4.1 |
|---|---:|---:|
| Správně podle původního klíče | 218 | 230 |
| Původní falešné shody / neshody | 18 / 18 | 14 / 14 |
| Správně po rozlišení předmětu časové meze | 222 | 234 |
| Prokázané falešné shody / neshody | 16 / 16 | 12 / 12 |
| Oprávněné / chybné NEOVĚŘENO | 106 / 4 | 114 / 0 |
| Zmeškaný rozdíl, podmnožina chybné nejistoty | 2 | 0 |
| Ztracená cílová cena / porušená vazba rozhodnutí | 0 / 0 | 0 / 0 |

Čtyři původní odchylky `conflict` dne 15. července se týkají začátku nabídky a začátku její dílčí ceny. Obě omezení mohou platit souběžně. Odděluji je od rozporu nad stejným předmětem. [Dodatečných osm](evidence/extra/checks.json) nad stejným předmětem a kontrolním totožným okamžikem v různých zónách prošlo u obou verzí. [Přepočet](tally.mjs) je oddělený a původní řádky zůstávají dostupné. V prvním průchodu moje kontrola přehlížela druhý odkaz na FAQ. Po opravě čtení `actual.evidenceIds` jsem přepočítal i vazby. Tento krok nemění cenová očekávání.

Oproti základně PR se zlepšilo 12 případů, žádný dříve správný v této matici se nezhoršil. Změny jsou u `denied`, `licenses4` a `no-zone`. Pět P1 z #15 jsem prověřil i mimo jejich původní příklady.

| Dřívější riziko | Nová kontrola a výsledek |
|---|---|
| Druhá cena ve sbalené odpovědi | `faq-plain` a `faq-inline` se dvěma produkty, otevřeno i sbaleno. Hranice funguje. Nová podmínka v řádku odhalí samostatný A1. |
| Neurčité datum a druh lhůty | `faq-date`, `faq-order`, `period-a/b`. Neurčité datum nebo možnost teprve objednat nevytvářejí dnešní shodu. |
| Dvě platná období | `two-ranges` hodnotí obě období, nikoli mezeru. |
| Počet licencí | Čtyři licence se srovnají se čtyřmi, jedna a čtrnáct zůstanou odděleny. |
| Dva počátky téhož předmětu | `same-subject` z dodatku bezpečně nerozhodne, totožné okamžiky porovná. |

Oneplay Komfort prošlo 28/28. Před 1. 2. 2027 je vidět 199 Kč, oznámených 249 Kč není aktuální protějšek. Od půlnoci v Praze se zachovanou kartou 199 a použitelnou FAQ 249 vzniká rozdíl. Totéž při výměně samotné FAQ, i sbalené. Změna obou na 249 vede ke shodě. U slevy se správně odliší 5 měsíců, 8 měsíců a chybějící délka. Přeškrtnutá 790 nenahradí aktuální cenu. Rozdílná DPH neodůvodňuje cenový výrok.

## Životní cyklus a soukromí

K00–K18 zahrnují skutečnou akci, dvě karty, přepnutí, SPA, reload, jiný origin, návrat, zavření, rychlá obnovení, uspání workeru a obnovu, chybějící přístup, časový limit, ochranu, otevřený shadow DOM a skrytou či přeškrtnutou cenu. Vlastní dvě karty se stejnou URL, různými hodnotami a odlišnými ID zůstaly oddělené. Devět sekcí a všechny filtry nezvýšily počet analýz. K03 ověřil `empty` i `partial`. [Dvanáct ukázek a izolovaný běh](evidence/contract.json) prošly validací schématu. Obrácená pořadí dokončení zahodí pozdní odpověď. Po chybě, odebrání přístupu při obnově a zavření jsou `data=null` a `display=none`. Výhrady k průběžnému stavu viz S1–S3. Ani s `noindex` se nepotvrzuje skutečná indexace. HTTP výsledek odkazu se z adresy neodvozuje.

[Ochrana ve dvou instalacích](privacy.mjs) se kontroluje po částech náhodně generovaných hodnot. [Výstup](evidence/privacy.json) má jen příznaky. Osm zátěžových případů a jedna veřejná kontrola v každé instalaci, zachována sousední cena 683. Ve formuláři hodnota do vstupu vůbec nevstoupila. Testy zahrnují snímek, report, důkazy, přenášený stav, panel, konzoli, požadavky, cookies, local/session storage, seznamy IndexedDB a Cache Storage. Vlastní `native` navíc sleduje neočekávané požadavky. Bez nalezeného přenosu. Platí pro ověřené stavy a syntetická data. Neprobíhal přístup k přihlášeným účtům.
