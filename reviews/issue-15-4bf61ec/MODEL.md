# Lokální srovnání rozhodnutí o ceně

[Závěr](REVIEW.md) · [Tabulka po jednotlivých kontrolách](MATRIX.csv) · [Ukázky vstupů a dohledatelné výsledky](evidence/examples.json) · [Postup](REPRO.md)

## Co je v číslech

Očekávání jsem uložil před během každé vlny. První vlna zahrnuje přesnou reprodukci z #13 a vlastní rozšíření. Druhá izoluje příčiny pozorovaných selhání. Třetí přidává kontroly s rozdílem 1 Kč k nejasným nabídkám. Zahrnuji všechny tři vlny, včetně hraničních očekávání. Nejde o odhad chybovosti běžných webů.

| Vlna | Předem zapsané vstupy a očekávání | HTML na šířku | Kontroly na obou šířkách | Výstup |
|---|---|---:|---:|---|
| 1 | [ddb878a](https://github.com/irisKaX/AXO-02/commit/ddb878a88946261fa418f84eac06eafdbc931d89) · [plán](plan.mjs) · [očekávání](expectations.jsonl) | 190 | 1 084 | [obě verze](evidence/model.jsonl) |
| 2 | [984ad9e](https://github.com/irisKaX/AXO-02/commit/984ad9e64883b128c72c949e9dcf7441cdab7829) · [plán](focus.mjs) · [očekávání](focus.jsonl) | 70 | 220 | [obě verze](evidence/focus.jsonl) |
| 3 | [d2cc7c0](https://github.com/irisKaX/AXO-02/commit/d2cc7c0d33f12f2f7ee7a06b72bb4729c797ca2b) · [plán](controls.mjs) · [očekávání](controls.jsonl) | 31 | 62 | [obě verze](evidence/controls.jsonl) |

582 lokálních sběrů, 1 198 různých vstupů po nastavení času v rámci jednotlivých vln, 1 366 hodnocení. Řádek je kombinace scénáře, šířky, času, karty a zdroje. Některé kontroly sdílejí snímek. URL lokálního dokumentu je jen původ pro izolovaný prohlížeč. Všechny požadavky jsou obslouženy lokálně. Do webu O₂ se nezapisuje.

Sběr dělá skutečný sestavený Collector. Rozhodnutí vychází z viditelné karty. Obě jádra dostávají tentýž objekt. Po každém volání kontroluji otisk vstupu. Čas snímku je pevný, zatímco čas procesu při druhém volání posouvám z roku 2020 na 2035. Žádná ze 2 732 dvojic hodnocení nezměnila sledovaný výsledek. Každý vyhodnocený rozdíl má správné znaménko a velikost vůči použité deklaraci. To ještě nezaručuje, že se deklarace směla porovnat.

## Bilance vůči předem zapsané referenci

| Ukazatel | Analyzer 1.2.0 | Analyzer 1.3.0 |
|---|---:|---:|
| Správná shoda z očekávaných shod | 180/290 | 248/290 |
| Zachycený rozdíl ze skutečných rozdílů | 276/418 | 376/418 |
| Přehlédnutý rozdíl | 142/418 | 42/418 |
| Nepotvrzená platná shoda | 110/290 | 42/290 |
| Falešné shody ze všech vydaných shod | 92/272 | 26/274 |
| Falešné neshody ze všech vydaných neshod | 130/406 | 32/408 |
| Odůvodněné NEOVĚŘENO ze všech očekávaných nejistot | 78/182 | 122/182 |
| Nadbytečné NEOVĚŘENO ze všech vydaných nejistot | 278/356 | 88/210 |
| Správně označená budoucí cena | 106/248 | 232/248 |
| Správně označená ukončená cena | 80/148 | 148/148 |
| Mezera mezi dvěma obdobími, bez verdiktu | 0/8 | 8/8 |
| Zdroj chybí a nedošlo k porovnání | 72/72 | 72/72 |
| Chybějící cílová cena na kartě | 0/1 366 | 0/1 366 |
| BLOCKED | 0/1 366 | 0/1 366 |

Řádky mají různé jmenovatele a překrývají se. Při shodné opakované větě s totožnou částkou počítám jeden závěr za zdroj a kartu. V surovém výstupu zůstávají obě srovnání. Skript `replay.mjs` u takového případu hlásí přísnou odchylku `FAIL+FAIL`. Čtyři takové řádky v 1.3.0 mají jediný započtený rozpor, proto je [vyhodnocení](tally.py) počítá jako správně zachycený rozdíl. Reference zůstala beze změny. V 1.3.0 odpovídá 434 dříve chybných klasifikací předepsanému výsledku, 28 dříve správných se zhoršilo. Podrobnosti jsou níže.

Z 88 nadbytečných nejistot 1.3.0 je 38 místo shody, 38 místo rozdílu, 4 místo oznámení budoucí ceny a 8 místo určení mezery. V mezeře nevznikl falešný verdikt, ale důvod `CONFLICTING_VALIDITY` je chybný. Další 4 shody a 4 rozdíly byly mylně označeny jako minulost. Ze 182 očekávaných nejistot jich 22 skončilo shodou, 24 neshodou a 14 nepodloženým vyřazením podle času. Z budoucích cen byly 4 potvrzeny a 8 odmítnuto jako neshoda. Všechny počty vycházejí z [MATRIX.csv](MATRIX.csv), sloupce obsahují i původní kódy a počet karet s rozporem.

## Co funguje

**Původní P1 z #13.** Zachoval jsem HTML, ProductGroup Video, variantu Jantar, kartu 273 Kč za měsíc samostatně s DPH, deklaraci 274 Kč, šest názvů, dvě šířky a čtyři časy 09.00 UTC. Počty neshod níže jsou ze dvou šířek na den v pořadí 10. 9. 2026, 30. 12. 2026, 2. 2. 2027, 2. 4. 2027.

| ID | Rozsah uvedený jen v názvu | 1.2.0 | 1.3.0 a očekávání |
|---|---|---|---|
| old-0 | 01.02. až 31.03.2027, oba roky vypsány | 2 2 2 2 | 0 0 2 0 |
| old-1 | 1. 2. až 31. 3. 2027, oba roky vypsány | 2 2 2 2 | 0 0 2 0 |
| old-2 | do 30. 9. 2026 | 2 2 2 2 | 2 0 0 0 |
| old-3 | od 1. 2. 2027 | 2 2 2 2 | 0 0 2 2 |
| old-4 | od 1. února 2027 | 0 0 0 0 | 0 0 2 2 |
| old-5 | do 30. září 2026 | 0 0 0 0 | 2 0 0 0 |

Klasifikace včetně stavu mimo platnost je správná ve 48/48 oproti 10/48. Další jednoduchý Product s 273 i 274 Kč v `jantar-0/1` vyšel ve 24/24 oproti 12/24. Aktivní čas je od 31. 1. 2027 23.00 UTC včetně do 31. 3. 2027 22.00 UTC bez tohoto okamžiku. Ověřeno −1 ms, přesně a +1 ms u obou mezí. Před začátkem žádný PASS ani FAIL, uvnitř shoda nebo +1 Kč, po posledním dni žádný verdikt.

- `spring` a `fall` testují místní 23hodinový den 28. 3. a 25hodinový den 31. 10. 2027 včetně okamžiku přechodu. `leap` ověřuje 29. 2. 2028 a `invalid` neexistující 29. 2. 2027. `offset` a `textOffset` používají +05.30 a −04.00. Jde o předem určené UTC hranice bez výpočtu kódem kandidáta.
- Samostatné meze, platnost v názvu, popisu, vnořené specifikaci, doplnění konce z `priceValidUntil`, stejné časové meze z více míst, pevné mezery a datum dokumentu v obou pořadích prošly. U skutečných dat v poli nebo popisu rozlišuje čas pro objednání a dostupnost. Uvádí `OUTSIDE_ACTIVATION` nebo `OUTSIDE_AVAILABILITY`. Délka zvýhodnění se nepoužila jako datum.
- V obou pořadích souběžných nabídek a specifikací, u sousedních produktů a shodné částky jiné varianty rozhodl správný protějšek. Měsíc proti roku, odlišná DPH a jednostranné „od“ nevedly k verdiktu. U kontrol s plně specifikovanou měsíční cenou ve třetí sadě zachyceno 40/40 rozdílů +1 Kč.
- **Oneplay** ve všech běžných kombinacích `one-*` bez duplicitních JSON-LD dává 240/240 očekávaných výsledků včetně stavu chybějícího zdroje. Před pražskou půlnocí je 249 Kč z oznámení informace, při půlnoci proti 199 Kč vznikne +50. Aktualizovaná karta 249 a stará deklarace 199 dávají −50. Sbalené, otevřené a chybějící FAQ, obě pořadí nabídky a samostatná deklarace 237 vedle FAQ vyšly správně. O₂ Spolu „Výhodněji“ zůstalo bez částky. Dva rozdíly ke stejné kartě vytvořily jedinou položku souhrnu.
- U výsledků s vazbou se pravidlo, stav a důvod v detailu shodovaly s `OFFER.AMOUNT` nebo `PRICE.STATED`. Ověřená časová struktura se u nabídky propsala do kontextu výsledku. Žádný identifikátor skutečně vydané cenové neshody se v `priceSummary.contradictions` neztratil ani nebyl započten dvakrát. Stav bez deklarace či bez protějšku může existovat bez samostatného výsledku. Konzistentní výstup může stále vycházet z chybně vybrané doby nebo jednotky.
