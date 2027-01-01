# Čtyři chyby P1 v AXO 1.5.0-test.1

Verdikt se týká výhradně [předaného ZIPu](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8281525575). Všechny čtyři chyby jsou opakovatelné v Google Chrome 159 nad řízenými vstupy. Všechny mají dopad na rozhodnutí editorky nebo na soukromí. Žádnou nezařazuji do P0. Na živých stránkách jsem tyto čtyři chyby nevyvolával. Opravy patří do #29.

## P1 · Titulek zdrojové karty prozradí citlivý text

[Hlášení](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8282186171) · [test](privacy.mjs) · [záznam bez hodnot](evidence/privacy30.json)

1. Na lokální testovací stránce nastavte titulek na „Heslo je “ následované náhodnou syntetickou značkou. Do odstavce, pole password a parametru token vložte tři jiné značky.
2. Otevřete AXO ikonou. Před skenem je značka titulku v `document.title` aplikace a v přístupném názvu tlačítka výběru zdroje.
3. Proveďte sken. Značka správně zmizí. Nyní otevřete výběr karty. Vrátí se **ve viditelném seznamu**. Po zavření seznamu ji lze ještě přečíst ze skrytého DOM.

Tím se citlivý údaj přenáší do další záložky a může se objevit při sdílení obrazovky. V kontrolovaných kanálech jsem nezjistil odeslání značky mimo prohlížeč ani uložení do webového úložiště. Ostatní tři značky se ve výstupu neobjevily. [Dalších devět vstupů](evidence/more-privacy.json) z #19 prošlo v novém UI včetně zachování 683 Kč. [Původní ochrana adresy](evidence/confidential-b-zip.json) fungovala.

[Zdroj karty](../../extension-ui/source.js#L17-L24) čte přímo `tab.title` a [používá jej i v seznamu](../../extension-ui/source.js#L97). [Vykreslení](../../extension-ui/app.js#L97-L116) používá tuto cestu ještě před získáním chráněného výsledku. Bezpečné vykreslení přes textContent sice zabraňuje interpretaci HTML, ale nijak nemění obsah.

**Podmínka přijetí opravy.** Jediné pravidlo pro veškerou prezentaci titulku z API Chromu včetně záhlaví, našeptávače, přístupného názvu a skrytého obsahu. Dokud není k dispozici chráněná hodnota, stačí bezpečná adresa nebo neutrální název karty. Po zavření seznamu odstranit starý obsah. Ověřit i přepnutí zdroje, obnovení oprávnění a běžný veřejný titulek.

## P1 · Nesrovnatelné kupóny vytvářejí jistý výrok

[Hlášení](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8282220309) · [matice](matrix.mjs) · [výsledky](evidence/new-prices.json) · [detail UI](evidence/editor.json)

1. Zobrazte tarif Zefír za **583 Kč měsíčně samostatně s DPH**, s textem „Cena platí jen se slevovým kódem NORD-21-76.“
2. U téhož produktu nastavte v `Offer.description` nebo ve sbaleném FAQ kód `NORD-76-21`. Zkuste částku 583 a 617.
3. Při 583 se ukáže „Stejná částka i v jiném zdroji“, při 617 „Možný rozpor“. Správně je v obou případech zachovat viditelnou cenu a nevydat výrok o nesrovnatelných nabídkách.

| Dvojice odlišných identifikátorů | Chybně shoda | Chybně rozpor | Pokrytí |
|---|---:|---:|---|
| VLNA-29 × VLNA_29 | 4 | 4 | oba zdroje |
| VLNA-29 × VLNA_29 v řádku split-coupon | 4 | 4 | opakování, tento kód neobsahuje částku v Kč, takže se HTML dělením částek nezměnilo |
| LETO-PLUS × PLUS-LETO | 2 | 2 | strukturovaná data, FAQ zůstane bez výroku |
| NORD-21-76 × NORD-76-21 | 4 | 4 | oba zdroje |
| **Součet řádků** | **14** | **14** | dvě šířky |

Řádky jsou měření, nikoliv počet unikátních závad. Po vyřazení stejného vstupu split-coupon zbývá 10 + 10 chybných rozhodnutí. Kód VLNA-29 proti VLNA-39 a identický kód mají očekávaný výsledek.

Proto jsem provedl ještě [32 samostatných zkoušek](split.mjs) s opravdovou změnou HTML uvnitř kupónu. Test kontroluje rozdílné HTML a shodný vykreslený text před měřením. Při vložení `<em>` kolem číslic v kódu vzniklo [8 falešných shod a 8 rozporů](evidence/split.json). Všech 16 kontrolních případů se stejným kódem nebo jinými číslicemi prošlo. Tento dodatek nepřičítám k původním 176 řádkům.

[Tokenizace](../../src/analyzer/same-condition.js#L42-L60) nezachová spojovník ani podtržítko. [Párování tokenů](../../src/analyzer/same-condition.js#L98-L114) za určitých podmínek dovolí přeházet části kódu. **Doporučení.** Před jazykovým porovnáním oddělit celý identifikátor. Zachovat významné znaky, pořadí a násobnost, pravidla pro velikost písmen opřít o doloženou sémantiku kódu. Neúplný kód ponechat bez závěru. Ověřit obě pořadí, několik kódů v jedné větě a skutečné rozdělení přes HTML značky.

## P1 · Druhá částka podmínky se stane samostatnou cenou

[Hlášení](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8282220309) · řádky `label-two` v [matici](evidence/new-prices.json) a [UI](evidence/editor.json)

1. Do popisku stejného cenového boxu hned za „samostatně s DPH.“ vložte větu „Cena platí jen při odběru služeb za 300 Kč a 900 Kč.“ Hlavní cena je stále **583 Kč**.
2. Uveďte stejnou podmínku ve FAQ nebo v nabídce ve strukturovaných datech. Zopakujte s 583 a 617. Kontrolní varianta přesune podmínku do samostatného odstavce stejné karty.
3. Očekává se jediná aktuální cena 583 a její porovnání. V popisku přibude v **8/8** řádcích 900 jako aktuální cena. U FAQ je ve všech čtyřech případech nadbytečná cena vyhodnocena jako rozpor. U Offer jsou čtyři nadbytečné ceny bez výroku a pro skutečných 583 chybí dvě shody a dva rozpory. Samostatný odstavec i jeho varianta s částkami v tučném písmu fungují.

[Filtr prahových částek](../../src/analyzer/thresholds.js#L31-L48) vynechá mj. záznamy s `offer.boxId`. Vlastnost kontejneru tak rozhoduje o významu další částky. **Doporučení.** Přidělit každé částce roli podle její pozice v konkrétní větě a kontextu nabídky. Umístění v boxu je podpůrný signál. Podmínka může obsahovat více částek a sdílet blok s vlastní cenou. V testu vyžadovat jedinou aktuální částku, správné porovnání a důkaz pro každou z nich. Samotné zachování řádku 583 tuto chybu nezachytí.

### Součet nových cenových zkoušek

Ze 176 měření mělo 152 pevný klíč. V nich uspělo **116/152** při kontrole správnosti i počtu cen. 36 chybných řádků sestává z 28 chyb kupónů a 8 chyb popisku. Celkem **14 falešných shod, 18 falešných rozporů** včetně čtyř na neexistující ceně, **4 ztracené výroky** na správné ceně a **4 nadbytečné ceny bez závěru**. Tyto důsledky se překrývají. Žádná ze 176 očekávaných hlavních cen se neztratila. Šest z deseti průchodů v [editor.mjs](editor.mjs) potvrdilo dopad v novém UI. Výběr byl záměrný, nejde o odhad chybovosti webu.

U dalších 24 zkoušek jsem předem oddělil známá omezení. „Do“ proti „mladší“ i „nad“ proti „přes“ zůstaly v 16/16 případech bez závěru. Při stejném rozmezí „od 18 do 26 let“ zůstala v datech čtyři porovnání bez závěru a ve FAQ vznikly dvě správné shody a dva správné rozpory. Žádný z 20 nevyhodnocených případů nepočítám jako potvrzení ceny.

## P1 · Při návratu AXO zobrazí starou shodu, dokud čeká na zdroj

[Zobrazit](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8282312759) · [přepnutí záložek](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8282401020) · [časová stopa tlačítka](evidence/return.json) · [skutečné pozadí a API](evidence/background.json)

1. Aktuální viditelná cena 537, vedle ní druhá 591 schovaná přes opacity, deklarováno 537. Skenujte. V první variantě zůstaňte na Ploše, ve druhé otevřete detail ceny a přepněte na zdroj.
2. Přepněte průhlednost pomocí `CSSStyleSheet.insertRule`. Stejné HTML, Chrome vidí jen 591. Na zdroji simulujte pomalou odpověď zaměstnáním hlavního vlákna. Ihned stiskněte Enter na Zobrazit nebo aktivujte záložku AXO.
3. Od prvního viditelného vykreslení má být patrné, že se čeká. Místo toho je ve vzorcích DOM stále `ready/current` se shodou. Při návratu z pozadí je čitelná i původní shoda 537 v detailu.

| Varianta | Zdržení zdroje | Počet vzorků se starou shodou | První až poslední od změny |
|---|---:|---:|---:|
| Zobrazit | 1 250 ms | 6 | 73–140 ms |
| Zobrazit podruhé | 1 250 ms | 3 | 133–206 ms |
| Zobrazit s výpadkem | 3 600 ms | 5 | 96–173 ms |
| Skutečné pozadí asi 350 ms | 1 450 ms | 85 | 53–1 443 ms |
| Skutečné pozadí asi 4,2 s | 1 450 ms | 84 | 69–1 439 ms |

Následně se výsledek správně zneplatní a nový sken ukáže rozpor 591 proti 537. Kontrolní návrat bez změny zachová správnou shodu. Vzorky `requestAnimationFrame` čtou vykreslovaný DOM. Neměří fyzickou dobu setrvání pixelu na monitoru. Playwright při předběžných pokusech ponechal dokument viditelný. Tyto pokusy v return a watch nepoužívám jako důkaz přechodu na pozadí. [background.mjs](background.mjs) řídí Chrome přímo přes CDP bez emulace fokusu a ověřuje `visible → hidden → visible`.

[Zobrazit](../../extension-ui/app.js#L185-L201) nejprve odkryje výsledek. [verify](../../extension-ui/app.js#L43-L52) zapne čekání až za 100 ms. Při aktivaci záložky [seen](../../src/inspector/index.js#L438-L445) nastavuje CHECKING jen při stáří nad tři intervaly. [Aplikace samotná](../../extension-ui/app.js#L281) při návratu kontroluje informace o kartě. Nedávná odpověď během práce na pozadí neprokazuje, že uživatel stále vidí stejnou cenu.

**Podmínka přijetí opravy.** Skrýt závěry synchronně při odkrytí pohledu i detailu, znovu je povolit až po potvrzení stejného požadavku, dokumentu a výsledku. Lze odložit animaci čekání. Ověřit odpovědi v opačném pořadí, ztrátu oprávnění, krátké i dlouhé skrytí a kontrolu bez změny. Vyžadovat nulu snímků se starou shodou. Nezavádět další sken při pouhém návratu.

### Hranice opravy #25

Samotné `checkFreshness()` již nekončí hned po odeslání dotazu. Při čtení po 190 ms byl stále dostupný starý stav a promise nebyla dokončená. Po 763 ms následoval nový checkedAt beze změny. Při změně vrátila po 792 ms `outdated`. Při simulovaném výpadku vrátila po 2 726 ms na pozadí `unconfirmed / SOURCE_NOT_RESPONDING`. Ve všech třech případech odpovídala vrácená hodnota zveřejněnému stavu. Po pozdní odpovědi na nezměněném zdroji se obnovila jistota. Limit 2 s je časovač, v záložce na pozadí se může opozdit.
