# Jak zopakovat přejímku #23

Rozhoduje [zadání](https://github.com/irisKaX/AXO-02/issues/23). [Předání #18](https://github.com/irisKaX/AXO-02/pull/18#issuecomment-8252696123) a [předání #20](https://github.com/irisKaX/AXO-02/issues/20#issuecomment-8253152285) sloužila k identifikaci originálů a kontrolních součtů. Plán, vstupní data, předpovědi i skutečné výsledky jsou oddělené. Žádné dříve zveřejněné PASS nebylo započteno jako nové měření.

## Prostředí

Lokálně Linux x86_64 Debian 13, kvóta 4 CPU, Node v24.22.3, npm 11.19.1, Python 3.12.14, Google Chrome 159.0.8154.112 stable, Chromium 156.0.8078.79 pro sady Pythonu, Playwright JS 1.66.1, Python 1.62.0 (v návodu #21 uvedena 1.63), Ajv 8.21.0. Google Chrome byl spuštěný headless pro K a měření #19, s Xvfb pro řízené grafické testy N/P a vlastní zkoušky relace, SEO a snímků. Xvfb z Debianu 21.1.16-1.3+deb13u4. [Živé běhy](FIELD.md) v Linuxu na GitHubu použily Chrome stable 159.0.8154.58. Jde o skutečnou akci rozšíření přes CDP Extensions.triggerAction v novém profilu, včetně pracovníka a přístupu activeTab. Neověřovaly se instalační dialogy, fyzický telefon, macOS ani Windows.

## Příprava

Spouštět z kořene větve s touto zprávou. Je nutná plná historie včetně původních testů #19, git, bash, jq, unzip, openssl, Xvfb, xauth, Node, Python s Playwrightem, chromium v PATH a spustitelný Google Chrome. Pokud nejsou staženy odkazy, načíst `git fetch origin pull/18/head pull/21/head codex/review-core-237e767`. U částečného klonu musí být dostupné i starší revize referencí. Čerstvý pracovní prostor lze připravit takto.

```bash
export D=$(mktemp -d)
export R="$PWD/reviews/issue23"
export AXO_CHROMIUM=$(command -v google-chrome)
export A=39a78fbd6666709196e73245036b5eef577612f9
export B=545a6b852cbf5cc62d0b965c59502c59d164f22f
export ZA=AXO-1.2.2-test.1.zip ZB=AXO-1.3.1-test.1.zip ZC=AXO-1.3.1-test.1-snimky.zip
git merge-base --is-ancestor "$A" "$B"
git diff --exit-code "$A" "$B" -- src/collector src/analyzer
git worktree add --detach "$D/old" 237e7672df1552c5ea138b19d565a223e3c56520
git worktree add --detach "$D/a" "$A"
git worktree add --detach "$D/b" "$B"
git worktree add --detach "$D/ac" "$A"
git worktree add --detach "$D/bc" "$B"
mkdir -p "$D/pkg" "$D/out/a" "$D/out/b" "$D/log"
git show "$A:$ZA" > "$D/pkg/$ZA"
git show "$B:$ZB" > "$D/pkg/$ZB"
git show "$B:$ZC" > "$D/pkg/$ZC"
sha256sum "$D/pkg/"*.zip
unzip -q "$D/pkg/$ZA" -d "$D/pkg/a"
unzip -q "$D/pkg/$ZB" -d "$D/pkg/b"
unzip -q "$D/pkg/$ZC" -d "$D/pkg/c"
npm ci --ignore-scripts --prefix "$R"
ln -s "$R/node_modules" "$D/node_modules"
python3 "$R/prepare.py" "$D"
```

V tomto běhu byly před sestavením originály stažené ještě nezávisle přes GitHub Contents API pro přesný ref a porovnané příkazem cmp s gitem. [Kontrolní součty všech souborů](evidence/integrity.json). `prepare.py` hlídá předkovství, shodu zdrojů obou modulů, skutečnou revizi, SHA-256, úplný seznam a obsah souborů v každém ZIPu. V pracovních kopiích sestavení se prováděla v ac a bc, offline testy v a a b. Přípravu spustit znovu po sestavení, aby obsahovala také otisk nového ZIPu.

## Projektové brány

Vždy v kopii příslušné verze po `npm ci`. Následující příkazy se spouštějí samostatně, aby jeden neúspěch nezastavil zbytek. Změny souborů při běhu distribučních kontrol patří pouze do dočasných kopií. Pro měření limitů omezit souběh práce, který v této přejímce způsobil pozdní odečty.

```bash
for k in a b
do
  (cd "$D/$k" && npm ci && npm run check:final -- --offline --out "$D/$k-final")
  (
    cd "$D/$k"c || exit
    npm ci
    export NODE_OPTIONS="--require=$R/path.cjs"
    npm run check:interface
    npm run check:core
  )
done
python3 "$R/prepare.py" "$D"
```

V obou verzích `check:final` používá starší distribuční ZIP Collectoru 1.1.7. Nepokrývá celý Inspector. `check:core` pracuje se složkou a nově sestaveným ZIPem. Proto ještě samostatně opakuji nativní sady proti původním bytům z GitHubu.

```bash
(
  export NODE_OPTIONS="--require=$R/path.cjs"
  (cd "$D/ac" && node tests/native/core.mjs --from "$D/pkg/$ZA" --out "$D/a-K.json")
  cd "$D/bc" || exit
  node tests/native/core.mjs --from "$D/pkg/$ZB" --out "$D/b-K.json"
  for pair in b-Nsrc:extension-core c-Nsrc:extension-previews b-Nzip:"$D/pkg/$ZB" c-Nzip:"$D/pkg/$ZC"
  do
    tag=$(echo "$pair" | cut -d: -f1)
    input=$(echo "$pair" | cut -d: -f2-)
    xvfb-run -a node tests/issue20/native.mjs --from "$input" --out "$D/$tag.json"
  done
)
```

Omezená závislost `tests/issue20/native.mjs` volá require s pevnou absolutní cestou `/opt/node-tools/node_modules/playwright`. [Adaptér](path.cjs) přesměruje pouze tento import na balíček z lokálního lockfile. První pokus předával file URL místo cesty pro CommonJS. Oba tehdy skončily před první kontrolou s MODULE_NOT_FOUND a kódem 2. Běhy s opraveným adaptérem jsou samostatně evidované. Do původních testů, produktových skriptů, manifestů ani oprávnění jsem nezasahoval.

Když `npm run check:analyzer` skončí na základních testech, zřetězené příkazy za `&&` se nespustí. Pro skutečné počty byly další části volané samostatně v a i b.

```bash
node --test tests/*.mjs
npm run check:collector
node --test tests/reference/selftest.mjs tests/reference/regression.mjs tests/reference/joint.mjs tests/reference/hbo.mjs tests/visible/regression.mjs
node tests/reference/check.mjs
npm run check:issue13
npm run check:issue14
npm run check:issue17
node --test tests/issue15/new.mjs
node tests/issue15/replay.mjs --list --cache "$D/cache23"
```

Volitelná cache replay je při prvním spuštění prázdná, u druhého běhu slouží stejnému Collectoru podle otisku. Neukládá verdikty Analyzeru. Oddělené příkazy nedělají z neúspěšného souhrnného příkazu průchod.

## Vlastní zkoušky

```bash
node "$R/prices.mjs" "$D"
node "$R/details.mjs" "$D"
node "$R/timers.mjs" "$D"
for k in a b
do
  export OUT="$D/out/$k" ORIGINAL="$D/pkg/$k"
  for script in contract native privacy
  do
    node "$D/r$k/reviews/issue19/$script.mjs"
  done
  xvfb-run -a node "$R/transitions.mjs" "$D" "$k"
  xvfb-run -a node "$R/boundary.mjs" "$D" "$k"
done
export ORIGINAL="$D/pkg/b"
xvfb-run -a node "$R/seo.mjs" "$D" b
xvfb-run -a node "$R/seo.mjs" "$D" b source
xvfb-run -a node "$R/navigation.mjs" "$D" b
xvfb-run -a node "$R/capture.mjs" "$D" b
export ORIGINAL="$D/pkg/c"
xvfb-run -a node "$R/capture.mjs" "$D" c
xvfb-run -a node "$R/capture.mjs" "$D" c source
```

Při reprodukování soukromé barvy vrací capture kód 1. Kontroly cen, relace a SEO ukládají měření včetně nežádoucích výsledků. Samotné dokončení skriptu tedy není produktový PASS. `seo.mjs` dostal po prvním měření jeden případ navíc se dvěma fyzickými hlavičkami. U původního ZIPu bylo ověřeno devět případů, ve složce deset včetně přidaného two-fields. Dnešní skript má pro obě varianty všech deset. Zdroje jsou vlastní HTML pod lokální řízenou doménou, mapování veškerého provozu na loopback nebo zachycení požadavku před sítí. Syntetická barva rozlišuje privátní odpověď. Do výsledků se z obrazu přenášejí pouze tři čísla RGB.

**Přizpůsobení starších testů.** [prepare.py](prepare.py) čte původní soubory přes git show z 382215c. Do pracovního prostoru každé revize připravuje dočasné kopie. `contract`, `matrix`, `privacy` a měřicí `perf` zůstaly obsahově beze změny. V common a mv3 se pro každý běh kontroluje správný SHA a jméno archivu, 1.1 vyžaduje navíc signals.js ve zdrojové stránce. U samostatného C se kontroluje existující oprávnění debugger. V native se mění očekávaný manifest, Analyzer 1.4.2, v B také verze rozhraní 1.1, načtení signals.js a účinek explicitního meta noindex z nezjištěného null na false. Skutečné zařazení do indexu zůstává null. Při prvním nastavení jsem omylem vyžadoval signals.js v panelu. Adaptér nyní rozlišuje panel a stránku. Původní neúspěch nastal před kontrolou dat. Kontrola částek `assess` je vyňata z původního skriptu, model se předává jako argument podle skutečné revize. [Rozbor klíče a výsledků](REGRESSIONS.md).

**Veřejná část.** V novém prostředí s google-chrome a se závislostmi testu instalovanými přes `npm ci --prefix reviews/issue23 --ignore-scripts` lze opakovat `bash reviews/issue23/public.sh a /tmp/public-a` a obdobně b, c. Pro každou verzi použít vlastní výstupní adresář. Vstupy bez přihlášení jsou pevně vymezené v [přehledu](FIELD.md). Odlišit historická data O₂ od pozdější změny stránky. Dočasný workflow se po měření odstranil. [Doplňková kontrola oddělené verze](FOLLOWUP.md) má vlastní adresář a nemění žádný výsledek #23.

Skript `python3 "$R/export.py" "$D"` je volitelný export místních výstupů do evidence v této větvi. Spouštět na vlastní kopii výsledků, pokud mají být původní důkazy zachovány. Kontroly v syntetických scénářích neobsahují soukromé údaje ani pixely. Zdrojové protokoly se do repozitáře nekopírují.

### Kontroly časování, zvětšení a citlivosti na výkon

Doplnění k výše uvedeným příkazům. Pro test času procesoru není třeba Chrome. Hodnoty se mění podle zatížení. Při zkoušce P09 použít pro každý pokus nový proces Chrome. Skripty zoom a counters ukládají měření do pracovního adresáře D, cestu lze ověřit v jejich zdroji.

```bash
node "$R/redaction-time.mjs" "$D" > "$D/redaction-time.json"
node "$R/counters.mjs" "$D"
ORIGINAL="$D/pkg/c" xvfb-run -a node "$R/zoom.mjs" "$D" c
(
  cd "$D/bc" || exit
  export NODE_OPTIONS="--require=$R/path.cjs"
  for i in 1 2 3
  do
    xvfb-run -a node tests/issue20/native.mjs --from "$D/pkg/$ZC" --only P09 --out "$D/p09-$i.json"
  done
)
```

### Přepočet důkazů

`python3 reviews/issue23/verify.py` z kořene této větve ověřuje místní archivní otisky proti gitu, přepočítá původní i doplňkové cenové klíče, zkontroluje počty a obsah událostí, výsledky prohlížeče včetně nežádoucích výsledků i oddělený doplněk. Potřebuje historii A a B. Úspěch tohoto kontrolního skriptu znamená soulad zprávy s důkazy. Některé kontroly záměrně vyžadují reprodukci chyby na původním kódu.

Pro vlastní běhy lze zapisovat lokální protokoly do `$D/log`. V [gates.py](gates.py) jsou jména souborů a pravidla anonymizace. Ukázka pro `b-interface` po instalaci závislostí v kopii bc.

```bash
(
  cd "$D/bc" || exit
  export NODE_OPTIONS="--require=$R/path.cjs"
  status=0
  npm run check:interface > "$D/log/b-interface.log" 2>&1 || status=$?
  printf '%s\n' "$status" > "$D/log/b-interface.rc"
)
```

Po všech měřeních vytvoří `python3 "$R/gates.py" "$D"` nový přehled ve složce evidence. Před spuštěním si ponechat původní verzi jako referenci. Skript čte výstup sady offline přímo z adresářů a-final a b-final, ostatní podle jmen v log. Suffix 2 označuje opakování. Běhy counters2 používají `node --test tests/issue13/counters.mjs`, unit2 používají `node --test --test-concurrency=1 tests/*.mjs`. Diagnostický skript redaction-time lze zopakovat samostatně po skončení všech ostatních příkazů.
