# Ověření AXO Collector 1.1.0

[Zadání #2](https://github.com/irisKaX/AXO-02/issues/2) · [Audit 1.0.0](https://github.com/irisKaX/AXO-02/issues/1#issuecomment-7950176018) · [Instalace a reprodukce](README.md) · [ZIP](AXO-1.1.0.zip)

**Připraveno k nezávislému review sběru a k praktickému testu v Chromu.** Automatické testy nad dodanými snímky a syntetickými stránkami prošly. Nativní instalace a živý web zůstávají neověřené.

## HBO Max k Oneplay na dodaných podkladech

[Regresní test](tests/hbo.py) spustil původní Collector z instalačního ZIPu 1.0.0 (základ `8f0ad87162e86825edbf551f37d77ab39e0c02a4`) i nový `collect.js` ve stejném dokumentu. Porovnal jednotlivé výskyty včetně jejich počtu opakování, cest, hodnot a původních zdrojů. V kontrolovaných polích se neztratil žádný původní výskyt. Nová pozadí ověřil zvlášť proti vypočteným stylům.

Chromium 156.0.8078.79, výška 900 CSS px, začátek stránky, soukromý DOM s přiloženými styly. Síť, skripty webu a obsah rámců byly vypnuté. V každém řádku tabulky proběhly dva testy se stejnými třemi součty. Otevření všech deseti odpovědí bylo simulováno změnou třídy a ARIA po vzoru stránky s kontrolou výšky po animaci.

| Šířka / DPR | 1.0.0 texty / odkazy / obrázky | 1.1.0 texty / odkazy / obrázky | Další texty mimo původní výběr | Sbalené řádky před a po otevření | Načteno z vybraných img v archivu |
|---|---:|---:|---:|---:|---:|
| 1048 / 2 | 697 / 190 / 382 | **697 / 190 / 385** | 344 | 67 → 0 | 69 / 84 |
| 1048 / 1 | 697 / 190 / 380 | 697 / 190 / 383 | 344 | 67 → 0 | 71 / 84 |
| 390 / 2 | 643 / 190 / 382 | 643 / 190 / 383 | 398 | 67 → 0 | 69 / 84 |
| 390 / 1 | 643 / 190 / 367 | 643 / 190 / 368 | 398 | 67 → 0 | 84 / 84 |

- **Původní HTML** se styly při 1048 / 2 dalo 487 / 189 / 265 → 487 / 189 / 268 a dalších 333 textů. **Uložená úplná kopie** zopakovala první řádek tabulky se sbaleným FAQ. Dynamicky doplněnou část stránky zachycují až uložená kopie a DOM.
- **Texty.** Pole `visible` drží původní výběr včetně obsahu, který projde kontrolou prohlížeče uvnitř oříznutého bloku. U užšího okna přešlo 54 řádků v součtech do druhé skupiny. Obě skupiny dohromady čítají 1 041 kandidátů. Počet skutečně čitelných textů nelze určit prostým odečtením sbalených řádků.
- **Obrázky.** Při 1048 / 2 je výsledkem 84 currentSrc, 123 src, 66 srcset, 108 inline SVG a 4 deklarace CSS. Ke stávajícímu pozadí přibyl image-set se dvěma hustotami na jednom ::before a pozadí patičky na druhém. Při šířce 390 px má první pseudoprvek pozadí vypnuté, přibývá jen patička. DPR ovlivňuje, zda se výběr prohlížeče liší od src a vznikne samostatný řádek pro záložní zdroj. Počty načtení závisí na dostupných souborech archivu.

## Důkazy k převzetí

| Oblast | Výsledek a meze důkazu |
|---|---|
| P0 · Soukromí | [Testy Node](tests/privacy.mjs) a [izolované prostředí Chromia](tests/collector.py) ověřily maskování URL, textu i zdrojových bloků včetně původních hodnot. V serializovaném výstupu Collectoru a po vyhodnocení nezůstal testovací token ani kompaktní telefon, hodnoty formulářů nebo soukromý text. Testy zahrnují `access_token`, dřívější klíče včetně `auth`, zakódované parametry a vadné JSON-LD. Redakci značí ⟦AXO-skryto⟧. Osm maskovaných odkazů v testu Node zachovalo šest různých cílů. Místní ID slouží jen pro daný snímek. Maskované cíle se neposílají na HEAD. Detekce neznámých údajů ve volném textu má omezení. |
| P1 · Původ ceny | V 1.0.0 bylo 43 prázdných kontextů ze 43 řádků s cenou. V 1.1.0 má všech 43 kontext a odkaz na nadpis. Z 79 shod vede 19 na vlastní zdroj a 60 na text převzatý od potomků. Dalších devět zdrojů bylo mimo původní výběr, celkem tedy 28. Odpovědi FAQ obsahují osm řádků s cenou. Částky „1 299 Kč“ a „199,- Kč“ v syntetickém testu dávají 1299 a 199 CZK se zachovaným zápisem. |
| P1 · Nabídky | Kontrola proti přímému výběru z DOM potvrdila 14 zdrojů, čtyři karty a nadpisy, sedm cenových bloků, označení nabídky a období. Podle přeškrtnutí a zvýraznění je sedm cen běžných a sedm akčních. Dvě karty s 399 Kč zůstaly oddělené. Jen test porovnal částky a měny s JSON-LD v pořadí 2 + 4 + 4 + 4. Platnost akcí se nehodnotí. |
| P1 · Značky a popisky | Syntetická Microdata zachovala vazby Product → dvě Offer, `itemref`, atribut `value` s 199.00 a samostatný text „199 Kč měsíčně“. Na snímku dostalo sedm dříve prázdných popisků zdroj `title`. Testuje se i text, aria-label, aria-labelledby a alt obrázku. |
| P1 · Oblasti a stav | 110 odkazů v hlavičce včetně variant menu se 43 a 51 výskyty, 38 v hlavním obsahu včetně jednoho v FAQ, 40 v patičce, další dva mimo tyto oblasti. Všech 67 řádků z deseti odpovědí se zachovalo v obou stavech. Testy oddělují sbalení, CSS skrytí, ořez, polohu mimo okno, ARIA, inert a neznámý stav. Překrytí jinou vrstvou se neurčuje. |
| P1 · Zdroje obrázků | Všech 66 deklarací patří k 15 img v picture a má vazbu na zdroj a podmínky výběru. 48 použití SVG odkazuje na 11 symbolů. Výběr se opírá o currentSrc, načtení o complete a naturalWidth. Samotná shoda URL neprokazuje konkrétní zvolenou deklaraci. Neověřené alternativy mají stav unknown. |
| P1 · Identita | 190 odkazů má 190 identit uzlů a 98 různých adres. Po vložení sourozence se změnilo všech 190 cest, všech 190 identit se zachovalo. Syntetický test odlišil i shodný klon a obnovený dokument. Návaznost nových uzlů zůstává neznámá. |

## Kontroly sestavení a Inspectoru

- `npm test` prošlo 8/8. Izolovaný běh v Chromiu prošel ve čtyřech skupinách pro soukromí, identitu, značky a viditelnost. [Test pěti oblastí](tests/run.py) ověřil také změnu stránky, opožděný výsledek, lokální požadavky HEAD, 404 a přesměrování 302 → 200. [Snímky obrazovky](evidence/1.1.0/) obsahují výhradně syntetickou stránku.
- Skutečné UI a vyhodnocení s náhradou rozhraní Chrome zobrazily nad referenčním DOM dvě metadata, 11 bloků včetně pěti JSON-LD a 14 nabídek, 81 nadpisů s jednou přeskočenou úrovní, 190 odkazů a 385 obrazových záznamů.
- [Kontrola ZIPu](tests/package.py) ověřila přesnou shodu všech devíti souborů s adresářem rozšíření, manifest v kořeni, verzi a nezměněná oprávnění. SHA-256 souboru AXO-1.1.0.zip je `79dda845cae00dadd6522b626b6c5d146d5572b67284aa317eca89e1631b2d81`.

## Co zbývá prakticky ověřit

Spravované Chromium blokuje instalaci rozšíření. Nativní test nedostal událost spuštění service workeru. Živý web O₂ byl nedostupný přes proxy (CONNECT 403, ERR_TUNNEL_CONNECTION_FAILED). Při nezávislém review lze zopakovat všechny P0/P1 kontroly, u HBO Max se stejnými čtyřmi neveřejnými soubory. V běžném Chromu zbývá ověřit načtení ZIPu po rozbalení, ikonu, oprávnění, aktuální živou stránku a opakovaný sběr po skutečném kliknutí na FAQ.
