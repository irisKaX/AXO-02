# Veřejné stránky O₂ a výkon v Google Chrome

**Nový odběr 31. 12. 2026, 10:27–10:30 UTC, Chrome 159.0.8154.58.** Dvě šířky 1 048 × 900 (DPR 2) a 390 × 844 (DPR 1), čeština a Europe/Prague. Mobil je úzký viewport téhož prohlížeče. Vždy čistý kontext bez přihlášení. Načtení, kontrola stylů a textu, postupné posunutí, čekání a návrat nahoru. Na každý snímek obě verze nad totožným JSON, v repozitáři pouze anonymizované odvozené hodnoty. Důkaz o obsahu webu platí k okamžiku měření.

[Nové měření](evidence/live.json) · [součty](evidence/public.json) · [přepočet](public.py) · [přímé porovnání s DOM](live.mjs) · [druhý odběr](evidence/detail.json) · [archivní jmenovatel](evidence/reference.json)

## Co znamená 154/180

- Původní surové snímky 24 stránek nejsou v Gitu. Přesné zopakování **historického** měření je BLOCKED. Lze auditovat počty v [původním výpisu](../../tests/issue15/results/24-stranek.txt), ID a důvody. Předem daných [24 adres](../../tests/issue14/pages.json) a [ruční reference](../../tests/visible/sets) dávají 153 a 145 očekávaných cen. U obou šířek má po 90 z nich přiřazenou deklaraci. Odečtení 13 vyjmenovaných ID na každé šířce vysvětluje staré číslo. Tím není potvrzen starý běh.
- Při novém odběru bylo načteno 48/48 zobrazení. U 180 výskytů je v textu přítomná referenční částka a v JSON-LD odpovídající číslo. Všechny prošly přiřazením k ceně podle produktu, role a dostupných vlastností reference. Samotný výskyt čísla by identitu neprokázal. Obě verze mají shodně 154 shod, 0 rozdílů a 26 bezpečně ponechaných bez porovnání. Žádné změny stavu, ztracené rozhodnutí ani falešná shoda či neshoda vůči těmto doloženým párům. Dalších 45 potvrzení vůči FAQ má dohledatelné oba důkazy. FAQ nejsou přičteny ke 180.
- Počet všech 298 ručně popsaných výskytů měří jinou věc. Při prvním odečtu je nalezeno 296 a správně přiřazeno 294. Po dalším čekání na Smart TV se v doplňkovém průchodu podařilo přiřadit i zbývající čtyři. Nezvyšuji skóre původního odečtu. V metodice se počítá samostatně i opakovaná cena v tabulce. Například 13 současných výskytů Oneplay v panelu zahrnuje sedm karet a šest výskytů z tabulky. Nelze je označit za 13 různých tarifů.

## 26 otevřených výskytů

Uvedené názvy a částky jsou z veřejné reference, vlastnosti a důvody kontroluje `byId` v novém odběru. Vždy stejné na obou šířkách.

| ID | Karta / data (Kč) | Počet | Posouzení |
|---|---|---:|---|
| `office-365.1–3` | 149/132, 289/263, 459/414 | 6 | `MISSING_OFFER_PERIOD`. Číselný rozdíl je vidět. Karta uvádí cenu od za měsíc, v nabídce chybí doložené období. |
| `copilot.2` | 399/395 | 2 | Stejný důvod. Vydání rozdílu bez důkazu stejné sazby by nebylo bezpečné. |
| `copilot.3` | 635/635 | 2 | `OFFER_IDENTITY_CONFLICT`. Vlastníkem je Enterprise, název nabídky ukazuje na Business. |
| `mobilni-tarify.neo-10gb.akcni` | 349/349 | 2 | `MISSING_OFFER_PERIOD`. Deklarace nedokládá 12 měsíců slevy. Běžná cena je zvlášť porovnána. |
| `smart-tv.9–15` | 199, 399, 349, 599, 499, 799, 699, vždy stejné číslo | 14 | `NO_CONFIRMED_COUNTERPART`. V deklaraci je vazba na Hisense, běžná karta tarifu ji sama neprokazuje. |

Čtyři různé dvojice s odlišnou částkou dávají osm výskytů, které si zaslouží redakční kontrolu u O₂. Bez doložení stejného období to nejsou prokázané zmeškané neshody AXO. Ani zbývajících 18 shodných čísel nezakládá jistotu.

## Po stránkách

První dva sloupce s čísly udávají správné přiřazení ke všem referenčním položkám na šířce. Poslední dva sloupce se týkají jen dvojic s deklarací. Nula v jmenovateli znamená, že zmrazená reference na této stránce nemá cenu pro daný pohled.

| Veřejná stránka | Desktop | Mobil | Shody D + M | Otevřené D + M |
|---|---:|---:|---:|---:|
| [bezdratovy-internet](https://www.o2.cz/osobni/internet/bezdratovy-internet) | 17/17 | 17/17 | 16 + 16 | 0 + 0 |
| [chytra-zarizeni](https://www.o2.cz/osobni/volani/data-pro-chytra-zarizeni) | 5/5 | 5/5 | 0 + 0 | 0 + 0 |
| [copilot](https://www.o2.cz/podnikatele-a-firmy/cloud/office-365/microsoft-copilot) | 3/3 | 3/3 | 1 + 1 | 2 + 2 |
| [datamanie](https://www.o2.cz/osobni/volani/datamanie) | 7/7 | 7/7 | 4 + 4 | 0 + 0 |
| [firmy-5g](https://www.o2.cz/podnikatele-a-firmy/5g) | 0/0 | 0/0 | 0 + 0 | 0 + 0 |
| [firmy-roaming-kanada](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/kanada) | 13/13 | 13/13 | 0 + 0 | 0 + 0 |
| [firmy-tarify](https://www.o2.cz/podnikatele-a-firmy/volani/mobilni-tarify) | 6/6 | 2/2 | 0 + 0 | 0 + 0 |
| [hbo-max](https://www.o2.cz/osobni/oneplay/hbo-a-max) | 7/7 | 7/7 | 7 + 7 | 0 + 0 |
| [internet-na-cesty](https://www.o2.cz/osobni/internet/internet-na-cesty) | 4/4 | 4/4 | 4 + 4 | 0 + 0 |
| [internet-olomouc](https://www.o2.cz/osobni/internet/olomouc) | 4/4 | 4/4 | 0 + 0 | 0 + 0 |
| [machine-tarify](https://www.o2.cz/osobni/internet/machine-tarify) | 4/4 | 4/4 | 4 + 4 | 0 + 0 |
| [mobilni-tarify](https://www.o2.cz/osobni/volani/mobilni-tarify) | 8/8 | 8/8 | 7 + 7 | 1 + 1 |
| [office-365](https://www.o2.cz/podnikatele-a-firmy/cloud/office-365) | 3/3 | 3/3 | 0 + 0 | 3 + 3 |
| [oneplay](https://www.o2.cz/osobni/oneplay) | 9/9 | 9/9 | 7 + 7 | 0 + 0 |
| [oneplay-pruvodce](https://www.o2.cz/osobni/oneplay/pruvodce) | 0/0 | 0/0 | 0 + 0 | 0 + 0 |
| [oneplay-sport](https://www.o2.cz/osobni/oneplay/sport) | 4/4 | 4/4 | 4 + 4 | 0 + 0 |
| [optika](https://www.o2.cz/osobni/internet/optika) | 16/16 | 16/16 | 16 + 16 | 0 + 0 |
| [predplacena-karta](https://www.o2.cz/osobni/volani/predplacena-karta) | 3/3 | 3/3 | 3 + 3 | 0 + 0 |
| [pro-mlade](https://www.o2.cz/osobni/volani/tarif-a-mobil-pro-mlade) | 3/3 | 3/3 | 3 + 3 | 0 + 0 |
| [roaming-japonsko](https://www.o2.cz/osobni/volani/roaming/japonsko) | 8/8 | 8/8 | 0 + 0 | 0 + 0 |
| [roaming-svycarsko](https://www.o2.cz/osobni/volani/roaming/svycarsko) | 8/8 | 8/8 | 0 + 0 | 0 + 0 |
| [smart-tv](https://www.o2.cz/osobni/oneplay/smart-tv) | 12/15 | 10/11 | 0 + 0 | 7 + 7 |
| [tarif-14gb](https://www.o2.cz/osobni/volani/mobilni-tarify/tarif-14gb) | 5/5 | 5/5 | 0 + 0 | 0 + 0 |
| [tarif-pro-seniory](https://www.o2.cz/osobni/volani/tarif-pro-seniory) | 1/1 | 1/1 | 1 + 1 | 0 + 0 |

## Rozlišení ztrát, načítání a rozdílů v DOM

[Opakované čtení](evidence/detail.json) a [diagnostika](evidence/diagnosis.json) jsou samostatná měření. Časy jsou v UTC u jednotlivých snímků. Každý používá oba Analyzery.

- Na Smart TV oba první průchody po obvyklém čekání shodně hlásí u `smart-tv.3` chybějící produkt. 109 Kč je v obecném textu, vazba na model 50E79S schází. Na desktopu navíc chybí `smart-tv.7` a `.8` pro model 65E81Q, splátka 199 a akontace 1 000. Stejná čísla existují i jinde. Po dalších 5 s i po posunu k modelu už je 15/15 a 11/11. Rozdíl souvisí s proměnlivým obsahem komponenty, neprokázal jsem trvalé vynechání zobrazené nabídky. Pro editora je podstatný čas snímku. Nevydávat počet právě načtených položek za záruku úplnosti celé dynamické stránky.
- První jednoduchý test přítomnosti čísel v celém textu byl příliš přísný u desetinných cen zakončených nulou. Nová zkouška připustila obě podoby. Naopak u Smart TV celostránkové slučování skupin číslic označilo šest výskytů `.11/.13/.15` jako chybějící. Při čtení konkrétních elementů jsou na obou šířkách viditelné 349, 499 a 699 Kč. Příslušné uzly nejsou oříznuté a leží v dostupné šířce. Samotné hledání čísla v souvislém textu tedy nestačí.
- V přímé kontrole hodnot přes cestu prvku sedělo 96/96 metadat, 1 496/1 496 nadpisů, 9 150/9 150 ověřovaných adres odkazů a textů, pokud zdrojem textu byl `textContent`, a 1 760/1 760 vybraných `currentSrc` a příslušných altů. Model má 9 156 záznamů odkazů. Šest nesplnilo filtr veřejné použitelné URL. U obrázků jde o podmnožinu 12 550 výskytů včetně dalších variant. Nebyly zjištěny neplatné odkazy položek na uzly nebo nálezy. Toto měří přenos konkrétních údajů, bez závěru o HTTP dostupnosti.
- Druhý odběr ověřil 302/302 vlastností OG včetně vazby na důkaz. 533 z 557 položek CTA souhlasilo přímo s `textContent`. V diagnostickém odběru opět 533. Zbylých 24 jsou vykreslená tlačítka nabídky se SVG, jedno na každém mobilním zobrazení. U všech 24 souhlasí druh prvku i viditelný `innerText`. O chování po kliknutí nelze rozhodnout.
- 180/190 textů JSON-LD se shodovalo. U zbývajících deseti bloků z pěti adres se lišilo 12 textových hodnot se známkami maskování. Číselné hodnoty polí price, lowPrice a highPrice i jejich pořadí vycházejí shodně u 190/190. Žádné původní řetězce jsem neukládal. Nesoulad textů tak neprokazuje chybnou cenu.
- Počet cenových zdrojů je širší než ruční reference i seznam cen ve výstupu. První kontrola našla číslo ve zdrojovém uzlu 774/774, druhá 777/777. Zahrnuje i obsah uzavřených odpovědí. `audit.prices[2]` v druhém souboru měří pouze totožný zápis částky po náhradě čárky tečkou. Pro cenu se posuzuje i číselná hodnota a identita.
- [Ověření čísel a vyloučených výskytů](evidence/numbers.json) v novém čtení všech 48 pohledů uzavřelo rozdíl mezi 777 kontrolovanými cenovými zdroji a 453 položkami Analyzeru. U 413 odpovídá zápis, u 40 se liší formát při stejné číselné hodnotě. Žádná doložená změna částky. Mimo výsledky zůstalo 302 sbalených, 12 zakrytých, 6 oříznutých a 4 skryté výskyty. Rozklad používá [pravidla viditelnosti](../../src/analyzer/visibility.js) a uložené geometrické příznaky. Není nezávislým pixelovým posudkem každého zakrytí. Závěr o skutečném pokrytí se opírá také o ruční referenci a kontrolu konkrétních uzlů.

Vstupní formát `byId` v `live.json` obsahuje ID, přítomnost čísla v textu, přítomnost příslušného čísla v deklaraci (null pro neporovnatelná ID), omezené příznaky deklarací pro 13 neověřených ID a vedle sebe obě hodnocení. Každé uvádí přiřazení, výrok k datům, důvod, výrok k FAQ a chybu proti referenci. `links` jsou zde vazby rozhodnutí na důkaz ceny, důkaz protějšku a stav výsledku. `sections` obsahuje počet položek, stav sekce a počty chybějících uzlů a nálezů.

## Skutečné instalace a čas

K90 na Oneplay, Mobilních tarifech, Office 365 a Smart TV po přidělení přístupu skutečnou akcí. [Složka](evidence/live-source.json) i [ZIP](evidence/live-zip.json) shodně 4/4, `done/current` a po 10 sekundách `done`. Počty aktuálních výskytů jsou 13, 7, 3 a 7. Na Oneplay první karta 199 se shodou. U mobilních tarifů 349 neověřeno, šest shod. U Office 365 i Smart TV zůstávají všechny zmíněné cílové položky neověřené. K90 samo sleduje i klienta testu. Že skutečná stránka panelu zobrazuje stav nového Inspectoru, ověřuje samostatně [native.mjs](native.mjs) na kontrolovaných dokumentech.

[Samostatný běh](evidence/perf-separate.json) na jediném běžci bez dalších testů, [stejná metodika](perf.mjs) pro starou distribuci a původní nový ZIP. Alfa je malý vstup, Sigma přidává 90 položek a tabulku. Tři nová otevření přes akci v oddělených profilech, v prvním profilu 20 obnovení. Mediány v ms, 95. percentil obnovení z 20 vzorků. Otevření zahrnuje vznik panelu, obnovení se měří přímo v panelu. Dokončení u nového jádra vyžaduje `current`, starý panel má pouze stav dokončení. Jde o čas změny DOM, nikoli fyzického vykreslení pixelů.

| Vstup a verze | Otevření | První data po obnově | Dokončení obnovy | p95 | JS halda panelu v KiB po otevření / 10 / 20 |
|---|---:|---:|---:|---:|---:|
| Alfa původní | 156,2 | 9,6 | 9,6 | 37,3 | 1 321 / 1 441 / 1 441 |
| Alfa #18 | 228,4 | 15,6 | 16,8 | 66,6 | 3 611 / 4 922 / 4 935 |
| Sigma původní | 587,7 | 320,4 | 320,4 | 357,2 | 2 930 / 3 075 / 3 076 |
| Sigma #18 | 838,1 | 428,3 | 456,5 | 500,4 | 6 792 / 7 222 / 7 252 |

Po třech vynucených GC přibylo mezi 10. a 20. obnovením 13 a 30 KiB v panelu, v kartě 9 a 28 KiB. U nové Sigmy zůstalo 6 522 DOM uzlů a 564 posluchačů. Dvacet opakování nedokládá dlouhodobý únik ani jeho vyloučení. Oproti starému panelu přibylo na Sigmě 250,4 ms při otevření a 136,1 ms při obnově. Pro nové UI doporučuji zachovat oddělený sběr, vykreslovat podrobnosti na vyžádání a hlídat odezvu s novým UI. Předem nebyl zadán limit výkonu.

Závažné je načasování zneplatnění. Při okamžité změně po obnově přišlo `outdated` u Alfy až za 996 a 998,2 ms, u Sigmy za 985,6 a 960,5 ms. Po 1 250 ms klidu za 1 a 13,2 ms. [První měření ve vytíženém cloudu](evidence/perf.json) se shoduje v projevu S2. Absolutní rychlosti obou strojů neslučuji.
