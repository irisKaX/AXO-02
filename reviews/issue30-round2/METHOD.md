# Jak přejímku zopakovat

## Uložené výsledky bez přístupu k webu

V kořeni větve `codex/review-30-round2-cbabbc2` spusťte `python3 reviews/issue30-round2/verify.py`. Volitelný první argument je cesta k vlastní kopii příslušného ZIPu. Kontrola ověří otisk, každou položku archivu a výběr podmínek nad uloženými měřeními. Pro tuto verzi očekávám návrat **1** a výpis chyb. Kód 2 znamená neúplné nebo nesouhlasící podklady. Kontrola se vztahuje pouze na toto předání.

## Nové měření stejného předání

Příkazy používají Linux, plný klon včetně větví a historie dřívějších přejímek, git, gh s přístupem ke čtení, unzip, OpenSSL, Xvfb s xauth, Node, Python s Playwrightem a jeho Chromium, Google Chrome se schopností CDP Extensions. Použijte samostatný testovací stroj s prázdnými profily. Podklady přejímky neslučujte do cizí větve. Vlastní výstup ukládejte mimo pracovní strom.

Místní běh proběhl na Debianu 13 x86_64, Google Chrome Stable **159.0.8154.112**, Node 24.22.3, npm 11.19.1, Playwright pro JS 1.66.1, Ajv 8.21.0, Python 3.12.14, Python Playwright 1.62.0 a Chromium 156.0.8078.79 pro Python. Nativní scénáře s oknem běžely přes Xvfb, ostatní podle příslušného testu v headless režimu. Při instalaci bylo možné využít lokální cache npm s `--offline`. [Živé návštěvy](FIELD.md) mají samostatný systém a verze v záznamech.

### Připnutí a sestavení

Použijte nový adresář D pro každý pokus. Pro získání originálu není potřeba spustit žádný build.

```bash
set -e -o pipefail
export D=$(mktemp -d)
export R="$PWD/reviews/issue30-round2"
export B=cbabbc254876b3d01b5e75a7d554fdd0c80723c8
export Z=AXO-1.5.1-test.1.zip
export AXO_CHROMIUM=$(command -v google-chrome)
mkdir -p "$D/pkg" "$D/log"
gh api "repos/irisKaX/AXO-02/contents/$Z?ref=$B" --jq .content | base64 -d > "$D/pkg/$Z"
echo "7962d6875dd087e7b29fd143e463e43f02552396a286678e61509343c24eb981  $D/pkg/$Z" | sha256sum -c -
git show "$B:$Z" | cmp - "$D/pkg/$Z"
unzip -t "$D/pkg/$Z"
unzip -q "$D/pkg/$Z" -d "$D/pkg/app"
git worktree add --detach "$D/b" "$B"
git worktree add --detach "$D/bc" "$B"
npm ci --ignore-scripts --prefix "$R"
ln -s "$R/node_modules" "$D/node_modules"
(cd "$D/b" && npm ci)
(cd "$D/bc" && npm ci)
```

Při neshodě otisku, souborů či revize zastavte přejímku. [project.sh](project.sh) kontroluje generované soubory před sestavením, samostatně sestaví Collector, jádro a UI v bc, zabalí UI a použije `cmp` a `diff -qr`. Přímo z předaného ZIPu spouští U01–U30. Historický absolutní import Playwrightu pod /opt/node-tools v nativním testu řeší [path.cjs](path.cjs) výhradně přesměrováním cesty k závislosti.

```bash
set +e
bash "$R/project.sh" "$D"
echo $? > "$D/log/project.rc"
cat "$D/log/progress"
python3 "$R/pin.py" "$D" || exit 2
(cd "$D/b" && npm run check:final -- --offline --out "$D/offline") >"$D/log/offline.log" 2>&1
echo $? > "$D/log/offline.rc"
```

Pracujte jen v testovacím klonu. V případě selhání buildů či porovnání nepoužívejte výsledky pro rozhodnutí. Výše uvedená posloupnost je vhodná pro čerstvou reprodukci. Při přejímce běžely nezávislé sady současně, vždy nad oddělenými kopiemi nebo se čtením původního ZIPu. Pořadí, čas i počet zachycených vzorků proto mohou kolísat. Ve složce b si vestavěná sada překreslí vlastní testovací obrázky. Definice čistoty ve final.mjs vynechává evidence/. Do přejímky tento výstup nekopíruji.

### Historické zkoušky a nové experimenty

Po připnutí lze získat přímý důkaz všech tří P1 bez čekání na velké sady. Ve virtuálním displeji spusťte z kořene větve tyto dva příkazy. Používají čistě řízené HTTPS.

```bash
xvfb-run -a node "$R/otp.mjs" "$D"
xvfb-run -a node "$R/check-ui.mjs" "$D"
```

První na tomto kandidátu vrátí 1 a uloží otp.json. Druhý měří a vrátí 0, pokud se měření dokončilo. Ve výstupu extra-ui.json jsou v prvních dvou řádcích prázdný seznam a dvojice 647/945. Správný výstup by v každém z nich měl jedinou cenu 647. Pro úplnou reprodukci se oba příkazy spouštějí také uvnitř additional.sh.

```bash
bash "$R/regress.sh" "$D"
echo $? > "$D/log/regress.rc"
bash "$R/more.sh" "$D"
bash "$R/recheck.sh" "$D"
bash "$R/additional.sh" "$D"
bash "$R/repeat.sh" "$D"
# Po ukončení ostatních výkonově náročných běhů
bash "$R/isolated.sh" "$D"
git fetch origin main
python3 "$R/trees.py" "$D"
```

- [pin.py](pin.py) čte původní testy s plnými identifikátory #19, #23 a #25 přímo z gitu. V jednorázových kopiích v D připojí verzi, cesty a použitý balíček. Nezasahuje do původních přejímek ani do implementace. [regress.sh](regress.sh) opakuje U11, rozhodnutí #25, Oneplay, historii, display, headers, freshness, confidential, navigation, seo, boundary, transitions a dostupnost snímání. [more.sh](more.sh) načítá původních 150 očekávání před úpravou z revize 0829c9dff9d008b8d97cbf8dc9a950ce8fc863fc. Přidává kontrakt, viewport a animovaná počítadla.
- [recheck.sh](recheck.sh) opakuje protokol prvního kola s novým otiskem. Mechanismus [srovnání](comparison.py) načítá staré klíče a souhrny prvního kola až nad hotovými výsledky. Původní verify.py neposuzuje nový ZIP. [additional.sh](additional.sh) shrnuje jednotlivě provedené příkazy pro novou sadu včetně negativních kontrol. Skript zachová návratové kódy a při zjištěných chybách vrací 1. Soubor initial-p1.json je první samostatný odečet z rozhraní. Dvanáct úplných opakování a kontrol najdete v extra-ui.json.
- Matice jsou kombinovaná měření. Používají collect.js z předaného ZIPu a analyze a buildData ze zdrojů téhož commitu. Pohledy mají 1048 × 900 a 390 × 844. Nová matice ověřuje viditelnost hlavní ceny, přítomnost celé podmínky, skutečné značky u děleného textu a otisky viditelného textu i HTML. Výpočet času pro cenové vstupy je řízený. V historii je old verze 1.4.1, a a b jsou aliasy společné základny 1.4.3, prev je 1.4.4 a **next je zde posuzovaná 1.4.6**. [Diagnostika](diagnose.mjs) srovnává navíc zdroje 1.4.5 a 1.4.6 na kopii stejného nově získaného snímku. Starý instalační balíček se nepoužívá.
- [Chrome](chrome.mjs) načítá původní rozbalené soubory přes Extensions.loadUnpacked, kontroluje verzi a udělená oprávnění. Přístup vzniká stiskem ikony přes Extensions.triggerAction na kartě. Skripty používají řízený server nebo veřejný web podle popisu. [Přímé CDP](background.mjs) má jednorázový profil a v izolovaném testovacím prostředí používá přepínač --no-sandbox pouze s lokálním serverem. Oprávnění automatizace jsou oddělená od oprávnění rozšíření.
- [editor.mjs](editor.mjs) měří viditelný text a ovládání klávesnicí. V [return.mjs](return.mjs) mají řádky frames čas od změny v ms, událost, viditelnost, fázi, display, zobrazení Přehledu, shodu v kartě a detailu a viditelnost karty. V background mají řádky trace čas, událost, viditelnost, fázi, display a shodu v kartě a detailu. V [visibility.mjs](visibility.mjs) je navíc před shodou číslo požadavku. Záznamy jsou odečty DOM při requestAnimationFrame a událostech. Nevypovídají o každém fyzickém snímku monitoru. Skutečný návrat vyžaduje viditelnost visible → hidden → visible.
- [repeat.sh](repeat.sh) a [isolated.sh](isolated.sh) zachovávají výsledky každého pokusu, včetně selhání. U11 je již obslouženo místním HTTPS. Diagnostika u11.mjs se používá v režimu net, aby se nesoutěžilo o server. [watch.mjs](watch.mjs) čte podíl TaskDuration/Timestamp hlavního vlákna zdrojové karty po dobu zhruba 10 s před skenem a po něm. Odhad nezahrnuje všechna vlákna Chromu a neměří spotřebu baterie.

### Živý web

V čistém klonu se stejnou historií, připravenými balíčky npm a s přístupem na veřejné O₂ spusťte následující příkazy. Nevyžadují zakládání workflow ani oprávnění k zápisu. [Výsledky](FIELD.md) mohou s časem kolísat.

```bash
bash "$R/public.sh" "$D/public"
bash "$R/public.sh" "$D/public" context
```

### Uložení dalších výsledků

Výsledky ponechte v D. Chcete-li spustit novou agregaci bez změny uložených důkazů, zkopírujte pouze skripty do dalšího adresáře a přidejte živá měření. Spusťte z kořene přejímky.

```bash
mkdir -p "$D/export/evidence/public"
cp "$R"/*.py "$D/export/"
cp "$D/public/"*.json "$D/export/evidence/public/"
python3 "$D/export/export.py" "$D"
python3 "$D/export/gates.py" "$D"
python3 "$D/export/comparison.py"
python3 "$D/export/verify.py" "$D/pkg/$Z"
```

[Export](export.py) ověřuje původ ZIPu a odstraňuje místní cesty. [Souhrn sad](gates.py) čte návratové kódy a agreguje zachycené počty. [verify.py](verify.py) je kontrola uložených výsledků pro tento konkrétní kandidát a výše uvedený obsah veřejného webu. Při změně veřejné nabídky ověřte nový referenční vzorek samostatně. Vrácenou dvojku nelze vydávat za nový výsledek produktu. Žádné skutečné přihlašovací hodnoty nepoužívejte ani neukládejte.
