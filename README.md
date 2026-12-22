# AXO · Page Inspector 1.1.0

Lokální rozšíření Chrome Manifest V3 pro kontrolu metadat, strukturovaných dat, nadpisů, odkazů a obrázků. Verze 1.1 doplňuje původ hodnot, vztahy a stav prvků podle [Issue #2](https://github.com/irisKaX/AXO-02/issues/2). [Výsledky testů a omezení](REVIEW-1.1.0.md) · [Předchozí verze](README-1.0.0.md)

## Instalace a praktické ověření

1. Stáhněte [AXO-1.1.0.zip](AXO-1.1.0.zip) a rozbalte ho do vlastní složky. Pro srovnání s verzí 1.0.0 ponechte obě složky oddělené a zapněte vždy jen jednu verzi.
2. V Chromu otevřete `chrome://extensions`, zapněte režim pro vývojáře a přes **Načíst rozbalené** vyberte složku s manifest.json. Při vývoji lze přímo vybrat `extension/`. Zkontrolujte verzi 1.1.0.
3. Na veřejné stránce po načtení klikněte na ikonu AXO. Inspector se otevře v nové kartě. Původní kartu ponechte otevřenou. Sekce používají stejný snímek. Tlačítko **Nová analýza** zopakuje sběr z původní karty. Po změně domény spusťte AXO ikonou přímo na cílové stránce.
4. V sekci **Strukturovaná data** rozbalte **Texty a ceny**, **Původ cen** a **Odpovědi**. Hodnota `priceRefs[].sourceId` ukazuje na `occurrenceId` v původu cen. U položky je vidět nadpis, identita karty, cenový box, režim a zdroj. Po rozbalení FAQ v cílové kartě vyčkejte na konec animace a proveďte novou analýzu.
5. U odkazu nebo obrázku otevřete **Zdroj a umístění**. Identifikátory prvků jsou dohledatelné v **Snímek a identita prvků**. U obrázků porovnejte deklaraci s currentSrc a dostupností. Výběr prohlížečem ještě nepotvrzuje stažení.

**Soukromí.** Používejte na veřejných stránkách. Collector nečte hodnoty formulářových polí, vynechává editovatelný a označený soukromý obsah. Rozpoznané citlivé údaje před předáním výsledku nahradí značkou ⟦AXO-skryto⟧. Detekce je heuristická. Nezaručuje anonymizaci libovolného osobního údaje ve volném textu. Snímek zůstává v paměti. Při sběru se neprovádí nové stažení stránky.

Oprávnění jsou nadále activeTab a scripting. Volitelné HTTP kontroly použijte jen pro důvěryhodné weby po kontrole seznamu oprávnění. Chrome může oprávnění uchovat. Kontroly používají až čtyři souběžné HEAD bez cookies a referreru s limitem 8 sekund. Vynechávají redigované adresy, dotazy a rozpoznané akce. Heuristika nemusí odhalit nestandardní akce. Interní odkaz znamená shodný origin.

## Datový záznam

| Význam | Kde ho najít |
|---|---|
| Snímek | `snapshot` s ID dokumentu, velikostí okna, DPR, posunem a stavem načtení. `source`, `url`, `time`, `frames` a `errors` zůstávají na nejvyšší úrovni. |
| Identita | `occurrenceId` označuje výskyt v jednom snímku. `nodeId` sdružuje údaje téhož živého uzlu. `nodes` eviduje rodiče, roli, třídy a DOM ID. Stejný objekt ve stejném izolovaném světě má díky WeakMap stále stejné ID. Nový dokument nebo nahrazený uzel znamená neověřenou návaznost. `path` je pouze poloha. |
| Umístění | `areas` obsahuje souběžné oblasti a odkazy na jejich uzly, včetně panelů menu, tarifu a FAQ. Základ tvoří sémantické značky a role, doplněné o rozpoznané komponenty O₂. |
| Stav | `visibility` odděluje CSS skrytí, sbalení, ořez předkem, průnik s oknem, aria-hidden a inert. Uvádí důvody a neznámé stavy. Neověřuje překrytí jinými vrstvami. |
| Texty | `visible` drží původní množinu kandidátů, tedy i obsah, který projde checkVisibility uvnitř oříznutého bloku. Posuzujte zároveň `visibility`, `containsCollapsed` a vazby `aggregates`. `hiddenTexts` uchovává další kandidáty mimo tento výběr. Obě skupiny jsou výběr podle značek a délky, nikoli výpis všech textových uzlů. |
| Ceny | `priceSources` eviduje zdroj, znění, měnu, pozici a kontext. `priceRefs` propojí vlastní i převzaté výskyty, v nejednoznačném případě uvede kandidáty. `offer.role` je vodítko podle značek a okolních hodnot. Neurčuje platnost akce ani automatickou shodu produktů. |
| Značky | JSON-LD se zachovává včetně neplatných bloků po ochraně citlivých údajů. Microdata a RDFa mají `evidence` s atributem hodnoty, textem a vazbou na další scope. `fields` je omezený přehled pro Inspector. |
| Odkazy | `labelSource` a `labels` dokládají zdroj popisku. `addressId` je místní pořadový identifikátor přesné absolutní adresy před maskováním. Slouží pro počítání v jediném snímku. Mezi snímky ho neporovnávejte. |
| Obrázky | `nodeId`, `sourceNodeId`, `pictureId`, `variant`, `pseudo` a `svg.uses` popisují vazby. `selected` značí pozorování currentSrc. `matchesCurrentSrc` označuje shodu adresy, nikoli důkaz konkrétní zvolené deklarace. `availability` rozlišuje loaded, failed, pending, inline a unknown. Bez dalšího stahování nelze ověřit každou alternativu. |

## Vývoj a testy

Použité prostředí zahrnovalo Node 24, Python 3.12, Playwright 1.62 a systémové Chromium 156 na PATH. Vše spouštějte z kořene repozitáře.

```sh
npm ci --ignore-scripts
npm run build
npm test
python tests/collector.py
python tests/run.py
python tests/package.py
```

Upravujte zdroje v `src/collector/`. esbuild generuje samostatný soubor `extension/collect.js` s návratovou hodnotou pro chrome.scripting. Pro CSS používáme [postcss-value-parser 4.2.0](https://github.com/TrySound/postcss-value-parser) s licencí MIT uvedenou v ZIPu. Všechen spustitelný kód je místní. Není potřeba CDN ani přístup k API. Sestavení záměrně ponechává čitelný kód.

- `python tests/hbo.py /cesta/k/soukromym/podkladum` porovnává archivovanou verzi 1.0.0 s aktuální verzí. Čtyři původní soubory rozpoznává rekurzivně podle SHA-256. Uchovávejte je mimo repozitář. Příznak `--baseline` spustí jen původní sběr.
- `python tests/run.py --native` vyžaduje Chromium dovolující vývojářská rozšíření. Používá dočasnou kopii s oprávněním pro loopback. Kliknutí na ikonu a uživatelský dialog oprávnění ověřte samostatně v produkčním ZIPu.
- `python tests/live.py https://www.o2.cz/osobni/oneplay/hbo-a-max` kontroluje nezávislé selektory na dostupné živé stránce. Změny DOM a ochrana údajů mohou rozdíly vysvětlit.

[Ukázky z veřejného syntetického testu](evidence/1.1.0/) · [Původní audit](https://github.com/irisKaX/AXO-02/issues/1#issuecomment-7950176018)
