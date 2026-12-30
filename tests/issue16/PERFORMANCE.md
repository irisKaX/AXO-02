# Měření Page Inspectoru 1.1.7

[Metodika v kódu](perf.mjs) · [všechny vzorky a statistiky](evidence/performance.json) · [prostředí](evidence/run.json) · [běh 52749602603](https://github.com/irisKaX/AXO-02/actions/runs/52749602603)

**PASS pro provedení měření.** Na čtyřech veřejných stránkách trvala obnova do dokončení změn DOM v mediánu 407–505 ms. Nejvíc času v dnešním panelu zabral sběr a návrat snímku. Bez integrovaného kandidáta a schváleného časového rozpočtu z toho nelze určit přijatelnost budoucí odezvy.

## Podmínky

- Začátek 30. 12. 2026 v 12:26:18 UTC, GitHub Actions `ubuntu-latest`, Linux x64 7.0.0-1024-azure, 4 dostupná CPU, Node v24.24.0, Playwright 1.66.1, Chrome for Testing 159.0.8154.112 headless. 1048 × 900 CSS px, cs-CZ, Europe/Prague. Stejný distribuovaný ZIP jako v [kontraktu](CONTRACT.md). Každý profil čistý, bez přihlášení či předem udělených hostitelů.
- Šest vstupů, každý tři první akce v různých nových profilech. U prvního úspěšného profilu následovalo deset obnov bez časovacích značek, potom deset s nimi. To je 18 prvních akcí a 120 měřených obnov. Mimo ně se pořídil jeden snímek pro přehrání na každý vstup. Všechny první akce a všechny obnovy měly úplný stav. Dvanáct veřejných navigací skončilo HTTP 200 na požadované adrese.
- Alfa a Sigma jsou lokálně obsloužené [šablony](fixtures.mjs) se syntetickou adresou na podporovaném hostu. Sigma obsahuje základní kartu, dalších 90 karet, 90 řádků tabulky, obrázky a JSON-LD. Počet zdrojů obrázků zahrnuje alternativy. Počet cenových výskytů zahrnuje také tabulku.
- Veřejné URL odpovídají případům 0, 2, 3 a 11 z [#15](https://github.com/irisKaX/AXO-02/blob/f13fec5bd9551107eaeec0492d619b1ce63a5433/reviews/issue-15-4bf61ec/CHROME.md). Nové načtení, `DOMContentLoaded` a 2 s na ustálení. Navigace jen na výslovně zvolené adresy, síťové požadavky stránek omezeny na GET stejného původu. Bez přijetí cookies, klikání na nabídky a HTTP ověřování odkazů. Externí zdroje, čas, cachování a dynamické prvky mohou změnit obsah. Rozdílné počty vůči #15 nelze bez shodného vstupu přičíst regresi.
- Ve veřejné části se ukládají jen pevné cílové URL, stavy, číselné agregáty a průběh časů. Měření velikosti používá počet bajtů kompaktního JSON v UTF-8 v paměti. Konzole, HTML, snímky stránek, text reportu i data karet z veřejného běhu zůstaly mimo výstup.

## Velikost vstupů

| Vstup | Uzly | Nadpisy | Odkazy | Zdroje obrázků | Cenové výskyty | JSON v B |
|---|---:|---:|---:|---:|---:|---:|
| Alfa | 31 | 2 | 2 | 3 | 1 | 21 346 |
| Sigma | 1 291 | 92 | 92 | 93 | 181 | 1 292 682 |
| [Oneplay](https://www.o2.cz/osobni/oneplay) | 2 418 | 45 | 203 | 426 | 55 | 2 328 705 |
| [Mobilní tarify](https://www.o2.cz/osobni/volani/mobilni-tarify) | 2 058 | 43 | 192 | 352 | 48 | 2 019 524 |
| [Office 365 pro firmy](https://www.o2.cz/podnikatele-a-firmy/cloud/office-365) | 2 296 | 57 | 217 | 382 | 3 | 2 248 794 |
| [Smart TV](https://www.o2.cz/osobni/oneplay/smart-tv) | 2 680 | 47 | 218 | 406 | 33 | 2 404 938 |

## První otevření a obnova

Tabulky uvádějí mediány v ms, sloupce σ² populační rozptyl v ms² dělený počtem pozorování. Hodnoty jsou zaokrouhlené. JSON obsahuje n, min, medián, p95 metodou nejbližšího vyššího pořadí, max a rozptyl pro každou metriku. Při n = 10 je takto spočtený p95 maximum vzorku. Tři studené starty slouží k orientaci.

| Vstup | Spuštění profilu | Akce → karta | Akce → stav | σ² stav | Obnova → DOM | σ² DOM | p95 DOM | Obnova → 2× rAF |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Alfa | 249,32 | 23,20 | 112,70 | 7,58 | 7,80 | 71,97 | 29,60 | 30,25 |
| Sigma | 267,81 | 24,86 | 450,49 | 1 082,54 | 222,75 | 127,03 | 257,30 | 229,50 |
| Oneplay | 259,16 | 19,71 | 645,41 | 408,80 | 495,90 | 341,82 | 523,90 | 503,25 |
| Mobilní tarify | 242,07 | 19,95 | 567,71 | 25,66 | 407,10 | 506,22 | 458,10 | 412,75 |
| Office 365 | 241,52 | 18,43 | 587,48 | 1 760,70 | 439,30 | 1 446,12 | 558,10 | 446,25 |
| Smart TV | 232,42 | 18,20 | 652,09 | 20,85 | 505,10 | 579,50 | 558,40 | 510,50 |

`launchMs` měří spuštění prohlížeče, načtení rozbaleného rozšíření a kontrolu oprávnění. Následuje příprava stránky mimo měřený interval. První akce probíhá s připraveným workerem v čerstvém profilu. `actionToPage` končí událostí nové karty, `actionToStatus` detekcí stavu s pollingem 10 ms a režií CDP. Tyto intervaly se překrývají. `navigationLoad` v JSON označuje navigaci panelu. Obnovy měří čas v samotném panelu od vyvolání kliknutí do první mikroúlohy pozorovatele po synchronním vykreslení. Dvě `requestAnimationFrame` poskytují příležitost k vykreslení. Headless běh nedokazuje skutečné předložení pixelů uživateli.

## Oddělení fází skutečné obnovy

V druhé sérii používá [měřicí skript](perf.mjs) nepřerušující podmíněné body CDP. Uvnitř předaného `collect.js` měří mezi první a poslední výkonnou částí (L3 a L3866). V panelu měří [ui.js L229–260](../../extension/ui.js#L229) v okamžicích odeslání, přijetí, před analýzou, po analýze a před `render`. Všechny hodnoty jsou doby trvání v příslušném procesu.

| Vstup | Sběr | σ² sběr | Předání a návrat | σ² předání | Původní analyze | Stav DOM | Metadata DOM | Layout | Celá obnova → DOM |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Alfa | 11,30 | 9,05 | 12,00 | 0,15 | 0,15 | 0,20 | 0,10 | 0,50 | 23,75 |
| Sigma | 140,40 | 616,13 | 117,45 | 36,95 | 3,60 | 0,40 | 0,15 | 0,65 | 261,35 |
| Oneplay | 343,25 | 99,15 | 165,05 | 70,58 | 3,40 | 0,40 | 0,20 | 0,70 | 513,10 |
| Mobilní tarify | 286,05 | 228,47 | 141,65 | 34,95 | 3,00 | 0,40 | 0,20 | 0,65 | 431,90 |
| Office 365 | 299,50 | 395,37 | 151,35 | 49,29 | 3,20 | 0,40 | 0,20 | 0,70 | 456,30 |
| Smart TV | 358,35 | 541,63 | 164,05 | 107,71 | 3,55 | 0,40 | 0,20 | 0,65 | 524,85 |

`dispatchAndReturn = collectTransfer − collect` se počítá pro každé jednotlivé volání. Zahrnuje plánování, spuštění, případnou kompilaci, serializaci, IPC, obnovu hodnot a režii značek. Samotné IPC nelze z těchto údajů spolehlivě vyčíslit. Součet mediánů se obecně liší od mediánu součtu. `layout` je následné vynucení geometrie mimo `clickToDOM`. Měří se výchozí Metadata, ostatní taby a velké JSON detaily se vykreslují na vyžádání. U malého vstupu je vliv značek zvlášť patrný. Pro uživatelskou odezvu je vhodnější první série.

## Oddělené experimenty

| Vstup | Sběr v izolovaném světě | JSON.stringify | Původní jádro v Node | 1.3.0 v Node |
|---|---:|---:|---:|---:|
| Alfa | 3,20 | 0,10 | 0,053 | 1,077 |
| Sigma | 109,50 | 6,40 | 1,360 | 40,382 |
| Oneplay | 313,55 | 11,00 | 2,814 | 26,414 |
| Mobilní tarify | 265,00 | 8,50 | 1,505 | 15,467 |
| Office 365 | 304,10 | 10,95 | 1,944 | 11,849 |
| Smart TV | 343,35 | 11,65 | 2,000 | 15,592 |

V samostatném izolovaném světě se desetkrát provede stejný výraz z `collect.js` a časuje se explicitní převod do JSON. Převod ukazuje cenu jednoho možného kroku. Nativní přenos Chrome má jiné rozhraní. V Node se měří vždy jeden společný snímek konkrétního vstupu, nové kopie vzniknou před časováním. Jeden zahřívací pár se nezapočítá, pak se desetkrát střídá pořadí jader. Nové jádro vrací rozsáhlejší výsledek. Jeho čas v reálném panelu zůstává **BLOCKED**. Přičtení těchto časů k první tabulce by neposkytlo validní předpověď.

## Paměť po obnovách

Použitá halda V8 v KiB po vynuceném GC, zvlášť **panel / zdrojová karta**. Odběry proběhly před měřením fází, mimo měřené intervaly.

| Vstup | Po otevření | Po 5 | Po 10 |
|---|---:|---:|---:|
| Alfa | 1 986 / 1 075 | 2 131 / 1 075 | 2 144 / 1 076 |
| Sigma | 3 598 / 1 263 | 3 771 / 1 310 | 3 776 / 1 341 |
| Oneplay | 4 824 / 8 269 | 4 993 / 8 365 | 4 999 / 8 415 |
| Mobilní tarify | 4 460 / 3 755 | 4 626 / 3 808 | 4 633 / 3 849 |
| Office 365 | 4 722 / 3 868 | 4 898 / 3 941 | 4 904 / 3 982 |
| Smart TV | 4 927 / 8 488 | 5 101 / 8 562 | 5 107 / 8 598 |

Panel si ve všech třech bodech držel jeden dokument, 35 posluchačů a 94 uzlů (Office 365 měl 96). Mezi pátou a desátou obnovou narostla použitá halda panelu o 4 940 až 13 468 B. U zdrojové stránky Oneplay vzrostl počet uzlů v prvním intervalu ze 7 785 na 9 856. Zdrojová stránka má vlastní skripty a změny. Tři body, deset obnov a vynucený GC nestačí k závěru o dlouhodobém úniku. Mimo měření je paměť GPU, celého procesu, obrázkových cache a případné budoucí fronty workeru. Před schválením zopakovat stejnou sérii s kandidátem v panelu a přidat delší běh se střídáním zdrojů a detailů.
