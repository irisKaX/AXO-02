# AXO · Page Inspector

České rozšíření Manifest V3 pro kontrolu jedné stránky. Kandidát k review pro [Issue #1](https://github.com/irisKaX/AXO-02/issues/1). Nativní instalace a živé O₂ zatím nejsou ověřené.

## Instalace

1. Rozbalte [AXO-1.0.0.zip](AXO-1.0.0.zip) do samostatné složky. Ze zdrojů lze přímo použít složku `extension`.
2. V Chromu otevřete `chrome://extensions`, zapněte Režim pro vývojáře a zvolte Načíst rozbalené. Vyberte složku s manifest.json.
3. Na veřejné webové stránce klikněte na AXO v nabídce rozšíření. Výsledek se otevře v nové kartě. Původní kartu ponechte otevřenou.
4. Sekce používají stejný snímek. Nová analýza znovu přečte původní kartu. Při změně domény spusťte AXO ikonou na nové stránce. Každé kliknutí na ikonu otevírá samostatný Inspector.
5. Ověření HTTP spusťte volitelně po kontrole seznamu webů. Chrome může oprávnění uchovat, odebrat je lze v nastavení rozšíření.

![Testovací nabídky](evidence/offers.png)

[Metadata](evidence/metadata.png) · [Nadpisy](evidence/headings.png) · [Odkazy](evidence/links.png) · [Obrázky](evidence/images.png) · [Druhá stránka](evidence/second.png)

## Architektura a volba nástrojů

- worker.js otevře Inspector pro ID karty. activeTab a scripting slouží ke čtení po kliknutí. Bez trvalého sběru na pozadí.
- collect.js proběhne v izolovaném světě. Ukládá zdroj, čas, URL, cestu v DOM, obsah a viditelné texty s kontextem. Nečte hodnoty formulářů. Běžné e-maily, česká telefonní čísla a některé tokeny maskuje. Filtry jsou heuristické, používejte jen na veřejných stránkách. Maskování může sloučit adresy nebo pozměnit zdroj.
- analyze.js zpracuje snímek bez sítě. ui.js vykreslí hodnoty přes textContent. Data jsou v paměti karty. http.js provádí až na žádost maximálně čtyři souběžné HEAD bez cookies a referreru s limitem 8 sekund. Interní znamená shodný origin. Cíle s dotazy a známky akcí se vynechávají. Detekce podle URL a atributů nemusí rozpoznat nestandardní akce. Kontrolujte jen důvěryhodné weby. Přesměrování ukazuje konečný stav, nikoli celý řetězec.
- Před implementací ověřeno v npm. [jsonld 9](https://www.npmjs.com/package/jsonld) (BSD-3-Clause, změna 2025) nabízí úplnější expanzi, ale vyžadovala by lokální balení a kontrolu načítání kontextů. [microdata-node 2](https://www.npmjs.com/package/microdata-node) (MIT, změna 2022) cílí na Node a nepřináší živý DOM. Pro MV3 používáme nativní DOM, URL, fetch a JSON.parse. Žádné externí knihovny ani vzdálený kód v ZIPu. Playwright (Apache-2.0, aktivně vydávaný) běží jen mimo rozšíření v testech.

## Rozsah a omezení

Živý DOM včetně sbaleného obsahu a otevřených shadow roots. Bez původní HTTP odpovědi, opětovného stažení, rámců, uzavřených kořenů a dosud nenačteného obsahu. Viditelné texty jsou kandidáti pro pozdější porovnání, mohou se překrývat. Strukturovaná data pokrývají běžné zápisy nabídek, bez úplné RDF expanze, vazeb přes itemref či rozlišení vzdálených @id. U Microdata a RDFa jsou zachována pole a začátek elementu. U obrázků se počítají zdroje, včetně deklarovaných alternativ. Přirozená velikost jen u načteného img, u pozadí je zobrazená velikost rozměrem prvku. Přípona není důkaz MIME. Bez pseudo-elementů a samostatného načítání alternativ.

## Ověření 22. 12. 2026 podle hodin cloudového prostředí

Z kořene repozitáře, Node 24, Python 3.12 s playwright 1.62.0 a chromium 156 na PATH.

- `node --test tests/checks.mjs` prošly 4 ze 4 testů včetně simulovaného timeoutu, souběžnosti a aktivace ikony.
- `python tests/run.py` prošel. V Chromiu běžel skutečný sběr na lokální HTML stránce a skutečné UI s náhradou chrome.scripting a chrome.permissions. Screenshoty jsou z tohoto běhu. Dva duplicitní title, prázdný popis, poškozený JSON-LD vedle Komfort 199 CZK, Internet 399 CZK a Mobilní tarif 499 CZK. Chybějící H1, jediný skok H2 → H4, shadow root, 8 odkazů na 7 adres včetně sbaleného FAQ. Server zaznamenal 404 a 302 → 200, žádný HEAD na logout. Ověřeny stavy alt, alternativy picture, absence testovacího tajemství, druhá stránka a opožděná odpověď. Po opravě označování alternativ test zopakován.
- `python tests/run.py --native` nedokončeno. Spravované Chromium blokuje rozšíření, vypršel čas čekání na service worker. Tento režim v dočasné kopii přidává přístup k loopbacku. Pro úplné review ověřte také instalaci produkčního ZIPu, kliknutí na ikonu a dialog oprávnění v Chromu, který dovoluje vývojářská rozšíření.
- `python tests/live.py` neprošlo připojení. Všechny čtyři pokusy skončily ERR_TUNNEL_CONNECTION_FAILED, proxy vrací 403. Bez ověření finálních cest, obsahu, tarifů a počtů. Zkoušené adresy jsou https://www.o2.cz/osobni/oneplay , https://www.o2.cz/osobni/oneplay/hbo-max , https://www.o2.cz/osobni/internet a https://www.o2.cz/osobni/volani/mobilni-tarify . Aktuální URL lze předat jako argumenty. Skript porovná hodnoty a počty s nezávislými selektory v hlavním DOM. Redakce údajů a dynamické změny mohou způsobit rozdíly, které je třeba prověřit.
- Balení do nového souboru z kořene přes `(cd extension && zip -X ../AXO-1.0.0.zip *)`. Kontrola `unzip -t AXO-1.0.0.zip` prošla pro všech osm souborů.
