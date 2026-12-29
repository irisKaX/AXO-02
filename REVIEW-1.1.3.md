# AXO Collector 1.1.3 · kandidát pro nezávislé review

[Zadání](https://github.com/irisKaX/AXO-02/issues/2#issuecomment-8180515626) · [Nálezy 1.1.2](https://github.com/irisKaX/AXO-02/issues/2#issuecomment-8180381283) · [Testovací ZIP](AXO-1.1.3.zip)

Základ větve je `50071564433da9672383527525a92081609f3201`. Samostatný [commit s reprodukcemi](https://github.com/irisKaX/AXO-02/commit/e3cafbc2aa0b96385eced4b2c6c1ca69610fba2c) ponechal produkční kód 1.1.2. Na něm selhaly dva nové testy Node a 21 kontrol v osmi metodách `python tests/contracts.py`. Všech šest původních příkladů se zopakovalo. V průběhu implementace přibyly další testy podle chyb v meziverzích. Původní očekávání zůstala zachována.

## Kde se rozhoduje

1. [dom.js](src/collector/dom.js) při indexaci vyloučí formuláře a soukromé prvky. Pro dvojice popisku a hodnoty používá sdílenou klasifikaci. Pro souvislý text uvnitř bloku zná polohy jednotlivých textových uzlů. Do DOM stránky nezapisuje.
2. [markup.js](src/collector/markup.js) a [prices.js](src/collector/prices.js) čtou veřejnou podobu textu. Při částečném zakrytí uzlu musí tutéž náhradu vidět i čtení přímého textu. Pozdější sanitizace sama nedokáže poznat, že samostatné trojčíslí bývalo částí telefonu.
3. Pro ceny se odděluje výskyt v textu, vazba na zdroj, kontext a průkaznost názvu. Při členění rozsahu značkami se před zpracováním potomků vymezí pozice obou mezí. Cena se zaznamená u nejbližšího společného prvku. Stejná částka mimo vymezený úsek zůstane samostatná.
4. [privacy.js](src/collector/privacy.js) používá klasifikaci i pro URL, názvy v JSON-LD a volný text. [index.js](src/collector/index.js) po propojení důkazů volá `seal`, porovná obsah uzlů a zabalí data. Ochrana se ověřuje i po serializaci, analýze a v rozbalených detailech.

Společnou příčinou byla ztráta informace při přechodu mezi těmito kroky. Odstranění hranatých závorek zničilo význam klíče, maskování celých uzlů odstranilo nesouvisející cenu a samotný nadpis ani jednotlivé číslo nedokládaly samostatnou nabídku. Proto se pozice a kontext udržují do okamžiku rozhodnutí.

## Trvalé kontroly

| Nález | Před opravou | Pravidlo 1.1.3 a kontrolní případ |
|---|---|---|
| [1 · P0](tests/contracts.py#L54) | Obsah závorek se odstraňoval. | Rozpoznání po dekódovaných segmentech cesty. URL, JSON-LD i itemprop skryjí hodnotu. Veřejná vlastnost a sousední parametr přežijí. |
| [2 · P0](tests/contracts.py#L71) | Výjimka pro množství zasáhla každý název obsahující token. | Přesný autentizační klíč chrání i číslo. Samostatná jednotka s cenou a číselný počet kusů zůstanou. |
| [3 · P0](tests/contracts.py#L83) | Mezera nebo délka rušila ochranu doložené dvojice. | Rozhoduje struktura popisku a hodnoty. Víceslovná hodnota se zakryje i přes značky. Nadpis a vysvětlující odstavec zůstanou. |
| [4 · P1](tests/contracts.py#L93) | Cena 199 Kč se ztratila při zakrytí celého uzlu. | Průniky intervalů s uzly zachovají obě strany kontaktu a cenu včetně odkazu na zdroj. |
| [5 · P1](tests/contracts.py#L109) | Dvě podsekce byly vydávány za jména produktů. | Nadpis sekce zůstane kontextem, jméno bez důkazu je prázdné s unknown. Dvě samostatné nabídky mají vlastní jména i při stejné ceně. |
| [6 · P2](tests/contracts.py#L125) | Z rozsahu zůstala jen horní mez. | Pár od–do se společnou měnou vrací obě meze. Neúplný nebo sestupný zápis je nejistý. Dvě nezávislé ceny, běžná cena, akce a úspora zůstanou rozlišené. |

[Další varianty](tests/contracts.py#L144) zahrnují vnořené značky kolem horní meze, stejné číslo mimo rozsah, změnu pořadí nabídek, přidání jedné sekce a společný snímek s kontaktem, cenou a podsekcemi. [Testy Node](tests/redaction.mjs#L282) hlídají také různé měny a cesty s více úrovněmi.

## Reprodukce

Z kořene spusťte `npm run check:collector` nebo nad rozbalovaným balíčkem `npm run check:collector -- --zip`. Úplný postup je v [README](README.md#vývoj-a-testy). V této větvi není workflow CI pro Collector. Kontrola je zařazená do `npm test`. Běžný test Inspectoru používá skutečné soubory rozhraní se simulovaným API rozšíření.

SHA-256 balíčku `AXO-1.1.3.zip` je `d1a3374841f29d7ce9f16e17465dc5a17497f6cd31ce868ba0f1838b2c3b6fc7`.

## Omezení a předání

- Výstup používá dosavadní pole. Očekávejte méně samostatných cen u rozsahů, více zachovaných údajů vedle kontaktů a některé prázdné názvy při zachovaném kontextu. Při nejistotě hodnotu neposuzujte jako jistou částku ani identitu. UI, Analyzer, HTTP a oprávnění zůstaly beze změny.
- Snímky nejsou anonymní. Ochrana nezaručuje rozpoznání neoznačeného tajemství, samostatných bloků s číslicemi ani volné věty typu „Heslo je X“. Silný popisek před veřejným blokem může naopak zakrýt běžný text. Používejte jen na veřejných stránkách bez přihlášení.
- Rozpoznání rozsahů předpokládá společný textový celek a doloženou měnu. Nespojuje nezávislé bloky napříč stránkou. Struktura nadpisů poskytuje vodítko k nabídce, nikoli stabilní obchodní identifikátor.
- **NEOVĚŘENO** zůstává archiv HBO Max. Bez čtyř soukromých vstupů nelze doložit 14 cen na čtyřech kartách, změny počtů ani matici 390/1048 px × DPR 1/2 × FAQ. Veřejný test všech čtyř stránek www.o2.cz skončil v obou velikostech nedostupným připojením přes proxy (CONNECT 403).

## Závěrečné lokální kontroly

Debian 13, Node 24.22.3, Python 3.12.14, Playwright 1.62.0 a Chromium 156.0.8078.79. Rozhraní, worker, Analyzer a HTTP soubory jsou bajtově stejné jako v 1.1.2. Manifest mění jen verzi. Samostatná čistá instalace závislostí podle lockfilu a nové sestavení reprodukovaly všech devět souborů i celý ZIP. Kontrola v dočasné kopii správně odmítla pozměněný collect.js a běh s vypnutými kontrolami Pythonu.

| Kontrola | Výsledek |
|---|---|
| Node, sestavený Collector, rozbalený ZIP | PASS 26/26, 13/13, 13/13 |
| collector, security | PASS. Původ dat, viditelnost, identita, pět neplatných bloků, 32 URL, 21 textů, negativní kontroly a zákaz přístupu k soukromým API. |
| dom, prices, context | PASS 6/6, 12/12, 10/10. Sloty, kolize názvů, geometrie, skryté ceny, vazby v tabulkách, opakované částky, FAQ, produkty, úspory i škálování. |
| images, live_guard, run | PASS. Obrazové zdroje, sdílené hodnoty, síťové hranice, simulace všech pěti panelů Inspectoru a opakovaný sběr. [Syntetické ukázky](evidence/1.1.3/) |
| benchmark | PASS. Proti 1.1.0 zůstalo na kartách 1 000 cen, odkazů, nadpisů i obrázků. Osm vrstev pozadí zmenšilo přenos z 16 009 447 na 3 207 470 bajtů. |
| run --native | **NEOVĚŘENO**. Spravované Chromium nespustilo MV3 service worker. Fyzickou ikonu, dialog oprávnění a běžné použití na webu musí ověřit nezávislý tester v podporovaném Chromu. |

### Srovnání zabalených verzí

[compare.py](tests/compare.py) načte skripty obou ZIPů, střídá pořadí na stejném DOM ve stejném Chromiu, vynechá po jednom zahřátí a měří tři průchody každé verze. Čas zahrnuje sběr do návratu skriptu, bez přenosu a následné kontroly. Kontrola ověřuje hodnoty, kontext, jména, role, existenci referencí na zdroje, uzly a vazby na řádek a sloupec nebo kartu, nadpis a cenový blok. Kvůli rozptylu první série jsem celý příkaz zopakoval ještě dvakrát.

| Série · mediány v ms | Tabulka 900 × 4 · 1.1.2 → 1.1.3 | 1 000 karet · 1.1.2 → 1.1.3 |
|---|---|---|
| 1 | 690,6 → 828,7 | 788,2 → 1 904,3 |
| 2 | 610,4 → 601,9 | 703,9 → 859,8 |
| 3 | 615,6 → 615,2 | 773,9 → 787,2 |
| Medián všech devíti průchodů | 615,6 → 623,0 | 741,5 → 859,8 |

Každý průchod ověřil 1 800/1 800 vazeb v tabulce a 2 000/2 000 vazeb na kartách. U tabulky je rozdíl +1,2 %. Na kartách byl kandidát ve všech třech sériích pomalejší, souhrnně o 118,3 ms (+16,0 %). Jednotlivé průchody kandidáta na kartách trvaly 748,9 až 2 116 ms. **Výhrada k výkonu karet trvá.** Před vydáním doporučuji profilovat čas indexace textu a vyhodnocení nadpisů na stabilním stroji. Měření celku neurčuje příčinu. Žádné kontroly přesnosti kvůli měření nevypínám.

Kandidát je určen pro nezávislé review Claudem. Před vydáním zbývá nezávislý verdikt, posouzení výkonu a ověření chybějících podkladů, živých stránek a nativní instalace.
