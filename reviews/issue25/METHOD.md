# Jak ověření zopakovat

Výchozí [Issue #25](https://github.com/irisKaX/AXO-02/issues/25) · [předání](https://github.com/irisKaX/AXO-02/issues/20#issuecomment-8259360884) · [závěr #23](https://github.com/irisKaX/AXO-02/issues/23#issuecomment-8260056354) · [pozdější zkoušky #23](https://github.com/irisKaX/AXO-02/blob/ff686d82603e224b81cbed5a5754b9ca4857d475/reviews/issue23/FOLLOWUP.md) · [pravidla Dashboardu](https://github.com/irisKaX/AXO-02/blob/ff686d82603e224b81cbed5a5754b9ca4857d475/reviews/issue23/DASHBOARD.md) · [předem uložená očekávání](PLAN.md).

## Rychlá kontrola odevzdaných podkladů

```bash
python3 reviews/issue25/verify.py
```

Čte uložené řádky včetně čtyř odchylek původního klíče, kontroluje verze, otisky, počty, výsledky a základní konzistenci. **Kód 1 je zde očekávaný výsledek přejímky** kvůli nalezeným chybám. Kód 2 značí porušenou explicitní podmínku úplnosti či konzistence. Pro nové měření je třeba spustit příslušné prohlížeče a testy níže.

## Prostředí a původ

Linux x86_64 Debian 13, kvóta 4 CPU, Node v24.22.3, npm 11.19.1, esbuild 0.28.2, Ajv 8.21.0, Python 3.12.14. Google Chrome stable 159.0.8154.112, Playwright JS 1.66.1, pro Python Chromium 156.0.8078.79 a Playwright 1.62.0 (návod uvádí 1.63). Potřeba git s plnou historií včetně větví review, gh, Bash, jq, unzip, openssl, Xvfb a xauth. Pro veřejný běh Chrome stejné verze na ubuntu-latest v GitHub Actions. Node řady 24. Bez přihlášení, bez povolení anonymního režimu a bez zásahu do oprávnění.

Z kořene této větve. Přípravu spustit v novém dočasném adresáři. Před instalací závislostí a sestavením získat originál dvojí cestou. V tomto běhu npm používal místní cache s `--offline`, stejně uzamčené verze lze stáhnout přes npm ci.

```bash
export D=$(mktemp -d)
export R="$PWD/reviews/issue25"
export AXO_CHROMIUM=$(command -v google-chrome)
export A=a29d83aff1953d951ecfbb9e878aaf85efa4b082
export B=7f18ae3e903e7c05e6858a29149a280fc81355d0
export Z=AXO-1.3.3-test.1.zip
git merge-base --is-ancestor "$A" "$B"
git diff --exit-code "$A" "$B" -- src/collector src/analyzer
git worktree add --detach "$D/a" "$A"
git worktree add --detach "$D/old" 237e7672df1552c5ea138b19d565a223e3c56520
git worktree add --detach "$D/b" "$B"
git worktree add --detach "$D/bc" "$B"
mkdir -p "$D/pkg" "$D/log" "$D/out"
git show "$B:$Z" >"$D/pkg/$Z"
gh api "repos/irisKaX/AXO-02/contents/$Z?ref=$B" --jq .content | base64 -d >"$D/pkg/original.zip"
cmp "$D/pkg/original.zip" "$D/pkg/$Z"
sha256sum "$D/pkg/$Z"
unzip -q "$D/pkg/$Z" -d "$D/pkg/b"
diff -qr "$D/pkg/b" "$D/b/extension-core"
npm ci --ignore-scripts --prefix "$R"
python3 "$R/prepare.py" "$D"
(cd "$D/b" && npm ci)
(cd "$D/bc" && npm ci)
```

[prepare.py](prepare.py) připne i přesné revize [#19](https://github.com/irisKaX/AXO-02/tree/382215cce5f5d4135c5e36e7158f53ffd65fad0e/reviews/issue19) a [#23](https://github.com/irisKaX/AXO-02/tree/ff686d82603e224b81cbed5a5754b9ca4857d475/reviews/issue23). Vytvoří samostatné adaptéry v dočasných složkách rb a prior. Odkazy vedou k existujícím souborům. Přizpůsobena jsou jména balíčku, SHA, přítomnost signals.js, verze rozhraní a očekávané explicitní false pro noindex. Hodnoticí funkce #19 dostává příslušný model jako argument. Původní zdroje, testy, částky a historie očekávání zůstávají beze změny. [Otisky archivů, jednotlivých souborů a adaptérů](evidence/integrity.json).

## Projektové brány a opakování #19 a #23

```bash
(cd "$D/b" && npm run check:final -- --offline --out "$D/offline") >"$D/log/first.log" 2>&1
echo $? >"$D/log/first.rc"
bash "$R/run.sh" "$D"
bash "$R/more.sh" "$D"
```

V přejímce běžely první dvě skupiny po část doby souběžně v oddělených kopiích. [run.sh](run.sh) uloží první kód každé části, odmítá přepsat starší běh a na konci vrátí souhrnný kód. [path.cjs](path.cjs) při tomto běhu pouze směruje absolutní import Playwright z tests/issue20 na identickou instalaci přes package-lock. První check:final tuto pomůcku nepoužívá. Přesné [příkazy projektu](https://github.com/irisKaX/AXO-02/blob/7f18ae3e903e7c05e6858a29149a280fc81355d0/package.json).

| Provedená část | Výsledek |
|---|---|
| `npm run check:final -- --offline` | První průchod 17/17, návrat 0. Build, package, same-zip, zip-equals-sources, analyzer, devět částí Pythonu, performance, native, reference-offline. |
| `node build-core.mjs --check`, `npm run check:interface`, `npm run package:core`, porovnání cmp | Kód 0 ve všech čtyřech krocích, rozhraní 121/121. |
| `node tests/native/core.mjs --from …` | [Složka](evidence/K-folder.json), [původní ZIP](evidence/K-original.json), [sestavený ZIP](evidence/K-rebuilt.json), vždy 24/24. |
| `xvfb-run -a node tests/issue20/native.mjs --from …` | [Složka](evidence/N-folder.json), [původní ZIP](evidence/N-original.json), [sestavený ZIP](evidence/N-rebuilt.json), vždy 11/11. |
| Obnovené sady | contract, native, privacy, perf, prices, counters, timers, redaction-time, transitions, boundary, navigation, seo, capture se základním balíčkem a seo nad složkou vyšly s kódem 0. [more.sh](more.sh) doplňuje [osm detailů](evidence/details.json) a [čtyři viewporty](evidence/viewport.json). |

[final.mjs](https://github.com/irisKaX/AXO-02/blob/7f18ae3e903e7c05e6858a29149a280fc81355d0/final.mjs#L23-L65) ověřuje také samostatný Collector AXO-1.1.7.zip. Jeho otisk ve výstupu `offline` není otisk posuzovaného balíčku 1.3.3. Příznak `clean=true` tam výslovně vynechává složku evidence. V dočasné kopii b projektové testy přegenerovaly šest PNG pod evidence/1.1.7. Mimo ně zůstal diff prázdný, kopie bc byla čistá. Tyto obrázky nejsou součástí review.

`check:core` a `check:native20` nebyly volány jako celek, protože by načetly i druhou variantu. Zahrnuty všechny základní kroky. Projektový balicí příkaz sám zapíše obě distribuce v dočasné kopii. V Chrome načten výhradně základ, včetně ověření odmítnutí snímků. Testy P, zoom a živé snímání odložené varianty zůstaly mimo rozsah. Projektové jednotkové kontroly jsou úplné.

**Podrobnosti prvního průchodu.** [gates.json](evidence/gates.json) obsahuje sebeověření balíčku, sekundy, stavy a počty. Šest Node sad postupně 234, 120, 279, 243, 137 a 285, celkem 1 298 bez selhání, přeskočení a zrušení. Navíc 34 průchodů acceptance a 44 kontrol Collectoru, dalších 44 nad ZIPem. Opakování #15 v režimu --list vykázalo 1 366 správných a nulu v chybových kategoriích. Offline reference 76 běhů bez chyb nástroje, falešných shod, falešných chyb a ztrát. Všechny kroky prvního běhu skončily nulou.

`tests/reference/check.mjs` uvádí 111 tvrzení, 56/60 doložených, přesnost 56/56, 51 oprávněných nejistot a čtyři nedoložené konce. Žádné vypuštění nebo regrese. U čtyř samostatně doložených konců oba kladné i oba záporné výsledky správně. [Počítadla](evidence/counters.json) při pomalém přechodu 78 → 80 a pauze 58 → 58 zůstala nerozhodnutá. Po doloženém konci 108 vznikl správný rozdíl a při 110 shoda. [Zkouška časovače](evidence/timers.json) ukázala, že po zablokování smyčky na 90 ms může první pozorování lhůty 60 ms vrátit teprve CHECKING. Všech šest běhů následně správně skončilo SOURCE_NOT_RESPONDING bez potvrzení. [Měření ochrany textu](evidence/redaction-time.json) vyhovělo u 13/13 vzorů v obou stromech.

## Nové scénáře a první neúspěchy

```bash
export ORIGINAL="$D/pkg/b"
function recordReview25() {
  local name=$1 rc=0
  shift
  "$@" >"$D/log/$name.log" 2>&1 || rc=$?
  printf '%s\n' "$rc" >"$D/log/$name.rc"
  printf '%s exit %s\n' "$name" "$rc"
}
recordReview25 extended node "$R/prices25.mjs" "$D"
recordReview25 oneplay node "$R/oneplay.mjs" "$D"
for test in display headers freshness confidential
do
  recordReview25 "$test" xvfb-run -a node "$R/$test.mjs" "$D" b
done
```

- [prices25](prices25.mjs) vrací 1 kvůli nesprávným závěrům a plánování, [headers](headers.mjs) vrací 1 kvůli čtyřem datům a [freshness](freshness.mjs) 1 kvůli zastaralému potvrzení. [display](display.mjs) je pozorovací skript s návratem 0, chyby v řádcích vyhodnocuje verify.py. [oneplay](oneplay.mjs) a [confidential](confidential.mjs) prošly.
- [První záznam klienta](evidence/freshness-first.json) vznikl před chybnou kontrolou typu v mém testu. API vrací částku jako řetězec, test čekal číslo. Xvfb navíc ohlásil chybu úklidu, kód 5. Po opravě očekávaného typu v novém testu zůstává reprodukovatelný problém s aktuálností [v novém běhu](evidence/freshness-b-zip.json). Prvních několik případů Jantaru z [průběžného hlášení](evidence/initial.json) se nepřičítá k úplné matici.
- Kontroly čtou původní rozšíření přes CDP. Testy K a vlastní terénní pozorování používají Google Chrome v headless režimu. N, vlastní změny vykreslení, hlavičky a klient rozhraní běží v Chrome s oknem přes Xvfb. K simulaci webu slouží umělá lokální HTTPS odpověď, případně řízená odpověď Playwright, se syntetickými hodnotami. V části #19 byly pro sledování skutečného volání Analyzeru, modelu a vykreslení použity podmíněné ladicí body prohlížeče. Rozšíření samo nemá oprávnění debugger. Samostatný odběr rozhraní běží bez zásahů do souborů.
- [Živý web a první neúspěšné běhy](FIELD.md) lze opakovat v prostředí s dostupným O2, google-chrome v PATH a instalací uvedenou výše. Z kořene spustit `bash "$R/public.sh" "$D/public"`. Pro povolené měření byl na jiné větvi použit jediný dočasný spouštěč. Nový workflow do větve přejímky nepatří.
- **Volitelná samostatná kontrola mezistavů** přes `bash "$R/spot.sh" "$D"` vyžaduje obě přesné historie #18 a #21. Skript ukládá dílčí kódy do `$D/spot/*.rc`. Posuzuje samostatné zdroje popsané v [nálezech](FINDINGS.md). Retest #21 využije původní archiv jako kontrolní referenci přípravy. Vlastní test načte novou složku a ověří manifest 1.3.4-test.1.

## Evidence a soukromí

[gates.py](gates.py) redukuje protokoly na návratové kódy a měření. [export.py](export.py) odebírá cesty a identifikátory. Použity s argumentem `"$D"` pro tuto konkrétní přejímku včetně obou neúspěšných přímých návštěv. Nové místní běhy vytvářejí JSON přímo v dočasném adresáři. Uloženou evidenci při opakování nepřepisovat. Skripty pro export do větve spouštět pouze nad samostatnou kopií podkladů. Číselné názvy `requestId` a `sequence` vyjadřují pořadí v umělé relaci. Odkazy typu `r17` a `e1` jsou místní reference pravidel a důkazů. Nejsou uloženy celé stránky, obsah cookies, přístupové údaje ani obrázky.
