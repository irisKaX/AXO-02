# Reprodukce #19

Příkazy níže jsou pro Bash z kořene větve `codex/review-core-237e767`, v prázdném pracovním prostoru s plnou historií včetně historických commitů. Všechny výsledky směřují mimo repozitář. Před novým během použít čisté cesty. Linux x86_64, Debian 13, limit 4 CPU, Node 24.22.3, npm 11.19.1, Python 3.12, Playwright pro Python 1.62.0, systémový Chromium 156.0.8078.79 pro Python. Pro Node Playwright 1.66.1, Ajv 8.21.0 a běžný Google Chrome 159.0.8154.112 v režimu headless. Na běžci Ubuntu pro veřejné stránky Chrome 159.0.8154.58. Cestu k binárce nastavit dle instalace. Potřeba též Git, gh s přístupem do projektu, jq, unzip a sha256sum.

## Příprava a původní archiv

```bash
export G=irisKaX/AXO-02 V=237e7672df1552c5ea138b19d565a223e3c56520
export B=4d05b1e058a04bb07325a1a5e21c6bc3a7f69a4c
export D=/tmp/axo19 R=reviews/issue19 Z=AXO-1.2.0-test.1.zip
export AREA="$D" OUT="$D/results" BASE="$D/base" ORIGINAL="$D/original"
export AXO_CHROMIUM=/tmp/a11/chrome/opt/google/chrome/chrome
mkdir -p "$OUT"
git diff --stat b520203d21e7c4aa5fdbc1f2a33f4c8dbd3e8afa "$V"
git diff --exit-code "$V" HEAD -- . ':(exclude)reviews/issue19'
gh api "repos/$G/contents/$Z?ref=$V" | jq -r .content | base64 -d > "$D/$Z"
echo "e3722879c014029182f7b1e0f7bf6a64511ca7a4071b3676428b0ef88de6e80a  $D/$Z" | sha256sum -c
cmp "$D/$Z" "$Z"
unzip -q "$D/$Z" -d "$ORIGINAL"
diff -qr extension-core "$ORIGINAL"
git worktree add --detach "$D/build" "$V"
git worktree add --detach "$D/repeat" "$V"
git worktree add --detach "$BASE" "$B"
git worktree add --detach "$D/first" 6a4a873ef1426ca498c2e1afee3d2428e24d685d
npm install --prefix "$D" --no-audit --no-fund --ignore-scripts playwright@1.66.1 ajv@8.21.0 prettier@3.6.2
npm ci --prefix "$R"
(cd "$D/build" && npm ci)
(cd "$D/repeat" && npm ci)
(cd "$D/first" && npm ci --no-fund --no-audit)
```

V kořenovém lockfile není Playwright pro Node. Sady jej hledají také mimo repozitář. Balíčky v nadřazeném adresáři dočasných kopií splní tuto závislost. Prettier sloužil jen k formátování souborů review. Rozšíření není potřeba instalovat do osobního profilu.

## Projektové brány

V prvním stromu nejprve `check:final`, ve druhém nejprve `check:core`. Běžely souběžně. Oddělené procesy i složky brání přepsání původního ZIPu. Funkce zaznamená i nenulový kód, umožní opakovat původní chybné případy.

```bash
record_review() {
  local name=$1 rc=0
  shift
  "$@" > "$D/$name.log" 2>&1 || rc=$?
  printf '%s\n' "$rc" > "$D/$name.rc"
  printf '%s %s\n' "$name" "$rc"
}
(
  cd "$D/build" || exit 2
  record_review final-1 npm run check:final -- --offline --out /tmp/axo-review
  record_review core-1 npm run check:core
) &
(
  cd "$D/repeat" || exit 2
  record_review core-2 npm run check:core
  record_review final-2 npm run check:final -- --offline --out /tmp/axo-review-repeat
) &
wait
python3 "$R/archive.py"
(
  cd "$D/build" || exit 2
  record_review pairs node tests/issue15/replay.mjs --before "git:$B" --after . --out "$D/pairs.csv"
  record_review fresh-before env AXO_ANALYZER="git:$B" node --test tests/issue17/fresh.mjs
  record_review k-source node tests/native/core.mjs --from extension-core --out "$OUT/k-source.json"
  record_review k-zip node tests/native/core.mjs --from "$D/$Z" --out "$OUT/k-zip.json"
)
(
  cd "$D/first" || exit 2
  for commit in "$B" "$V"
  do
    record_review "first-$commit" env AXO_ANALYZER="git:$commit" node --test tests/issue17/fresh.mjs
  done
)
python3 "$R/suites.py"
```

Pro #16 použita čistá existující kopie `/workspace/bridge16` na uvedeném SHA. Ekvivalentní postup v novém umístění je níže. Sada porovnává uložený syntetický vstup i výstup původního spotřebitele a načte nový Analyzer přímo z `build`.

```bash
git worktree add --detach "$D/bridge16" cbada1e49983f77cef6c8fda72bb28480d0b0bff
npm ci --prefix "$D/bridge16/tests/issue16"
node "$D/bridge16/tests/issue16/candidate-check.mjs" --candidate "$D/build" --out "$D/from16"
```

## Moje kontroly

```bash
record_review prices node "$R/prices.mjs"
OUT="$D/extra" node "$R/prices.mjs" --extra
record_review native node "$R/native.mjs"
record_review contract node "$R/contract.mjs"
record_review privacy node "$R/privacy.mjs"
record_review perf node "$R/perf.mjs"
node "$R/tally.mjs"
node "$R/live.mjs" --reference
node "$R/live.mjs" --smoke
node "$R/detail.mjs" --smoke
```

Výchozí `tally.mjs` přepočte uložené řádky z `evidence`. Pro vlastní měření zkopírovat výstup doplňku do `$OUT/extra` a nastavit `INPUT=$OUT`. Kódy 1 u `prices`, `native` a `contract` znamenají reprodukovanou chybu. U simulované chyby sběru je záměrný i výpis `AXO COLLECTION_FAILED`. Kód 1 u původních 47 a u 71 na základně popisuje nesplněná očekávání v těch konkrétních sadách. `privacy` a `--extra` vracejí 0. `perf` měří bez výkonnostního prahu. Hodiny, náhodné identity a otisky snímků se mění. Identický SHA má být u porovnávané dvojice v rámci téhož čtení.

## Veřejné měření

Oba příkazy níže vyžadují přístup na veřejné www.o2.cz. Bez přihlášení, bez exportu stránek, v nových kontextech. `web.sh` spouští `live.mjs` a ve dvou samostatných instalacích původní K90. Exportuje číselné hodnoty a kategorie. Samotné `live.mjs` má kód 3 pro nedostupnou stránku a 2 pro chybu zpracování. Kód 0 znamená provedení, hodnocení je nad jednotlivými výsledky. `detail.mjs` je nové čtení. Doplňuje OG, CTA, odlišuje textovou a hodnotovou shodu JSON-LD, cenu s nulou za desetinnou čárkou a opakuje Smart TV po čekání a posunu.

```bash
export OUT="$D/public"
bash "$R/web.sh"
node "$R/detail.mjs"
node "$R/detail.mjs" --diagnose
node "$R/detail.mjs" --numbers
python3 "$R/public.py"
```

Na cloudu místní pokusy skončily `ERR_TUNNEL_CONNECTION_FAILED`, přímý pokus HTTP 403 při CONNECT. [Záznam](evidence/cloud.json) a K90 [složka](evidence/k90-source.json), [ZIP](evidence/k90-zip.json). Na schválené měřicí větvi spustil týž kód [veřejný běh](https://github.com/irisKaX/AXO-02/actions/runs/52947908576). Veřejná úloha uspěla. Souběžná izolovaná výkonová úloha skončila 2 před měřením. Přímý protokol byl nedostupný přes úložiště artefaktů. Chybu 2 šlo reprodukovat rozbalením do podsložky bez existujícího rodiče. Po vytvoření adresáře prošlo [opakování výkonu a převzetí výsledků](https://github.com/irisKaX/AXO-02/actions/runs/52949005375) i [podrobnější měření](https://github.com/irisKaX/AXO-02/actions/runs/52949542353). Následovala [diagnostika cen a popisků](https://github.com/irisKaX/AXO-02/actions/runs/52950248830) a [ověření desetinných cen](https://github.com/irisKaX/AXO-02/actions/runs/52950817437). `public.py` kontroluje uložená data. Pro přepočet nových záznamů lze nastavit `INPUT` na adresář s těmito soubory, `reference.json` a `archive.json`.

Samotná měření měla přístup ke čtení repozitáře. Zvláštní úloha ukládala jmenovitě vybrané JSON. Odkazy na běhy slouží pro audit, trvalé doklady zůstávají v této složce.

## Ověření uloženého review

Po stažení celé větve stačí `python3 reviews/issue19/check-evidence.py` z kořene repozitáře. Kontroluje návaznost na připnutý strom, archiv, výsledky bran a reprodukované chyby. Úspěch tohoto příkazu potvrzuje vnitřní shodu dokladů. Samostatnou přejímku další verze vyžadují nové běhy.

[Odstranění dočasného spouštěče](https://github.com/irisKaX/AXO-02/commit/428adc6eaaff2fbda64389a55c972458e604a070) po posledním měření. Rozdíl obou výsledných větví vůči 237e767 mimo reviews/issue19 je prázdný.
