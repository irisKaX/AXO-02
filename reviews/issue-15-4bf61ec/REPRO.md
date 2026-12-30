# Jak zopakovat review #15

[Závěr](REVIEW.md) · [Nálezy](FINDINGS.md) · [Modelové testy](MODEL.md) · [Web](LIVE.md) · [ZIP](CHROME.md)

## Přesný vstup

Větev review vznikla z `4bf61ec95c6703c196c6c09b51f3033940fc4e41`. Předešlý commit `3fed0475039405519f9ffabd759574a4897ff936` je základ. Pozdější soubory předání z větve Clauda sloužily pouze pro čtení. Testy a porovnání zdrojů vyžadují plnou historii. Použil jsem Node 24, Python 3, Playwright, Chromium v PATH a na GitHubu Chrome for Testing. Lokální kontrola #14 běžela v oddělené čisté kopii s Chromium 156.0.8078.79 a Node 24.22.3.

```bash
git clone --branch codex/review-15-4bf61ec https://github.com/irisKaX/AXO-02.git axo-review
cd axo-review
R=reviews/issue-15-4bf61ec
B=3fed0475039405519f9ffabd759574a4897ff936
V=4bf61ec95c6703c196c6c09b51f3033940fc4e41
git diff --stat "$B" "$V"
git diff --exit-code "$B" "$V" -- src/collector extension AXO-1.1.7.zip manifest.json build.mjs
git show "$B:AXO-1.1.7.zip" | sha256sum
sha256sum AXO-1.1.7.zip extension/collect.js
git worktree add --detach ../axo-candidate "$V"
cd ../axo-candidate
npm ci
npm install --ignore-scripts --no-package-lock --prefix tests/reference
python -m pip install playwright
export NODE_PATH="$PWD/tests/reference/node_modules"
export AXO_CHROMIUM="$(command -v chromium)"
export PYTHONDONTWRITEBYTECODE=1
AXO_ANALYZER=git:3fed047 npm run check:issue14
npm run check:issue14
npm run check:final -- --offline --out /tmp/axo
cd ../axo-review
```

První běh #14 má očekávaný návratový kód 1. Nepoužívat ukončení celé sekvence při prvním neúspěchu. `check:final` požaduje čistý strom a v rámci vlastního testu sestaví soubory v izolované kopii a zkontroluje shodu SHA. Větev review do něj nevstupuje. Přesná instalace CfT včetně odkazu `chromium` v PATH je v [receptu CI](https://github.com/irisKaX/AXO-02/blob/70073607b2df7b68da3d9cdde5181938e77c4e66/.github/workflows/review-15.yml).

Samostatné zopakování kroku, který místní spravované Chromium zablokovalo, v čisté kandidátní kopii s Google Chrome 159 na Linuxu provedl následující příkaz. Panel i zdrojové soubory v ZIPu zůstaly beze změny. Test přegeneruje pouze své lokální snímky v evidence/1.1.7.

```bash
node tests/native/run.mjs --browser /cesta/ke/google-chrome --zip AXO-1.1.7.zip --out /tmp/axo-native-google.json
```

## Vlastní lokální kontroly

```bash
npm install --ignore-scripts --no-package-lock --prefix tests/reference
export AXO_CHROMIUM="$(command -v chromium)"
node "$R/replay.mjs"
node "$R/replay.mjs" --focus
node "$R/replay.mjs" --controls
python "$R/tally.py"
```

Každý běh odmítne rozdíl proti předem uloženému souboru očekávání. Nevolat `--freeze` při přehrávání. Návrat 1 značí odchylku kandidáta od reference, počty jsou 92/1 084, 72/220 a 8/62 před sloučením opakovaných vět FAQ. Hodnoty v [MATRIX.csv](MATRIX.csv) se reprodukují s novými otisky, protože identifikátory uzlů při každém sběru vznikají znovu. Rozsah kontrol shrnuje [MODEL.md](MODEL.md). `tally.py` ověřuje také přítomnost cen, opakování s jiným časem procesu a vazby na výsledky. Skripty přepíší pouze své výstupy v adresáři review.

Výběr s malými lokálními příklady lze vytvořit takto.

```bash
d=$(mktemp -d)
for id in answer-pair-false-1 answer-split-false-1 answer-vague-false-1 mark-true-1 mark-false-1 conflictExact-1 seats-other-1 activeOr-1
do
  DETAIL="$id" node "$R/replay.mjs" --focus > "$d/$id.detail"
done
python "$R/proof.py" "$d"
```

Bez přístupu k živému webu stačí pro přepočet uložených podkladů tyto příkazy.

```bash
python "$R/tally.py"
python "$R/live_report.py"
python "$R/chrome_report.py"
```

## Nový běh na webu

V tomto prostředí byla přímá cesta na www.o2.cz omezená. Živé sběry a ověření nativní akce proto běžely přes GitHub Actions podobně jako v #13. Pro nové měření je potřeba prostředí s přístupem k veřejnému webu a Chrome for Testing. Prohlížeč pro měření má verzi 159.0.8154.112, Linux x86_64. Modelové vstupy jsou od veřejných oddělené. Skripty pro web neodesílají formuláře a nemění stránku programovou injekcí testovacích dat.

```bash
export AXO_CHROMIUM=/tmp/chrome-linux64/chrome
node "$R/web.mjs" 0
node "$R/web.mjs" 1
node "$R/web.mjs" 2
node "$R/chrome.mjs"
node "$R/chrome.mjs" --terms
```

Nové výstupy jsou v `out/`. Skripty tabulek čtou zveřejněný běh z `$R/evidence/`. Pro vlastní přepočet nové výstupy nejdřív zkontrolovat a použít jejich kopii v oddělené pracovní složce. Srovnání stejného běhu předpokládá stejnou verzi webu. Validace v `live_report.py` záměrně zastaví výpočet při změně sledovaných podmínek.

| Co | Spuštěný postup | Běh |
|---|---|---|
| Offline na přesném SHA | [bdaaaf5](https://github.com/irisKaX/AXO-02/blob/bdaaaf506cd586186be79469e5b6ff7887073fcf/.github/workflows/review-15.yml) | [52734658173](https://github.com/irisKaX/AXO-02/actions/runs/52734658173) |
| Opakování s výpisem počtů | [7007360](https://github.com/irisKaX/AXO-02/blob/70073607b2df7b68da3d9cdde5181938e77c4e66/.github/workflows/review-15.yml) | [52738245035](https://github.com/irisKaX/AXO-02/actions/runs/52738245035) |
| První průchod 90 URL | [b643aa6](https://github.com/irisKaX/AXO-02/blob/b643aa6f3c4edd49100b25333109ffcf70f9f858/.github/workflows/review-15.yml) | [52735147431](https://github.com/irisKaX/AXO-02/actions/runs/52735147431) |
| Výsledná geometrie a FAQ | [6bc6169](https://github.com/irisKaX/AXO-02/blob/6bc61693c3c997a2dae99c1c0f6dc6598f5030f4/.github/workflows/review-15.yml) | [52736512126](https://github.com/irisKaX/AXO-02/actions/runs/52736512126) |
| Rozšíření | [85ed61d](https://github.com/irisKaX/AXO-02/blob/85ed61d11051f230d375f90b9c5dae4bd30a96d0/.github/workflows/review-15.yml) | [52736716982](https://github.com/irisKaX/AXO-02/actions/runs/52736716982) |
| Výběr, licence a opakovaný sběr | [40fa71d](https://github.com/irisKaX/AXO-02/blob/40fa71dc7b42f7252f9cdab0e53bda1e164bb3e0/.github/workflows/review-15.yml) | [52737666979](https://github.com/irisKaX/AXO-02/actions/runs/52737666979) |

Dočasný workflow se spouštěl jen změnou vlastního souboru v review větvi. Měření mělo přístup ke čtení, samostatný krok uložil filtrované podklady na tutéž větev. Recepty zůstávají v historii. V konečném stromu žádný aktivní workflow review není. Oprávnění rozšíření ani nastavení repozitáře se nezměnila.
