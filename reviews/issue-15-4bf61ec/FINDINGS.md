# Nálezy a minimální reprodukce

[Závěr](REVIEW.md) · [Výsledky po ID](MATRIX.csv) · [Zkrácené důkazy](evidence/examples.json) · [Příkazy](REPRO.md)

P0 znamená kritické ohrožení dat nebo provozu. P1 brání schválení kvůli nepravdivému cenovému verdiktu nebo prokázané ztrátě správného porovnání. P2 označuje omezení pokrytí, kontextu nebo důvodu. P3 je menší nedostatek vysvětlení. Nezjistil jsem P0. Všechny příklady s místním HTML mají stejný výsledek na obou šířkách. Nejsou tvrzením, že O₂ dnes takovou chybu publikuje.

## P1-1 · Neplatné porovnání druhé ceny ve sbaleném FAQ

- **Reprodukce** [focus.mjs](focus.mjs), `answer-pair-false-0/1`. Karta Laguna 462 Kč za měsíc. Sbalená odpověď má bez mezilehlého bílého znaku čtyři odstavce. První oznamuje cenu od 1. 2. 2027, druhý Pobřeží 322 Kč, třetí den 1. 4. 2027 a čtvrtý Lagunu 462 nebo 463 Kč. Snímek těsně před pražskou půlnocí 1. 2. a přesně o půlnoci.
- **Očekávání a dopad** U Laguny pouze oznámení do dubna. Obě verze vydají PASS nebo FAIL +1 už v lednu a únoru. V 1.3.0 jde v této dvojici o čtyři falešné shody a čtyři falešné rozdíly. Další čtyři falešné rozdíly přináší `faq-closed-next` s částkami 674 a 675. Ve výstupu `PRICE.STATED` se chyba promítne i do souhrnu. Karta si přitom zachová vlastní cenu.
- **Důkaz** V [předaném textu](evidence/examples.json) je zachováno „322 Kč měsíčněOd 1. 4. 2027“. `answer-split-false` přidává jediný konec řádku, `answer-pair-true` odpověď otevře, `solo` vynechá sousední cenu. Ve všech třech případech kandidát počká na správný den a pak zachytí +1. Přehození pořadí rovněž mění výsledek.
- **Příčina a oprava** [visible.js 787–819 a 896–905](../../src/analyzer/visible.js#L787) rekonstruuje okolí rozdělením řetězce. Celek s předchozí cenou přeskočí podmínka `!priced(line)` a žádná nalezená mez znamená současnost. Je třeba zachovat hranice odstavců a přiřadit nejbližší nadpis či časový výrok pouze příslušnému seznamu. Pokud nelze vazbu prokázat, uložit nejistotu a doklad. V testu je datum už ve snímku. Případnou potřebu indexu odstavců u složitějšího DOM je nutné ověřit odděleně.

## P1-2 · FAQ zahodí neurčité datum a zamění různé druhy lhůt

- **Reprodukce** `answer-vague-false/true-0/1`. Samostatný odstavec „Cena platí od února 2027.“ a pod ním Laguna 462 nebo 463 Kč měsíčně proti kartě 462. Kontrolou je přesný den v `answer-solo` a `answer-normal` za 631 proti 632. Příklady `answer-order` a `answer-service` mění jen předchozí odstavec na podmínku objednání nebo dostupnosti.
- **Očekávání a skutečnost** Neúplný čas má podle [dokumentované politiky](../../ANALYZER-1.3.0.md) vyústit v konkrétní nejistotu. Obě verze bez dne porovnávají, a to i před únorem. Tato rodina včetně `answer-partial` má 12 falešných shod a 14 falešných neshod. U objednání po lhůtě a služby před dostupností 1.3.0 místo odůvodněné nejistoty označí samu cenu jako minulou nebo budoucí. U stejných významů v Offer dostanu `OUTSIDE_ACTIVATION` a `OUTSIDE_AVAILABILITY`.
- **Příčina a oprava** [visible.js 131–164](../../src/analyzer/visible.js#L131) v `datesIn` převezme jen start a konec. Samostatný problém kalendáře bez hranice se zahodí. `phase` pak bez meze zvolí current. Klasifikace významu ze [stated-validity.js](../../src/analyzer/stated-validity.js) se na této cestě nepoužívá. Pro oba zdroje použít stejnou reprezentaci subjektu, rozsahu, přesnosti a problému. Ukázky jsou v [examples.json](evidence/examples.json).

## P1-3 · Dvě platná období způsobí ztrátu správných výsledků

- **Reprodukce** [plan.mjs](plan.mjs), `twice-0/1`. Na kartě Safír 386 Kč, stejná měsíční nabídka za 386 nebo 387 Kč. Popis „Cena platí od 1. 1. 2027 do 31. 1. 2027 nebo od 1. 3. 2027 do 31. 3. 2027.“ Kontroly `twiceAmount` doplňují částku do věty, `activeOr` mění jméno, částky a měsíce.
- **Očekávání a dopad** Uvnitř kteréhokoli období shoda nebo +1 Kč. V mezeře žádný verdikt. Ve všech 20 kontrolách uvnitř intervalů verze 1.2.0 dala očekávaný výsledek a 1.3.0 vrací `CONFLICTING_VALIDITY`. Ztraceno deset shod a deset rozdílů. V osmi kontrolách v mezeře stará verze chybně porovnává. Nová správně neporovnává, avšak hlásí rozpor. Správný starý výsledek uvnitř intervalu sám o sobě nedokládá pochopení času.
- **Příčina a oprava** [validity.js 588–604](../../src/analyzer/validity.js#L588) porovnává množinu začátků a množinu konců bez zachování alternativ. V [důkazu activeOr](evidence/examples.json) jsou všechny čtyři správně přečtené meze. Výslovné alternativy jedné ceny vyhodnocovat jako sjednocení samostatných intervalů. Až poté použít průnik nezávislých omezení a kontrolu rozporu u stejné meze.

## P1-4 · Cena za jednu licenci potvrzuje i cenu za jiný počet licencí

- **Reprodukce** `seats-0/1`, `seats-other` a `seats-many`. Stejná varianta, měsíční platba a DPH. Karta 386 Kč za jednu licenci proti pěti licencím za 386 či 387. Druhá nezávislá stránka má 462 proti 462 nebo 463 a čtyři či dvanáct licencí.
- **Očekávání a dopad** Bez převodu či důkazu stejného počtu nelze potvrdit shodu ani rozdíl. Obě verze vydají `OFFER_MATCH` nebo `OFFER_MISMATCH`. Včetně `unit` s množstvím uvedeným jen na jedné straně jde o osm falešných shod a osm falešných neshod. I po vynechání `unit` zůstává dvanáct prokazatelných chyb s různými explicitními počty. `seats-one-1` a `license-1` se stejnou jednotkou správně vrátí +1.
- **Příčina a oprava** [terms.js 10–30 a 52–77](../../src/analyzer/terms.js#L10) zná některé telekomunikační jednotky, licence a jejich násobek do porovnání nevstupují. Dvě neznámé jednotky projdou jako kompatibilní. Uchovat jednotku, počet, způsob účtování a jejich důkaz. Rozlišit cenu balíku, částku za uživatele a maximální počet oprávněných uživatelů. Samotné „pro 300 uživatelů“ není sazba za 300 licencí.

## P1-5 · Dva neslučitelné začátky ve stejném dni

- **Reprodukce** `conflictExact-0/1`. Popis uvádí začátek 1. 2. 2027 v 00.00 +01.00, `validFrom` tentýž den v 10.00 +01.00. Snímek v 11.00 UTC. Kontrola `sameExact` udává jeden okamžik v různých pásmech.
- **Očekávání a skutečnost** #14 vyžaduje při rozporném důkazu nejistotu. 1.2.0 neporovnala. 1.3.0 hlásí ACTIVE a na dvou šířkách vydá dvě shody a dvě neshody. V [obou normalizovaných mezích](evidence/examples.json) je rozdíl deset hodin. V čase mezi začátky `window-clockConflict` hlásí budoucí cenu bez zmínky o rozporu. Shodné okamžiky `window-clockEqual` správně dovolí +1. Při benevolentnější politice, která po obou začátcích přijme shodu, zůstávají ostatní P1 průkazné.
- **Příčina a oprava** [validity.js](../../src/analyzer/validity.js#L588) redukuje meze při kontrole rozporu na den v Praze. U dvou přesných časů téže podmínky porovnat normalizované okamžiky. Kombinaci dne a času posoudit podle přesnosti zdrojů.
- **Příbuzný P2** `contradiction` a `fieldsReverse` ukazují prázdný průnik nabídky od 2. 3. a ceny do 17. 2. 2027. Bez textového omezení je `mixed` nepravda. Obě verze místo rozporu vracejí budoucí cenu. Zkontrolovat prázdný průnik i čistě strukturovaných podmínek. `fieldsMeet` se skutečným průnikem vrátí +1.
## P2-1 · Datum bonusu ukončuje základní cenu

- `bonus-1` a `bonusTogether-1` mají stejnou měsíční cenu po celý rok. „Cena je stálá a bonus získáte do 4. 1. 2027.“ Na konci ledna očekávám +1 Kč. Původní verze neporovnává, nová označí cenu jako `PAST_PRICE`. U stejných částek se ztratí shoda. Ve dvou rodinách jde o čtyři shody a čtyři rozdíly.
- [stated-validity.js 117–123](../../src/analyzer/stated-validity.js#L117) zvýhodňuje dřívější slovo „cena“ před bližším bonusem. Při oddělení vět `bonusSeparate` nebo `suffix` se mez na cenu nepřenese, ale zbytek popisu stále brání párování přes `UNCERTAIN_OFFER`. Kontrola `gift` nebo `control` porovnání obnoví. Oddělit předmět věty i po spojce a nepřenášet prokazatelně vedlejší podmínku do identity ceny.
- U `start-0/1` samotné „počínaje dnem 1. února 2027“ skončí `UNREADABLE_DATE` i v platném období. Čtyři dříve správné výsledky v období se ztratí. `since` na řádku 16 nepokrývá tento tvar. Sjednotit rozpoznání kalendářní vazby a významu. Pouhé rozšíření seznamu výjimek neřeší předchozí chybu.

## P2-2 · Identická deklarace dvakrát zruší verdikt

- `copies-1-1` a `copies-2-1` mění jen počet identických Offer. Karta Laguna 462, deklarace 463 Kč. Očekávám jednu neshodu +1, po zdvojení vrátí obě verze dvakrát `UNCERTAIN_OFFER` a žádnou neshodu. Stejná ztráta nastává u dvojnásobných 249 Kč proti kartě Komfort 199 bez FAQ. Celkem schází 14 shod a 14 rozdílů vůči deklaraci. Nezávislé FAQ může tutéž kartu ještě zachytit.
- [offers.js 993–1012](../../src/analyzer/offers.js#L993) pracuje s počtem aktivních entit před párováním. Seskupovat jen úplně totožný předmět, měnu, částku, jednotku, režim, podmínky a dobu. Zachovat obě evidence. Neslučovat dvě samostatné protichůdné nabídky. U `faq-*-double` naopak dvojí věta vytváří dvě srovnání, ale jednu započtenou neshodu podle [visible.js 1178–1193](../../src/analyzer/visible.js#L1178). To vyhovuje požadavku na souhrn.

## P2-3 · Délka akce v různém HTML

- `mark-false-1` a `mark-true-1` mají přeškrtnuto 591, cenu 462 na 12 měsíců a strukturovanou akci 463 na stejnou dobu. Jediná přidaná třída `d3-tariff__price-comparison__box` změní +1 na `MISSING_OFFER_PERIOD` v obou verzích. Viz obě HTML a kontexty [v jednom souboru](evidence/examples.json). Stejný problém vykazuje `promo-1` s 386 proti 387.
- Doklad se mění z `beside-old-price` s dobou na `emphasis-with-old-price` bez vyplněného `period`. Viz [Collector, prices.js 864–865](../../src/collector/prices.js#L864) a [Analyzer, offers.js 312–362](../../src/analyzer/offers.js#L312). U textu se dvěma cenami se doba bezpečně neobnoví. Závislost je na předávaném vztahu, ne na číselné hodnotě. Ověřit důkaz přímého popisku slevy pro obě struktury. Zvlášť ponechat otevřený živý případ NEO+, kde dobu neuvádí protistrana.

## P2-4 · Dva stejné typy dolní meze zůstanou bez srovnání

- `bothFloor-1` má měsíčně s DPH od 386 na kartě a od 387 v názvu jediné nabídky. Očekávám +1 mezi dvěma deklarovanými minimy. Obě verze vrátí `UNCERTAIN_OFFER`. Při 386 na obou stranách nepotvrdí shodu. `floor` s jednostranným „od“ zůstává oprávněně otevřené a `bothGross-1` s přesnými cenami rozhodne správně.
- [offers.js 383 a 431–461](../../src/analyzer/offers.js#L383) rozpoznává text dolní meze odděleně od podmínek páru. Zavést pro minima samostatný porovnatelný typ. Je-li samotné `Offer.price` vedle textu „od“ pro politiku AXO nedostatečné, tuto konzervativní volbu explicitně zdokumentovat a rozlišit důvod. Vlastní přísná reference pro dvě minima je rozhodnutí tohoto review. Nemění žádný z P1.

## P2-5 · Nevyužitý kontext živých karet

[Podklady po ID](LIVE.md) ukazují, že pro `pro-mlade.3` existuje na webu ovladatelná volba rychlosti a u `copilot.1` se licence přímo na kartě zmiňuje. Souhrnné tvrzení, že u všech 30 případů musí nejprve něco dodat O₂, je příliš silné. Obě verze zatím ponechávají tyto dvě shody na obou šířkách otevřené. Vyžadovat průkazné místní spojení vybrané vlastnosti s cenou a deklarací. V souvisejícím experimentu `full-*` s úplným označením jsou rozdíly 1 Kč zachyceny. Z názvu samotného nebo stejné ceny vazbu nedoplňovat.

## P2-6 · První odečet nepokrývá dynamické bloky

Na [Smart TV](CHROME.md) i po načtení schází pět přiřazení v desktopovém snímku. Po posunu je všech 15. V obou verzích je výsledek stejný. Na úplném průřezu známých URL je průběh 282 → 292 → 298 z 298. Jde o časování dostupnosti, viditelnosti a přiřazení, nelze všech 16 původních výpadků připsat načítání. Viz [rozpad po stavech](LIVE.md). U neustálené nebo nedoložené nabídky vyžádat nové měření téhož kontextu, označit přechodný stav a nepoužívat starší výsledek jiné varianty.

## P3 · Obecná nejistota nevysvětluje všechny chybějící důkazy

U `bothFloor`, `bonusSeparate` a `copies-2` se liší důvod selhání, přesto uživatel dostává stejný kód `UNCERTAIN_OFFER`. Výklad [offers.js](../../src/analyzer/offers.js#L744) a příčinu odmítnutého páru zpřístupnit po jednotlivých osách. Uvést, jaký konkrétní údaj by verdikt změnil, a zachovat odkazy na oba doklady. U `MISSING_OFFER_PERIOD` je vysvětlení už konkrétnější.
