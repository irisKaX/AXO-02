# AXO · Nezávislé finální review k Issue #11

29. 12. 2026 · [Zadání](https://github.com/irisKaX/AXO-02/issues/11) · [Předání od Clauda](https://github.com/irisKaX/AXO-02/issues/11#issuecomment-8190115640) · [Přesný stav kandidáta](https://github.com/irisKaX/AXO-02/tree/c1fea316dffa0db7fe0e2710366354822b87025b)

| Modul | Verdikt | Důvod k zastavení integrace |
|---|---|---|
| Collector 1.1.6 | **FAIL** | Syntetické heslo se zobrazilo i v panelu nainstalovaného rozšíření. Vznik neexistující ceny 530 317 Kč a ztráta viditelných 317 Kč. Chybná viditelnost překrývajících se karet. |
| Analyzer 1.1.0 | **FAIL** | Falešné cenové shody a rozdíly přes různé služby, časová a účtovací období. Srovnání i se zakrytou kartou. Ztráty aktuálních cen a neověřená identita v kontraktu. |

**Neschvalovat k integraci.** Oba závěry stojí na reprodukovaných chybách. Živý přejímací test zůstává samostatně nesplněný. Z 24 nově vybraných cest a 77 původních URL se nepodařilo načíst žádnou kvůli blokaci spojení s www.o2.cz. Počet nových živě ověřených stránek je **0 z požadovaných alespoň 20**. U žádné adresy neusuzuji na současný stav webu z archivního výstupu ani ze syntetických scénářů.

[Podrobná tabulka URL](URL.md) · [Scénáře a snímky obrazovky](SCENARE.md) · [Testy, výkon a postup reprodukce](MERENI.md)

## Co se potvrdilo

- Ve vlastní rekonstrukci sedmi cen Oneplay ve dvou šířkách vyšel **Komfort 199 Kč** i bez FAQ a bez JSON-LD. Pro O₂ Spolu zůstal text „Výhodněji“ bez doplněné ceny. Stejná karta zůstala na 199 Kč po půlnoci v Praze 1. 2. 2027. Do půlnoci mělo oznámení 249 Kč v tabulce FAQ stav INFO, potom se zaznamenal rozpor +50 Kč. Při změně samotné karty na 249 ji AXO přijalo. Při dvou současných chybných zdrojích vznikly dva oddělené rozpory.
- Samostatný výstup viditelných cen v [index.js](../../src/analyzer/index.js#L22-L49) vzniká před parsováním grafu. Neúplný, vadný ani chybějící JSON-LD v mých kontrolách sám nezměnil cenu. Oddělené srovnání DPH ve FAQ napravilo dřívější chybu. Záměna deklarací 10 a 100 GB byla odhalena i při obráceném pořadí.
- V prověřených rozhodovacích větvích jsem nenašel mapu konkrétních URL, názvů, částek nebo data změny Oneplay na očekávaný výsledek. Vyhledané příklady názvů a částek jsou převážně komentáře. Vazba na O₂ je skutečná zejména v selektorech DOM, lexiku, rozpoznání O₂ Spolu, názvech tříd a heuristikách českých formulací. Provoz na libovolné šabloně tím prokázán není.
- Proti předchůdci `6b8489f` v pevné offline sadě přibyly dvě správně rozhodnuté měsíční sazby a nezmizel žádný dříve správný výsledek. Další nezávislé případy níže ale odhalily i nové regrese.

## Nálezy podle závažnosti

P0 označuje riziko vyzrazení tajného údaje, P1 chybný zákaznický výsledek blokující schválení, P2 mezeru spolehlivosti nebo pokrytí a P3 nedostatek v reprodukovatelnosti. Identifikátory jsou lokální pro toto review.

### P0 · 01 · Collector předá syntetické heslo uživatelskému panelu

Věta s výslovným „Heslo je“ a jedním slovem složeným jen z písmen projde bez maskování, pokud hodnota začíná např. `Tajny`. Prošel i citovaný výraz začínající `Bezpecny`, varianta s pomlčkou a začátkem `Dlouhy`, rozdělení do více elementů a dlouhá pomlčka bez mezer. Běžné kontrolní slovo po stejném úvodu i po pomlčce s mezerami bylo zakryto. Cena 317 Kč zůstala zachována.

Syntetický identifikátor byl v `visible[].value`, `meta[].value`, `blocks[].raw`, `images[].alt`, u rozdělení též v `additionalTexts`. U Analyzeru přešel do entit, důkazů a hodnot výsledků. V čistém Google Chrome s původním ZIPem byl v DOM panelu i v serializovaném snímku při `redaction.applied=false`. V zachycených konzolových zprávách stránky a panelu jsem ho nenašel. Nebyla použita žádná skutečná hesla ani zjištěn přenos k třetí straně. P0 se týká průniku přes hranici maskování.

**Příčina.** [labels.js](../../src/collector/labels.js#L238-L248) přijímá předpony slov jako veřejné vysvětlení, i když jde o delší souvislou hodnotu. [privacy.js](../../src/collector/privacy.js#L304-L339) potom u hodnoty složené jen z písmen nevybere úsek k zakrytí. Výraz pro pomlčku vyžaduje mezeru alespoň na jedné straně. Starší 1.1.5 propouštěla i běžné kontrolní slovo. Verze 1.1.6 napravila jen část problému.

**Doporučení.** Při explicitním přiřazení standardně maskovat celý úsek s hodnotou. Veřejné instrukce rozpoznávat podle celé větné konstrukce a hranic slov. Uplatnit stejnou politiku na všechny odvozené kopie včetně bloků a důkazů. Pro každou šablonu testovat syntetický identifikátor v celé serializaci i v panelu a současně ověřit, že veřejné nabídky nezmizely.

### P1 · 02 · Collector spojí starou a aktuální cenu

`<strong><s>530</s> <span>317</span> Kč</strong>` vede k jedinému zdroji 530317 a k potvrzenému čtení této akční částky. Totéž v reálném ZIPu. Při jiném obalení může vzniknout další neexistující cena vedle správných 317. [Obrazový důkaz a deset variant](SCENARE.md#přeškrtnutí).

[Číselný vzor](../../src/collector/prices.js#L30-L39) povoluje skupiny po třech číslicích. [Slučování zdrojů](../../src/collector/prices.js#L1001-L1067) dovolí vytvořit nový zdroj z agregátu i přes hranici přeškrtnutí. Rozdělení podle sémantické role musí předcházet parsování tisíců. Částka má mít vazbu na konkrétní znaky a styl. Pro úsek s jednou měnou a dvěma rolemi zachovat obě části s přiznanou nejistotou měny, pokud je nejednoznačná. Zachovat i opravdovou cenu 530 317 Kč a číslice rozdělené typograficky.

### P1 · 03 · Oba moduly se neshodnou, která karta je vidět

Tři [obrazově totožné varianty](SCENARE.md#stejný-obraz-jiná-rozhodnutí) ukazují jen Onyx 489. Po přidání třídy před `slide` či při `z-index:auto` přibude v AXO skrytý Jantar 317. U stejných tříd a číselných vrstev se ukrytá 317 sice nedostane mezi viditelné ceny, ale `OFFER.AMOUNT` jí přizná PASS a po změně skryté deklarace na 327 vydá FAIL. Prázdná průhledná vrstva naopak smaže skutečně viditelnou cenu. Vizuálně neviditelný text s průhlednou barvou dostal READ i PASS.

[Collector](../../src/collector/visibility.js#L51-L79) rozhoduje podle prvního jména třídy, pořadí vrstvy, opacity a středu obdélníku. Nerozlišuje prázdnou průhlednou plochu od souvislé výplně. [Pozorování cen](../../src/analyzer/visible.js#L16-L31) respektuje `occlusion`, zatímco [standardní filtr](../../src/analyzer/report.js#L68-L101) jej ignoruje. ARIA skrytí textu se navíc zaměňuje s optickým skrytím.

**Doporučení.** Sjednotit rozhodování o viditelnosti nad konkrétním textem. V aktuálním výřezu ověřit několik míst uvnitř vykreslených znaků a okolní vrstvy včetně průhlednosti a ořezu. U nereprodukovatelné geometrie zachovat důkaz a nejistotu. Rozlišit vykreslení, dostupnost pro asistivní technologie a aktivitu varianty. Deklarace bez viditelné protistrany nemá dostat shodu ani cenovou neshodu.

### P1 · 04 · Analyzer srovnává nesrovnatelné nabídky

- Karta 317 Kč měsíčně proti FAQ 317 Kč ročně vede k falešné shodě. Proti 3 804 Kč ročně vede k falešnému rozdílu. Výsledek platí i při zavřeném FAQ. Stejná chyba s cenou za SMS. U JSON-LD se výslovný rozpor měsíčně / ročně naopak oddělí správně.
- 317 Kč za GB nebo jednorázově proti deklarované běžné ceně 317 měsíčně vede ke shodě pole ceny. Nová vrstva sama označí částku za `usage` či `one-time` a vyloučí ji z aktuálních cen. Pro první případ je doložena regrese proti 1.0.4 z UNKNOWN na PASS. Výsledek ROLE nebo PERIOD zůstává UNKNOWN. Problematická je vlastní shoda AMOUNT.
- V prosinci 2026 karta 317 Kč měsíčně proti deklaraci 390 Kč měsíčně s `validFrom=2027-02-01` nebo `validThrough=2025-02-01` hlásí falešný rozdíl +73 Kč. Jádro současně poznalo NOT_STARTED nebo EXPIRED. Pro případ budoucí ceny přešel výsledek od 1.0.4 z UNKNOWN na FAIL. Při chybějícím fakturačním období v kontrolním Oneplay se tato konkrétní chyba neprojevila.

**Příčina.** V [porovnání FAQ](../../src/analyzer/visible.js#L680-L713) chybí normalizace období a plnění. [Volba protějšku](../../src/analyzer/visible.js#L789-L819) pracuje převážně s názvem, režimem, DPH, časovou fází a částkou. [soleOffer](../../src/analyzer/offers.js#L748-L779) uvolní kontrolu chybějícího období bez sémantické role nově zjištěné v `visiblePrices`. [Filtr období](../../src/analyzer/offers.js#L832-L861) odloží neaktivní deklarace jen v omezeném případě s jinou aktuální deklarací. Normalizace „cena na měsíc“ tak umožní i dosud nerozhodnutelné chybné párování.

**Doporučení.** Před vlastním srovnáním požadovat jeden sdílený doklad o shodě produktu, aktivní varianty, předmětu plnění, role, cenového základu, jednotky a překryvu kalendářní platnosti. Nevyžadovat uvedené fakturační období u jediné jinak bezpečně přiřazené částky. Explicitně neslučitelné období nebo služba párování vylučuje. Časové oznámení zůstane evidované samostatně. U chybějícího důkazu musí zůstat čitelná karta a důvod nejistoty.

### P1 · 05 · Rozložení HTML mění význam ceny

„317 Kč první 3 měsíce, poté 490 Kč měsíčně“ se na jednom řádku vyhodnotí bez aktuální ceny. Při zalomení je správně aktuální jen 317 Kč, ve dvou samostatných boxech jsou aktuální obě. U dvojice „317 samostatně“ a „399 od 1. 2. 2027“ je druhá částka v prosinci 2026 rovněž aktuální a vyvolá falešný rozpor s FAQ. Datum přitom dorazilo v `offer.label`. Pouhá změna typu záhlaví tabulky na skupinové také vedla ke ztrátě přiřazení obou částek.

[Výběr slov](../../src/analyzer/visible.js#L34-L99) dovoluje umístit „poté“ k částkám na obou stranách. [Klasifikátor rolí](../../src/analyzer/visible.js#L215-L254) nečte jednotně popisek, text nabídky a následující řádek. [Platnost](../../src/analyzer/visible.js#L461-L470) vychází hlavně z varianty v tabulce nebo vlastního řádku. Doporučuji skládat každou nabídku z nepřekrývajících se úseků s odkazem na konkrétní znaky, vazby mezi záhlavími a hodnotami a společný časový rozsah. Invariantem testu má být stejné přiřazení při stejné vizuální a jazykové informaci.

### P1 · 06 · Počítadlo zaměňuje klid za konec

Po 20 animačních snímcích do 58 a pauze 45 snímků dostalo počítadlo `settled` a vznikla chyba proti 110. Po pokračování do 110 vznikl PASS. Také opakované přepisování stejného textu vytvořilo domnělý doklad pohybu. Ověřeno v Chromiu i Google Chrome. U původního ZIPu potvrdila dvojice živých snímků nad lokálním dokumentem přechod FAIL → PASS.

[Počítadlo](../../src/collector/counters.js#L6-L72) sčítá dávky DOM mutací a 30 klidných vykreslovacích snímků. [Analyzer](../../src/analyzer/evidence.js#L48-L59) tomuto příznaku důvěřuje. Tři zápisy nejsou důkaz změny čísla a ani 30 snímků nedokládá definitivní konec. Doporučuji oddělit sledovaný pohyb, klidné okno a doložený finální stav. Pro úspěšné rozhodnutí vyžadovat signál komponenty o dokončení nebo jiný nezávislý stabilní zdroj. Bez spolehlivého signálu uvést nejistotu. Zachovat limit pozorování i zákaz perzistence hodnot. [Rozbor pěti dynamických testů a čtyř statických ztrát](MERENI.md#počítadla).

### P2 · 07 · Datový kontrakt dovoluje přiřazení bez platného odkazu

[Adaptér](../../src/analyzer/report.js#L27-L57) korektně přijal skutečný snímek 1.1.6 a odmítl 1.1.7. [Validace vazeb](../../src/analyzer/report.js#L363-L377) nekontroluje celý `offer.block`, odkazy tabulky nebo všechny vazby boxu. U kontrolované mutace vstupu s neexistujícím záhlavím a cizím jménem v tabulce zůstalo pokrytí complete, cizí jméno READ a původní číselné porovnání PASS. Chybný přímý headingId již měl diagnostiku a partial, pozorování přesto zůstalo READ.

Tyto vstupy jsem záměrně poškodil. V běžném výstupu Collectoru jsem takové falešné odkazy nedoložil. Ověřit existenci, typ uzlu, příslušnost k téže tabulce či kartě a původ jména před přidělením READ. Neplatný důkaz nesmí rozhodnout o identitě, částku je třeba uchovat.

### P2 · 08 · Měření propustí nesprávnou shodu

[Hodnotitel](../../tests/visible/evaluate.mjs#L87-L145) páruje nejprve stejnou částku a měnu. Název může být podřetězec po slovech, běžná varianta mimo režimy O₂ je slabě kontrolovaná. Typ tabulky ovlivňuje pořadí, bezpodmínečně se nevyžaduje. DPH, čas, příznak „od“, `current` a výsledek FAQ nejsou povinnými podmínkami výsledku `read`. Do funkce jsem zadal očekávaný „Jantar 100 GB, bez DPH“ a výstup „Jantar, s DPH“, navíc s odlišným typem bloku a `current=false`. Se stejnou částkou a rolí vzniklo READ.

Archivní 79/79 znamená výsledek této metriky. Z toho jen deset položek má porovnání se strukturovanými daty. Uložení je z `08c47ca`, nejpozdější původní sada z `6b28864`. Následovaly změny FAQ `1c61286` a DPH `69fb60d`. Na syntetických dvojicích jsem příznivý účinek obou potvrdil. Přepočet archivu sám neověřuje finální kód. Při chybě načtení všech URL [živý skript](../../tests/visible/run.mjs#L73-L112) pětkrát skončil kódem 0.

Doporučuji předem zmrazit identifikátory a vizuální důkazy. Nejprve ověřit identitu a význam, teprve poté částku a verdikt pro každý zdroj. Počítat také výstupy navíc, chybějící URL, nepovolené přesměrování a stav po otevření a zavření FAQ. Neúplný běh musí mít zvláštní nenulový kód.

### P2 · 09 · Integrace by mohla ztratit rozpory FAQ

Strukturované porovnání je v `report.results`, další údaje jsou ve `visiblePrices[].comparisons`. [FAQ](../../src/analyzer/visible.js#L804-L820) se připojuje lokálně, chybí mu odpovídající položka v [součtech výsledků](../../src/analyzer/report.js#L290-L306). U dvojího rozdílu +50 je v běžných cenových výsledcích pouze jeden. Současný panel navíc používá původní `extension/analyze.js`. Je to očekávaná hranice tohoto kandidáta. Před integrací potřebuje odběratel jasně verzovaný kontrakt pro všechny rozpory, jednotlivé zdroje, jejich důkazy a deduplikaci. Otestovat výhradní rozpor s FAQ také na úrovni souhrnu.

### P3 · 10 · Postup testu ZIPu závisí na lokálním prohlížeči

[tests/native.py](../../tests/native.py#L12-L29) vyhledává příkaz `chromium`. Při přímém spuštění se zde do 15 s neobjevil service worker. Explicitní výběr Google Chrome 159 s nahráním původního rozbaleného archivu přes CDP fungoval. V protokolu je vhodné uvádět distribuci prohlížeče, přesnou verzi, způsob instalace, oprávnění a typ stránky.

## Doporučení pro další kandidát

1. Nejdříve uzavřít úniky v celém řetězci. Současně zmrazit selhávající případy jako trvalé regresní testy s pozitivními kontrolami zachování veřejných cen.
2. Zachovat oddělení sběru, pozorování a porovnání i funkční práci s identitou. Sjednotit důkaz viditelnosti a významu částky pro všechny hodnotitele. Nahradit párování založené na počtu možností nebo překrytí slov ověřeným kontextem. Nezavádět konstanty podle produktů.
3. Vyřešit stav počítadel a účel statické reference bez odstranění původních očekávání. Ověřit neporušenost vazeb, srovnání po jednotlivých ID i propad do UNKNOWN. Zopakovat výkon.
4. Na konečném neměnném commitu provést novou vizuální kontrolu skutečného webu na alespoň 20 dalších prokazatelně nepoužitých adresách a obou šířkách včetně firemních tarifů. Ověřit i změny o 1 Kč, časy, druhý snímek po posunu, aktivní varianty a ZIP. Teprve poté žádat o nové schválení.

Změny tohoto review jsou výhradně v dokumentaci na samostatné větvi. Bez zásahu do kandidáta, prototypu 27, UI, Pages a main, bez opravy, sloučení či vydání.
