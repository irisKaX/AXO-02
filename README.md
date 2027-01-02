# AXO · Rozšíření pro editory webu O2

**Aktuálně probíhá fáze 2.** [Balíček 1.5.1-test.1](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8285473876) z [PR #31](https://github.com/irisKaX/AXO-02/pull/31) opravil čtyři původní případy. [Druhá nezávislá kontrola](https://github.com/irisKaX/AXO-02/issues/30#issuecomment-8286425373) odhalila tři další blokující chyby. Další postup a odložené návrhy jsou v [plánu vývoje](ROADMAP.md).

**[Plán vývoje a stav projektu](ROADMAP.md)** · [Claude · společný ZIP #29](https://github.com/irisKaX/AXO-02/issues/29) · [Codex · nezávislé ověření #30](https://github.com/irisKaX/AXO-02/issues/30)

Pro praktické převzetí na Macu použij až nový ZIP z #29 s výsledkem **PASS** v #30 pro stejnou verzi a SHA-256. Starší 1.4.0-test.1 slouží pouze k ukázce rozhraní. Převzetí na Macu je samostatný krok před uzavřením fáze 2.

[Prototyp 27](https://iriskax.github.io/AXO-02/prototypes/AXO-prototyp-27.html) · [Schválený katalog komponent](https://iriskax.github.io/AXO-02/katalog/)

---

## Archiv · Page Inspector 1.1.5

Původní návod a příkazy níže patří historickému samostatnému Page Inspectoru (Collector 1.1.x). Pro současné testování použij plán výše.

Lokální rozšíření Chrome Manifest V3 pro kontrolu metadat, strukturovaných dat, nadpisů, odkazů a obrázků. Verze 1.1 doplňuje původ hodnot, vztahy a stav prvků podle [Issue #2](https://github.com/irisKaX/AXO-02/issues/2). [Výsledky testů a omezení](CANDIDATE-1.1.6-1.1.0.md) · [Kandidát 1.1.5](CANDIDATE-1.1.5-1.0.4.md) · [Verze 1.1.4](REVIEW-1.1.4.md) · [Verze 1.1.3](REVIEW-1.1.3.md) · [Verze 1.1.2](REVIEW-1.1.2.md) · [Verze 1.1.1](REVIEW-1.1.1.md) · [Výchozí stav 1.1.0](REVIEW-1.1.0.md)

## Instalace a praktické ověření

1. Stáhněte [AXO-1.1.5.zip](AXO-1.1.5.zip) a rozbalte ho do vlastní složky. Pro srovnání se starší verzí ponechte obě složky oddělené a zapněte vždy jen jednu verzi.
2. V Chromu otevřete `chrome://extensions`, zapněte režim pro vývojáře a přes **Načíst rozbalené** vyberte složku s manifest.json. Při vývoji lze přímo vybrat `extension/`. Zkontrolujte verzi 1.1.4.
3. Na veřejné stránce po načtení klikněte na ikonu AXO. Inspector se otevře v nové kartě. Původní kartu ponechte otevřenou. Sekce používají stejný snímek. Tlačítko **Nová analýza** zopakuje sběr z původní karty. Po změně domény spusťte AXO ikonou přímo na cílové stránce.
4. V sekci **Strukturovaná data** rozbalte **Texty a ceny**, **Původ cen** a **Odpovědi**. Hodnota `priceRefs[].sourceId` ukazuje na `occurrenceId` v původu cen. U položky je vidět nadpis, identita karty, cenový box, režim a zdroj. Po rozbalení FAQ v cílové kartě vyčkejte na konec animace a proveďte novou analýzu.
5. U odkazu nebo obrázku otevřete **Zdroj a umístění**. Identifikátory prvků jsou dohledatelné v **Snímek a identita prvků**. U obrázků porovnejte deklaraci s currentSrc a dostupností. Výběr prohlížečem ještě nepotvrzuje stažení.

## Soukromí a síť

Používejte pouze na veřejných stránkách bez přihlášení. **Přihlášené zóny, účty, soukromé dokumenty a platební stránky nejsou ověřený kontext.** Collector nečte cookies, storage, síťové hlavičky ani hodnoty formulářových polí. Při průchodu vynechává editovatelný a označený soukromý obsah včetně slotů v otevřených shadow roots. Čte jen hlavní dokument. Uzavřené kořeny nelze standardním DOM procházet ani spolehlivě zjistit, jak uvnitř používají veřejný text.

Rozpoznané citlivé údaje před opuštěním izolovaného prostředí nahrazuje značka ⟦AXO-skryto⟧ nebo se vynechá celý rizikový zdroj. Skrývá se jen rozpoznaná část, okolní text zůstává. Názvy polí se posuzují po segmentech vnořené cesty (`user[password]`) a po slovech (`x-api-key`, `userPassword`), IBAN a číslo karty podle kontrolních číslic. Běžná slova jako `code` nebo `key` v souvislém textu rozhodují až spolu s podobou hodnoty. O popiscích, kontaktech a rozsazích cen se rozhoduje jednou nad celým odstavcem, výsledek se promítne do všech uzlů. Heslo v sousední buňce tabulky nebo telefon rozdělený do více prvků se nahradí značkou v místě výskytu. Počet takových míst je v `redaction.omitted`, u nadřazeného uzlu v `nodes[].omitted`. Detekce nezaručuje anonymizaci volného textu, nestandardních zápisů, binárních dat a neoznačených tajemství. Snímek zůstává v paměti. Sběr sám nevytváří síťové požadavky.

Povinná oprávnění jsou `activeTab` a `scripting`. Volitelná kontrola HEAD i žádosti o oprávnění jsou omezeny na HTTP a HTTPS na přesném hostu `www.o2.cz` se standardním portem. Spouští se jen na tomto hostu. Ostatní cíle zůstávají v inventuře. Až čtyři souběžné HEAD používají limit 8 sekund na řetězec, bez cookies a referreru. Dotazy, rozpoznané akce a redigované adresy se vynechávají. Chrome může oprávnění uchovat. Každý čitelný cíl přesměrování musí projít stejnou kontrolou. Když Chrome skryje Location, AXO přesměrování nenásleduje a vrátí „Neověřeno“.

## Datový záznam

| Význam | Kde ho najít |
|---|---|
| Snímek | `snapshot` s ID dokumentu, velikostí okna, DPR, posunem a stavem načtení. `source`, `url`, `time`, `frames` a `errors` zůstávají na nejvyšší úrovni. |
| Identita | `occurrenceId` označuje výskyt v jednom snímku. `nodeId` sdružuje údaje téhož živého uzlu. `nodes` eviduje rodiče, roli, třídy a DOM ID. Stejný objekt ve stejném izolovaném světě má díky WeakMap stále stejné ID. Příznak `contentChanged` porovnává otisk sanitizovaného obsahu a potomků s předchozím pozorováním stejného uzlu. Hodnota null nebo chybějící pole znamená neznámou změnu. Kolize a shodně skryté údaje mohou rozdíl zakrýt. Nový dokument nebo nahrazený uzel znamená neověřenou návaznost. `path` je pouze poloha. |
| Umístění | `areas` obsahuje souběžné oblasti a odkazy na jejich uzly, včetně panelů menu, tarifu a FAQ. Základ tvoří sémantické značky a role, doplněné o rozpoznané komponenty O₂. |
| Stav | `visibility` odděluje CSS skrytí, sbalení, ořez předkem, průnik s oknem, aria-hidden a inert. Uvádí důvody a neznámé stavy. Neověřuje překrytí jinými vrstvami. |
| Texty | `visible` drží původní množinu kandidátů, tedy i obsah, který projde checkVisibility uvnitř oříznutého bloku. Posuzujte zároveň `visibility`, `containsCollapsed` a vazby `aggregates`. `hiddenTexts` uchovává další kandidáty mimo tento výběr. Samostatná kolekce `additionalTexts` ve výstupu Collectoru zachovává další texty včetně dlouhých odstavců, buněk, tlačítek a přímých fragmentů. `containsHidden` upozorňuje na převzatý skrytý obsah. Samostatnou sekci pro tato data Inspector nemá. |
| Ceny | `priceSources` eviduje zdroj, znění, měnu, pozici a kontext. `priceRefs` propojí vlastní i převzaté výskyty, v nejednoznačném případě uvede kandidáty. `offer.role` je vodítko podle značek a okolních hodnot. Úsporu značí `savings`, rozsah má i `endAmount`. `table` dokládá řádek a sloupec. `contextStatus: known` znamená nalezený nadpis nebo oba popisky tabulky, ne ověřený produkt. Název produktu je v `offer.name` jen s doloženou kartou, jinak je prázdný a `offer.nameStatus` je `unknown`. Podnadpis pojmenuje nabídku jen ve skupině se sourozencem, nadpisy typu „Cena“, platba nebo doručení nikdy. Sekce může mít známý kontext i při neznámém jménu produktu. U „od 200 do 400 Kč“ je v jednom zdroji `amount` i `endAmount`. Neúplný zápis může mít `amountStatus: ambiguous` bez seznamu alternativ. `amountStatus: ambiguous` a `alternatives` označují částku, kterou lze číst dvěma způsoby (`iPhone 15 490 Kč`, `Internet 500 – 499 Kč`). Platnost akce se nevyhodnocuje. |
| Značky | Platné JSON-LD se zpracovává jako datové typy. Při neplatném JSON se uchová umístění a diagnostika `invalid-json-omitted` s prázdným raw. Opakované klíče mají diagnostiku `duplicate-json-keys` a hodnotu podle JSON.parse. Microdata a RDFa mají `evidence` s atributem hodnoty, textem a vazbou na další scope. `fields` je omezený přehled pro Inspector. |
| Odkazy | `labelSource` a `labels` dokládají zdroj popisku. `addressId` je náhodně prefixovaný pořadový identifikátor přesné absolutní adresy před maskováním. Slouží pro počítání v jediném snímku. Mezi snímky ho neporovnávejte. |
| Obrázky | `nodeId`, `sourceNodeId`, `pictureId`, `variant`, `pseudo` a `svg.uses` popisují vazby. `selected` značí pozorování currentSrc. `matchesCurrentSrc` označuje shodu adresy, nikoli důkaz konkrétní zvolené deklarace. `availability` rozlišuje loaded, failed, pending, inline a unknown. Bez dalšího stahování nelze ověřit každou alternativu. |

Při přenosu se vynechávají prázdná pole `clippers`, `disclosures`, `hiddenReasons` a nulové atributy uzlů `domId`, `role`, `controls`, `expanded`. Hodnoty obrázků od 4 096 jednotek UTF-16 ukládá Collector jednou do `imageValues`. Pole `srcRef`, `urlRef`, `declaredRef` a `variant.rawRef` jsou indexy od nuly, odpovídající řetězec v řádku je při přenosu prázdný. Před zobrazením se obnoví hodnoty i výchozí pole.

## Vývoj a testy

**Rychlá kontrola sestaveného Collectoru** z kořene repozitáře funguje bez sítě a soukromých souborů.

```sh
npm run check:collector
```

Spouští 42 testů včetně šesti nálezů z review 1.1.2, nálezů A–F z review 1.1.3, opačných případů, náhodného členění značkami a simulovaného Inspectoru. Používá aktuální `extension/collect.js`. Po změně zdrojů nejdřív spusťte `npm run build`. Stejná kontrola je součástí `npm test` za sadou Node. Varianta `npm run check:collector -- --zip` ověří každý soubor balíčku proti `extension/` a použije skript vybalený ze ZIPu. Chyba, chybějící závislost nebo přeskočený test vrátí nenulový kód. Stav NEOVĚŘENO se nepočítá jako úspěch.

Před předáním spusťte celou následující posloupnost. Měření `compare.py` vyžaduje oba ZIPy 1.1.4 a 1.1.5. Nespouštějte při něm další zátěžové testy.

Použité prostředí zahrnovalo Node 22, Python 3.13, Playwright 1.63 a Chrome for Testing 159 na PATH jako `chromium`. Vše spouštějte z kořene repozitáře.

```sh
npm ci --ignore-scripts
npm run build
npm test
python tests/context.py
python tests/collector.py
python tests/security.py
python tests/dom.py
python tests/prices.py
python tests/images.py
python tests/live_guard.py
python tests/benchmark.py
python tests/run.py
python tests/package.py
npm run check:collector -- --zip
python tests/compare.py
sha256sum AXO-1.1.5.zip
```

Upravujte zdroje v `src/collector/`. esbuild generuje samostatný soubor `extension/collect.js` s návratovou hodnotou pro chrome.scripting. Pro CSS používáme [postcss-value-parser 4.2.0](https://github.com/TrySound/postcss-value-parser) s licencí MIT uvedenou v ZIPu. Všechen spustitelný kód je místní. Není potřeba CDN ani přístup k API. Sestavení záměrně ponechává čitelný kód.

- `python tests/hbo.py /cesta/k/soukromym/podkladum` porovnává archivované verze 1.0.0 a 1.1.0 s aktuální verzí. Čtyři původní soubory rozpoznává rekurzivně podle SHA-256. Uchovávejte je mimo repozitář. Příznak `--baseline` spustí jen původní sběr.
- `npm run check:final -- --out /tmp/axo` spustí na čistém commitu všechny kontroly obou modulů včetně sestavení, ZIPu, +1 Kč, výkonu a živých stránek. Kód 0 úspěch, 1 chyba, 2 nečistý strom, 3 něco nešlo změřit. S `--offline` vynechá živý web.
- `node tests/visible/run.mjs --set <sada> --out <složka>` měří viditelné ceny na živých stránkách a `node tests/visible/report.mjs <složka>` z toho udělá tabulku po adresách, šířkách a ID.
- `node tests/native/run.mjs <adresa>` nainstaluje sestavený ZIP do skutečného Chromu a spustí ho. Bez adresy použije jen místní stránky. Kód 1 je chyba rozšíření, 3 nevhodné prostředí. Jiný Chrome zadáte přes `--browser`.
- `python tests/run.py --native` vyžaduje Chromium dovolující vývojářská rozšíření. Rozbalí sestavený ZIP do dočasné složky a spouští akci přes DevTools. Síť a data stránky jsou simulované. Kliknutí na ikonu a uživatelský dialog oprávnění ověřte samostatně v produkčním ZIPu.
- `python tests/live.py` zkouší čtyři veřejné stránky O₂ při 1048 px / DPR 2 a 390 px / DPR 1. Prohlížeč je offline, požadavky GET obsluhuje samostatný klient s kontrolou každého cíle. Dostupná je jen část zdrojů stránky. Výstup uvádí počty a stav bez obsahu stránky.
- `python tests/benchmark.py --runs 3 --private /cesta/k/soukromym/podkladum` přidá k měření i stejný archivovaný DOM se styly.

[Ukázky z veřejného syntetického testu](evidence/1.1.5/) · [Původní audit](https://github.com/irisKaX/AXO-02/issues/1#issuecomment-7950176018)
