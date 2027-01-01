# Kandidát: Collector 1.1.7 beze změny, Analyzer 1.4.0

Zadání: [rozšíření #14 po review #15](https://github.com/irisKaX/AXO-02/issues/14#issuecomment-8220349525). Posouzení návrhu a pravidla popisuje [ANALYZER-1.4.0.md](ANALYZER-1.4.0.md).

| | |
|---|---|
| Větev | `claude/issue-14-analyzer-1.4` |
| Ověřený commit kódu | `c00e27c3c2393cdaa66509b7bf08f4e3080cd810` |
| Výchozí commit | `4bf61ec95c6703c196c6c09b51f3033940fc4e41` |
| Analyzer | 1.3.0 → **1.4.0** |
| Collector, rozšíření, ZIP | 1.1.7, beze změny |

Pozdější commit na větvi přidává jen tuto zprávu a výpis měření. `git diff --stat 4bf61ec c00e27c -- src/collector extension AXO-1.1.7.zip manifest.json build.mjs` je prázdný. Nové sestavení dá stejný ZIP: `1018c0c8a4c023235d6e79b674951302295ceb52a62a93665810ee6e0498d877`.

## Scénáře z #15, stejné vstupy a zmrazená očekávání

Soubory `plan`, `focus`, `controls` a jejich očekávání jsou převzaté z review beze změny. 1 366 kontrol, výpis po ID: [1366.csv](tests/issue15/results/1366.csv).

| | 1.2.0 | 1.3.0 | 1.4.0 |
|---|---:|---:|---:|
| Falešné shody | 92 | 26 | **0** |
| Falešné neshody | 130 | 32 | **0** |
| Přehlédnuté rozdíly | 142 | 42 | **0** |
| Nadbytečné nejistoty | 278 | 88 | **0** |
| Jiný než očekávaný důvod | 74 | 22 | **0** |
| Správně | 792 | 1 198 | **1 366** |

Zhoršení proti 1.2.0: 0. Proti 1.3.0: 0. Nezbývá žádný neshodný případ. Tyto scénáře jsem při opravě znal, samy proto neprokazují chování na neznámých textech.

## Vlastní případy

[new.mjs](tests/issue15/new.mjs) má 137 testů, každý na počítači i mobilu, se stejnou a o 1 Kč vyšší deklarací. Na 1.4.0 projdou všechny, na 1.3.0 jich 70 selže a na 1.2.0 83. Hlídají alternativní období v různém pořadí, hranice dne a hodiny, FAQ jako odstavce, seznamy, tabulky a řádkování, otevřené i zavřené, počty licencí, omezení a kopie dat. Nově psané případy odhalily další chyby, které review neuvádí. Příklady: „od 1. 4. 2027 bude stát 640 Kč“ ve stejné větě, sloupce „Stávající cena“ a „Nová cena“, omezení „jen pro studenty“. Jsou opravené.

U tří čerstvě napsaných očekávání jsem se spletl a opravil je před commitem, vždy podle významu textu. Jde o hraniční půlnoc, která do platnosti patří, větu s cenou jiného tarifu a dubnovou cenu 640 Kč, která kartě opravdu odporuje.

**Změněné starší očekávání:** test „local candidate limit“ v `tests/reference/regression.mjs` vyžadoval pro 64 totožných kopií nabídky 64 nejistot. To přímo odporuje nálezu P2-2. Nabídky v testu teď mají vlastní `sku`, takže limit hlídá dál, a nový řádek vyžaduje pro totožné kopie jednu shodu.

## Nálezy z #15

| Nález | Příčina | Stav |
|---|---|---|
| P1-1 druhá cena ve sbaleném FAQ | slepený text odpovědi | opraveno, `answers.js` |
| P1-2 neurčité datum a druhy lhůt ve FAQ | FAQ mělo vlastní čtení času | opraveno, `applicability.js` |
| P1-3 dvě platná období | jen jeden začátek a konec | opraveno, seznam období |
| P1-4 jiný počet licencí | jednotka bez počtu | opraveno, `terms.js` |
| P1-5 neslučitelné časy v jednom dni | ořez na den | opraveno, přesné meze |
| P2-1 datum bonusu, „počínaje dnem“ | předmět věty podle prvního slova | opraveno |
| P2-2 zdvojená deklarace | počítání před sloučením kopií | opraveno, obě evidence zůstávají |
| P2-3 délka akce v jiném HTML | doba se četla jen z jedné struktury | opraveno |
| P2-4 dvě dolní meze | chyběl srovnatelný typ | opraveno |
| P2-5 `pro-mlade.3`, `copilot.1` | nevyužitý přepínač a zmínka na kartě | opraveno, obě ceny potvrzené |
| P2-6 první odečet | dynamický obsah ještě není ve snímku | **omezení**, viz níže |
| P3 obecný důvod | jeden kód pro různé příčiny | opraveno, `explanation` jmenuje chybějící údaj |

## Živý web O₂, 30. 12. 2026

Obě verze dostaly vždy totožné snímky. Nic nebylo BLOCKED.

| Měření | Rozsah | 1.3.0 | 1.4.0 |
|---|---|---:|---:|
| 24 známých stránek, porovnáno v ustáleném stavu | 144 snímků | 150 ze 180 | **154 ze 180** |
| 90 stránek z #15, shody se strukturovanými daty | 540 snímků | 330 | **342** |
| 90 stránek z #15, shody s FAQ | 540 snímků | 113 | 113 |
| 7 sad, 121 stránek, chybně přiřazené nebo falešné výsledky | 1 118 měření | 0 | 0 |

Sady mají 1 210 plánovaných stavů. 92 z nich se neměřilo, protože stránka nemá FAQ, které by šlo otevřít.

- **Změněné verdikty ve všech měřeních:** jen `pro-mlade.3` 749 Kč a `copilot.1` 0 Kč, z NEOVĚŘENO na shodu, na obou šířkách. Přepnutí `pro-mlade.3` na druhou rychlost dá 899 Kč a také shodu. Žádný verdikt se neztratil.
- **Neshoda** se na živém webu nehlásí žádná. Na 90 stránkách správnost všech cen nedokládá ruční reference, tu má jen 121 stránek známých sad.
- **Citlivost** (snímky 24 stránek): po umělém zvýšení deklarace o 1 Kč se všech 114 shod změnilo na neshodu +1. Zdvojení veškerých dat JSON-LD nezměnilo žádný verdikt.

Výpisy: [24-stranek.txt](tests/issue15/results/24-stranek.txt), [90-stranek.txt](tests/issue15/results/90-stranek.txt).

## Kompatibilita rozhraní, podklady z #16

`candidate-check.mjs` a `run.mjs --replay` z commitu `cbada1e` jsem spustil nad čistým stromem této větve (kód jádra c00e27c). Obě skončily kódem 0. Všech 14 uložených vstupů (7 ze zdrojového stromu, 7 ze ZIPu) přijme i verze 1.4.0, se stejnými počty stavů jako 1.3.0, a vazby na důkazy zůstaly zachované. Jde o přehrání jádra, ne o ověření panelu.

## Co zůstává neověřené

26 výskytů ve 24 stránkách, tedy 13 ID na počítači a mobilu:

| ID | Karta a deklarace | Chybějící důkaz |
|---|---|---|
| `office-365.1` až `.3` | 149/132, 289/263, 459/414 | Karta uvádí „od … / měsíc“, deklarace žádné období. Rozdíly jsou skutečné, ale nelze doložit, že jde o stejnou sazbu. |
| `copilot.2` | 399/395 | Totéž, karta uvádí „od“. |
| `copilot.3` | 635/635 | Produkt Enterprise nese nabídku s názvem „Copilot Business“. |
| `mobilni-tarify.neo-10gb.akcni` | 349/349 | Karta omezuje cenu na 12 měsíců, deklarace délku neuvádí. |
| `smart-tv.9` až `.15` | stejné částky | Deklarace mluví o tarifu s televizí Hisense, karta ne. Shodná částka vazbu nedokládá. |

## Omezení

- **Čtyři skutečné rozdíly u Microsoftu** se dál nehlásí jako neshoda. Vyřeší je jen doplnění období v datech O₂.
- **První odečet stránky** může minout bloky, které se teprve načítají. Snímek takový obsah neobsahuje, Analyzer jej nemůže doplnit. Po posunu stránky se načtou.
- **Dvě stejné viditelné karty** jednoho produktu zůstávají nejednoznačné.
- **Čtení češtiny není úplné.** Známé tvary hlídají testy, neznámá formulace může projít nepoznaná.
- **Opravy času dokládají testy.** Na dnešním webu O₂ žádná stránka kvůli nim verdikt nezměnila.
- **UI není ověřené.** Panel používá vlastní `extension/analyze.js`, jádro 1.4.0 v něm není zapojené.
- **Historické snímky** z dřívějších kol v repozitáři nejsou. Živé měření jde zopakovat jen nad novými.

## Příkazy

`chromium` a `python` musí být v PATH.

```
git checkout c00e27c3c2393cdaa66509b7bf08f4e3080cd810
npm run check:issue15
node tests/issue15/replay.mjs --before git:3fed047
AXO_ANALYZER=git:4bf61ec node --test tests/issue15/new.mjs
npm run check:final -- --offline --out /tmp/axo
node tests/issue15/live.mjs --snapshots /tmp/axo-90 --capture --out /tmp/axo-90.json
node tests/issue14/live.mjs --snapshots /tmp/axo-24 --capture --before git:4bf61ec --out /tmp/axo-24.json
node tests/visible/run.mjs --set <sada> --before git:4bf61ec --after . --out /tmp/axo-sady
sha256sum AXO-1.1.7.zip
```

`check:final --offline` na commitu c00e27c: všech 17 kroků v pořádku, kód 0. Součástí je i původních 243 testů #14 bez přeskočení a nativní test ZIPu v prohlížeči.
