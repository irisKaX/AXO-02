# Společný kandidát: Collector 1.1.5 a Analyzer 1.0.4

[Zadání #10](https://github.com/irisKaX/AXO-02/issues/10) · [Výsledky podle ID](tests/reference/RESULTS-104.md) · [Balíček rozšíření](AXO-1.1.5.zip)

Všechny kontroly níže jsou **vlastní kontroly autora změn**. Nezávislé review neproběhlo.

## Výsledek na živém webu

| Stav | Ceny před | Ceny po | Všechny údaje před | Všechny údaje po |
|---|---|---|---|---|
| první | 21/80 | 69/80 | 102/375 | 342/375 |
| ustálený | 21/80 | 69/80 | 102/386 | 353/386 |
| karty v pohledu | 21/80 | 69/80 | 95/379 | 346/379 |
| otevřené FAQ | 21/80 | 70/80 | 102/386 | 355/386 |

Bez tří kontrolních stránek: ceny 69/71, všechny údaje 344/349. Kontrolní stránky: ceny 0/9, všechny údaje 9/37, beze změny.
Falešná shoda, falešná chyba ani ztracený údaj se neobjevily v žádném ze 116 běhů.

Číslo 17/80 pocházelo z odděleného modelu. Skutečný výchozí stav na webu po připuštění formátu 1.1.4 byl 21/80.
Stejný model dává s novým Analyzerem 59/80 (dříve 0/80). Staví zkrácené úryvky bez zbytku stránky, proto není odhadem pokrytí webu.

Vliv jednotlivých částí na ceny: samotný Analyzer 1.0.4 nad Collectorem 1.1.4 dá 63/80, výměna Collectoru přidá šest na 69/80.

## Proč bylo pokrytí nízké

| Příčina | Oprava | Vrstva |
|---|---|---|
| Karta používá kratší název než data („Komfort“ × „Oneplay tarif Komfort“). | Vynechané slovo musí být společné všem produktům a doložené v H1, titulku nebo nabídkách. Čísla a poslední slovo se nevynechávají. | Analyzer, `identity.js` |
| Stará a nová cena a společné období nebyly spojené. | Nejmenší blok s jednou aktuální a nejvýše jednou přeškrtnutou cenou. | Collector, `prices.js` |
| Dvě ceny × dva režimy (samostatně, v O2 Spolu) se vzájemně blokovaly. | Skupina se páruje podle režimu, fáze a role. Částka, pořadí ani URL nerozhodují. | Analyzer, `slots.js` |
| Zápisy „/ 30 dní“, „na 3 dny“, „v balíčku“, datum v názvu. | Rozšířené čtení období a podmínek. | Analyzer, `periods.js`, `offers.js` |
| Animovaná počítadla neměla důkaz dokončení. | Collector sleduje animaci. Hodnota platí až po jejím doloženém konci a druhém snímku. | Collector `counters.js`, Analyzer |
| Minuty, SMS, rychlosti a počet zařízení se nečetly. | Čtení významu a jednotky až do konce tvrzení. | Analyzer, `details.js`, `scopes.js` |

V kódu není výjimka pro konkrétní produkt, částku ani stránku. Společné testy používají vlastní názvy.

## Co zůstává NEOVĚŘENO a jaký důkaz chybí

| Údaj | Chybějící důkaz |
|---|---|
| `datamanie.10gb.akcni` (částka, měna, role) | Data stránky si odporují: název uvádí konec 30. 9. 2026, `validThrough` 30. 9. 2027. Rozpor se nově hlásí pravidlem `VALIDITY.TEXT`. **Chyba je na webu.** |
| `oneplay.komfort.samostatne` (částka, měna) | Měsíční období je jen v zavřeném FAQ. Po otevření se cena potvrdí. |
| `internet-na-cesty` (4 ceny), `tarif-pro-seniory` (1) | Název v datech nemá doložený protějšek v kartě. |
| `machine-tarify` (4 ceny) | Období nabídky není jednoznačně doložené. |

Poslední dva řádky jsou kontrolní stránky. Podle zadání jsem podle nich pravidla neladil. **Pravidla se na ně zatím nepřenášejí**, takže výsledek na dalších stránkách může být nižší než na vývojových.

## Šest nerozhodnutých případů z #9

- **Čtyři počítadla** (`control-campaign.kanaly`, `control-campaign-changed.kanaly`, `n1-finished-counter.kanaly`, `n1-finished-counter-changed.kanaly`): případy jsou statické HTML bez animace, důkaz dokončení v nich není a zůstávají NEOVĚŘENO. Dynamický důkaz ověřuje `joint.mjs` a živý Oneplay, kde se po dvou snímcích rozhodla všechna čtyři počítadla. Jeden snímek nestačí. Skončí-li animace před prvním snímkem, je třeba stránku načíst znovu.
- **Dvě měsíční sazby** (`n4-per-month`): měsíční období není v HTML u ceny doložené. Zůstávají NEOVĚŘENO.

## Vlastní kontroly

| Kontrola | Výsledek |
|---|---|
| `npm test` | 234/234 |
| `selftest`, `regression`, `joint`, `hbo` | 66/66 |
| `python tests/check.py --zip` (A–F, ochrana údajů, dělení DOM) | 42/42, shoda 9/9 souborů |
| `security`, `dom`, `prices`, `images`, `context`, `collector`, `live_guard`, `run`, `analyzer_snapshot` | prošly |
| 111 cílů s Collectorem 1.1.2, 1.1.3, 1.1.4 a 1.1.5 | shodně 54/60 rozhodnutelných, 0 falešných, 51 oprávněných NEOVĚŘENO. `check.mjs` končí kódem 1 kvůli čtyřem statickým počítadlům výše. |
| +1 Kč na živém webu, 12 stránek, obě šířky (`isolated.mjs`) | každá změna v datech i v HTML dala právě jeden rozdíl |
| HBO Max, rekonstrukce kampaně (`hbo.mjs`) | 14/14 ve dvou šířkách, s mezerou před Kč i bez, 56/56 izolovaných změn |
| HBO Max na živém webu | 7 ze 14. Zbylých sedm je z akce skončené 30. 4. 2026, kterou stránka už neukazuje. |
| ZIP ve skutečném Chromu 159 (`native.py`), Oneplay a HBO Max | PASS, oprávnění jen `activeTab` a `scripting` |

**Výkon.** Medián sběru proti 1.1.4 ve dvou měřeních: tabulka +1 % a −3 %, 1 000 karet +2 % a +12 %, rozsahy do 2 %. Zpomalení u karet je pravděpodobné, rozpětí se překrývají. Analyzer 1.0.4 je na tabulce s 800 řádky o 9 až 11 % pomalejší než 1.0.2 (asi 104 proti 95 ms).

## Ochrana údajů

Nově se skrývá heslo, PIN a kód ve volné větě („Vaše heslo je Qx7…“), pokud hodnota vypadá jako přihlašovací údaj: písmena s číslicemi, nebo aspoň čtyři číslice. **Heslo složené jen z písmen („Heslo je slunce“) a tvar „Heslo - X“ projdou dál.** Snímky nejsou anonymní.

## Zbývající rizika

- Nezávislé review a širší sada stránek chybí.
- Výsledky Analyzeru se v panelu rozšíření nezobrazují. `src/analyzer` je samostatné jádro, panel má vlastní jednodušší kontrolu a UI bylo mimo zadání.
- `hbo.py` a archivní část `analyzer_snapshot.py` neproběhly, čtyři soukromé vstupy nejsou dostupné.
- Neověřeno ručně: fyzické kliknutí na ikonu, dialog oprávnění a HTTP kontroly odkazů z rozšíření.
- Skripty z některých hostů O2 byly v testovacím prostředí blokované. Obsah doplňovaný odtud nebyl posouzen.
- Stará volba `run.py --native` v tomto Chromu nefunguje, nahrazuje ji `native.py`.

## Zopakování

```sh
npm ci && npm run build && npm test
node --test tests/reference/selftest.mjs tests/reference/regression.mjs tests/reference/joint.mjs tests/reference/hbo.mjs
node tests/reference/check.mjs
python tests/check.py --zip
node tests/reference/isolated.mjs
node tests/reference/run.mjs live --vary both --base git:3421596 --candidate git:e5fee5d --out /tmp/axo
python -B tests/native.py https://www.o2.cz/osobni/oneplay
```

SHA-256 `AXO-1.1.5.zip`: `618623f35694e1cf1d1eb916e532cd5e7a454ae4d5e2c9ca1f77bc288b0175ec`

## Doporučení

Kandidát je připravený k testování. K vydání ho zatím nedoporučuji: nejdřív nezávislé review a rozšíření pravidel na stránky, kde teď nepotvrdí žádnou cenu.
