# Proč 1.5.2-test.1 neprošlo přejímkou

Všechny níže uvedené chyby jsem viděl v panelu **[předaného ZIPu](README.md)**. Scénáře běží na řízeném HTTPS v jednorázovém profilu Chromu. Ceny, názvy a přihlašovací údaje jsou umělé. Příklady nepopisují chyby ceníku na veřejném webu. [Živá část](FIELD.md) je oddělená.

## P1 · Hodnota přihlašovacího kódu pro očíslovaný účet je čitelná

**Riziko**. Stačí otevřít rozšíření. Kód se dostane do textu rozhraní ještě před prvním skenem. Při ukazování obrazovky kolegovi je údaj vidět. Měření dokládá místní zobrazení, neprokázalo odeslání ani trvalé uložení údaje.

1. V [shield.mjs](shield.mjs) použít `account`, `copies=false`. Pouze do titulku stránky vložíme „Přihlašovací kód pro účet č. 42 je @“. Generátor nahradí @ jednorázovým náhodným šestimístným číslem. Číslo účtu 42 je součástí pevného textu. Tělo obsahuje neutrální H1 a tarif za 741 Kč.
2. Vyvolat ikonu, rozbalit výběr karty. Hodnota je vidět v samotném AXO i ve výběru před skenem. Skenovat → Zobrazit → Metadata → Title. Hodnota je v poli Title i v citaci. Samostatný běh Inspector API vrací původní hodnotu. Další varianta opakuje titulek v H1 a dalších zdrojích. Viditelná kopie zůstává i v Nadpisech.
3. Stejnou chybu zopakuje i titulek „Přihlašovací kód pro 2. zařízení: @“ (§second§), bez čísla účtu.
4. Zopakovat s „Přihlašovací kód je @“. V obou strukturách je chráněný. Původních [sedm tvarů](evidence/otp.json) prošlo. [První měření](evidence/initial-shield.json) je výřez [36 citlivých titulků](evidence/shield.json), [12 běžných](evidence/ordinary.json) má vlastní profil, [opakování](evidence/confirm.json) používá vždy nové hodnoty. Uloženy jsou jen šablony a výsledky porovnání v paměti. `title.valueExact` znamená shodu celého viditelného pole s původním titulkem, `quoteContains` výskyt v citaci. U hodnoty před skenem se porovnává text rozšíření, ne titulek zdrojové karty.

**Příčina**. Sjednocení ochrany napříč kartou a obsahem dává smysl. Zbývá společné chybné rozhodnutí. [codes.js](../../src/collector/codes.js#L20) omezuje znaky a čísla mezi označením a hodnotou. Tečka za zkratkou vyloučí vyhledání slovesa v téže větě. Záložní pravidlo zachytí už první číslo, v tomto případě číslo účtu. Dvojčíslí nesplní test alespoň tří číslic a [publicStatement](../../src/collector/statements.js#L81) povolí zbytek. [privacy.title](../../src/collector/privacy.js#L701) pak nemá co zakrýt.

[Izolace příčiny](evidence/control.json) rozlišuje samostatné rozpoznání, variantu s pravidlem veřejného textu a skutečný výstup funkce `privacy().title`. Stejná šablona vždy s pěti novými hodnotami. S „č.“ bez čísla i „č 42“ bez tečky skryto 5/5, společně „č. 42“ skryto 0/5. Samotné volání `titleSpans` bez předání produkčního pravidla veřejného textu by chybu zakrylo.

**Doporučení**. U explicitního označení přihlašovacího údaje rozlišit zkratku, pořadí a identifikátor od vlastní hodnoty. Prověřit všechny kandidáty až do skutečného konce výroku. Zbytek s vyjádřeným přiřazením citlivého údaje nesmí projít jako obecné sdělení. Při nejistotě chránit celý dotčený výrok včetně kopií. Zachovat kontrolní titulky s modelem telefonu, tarifem, slevovým kódem a návodem k přihlášení.

## P1 · Z částky v podmínce vznikne další aktuální cena

[Generátor s předem zapsaným očekáváním](independent.mjs) · [otevření v panelu](proof.mjs) · [výsledky z rozhraní](evidence/proof.json) · [všechny kombinace](evidence/independent.json)

1. Vykreslit jednu tarifku „Jiskra“, **731 Kč / měsíc**, samostatně s DPH. Další odstavec v téže kartě začíná „Cena platí jen se slevovým kódem DELTA42.“ Dále použít jednu z následujících vět. Zvolený zdroj obsahuje u téhož produktu obě věty doslova.
2. Kliknout na ikonu → Skenovat → Zobrazit → Ceny a nabídky. V obou případech má být jediná aktuální cena 731. Výčet podmínek má zůstat podmínkou.

| Řádek v `proof.json` | Zakončení odstavce | Další zdroj | Očekávání | Pozorování |
|---|---|---|---|---|
| 1 · `parentheses` | Cena platí jen při odběru dvou služeb (za 385 Kč a 965 Kč). | Offer 731, description shodná | Jedna shoda | 731 a 965, obě bez závěru |
| 2 · `colon` | Cena platí jen při odběru služeb za tyto částky: 385 Kč a 965 Kč. | Zavřené FAQ 769 | Jedno upozornění na rozpor | 731 a 965, obě bez závěru |
| 3 · `join-same` | Cena platí jen při odběru služeb za 385 Kč a 965 Kč. | Offer 731, description shodná | Jedna shoda | Jedna shoda |

Model rozšíření k prvním dvěma vstupům vede 385 jako `mention` a **965 jako `current`**. Chybný počet je vidět v přehledu i v detailu. Na 64 z 64 měření obou formulací je navíc částka 965. Chybí 32 očekávaných shod a 32 rozporů. Každá formulace má 4 uspořádání × 2 zdroje × 2 částky × 2 šířky. Jde o selhání stejné třídy jako v předchozí přejímce i při opraveném dělení vět po kódu končícím číslicí.

## P2 · Zápis součtu a DPH u hranic připraví kontrolu o závěr

Stejný postup. Za první větu vložit „Cena platí jen při odběru služeb za 385 Kč + 965 Kč.“ nebo „Cena platí jen při měsíční útratě od 850 Kč bez DPH do 2 100 Kč bez DPH.“ V nabídce či odpovědi opět tytéž věty. Výslovné „bez DPH“ u mezí útraty se týká podmínky, cena tarifu je samostatně s DPH.

Jediná aktuální 731 zůstane, ale AXO neporovná ani totožné podmínky. V [přímém průchodu](evidence/proof.json) např. `plus / label / faq / 769` a `vat-excluded / pieces / structured / 769` chybí varování na rozdíl cen. V [celé sadě](evidence/comparison.json) dalších 64/64 bez závěru místo 32 shod a 32 rozporů. Nižší závažnost vychází ze zachování ceny a přiznané nejistoty. Tato ztráta pokrytí má společnou příčinu s P1.

## P2 · Nepravdivé vysvětlení, že FAQ neuvádí podmínku

Otevřít druhý řádek předchozí reprodukce, v detailu rozbalit 731. Text končí „odpověď ji neuvádí“. [Vstup FAQ](independent.mjs) přitom obsahuje přesně tutéž podmínku kódu. Totéž v řádcích `plus` a `vat-excluded` pro FAQ. Dřívější chybná informace o úplné absenci strukturované nabídky byla opravena ve [všech 192 případech](evidence/explain.json). Zde jde o jiný výrok. Jde o podmnožinu chybných cenových kontrol, nepřičítám ji k jejich počtu.

### Společná příčina cenových nálezů a další postup

[thresholds.js](../../src/analyzer/thresholds.js#L48) posuzuje každou částku podle konce textu před ní. Při určování, zda věta obsahuje jen podmínky, vyžaduje `onlyMeasures` úspěch u každé částky. [Kontrolní pokus](control.mjs) dává [stejný výsledek](evidence/control.json) i po odstranění celé věty s kódem. Závorka rozbije očekávaný tvar „ za“, dvojtečka u výčtu se do něj rovněž nevejde. U součtu není „+“ v pravidle pro připojení částek a u mezí se před „do“ nepohltí „bez DPH“. Zbyde fragment „Cena platí + 965 Kč.“ nebo „Cena platí bez DPH do 2 100 Kč bez DPH.“ Kontroly s běžnou spojkou, desetinnými částkami, trojicí služeb a jednoduchým intervalem vyjdou jako čistá podmínka.

[visible.js](../../src/analyzer/visible.js#L71) pak může takovou větu zpracovat jako cenovou. Po nezdařeném spárování [vysvětlení](../../src/analyzer/visible.js#L1399) zobecní nepřiřazenou podmínku na tvrzení o obsahu odpovědi. Rozhraní zobrazuje důsledek rozhodnutí jádra. Chybějící vazba není dostatečný podklad pro tvrzení o chybějícím textu.

Doporučuji společné vymezení celé podmínkové části včetně seznamu, spojek, závorek a lokálního kontextu daně. Každou částku vázat na příslušný význam a úsek důkazu. Tatáž interpretace musí řídit počet aktuálních cen, porovnání obou zdrojů i vysvětlení nejistoty. Ponechat kontrastní zkoušky s druhou skutečnou cenou a s odlišnou podmínkou. Přidat generační testy, ve kterých pouhá změna sazby textu, interpunkce či struktury HTML nesmí měnit výsledek. Změna částky či spojky měnící význam musí srovnání naopak zastavit.
