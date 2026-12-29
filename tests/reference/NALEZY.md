# Nálezy nezávislého ověření AXO

Měřeno 29. 12. 2026 (Europe/Prague) na veřejných stránkách www.o2.cz. Analyzer 1.0.2 `0745cf2`, Collector 1.1.2 (základ `5007156`). Postup a význam pojmů popisuje [README](README.md).

## Závěr

Na ustálené stránce AXO správně rozhodlo **63 z 386** rozhodnutelných údajů (16 %) a udělalo jednu falešnou shodu. Hned po načtení přibyly čtyři falešné chyby. **Nepotvrdilo žádnou z 80 rozhodnutelných cen**, tedy 0 ze 76 unikátních nabídek. Kontrolní stránky mimo ladění dopadly podobně, 9 z 37.

Hlavním problémem živého webu proto dnes nejsou chybné verdikty, ale mlčení. Žádný výsledek AXO nesmí číst jako „ceny jsou v pořádku“.

## Výchozí měření po stránkách

Desktop i mobil dohromady, při rozdílu platí horší výsledek. Falešné chyby jsou uvedené hned po načtení / po ustálení, ostatní sloupce po ustálení.

| Stránka | Údajů | Správně z rozhodnutelných | Ceny | Přesnost | Falešné shody | Falešné chyby | Zbytečné UNKNOWN | Opomenuto | Oprávněné UNKNOWN | Neurčité bez výsledku |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| bezdratovy-internet | 75 | 3/75 (4 %) | 0/16 | 3/3 (100 %) | 0 | 0 / 0 | 0 | 72 | 0 | 0 |
| datamanie | 39 | 5/35 (14 %) | 0/7 | 5/6 (83 %) | 1 | 0 / 0 | 0 | 30 | 0 | 3 |
| hbo-max | 49 | 15/34 (44 %) | 0/7 | 15/15 (100 %) | 0 | 4 / 0 | 17 | 2 | 11 | 0 |
| internet | 5 | 4/4 (100 %) | – | 4/4 (100 %) | 0 | 0 / 0 | 0 | 0 | 0 | 0 |
| mobilni-tarify | 32 | 3/27 (11 %) | 0/7 | 3/3 (100 %) | 0 | 0 / 0 | 0 | 24 | 0 | 5 |
| o2-mesh | 4 | 3/3 (100 %) | – | 3/3 (100 %) | 0 | 0 / 0 | 0 | 0 | 0 | 0 |
| oneplay | 39 | 4/34 (12 %) | 0/7 | 4/4 (100 %) | 0 | 0 / 0 | 2 | 28 | 0 | 5 |
| oneplay-sport | 20 | 3/18 (17 %) | 0/4 | 3/3 (100 %) | 0 | 0 / 0 | 0 | 15 | 0 | 2 |
| optika | 76 | 4/76 (5 %) | 0/16 | 4/4 (100 %) | 0 | 0 / 0 | 0 | 72 | 0 | 0 |
| predplacena-karta | 20 | 3/20 (15 %) | 0/3 | 3/3 (100 %) | 0 | 0 / 0 | 0 | 17 | 0 | 0 |
| reklamace | 5 | 4/4 (100 %) | – | 4/4 (100 %) | 0 | 0 / 0 | 0 | 0 | 0 | 0 |
| roaming | 19 | 3/19 (16 %) | 0/4 | 3/3 (100 %) | 0 | 0 / 0 | 4 | 12 | 0 | 0 |
| internet-na-cesty (kontrolní) | 18 | 3/14 (21 %) | 0/4 | 3/3 (100 %) | 0 | 0 / 0 | 0 | 11 | 0 | 4 |
| machine-tarify (kontrolní) | 17 | 3/17 (18 %) | 0/4 | 3/3 (100 %) | 0 | 0 / 0 | 0 | 14 | 0 | 0 |
| tarif-pro-seniory (kontrolní) | 7 | 3/6 (50 %) | 0/1 | 3/3 (100 %) | 0 | 0 / 0 | 0 | 3 | 0 | 1 |
| **Celkem** | **425** | **63/386 (16 %)** | **0/80** | **63/64 (98 %)** | **1** | **4 / 0** | **23** | **300** | **11** | **20** |

Duplicity 0, změny webu 0, selhání nástroje 0 ze 116 běhů. Správné výsledky tvoří hlavně texty metadat, H1, alt a konec platnosti. [Úplný výsledek včetně každé ceny a důvodu](results/2026-12-29/live-1.0.2/report.md).

## Porovnání verzí

| Změna | Sada | Nové chyby | Ztracené správné | Opravené |
| --- | --- | --- | --- | --- |
| Analyzer 1.0.1 → 1.0.2 | offline | 0 | **11** (všechny N4) | 2 |
| Collector 1.1.2 → 1.1.3 `45f0251` | offline | 0 | 0 | 0 |
| Collector 1.1.2 → 1.1.3 `45f0251` | živý web | 0 | 0 | 0 |

U Collectoru 1.1.3 byla pro test přepsána verze. **Bez přepsání Analyzer 1.0.2 vstup odmítne a offline sada ztratí 45 správných nebo oprávněně nejistých výsledků** (N11). Měření ukazuje, že 1.1.3 nezhoršil údaje potřebné pro Analyzer v této sadě. Není to review ochrany osobních údajů ani dalších oprav v 1.1.3.

Offline sada nad 1.0.2 má 76 případů a zachytila 21 falešných shod a 15 falešných chyb. Jsou to úmyslně zkoušené slabé body, ne odhad chybovosti na webu.

## Nálezy

Jména případů jsou v [cases.mjs](cases.mjs). Jeden nález se spustí například takto: `node tests/reference/run.mjs offline --pages n6-`. **Akceptační test je u každého nálezu stejný:** všechny jeho případy dají výsledek správně nebo oprávněné UNKNOWN a `control-` zůstane beze změny. Výjimka je u N1.

### N1 · Běžící počítadlo kanálů, živě falešná chyba

- **Reprodukce:** `n1-idle-counter`, `n1-running-counter`. Živě HBO Max hned po načtení, 0 proti 69, 110, 106 a 156 kanálům.
- **Kontrola:** `n1-finished-counter`, `n1-finished-counter-changed`, `n1-real-zero`, `n1-real-zero-changed`.
- **Kde se význam ztrácí:** Collector poctivě uloží číslo zobrazené v daném okamžiku. Neuloží, že se číslo ještě mění. Analyzer je bere jako konečné.
- **Co pozná jediný snímek:** nulu u prvku `d3-show--number` lze považovat za nespuštěné počítadlo. Mezihodnotu, například 58, nelze odlišit od skutečné hodnoty, protože třída je před animací, během ní i po ní stejná.
- **Nejmenší oprava:** Analyzer u takového počítadla nevydá FAIL bez dokladu, že je hodnota ustálená. Shodu potvrdit může. Úplné řešení potřebuje od Collectoru dvě čtení v čase nebo hodnotu z původní odpovědi serveru, kde konečné číslo je. To je návrh budoucího rozšíření dat, ne regrese 1.1.3.
- **Akceptační test pojistky:** `n1-idle-counter` a `n1-running-counter` bez falešné chyby, `n1-finished-counter` správně. `n1-finished-counter-changed` smí dočasně skončit UNKNOWN, správně může být až s údajem o ustálení. Obě skutečné nuly bez třídy počítadla zůstanou správně.

### N2 · Podmnožina s podmínkou v jiném prvku

- **Reprodukce:** `n2-after-wrapper`, `n2-before-wrapper`, `n2-definition-list`, `n2-increment-list`, vždy s hodnotou 110 a 25.
- **Kontrola:** `n2-plain`. Omezení ze sousední karty se nesmí přenést.
- **Kde se význam ztrácí:** v Analyzeru, `html.js` (`scopedFragments`, `readText`). Oba texty ve snímku jsou, číslo a omezení se ale vyhodnotí odděleně.
- **Nejmenší oprava:** číslo posuzovat spolu s celou položkou seznamu, dvojicí `dt/dd` nebo nejmenším společným blokem uvnitř jedné karty. Při neznámém omezení vrátit UNKNOWN.
- Na živém webu tato chyba nenastala.

### N3 · Jméno jiného tarifu v nabídce

- **Reprodukce:** `n3-price-of-tariff`, `n3-plain-genitive`, `n3-offer-word`, `n3-brand-prefix`.
- **Kontrola:** `n3-switch-mention` (přechod z tarifu X), `n3-own-name`.
- **Kde se význam ztrácí:** v Analyzeru, `ownership.js` (`subjects`). Konflikt pozná jen v několika slovosledech.
- **Nejmenší oprava:** když název nabídky obsahuje úplné jméno jiného produktu ze stejných dat, vrátit konflikt identity. Výjimkou je doložená vazba přechodu, například „při přechodu z“.
- Na živém webu tato chyba nenastala.

### N4 · Běžné formulace zbytečně končí UNKNOWN

- **Reprodukce:** `n4-valid-for` („sleva platí na prvních 6 měsíců“), `n4-per-month`, `n4-data-same`, `n4-data-other`, `n4-channels-context`.
- **Kontrola:** `n4-valid-until`, `n4-valid-for-other`, `n4-data-roaming`.
- **Kde se význam ztrácí:** v Analyzeru, `periods.js` a `scopes.js`. Texty ve snímku jsou.
- **Nejmenší oprava:** rozlišit „platí na“ (délka výhody) a „platí do“ (konec platnosti). Doplnit neutrální slova „mobilních“, „na měsíc“ a „v ČR“. Neznámá slova mají dál vést k UNKNOWN.
- Je to regrese proti 1.0.1, 11 ztracených výsledků.

### N5 · Žádná cena se nespáruje

Důvod u každé ceny je v [tabulce Ceny po jedné](results/2026-12-29/live-1.0.2/report.md). Souhrn 80 rozhodnutelných cen:

| Počet | Bezprostřední důvod | Povaha |
| --- | --- | --- |
| 69 | Jméno v datech se neshoduje s nadpisem karty | alias produktu |
| 4 | Roaming, karty v záložce mimo výřez | viditelnost (N8) |
| 4 | HBO Max, zobrazené ceně konkuruje skončená nabídka | nejasná role |
| 3 | HBO Max, deklaraci odpovídá více zobrazených cen | nejasná role |

Za prvním důvodem se skrývají další. Pokus s kopií snímků přidával chybějící důkaz postupně:

| Krok (sčítá se) | Potvrzené ceny |
| --- | --- |
| výchozí stav | 0/80 |
| známá totožnost produktu | 6/80 |
| navíc bez skončených nabídek | 10/80 |
| navíc bez produktů v tabulkách | 13/80 |

**Samotná oprava názvů tedy nestačí.** Zbylým 67 cenám chybí období, popisek nebo role. Přehled příčin a případů:

| Příčina | Případ | Nejmenší bezpečné pravidlo |
| --- | --- | --- |
| Rodina jen v datech, „Komfort“ a „Oneplay Komfort“ | `n5-family-alias` | alias povolit, když je na stránce jednoznačný a rodinu dokládá H1 nebo title |
| Jméno v podnadpisu, „NEO+ Modrý“ | `n5-subheading-name` | číst i druhý řádek hlavičky téže karty |
| „samostatně“ a „běžná cena“ | `n5-standalone-remainder` | nejdřív spárovat výslovné O₂ Spolu, pak jedinou zbylou dvojici, vždy bez použití částky |
| Produkt zopakovaný v tabulce úspor | `n5-savings-table` | tabulka nesmí zrušit jedinou kartu produktu |
| Skončená nabídka | `n5-expired-competitor` | s doloženým koncem platnosti ji vyřadit z párování a hlásit zvlášť |
| Cena „od 7. měsíce“ | `n5-price-after-discount` | číst jako období po slevě |

Kontroly jsou `n5-family-alias-changed` a `n5-other-variant`. Collector navíc mimo blok `.d3-tariff__price-comparison__box` neuvádí u ceny období, popisek ani roli. To je návrh budoucího rozšíření, ne regrese 1.1.3.

### N6 · Podmínky O₂ Spolu

- **Reprodukce:** `n6-excluded-nevyzaduje`, `n6-excluded-nezahrnuje`, `n6-excluded-nelze`, `n6-optional`.
- **Kontrola:** `n6-required`, `n6-excluded-bez`, `n6-none`.
- **Kde se význam ztrácí:** v Analyzeru, `offers.js` (`conditions`). Seznam záporů tyto formulace neobsahuje a výskyt „O₂ Spolu“ se pak bere jako povinná podmínka.
- **Nejmenší oprava:** otočit logiku. Povinnou podmínku přiznat jen známým kladným formulacím, vše ostatní s „O₂ Spolu“ vrátit jako UNKNOWN.
- Na živém webu tato chyba nenastala.

### N7 · Nový, tabulka budoucích cen, skrytá past

- **Reprodukce:** `n7-future-price-table`, struktura FAQ na `/osobni/oneplay` s cenami od 1. 2. 2027.
- **Kontrola:** `n7-current-price-table`.
- **Kde se význam ztrácí:** v Analyzeru, `html.js` (`tableCards`). Datum ze záhlaví „Nová cena od“ se nepřenese do dalšího sloupce „Cena v O2 Spolu“.
- **Důsledek:** dnes chybu zakrývá N5. **Jakmile se opraví názvy, AXO ohlásí falešnou chybu 399 proti 349.** Opravit zároveň s N5 nebo dřív.
- **Nejmenší oprava:** tabulku s budoucím datem v záhlaví nepoužít pro dnešní cenu.

### N8 · Nový, výsledek závisí na posunu stránky

- **Reprodukce:** `n8-open-panel-below-fold`. Živě roaming, produkty jsou nahoře UNKNOWN a po posunutí ke kartám se část potvrdí.
- **Kontrola:** `n8-open-panel-in-view`, `n8-closed-panel`.
- **Kde se význam ztrácí:** v Analyzeru, `report.js` (`visibility`). Otevřenou záložku mimo výřez považuje za nejistou.
- **Nejmenší oprava:** poloha mimo výřez není důkaz skrytí. Rozhodovat podle toho, zda je panel otevřený.

### N9 · Nový, jiné částky na kartě

- **Reprodukce:** `n9-unit-price`, `n9-unit-price-changed`, `n9-credit` (cena SMS, kredit). Živě také voucher za 1 Kč a „300 Kč měsíčně zpět“.
- **Kontrola:** `n9-no-other-amount`.
- **Kde se význam ztrácí:** Collector částky uloží, Analyzer je nechá soutěžit s prodejní cenou.
- **Nejmenší oprava:** částku s výslovnou jednotkou (za SMS, za minutu) nebo popisem kredit či voucher nepovažovat za cenu tarifu.

### N10 · Nový, rozporné datum akce, živě falešná shoda

- **Reprodukce:** `n10-contradiction`. Živě Datamanie 10 GB, název „do 30.09.2026“ a `validThrough` 2027-09-30.
- **Kontrola:** `n10-expired`, `n10-active`.
- **Kde se význam ztrácí:** v Analyzeru, `validity.js`. Čte jen `validThrough`.
- **Nejmenší oprava:** výslovné datum v názvu porovnat s `validThrough`. Při rozporu nevydat PASS a rozpor ukázat.

### N11 · Nový, Analyzer přijme jen Collector 1.1.2

Collector 1.1.3 skončí jako `UNSUPPORTED_INPUT` bez jediného výsledku. Před společným vydáním musí Analyzer novou verzi výslovně přijmout. Akceptační test je porovnání Collectoru výše bez `--accept-as` a bez ztráty.

### Bez pravidla v AXO

Analyzer nemá pravidlo pro základ slevy, minuty, SMS, počet zařízení ani kredit. V referenci jde o 21 základů slevy a 18 dalších vlastností. Nejde o chybu párování, ale o hranici dnešního rozsahu.

## Doporučené pořadí oprav Analyzeru

1. **N6, N3, N2, N10 a pojistka N1.** Odstraní chybná rozhodnutí, v nejistotě stačí UNKNOWN.
2. **N11**, před spojením s Collectorem 1.1.3.
3. **N7 společně s názvy produktů z N5.** Nikdy ne názvy samotné.
4. **N8, N4 a N9.**
5. **Zbytek N5**, tedy období, role a skončené nabídky.

Po každém kroku spusťte offline porovnání. Nová chyba ani ztráta nesmí být žádná.

## Pro webeditora · obsahové nesrovnalosti O₂

Ověřeno 29. 12. 2026. Porovnává se text stránky a strukturovaná data (JSON-LD) téže adresy.

| Stránka | Na stránce | Ve strukturovaných datech |
| --- | --- | --- |
| [HBO Max](https://www.o2.cz/osobni/oneplay/hbo-a-max) | běžné ceny 399, 599/549, 799/699 a 999/899 Kč, akce „0 Kč na první měsíc“ uvedená není | navíc 7 akčních nabídek 199, 399/349, 599/499 a 799/699 Kč s koncem platnosti 30. 4. 2026 |
| [Datamanie](https://www.o2.cz/osobni/volani/datamanie), NEO | akční cena 499 Kč se stále zobrazuje | akce skončila 30. 9. 2026 |
| Datamanie, 100 GB | akční cena 349 Kč se stále zobrazuje | akce skončila 30. 9. 2026 |
| Datamanie, 10 GB | akční cena 249 Kč | název říká „do 30.09.2026“, platnost 30. 9. 2027 |
| [Optika](https://www.o2.cz/osobni/internet/optika), 250 Mb/s | cena samostatně od 7. měsíce 449 Kč | název nabídky uvádí slevu z běžné ceny 549 Kč |
| [Bezdrátový internet](https://www.o2.cz/osobni/internet/bezdratovy-internet), všechny 4 rychlosti | cena samostatně na prvních 6 měsíců 399 Kč | název zvýhodněné nabídky uvádí slevu z běžné ceny 299 Kč |
| [Mobilní tarify](https://www.o2.cz/osobni/volani/mobilni-tarify), NEO+ 10 GB | 349 Kč na 12 měsíců | omezení na 12 měsíců chybí |

**HBO Max znovu ověřeno.** Sedm akčních nabídek je podle vlastních dat prošlých a stránka je neukazuje. Že mají být z dat odstraněné, je pravděpodobné, ale jisté není. Chybí interní podklad, zda akce skončila, nebo byla prodloužena a datum se neaktualizovalo. U Datamanie stejně tak nelze z webu poznat, zda je chybné datum, nebo zobrazená cena.

**K 1. 2. 2027** stránka Oneplay ohlašuje nové ceny 249, 449/399, 649/549 a 879/779 Kč. Ve stejný den je potřeba změnit i strukturovaná data.

## Neověřeno

- **Detail zařízení se splátkami.** Vede na `eshop.o2.cz`, který byl z tohoto prostředí nedostupný a který AXO nepodporuje. Splátky jsou zachycené jen v tabulce FAQ na stránce O2 Mesh.
- **Přihlášený uživatel, jiné prohlížeče než Chromium, ovládání rozšíření v Chromu.** Nástroj volá sestavený Collector a Analyzer přímo.
- **Soukromý archiv HBO Max.** Nebyl k dispozici. Čísla vycházejí jen z živého webu.
- **Zveřejněné testy projektu** jsem znovu nespouštěl, protože se produkční kód nezměnil.
- N2, N3 a N6 jsou doložené jen vlastními příklady, na prošlých stránkách se neprojevily.
