# Inventura funkčních základů AXO

Příprava k [issue #24](https://github.com/irisKaX/AXO-02/issues/24), stav k 31. 12. 2026. Návrh hledání napříč webem je v [PRUZKUMNIK.md](PRUZKUMNIK.md). Žádná část aplikace se neměnila.

## Závěr

**Skládat novou aplikaci, nepřenášet starou.** Z původního AXO stojí za převzetí samostatné funkce, ne obrazovky, databáze ani Collector.

- **Sken** má v novém jádře vše potřebné. Čeká jen na přejímku v #23.
- **Nástroje** jsou nejrychlejší zisk. Osm z osmi má použitelný základ, šest z nich jsem úspěšně vyzkoušel.
- **Průzkumník** má základ pro fráze. Hledání assetů napříč webem je potřeba vytvořit.
- **Kancelář, Historie a Upozornění** použitelný základ nemají a vzniknou nově.

## Přehled

| Část | Rozhodnutí | Proč | Ověření |
|---|---|---|---|
| Dashboard | **vytvořit** | Prototyp je vzhled s ukázkovými daty. Skutečný dashboard má jen skládat data ostatních částí. | ukázka, funguje poznámka a časovač |
| Výběr otevřené karty | **upravit** | Stará logika přístupu a sledování karet funguje bez vazby na vzhled. | klíčová část vyzkoušena |
| Vlastní URL | **upravit** | Adresa sama nestačí, Sken potřebuje načtenou stránku. | ze zdrojů |
| Sken a Page Inspector | **převzít** | Nové jádro je hotové a má popsané rozhraní. Staré AXO sem nic nepřináší. | ze zdrojů, **čeká na #23** |
| Průzkumník | **upravit a vytvořit** | Fráze mají základ, assety napříč webem chybí. | vyzkoušeno na ukázkách a 11 stránkách |
| Kancelář | **vytvořit** | Stará Workspace je prázdná. Prototyp umí jeden poznámkový blok, tabulky a plánování zatím ne. | poznámka vyzkoušena |
| Rychlá poznámka | **upravit** | V prototypu funguje, potřebuje bezpečnější uložení. | **vyzkoušeno**: přežije obnovení a objeví se v Kanceláři |
| Konvertor obrázků | **upravit** | Převod je oddělený od vzhledu a dobře otestovaný. Umí jen WebP, prototyp i JPG a PNG. | **vyzkoušeno** ve starém AXO i v prototypu |
| QR | **převzít** | Generování, kontrast a zpětné čtení nejsou závislé na Reactu. | prototyp **vyzkoušen** včetně ověření čitelnosti; stará sada zde nedoběhla |
| PDF | **upravit** | Rozpoznání dokumentů a kontrola souborů jsou oddělené, závisí ale na starém přístupu a ochraně dat. | ze zdrojů |
| Screenshot | **upravit** | Snímání v rozšíření je hotové, ale úzce svázané se starým přenosem a ikonou. | ze zdrojů |
| Editor obrázků | **převzít** | Úpravy obrazu nemají žádnou závislost. | **vyzkoušeno**: stará sada prošla |
| Počítadlo znaků | **převzít** | Funguje v prototypu, ve starém AXO není. | **vyzkoušeno**: diakritika i emoji správně |
| Čištění URL | **převzít** | Funguje a zachová pořadí ostatních parametrů i kotvu. | **vyzkoušeno**: odstranilo utm, gclid, msclkid, nechalo `page` a kotvu |
| Časovač | **upravit** | Odpočet funguje, na konci ale upozorní jen uvnitř otevřeného AXO. | odpočet **vyzkoušen**, konec ze zdrojů |
| Historie | **vytvořit** | Stará historie ukládá výsledky starého Collectoru, formát se neshoduje. | ze zdrojů, **formát čeká na #23** |
| Upozornění | **vytvořit** | V prototypu tlačítko shodí celou aplikaci. | **vyzkoušeno**: chyba `Bell is not defined`, prázdná stránka |
| Nastavení | **upravit** | Prototyp má dvě volby. Ze starého AXO má cenu správa přístupu a mazání dat. | otevření **vyzkoušeno** |
| Slovníček pojmů | **převzít** | Hotový text, žádná logika. | **vyzkoušeno** |
| Identita assetů a komponent | **převzít** | Jediné místo, kde jsou pravidla ID webu O₂ popsaná a doložená. | pravidla ověřena na 12 dokumentech |
| X-Ray | **odložit** | Užitečné, ale mimo dohodnutý rozsah. Navíc by do stránky vkládal druhou čtečku. | ze zdrojů |
| Preflight | **odložit** | Vlastní vyhodnocení cen by odporovalo novému Analyzeru. | ze zdrojů |

**Převzít** znamená přenést logiku s testy téměř beze změny. **Upravit** znamená převzít část a zbytek předělat. „Ze zdrojů“ znamená, že jsem kód přečetl, ale nespustil.

## Společná zjištění

### Zdroje nástrojů

Prototyp 27 není jen obrázek. Konvertor, QR, Editor, Počítadlo, Čištění URL, Časovač i poznámka v něm opravdu fungují. Celý je ale jeden soubor o 7 MB, část je strojově zkomprimovaná a zdrojový kód těchto obrazovek v repozitáři není. **Prototyp proto používat jako vzor vzhledu a chování.** Logiku brát ze starého AXO, jen tři malé nástroje a poznámku z čitelné části prototypu.

### Pravidlo z issue #1

[Issue #1](https://github.com/irisKaX/AXO-02/issues/1) zakázalo přenášet kód starého AXO. Doporučené převzetí ho pro vyjmenované soubory mění, takže potřebuje souhlas Iris. Collector, Analyzer a databáze zůstanou bez starého kódu.

Použité knihovny mají volné licence: `fflate` a `uqr` MIT, `jsqr` a `dexie` Apache 2.0.

### Oprávnění

| Oprávnění | K čemu | Stav |
|---|---|---|
| `activeTab`, `scripting` | Sken a Screenshot po kliknutí na ikonu | má už nové jádro |
| Trvalý přístup jen k `www.o2.cz` | výběr karty, vlastní URL, Průzkumník, PDF | **nové**, jeden souhlas, vyžádá se až při prvním použití |
| `alarms`, `notifications` | časovač po zavření AXO | jen pokud má zaznít i zavřené AXO |
| `debugger` | responzivní náhledy Inspectoru | rozhodnutí zůstává otevřené z #20 |

Screenshot v docku a náhledy v Inspectoru jsou dvě různé funkce. **Screenshot** zachytí kartu tak, jak ji editor právě vidí, a `debugger` nepotřebuje. **Náhledy** stránku načtou znovu ve třech šířkách.

### Lokální data

Doporučuji tři oddělené druhy: poznámky (nikdy nemazat automaticky), historii skenů a index Průzkumníku (kdykoli lze obnovit). Každý se musí dát smazat zvlášť. Soubory v nástrojích zůstanou jen v paměti.

## Podrobnosti po částech

### Obrazovky

#### Dashboard: vytvořit

- **Zdroj:** [prototyp, ř. 18617](https://github.com/irisKaX/AXO-02/blob/3dfca816a4e3f3ceb20d976975946134a8f3bd9e/prototypes/AXO-prototyp-27.html#L18617), [layout.ts](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/src/modules/dashboard/layout.ts)
- **Použitelné:** rozvržení z prototypu; ze starého AXO pravidlo, že otevření výsledku a spuštění skenu jsou dvě různé akce
- **Vazby na staré UI:** staré widgety jsou v Reactu a hledají tlačítka podle třídy, nepřenášet
- **Data:** aktivní stránka, poslední sken, poznámka, pokrytí Průzkumníku
- **Oprávnění:** žádné vlastní
- **Lokální data:** volby vzhledu
- **Riziko:** ukázková data zůstanou v ostré verzi. Platí i pro počasí, které nemá zdroj.
- **První test:** spustit bez dat. Každá dlaždice ukáže prázdný stav, žádná ukázku.

#### Výběr otevřené karty: upravit

- **Zdroj:** [siteAccess.js](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/extension/siteAccess.js), [useCurrentPage.ts](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/src/core/page/useCurrentPage.ts)
- **Použitelné:** žádost o přístup, odebrání přístupu, kontrola stejného dokumentu
- **Vazby na staré UI:** `useCurrentPage` je React, přenést jen pravidla
- **Data:** název, adresa, číslo karty
- **Oprávnění:** stačí přístup k `www.o2.cz`. **Vyzkoušeno:** rozšíření pak vidí názvy a adresy karet O₂ i bez oprávnění `tabs`, ostatní karty zůstanou skryté.
- **Lokální data:** žádná
- **Riziko:** záměna karty nebo stránky během čtení
- **První test:** dvě karty se stejnou adresou, přepnout během skenu. Výsledek patří té zvolené.

#### Vlastní URL: upravit

- **Zdroj:** [kontrola adresy v sitePages.js](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/extension/sitePages.js), [rozhraní jádra](https://github.com/irisKaX/AXO-02/blob/545a6b852cbf5cc62d0b965c59502c59d164f22f/interface/README.md)
- **Použitelné:** kontrola veřejné adresy
- **Vazby na staré UI:** žádné podstatné
- **Data:** adresa
- **Oprávnění:** přístup k `www.o2.cz`
- **Lokální data:** žádná
- **Riziko:** stránka načtená v prohlížeči může být osobní verze přihlášeného uživatele
- **První test:** platná adresa, přesměrování, 404 a cizí web. Každý případ má vlastní hlášku.

#### Sken a Page Inspector: převzít

- **Zdroj:** [rozhraní 1.1](https://github.com/irisKaX/AXO-02/blob/545a6b852cbf5cc62d0b965c59502c59d164f22f/interface/README.md), [inspector.js](https://github.com/irisKaX/AXO-02/blob/545a6b852cbf5cc62d0b965c59502c59d164f22f/extension-core/inspector.js)
- **Použitelné:** celé jádro: `createInspector`, stavy, důkazy, snímky
- **Vazby na staré UI:** žádné
- **Data:** jeden objekt stavu
- **Oprávnění:** `activeTab`, `scripting`; snímky navíc `debugger`
- **Lokální data:** nic neukládá
- **Riziko:** UI začne výsledky přepočítávat po svém
- **První test:** nová obrazovka Metadat nad ukázkou `done` a pak nad skutečnou stránkou bez změny kódu obrazovky

#### Průzkumník: upravit a vytvořit

- **Zdroj:** [PRUZKUMNIK.md](PRUZKUMNIK.md)
- **Použitelné:** šetrné čtení, sitemapy, hledání, stáří dat
- **Vazby na staré UI:** fronta čtení žije ve staré obrazovce, oddělit
- **Data:** index veřejných stránek
- **Oprávnění:** trvalý přístup k `www.o2.cz`
- **Lokální data:** odhad 60 MB pro celý web
- **Riziko:** web v Chromu Iris znovu přesměruje na přihlášení
- **První test:** Test 1 v návrhu Průzkumníku

#### Kancelář: vytvořit

- **Zdroj:** [Workspace.tsx](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/src/modules/workspace/Workspace.tsx), [prototyp, ř. 18617](https://github.com/irisKaX/AXO-02/blob/3dfca816a4e3f3ceb20d976975946134a8f3bd9e/prototypes/AXO-prototyp-27.html#L18617)
- **Použitelné:** nic ze starého kódu
- **Vazby na staré UI:** žádné
- **Data:** poznámky editora
- **Oprávnění:** žádné
- **Lokální data:** trvalé, ztráta by bolela
- **Riziko:** jediná kopie v prohlížeči. Export je nutný od první verze.
- **První test:** poznámka přežije zavření Chromu, export a import ji obnoví

#### Rychlá poznámka: upravit

- **Zdroj:** [prototyp, ř. 18617](https://github.com/irisKaX/AXO-02/blob/3dfca816a4e3f3ceb20d976975946134a8f3bd9e/prototypes/AXO-prototyp-27.html#L18617)
- **Použitelné:** poznámka vázaná na stránku, upozornění na neuložení
- **Vazby na staré UI:** žádné
- **Data:** text a adresa stránky
- **Oprávnění:** žádné
- **Lokální data:** dnes `localStorage`, přesunout ke Kanceláři
- **Riziko:** stejná stránka s měřicími parametry by měla jinou poznámku
- **První test:** tatáž stránka s `utm_source` a bez něj ukáže stejnou poznámku

### Nástroje s vlastní obrazovkou

#### Konvertor obrázků: upravit

- **Zdroj:** [webp.ts](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/src/core/services/webp.ts), [webpExif.ts](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/src/core/services/webpExif.ts), [prototyp, ř. 16975](https://github.com/irisKaX/AXO-02/blob/3dfca816a4e3f3ceb20d976975946134a8f3bd9e/prototypes/AXO-prototyp-27.html#L16975)
- **Použitelné:** čtení formátů, limit 40 MB, EXIF, převod, ZIP
- **Vazby na staré UI:** dávka a zrušení jsou v `Converter.tsx`, přenést jen pravidla
- **Data:** soubory uživatele
- **Oprávnění:** žádné
- **Lokální data:** jen v paměti
- **Riziko:** dva různé převodníky, pokud se převezme i kód z prototypu
- **První test:** dávka JPG, PNG s průhledností, SVG a vadný soubor. Vadný nezastaví ostatní.

#### QR: převzít

- **Zdroj:** [qrGenerator.ts](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/src/tools/qr/qrGenerator.ts), [qrDesign.ts](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/src/tools/qr/qrDesign.ts), [prototyp, ř. 16013](https://github.com/irisKaX/AXO-02/blob/3dfca816a4e3f3ceb20d976975946134a8f3bd9e/prototypes/AXO-prototyp-27.html#L16013)
- **Použitelné:** obsah pěti typů, kreslení, export, ověření čitelnosti
- **Vazby na staré UI:** jen volby stylu
- **Data:** text uživatele
- **Oprávnění:** žádné
- **Lokální data:** žádná
- **Riziko:** ozdobný styl, který telefon nepřečte
- **První test:** každý styl v nejmenší velikosti přečíst zpět z výsledného PNG a jednou telefonem

#### PDF: upravit

- **Zdroj:** [documents.ts](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/src/tools/pdf/documents.ts), [prototyp, ř. 16170](https://github.com/irisKaX/AXO-02/blob/3dfca816a4e3f3ceb20d976975946134a8f3bd9e/prototypes/AXO-prototyp-27.html#L16170)
- **Použitelné:** nalezení PDF bez přípony, názvy, limity 32 a 96 MB, kontrola skutečného PDF
- **Vazby na staré UI:** dávka je v `Pdf.tsx`
- **Data:** odkazy z otevřené stránky
- **Oprávnění:** přístup k `www.o2.cz`; u cizích domén zvláštní souhlas
- **Lokální data:** jen v paměti
- **Riziko:** stažení chybové stránky místo dokumentu
- **První test:** [ceníky a dokumenty](https://www.o2.cz/osobni/ceniky-a-dokumenty): počet nalezených, stažení jednoho a tří do ZIPu

#### Screenshot: upravit

- **Zdroj:** [screenshots.js](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/extension/screenshots.js), [screenshotPage.js](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/extension/screenshotPage.js), [prototyp, ř. 17755](https://github.com/irisKaX/AXO-02/blob/3dfca816a4e3f3ceb20d976975946134a8f3bd9e/prototypes/AXO-prototyp-27.html#L17755)
- **Použitelné:** viditelná část, celá stránka, prvek, výřez, obnova stránky po snímku
- **Vazby na staré UI:** galerie a ořez v Reactu
- **Data:** obraz otevřené karty
- **Oprávnění:** `activeTab`: editor musí na snímané kartě kliknout na ikonu AXO
- **Lokální data:** galerie jen v paměti
- **Riziko:** snímek jiné karty nebo opakované lepivé lišty
- **První test:** celá stránka Oneplay: jedna hlavička, konec stránky viditelný, původní posun obnovený

#### Editor obrázků: převzít

- **Zdroj:** [imageEdits.ts](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/src/tools/images/imageEdits.ts), [editorRegion.ts](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/src/tools/images/editorRegion.ts), [prototyp, ř. 17487](https://github.com/irisKaX/AXO-02/blob/3dfca816a4e3f3ceb20d976975946134a8f3bd9e/prototypes/AXO-prototyp-27.html#L17487)
- **Použitelné:** šipka, tvary, text, rozmazání, ořez, otočení, okraje
- **Vazby na staré UI:** historie kroků je v `Editor.tsx`
- **Data:** jeden obrázek
- **Oprávnění:** žádné
- **Lokální data:** jen v paměti
- **Riziko:** rozmazání, které jde z výsledku přečíst zpět
- **První test:** rozmazat údaj, stáhnout PNG a ověřit, že původní pixely v souboru nejsou

### Malá okna nad prací

#### Počítadlo znaků: převzít

- **Zdroj:** [prototyp, ř. 19198](https://github.com/irisKaX/AXO-02/blob/3dfca816a4e3f3ceb20d976975946134a8f3bd9e/prototypes/AXO-prototyp-27.html#L19198)
- **Použitelné:** celý výpočet
- **Vazby na staré UI:** žádné
- **Data:** vložený text
- **Oprávnění:** žádné
- **Lokální data:** žádná
- **Riziko:** samotné emoji počítá jako slovo, drobnost
- **První test:** text s emoji a pevnou mezerou, porovnat s ručním součtem

#### Čištění URL: převzít

- **Zdroj:** [prototyp, ř. 19212](https://github.com/irisKaX/AXO-02/blob/3dfca816a4e3f3ceb20d976975946134a8f3bd9e/prototypes/AXO-prototyp-27.html#L19212)
- **Použitelné:** celá funkce. Použít ji i pro adresy v Průzkumníku a poznámkách.
- **Vazby na staré UI:** žádné
- **Data:** adresa
- **Oprávnění:** žádné
- **Lokální data:** žádná
- **Riziko:** seznam parametrů zastará
- **První test:** adresa s utm, `page` a kotvou

#### Časovač: upravit

- **Zdroj:** [prototyp, ř. 19271](https://github.com/irisKaX/AXO-02/blob/3dfca816a4e3f3ceb20d976975946134a8f3bd9e/prototypes/AXO-prototyp-27.html#L19271) a dál
- **Použitelné:** výpočet zbývajícího času podle skutečného času
- **Vazby na staré UI:** žádné
- **Data:** délka a čas konce
- **Oprávnění:** pro upozornění po zavření AXO `alarms` a `notifications`
- **Lokální data:** čas konce
- **Riziko:** editor zavře kartu a konec nezjistí
- **První test:** minutový odpočet, zavřít AXO. Rozhodnout, zda má zaznít.

### Společné části

#### Historie: vytvořit

- **Zdroj:** [AnalysisHistory.tsx](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/src/modules/inspector/AnalysisHistory.tsx), [database.ts](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/src/core/data/database.ts)
- **Použitelné:** pravidlo, že novější chyba nesmaže starší výsledek
- **Vazby na staré UI:** databázi nepřenášet
- **Data:** adresa, čas, verze, souhrn nálezů
- **Oprávnění:** žádné
- **Lokální data:** nejdřív jen souhrny, celé výsledky později
- **Riziko:** starý výsledek vypadá jako aktuální
- **První test:** dva skeny téže stránky, druhý selže. První zůstane se svým časem.

#### Upozornění: vytvořit

- **Zdroj:** [prototyp, ř. 19398](https://github.com/irisKaX/AXO-02/blob/3dfca816a4e3f3ceb20d976975946134a8f3bd9e/prototypes/AXO-prototyp-27.html#L19398)
- **Použitelné:** rozsah: dokončené skeny a časovač
- **Vazby na staré UI:** staré AXO nemělo
- **Data:** události ostatních částí
- **Oprávnění:** žádné uvnitř AXO
- **Lokální data:** krátký seznam
- **Riziko:** zahlcení drobnostmi
- **První test:** otevřít bez oznámení a s jedním

#### Nastavení: upravit

- **Zdroj:** [Permissions.tsx](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/src/modules/settings/Permissions.tsx), [Settings.tsx](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/src/modules/settings/Settings.tsx)
- **Použitelné:** přehled přístupu, odebrání, mazání po druzích dat
- **Vazby na staré UI:** obrazovky v Reactu, přenést jen pravidla
- **Data:** volby a velikost uložených dat
- **Oprávnění:** správa už uděleného přístupu
- **Lokální data:** volby
- **Riziko:** smazání indexu vezme i poznámky
- **První test:** smazat index, poznámky zůstanou

#### Slovníček pojmů: převzít

- **Zdroj:** [prototyp, ř. 19398](https://github.com/irisKaX/AXO-02/blob/3dfca816a4e3f3ceb20d976975946134a8f3bd9e/prototypes/AXO-prototyp-27.html#L19398)
- **Použitelné:** texty
- **Vazby na staré UI:** žádné
- **Data:** žádná
- **Oprávnění:** žádné
- **Lokální data:** žádná
- **Riziko:** texty se rozejdou s výkladem Skenu
- **První test:** porovnat pojem Indexování s hláškou Skenu

### Návaznosti ze starého AXO

#### Identita assetů a komponent: převzít

- **Zdroj:** [o2.ts](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/src/core/domains/o2.ts), [adapter.ts](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/src/core/domains/adapter.ts)
- **Použitelné:** rozlišení ID souboru, komponenty, stránky a tlačítka
- **Vazby na staré UI:** žádné
- **Data:** HTML stránky
- **Oprávnění:** žádné
- **Lokální data:** žádná
- **Riziko:** chybí řada `e`
- **První test:** stránka Oneplay: loga kanálů dostanou řadu `e`, obrázky `a`

#### X-Ray: odložit

- **Zdroj:** [content.ts](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/src/modules/xray/content.ts), [locate.ts](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/src/modules/xray/locate.ts)
- **Použitelné:** později přesné dohledání prvku na stránce
- **Vazby na staré UI:** váže se na starý Collector
- **Data:** živá stránka
- **Oprávnění:** přístup ke kartě
- **Lokální data:** žádná
- **Riziko:** dvě odlišná čtení téže stránky
- **První test:** až po Skenu: z nálezu ukázat správný ze dvou stejných nadpisů

#### Preflight: odložit

- **Zdroj:** [rules.ts](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/src/modules/preflight/rules.ts)
- **Použitelné:** seznam kontrol jako podklad, ne kód cen
- **Vazby na staré UI:** část závěrů vzniká v obrazovce
- **Data:** výsledek Skenu
- **Oprávnění:** žádné
- **Lokální data:** žádná
- **Riziko:** dva různé verdikty k jedné ceně
- **První test:** porovnat seznam kontrol s nálezy Analyzeru a vypsat jen chybějící

## Doporučené pořadí

| Krok | Co | Závisí na |
|---|---|---|
| 1 | První funkční Sken s novým vzhledem | přejímka #23 |
| 2, souběžně | Počítadlo, Čištění URL, Časovač, QR, Konvertor, Editor | souhlas s převzetím kódu |
| 2, souběžně | Vzhled Průzkumníku nad modelovými daty | nic |
| 2, souběžně | Dva krátké testy Průzkumníku | Iris |
| 3 | Výběr karty a vlastní URL | souhlas s přístupem k `www.o2.cz` |
| 4 | Průzkumník: nejdřív prioritní sekce, potom celý web | úspěšný Test 1, krok 3 |
| 4 | Historie, poznámky a Kancelář, Nastavení | ustálený formát výsledku z kroku 1 |
| 5 | Screenshot a PDF | krok 3 |
| 6 | Upozornění, dashboard se skutečnými daty | kroky 1 až 5 |
| Později | X-Ray, Preflight, tabulky a plánování, počasí | samostatné zadání |

## Jak jsem ověřoval

- **Staré AXO:** sestavení na `405c55f` prošlo. Nástroje jsou v něm stejné jako na `454e8bd`. Prošly sady pro Editor, Konvertor, ochranu dat a úplnost sběru.
- **Dvě sady nedoběhly:** QR skončila na čekání na stažený soubor, datová sada na změně adresy karty. [PR #152](https://github.com/irisKaX/AXO-App/pull/152) popisuje stejná selhání v cloudu i na základu bez změn. Příčinu jsem dál nezkoumal, tyto části proto beru jako neověřené.
- **Prototyp 27:** každý nástroj jsem otevřel v Chromiu a u funkčních zkontroloval výsledek, například hlavičku staženého WebP nebo zpětné přečtení QR kódu.
- **Neověřené:** běžný Chrome Iris, macOS, snímání skutečné karty, stahování PDF, časovač na pozadí.
- **Nové jádro** jsem nepřezkušoval, přejímku dělá Codex v #23.
