# Kandidát: Collector 1.1.7 beze změny, Analyzer 1.3.0

Zadání [#14](https://github.com/irisKaX/AXO-02/issues/14). Pravidla popisuje [ANALYZER-1.3.0.md](ANALYZER-1.3.0.md).

| | |
|---|---|
| Větev | `claude/issue-14-price-validity` |
| Ověřený commit kódu | `4bf61ec95c6703c196c6c09b51f3033940fc4e41` |
| Výchozí commit | `3fed0475039405519f9ffabd759574a4897ff936` |
| Analyzer | 1.2.0 → **1.3.0** |
| Collector, rozšíření, ZIP | 1.1.7, beze změny |

Pozdější commit na větvi přidává jen tuto zprávu a výpis měření.

## Collector a ZIP se nezměnily

`git diff --stat 3fed047 4bf61ec -- src/collector extension AXO-1.1.7.zip manifest.json build.mjs` je prázdný. Změny jsou jen v `src/analyzer`, `tests/issue14`, dokumentaci a ve skriptech `package.json` (`check:issue14`, verze zůstává 1.1.7). Nové sestavení dá tentýž ZIP:

`1018c0c8a4c023235d6e79b674951302295ceb52a62a93665810ee6e0498d877`

## P1: tabulka ze zadání

Karta Jantar 273 Kč, omezení jen v názvu nabídky. Stejně na počítači i mobilu. Platná cena je ve všech případech 273 Kč z karty.

| Okamžik (Praha) | 274 Kč před | 274 Kč po | 273 Kč před | 273 Kč po |
|---|---|---|---|---|
| 31. 1. 2027 23:59:59,999 | neshoda +1 | `ANNOUNCED_PRICE` | shoda | `ANNOUNCED_PRICE` |
| 1. 2. 2027 00:00 | neshoda +1 | neshoda +1 | shoda | shoda |
| 31. 3. 2027 23:59:59,999 | neshoda +1 | neshoda +1 | shoda | shoda |
| 1. 4. 2027 00:00 | neshoda +1 | `PAST_PRICE` | shoda | `PAST_PRICE` |

Nové sady mají 243 testů. Na výchozí verzi 207 z nich selže a 36 projde, na nové projdou všechny. Číslo 207 není počet samostatných chyb: jde hlavně o obměny téže příčiny v různých zápisech a místech, část testů hlídá i nové údaje ve výstupu.

Nové testy odhalily ještě jednu starší chybu. Datum z odstavce nad cenou se ve sbalené odpovědi FAQ ztratilo a ohlášených 249 Kč se hlásilo jako neshoda už před 1. 2. 2027. Týkalo se to odpovědi psané v odstavcích, ne tabulky, kterou má dnešní stránka Oneplay. Je opravená.

## 24 známých URL, totožné snímky pro obě verze

30. 12. 2026, 144 snímků (24 stránek, 2 šířky, 3 stavy). Nic nebylo BLOCKED. Výpis po ID: [24-stranek.txt](tests/issue14/results/24-stranek.txt).

| Ustálený stav | Analyzer 1.2.0 | Analyzer 1.3.0 |
|---|---:|---:|
| Porovnatelné výskyty | 180 | 180 |
| Porovnáno | 146 | 150 |
| Falešná shoda | 0 | 0 |
| Falešná neshoda | 0 | 0 |
| Skutečný rozdíl označený jako neshoda | 0 z 8 | 0 z 8 |

- **Změněné verdikty:** `pro-mlade.1` 349 Kč a `pro-mlade.2` 499 Kč, na obou šířkách z NEOVĚŘENO na shodu. Jiný verdikt se nezměnil, žádný se neztratil.
- **Změny webu:** proti referenci z #13 se žádná očekávaná cena nezměnila.
- **Skutečné rozdíly na webu O2**, které Analyzer nadále neoznačí jako neshodu: Microsoft Basic, Standard, Premium a Copilot Business.

Na živém webu jsem navíc spustil obě verze nad všemi 121 stránkami známých sad v pěti stavech. Jediná změna verdiktu je opět `pro-mlade.1` a `.2`. Žádný falešný výsledek. Žádná z těchto stránek dnes nemá datum platnosti jen v textu tak, aby to změnilo verdikt. Opravu P1 proto dokládají testy, ne živý web.

## Všech 34 výskytů bez verdiktu

Každé ID je dvakrát, na počítači a mobilu.

| ID | Karta | Deklarace | Výsledek | Důkaz, který rozhodl nebo chybí |
|---|---:|---:|---|---|
| `pro-mlade.1` | 349 | 349 | **shoda** | Porovnání bránila věta „S Unity můžete ušetřit 300 Kč“, čtená jako druhá cena. Název, období i jediná nabídka jsou doložené. |
| `pro-mlade.2` | 499 | 499 | **shoda** | Totéž. |
| `pro-mlade.3` | 749 | kandidáti 749 a 899 | NEOVĚŘENO | Karta se jmenuje „Neomezená data“, deklarace „YOU NEO 30 Mb/s“ a „YOU NEO Max 5G“. Společný název chybí. |
| `mobilni-tarify.neo-10gb.akcni` | 349 | 349 | NEOVĚŘENO | Karta omezuje cenu „na 12 měsíců“, deklarace délku neuvádí. Porovnání by odporovalo stávajícímu testu, který tento případ vyžaduje nechat otevřený. |
| `office-365.1` | 149 | 132 | NEOVĚŘENO | Viz níže. |
| `office-365.2` | 289 | 263 | NEOVĚŘENO | Viz níže. |
| `office-365.3` | 459 | 414 | NEOVĚŘENO | Viz níže. |
| `copilot.1` | 0 | 0 | NEOVĚŘENO | Deklarace mluví o „ceně doplňku k licencím Microsoft 365“, karta podmínku neuvádí. |
| `copilot.2` | 399 | 395, další kandidát 635 | NEOVĚŘENO | Deklarace nemá období, karta uvádí „od“. Název „Copilot Business“ navíc nese i nabídka za 635 Kč. |
| `copilot.3` | 635 | 635 | NEOVĚŘENO | Nabídka u produktu Enterprise se jmenuje „Copilot Business“. Data si odporují. |
| `smart-tv.9` až `.15` | 199, 399, 349, 599, 499, 799, 699 | 7 nabídek se stejnými částkami | NEOVĚŘENO | Karty se jmenují „Komfort“, „Extra Zábava“ atd., deklarované produkty „Oneplay tarif … s chytrou televizí Hisense“. Karta vazbu na televizi neuvádí. Shodná částka není důkaz. |

**Microsoft.** Licence, produkt i „bez DPH“ doložené jsou a nabídka je u každého produktu jedna. Chybí období. Karta uvádí „od 149 Kč / měsíc“, deklarace jen částku. Stránka sama píše, že u plánů Basic a Standard lze zvolit „platbu s měsíčním nebo ročním intervalem“, a „od“ znamená nejnižší z více cen. Nelze tedy doložit, ke které variantě 132 Kč patří. Domýšlet měsíční sazbu zadání zakazuje. Zpráva teď u ceny uvádí obě hodnoty i to, co chybí.

Jiný sběr by těchto 30 výskytů nevyřešil: chybějící údaj na stránce není. Doplnit ho může jen O2 v JSON-LD (`billingDuration` nebo období v názvu, společný název karty a produktu).

## Oneplay

Test pokrývá kartu 199 i 249 Kč, FAQ otevřené, zavřené a chybějící, bez dat, s dnešní cenou, s oběma cenami v obou pořadích. Před půlnocí 1. 2. 2027 je 249 Kč jen informace. Od půlnoci je při nezměněné kartě neshoda +50 Kč, v souhrnu jednou. O₂ Spolu zůstává bez částky.

## Příkazy

`chromium` a `python` musí být v PATH.

```
git checkout 4bf61ec95c6703c196c6c09b51f3033940fc4e41
npm run check:issue14
AXO_ANALYZER=git:3fed047 npm run check:issue14
npm run check:final -- --offline --out /tmp/axo
node tests/issue14/live.mjs --snapshots /tmp/axo-24 --capture --out /tmp/axo-24.json
node tests/visible/run.mjs --set <sada> --before git:3fed047 --after . --out /tmp/axo-sady
sha256sum AXO-1.1.7.zip
```

`check:final --offline` na commitu 4bf61ec: všech 17 kroků v pořádku, kód 0. První spuštění skončilo kódem 1, protože v PATH chyběl `chromium`. Po doplnění cesty prošlo na nezměněném kódu.

## Otevřená rizika

- **Čtení češtiny není úplné.** Neznámý zápis data má skončit jako NEOVĚŘENO. Věta, která platnost popisuje úplně bez data a bez známého slova, se nepozná.
- **Přísnost.** Mimo dobu aktivace, dostupnosti nebo čerpání slevy se cena neporovná, i když by mohla platit dál.
- **Význam data.** Rozdíl mezi „cena platí“ a „aktivace možná“ se určuje podle slov ve stejné větě.
- **Žádná živá stránka zatím novou logiku nepotřebuje k jinému verdiktu**, takže se na skutečných datech O2 teprve ukáže.
- Snímky 24 stránek (13 MB) v repozitáři nejsou. Příkaz s `--capture` pořídí nové a web se mezitím může změnit.
