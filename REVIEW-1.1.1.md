# AXO Collector 1.1.1 · podklady pro nezávislé review

[Zadání](https://github.com/irisKaX/AXO-02/issues/2#issuecomment-7953536556) · [Review od Claude](https://github.com/irisKaX/AXO-02/issues/2#issuecomment-7951459169) · [Výchozí commit 27d0839](https://github.com/irisKaX/AXO-02/tree/27d08394c0543939e6e23773f62a1b129639fb6c) · [Reprodukční testy před úpravami](https://github.com/irisKaX/AXO-02/commit/12b2224fe9e5b711ce495074feefbbe33663de3a)

**Připraveno k opakovanému review.** Všech 13 nálezů má lokální reprodukci a regresní kontrolu. Živé stránky O₂ a nativní spuštění tohoto ZIPu zůstávají **NEOVĚŘENO**. Issue #2 zůstává otevřené. Změny zachovávají pět částí Inspectoru, jeho UI a rozdělení mezi sběr a vyhodnocení. Úpravy vyhodnocení obnovují přenášená data, čtou diagnostiku a omezují síťové cíle.

[Instalace a příkazy](README.md) · [Instalační ZIP](AXO-1.1.1.zip) · [Testy](tests/) · [Screenshoty ze syntetické stránky](evidence/1.1.1/)

SHA-256 balíčku `AXO-1.1.1.zip` je `e0003f4968b10c5b2218d27c874f1c7675688c52811607bbab99507c0f201b6c`.

## Nálezy a výsledky

V tabulce značí PASS výsledek uvedeného testu nad syntetickými případy nebo archivem. Příklady z review byly převedeny do vlastních testů. Kompletní původní sada soukromých sond Claude nebyla součástí zadání. Zdroje JS jsou v `src/collector/`, soubory rozšíření v `extension/` a testy v `tests/`. Všechny úpravy sběru se promítají do generovaného `extension/collect.js`.

| Nález | Reprodukce na 1.1.0 | Ověření po opravě | Změněné soubory a testy | Výsledek a meze |
|---|---|---|---|---|
| N1 | U poškozeného JSON-LD zůstával čitelný konec hodnoty po čárce, středníku nebo mezeře. | Pět neplatných bloků včetně escapování má prázdné raw a diagnostiku. Zůstává cesta a identita. Platné JSON-LD se zpracovává jako datové typy, opakované klíče se diagnostikují. | privacy.js, markup.js, analyze.js, security.py, privacy.mjs | PASS. Záměrně se vypouští obsah všech neplatných JSON-LD. |
| N2 | Úniky z URL, Basic, českého hesla, kontaktů, osobních identifikátorů a soukromého slotu. | 32 URL, 21 textů a další případy v Node. Kontrola serializace, vyhodnocení a rozbalených detailů ve všech pěti oblastech. Ověřeno i rozdělení přes značky, skryté zdroje, sloty a zákaz čtení hodnot formulářů, cookies, storage i síťových API. | privacy.js, dom.js, markup.js, prices.js, security.py, dom.py, privacy.mjs, images.py | PASS pro zkoušené tvary. Pouze veřejné stránky bez přihlášení. |
| N3 | Parametr code přepsal Komfort, Oneplay i stav in-viewport. Zanikla nabídka s promo-code, devítimístné identifikátory a origin. | Kontext pole rozlišuje číslo, SKU, ID, cenu a telefon. Kontroly pokrývají číselné pole ceny i popisek, Vimeo, App Store, soubor obrázku, GTIN, JSON a rozlišení odkazu po maskování e-mailu v URL stránky. | privacy.js, security.py, privacy.mjs | PASS. Neoznačené devítimístné číslo může být stále považováno za telefon. |
| N4 | Opacity 0 vedlo na dva zdroje 600 Kč včetně falešného vlastního zdroje rodiče. | Jediný skrytý zdroj, rodič odkazuje na potomka a indikuje skrytý obsah. Kontrola také pro display a visibility. | prices.js, prices.py | PASS. U nejednoznačné vazby zůstane unknown. |
| N5 | 799 Kč zdědilo Komfort. Dlaždice měly společnou kartu, chyběly vazby tabulky. | Maximum patří k 799 Kč. Samostatné karty tile, plan, ProductCard i obecné dlaždice. Tabulka uchovává ID a názvy řádku a sloupce, sloučený nejednoznačný sloupec zůstává neurčený. | prices.js, dom.js, prices.py, hbo.py | PASS synteticky a na kartách HBO. Devět živých tabulkových cen Oneplay NEOVĚŘENO. |
| N6 | Čtyři dosažitelné odkazy měly chybně clipped nebo collapsed. | Devět kontrol proti elementFromPoint včetně display:contents, skrytého ovladače, fixed, absolute, relativního a transformovaného předka, ořezu a details. | visibility.js, dom.js, dom.py, hbo.py | PASS. Překrytí jinou vrstvou se v aplikaci neurčuje. |
| N7 | Chyběl odstavec o 913 znacích, osm buněk, tlačítko a přímý text u pole. | Všechny příklady zachyceny včetně obou textových fragmentů. Další texty jsou v additionalTexts. Hodnota pole se nesbírá. | prices.js, prices.py, hbo.py | PASS. Doplňková kolekce je přístupná ve výstupu Collectoru, UI zůstává stejné. |
| N8 | O2 a S24 daly 2199 a 24999. Zmizelo znaménko a dolní mez. Úspora byla akční cenou, stejné hodnoty se prohodily. | Výsledky 199 a 999. Rozsah 199–299 má oba konce, záporná hodnota zachovává znaménko. Ověřeno €199, Kč 199, 199 korun, pevné mezery a desetinná čísla. Úspora má roli savings. Stejné částky sledují pořadí textových uzlů. | prices.js, prices.py, privacy.mjs | PASS. Role vyjadřuje důkaz ze stránky, platnost nabídky se nehodnotí. |
| N9 | Pole children vyvolalo TypeError, parentElement zacyklilo průchod, ukončeno časovým limitem CDP. | Nativní přístup k vlastnostem DOM a metodám přes prototyp. Dvanáct názvů polí, po každém se načetly odkaz, cena i následující H1. | dom.js, index.js, markup.js, prices.js, images.js, visibility.js, dom.py | PASS. Každá reprodukce má limit 1 500 ms v rendereru. |
| N10 | Chybělo 13 deklarací ze sedmi skupin ve zkušebním dokumentu. | Doplněny mask-image, content s URL, list-style-image, border-image, poster, data-bg a obrázkové object. Zachovány image-set, zdroje picture, CSS i SVG. Na HBO tři nové masky. | images.js, images.py, hbo.py | PASS. U object rozhoduje typ nebo známá přípona. CSS neprokazuje stažení. |
| N11 | Přepsání stejného uzlu na jiný produkt nebylo poznat. Alias u1 se použil pro jinou adresu. | Stejný uzel zachovává ID. Po úpravě jeho obsahu je contentChanged true, při dalším beze změny false. Alias adresy má náhodný prefix snímku. Po posunu všech 190 cest zůstalo všech 190 identit. | dom.js, privacy.js, index.js, dom.py, security.py, collector.py, hbo.py | PASS. Otisk může kolidovat. Klon a nový dokument nemají potvrzenou návaznost. |
| N12 | Osm datových URL se opakovalo v každé kopii celé deklarace, 16,01 MB. | Dlouhé hodnoty se předávají jednou s indexem, výchozí pole se obnovují před zobrazením. Test porovnává obnovené řetězce i počty výskytů. | images.js, compact.js, index.js, analyze.js, benchmark.py, images.py | PASS pro objem a zachování dat. Zpomalení na HBO je uvedeno níže. |
| N13 | Maskovaná infolinka způsobila neshodu a IndexError. Oprávnění zahrnovala libovolný web. Přesměrování se následovala automaticky. | Test ověřuje přesné znění masky a ošetří i nedostupnou síť. Manifest, výběr cílů, požadovaná oprávnění, HEAD a každý dostupný cíl přesměrování jsou omezeny na www.o2.cz. Ověřena smyčka, interní a externí řetězec, skrytý cíl a odmítnuté spojení. | manifest.json, http.js, analyze.js, live.py, live_guard.py, network.mjs, checks.mjs, run.py, package.py | PASS simulovaně. Živý web a nativní dialog oprávnění NEOVĚŘENO. |

## Zmrazené podklady HBO Max

Ve stejném dokumentu se postupně spustily původní skripty z obou ZIPů a aktuální sestavení. Test porovnává jednotlivé výskyty včetně násobnosti, původních textů, adres a cest. Nové zdroje ověřuje zvlášť proti stylům prohlížeče. V kontrolovaných polích zůstaly původní výskyty zachované.

| Šířka CSS / DPR | 1.0.0 texty / odkazy / obrázky | 1.1.0 | 1.1.1 | Další texty / skryté | Sbalené řádky po otevření |
|---|---:|---:|---:|---:|---:|
| 1048 / 2 | 697 / 190 / 382 | 697 / 190 / 385 | **697 / 190 / 388** | 19 / 344 | 67 → 0 |
| 1048 / 1 | 697 / 190 / 380 | 697 / 190 / 383 | 697 / 190 / 386 | 19 / 344 | 67 → 0 |
| 390 / 2 | 643 / 190 / 382 | 643 / 190 / 383 | 643 / 190 / 386 | 19 / 398 | 67 → 0 |
| 390 / 1 | 643 / 190 / 367 | 643 / 190 / 368 | 643 / 190 / 371 | 19 / 398 | 67 → 0 |

**8/8 PASS** se sbaleným a otevřeným FAQ, výška 900 px. Všechny čtyři soubory ověřeny podle SHA-256. Obnovený DOM používá archivované styly a dostupné WebP. Síť a skripty původní stránky byly zakázány. Otevření deseti odpovědí bylo simulováno změnou CSS třídy a ARIA s kontrolou geometrie. Samostatná uložená kopie zopakovala první řádek, původní HTML se styly dalo 487 / 189 / 268 → 487 / 189 / 271 mezi verzemi 1.1.0 a 1.1.1.

Referenční Inspector zobrazil dvě metadata, 11 zdrojových bloků včetně pěti JSON-LD, 81 nadpisů, 190 odkazů na 98 adres a 388 obrazových záznamů. Ověřeno všech 66 deklarací u 15 img a 48 referencí SVG na 11 symbolů. Rozdíl oproti 1.1.0 tvoří tři masky na ::before. Z 84 vybraných zdrojů img bylo z archivu prokazatelně načteno 69.

Původních 697 kandidátů zůstává samostatnou skupinou. Dalších 19 textů je v additionalTexts. Z 43 řádků s cenou pochází 79 shod, z nich 19 vlastních a 60 převzatých. Celkem je 28 zdrojů včetně devíti mimo původní výběr. Ověřeno 14/14 částek na čtyřech kartách a v sedmi cenových blocích, shoda s JSON-LD v testu a zachování dvou různých nabídek za 399 Kč.

## Měření N12

Medián tří běhů v izolovaném světě Chromia 156.0.8078.79. Uvádím bajty serializovaného JSON v UTF-8 a čas provedení samotného sběru bez serializace a přenosu. Každá dvojice používá stejný vstup. Přesná šablona karet od Claude nebyla přiložena, proto je v repozitáři vlastní opakovatelná šablona.

| Vstup | Bajty 1.1.0 → 1.1.1 | Čas 1.1.0 → 1.1.1 |
|---|---:|---:|
| 1 000 karet, každá s nadpisem, cenou, obrázkem a odkazem | 5 917 605 → 5 447 649 | 599,6 → 488,9 ms |
| Osm pozadí po 200 000 znacích v jedné deklaraci | 16 009 447 → 3 207 458 | 4 521,1 → 1 001,3 ms |
| HBO Max, archivovaný DOM 1048 / 2 | 2 479 326 → 2 228 319 | 357,8 → 385,9 ms |

Objem se snížil na všech třech vzorcích. Na HBO vzrostl medián o 28,1 ms. Tři běhy na sdíleném stroji nestačí pro obecný závěr o rychlosti.

## Rozsah ověření

- **PASS** po čistém npm ci a sestavení. Node 24.22.3 prošel 14/14. Python 3.12 a Playwright 1.62 spustily původní čtyři skupiny collector.py, security.py, 6 testů dom.py, 12 testů prices.py, 4 skupiny images.py a tři kontroly live_guard.py. Prošel také Ruff a kontrola rozdílů Gitu.
- **PASS simulovaně** pro všech pět oblastí Inspectoru, opakovaný sběr, změnu stránky a opožděnou odpověď. Použity skutečné skripty a UI s náhradou Chrome API a síťových odpovědí. Kontroly HTTP byly aktualizovány pro nový zákaz externích cílů a neprůhledných přesměrování.
- **PASS** pro shodu devíti souborů ZIPu po bajtech, verzi, oprávnění, manifest v kořeni a unzip -t.
- **NEOVĚŘENO** pro živé stránky `/osobni/oneplay`, `/osobni/oneplay/hbo-a-max`, `/osobni/internet`, `/osobni/volani/mobilni-tarify` na www.o2.cz. Všech osm pokusů při 1048 / 2 a 390 / 1 skončilo na síťovém omezení. Proxy odmítla CONNECT s 403. Zůstávají otevřené zejména živé tabulky, odměny, mobilní menu a skutečná interakce s FAQ.
- **NEOVĚŘENO** pro nativní MV3. Test rozbalil nezměněný ZIP, ale nezaznamenal spuštění service workeru. Spravované Chromium má instalaci rozšíření blokovanou. Je nutné samostatně ověřit spuštění ikonou, dialog oprávnění a chování v běžném Chromu. Předchozí nativní test jiné verze do výsledku nezapočítávám.

## Použité zdroje a rozhodnutí

Před úpravami jsem prostudoval zveřejněné zdrojové verze dokumentace. Přímý přístup k dokumentačním webům byl omezený, využil jsem oficiální repozitáře autorů.

- [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html) a [OWASP Secrets Management](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html). Vynechat formuláře, autentizační a úložná API. Ze zpracování vadného JSON-LD ponechat bezpečnou diagnostiku. Výstup projde jedinou ochranou ještě v izolovaném prostředí. Mapa adres a rozpoznaných tajemství je dočasná.
- [W3C Data Minimization](https://www.w3.org/TR/privacy-principles/#data-minimization) a [OWASP DOM Clobbering Prevention](https://cheatsheetseries.owasp.org/cheatsheets/DOM_Clobbering_Prevention_Cheat_Sheet.html). Vynechat neveřejné větve včetně přiřazených uzlů v otevřených shadow roots. Číst skutečné DOM vlastnosti bezpečně přes prototyp. Mezi sběry zůstávají slabé reference a orientační signál změny sanitizovaného obsahu.
- [URLSearchParams](https://developer.mozilla.org/en-US/docs/Web/API/URLSearchParams) a [JSON.parse](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/JSON/parse). Parametry vyhodnocovat po jednotlivých výskytech a kódování omezit na konečný počet kroků. Zachovat bezpečný origin. Rozlišit typované identifikátory a citlivá pole. U běžných slov nepřenášet maskování na jiné části snímku.
- [Chrome cross-origin requests](https://developer.chrome.com/docs/extensions/develop/concepts/network-requests), [Fetch Response.type](https://developer.mozilla.org/en-US/docs/Web/API/Response/type) a [Playwright Route](https://playwright.dev/python/docs/api/class-route). Pouze HTTP(S) na www.o2.cz. Každý čitelný další cíl kontrolovat před odesláním. Při opaqueredirect zastavit. Test živého webu používá offline Chromium a oddělené GET bez automatického přesměrování.
- [CSS box generation](https://www.w3.org/TR/css-display-3/#box-generation), [CSS overflow](https://www.w3.org/TR/CSS2/visufx.html#overflow), [positioning](https://www.w3.org/TR/css-position-3/#def-cb), [innerText](https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement/innerText), [HTML table headers](https://developer.mozilla.org/en-US/docs/Web/API/HTMLTableCellElement/headers) a [getComputedStyle](https://developer.mozilla.org/en-US/docs/Web/API/Window/getComputedStyle). Rozhodovat podle skutečného boxu a vztahu k předkům. Uchovat oddělené zdroje částek, varianty obrázků a průkaznost vazeb.

**Meze použití.** Výhradně veřejné stránky bez přihlášení. Rozpoznávání volného textu je heuristické. Nezaručuje zachycení libovolného tajemství, skrytých významů, nových formátů ani obsahu binárních dat. Uzavřené shadow roots a vnitřky rámců nejsou pokryté. Ověření neposkytuje souhlas k nasazení v přihlášených zónách ani závěr o platnosti cen.
