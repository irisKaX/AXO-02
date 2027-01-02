# Reprodukce čtvrtého kola

## Kontrola přiložených výsledků

Na větvi `codex/review-30-round4-d313382` spusťte z kořene `python3 reviews/issue30-round4/verify.py`. Volitelný první argument je cesta k vlastní kopii stejného ZIPu. Program znovu spočítá otisk celku i položek, prověří soulad vstupů a detailů včetně chyb a ukáže výsledek přejímky. Návrat 1 znamená FAIL, 2 neúplné nebo nesouhlasící podklady, 0 PASS. Pro tuto verzi očekávám 1. K přepočtu čísel z výsledků slouží [comparison.py](comparison.py). Předešlé kolo používá jen jako zdroj klíčů a čísel ke srovnání.

## Nový běh

Linux, plný klon včetně historie kontrolních větví, Git, gh se čtením repozitáře, jq, unzip, OpenSSL, Xvfb s xauth, funkční sandbox Chromu, Node a Python s Playwrightem. Zde Debian 13 x86_64, čtyři přidělená CPU, Google Chrome Stable **159.0.8154.112**, Node 24.22.3, npm 11.19.1, JS Playwright 1.66.1, Ajv 8.21.0, Python 3.12.14, Python Playwright 1.62.0 a Chromium 156.0.8078.79 pro pythonové sady. [Veřejný web](FIELD.md) má vlastní prostředí i čas. Pracujte na testovacím stroji bez přihlášení k O₂, s dočasnými profily. Kontroly Ctrl+C spouštějte pouze na odděleném Xvfb.

### Předání a nejkratší reprodukce

```bash
set -e -o pipefail
export D=$(mktemp -d)
export R="$PWD/reviews/issue30-round4"
export B=d3133821531b74f0ccdd594cfc8d6940152a8722
export Z=AXO-1.5.3-test.1.zip
export AXO_CHROMIUM=$(command -v google-chrome)
mkdir -p "$D/pkg" "$D/log"
gh api "repos/irisKaX/AXO-02/contents/$Z?ref=$B" --jq .content | base64 -d > "$D/pkg/$Z"
echo "a39a63bbf196282b535eeebb23f3d18035ea4ab63aace3db167216e8d37a2c19  $D/pkg/$Z" | sha256sum -c -
git show "$B:$Z" | cmp - "$D/pkg/$Z"
unzip -t "$D/pkg/$Z"
unzip -q "$D/pkg/$Z" -d "$D/pkg/app"
for stage in b bc bu; do
  git worktree add --detach "$D/$stage" "$B"
  (cd "$D/$stage" && npm ci --ignore-scripts)
done
npm ci --ignore-scripts --prefix "$R"
ln -s "$R/node_modules" "$D/node_modules"
python3 "$R/pin.py" "$D"
export NODE_OPTIONS=--require=$R/path.cjs
set +e
measure(){
  local tag=$1 code=0
  shift
  "$@" > "$D/log/$tag.log" 2>&1 || code=$?
  echo "$code" > "$D/log/$tag.rc"
  echo "$tag $code"
}
measure first4 xvfb-run -a node "$R/shield.mjs" "$D" first4 account,second
measure proof xvfb-run -a node "$R/proof.mjs" "$D"
```

V cloudu jsem použil npm cache s `--offline`. [pin.py](pin.py) ověřuje ZIP i v Git objektech a připraví kopie testů z #19, #23 a #25 v D. Kontrolní varianty upravují cesty, čísla verzí a rozlišení výchozí neaktivní Plochy. Před měřením používá `pin.py` ještě soubor z checkoutu. Položka `rebuilt` je důkazem čistého sestavení teprve po opakování po `project.sh` a kontrole jeho kódů. Je-li archiv nebo verze jiná, nepokračovat. [path.cjs](path.cjs) směruje jeden pevný odkaz na Playwright na místně instalovaný balík.

Pro obě nové P1 po přípravě stačí následující tři příkazy. Čtení panelu zapisuje stav, nikoli výsledek hodnocení. Porovnejte `want`, `folds` a `model.items`. Skripty `logic.mjs` a `privacy4.mjs` při měřeném selhání vracejí 1.

```bash
measure logic node "$R/logic.mjs" "$D" logic
measure logic-ui xvfb-run -a node "$R/logic-ui.mjs" "$D"
bash "$R/privacy4.sh" "$D" sample sms,access
```

### Obsah, projekt a skutečné UI

```bash
bash "$R/project.sh" "$D"
python3 "$R/pin.py" "$D" || exit 2
git fetch origin main
python3 "$R/trees.py" "$D" || exit 2
measure fault node "$R/fail-runner.mjs" "$D"
(cd "$D/bc" && measure phase xvfb-run -a npm run check:phase2 -- --from "$D/pkg/$Z" --out "$D/phase")
(cd "$D/bu" && measure ui xvfb-run -a npm run check:ui)
(cd "$D/b" && measure offline npm run check:final -- --offline --out "$D/offline")
bash "$R/follow.sh" "$D"
```

- [project.sh](project.sh) zkontroluje generované zdroje, sestaví Collector, jádro a UI, zabalí UI a porovná obsah i bajty. `check:ui` je nové sestavení, `check:phase2 --from` používá originál tam, kde předává archiv. [Zkouška selhání](fail-runner.mjs) kopíruje stejný `all.mjs` do prázdné struktury mimo repozitář a nahrazuje jen potomky. Vedle jejich kódů kontroluje fyzický zápis výsledků pozdějších částí. Tyto umělé běhy nepočítám mezi přehrání produktu.
- `check:final --offline` je projektová kontrola zdrojů a technického balíčku Collectoru. [follow.sh](follow.sh) ověřuje rozhraní a technický `extension-core` (K, N), který se liší od uživatelského rozšíření. [trees.py](trees.py) zjišťuje výsledek možného spojení stromů bez vytvoření merge commitu. Pro přesné zopakování lze jako druhý argument zadat hodnotu `main` z [trees.json](evidence/trees.json).
- Chrome běžel s oknem na Xvfb i v bezhlavém režimu podle použitého testu. Vnější izolace cloudu blokovala přímý start Chrome s jeho vlastní ochranou (zkouška U29). Pro tuto cestu jsem spustil nativní příkaz mimo vnější sandbox, beze změny přepínačů v produktu nebo v testech. Všechny řízené adresy `www.o2.cz` v přímých scénářích ukazují uvnitř čerstvého profilu na místní HTTPS server. Aktivace přes CDP `Extensions.triggerAction` poskytne skutečné oprávnění activeTab. [chrome.mjs](chrome.mjs) ověřuje otisk, oprávnění, zdroj i číslo rozšíření.

### Porovnání a provoz

```bash
bash "$R/regress.sh" "$D"
bash "$R/more.sh" "$D"
bash "$R/recheck.sh" "$D"
measure independent node "$R/independent.mjs" "$D" independent
bash "$R/additional.sh" "$D"
bash "$R/titles4.sh" "$D"
measure variants node "$R/variants.mjs" "$D" variants
measure multiple node "$R/multiple.mjs" "$D" multiple
measure multi-ui xvfb-run -a node "$R/multi-ui.mjs" "$D"
measure control node "$R/control.mjs" "$D"
bash "$R/privacy4.sh" "$D" pilot4 account,tariff
bash "$R/privacy4.sh" "$D"
for id in sms access en2 reverse ordinal account; do
  bash "$R/privacy4.sh" "$D" "again-$id" "$id"
done
bash "$R/repeat.sh" "$D"
(cd "$D/b" && measure direct node tests/ui/native.mjs --from "$D/pkg/$Z" --out "$D/direct.json")
(cd "$D/b" && measure second-offline npm run check:final -- --offline --out "$D/second-offline")
bash "$R/check-quiet.sh" "$D"
(cd "$D/b" && measure alone-full node tests/ui/native.mjs --from "$D/pkg/$Z" --out "$D/alone-full.json")
bash "$R/isolated.sh" "$D"
```

Uvedené pořadí usnadňuje opakování po částech. Při zátěži běžely projektové a nezávislé sady souběžně. Pro zátěžovou zkoušku spusťte `repeat.sh` a `direct` při jejich běhu. `check-quiet.sh`, `alone-full` a `isolated.sh` spouštějte až po ostatních. Orientační čas přejímky na tomto stroji byl 15.07–16.41 UTC. Výsledky závislé na plánování CPU se mohou lišit. Žádné původní čekací doby ani limity se nezvyšují.

- [regress.sh](regress.sh) opakuje U11, #25, Oneplay, historii, display, headers, freshness, confidential, navigation, seo, boundary, transitions a dostupnost snímání. [more.sh](more.sh) načítá 150 původních očekávání z `0829c9dff9d008b8d97cbf8dc9a950ce8fc863fc` a přidává kontrakt, viewport a animovaná počítadla.
- Kombinované sady načtou HTML v prohlížeči, použijí sběr z rozbaleného archivu, Analyzer a model z připnutého zdroje. Kontrola částky a protějšku na stránce probíhá před vyhodnocením. Desktop 1048 × 900, užší šířka 390 × 844. Shoda SHA HTML v podmnožině z panelu umožňuje propojit měření. Pevný testovací čas v umělém snapshotu je nezávislý na hodinách prohlížeče v přímém UI.
- Zatížení ověřuje sedm případů v každém z deseti běhů. [isolated.sh](isolated.sh) opakuje sedm scénářů třikrát pohromadě, navíc dva samostatné U29 a po třech jednotlivých U11, U19, U21, U29. U událostí návratu vyžaduji přechod viditelnosti doložený v panelu. `return.mjs` uchovávám jako diagnostiku neplatného způsobu skrytí. Jeho nenulový kód s `hidden=visible` neprokazuje chybu návratu.
- [Veřejné testy](public.sh) lze z kořene na stroji s přístupem k www.o2.cz spustit příkazy `bash "$R/public.sh" "$D/web"` a `bash "$R/public.sh" "$D/web" context`. Protokolovány jsou jen vybrané veřejné údaje. Vlastní opakování bude měřit okamžitý stav webu.
- [export.py](export.py) a [gates.py](gates.py) čtou D a přepisují agregáty v `evidence/` kontrolní větve. Při reprodukci je používejte jen na nové pracovní kopii, aby nedošlo ke změně dodaných důkazů. Uložený audit lze ověřit bez spouštění kteréhokoliv prohlížeče.

Pro kompletní místní přepočet v kontrolní kopii spusťte po dokončení měření a připojení čtyř JSON z veřejných testů v `$R/evidence/public` následující příkazy. Samostatnou kontrolu existujících výsledků lze spustit přímo posledním řádkem.

```bash
python3 "$R/export.py" "$D"
python3 "$R/gates.py" "$D"
python3 "$R/comparison.py"
python3 "$R/timing.py"
python3 "$R/verify.py" "$D/pkg/$Z"
```
