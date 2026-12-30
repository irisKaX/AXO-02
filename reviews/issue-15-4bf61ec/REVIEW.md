# AXO · nezávislé finální review Analyzeru 1.3.0

30. 12. 2026 · [Zadání #15](https://github.com/irisKaX/AXO-02/issues/15) · [Přejímka #14](https://github.com/irisKaX/AXO-02/issues/14) · [Předání](https://github.com/irisKaX/AXO-02/issues/14#issuecomment-8217956031) · [Původní reprodukce #13](https://github.com/irisKaX/AXO-02/blob/d5658141682c75670a08824da83e7710e9eadbcc/reviews/issue-13-3fed047/repro.md)

**Analyzer 1.3.0 dostává FAIL. Společnou integraci doporučuji ponechat pozastavenou.** Původní Jantar nyní vychází správně. Přenos opravy na jiné tvary FAQ, více období a různé jednotky zůstává nespolehlivý. Jsou doloženy falešné shody, falešné neshody i dříve správné výsledky, které se nově ztratí. K rozhodnutí stačí samotný protipříklad s totožným FAQ ve dvou strukturách HTML.

| Předmět | Stav | Rozsah |
|---|---|---|
| Analyzer 1.3.0 | **FAIL** | Pět nálezů P1. Žádný zjištěný P0. |
| Collector 1.1.7 | **Dřívější PASS zůstává v původním rozsahu** | Bez zásahu. Závislost na kontextu akce a ustálení je zdokumentovaná. |
| Skutečný ZIP v Chromu | **PASS pro spuštění a přenos snímků** | 18 různých živých URL ve dvou bězích, 43 kontrolovaných předání. |
| Zapojení 1.3.0 do UI | **Neověřeno** | ZIP importuje `extension/analyze.js`. Jádra jsem přehrál zvlášť. |
| Historické snímky z #14 | **Přesné přehrání nedoloženo** | Původní úplné snímky chybějí. Na nových totožných vstupech obou verzí se poměr 146 → 150 ze 180 opakuje. |

## Základ rozhodnutí

- [Technické nálezy P1–P3 s minimálními reprodukcemi](FINDINGS.md) · [Zkrácené příklady](evidence/examples.json).
- [Lokální testy a jejich jmenovatele](MODEL.md) · [1 366 kontrol po jednotlivých případech](MATRIX.csv).
- [Rozbor 34 otevřených výskytů a Microsoftu](LIVE.md) · [90 URL po šířkách](URL.md) · [540 stavů](STATES.csv) · [Výsledky po ID](ID.csv).
- [Chrome, důkazy a snímky obrazovky](CHROME.md) · [Reprodukční příkazy](REPRO.md) · [Výstup povinných sad](evidence/suites.json).

## Kde se rozhodnutí rozchází s viditelnou nabídkou

| Nález | Co stačí změnit | Důsledek |
|---|---|---|
| P1-1 | Sbalit FAQ se dvěma sousedními odstavci o různých cenách | Cenu od dubna AXO potvrdí nebo odmítne už v lednu. Jediné odřádkování výsledek změní. |
| P1-2 | Vést datum ve FAQ bez dne nebo jako lhůtu objednání | Nejasnost kalendáře zmizí, případně se termín objednání přisoudí ceně. |
| P1-3 | Uvést dvě oddělená platná období téže ceny | Během platnosti se deset shod a deset rozdílů změní na NEOVĚŘENO. |
| P1-4 | Uvést jednu licenci na kartě a několik v deklaraci | Jádro potvrdí stejnou částku nebo vyhlásí rozdíl mezi nesrovnatelnými jednotkami. |
| P1-5 | Uvést dva různé přesné začátky ve stejném dni | Obě meze jsou v důkazech, přesto se rozpor ztratí a vznikne cenový verdikt. |

**Modelová data** ukazují 248/290 správných shod a 376/418 správně zachycených rozdílů proti 180 a 276 ve výchozí verzi. Zůstává 26 falešných shod, 32 falešných neshod a 42 přehlédnutých rozdílů. Z 210 vydaných nejistot je 122 opodstatněných a 88 nadbytečných. Žádná cílová částka na kartě se neztratila. Jde o výběr hraničních situací včetně opakování na dvou šířkách. Nesčítám jej s měřením webu.

**Živý web** dal 180/180 dokončených pohledů, 0 BLOCKED. Na 24 známých adresách se potvrdilo 146 → 150 porovnání ze 180. Žádný dřívější verdikt se neztratil. Po posunu k nabídce bylo přiřazeno 298/298. U 25 dalších a 41 nových adres se potvrdilo 244/244 a 424/424 sledovaných hodnot hlavních cenových bloků. U osmi číselných rozdílů Microsoftu chybí důkaz stejné sazby. Ze zbývajících 30 nejistot vidím čtyři nevyužité shody na úrovni obsahu webu. Samotné společné číslo není důkaz identity.

## Integrita a architektura

- Ověřený commit [4bf61ec95c6703c196c6c09b51f3033940fc4e41](https://github.com/irisKaX/AXO-02/commit/4bf61ec95c6703c196c6c09b51f3033940fc4e41) je přímým potomkem [3fed0475039405519f9ffabd759574a4897ff936](https://github.com/irisKaX/AXO-02/commit/3fed0475039405519f9ffabd759574a4897ff936). Rozdíl činí 13 souborů, šest souborů v Analyzeru, testy #14, dokumentace a skripty v package.json. Žádná změna `src/collector`, `extension`, manifestu, `build.mjs` ani ZIPu. V obou commitech a před načtením skutečného rozšíření vychází SHA-256 ZIPu `1018c0c8a4c023235d6e79b674951302295ceb52a62a93665810ee6e0498d877`.
- [Vstupní bod](../../src/analyzer/index.js) ověří transport a připraví index důkazů. Viditelné položky vycházejí z `priceSources`, strukturované entity a vazby z grafu. `prepareValidity` čte čas snímku, sestaví meze nabídky a specifikací, oddělí neaktivní alternativy. Přes produktové párování, role a účtování vzniká `OFFER.AMOUNT`, po kontrole platnosti se k viditelné ceně připojí výsledky a FAQ přes `PRICE.STATED`. Souhrn slučuje rozpory ke stejné nabídce. Vstupní kontrakt zůstal kompatibilní. Modelové i skutečné snímky 1.1.7 přijímají obě jádra bez přejmenování verzí.
- Přínosem je jeden výpočet platnosti pro nabídku a její strukturované podklady. Oprava Unity se opírá o již pozorovanou roli úspory. V produkčním diffu jsem nenašel větvení podle konkrétní testovací URL, produktu ani částky. Komentáře a testovací data obsahují příklady. Slabým místem je druhá interpretace času u FAQ, heuristika rozsahu českých vět a absence počtu licencí v porovnávané jednotce.
- Důkazy a výstup zůstávají lokální při běhu samotného Analyzeru. Nové seznamy kandidátů opakují údaje z přijatých entit, textové meze čtou již předaný obsah. Platí závislost na redakci Collectoru. V dostupných kontrolách jsem nezjistil přenos citlivé hodnoty ani rozšíření oprávnění. Z webu ukládám filtrovaná čísla, veřejné cesty, omezený slovník, stavy a výřezy. Uvedené HTML příklady jsou výhradně smyšlené.
- Výkonnostní krok `check:final` prošel. Porovnává s 1.0.2, z tohoto kroku proto nelze získat regresi vůči 1.2.0. Průchod kandidátů pro každou otevřenou cenu a opakované čtení stejného textu jsou místa pro budoucí měření. Bez srovnatelného samostatného profilu nevyvozuji z času celého běhu zrychlení či zpomalení jádra.

## Povinné testy

| Příkaz nebo část | Výsledek | Přeskočeno | Kód |
|---|---|---:|---:|
| `AXO_ANALYZER=git:3fed047 npm run check:issue14` | 36 prošlo, 207 selhalo z 243 | 0 | 1 |
| `npm run check:issue14` | 243/243 | 0 | 0 |
| `npm run check:final -- --offline --out /tmp/axo` | 17/17 kroků, čistý checkout, dvakrát v CI | 0 kroků | 0 |
| Doplňkový místní check:final v Chromiu 156 | 16 kroků prošlo, nativní instalaci blokuje prostředí | 1 BLOCKED | 3 |
| Samostatné místní opakování native v Google Chrome 159 | N0–N3 prošly | 0 | 0 |
| Původní Node a referenční testy v check:analyzer | 234/234 a 120/120 | 0 | 0 |
| Kontroly #13 uvnitř check:analyzer | 279/279 | 0 | 0 |
| Opakování #14 uvnitř check:analyzer | 243/243 | 0 | 0 |
| Vlastní vlny 1, 2, 3 | Přísná kontrola zachytila 92, 72 a 8 odchylek | 0 | 1, 1, 1 |

V místním spravovaném Chromiu 156 administrátorská politika odmítla načíst rozbalené rozšíření. Náhradní spuštění v něm nezaložilo service worker. Omezení prohlížeče jsem neměnil. Tentýž test bez změny zdrojů prošel v místním Google Chrome 159.0.8154.112. Oba kompletní běhy v Chrome for Testing mají nezávisle kód 0. Podrobnosti jsou v [záznamu běhů](evidence/suites.json).

Výchozí 207 je počet neúspěšných testů včetně kontrol nových výstupních polí. Nejde o 207 nezávislých vad. Původní očekávání se nezměnila. Do 17 kroků vstupují také kontrola balíčku, testy Pythonu, bezpečnost, výkon, nativní spuštění a offline reference. Kroky bez vlastního čítače jednotlivých testů vykazuji pouze návratovým kódem. Online částí této přejímky je samostatný výběr #15. Veřejný recept a odkazy na běhy jsou v [REPRO.md](REPRO.md).

## Doporučení

1. Sjednotit časový důkaz pro FAQ, nabídku a specifikaci včetně původu odstavce, předmětu lhůty, neúplných dat, přesnosti a více intervalů. Rozlišit časový konflikt od neaktivní nabídky.
2. Vyžadovat kompatibilní jednotku, počet licencí, režim, DPH, období, podmínky výběru a shodný typ ceny. Úplně totožné deklarace sloučit se zachováním všech odkazů na důkazy.
3. Převzít selhávající případy jako trvalé kontroly v samostatné opravě. Ke každé změně doložit pozitivní a negativní dvojici včetně +1 Kč a tabulku všech ztracených verdiktů. Zopakovat živá měření i reálnou akci ZIPu. Teprve po samostatném schválení ověřit zapojení jádra do rozhraní.

Tato větev obsahuje výhradně review. Žádná oprava produktu, změna verze, merge, vydání nebo uzavření issue.
