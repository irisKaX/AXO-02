# Oddělená kontrola posunu PR #21

Rozhodnými balíčky #23 zůstávají 1.2.2 a 1.3.1. Během měření přibyl potomek [8a1c0c493977960241847e498f5f17c5fceaff5e](https://github.com/irisKaX/AXO-02/commit/8a1c0c493977960241847e498f5f17c5fceaff5e). Autor jej [popisuje jako mezistav](https://github.com/irisKaX/AXO-02/pull/21#issuecomment-8257523877). Níže jsou vlastní cílené zkoušky, nikoli nová přejímka tohoto kandidáta. Původní stromy ani verze pro #23 se nezměnily.

Běžný Google Chrome 159.0.8154.112, nové profily a vlastní lokální HTTPS server. [Oddělená příprava](followup.py) ověřila každý soubor ZIPu vůči příslušné složce tohoto nového stromu. Nad balíčky znovu běžely stejné `seo.mjs` a `capture.mjs`.

| Balíček | SHA-256 |
|---|---|
| AXO-1.3.2-test.1.zip | `137d2ec7b163990c19b294604261bda9ed9545b9698813d7eb99ff0e7f8d3837` |
| AXO-1.3.2-test.1-snimky.zip | `5a292d73095f4eb03915da3adb572aa1446473bfb69882a50572e976a8eb47fa` |

- **PASS u kontrolovaných případů robots a canonical.** Vadný termín v meta i v HTTP a nerozlišitelný rozsah po sloučení dvou polí vracejí oranžovou UNCLEAR_RULE. Prošlý platný termín i zákaz pro Googlebot zůstaly červené. Obě adresy se shodují s `link.href`. Značka v citovaném názvu ani vazba na jiný dokument s anchor už nevytvářejí canonical. [Deset konkrétních stavů](evidence/8a1c0c4/seo-b-zip.json).
- **Omezení viewportu trvá.** I zde se při hodnotě `width=device-width, initial-scale=xxx` vrátí souhrn valid, přestože položka správně označuje initial-scale za neplatnou. Uživatel musí vidět i chybnou část.
- **PASS pro bezpečné odmítnutí, BLOCKED pro vlastní snímání.** Ani u návštěvníka ani s umělou přihlášenou relací nebyl bez povolení anonymního režimu zahájen žádný další požadavek ani vrácen obraz. Oba stavy skončily ANONYMOUS_NOT_ALLOWED. Původní skript pro 1.3.1 záměrně ponechává požadavek modrého kontrolního snímku. Proto `guest.ok=false` a návratový kód 1. Nelze z toho odvozovat schopnost pořídit bezpečný snímek po udělení nového přístupu. Oprávnění jsem podle #23 neměnil. [Obě kontroly](evidence/8a1c0c4/capture-c-zip.json).
- Tento commit nemění zdroj Collectoru, Analyzeru ani `watch.js`. Cílené ověření oprav SEO nepřenáší schválení na cenovou logiku ani na aktuálnost. Po spojení oprav opakovat celé rozhodnutí z nové přesné revize.

Při opakování vycházet z kroků přípravy v [návodu](METHOD.md). Vytvořit samostatnou pracovní kopii přes `git worktree add --detach "$D/later" 8a1c0c493977960241847e498f5f17c5fceaff5e`, dále `python3 "$R/followup.py" "$D"`. Xvfb a Chrome jako v hlavním běhu, pracovní adresář skriptů změnit z `$D` na `$D/spot` včetně proměnné ORIGINAL.

## Pozdější změny zdrojů ve stejné větvi

V [d800d42](https://github.com/irisKaX/AXO-02/commit/d800d42806e4c9c27cd11b6a5ea29f3054184329) jsem samostatně vyhodnotil čtyři kombinace parametrů přímo přes parseViewport a summarizeViewport. Oproti oběma starším verzím se u obou smíšených vstupů vrací `partly-invalid` se jménem chybného parametru. Platný případ zůstal platný a chybná šířka nula neplatná. **PASS pouze pro tyto funkce**. [Skript](viewport.mjs) lze spustit jako `node reviews/issue23/viewport.mjs` ve stromu s danými revizemi. [Výstup](evidence/viewport-followup.json). Nová podmínka v živém testu vyžaduje ověřené hlavičky. Nový test zoomu v [c011348](https://github.com/irisKaX/AXO-02/commit/c0113481438442a59d89a6c8fb136b1c2146db19) změnil výhradně testovací soubor. Ani jednu úpravu testu nepovažuji za nový úspěšný běh archivu.

**Doba platnosti robots v 1.3.2.** [Nový pokus](evidence/8a1c0c4/navigation-b-zip.json) se skutečným přechodem platného data v otevřeném panelu stále selhal. Zelená ALLOWED ještě 2 461 ms za mezí i po novém dotazu na hlavičky, EXPIRED až po obnově. Oprava nejasné syntaxe v této revizi neřeší samotný běh času.

## Cílené ověření nové verze #18 po změně v průběhu přejímky

[2a0eb3d48301c11af3e0000e9597c3acb9509e5c](https://github.com/irisKaX/AXO-02/commit/2a0eb3d48301c11af3e0000e9597c3acb9509e5c), Analyzer 1.4.3, původní AXO-1.2.3-test.1.zip, SHA-256 `15fde181229acd6ea5096f42f462d8c4a28b2a135b05af40f4e0a5af031236bf`. [Příprava a export](post18.py) ověřují archiv proti souborům tohoto stromu. Sady i cenové klíče jsou stejné jako při hlavní přejímce. Čerstvé snímky generují vlastní identifikátory. Při každém průchodu dostala 1.4.3 a připnutá B úplně stejný vstup. Ve všech 480 řádcích jsem zkontroloval shodu významových vstupů i všech vyhodnocení referenční 1.4.1 a kontrolní 1.4.2 se začátkem přejímky.

- **PASS pro cílené opakování cen.** Archivní klíč [254/258](evidence/2a0eb3d/prices-matrix.json), po zohlednění období 258/258, [doplněk 8/8](evidence/2a0eb3d/prices-extra.json), [nové případy 214/214](evidence/2a0eb3d/prices-new.json). V této sadě se ztratilo 0 dříve správných výsledků a zbývá 0 falešných rozhodnutí, včetně opačného směru podmínky a podmínky ve vedlejší větě. [Souhrn](evidence/2a0eb3d/prices.json).
- **PASS u dvou reprodukcí aktuálnosti.** V reálném Chrome po změně [průhlednosti přes třídu i atribut](evidence/2a0eb3d/sessions-a-zip.json) a po [uplynutí validThrough](evidence/2a0eb3d/period-a-zip.json) je výsledek již automaticky stale/outdated. Starší data v objektu zůstávají. UI musí respektovat stav.
- Výsledky nejsou schválením nového ZIPu. Všechny původní brány a zkoušky #23 se vztahují k připnutým verzím.

Po vytvoření prostředí z [návodu](METHOD.md) lze doplněk zopakovat samostatně.

```bash
git worktree add --detach "$D/post18" 2a0eb3d48301c11af3e0000e9597c3acb9509e5c
python3 "$R/post18.py" "$D"
ORIGINAL="$D/spot18/pkg/a" xvfb-run -a node "$R/transitions.mjs" "$D/spot18" a
ORIGINAL="$D/spot18/pkg/a" xvfb-run -a node "$R/boundary.mjs" "$D/spot18" a
node "$D/spot18/prices.mjs" "$D/spot18"
python3 "$R/post18.py" "$D" --export
```

## Cílené ověření společné 1.3.3

Poslední revizí **tohoto doplňku** je [4ef41150c24c2e99d16c8c9469ffc726ed8f9820](https://github.com/irisKaX/AXO-02/commit/4ef41150c24c2e99d16c8c9469ffc726ed8f9820). Ověřeno předkovství 2a0eb3d a nulový rozdíl podstromů src/collector a src/analyzer. Cenové výsledky 1.4.3 výše platí pro tento společný zdroj. Třetí přepočet týchž 480 vstupů nepočítám. Znovu jsem ověřil oba originální archivy a v každém běžícím rozšíření verze Collector 1.1.7 a Analyzer 1.4.3.

| Původní archiv | SHA-256 |
|---|---|
| AXO-1.3.3-test.1.zip | `8ada5b23624e2bbd62a2057c3f922facfdeee9bfa2a6e88db9e581d574342c80` |
| AXO-1.3.3-test.1-snimky.zip | `6bcf98ca2e6c6faab5cc3e0538e8cbbce2ed3857cbd92a59174841dc83c94707` |

- **PASS u reprodukovaných změn v základním ZIPu.** [Obě záměny viditelnosti](evidence/4ef4115/sessions-b-zip.json) i [termín ceny](evidence/4ef4115/period-b-zip.json) automaticky vedly na stale/outdated. [Konec pravidla robots](evidence/4ef4115/navigation-b-zip.json) byl při odečtu 1 508 ms po mezi označen VALIDITY_CHANGED. I po pokusu o ověření hlaviček zůstává stav outdated, po obnově EXPIRED. Dřívější částky i zelený signál zůstávají uvnitř starých dat, UI proto musí vždy vycházet z aktuálnosti celé relace.
- V [deseti případech SEO](evidence/4ef4115/seo-b-zip.json) se shodují všechny cílové adresy s Chrome. U odkazu na jiný dokument s anchor ani u citovaného názvu se nesprávná canonical nevrátila. Nejasný termín i nerozlišitelný rozsah HTTP jsou oranžové, platný minulý termín červený. Obě smíšené deklarace viewportu mají souhrn partly-invalid. Vlastní kontrola délek obrázků zůstala správná.
- **PASS pro bezpečné odmítnutí, BLOCKED pro možnost snímat.** [Základ](evidence/4ef4115/capture-b-zip.json) zůstává bez snímání. [Varianta se snímky](evidence/4ef4115/capture-c-zip.json) bez povolení anonymního režimu v obou případech skončila ANONYMOUS_NOT_ALLOWED, žádné načtení navíc, žádný obraz. Stejně jako u 1.3.2 skončil zachovaný skript kódem 1 pro nezískaný modrý kontrolní snímek. Nový izolovaný režim, skutečné soukromí jeho výstupu a zoom s uděleným přístupem zde nemají potvrzení. Podle #23 jsem přístupy neměnil.
- **Toto je kandidát na novou přejímku základního balíčku.** Výrazně lepší dílčí výsledek odůvodňuje přezkoušet právě tuto linii. Nezapočítávám jí brány, živé měření ani úplnou kontrolu UI ze starších verzí. Žádné novější verzi nepřiděluji souhrnný PASS.

```bash
git worktree add --detach "$D/post21" 4ef41150c24c2e99d16c8c9469ffc726ed8f9820
git merge-base --is-ancestor 2a0eb3d48301c11af3e0000e9597c3acb9509e5c 4ef41150c24c2e99d16c8c9469ffc726ed8f9820
git diff --exit-code 2a0eb3d 4ef4115 -- src/collector src/analyzer
python3 "$R/followup.py" "$D" --post21
for script in transitions boundary navigation seo capture
do
  ORIGINAL="$D/spot21/pkg/b" xvfb-run -a node "$R/$script.mjs" "$D/spot21" b
done
ORIGINAL="$D/spot21/pkg/c" xvfb-run -a node "$R/capture.mjs" "$D/spot21" c
```

### Srovnání s hlavami PR před předáním

Při poslední kontrole se obě větve znovu posunuly. Na [#18 a29d83a](https://github.com/irisKaX/AXO-02/commit/a29d83aff1953d951ecfbb9e878aaf85efa4b082) vůči 2a0eb3d jsem ověřil nulový rozdíl zdrojů, rozhraní, složky rozšíření a ZIPu 1.2.3. Rozdíl je ve volbě testů check:issue17 a uložených výsledcích. Na [#21 7f18ae3](https://github.com/irisKaX/AXO-02/commit/7f18ae3e903e7c05e6858a29149a280fc81355d0) vůči 4ef4115 jsou také beze změny zdroje, rozhraní, složky i oba ZIPy 1.3.3. Liší se dokumentace, spouštění a soubory testů a měření. Ověřeno rovněž předkovství a29d83a v 7f18ae3. Další kontrolu bych připnul k tomuto přesnému společnému základu, pokud mezitím nevznikne nová distribuce. Nové běhy autora nepřičítám k vlastním.
