# AXO-02 · nezávislé převzetí oprav #13

30. 12. 2026 · [testovaný commit 3fed047](https://github.com/irisKaX/AXO-02/commit/3fed0475039405519f9ffabd759574a4897ff936) · [zadání #13](https://github.com/irisKaX/AXO-02/issues/13) · [předchozí review #12](https://github.com/irisKaX/AXO-02/issues/12)

## Rozhodnutí

| Modul | Verdikt | Důvod |
|---|---|---|
| Collector 1.1.7 | **PASS v ověřeném rozsahu** | Ustálený obsah a předávání podkladů, včetně časových údajů. Úspěšný reálný test ZIPu. Požadavek na druhý odečet je níže. |
| Analyzer 1.2.0 | **FAIL** | P1 u časově omezených cen v názvu Offer. Aktuální karta se zachová, ale vznikne neplatný verdikt. |

**24 známých adres, 48 pohledů.** Ze 298 výskytů přiřazeno po ustálení 298, předtím 282. Ze 180 porovnatelných výskytů pro JSON-LD jich 146 získalo verdikt (81,1 %). Všech 146 byly shody odpovídající referenci. Zbylých 34 zahrnuje 26 referenčních shod a všech 8 referenčních rozdílů (4 dvojice na dvou šířkách). Nula falešných neshod zde není důkazem schopnosti zachytit rozdíly.

**25 dalších adres, 50 pohledů.** Načteno všech 244 číselných položek vybraných hlavních nabídek včetně jednotkových sazeb. Část adres neobsahuje hlavní cenovou nabídku. Kontrola částek vychází z textu vykresleného prohlížečem a nezahrnuje plošnou ruční kontrolu pixelů. Podrobnosti jsou v samostatné tabulce.

[Reprodukce včetně rozhodnutí před začátkem a po konci platnosti](repro.md)

**Společnou integraci zatím zastavit.** Na reprodukci níže stačí změnit zápis data v názvu stejné nabídky. Analyzer pak vydává opačný závěr o tom, zda lze ceny porovnat. Změna se projeví i v celkovém počtu neshod.

### P1 · Platnost v textu nabídky se nepromítá spolehlivě do verdiktu

Modelová stránka, bez zásahu do O₂. Viditelná karta Jantar, 273 Kč za měsíc, samostatně s DPH. V JSON-LD stejná varianta a měna, 274 Kč, platnost jen v názvu Offer. V tabulce je počet hlášených neshod v obou šířkách jednotlivě. Čas každého snímku je 09.00 UTC.

| Text za názvem produktu v Offer.name | 10. 9. 2026 | 30. 12. 2026 | 2. 2. 2027 | 2. 4. 2027 |
|---|---:|---:|---:|---:|
| měsíčně – cena platí od 1. 2. 2027 do 31. 3. 2027 | 1 | 1 | 1 | 1 |
| očekáváno při jisté interpretaci | 0 | 0 | 1 | 0 |
| měsíčně – cena platí do 30. 9. 2026 | 1 | 1 | 1 | 1 |
| měsíčně – cena platí od 1. 2. 2027 | 1 | 1 | 1 | 1 |
| měsíčně – cena platí od 1. února 2027 | 0 | 0 | 0 | 0 |

Collector ponechal datum v `snapshot.blocks`. Cena na kartě zůstala 273 Kč. Chybný FAIL šel do porovnání, OFFER.AMOUNT i priceSummary. Při shodné částce umí předčasně potvrdit shodu také, viz varianta name-range v příloze. Kontroly s explicitním validFrom či validThrough mimo platnost správně nevrátily verdikt. Toto je jiný případ než budoucí změna cen v tabulce FAQ Oneplay, která v kontrolách prošla.

**Příčina a oprava.** V [validity.js](https://github.com/irisKaX/AXO-02/blob/3fed0475039405519f9ffabd759574a4897ff936/src/analyzer/validity.js#L56-L124) se časové hranice vytvářejí z datových polí, datum v názvu se používá jen v omezených kontrolách. Když hranice chybějí, [applicability](https://github.com/irisKaX/AXO-02/blob/3fed0475039405519f9ffabd759574a4897ff936/src/analyzer/validity.js#L394-L409) může vrátit current. Sjednotit časový důkaz pro všechny výstupy. Rozlišit platnost ceny, aktivační okno, délku slevy a dostupnost služby. Rozporná nebo nečitelná omezení mají skončit bez PASS/FAIL s vysvětlením. Ověřit oba okraje intervalu v Praze, slovní i číselná data, stejnou částku a rozdíl 1 Kč. Nepřepisovat cenu v kartě.

**Samostatné riziko.** U [availabilityStarts](https://schema.org/availabilityStarts) v budoucnu nebo [availabilityEnds](https://schema.org/availabilityEnds) v minulosti také vznikl verdikt bez upozornění. Jde o dostupnost služby, která nemusí odpovídat platnosti ceny při předprodeji. Bez jistoty o totožné nabídce má být tato nejistota vidět. Tento případ nepočítám do P1 výše.

### Živý web · mezera v kontrole Microsoft 365

| Produkt | Viditelná karta v Kč | Deklarace v Kč | Výsledek |
|---|---:|---:|---|
| Business Basic | 149 | 132 | MISSING_OFFER_PERIOD |
| Business Standard | 289 | 263 | MISSING_OFFER_PERIOD |
| Business Premium | 459 | 414 | MISSING_OFFER_PERIOD |
| Copilot Business | 399 | 395 | MISSING_OFFER_PERIOD |

Čtyři různé dvojice, každá na obou šířkách. Referenční sada je považuje za rozdíly, ale k definitivnímu automatickému potvrzení chybí důkaz o stejném období. V UI doporučuji ukázat obě hodnoty, zdroje a důvod k ruční kontrole. Nevynucovat automatické měsíční období pro všechny nabídky.

## Skutečné rozšíření

[Úspěšný běh v GitHub Actions](https://github.com/irisKaX/AXO-02/actions/runs/52717717951) · Chrome for Testing 159.0.8154.112 Linux x64, headless, CDP Extensions.loadUnpacked. Rozbalený AXO-1.1.7.zip, SHA-256 `1018c0c8a4c023235d6e79b674951302295ceb52a62a93665810ee6e0498d877`. Pouze activeTab a scripting, trvalé přístupy při instalaci žádné. Test aktivoval akci rozšíření, ověřil panel a spustil zabalený collect.js přes oprávnění karty.

- N0–N3 prošly. Verze, oprávnění, syntetický údaj včetně panelu a konzole, přeškrtnutá cena a pauza počítadla na 58, následný konec i nový dokument.
- N4 prošlo na Oneplay a mobilních tarifech. Komfort 199 Kč, Extra Zábava 399/349, Extra Sport 599/499, Maximum 799/699. NEO+ 10 GB 349, další tarify 629/529, 999/799 a 1 399/1 199 Kč. Dvojice jsou samostatně a v O₂ Spolu.
- Panel ve verzi 1.1.7 používá extension/analyze.js. Nový Analyzer 1.2.0 běžel odděleně nad snímkem ZIPu. Test neprokazuje integraci nového Analyzeru do UI.
- Lokální Chrome blokoval systémový socket, náhradní headless shell nepodporoval instalaci. První běh na GitHubu nenašel Playwright ze sousední složky. Opraveno nastavení NODE_PATH pouze na větvi review. Úspěšný běh načetl nezměněný commit kandidáta.

## Metodika

V čistých kontextech Chromia 158.0.8127.0 s Playwrightem (Node 24.24.0) prošlo 34/34 přijímacích scénářů a 279/279 kontrol `npm run check:issue13`. Samostatně prošly lokální obměny FAQ s budoucími cenami a sloupcem O₂ Spolu a 14 kontrol se syntetickými hodnotami. V dalších scénářích s průhledným textem, nulovou velikostí, skrytím a přeškrtnutím zůstala správná aktuální cena.

Živý web v oddělených nepřihlášených kontextech. Pouze veřejné GET na www.o2.cz, bez servisních workerů, bez klikání na nabídky a změn cen. Kvůli chybě důvěry certifikátu testovacího prostředí bylo v těchto izolovaných kontextech vypnuté ověření certifikátu. Ostatní hosty měření blokuje. Desktop 1048 × 900 při DPR 2, mobil 390 × 844 při DPR 1, čeština a Europe/Prague. Kontrola HTTP, cílové cesty, přítomnosti stylů a textu. První odečet po načtení, druhý po postupném projetí stránky a návratu nahoru, třetí po posunu ke kartě nebo tabulce, pokud na stránce je. Překročení časového limitu opakováno samostatně. Měření není archivem celé produkce ani zárukou pro neznámou šablonu.


### Automatické sady a výkon

[Nezávislý úplný offline běh](https://github.com/irisKaX/AXO-02/actions/runs/52717848956) na původním SHA s Node 24 a Chrome for Testing 159.0.8154.112. Příkaz `npm run check:final -- --offline --out /tmp/axo` prošel 17/17 kroků, kód 0, čistý strom. Kontrola všech 9 souborů a nově sestaveného ZIPu prošla. Zahrnuje check:analyzer, referenční testy, Python, výkon a nativní scénáře. [Samostatné ověření instalace a živých stránek](https://github.com/irisKaX/AXO-02/actions/runs/52717717951) proběhlo nad původním ZIPem před sestavením. Živý výběr níže je vlastní měření, nikoliv opakování každé kombinace všech sedmi sad.

**P2 · výkon.** Medián pro zátěžový vzorek 2 000 karet vzrostl u Collectoru z 567,8 na 689,6 ms (+21,5 %), tabulky z 433,3 na 489,6 ms (+13 %). U 2 000 rozsahů v jednom odstavci zůstal prakticky stejný. Před optimalizací profilovat náklady ověření viditelnosti a zachovat ochranu údajů i práci s překryvy.

### Důsledky pro integraci

- **P2 · okamžik sběru.** Při prvním odečtu chybělo 14 referenčních výskytů a 2 neměly jisté přiřazení. Po projetí stránky byly všechny dostupné. Týká se Oneplay (dopl8, dopl9), bezdrátového internetu (dopl17) a Smart TV (1–3 na obou šířkách a 5–8 na desktopu). Jde o porovnání s pozdějším stavem. Nedokazuje to, že částka už byla na obrazovce při prvním odečtu. V integraci označovat neúplný stav a zajistit další odečet po načtení obsahu.
- **P2 · text varianty.** V 7 případech z 298 vyhodnocení uznalo správné přiřazení, ač chyběl samostatný popisek varianty. Jde o pro-mlade.3 (rychlost 30 Mb/s) a smart-tv.2, .4, .7 (60 splátek nebo akontace). Část údajů je v roli a období. V detailu nabídky zachovat i čitelný popisek.
- **Limity.** V prohlédnutém párování jsem nenašel číselnou výjimku pro ověřené tarify. Vstup Analyzeru je však omezen na www.o2.cz v src/analyzer/report.js. Výsledky nelze přenést na jiné domény. Kontrolní soubor s 25 dalšími URL zahrnuje i obsahové stránky bez hlavní ceny. Nejde o 25 nových cenových šablon. U této sady jsem měřil hlavní nabídky proti vykreslenému textu, bez předem označených protějšků v JSON-LD. Nesčítám její čísla s regresní sadou.
- **Počítadla.** Statická hodnota nebo opakovaná 58 nedokazuje konec animace. Proto čtyři statické scénáře v check.mjs kontrolují i stav UNSETTLED_COUNTER a samostatný běh s doloženým koncem. Změna izolovaného kontextu ruší historii pozorování. N3 ověřilo tento rozdíl ve skutečném rozšíření. Stav z jiného dokumentu nepoužívat.
- **Následná přejímka.** Zachovat pozitivní kontroly včetně půlnoci v Praze, ověřit explicitní i slovní data v ceně a nabídce, změnu ceny o 1 Kč, shodnou částku mimo období a konflikt pole s názvem. Očekávání musí souhlasit v detailu, OFFER.AMOUNT i počtech. Teprve poté samostatně rozhodnout o společné integraci.


## Opakované měření na známých stránkách

Každé číslo se vztahuje k jedné šířce. Pořadí je **referenční výskyty / nalezeno / přiřazeno / porovnatelné s JSON-LD podle reference / porovnáno / falešné shody / falešné rozdíly**. Poslední dva sloupce metrik zahrnují i FAQ. Částka se může objevit vícekrát. Výchozí stav FAQ bez klikání, po projetí stránky a návratu nahoru. Časy ukončení odečtu v Praze dne 30. 12. 2026.

| Stránka | Desktop 1048 px | Mobil 390 px | Čas D / M |
|---|---|---|---|
| [osobni/oneplay](https://www.o2.cz/osobni/oneplay) | 9 / 9 / 9 / 7 / 7 / 0 / 0 | 9 / 9 / 9 / 7 / 7 / 0 / 0 | 10.10 / 10.05 |
| [osobni/oneplay/hbo-a-max](https://www.o2.cz/osobni/oneplay/hbo-a-max) | 7 / 7 / 7 / 7 / 7 / 0 / 0 | 7 / 7 / 7 / 7 / 7 / 0 / 0 | 10.05 / 10.05 |
| [osobni/volani/mobilni-tarify](https://www.o2.cz/osobni/volani/mobilni-tarify) | 8 / 8 / 8 / 8 / 7 / 0 / 0 | 8 / 8 / 8 / 8 / 7 / 0 / 0 | 10.05 / 10.05 |
| [podnikatele-a-firmy/cloud/office-365](https://www.o2.cz/podnikatele-a-firmy/cloud/office-365) | 3 / 3 / 3 / 3 / 0 / 0 / 0 | 3 / 3 / 3 / 3 / 0 / 0 / 0 | 10.06 / 10.06 |
| [osobni/volani/datamanie](https://www.o2.cz/osobni/volani/datamanie) | 7 / 7 / 7 / 4 / 4 / 0 / 0 | 7 / 7 / 7 / 4 / 4 / 0 / 0 | 10.06 / 10.06 |
| [osobni/oneplay/sport](https://www.o2.cz/osobni/oneplay/sport) | 4 / 4 / 4 / 4 / 4 / 0 / 0 | 4 / 4 / 4 / 4 / 4 / 0 / 0 | 10.06 / 10.06 |
| [osobni/internet/optika](https://www.o2.cz/osobni/internet/optika) | 16 / 16 / 16 / 16 / 16 / 0 / 0 | 16 / 16 / 16 / 16 / 16 / 0 / 0 | 10.07 / 10.06 |
| [osobni/internet/internet-na-cesty](https://www.o2.cz/osobni/internet/internet-na-cesty) | 4 / 4 / 4 / 4 / 4 / 0 / 0 | 4 / 4 / 4 / 4 / 4 / 0 / 0 | 10.06 / 10.07 |
| [osobni/internet/machine-tarify](https://www.o2.cz/osobni/internet/machine-tarify) | 4 / 4 / 4 / 4 / 4 / 0 / 0 | 4 / 4 / 4 / 4 / 4 / 0 / 0 | 10.07 / 10.07 |
| [podnikatele-a-firmy/volani/mobilni-tarify](https://www.o2.cz/podnikatele-a-firmy/volani/mobilni-tarify) | 6 / 6 / 6 / 0 / 0 / 0 / 0 | 2 / 2 / 2 / 0 / 0 / 0 / 0 | 10.09 / 10.07 |
| [osobni/volani/data-pro-chytra-zarizeni](https://www.o2.cz/osobni/volani/data-pro-chytra-zarizeni) | 5 / 5 / 5 / 0 / 0 / 0 / 0 | 5 / 5 / 5 / 0 / 0 / 0 / 0 | 10.07 / 10.07 |
| [osobni/oneplay/smart-tv](https://www.o2.cz/osobni/oneplay/smart-tv) | 15 / 15 / 15 / 7 / 0 / 0 / 0 | 11 / 11 / 11 / 7 / 0 / 0 / 0 | 10.08 / 10.09 |
| [osobni/volani/tarif-a-mobil-pro-mlade](https://www.o2.cz/osobni/volani/tarif-a-mobil-pro-mlade) | 3 / 3 / 3 / 3 / 0 / 0 / 0 | 3 / 3 / 3 / 3 / 0 / 0 / 0 | 10.08 / 10.08 |
| [osobni/volani/tarif-pro-seniory](https://www.o2.cz/osobni/volani/tarif-pro-seniory) | 1 / 1 / 1 / 1 / 1 / 0 / 0 | 1 / 1 / 1 / 1 / 1 / 0 / 0 | 10.11 / 10.09 |
| [osobni/internet/bezdratovy-internet](https://www.o2.cz/osobni/internet/bezdratovy-internet) | 17 / 17 / 17 / 16 / 16 / 0 / 0 | 17 / 17 / 17 / 16 / 16 / 0 / 0 | 10.09 / 10.09 |
| [osobni/volani/predplacena-karta](https://www.o2.cz/osobni/volani/predplacena-karta) | 3 / 3 / 3 / 3 / 3 / 0 / 0 | 3 / 3 / 3 / 3 / 3 / 0 / 0 | 10.11 / 10.09 |
| [osobni/volani/mobilni-tarify/tarif-14gb](https://www.o2.cz/osobni/volani/mobilni-tarify/tarif-14gb) | 5 / 5 / 5 / 0 / 0 / 0 / 0 | 5 / 5 / 5 / 0 / 0 / 0 / 0 | 10.09 / 10.10 |
| [podnikatele-a-firmy/cloud/office-365/microsoft-copilot](https://www.o2.cz/podnikatele-a-firmy/cloud/office-365/microsoft-copilot) | 3 / 3 / 3 / 3 / 0 / 0 / 0 | 3 / 3 / 3 / 3 / 0 / 0 / 0 | 10.10 / 10.10 |
| [osobni/internet/olomouc](https://www.o2.cz/osobni/internet/olomouc) | 4 / 4 / 4 / 0 / 0 / 0 / 0 | 4 / 4 / 4 / 0 / 0 / 0 / 0 | 10.10 / 10.10 |
| [osobni/volani/roaming/japonsko](https://www.o2.cz/osobni/volani/roaming/japonsko) | 8 / 8 / 8 / 0 / 0 / 0 / 0 | 8 / 8 / 8 / 0 / 0 / 0 / 0 | 10.11 / 10.11 |
| [podnikatele-a-firmy/volani/roaming/kanada](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/kanada) | 13 / 13 / 13 / 0 / 0 / 0 / 0 | 13 / 13 / 13 / 0 / 0 / 0 / 0 | 10.11 / 10.11 |
| [osobni/oneplay/pruvodce](https://www.o2.cz/osobni/oneplay/pruvodce) | 0 / 0 / 0 / 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 / 0 / 0 / 0 | 10.11 / 10.11 |
| [podnikatele-a-firmy/5g](https://www.o2.cz/podnikatele-a-firmy/5g) | 0 / 0 / 0 / 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 / 0 / 0 / 0 | 10.11 / 10.12 |
| [osobni/volani/roaming/svycarsko](https://www.o2.cz/osobni/volani/roaming/svycarsko) | 8 / 8 / 8 / 0 / 0 / 0 / 0 | 8 / 8 / 8 / 0 / 0 / 0 / 0 | 10.11 / 10.12 |
|**desktop**|153 / 153 / 153 / 90 / 73 / 0 / 0| | |
|**mobile**|145 / 145 / 145 / 90 / 73 / 0 / 0| | |

### Rozpad podle stavu stránky

- initial — 298 / 284 / 282 / 180 / 146 / 0 / 0
- settled — 298 / 298 / 298 / 180 / 146 / 0 / 0
- scroll — 298 / 298 / 298 / 180 / 146 / 0 / 0

### Co zůstalo bez verdiktu

- copilot.1 (D/M) · 0 Kč · UNCERTAIN_OFFER · reference match
- copilot.2 (D/M) · 399 Kč · MISSING_OFFER_PERIOD · reference difference
- copilot.3 (D/M) · 635 Kč · OFFER_IDENTITY_CONFLICT · reference match
- mobilni-tarify.neo-10gb.akcni (D/M) · 349 Kč · MISSING_OFFER_PERIOD · reference match
- office-365.1 (D/M) · 149 Kč · MISSING_OFFER_PERIOD · reference difference
- office-365.2 (D/M) · 289 Kč · MISSING_OFFER_PERIOD · reference difference
- office-365.3 (D/M) · 459 Kč · MISSING_OFFER_PERIOD · reference difference
- pro-mlade.1 (D/M) · 349 Kč · NOT_COMPARED · reference match
- pro-mlade.2 (D/M) · 499 Kč · NOT_COMPARED · reference match
- pro-mlade.3 (D/M) · 749 Kč · NO_CONFIRMED_COUNTERPART · reference match
- smart-tv.9 (D/M) · 199 Kč · NO_CONFIRMED_COUNTERPART · reference match
- smart-tv.10 (D/M) · 399 Kč · NO_CONFIRMED_COUNTERPART · reference match
- smart-tv.11 (D/M) · 349 Kč · NO_CONFIRMED_COUNTERPART · reference match
- smart-tv.12 (D/M) · 599 Kč · NO_CONFIRMED_COUNTERPART · reference match
- smart-tv.13 (D/M) · 499 Kč · NO_CONFIRMED_COUNTERPART · reference match
- smart-tv.14 (D/M) · 799 Kč · NO_CONFIRMED_COUNTERPART · reference match
- smart-tv.15 (D/M) · 699 Kč · NO_CONFIRMED_COUNTERPART · reference match

### Referenční částky a výstup po jednotlivých položkách

Částky v pořadí referenční sady pro daný pohled. Znak ✓ znamená načtení a přiřazení, otazník nejisté přiřazení, × ztrátu. Toto není výsledek porovnání s JSON-LD.

- oneplay desktop · 199✓, 399✓, 349✓, 599✓, 499✓, 799✓, 699✓, 200✓, 99✓
- oneplay mobile · 199✓, 399✓, 349✓, 599✓, 499✓, 799✓, 699✓, 200✓, 99✓
- hbo-max desktop · 399✓, 599✓, 549✓, 799✓, 699✓, 999✓, 899✓
- hbo-max mobile · 399✓, 599✓, 549✓, 799✓, 699✓, 999✓, 899✓
- mobilni-tarify desktop · 499✓, 349✓, 629✓, 529✓, 999✓, 799✓, 1399✓, 1199✓
- mobilni-tarify mobile · 499✓, 349✓, 629✓, 529✓, 999✓, 799✓, 1399✓, 1199✓
- office-365 desktop · 149✓, 289✓, 459✓
- office-365 mobile · 149✓, 289✓, 459✓
- datamanie desktop · 849✓, 499✓, 449✓, 349✓, 299✓, 249✓, 199✓
- datamanie mobile · 849✓, 499✓, 449✓, 349✓, 299✓, 249✓, 199✓
- oneplay-sport desktop · 599✓, 499✓, 799✓, 699✓
- oneplay-sport mobile · 599✓, 499✓, 799✓, 699✓
- optika desktop · 399✓, 899✓, 199✓, 699✓, 399✓, 599✓, 299✓, 499✓, 399✓, 549✓, 299✓, 449✓, 399✓, 449✓, 299✓, 349✓
- optika mobile · 399✓, 899✓, 199✓, 699✓, 399✓, 599✓, 299✓, 499✓, 399✓, 549✓, 299✓, 449✓, 399✓, 449✓, 299✓, 349✓
- internet-na-cesty desktop · 199✓, 399✓, 649✓, 999✓
- internet-na-cesty mobile · 199✓, 399✓, 649✓, 999✓
- machine-tarify desktop · 19✓, 56✓, 110✓, 69✓
- machine-tarify mobile · 19✓, 56✓, 110✓, 69✓
- firmy-tarify desktop · 529✓, 629✓, 799✓, 999✓, 1199✓, 1399✓
- firmy-tarify mobile · 529✓, 629✓
- chytra-zarizeni desktop · 649✓, 999✓, 249✓, 15✓, 2✓
- chytra-zarizeni mobile · 649✓, 999✓, 249✓, 15✓, 2✓
- smart-tv desktop · 9140✓, 136✓, 109✓, 1000✓, 17960✓, 12940✓, 199✓, 1000✓, 199✓, 399✓, 349✓, 599✓, 499✓, 799✓, 699✓
- smart-tv mobile · 9140✓, 136✓, 109✓, 1000✓, 199✓, 399✓, 349✓, 599✓, 499✓, 799✓, 699✓
- pro-mlade desktop · 349✓, 499✓, 749✓
- pro-mlade mobile · 349✓, 499✓, 749✓
- tarif-pro-seniory desktop · 499✓
- tarif-pro-seniory mobile · 499✓
- bezdratovy-internet desktop · 399✓, 599✓, 299✓, 499✓, 399✓, 599✓, 299✓, 499✓, 399✓, 599✓, 299✓, 499✓, 399✓, 599✓, 299✓, 499✓, 249✓
- bezdratovy-internet mobile · 399✓, 599✓, 299✓, 499✓, 399✓, 599✓, 299✓, 499✓, 399✓, 599✓, 299✓, 499✓, 399✓, 599✓, 299✓, 499✓, 249✓
- predplacena-karta desktop · 99✓, 199✓, 299✓
- predplacena-karta mobile · 99✓, 199✓, 299✓
- tarif-14gb desktop · 679✓, 799✓, 999✓, 5.6✓, 6.5✓
- tarif-14gb mobile · 679✓, 799✓, 999✓, 5.6✓, 6.5✓
- copilot desktop · 0✓, 399✓, 635✓
- copilot mobile · 0✓, 399✓, 635✓
- internet-olomouc desktop · 299✓, 499✓, 399✓, 599✓
- internet-olomouc mobile · 299✓, 499✓, 399✓, 599✓
- roaming-japonsko desktop · 199✓, 399✓, 499✓, 66.55✓, 54.45✓, 12.1✓, 9.6✓, 3.9✓
- roaming-japonsko mobile · 199✓, 399✓, 499✓, 66.55✓, 54.45✓, 12.1✓, 9.6✓, 3.9✓
- firmy-roaming-kanada desktop · 164.47✓, 329.76✓, 412.4✓, 55✓, 66.55✓, 45✓, 54.45✓, 10✓, 12.1✓, 7.93✓, 9.6✓, 3.23✓, 3.9✓
- firmy-roaming-kanada mobile · 164.47✓, 329.76✓, 412.4✓, 55✓, 66.55✓, 45✓, 54.45✓, 10✓, 12.1✓, 7.93✓, 9.6✓, 3.23✓, 3.9✓
- oneplay-pruvodce desktop · bez položek
- oneplay-pruvodce mobile · bez položek
- firmy-5g desktop · bez položek
- firmy-5g mobile · bez položek
- roaming-svycarsko desktop · 199✓, 399✓, 499✓, 42.35✓, 24.2✓, 12.1✓, 9.6✓, 3.9✓
- roaming-svycarsko mobile · 199✓, 399✓, 499✓, 42.35✓, 24.2✓, 12.1✓, 9.6✓, 3.9✓


## Nové adresy mimo sedm sad

25 unikátních adres z veřejných sitemap, 50 pohledů. Překryv s URL ze sedmi dostupných sad v tests/visible/sets je nulový. U jiných neveřejných pokusů autora to nelze garantovat. Výběr URL předem, ruční kontrola cen až po načtení. Jde o nezávislou kontrolu vykresleného textu a rolí hlavních nabídek, nikoli novou předem označenou sadu pro měření správnosti JSON-LD. Část šablon se opakuje. Statické skripty, styly a fonty byly při úspěšném načtení opakovaně použity podle URL.

Částky níže jsou v Kč. Tabulka uvádí počet potvrzených číselných položek hlavní nabídky v ustáleném pohledu. Zahrnuje staré ceny a jednotkové sazby, nezahrnuje cashback, texty FAQ, sekundární příklady ani opakování. Další sazby v rozbalitelných podmínkách firemního roamingu a modelový košík O₂ Mesh nemají sloužit jako aktuální tarifka. Nulu u stránek podpory a průvodců nepočítám jako úspěšně porovnanou cenu.

- Internet ve městech — O₂ Spolu 499 → 299, samostatně 599 → 399. Unity 300 je úspora.
- Multi Internet — 99 jednorázově a 99 měsíčně.
- Francie — MMS 6,50 pro osobní, 5,37 a 6,50 pro firemní zákazníky.
- Ostatní sledované země, osobní — Data Pas na 3, 14 a 30 dní za 199, 399 a 499. Odchozí a příchozí hovory, SMS, MMS a MB za 66,55 / 54,45 / 12,10 / 9,60 / 3,90.
- Ostatní sledované země, firemní — Data Pas 164,47 / 329,76 / 412,40. Stejné pořadí sazeb bez DPH a s DPH v párech 55 a 66,55 / 45 a 54,45 / 10 a 12,10 / 7,93 a 9,60 / 3,23 a 3,90.

| Stránka | Desktop nalezeno/cíl | Mobil nalezeno/cíl | Čas D / M |
|---|---:|---:|---|
| [osobni/internet/pardubice](https://www.o2.cz/osobni/internet/pardubice) | 4/4 | 4/4 | 10.07 / 10.07 |
| [osobni/internet/hradec-kralove](https://www.o2.cz/osobni/internet/hradec-kralove) | 4/4 | 4/4 | 10.07 / 10.07 |
| [osobni/internet/karlovy-vary](https://www.o2.cz/osobni/internet/karlovy-vary) | 4/4 | 4/4 | 10.07 / 10.07 |
| [osobni/internet/o2-mesh](https://www.o2.cz/osobni/internet/o2-mesh) | 0/0 | 0/0 | 10.08 / 10.08 |
| [osobni/internet/pruvodce/instalace-a-zapojeni-internetu](https://www.o2.cz/osobni/internet/pruvodce/instalace-a-zapojeni-internetu) | 0/0 | 0/0 | 10.08 / 10.08 |
| [podpora/oneplay](https://www.o2.cz/podpora/oneplay) | 0/0 | 0/0 | 10.09 / 10.09 |
| [podpora/oneplay/zapojeni-a-instalace](https://www.o2.cz/podpora/oneplay/zapojeni-a-instalace) | 0/0 | 0/0 | 10.09 / 10.09 |
| [podpora/oneplay/zapojeni-a-instalace/sledovani-na-webu](https://www.o2.cz/podpora/oneplay/zapojeni-a-instalace/sledovani-na-webu) | 0/0 | 0/0 | 10.09 / 10.09 |
| [podpora/volani-z-mobilu/tarify](https://www.o2.cz/podpora/volani-z-mobilu/tarify) | 0/0 | 0/0 | 10.09 / 10.10 |
| [podpora/volani-z-mobilu/tarify/multi-internet](https://www.o2.cz/podpora/volani-z-mobilu/tarify/multi-internet) | 2/2 | 2/2 | 10.09 / 10.09 |
| [podpora/moje-o2-pro-podnikatele-a-firmy/hlasovy-tarif](https://www.o2.cz/podpora/moje-o2-pro-podnikatele-a-firmy/hlasovy-tarif) | 0/0 | 0/0 | 10.09 / 10.10 |
| [podnikatele-a-firmy/bezpecnost/o2-cyber-academy](https://www.o2.cz/podnikatele-a-firmy/bezpecnost/o2-cyber-academy) | 0/0 | 0/0 | 10.11 / 10.11 |
| [podnikatele-a-firmy/cloud/pruvodce/server-housing-v-praze](https://www.o2.cz/podnikatele-a-firmy/cloud/pruvodce/server-housing-v-praze) | 0/0 | 0/0 | 10.11 / 10.11 |
| [osobni/volani/roaming/francie](https://www.o2.cz/osobni/volani/roaming/francie) | 1/1 | 1/1 | 10.11 / 10.11 |
| [osobni/volani/roaming/mexiko](https://www.o2.cz/osobni/volani/roaming/mexiko) | 8/8 | 8/8 | 10.11 / 10.11 |
| [osobni/volani/roaming/thajsko](https://www.o2.cz/osobni/volani/roaming/thajsko) | 8/8 | 8/8 | 10.11 / 10.11 |
| [osobni/volani/roaming/indie](https://www.o2.cz/osobni/volani/roaming/indie) | 8/8 | 8/8 | 10.11 / 10.11 |
| [osobni/volani/roaming/australie](https://www.o2.cz/osobni/volani/roaming/australie) | 8/8 | 8/8 | 10.12 / 10.12 |
| [osobni/volani/roaming/brazilie](https://www.o2.cz/osobni/volani/roaming/brazilie) | 8/8 | 8/8 | 10.12 / 10.12 |
| [podnikatele-a-firmy/volani/roaming/francie](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/francie) | 2/2 | 2/2 | 10.12 / 10.12 |
| [podnikatele-a-firmy/volani/roaming/mexiko](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/mexiko) | 13/13 | 13/13 | 10.12 / 10.12 |
| [podnikatele-a-firmy/volani/roaming/thajsko](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/thajsko) | 13/13 | 13/13 | 10.12 / 10.12 |
| [podnikatele-a-firmy/volani/roaming/indie](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/indie) | 13/13 | 13/13 | 10.12 / 10.12 |
| [podnikatele-a-firmy/volani/roaming/australie](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/australie) | 13/13 | 13/13 | 10.12 / 10.12 |
| [podnikatele-a-firmy/volani/roaming/brazilie](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/brazilie) | 13/13 | 13/13 | 10.12 / 10.12 |
