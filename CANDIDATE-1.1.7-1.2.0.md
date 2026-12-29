# Kandidát Collector 1.1.7 + Analyzer 1.2.0 (#13)

Všech deset nálezů je opravených a hlídaných testem. Připraveno k nezávislému review Codexem, ne k vydání.

- **Měřený commit:** `3fed0475039405519f9ffabd759574a4897ff936`, větev `claude/issue-13-system-repair`
- **ZIP:** `AXO-1.1.7.zip`, SHA-256 `1018c0c8a4c023235d6e79b674951302295ceb52a62a93665810ee6e0498d877`, shodný se zdroji
- **collect.js:** SHA-256 `7151393c488941e579c9d63a2869442fb7f7c4253223a81600d74be44288cefc`
- **Stromy v Gitu:** `src` `707b80dca10bc0ad5a034ba9fb2ff490c43b059c`, `tests` `e976fd1cc068888db8f4c785a3dcbe5314573a92`
- Tato zpráva a výsledky jsou v pozdějším commitu, který mění jen dokumenty a naměřená data.

## Reprodukce jedním příkazem

```
git checkout 3fed0475039405519f9ffabd759574a4897ff936
npm ci && npm install --no-package-lock --prefix tests/reference
npm run check:final -- --out /tmp/axo
```

S `--offline` vynechá živý web. Kód 0 úspěch, 1 chyba, 2 nečistý strom, 3 něco nešlo změřit. Ověřeno i z čistého klonu (`--offline`, kód 0, stejný ZIP). Potřebuje příkaz `python` s Playwrightem a Chrome, jiný zadáte přes `AXO_CHROMIUM`.

## Nálezy 01–10

| Nález | Příčina a oprava | Test | Původně (`c1fea316`) | Po opravě (`3fed047`) |
|---|---|---|---|---|
| **01 · P0** údaje | Předpona slova stačila k tomu, aby hodnota prošla jako vysvětlení. Teď se skryje celý přiřazený úsek ve všech kopiích a věta smí zůstat jen podle celé konstrukce. | `privacy.mjs` 01-a až 01-f, `acceptance` secret, ZIP N1 | 14 z 16 selhalo, N1 selhal | 16/16, N1 prošel |
| **02 · P1** hranice cen | Číslo se skládalo přes hranici přeškrtnutí. Role se teď určí dřív než tisíce. 530 317 přežije. | `prices.mjs` 02, `acceptance` strike\*, genuine, ZIP N2 | 34 z 45 selhalo, N2 selhal | 45/45, N2 prošel |
| **03 · P1** viditelnost | Rozhodovaly třídy a z-index, každý modul jinak. Teď rozhoduje vykreslený obraz jednou pro všechna pravidla včetně OFFER.AMOUNT. | `visibility.mjs` 03 | 34 z 59 selhalo | 59/59 |
| **04 · P1** nesrovnatelné nabídky | Každé porovnání mělo vlastní podmínky. Teď je jedna brána: období, jednotka, služba, DPH, varianta, platnost. | `terms.mjs` 04, `acceptance` annual\*, usage, future, expired | 56 z 97 selhalo (04 a 05 dohromady) | 97/97 |
| **05 · P1** rozložení mění význam | Význam se četl z bloku, ne z věty. Teď dá stejný text stejný výsledek na řádku, po zalomení i v oddělených prvcích. | `terms.mjs` 05, `acceptance` inline, split, label | viz 04 | viz 04 |
| **06 · P1** počítadla | Klid se bral jako konec. Teď platí jen doložený konec, jinak NEOVĚŘENO. | `counters.mjs` 06, `check.mjs`, ZIP N3 | 12 z 27 selhalo, N3 selhal | 27/27, N3 prošel |
| **07 · P2** odkazy | Odkaz se nekontroloval. Teď se ověří existence, typ, příslušnost i původ jména. Jinak zůstane částka bez jména. | `contract.mjs` 07 | 12 z 13 selhalo (07 a 09), 5 z toho jen kvůli novému poli | 13/13 |
| **08 · P2** hodnocení | Párovalo se podle částky. Teď se odděleně měří nalezení, přiřazení a porovnání, po ID, s kódem 1 (chyba) a 3 (nezměřeno). | `evaluator.mjs` 08 | záměna Jantar 100 GB bez DPH za Jantar s DPH prošla | 7/7, záměna selže |
| **09 · P2** souhrny | Rozpor s FAQ byl jen u ceny. Teď je i ve výsledcích (`PRICE.STATED`), v počtech a v `priceSummary`, jednou za nabídku. | `contract.mjs` 09 | viz 07 | viz 07 |
| **10 · P3** ZIP v Chromu | Nový postup nainstaluje ZIP přes CDP, vypíše verzi a odliší produkt (1), test (2) a prostředí (3). | `tests/native/run.mjs` N0–N4 | ZIP 1.1.6: N1, N2, N3 selhaly | N0–N4 prošly, Chrome for Testing 159.0.8154.112 |

Každý test zvlášť, před opravou a po ní: [tests/issue13/RESULTS.md](tests/issue13/RESULTS.md). Přiložené minimum: původně 22 chyb z 34 na počítači i mobilu, stejně jako v běhu Codexu, teď 0 z 34. Rozdíl prostředí (Chromium 141 u Codexu, 159 tady) výsledek nezměnil.

**Oneplay (část 3.1):** 15/15. Komfort platí 199 Kč se zavřeným, otevřeným i chybějícím FAQ a bez JSON-LD. „Výhodněji“ v O₂ Spolu zůstává bez částky. Oznámených 249 Kč je do půlnoci 1. 2. 2027 v Praze jen informace, potom rozpor +50 Kč. Původní kandidát v těchto testech selhal jen na chybějícím `priceSummary`, samotné čtení měl správně.

**Čtyři případy `check.mjs`:** statický vstup nedokládá konec počítadla, takže je správně NEOVĚŘENO. Tytéž čtyři stránky s doloženým koncem musí dál dát původní verdikt. Test vyžaduje obojí.

## Živý web

121 různých adres v sedmi sadách, každá na počítači i mobilu a v pěti stavech (po načtení, ustálená, po posunu, otevřené a zavřené FAQ). Sada 6 má 23 nových adres. Adresy a očekávání byly uzavřené commitem `d32972f` před prvním měřením a potom se podle ní neladilo.

| Sada, počítač | Vidět | Přečteno | Přiřazeno | NEOVĚŘENO | Chybně | Porovnatelných | Porovnáno | Falešná shoda / rozdíl |
|---|--:|--:|--:|--:|--:|--:|--:|--:|
| Původní | 84 | 84 | 84 | 0 | 0 | 78 | 77 | 0 / 0 |
| 1 | 74 | 74 | 74 | 0 | 0 | 23 | 2 | 0 / 0 |
| 2 | 95 | 95 | 94 | 1 | 0 | 46 | 16 | 0 / 0 |
| 3 | 67 | 67 | 62 | 5 | 0 | 6 | 0 | 0 / 0 |
| 4 | 79 | 79 | 79 | 0 | 0 | 21 | 10 | 0 / 0 |
| 5 (ladilo se podle ní) | 88 | 88 | 86 | 2 | 0 | 3 | 3 | 0 / 0 |
| **6 (nezávislá)** | 100 | 100 | 100 | 0 | 0 | 0 | 0 | 0 / 0 |
| **celkem** | 587 | 587 | 579 | 8 | 0 | 177 | 108 | 0 / 0 |

Na mobilu je vidět 527 cen, správně přiřazeno 519, NEOVĚŘENO 8, chybně 0. Po adresách, šířkách a ID: [tests/visible/RESULTS-120.md](tests/visible/RESULTS-120.md).

- „Porovnatelných“ jsou ceny s protějškem v surovém JSON-LD, zjištěným samostatným skriptem a ručním spárováním.
- Některé ceny hned po načtení chybí, protože je stránka ukáže až po odrolování (ověřeno: `opacity: 0`). V ustáleném stavu jsou přečtené všechny.
- Původní reference: 116 živých a 76 místních běhů, falešné shody 0, falešné rozdíly 0, ztracené 0. 32 doložených změn jsou dvě akční ceny Datamánie, jejichž platnost v datech skončila 30. 9. 2026. Podle nálezu 05 je prošlá deklarace potvrdit nesmí.
- Kontrola +1 Kč odhalila všechny změny v datech i na kartě. Měnila se jen místní kopie.
- Skutečný rozpor na webu O2: internet v notebooku 30 GB, na kartě 536 Kč, v datech 526 Kč.

## Zbytková rizika

- **Sada 6 dokládá nové adresy, ne nové šablony.** 23 stránek tvoří místní internet, roaming a stránky bez cen. Stejné šablony má i sada 5, na které se ladilo. Jiné nepoužité stránky s cenami jsme na www.o2.cz nenašli. Televize a mobilní tarify jsou v ní jen rozcestníky bez cen, s cenami jsou v regresních sadách. Na neznámé šabloně čekejte horší výsledek: sada 5 napoprvé přiřadila 69 z 88.
- **69 ze 177 porovnatelných cen Analyzer neporovná.** Název v datech se liší od karty (36), data neuvádějí období (16) nebo jde o jinou nejistotu (17). Nehlásí shodu ani rozdíl.
- **Čtyři skutečné rozdíly tak zůstávají neodhalené:** Microsoft 365 Business Basic 149 Kč na kartě a 132 Kč v datech, Standard 289 a 263, Premium 459 a 414, Copilot Business 399 a 395. Data u nich neuvádějí období.
- **8 cen bez jistého přiřazení:** ceny uvnitř vět nebo pod nadpisem, který není názvem služby. Částka je přečtená, ale není mezi platnými cenami.
- **Chybějící popisky** u stránek vanoce, smart-tv a pro-mlade („cena zařízení“, „akontace“). Cena i produkt sedí.
- **Cena vložená přes CSS `::before`** se nesbírá. Rozpor v meta popisu končí jako NEOVĚŘENO.
- **Collector je na stránce s mnoha kartami pomalejší**, medián 629 ms proti 510 ms u 1.1.6. Ostatní případy jsou o 1 až 5 % pomalejší.
- **Panel rozšíření používá vlastní starší analýzu.** Nový Analyzer běží nad snímkem ze ZIPu mimo panel, UI bylo mimo zadání.
- **BLOCKED:** `osobni/telefony-a-zarizeni` přesměruje na eshop.o2.cz, který síť prostředí nepovoluje. Do sad nepatří a do počtů nevstupuje.

Známý otevřený P0 ani P1 nemáme.

## Všechny příkazy

| Příkaz | Kód | Sekund |
|---|--:|--:|
| `npm run build` | 0 | 0 |
| `python -B tests/package.py` | 0 | 0 |
| `sestavený ZIP a collect.js mají stejný SHA-256 jako v commitu` | 0 | 0 |
| `python -B tests/check.py --zip` | 0 | 40 |
| `npm run check:analyzer` | 0 | 214 |
| `python -B tests/security.py` | 0 | 2 |
| `python -B tests/dom.py` | 0 | 4 |
| `python -B tests/context.py` | 0 | 16 |
| `python -B tests/collector.py` | 0 | 1 |
| `python -B tests/prices.py` | 0 | 4 |
| `python -B tests/images.py` | 0 | 1 |
| `python -B tests/live_guard.py` | 0 | 6 |
| `python -B tests/run.py` | 0 | 2 |
| `python -B tests/compare.py` | 0 | 82 |
| `node tests/reference/performance.mjs` | 0 | 21 |
| `node tests/native/run.mjs --zip AXO-1.1.7.zip --out /tmp/axo/native.json https://www.o2.cz/osobni/oneplay https://www.o2.cz/osobni/volani/mobilni-tarify https://www.o2.cz/podnikatele-a-firmy/internet/internet-v-notebooku` | 0 | 42 |
| `node tests/reference/run.mjs offline --base git:c1fea316 --candidate . --out /tmp/axo/reference` | 0 | 9 |
| `node tests/reference/run.mjs live --base git:c1fea316 --candidate . --out /tmp/axo/reference-live` | 0 | 100 |
| `node tests/reference/isolated.mjs --all` | 0 | 105 |
| `node tests/visible/run.mjs --set puvodni-15 --before git:c1fea316 --after . --out /tmp/axo/visible` | 0 | 89 |
| `node tests/visible/run.mjs --set kontrolni-1 --before git:c1fea316 --after . --out /tmp/axo/visible` | 0 | 102 |
| `node tests/visible/run.mjs --set kontrolni-2 --before git:c1fea316 --after . --out /tmp/axo/visible` | 0 | 111 |
| `node tests/visible/run.mjs --set kontrolni-3 --before git:c1fea316 --after . --out /tmp/axo/visible` | 0 | 114 |
| `node tests/visible/run.mjs --set kontrolni-4 --before git:c1fea316 --after . --out /tmp/axo/visible` | 0 | 132 |
| `node tests/visible/run.mjs --set kontrolni-5 --before git:c1fea316 --after . --out /tmp/axo/visible` | 0 | 137 |
| `node tests/visible/run.mjs --set kontrolni-6 --before git:c1fea316 --after . --out /tmp/axo/visible` | 0 | 130 |

Protokoly: [evidence/1.1.7/final](evidence/1.1.7/final).
