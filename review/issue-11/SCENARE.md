# Nezávislé scénáře a důkazy

[Verdikt](README.md) · [Přehled URL](URL.md) · [Metoda a opakování](MERENI.md)

Kontroloval jsem přesný commit `c1fea316dffa0db7fe0e2710366354822b87025b`. Všechna čísla na této stránce pocházejí z lokálního vykreslení záměrně sestavených HTML v prohlížeči. Nejde o zjištění z živé nabídky O₂. Očekávání vycházejí ze zobrazených částek, rozložení, popisků a data v zadání. Zachycení skutečného rozdílu je správný výsledek.

Vedle repozitářových sad jsem připravil 45 šablon a kombinací, 17 doplňujících případů a 10 obměn zápisu staré ceny. Pro obě šířky dohromady vzniklo 150 + 44 + 20 = **214 odečtů nebo vyhodnocení stavu**. V počtu jsou i opakované analýzy stejného snímku s jiným časem a otevření FAQ. Nejde o 214 unikátních produktů ani o odhad úspěšnosti na webu. Ochranu údajů, porušení kontraktu a pohyb počítadel jsem zkoušel zvlášť.

V první skupině jsem zaznamenal `innerText`, zdroje, chyby, roli, období, příznak aktuální nabídky, variantu, srovnání i výsledek `OFFER.AMOUNT`. U sporné viditelnosti jsem navíc vizuálně zkontroloval snímky. Souhrny cen první a druhé skupiny se mezi šířkami nelišily. V první skupině měl každý odečet prázdné `snapshot.errors` i v případech s věcně chybnou cenou.

## Oneplay podle zadání

| Tarif | Samostatně | V O₂ Spolu | Zjištění |
|---|---:|---|---|
| Komfort | 199 Kč | Výhodněji | `visibleWithoutAmount` obsahuje text a částku null |
| Extra Zábava | 399 Kč | 349 Kč | Obě varianty správně |
| Extra Sport | 599 Kč | 499 Kč | Obě varianty správně |
| Maximum | 799 Kč | 699 Kč | Obě varianty správně |

Výsledek platí se zavřenou i otevřenou tabulkou FAQ a v samostatné variantě bez FAQ i JSON-LD. Časy jsem nastavil ve vstupním `snapshot.time` před analýzou. Hranice v Praze připadá na 31. 1. 2027 ve 23:00:00 UTC.

| Obsah | 31. 1. 23:59:59 v Praze | 1. 2. 00:00:00 v Praze |
|---|---|---|
| Karta 199, data 199, FAQ „Aktuální cena“ 199 a „Nová cena od 1. 2. 2027“ 249 | Karta 199, data PASS, FAQ PASS a INFO ANNOUNCED_PRICE | Karta 199, data PASS, původní 199 je PAST_PRICE, FAQ 249 je FAIL +50 |
| Karta 199, data 249 bez omezení, věta ve FAQ 249 od února | Karta 199, data FAIL +50, FAQ INFO | Karta 199, data i FAQ FAIL +50 |
| Karta 199, data i FAQ 249 jako aktuální | Dva samostatné rozdíly +50 | Dva samostatné rozdíly +50 |
| Karta změněna na 249, data 199, tabulka jako nahoře | Karta 249, data i aktuální FAQ −50, oznámení INFO | Karta 249, data −50, FAQ 249 PASS |
| Karta 199 bez období, deklarace 249 s `validFrom=2027-02-01` | AMOUNT UNKNOWN, VALIDITY hlásí NOT_STARTED | AMOUNT FAIL +50 |
| Jen karta a sdělení Výhodněji | 199, žádné doplněné číslo | 199, žádné automatické přecenění |

Ve stejné rekonstrukci zpracované kódem z `08c47ca` chybělo u budoucích 249 samostatné INFO. Finální kód ho přidal. Samotné naplnění data na žádném z těchto vstupů nepřepsalo částku karty.

## Kde se ztratí nebo vznikne cena

### Přeškrtnutí

Na prvních dvou snímcích je zákaznická cena 317 Kč. Starých 530 je škrtnuto. Na třetím má každá částka vlastní měnu.

| Zápis ve společném cenovém boxu | Výsledek ve zdrojích a aktuálních cenách |
|---|---|
| `<s>530</s> <strong>317 Kč</strong>` | 317 jako akční **i 530 317 jako další aktuální** |
| `<del>530</del> <strong>317 Kč</strong>` | Totéž |
| `<span class="old-price">530</span> <strong>317 Kč</strong>` | Stejná chybná syntéza u sémantické třídy bez stylu |
| `<strong><s>530</s> <span>317</span> Kč</strong>` | **Pouze 530 317**, READ, promotional. Skutečných 317 chybí již v Collectoru |
| `<s>530</s>&nbsp;<b>317 Kč</b>` | 317 i 530 317, obě UNASSIGNED |
| `<s>530 Kč</s> <strong>317 Kč</strong>` | Správně previous 530 a promotional 317 |
| `<strong>530 317 Kč</strong>` | Správně 530 317 jako jedna cena. Pouhý limit velikosti by výsledek poškodil |
| `<div><s>530</s></div> <strong>317 Kč</strong>` | Aktuální 317, chybí původní hodnota s implicitní měnou |
| `<s>499</s> <b>99 Kč</b>` | Aktuální 99, chybí původní hodnota s implicitní měnou |
| `<s>1 499</s> <b>999 Kč</b>` | 999 i 1 499 999, obě UNASSIGNED |
| Starých 530 Kč škrtnuto jen CSS `text-decoration:line-through`, vedle 317 Kč | Obě current a UNASSIGNED, chybí spolehlivě přiřazená aktuální cena |

![Samostatné značky](dukazy/strike-direct.png)
![Společná značka strong](dukazy/strike-strong.png)
![Obě částky mají měnu](dukazy/strike-entire.png)

### Stejný obraz, jiná rozhodnutí

Dva stejně velké bloky ve stejném rodiči, absolutní pozice s `inset:0`. Spodní Jantar 317 Kč, nahoře neprůhledný Onyx 489 Kč. Všechny tři PNG mají stejný SHA-256 `9f6a2888f5554d76805296bc0445c5652f2c1076dbe580f1e235dd86ee3bc66c`.

| HTML a CSS | Vidět na snímku | Pozorování AXO | Srovnání se strukturovanými daty |
|---|---|---|---|
| [Obě třídy slide, z-index 1 a 2](dukazy/covered.png) | Jen 489 | Jen 489 | Obě částky PASS včetně zakryté 317. Změna jen deklarace Jantaru na 327 vede k falešnému FAIL |
| [Horní třída front slide](dukazy/otherclass.png) | Jen 489 | 317 i 489 | Obě PASS |
| [Dvě slide, z-index auto](dukazy/auto.png) | Jen 489 | 317 i 489 | Obě PASS |
| [Horní slide je prázdná a průhledná](dukazy/clear.png) | Jen 317 | Žádná, COVERED | Jantar přesto PASS |
| [Průhledné písmo](dukazy/transparent.png) | Žádná | 317 READ | PASS |
| [Pouze aria-hidden na částce](dukazy/aria.png) | 317 | Žádná | Částka je v cenových zdrojích, odfiltroval ji Analyzer |
| Částka přes CSS `::before` se stejnými pixely jako aria-hidden | 317 | Žádná | Chybí už v cenových zdrojích. Jde o omezení textového sběru |

### Čas, varianta, DPH a způsob účtování

| Viditelný vstup | Druhý zdroj nebo změna | Zjištění |
|---|---|---|
| 317 Kč / měsíc | FAQ Jantar – 317 Kč / rok | **Falešný PASS** i po otevření odpovědi |
| 317 Kč / měsíc | FAQ Jantar – 3804 Kč / rok | **Falešný FAIL** i po otevření odpovědi. Roční a měsíční sazby nemají přímý číselný protějšek |
| 317 měsíčně i 3804 ročně ve dvou boxech | FAQ 317 měsíčně | PASS u měsíční a chybné FAIL i proti roční |
| 317 Kč | FAQ Jantar – 50 Kč za SMS | Chybný FAIL. Jde o cenu jiného plnění |
| 317 Kč / měsíc | Strukturovaná cena 317 na rok | AMOUNT správně UNKNOWN kvůli konfliktu, PERIOD vykazuje rozdíl |
| 317 Kč / měsíc | JSON-LD 390 na měsíc od 1. 2. 2027, snímek 29. 12. 2026 | Nepravý rozdíl +73. VALIDITY současně říká NOT_STARTED |
| Stejná karta | JSON-LD 390 s koncem 1. 2. 2025 | Stejný nepravý rozdíl, VALIDITY hlásí EXPIRED |
| 317 Kč / GB nebo „Jednorázově 317 Kč“ | Deklarovaná běžná cena 317 na měsíc | Správně usage nebo one-time a current=false, současně nesprávná shoda OFFER.AMOUNT. PERIOD a ROLE jsou UNKNOWN |
| 317 Kč od 1. 2. 2027 v jednom řádku | Data 317 na měsíc, snímek v prosinci | following a current=false, ale v AMOUNT je PASS |
| 317 Kč, datum od 1. 2. 2027 ve vedlejším div | Stejná data | Cena již current, bez platnosti, nepravý PASS |
| 317 samostatně, 399 s popiskem „od 1. 2. 2027“ | FAQ 317 | Obě current, druhá vytváří nepravou neshodu. Collector předal datum v offer.label |
| 317 Kč do 1. 1. 2026 | Stejná částka v měsíční nabídce | Částka jako mention, přesto PASS v AMOUNT |
| 317 Kč první 3 měsíce, poté 490 Kč měsíčně | Stejná karta ve třech zápisech | Na řádku obě following, s br správně jen 317 current, ve dvou boxech obě current |
| Věta „Jantar – od 1. 2. 2027 za 349 Kč“ | Karta 317 | Chybí samostatné FAQ INFO. Varianta s datem za cenou v Oneplay funguje |
| „317 až 480 Kč“ | Bez explicitního „od“ | Zůstala pouze horní mez 480 jako limit |
| „od 317 Kč“ | FAQ 317 bez omezení | Hodnota má from=true, FAQ přes odlišnou kvalifikaci hlásí PASS |
| 317 bez DPH a 383,57 s DPH | FAQ 317 bez DPH | Správně PASS a UNKNOWN u jiné daňové báze. V archivní verzi 08c47ca bylo druhé FAIL |
| 317 bez DPH | FAQ 383,57 s DPH | Správně UNKNOWN, DIFFERENT_TAX_BASIS |
| 317 a 275 v O₂ Spolu | FAQ 317 a 265 v O₂ Spolu | Správně PASS u samostatné, FAIL −10 jen pro balíček |
| 317,50 Kč | Oba zdroje 317 | Normalizace 317.5, správně dva rozdíly −0,50 |
| 317 Kč | 317 EUR ve FAQ | AXO hlásí odlišnost, nevypočítá peněžní rozdíl napříč měnami |

### Identita a chybějící údaje

- Dvě karty 10 GB a 100 GB se stejnou částkou a v obráceném pořadí dat. Změněná cena vyvolala chybu jen u správné varianty. Prohození rozdílných cen vyvolalo dvě chyby. Částka tedy sama identitu v těchto kontrolách neurčila.
- Rozdělené číslice ve dvou značkách a měna za nimi daly 317. Chybějící, neúplný i syntakticky rozbitý JSON-LD neodstranily cenu. Při ceně 317, deklaraci 333 a FAQ 359 vznikly dvě správné samostatné neshody.
- Prostý článek s H2 Jantar a odstavcem 317 měsíčně umožnil zachytit rozdíl proti 331. Stejná dvojice prvků přímo pod main zůstala UNASSIGNED. Nadpis „Jak platit“ v article naopak stačil k přiřazení produktu tohoto jména.
- Jednoduchá tabulka se samostatnou a společnou cenou dala 317 a 275. Po přidání skupinového záhlaví s colspan nad stejné sloupce zůstaly obě UNASSIGNED. U dvou cen a jediné nejednoznačné deklarace se v základní tabulce správně nevynutila shoda podle čísla.
- Meta description „Jantar za 391 Kč“ při ceně 317 i „Oneplay Komfort za 249 Kč“ při ceně 199 nepřepsaly kartu. Výsledek META.MATCH byl UNKNOWN. Jde o mezeru v pokrytí rozporů, z těchto příkladů nelze tvrdit, že AXO vždy identifikuje stejnou variantu v metadatech.

Kontroly pro A–F a N1–N11 v původních sadách se hodnotí samostatně. Výsledky nad syntetickými vstupy neprokazují výskyt ani četnost vad v konkrétní živé nabídce.
