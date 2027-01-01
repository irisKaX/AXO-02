# Jak přejímku zopakovat

## Uložené výsledky bez přístupu k webu

V kořeni větve `codex/review-30-phase2-d27a503` spusťte `python3 reviews/issue30/verify.py`. Volitelný první argument je cesta k vlastní kopii příslušného ZIPu. Kontrola ověří otisk, každou položku archivu a výběr podmínek nad uloženými měřeními. Pro tuto verzi očekávám návrat **1** a výpis chyb. Kód 2 znamená neúplné nebo nesouhlasící podklady. Kontrola se vztahuje pouze na toto předání.

## Nové měření stejného předání

Příkazy používají Linux, plný klon včetně větví a historie dřívějších přejímek, git, gh s přístupem ke čtení, unzip, OpenSSL, Xvfb s xauth, Node, Python s Playwrightem a jeho Chromium, Google Chrome se schopností CDP Extensions. Použijte samostatný testovací stroj s prázdnými profily. Podklady přejímky neslučujte do cizí větve. Vlastní výstup ukládejte mimo pracovní strom.

Místní běh proběhl na Debianu 13 x86_64, Google Chrome Stable **159.0.8154.112**, Node 24.22.3, npm 11.19.1, Playwright pro JS 1.66.1, Ajv 8.21.0, Python 3.12.14, Python Playwright 1.62.0 a Chromium 156.0.8078.79 pro Python. Nativní scénáře s oknem běžely přes Xvfb, ostatní podle příslušného testu v headless režimu. Při instalaci bylo možné využít lokální cache npm s `--offline`. [Živé návštěvy](FIELD.md) mají samostatný systém a verze v záznamech.

### Připnutí a sestavení

Použijte nový adresář D pro každý pokus. Pro získání originálu není potřeba spustit žádný build.

```bash
export D=$(mktemp -d)
export R="$PWD/reviews/issue30"
export B=d27a503b32347613652f7a5ed79de1dcad558893
export Z=AXO-1.5.0-test.1.zip
export AXO_CHROMIUM=$(command -v google-chrome)
mkdir -p "$D/pkg" "$D/log"
gh api "repos/irisKaX/AXO-02/contents/$Z?ref=$B" --jq .content | base64 -d > "$D/pkg/$Z"
echo "58ed3484c10d306e0add9a33baffabc7bda888d4f0ac099987f206f16c36012a  $D/pkg/$Z" | sha256sum -c -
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

Při neshodě otisku, souborů či revize zastavte přejímku. [project.sh](project.sh) kontroluje generované soubory před sestavením, samostatně sestaví Collector, jádro a UI v bc, zabalí UI a použije `cmp` a `diff -qr`. Přímo z předaného ZIPu spouští U01–U27. Historický absolutní import Playwrightu pod /opt/node-tools v nativním testu řeší [path.cjs](path.cjs) výhradně přesměrováním cesty k závislosti.

```bash
bash "$R/project.sh" "$D"
cat "$D/log/progress"
python3 "$R/pin.py" "$D"
(cd "$D/b" && npm run check:final -- --offline --out "$D/offline") >"$D/log/offline.log" 2>&1
echo $? > "$D/log/offline.rc"
```

Záznam [gates.json](evidence/gates.json) rozlišuje jednotlivé návratové kódy. project.sh zde skončil 1 kvůli U11 a běhu check:ui. Kroky source-core až diff musejí projít. Offline sada spouští také testy staršího samostatného Collectoru, které v jednorázové kopii b nově vykreslí šest kontrolních PNG v evidence/1.1.7. `final.mjs` při kontrole čistoty vylučuje evidence. Ověřeno samostatně, mimo tuto složku žádná změna. Kopie bc po sestavení čistá. Nikdy nepřenášet vygenerované PNG do kandidáta.

[pin.py](pin.py) požaduje původní commity [#19](https://github.com/irisKaX/AXO-02/tree/382215cce5f5d4135c5e36e7158f53ffd65fad0e/reviews/issue19), [#23](https://github.com/irisKaX/AXO-02/tree/ff686d82603e224b81cbed5a5754b9ca4857d475/reviews/issue23) a [#25](https://github.com/irisKaX/AXO-02/tree/d38b94cdedcf0bc8f1a0d798355465848cc2d169/reviews/issue25). Do D připraví kopie původních vstupů a hodnoticích funkcí. Zachovává očekávání, volí verzi Analyzeru a předává správný model. [Adaptér](adapter.mjs) kontroluje soubory originálu, otevře ikonu nad zdrojovou kartou a očekává novou Plochu ve stavu idle. Starší testy API si pak v této stránce vytvoří samostatný veřejný klient. Výstup API a text viditelný v UI ověřuji zvlášť.

### Regrese a nové scénáře

Příkazy jsou samostatné. Záměrně pokračujte po reprodukci chyby. Záporný výsledek má zůstat v záznamu. Jeden běh trvá desítky minut, obzvlášť při omezeném počtu CPU.

```bash
bash "$R/regress.sh" "$D"
bash "$R/more.sh" "$D"
node "$R/matrix.mjs" "$D" run
node "$R/split.mjs" "$D"
node "$R/dates.mjs" "$D"
for test in privacy more-privacy early editor return background watch
do
  xvfb-run -a node "$R/$test.mjs" "$D"
  echo "$test $?"
done
xvfb-run -a node "$R/watch.mjs" "$D" quiet
node "$R/u11.mjs" "$D" net
node "$R/u11.mjs" "$D" local
for run in 1 2
do
  node "$D/b/tests/ui/native.mjs" --from "$D/pkg/$Z" --only U21 --out "$D/u21-$run.json"
done
```

- [regress.sh](regress.sh) opakuje U11, 432 rozhodnutí, Oneplay, historii, display, headers, freshness, confidential, navigation, seo, boundary, transitions a přípustnost snímání. [more.sh](more.sh) znovu načte přesnou verzi 150 původních zkoušek z `0829c9dff9d008b8d97cbf8dc9a950ce8fc863fc` a použije ji s aktuálními knihovnami kandidáta. Navíc ověří kontrakt, viewport a animovaná počítadla.
- U matic používám `collect.js` z originálního ZIPu s připnutými `analyze` a `buildData` ze zdrojů. Šířky 1048 a 390. Generované jádro v ZIPu odpovídá sestavení stejného commitu. Historie obsahuje sloupce old pro 1.4.1, a a b pro společnou základnu 1.4.3, prev pro 1.4.4 a **next pro kandidáta 1.4.5**. Dva aliasy stejné základny se nepočítají jako dvě ověření.
- [Chrome](chrome.mjs) načítá původní rozbalené soubory přes `Extensions.loadUnpacked`, kontroluje verzi a udělená oprávnění. Přístup vzniká stiskem ikony na kartě, zdroj je při řízených zkouškách lokální server HTTPS. [Přímé CDP](background.mjs) má vlastní jednorázový profil a v izolovaném testovacím prostředí používá `--no-sandbox` pouze s lokálním serverem. Veřejný test používá odlišnou cestu. Oprávnění automatizace nejsou oprávnění rozšíření.
- [editor.mjs](editor.mjs) ukládá pozorování. Úspěšný konec skriptu znamená dokončené měření. Ověřte obsah každého řádku proti [kritériím](FINDINGS.md). [watch.mjs](watch.mjs) zaznamenává změny zobrazeného stavu, [return.mjs](return.mjs) a background sledují jednotlivé vzorky. V return je pořadí čas od změny v ms, událost, viditelnost, fáze, display, otevřený Přehled, shoda v kartě, shoda v detailu, viditelnost karty. V background je pořadí čas, událost, viditelnost, fáze, display, shoda v kartě a detailu. Název `paintedOld` označuje vzorky DOM.
- [public.sh](public.sh) lze spustit z kořene ve stroji s přístupem na veřejné O₂ jako `bash reviews/issue30/public.sh "$D/public"` a `bash reviews/issue30/public.sh "$D/public" context`. Výsledky závisí na aktuálním webu. K opakování není zapotřebí měnit workflow.

### Jak interpretovat odchylky

1. **U11.** V původní sadě [26/27](evidence/original.json), samostatně [0/1](evidence/u11.json), [stejně mimo sandbox](evidence/u11-outside.json). [Diagnostika](u11.mjs) čítá zásahy směrování přes Playwright. [Výchozí cesta](evidence/u11-net-diag.json) vidí jen jedno obsloužení vyber-a, nová karta skončí na chrome-error. [Lokální HTTPS](evidence/u11-local-diag.json) při stejném jediném zásahu obdrží ještě jeden skutečný požadavek vyber-a přímo na server. [U11 pak projde](evidence/u11-local.json) při zachování původního testu, očekávání a ZIPu. Nezávisle [privacy](evidence/privacy30.json) potvrzuje cílovou adresu, upozornění na ikonu a nezměněný počet skenů. Pro spolehlivý offline test zajistit HTTPS původ i pro úplně první navigaci z `chrome.tabs.create`.
2. **U21.** [check:ui](evidence/rebuilt-ui.json) nad shodným novým sestavením hlásí U11 a jednou U21. U21 po opakování nestihlo úvodní ready a zachytilo old. Termín se připravuje 14 s předem už před otevřením, opakování ikony spotřebuje 6 s. To může vysvětlit výsledek U21. Příčina samotných zmeškaných kliknutí zůstává otevřená. Nad originálem přišel stav old až po termínu ve třech měřeních s odchylkou [122](evidence/original.json), [59](evidence/u21-1.json) a [73 ms](evidence/u21-2.json). Doporučuji ověřit kladný zbytek času před skenem, zapsat jej a měřit termín relativně k připravené kartě. Zachovat zkoušku přesné meze.
3. **První aktivace.** Při check:ui jedno opakování u U15 a U21. Při prvních dvou pokusech o test titulku chyběla podmínka čitelné zdrojové adresy, test skončil před měřením. Následně jsem vyčkal na načtení a 450 ms. [Doplňujících 12 pokusů](evidence/early.json) po 0, 50 a 450 ms prošlo bez opakování. Problém nelze spolehlivě připsat produktu ani vyloučit. První start zkontrolovat na Macu. Při prvním nastavení samostatného CDP skončil Chrome před měřením, záznam bg. Výsledný běh back s lokálním serverem skončil 1 po zaznamenání P1.
4. **Průkaznost.** Projektové příkazy check:phase2 používají první `--from`, tedy jméno lokálního binárně shodného sestavení. Jejich [šest výsledků](evidence/phase.json) je vedlejší důkaz. Průchod z originálu dokládají samostatně U, vlastní automatizace UI a veřejné běhy. [K](evidence/k.json) a [N](evidence/n.json) používají technickou složku extension-core. Offline sada navíc kontroluje samostatný Collector 1.1.7. Žádný z těchto běhů nenahrazuje předané UI.

[export.py](export.py) a [gates.py](gates.py) jsou nástroje pro archivaci původní kompletní pracovní složky měření včetně místních diagnostických opakování. Píšou do evidence, nejsou třeba pro nezávislé opakování. Tabulky zachovávají i návratové kódy neúspěšných pokusů. Uložené důkazy obsahují syntetická data, agregáty a omezený veřejný kontext, bez přihlašovacích hodnot a protokolů prohlížeče.
