# Jak přejímku zopakovat

## Uložené výsledky bez přístupu k webu

V kořeni větve `codex/review-30-round3-930c31f` spusťte `python3 reviews/issue30-round3/verify.py`. Volitelný první argument je cesta k vlastní kopii příslušného ZIPu. Kontrola ověří otisk, každou položku archivu a výběr podmínek nad uloženými měřeními. Pro tuto verzi očekávám návrat **1** a výpis chyb. Kód 2 znamená neúplné nebo nesouhlasící podklady. Kontrola se vztahuje pouze na toto předání.

## Nové měření stejného předání

Příkazy používají Linux, plný klon včetně větví a historie dřívějších přejímek, git, gh s přístupem ke čtení, unzip, OpenSSL, Xvfb s xauth, Node, Python s Playwrightem a jeho Chromium, Google Chrome se schopností CDP Extensions. Použijte samostatný testovací stroj s prázdnými profily. Podklady přejímky neslučujte do cizí větve. Vlastní výstup ukládejte mimo pracovní strom.

Místní běh proběhl na Debianu 13 x86_64, Google Chrome Stable **159.0.8154.112**, Node 24.22.3, npm 11.19.1, Playwright pro JS 1.66.1, Ajv 8.21.0, Python 3.12.14, Python Playwright 1.62.0 a Chromium 156.0.8078.79 pro Python. Nativní scénáře s oknem běžely přes Xvfb, ostatní podle příslušného testu v headless režimu. Při instalaci bylo možné využít lokální cache npm s `--offline`. [Živé návštěvy](FIELD.md) mají samostatný systém a verze v záznamech.

### Připnutí a sestavení

Použijte nový adresář D pro každý pokus. Pro získání originálu není potřeba spustit žádný build.

```bash
set -e -o pipefail
export D=$(mktemp -d)
export R="$PWD/reviews/issue30-round3"
export B=930c31f489896cd0517777e56e6697e9f1998655
export Z=AXO-1.5.2-test.1.zip
export AXO_CHROMIUM=$(command -v google-chrome)
mkdir -p "$D/pkg" "$D/log"
gh api "repos/irisKaX/AXO-02/contents/$Z?ref=$B" --jq .content | base64 -d > "$D/pkg/$Z"
echo "de41bac80ed69afe71c25c4b0a67bc17ca846f50a36c7c9a31c987e3e16f99a3  $D/pkg/$Z" | sha256sum -c -
git show "$B:$Z" | cmp - "$D/pkg/$Z"
unzip -t "$D/pkg/$Z"
unzip -q "$D/pkg/$Z" -d "$D/pkg/app"
git worktree add --detach "$D/b" "$B"
git worktree add --detach "$D/bc" "$B"
npm ci --ignore-scripts --prefix "$R"
ln -s "$R/node_modules" "$D/node_modules"
(cd "$D/b" && npm ci --ignore-scripts)
(cd "$D/bc" && npm ci --ignore-scripts)
```

Porovnejte čistě sestavený ZIP s kopií v `pkg`. Při nesouladu verze, commitu či otisku přejímku zastavte. [project.sh](project.sh) nejdřív zkontroluje generované zdroje, sestaví Collector, jádro a UI, zabalí UI a porovná obsah i bajty. Na chybu testu reaguje záznamem návratového kódu a pokračováním v nezávislých testech. V dalších krocích používá pro původní U přímo cestu v `pkg`, pro `check:phase2` a `check:ui` pracovní kopii sestavení. V této přejímce byla po neúspěšném startu přímého Chromu první sada zastavena až po zápisu všech 31 výsledků. Zbytek pokračoval přes [follow.sh](follow.sh) a `check:ui` nad třetí čistou kopií revize. [path.cjs](path.cjs) přesměruje jedinou absolutní cestu Playwrightu na lokální závislost. V Git historii musí být dostupné objekty původních přejímek.

```bash
set +e
bash "$R/project.sh" "$D"
echo $? > "$D/log/project.rc"
python3 "$R/pin.py" "$D" || exit 2
(cd "$D/b" && npm run check:final -- --offline --out "$D/offline") >"$D/log/offline.log" 2>&1
echo $? > "$D/log/offline.rc"
export NODE_OPTIONS=--require=$R/path.cjs
(cd "$D/bc" && xvfb-run -a node tests/phase2/replay30.mjs --round 2 --from "$D/pkg/$Z" --out "$D/official2.json") >"$D/log/official2.log" 2>&1
echo $? > "$D/log/official2.rc"
unset NODE_OPTIONS
```

`check:phase2` spojuje části operátorem `&&`. Nenulový konec prvního přehrání zabraňuje spuštění druhého. Proto je druhé přehrání spouštěno i samostatně. `check:final --offline` je projektová kontrola zdrojů a balíčku Collectoru. Nemůže rozhodnout přejímku rozhraní. Výsledky [K](evidence/k.json) a [N](evidence/n.json) patří technickému sestavení `extension-core`. Testy tohoto sestavení smějí pracovat s jinými oprávněními než uživatelská aplikace.

### Vlastní přejímka

Příkazy níže jsou pro nový prázdný D po výše uvedeném připnutí. Lze je spustit postupně. Pro zkoušku zátěže spusťte `repeat.sh` souběžně s nezávislými testy. Pro izolované měření naopak vyčkejte konce ostatních běhů. Řízené testy v Chromu používají čerstvý profil a HTTPS pod jménem o2.cz směrovaným pouze uvnitř tohoto profilu na lokální server. Nic nezadávejte do skutečného webu. Přímý Chrome U29 potřebuje funkční vlastní sandbox.

```bash
set +e
bash "$R/regress.sh" "$D"
bash "$R/more.sh" "$D"
bash "$R/recheck.sh" "$D"
bash "$R/additional.sh" "$D"
node "$R/independent.mjs" "$D" independent
node "$R/control.mjs" "$D"
xvfb-run -a node "$R/shield.mjs" "$D" pilot original,tariff
xvfb-run -a node "$R/shield.mjs" "$D" shield original,time,account,sentence,grouped,hyphens,after,before,question,diacritics,english,mobile,sms,short,pin,nonbreaking,second,multi
xvfb-run -a node "$R/shield.mjs" "$D" ordinary tariff,shop,year,phone,how,login
xvfb-run -a node "$R/shield.mjs" "$D" confirm account,second
xvfb-run -a node "$R/proof.mjs" "$D"
bash "$R/repeat.sh" "$D"
(cd "$D/b" && node tests/ui/native.mjs --from "$D/pkg/$Z" --out "$D/alone-full.json")
bash "$R/isolated.sh" "$D"
xvfb-run -a node "$R/return.mjs" "$D" quiet
git fetch origin main
python3 "$R/trees.py" "$D"
```

Pro dvě nejkratší reprodukce stačí po `pin.py` spustit `xvfb-run -a node "$R/shield.mjs" "$D" sample account,original` a `xvfb-run -a node "$R/proof.mjs" "$D"`. První příkaz při odhalení údaje vrací 1. Druhý čte řádky v panelu a model. Jeho návratový kód udává dokončení měření. Ověření obsahu najdete v [reprodukcích](FINDINGS.md).

- [pin.py](pin.py) čte původní testy s plnými identifikátory #19, #23 a #25 přímo z gitu. V jednorázových kopiích v D připojí verzi, cesty a použitý balíček. Nezasahuje do původních přejímek ani do implementace. [regress.sh](regress.sh) opakuje U11, rozhodnutí #25, Oneplay, historii, display, headers, freshness, confidential, navigation, seo, boundary, transitions a dostupnost snímání. [more.sh](more.sh) načítá původních 150 očekávání před úpravou z revize 0829c9dff9d008b8d97cbf8dc9a950ce8fc863fc. Přidává kontrakt, viewport a animovaná počítadla.
- [Adaptér](adapter.mjs) pro #23 přepíná starou podmínku automatického skenu na očekávanou nečinnou Plochu, kontroluje otisky a ID karty. Samostatný klient pak testuje skutečné rozhraní inspektoru. Úplný viditelný průchod ověřují jiné skripty včetně nativních U.
- [recheck.sh](recheck.sh) přehrává první kolo. [additional.sh](additional.sh) přehrává druhé. [comparison.py](comparison.py) porovnává klíče, včetně otisků HTML a viditelného textu 768 vstupů a nabídek pro 192 vysvětlení, s archivem druhého kola. Otisky dřívějších 176 řádků v [inputs.json](evidence/inputs.json) rozlišují totožné HTML pod více označeními. Staré verze AXO se nespouštěly.
- [Nezávislé vstupy](independent.mjs) byly [zafixovány před měřením](https://github.com/irisKaX/AXO-02/blob/e26e8c702205e79877af7a59a24dca09e69f4d22/reviews/issue30-round3/EXPECTATIONS.md). Cenové matice společně měří `collect.js` z původního ZIPu, `analyze` a `buildData` ze zdrojů na předaném commitu. Každý vstup projde viditelným HTML v prohlížeči. Pohledy 1048 × 900 a 390 × 844. Čas analýzy je řízený. `roles` má pořadí částka, aktuálnost, role, stav, důvod. V souborech `prices-*.json` je `next` právě Analyzer 1.4.7. [check-ui.mjs](check-ui.mjs) a [proof.mjs](proof.mjs) pak spojují vybrané výsledky podle otisku s přímým čtením původního panelu. Nový běh Inspector API probíhá až po odečtu obrazovky. [control.mjs](control.mjs) ověřuje samostatné funkce ze zdrojů. Je to vysvětlení příčiny.
- [shield.mjs](shield.mjs) zapisuje výhradně šablony s @ a příznaky. U titulku se testuje skutečně otevřený Title včetně citace. Běžné titulky musí zůstat beze změny. V průběžném [výřezu](evidence/initial-shield.json) jsou stejné řádky jako v celé sadě. Pilot, opakování a kontrolní funkce se do počtu případů nepřičítají.
- [Chrome](chrome.mjs) načítá původní rozbalené soubory přes Extensions.loadUnpacked, kontroluje verzi a udělená oprávnění. Přístup vzniká stiskem ikony přes Extensions.triggerAction na kartě. Skripty používají řízený server nebo veřejný web podle popisu. [Přímé CDP](background.mjs) má jednorázový profil a v izolovaném testovacím prostředí používá přepínač --no-sandbox pouze s lokálním serverem. Oprávnění automatizace jsou oddělená od oprávnění rozšíření.
- [editor.mjs](editor.mjs) měří viditelný text a ovládání klávesnicí. V [return.mjs](return.mjs) mají řádky frames čas od změny v ms, událost, viditelnost, fázi, display, zobrazení Přehledu, shodu v kartě a detailu a viditelnost karty. V background mají řádky trace čas, událost, viditelnost, fázi, display a shodu v kartě a detailu. V [visibility.mjs](visibility.mjs) je navíc před shodou číslo požadavku. Záznamy jsou odečty DOM při requestAnimationFrame a událostech. Nevypovídají o každém fyzickém snímku monitoru. Skutečný návrat vyžaduje viditelnost visible → hidden → visible.
- [repeat.sh](repeat.sh) a [isolated.sh](isolated.sh) zachovávají výsledky každého pokusu, včetně selhání. U11 je již obslouženo místním HTTPS. Diagnostika u11.mjs se používá v režimu net, aby se nesoutěžilo o server. [watch.mjs](watch.mjs) čte podíl TaskDuration/Timestamp hlavního vlákna zdrojové karty po dobu zhruba 10 s před skenem a po něm. Odhad nezahrnuje všechna vlákna Chromu a neměří spotřebu baterie.

### Živý web

V čistém klonu se stejnou historií, připravenými balíčky npm a s přístupem na veřejné O₂ spusťte následující příkazy. Nevyžadují zakládání workflow ani oprávnění k zápisu. [Výsledky](FIELD.md) mohou s časem kolísat.

```bash
bash "$R/public.sh" "$D/public"
bash "$R/public.sh" "$D/public" context
```


### Jak číst archiv

[Export](export.py) zpracovává konkrétní místní záznamy tohoto kola, včetně nedokončeného pokusu, [souhrn](gates.py) čte návratové kódy a počty. Nový běh ukládejte mimo archiv. Není potřeba záměrně vyvolávat selhání prostředí pro vytvoření stejných souborů. [Kontrola](verify.py) odvozuje závěr z uložených dat a zadaného ZIPu. Všechny pokusy popisuje [souhrn přejímky](README.md). U zavádějícího skrytí karty se kontrolují konkrétní záznamy viditelnosti a samostatný skutečný přechod. Nedostatečné vzorkování v souběhu nenahrazuje izolované opakování. Vlastní testy s prokázanou chybou mají v konečném rozhodnutí přednost i při úspěchu všech projektových sad.
