# AXO #16 · Ověření napojení Page Inspectoru

**Připravenost integrace je FAIL.** Ve zdrojovém stromu a v distribuovaném ZIPu 1.1.7 volá panel původní `extension/analyze.js`. Na kontrolovaných stránkách umí zobrazit údaje ze správné karty. Při změně stránky bez nové analýzy může dál ukazovat předchozí výsledek jako „Hotovo“. Výsledky Analyzeru 1.3.0 se do panelu nedostávají.

[Issue #16](https://github.com/irisKaX/AXO-02/issues/16) · [datová cesta a mapa po oblastech](CONTRACT.md) · [výkon a paměť](PERFORMANCE.md) · [postup po #14 a návrat](PLAN.md) · [strojová data](evidence/) · [předání do #14](https://github.com/irisKaX/AXO-02/issues/14#issuecomment-8220826281)

## Výsledky a rozsah důkazů

| Zkouška | Stav | Co lze doložit |
|---|---|---|
| Ověření verze, ZIPu a původu skriptů | **PASS** | Základ `4bf61ec95c6703c196c6c09b51f3033940fc4e41`, 9/9 souborů beze změny. [Otisky a prostředí](evidence/run.json). |
| Otevření a přenos do současného panelu | **PASS** | Dva samostatné profily a instalace. [Strom](evidence/source-panel.json) a [ZIP](evidence/zip-panel.json) obsahují ID karet, zásobník, klíče vráceného objektu, vybrané hodnoty DOM a text v UI. Chrome for Testing 159.0.8154.112, skutečná akce MV3 přes CDP. |
| Obnova a izolace karet | **PASS** | Alfa 317 → Delta 428 po změně DOM, vedle zůstává Beta 562. Po navigaci ve stejné kartě se načte Gama 641. Po zavření obnova zobrazí chybu a prázdný panel. |
| Překryv dvou obnov | **PASS** | `records.changed.trace.received=2`, `calls=1`. Před odpovědí se vyprázdnily řádky. Ověřen konkrétní překryv dvou rychlých kliknutí. |
| Automatická ochrana před zastaráním | **FAIL** | `staleStates` ve stromu i ZIPu. Po změně DOM, navigaci i zavření zdroje zůstal po 500 ms při návratu do panelu starý titul, celé hlášení i „Hotovo“. Čas snímku je viditelný. `current !== session` řeší pořadí vyžádaných běhů. Změny zdroje sama relace nesleduje. |
| Spuštění a zobrazení nového jádra | **FAIL** | Skutečný návrat na L235 v `ui.js` má původní tvar. U kontrolované nabídky je v řádku deklarovaných 324 CZK a v detailu viditelných 317 Kč. Porovnání z 1.3.0 v UI chybí. |
| Samostatné přehrání a spojení se zdroji | **PASS** | [Strom](evidence/source-replay.json) i [ZIP](evidence/zip-replay.json), po sedmi snímcích. Kontroly pokrytí, identit a důkazů. Správnost cenových rozhodnutí a integrace se posuzuje odděleně. |
| Negativní a hraniční zkoušky | **PASS** | Záměna karet se stejnými počty selže na hodnotách. Přehrání odmítne původní výstup místo nového, nesprávný snímek, cizí dokument, osiřelý důkaz a neexistující zdroj ceny. [Další hranice](evidence/boundaries.json) zahrnují šířku, neplatný formát i dílčí sběr. |
| Kontrolní řetězec ochrany dat | **PASS** | Redakce se aktivovala. V testovaném snímku, výstupech obou jader a viditelném textu panelu nebyly zachovány části umělé hodnoty. Žádné uložené snímky z tohoto scénáře. Úplný audit redakce není součástí tohoto běhu. |
| Změna viewportu | **PASS** | Po obnově na 390 × 844 se v DOM, přenosu a UI změnil vybraný obrázek. Samostatné generování obrázkových náhledů více zařízení je **BLOCKED**. |
| Měření současného panelu | **PASS** | [Šest vstupů](evidence/performance.json), 18 studených otevření a 120 měřených obnov. Veřejný web měřen samostatně od lokálních šablon. |
| Kandidát #14, výkon v novém UI, reálné vizuální výstupy OG a responzivních náhledů | **BLOCKED** | Potřebují konkrétní následný kandidát, schválenou integraci nebo chybějící vstupy. `--candidate` ověřen na [samostatném checkoutu 1.2.0](evidence/external-candidate.json). |

[Review #15](https://github.com/irisKaX/AXO-02/issues/15#issuecomment-8219319512) a [původní běh ZIPu](https://github.com/irisKaX/AXO-02/blob/f13fec5bd9551107eaeec0492d619b1ce63a5433/reviews/issue-15-4bf61ec/CHROME.md) poskytly postup vyvolání akce, místo předání a výběr veřejných URL. Nový běh přímo ověřil hodnoty v jednotlivých záložkách, vstup, volanou funkci i tvar vrácených dat. Neopakuje cenový audit #14.

## Čistá reprodukce

Z kořene úplného klonu. Linux x64, Git s historií včetně základního commitu, Node 24, npm, unzip, curl a obvyklé systémové knihovny Chrome. Není potřeba sestavovat AXO ani mít přihlášený profil. Všechny zapisované výsledky posílejte do nového adresáře mimo repozitář.

```bash
git clone --branch codex/issue-16-inspector-contract https://github.com/irisKaX/AXO-02.git axo-16
cd axo-16
T=tests/issue16
OUT=$(mktemp -d)
npm ci --ignore-scripts --no-audit --no-fund --prefix "$T"
npm --prefix "$T" run verify
node "$T/run.mjs" --replay "$T/evidence/synthetic" --out "$OUT/replay"
```

`verify` bez prohlížeče přepočítá z archivovaných dat přehrání, kontroluje otisky, vazby na panel, časové řady a hraniční testy. Spustí i úmyslnou chybu a ověří konkrétní důvod ukončení. Jeho úspěch znamená reprodukci zaznamenaného stavu **včetně dvou FAIL**. `--replay` čte jen archiv 14 syntetických vstupů. Bez `--candidate` se výchozí nové jádro spustí znovu pro kontrolu determinismu, `distinct=false`.

### Skutečný Chrome for Testing

```bash
curl -fsSL --retry 2 https://storage.googleapis.com/chrome-for-testing-public/159.0.8154.112/linux64/chrome-linux64.zip -o "$OUT/cft.zip"
unzip -q "$OUT/cft.zip" -d "$OUT"
export AXO_CHROMIUM="$OUT/chrome-linux64/chrome"
"$AXO_CHROMIUM" --version
node "$T/run.mjs" --checkCft --out "$OUT/panel"
node "$T/run.mjs" --checkCft --live --cold 3 --warm 10 --strict --out "$OUT/full"
```

Druhý běh má pro publikovanou referenci očekávaný [kód 2](evidence/strict-exit.json). `--live` přidává lokální měření a veřejné stránky O2. Samotné `--perf` měří pouze obě lokální šablony. Výkonnostní běh používá standardně ZIP, s `--source` používá zdrojový adresář. Funkční scénáře vždy projdou obě instalace. `--browser /cesta/chrome` může nahradit proměnnou prostředí. `--checkCft` odmítne jinou distribuci. Do Chrome se načítá originální adresář nebo rozbalený ZIP přes `Extensions.loadUnpacked` v novém dočasném profilu. Nepoužívat osobní profil.

### Opakování po #14

Načtěte přesné schválené SHA do samostatného čistého checkoutu. Poloha kandidáta označuje kořen repozitáře s `src/analyzer/index.js`. Příklad předpokládá připravenou cestu v `CANDIDATE`.

```bash
git -C "$CANDIDATE" rev-parse HEAD
node "$T/candidate-check.mjs" --candidate "$CANDIDATE" --out "$OUT/comparison"
node "$T/run.mjs" --replay "$T/evidence/synthetic" --candidate "$CANDIDATE" --out "$OUT/candidate-replay"
node "$T/run.mjs" --checkCft --candidate "$CANDIDATE" --live --cold 3 --warm 10 --strict --out "$OUT/candidate-native"
```

První kontrola vyžaduje odlišný otisk jádra a čistý `src/analyzer`. Ověří původní výstupy na přesně stejných vstupech. Druhá navíc vypíše výsledky podle případu v `source-replay.json` a `zip-replay.json`. Třetí získá čerstvé vstupy a změří i kandidáta v Node. Do rozšíření se kandidát nevkládá. Při změně verze nebo významu kontraktu je selhání důvodem k revizi rozhraní. Referenci lze reprodukovat s `git worktree add --detach "$OUT/control" 3fed0475039405519f9ffabd759574a4897ff936` a `CANDIDATE="$OUT/control"`. Toto je pouze historická zkouška oddělené cesty.

### Negativní kontrola a návratové kódy

```bash
node "$T/run.mjs" --negative --replay "$T/evidence/synthetic" --out "$OUT/negative"
```

- **0** znamená úspěch požadovaných testů. Bez `--strict` jsou zjištěné nedostatky panelu zapsány do `tests` v obou souborech `*-panel.json`.
- **1** znamená porušení očekávání či chybu měření. Úmyslná kontrola `--negative` musí skončit právě takto s `new report required`. Jinou chybu za úspěšnou detekci nepovažujte.
- **2** znamená, že měření doběhlo a `--strict` zamítl připravenost panelu.
- **3** označuje nedostupný vstup měření, například neúspěšnou navigaci. Chyba měření má přednost.

`a, b, changed, c, narrow, broken, empty` odpovídají dvěma kartám, změně stejného dokumentu, navigaci, zúžení, neplatným vstupům a prázdné stránce. Porovnávat pomocí `input` vždy uvnitř stejného běhu. Nové otevření vytvoří jiný čas, identifikátory a otisk. U veřejných dat je opakovatelný postup měření. Neuchovávají se kopie veřejných stránek.

## Původ dat a hranice změn

Lokální cloud blokoval veřejné O2 a distribuci CfT přes HTTP 403. [Schválený dočasný běh](https://github.com/irisKaX/AXO-02/actions/runs/52749602603) používal izolovanou větev `codex/issue-16-cft` a stejný [testovací kód](https://github.com/irisKaX/AXO-02/commit/01c24c85a356f45ed708b974ef1b71e4ed17e42b). [Uložení výsledků](https://github.com/irisKaX/AXO-02/commit/6ad3755b52101c541dab7f515bae8d3bfe4a16de) a [odstranění spouštěče](https://github.com/irisKaX/AXO-02/commit/111a2c12609eb24397deb32b962e38a9f78aadce) jsou dohledatelné. Zelený stav úlohy označuje dokončení sběru důkazů. Větev s výsledky má změny pouze v `tests/issue16/`.

```bash
git diff --exit-code 4bf61ec95c6703c196c6c09b51f3033940fc4e41 HEAD -- . ':(exclude)tests/issue16'
git status --porcelain
```

Sada úmyslně hlídá výchozí otisky, zdrojové řádky a tvar existujícího panelu. Pro skutečně integrované rozšíření bude potřeba nový profil s oddělenými otisky a pozitivním důkazem nového jádra v prohlížeči podle [plánu](PLAN.md).
