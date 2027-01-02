# Běhy, opakování a meze měření

Čtvrté kolo, 2. 1. 2027. [Příkazy](METHOD.md) · [kódy a výsledky](evidence/gates.json) · [přepočet](verify.py). Nenulové pokusy zůstávají doložené i tehdy, když se je později podařilo vysvětlit. Pro rozhodnutí o cenách a ochraně mají přednost konkrétní zobrazené údaje před návratovým kódem testu.

## Automatizace

| Kontrola | Výsledek |
|---|---|
| Kontrola sestavení, porovnání složek a celých archivů | Všechny kroky 0, bez rozdílu. [29 otisků a původ](evidence/integrity.json) |
| `check:phase2 -- --from … --out …` | [6/6](evidence/souhrn.json), kód 0. 160/160 testů, [#25](evidence/replay25.json) 6/6, [kolo 1](evidence/replay30-1.json) 8/8, [kolo 2](evidence/replay30-2.json) 14/14, [kolo 3](evidence/replay30-3.json) 7/7, [skutečný návrat](evidence/navrat.json) U27 a U29 |
| Chyba jednotlivé části | [7/7 izolovaných kontrol příkazu](evidence/fault.json) se skutečným spouštěčem a umělými potomky. Při chybě 30-1 byly vytvořeny i 30-2, 30-3 a návrat. Kód potomka 7, kód celku 1. Vždy označena přesně vadná část. Bez chyby kód 0. |
| `check:ui` | 172/172, poté [U01–U32 32/32](evidence/rebuilt-ui.json) v novém bajtově shodném sestavení |
| U01–U32 přímo na ZIPu | [32/32 při zátěži](evidence/direct.json). [Izolovaný průchod](evidence/alone-full.json) vyhodnocen níže. |
| `check:interface` a původní očekávání | 147/147 a samostatně 150/150 |
| `check:final --offline` | Zatížený běh 16/17, druhý úplný běh 17/17, bez přeskočení. Uvnitř technický ZIP Collectoru 1.1.9 o otisku `04934af9c2d76114c8e0bc02dc88b5ae7af6a3de3b224d3d63932d2466fc96f3`. Toto není otisk UI. |

První `check:final` při souběhu několika sad skončil v části Analyzeru na `tests/redaction.mjs:278`. Test opakuje 60 000 znaků a pro každou podobu vyžaduje zpracování za méně než 1 500 ms. U opakovaného klíče vypršel limit. Celý test trval 2 211 ms, čas daného jednotlivého výrazu test nevypisuje. Z 234 testů této skupiny 233 prošlo. Navazující skupiny Analyzeru se kvůli `&&` již nespustily, ostatní projektové části ano. V druhém plném běhu se stejnou revizí, vstupy i limitní hodnotou proběhly všechny skupiny Analyzeru 234 + 120 + 279 + 243 + 137 + 436, celkem 1 449/1 449.

- V #15 je na aktuální revizi správně 1 366/1 366. Opakování 76 uložených stavů bez falešné shody či chyby, bez nové chyby, bez ztracené položky a bez pádu nástroje. Tyto počty nepřičítám k výskytům na živých stránkách.
- Ve starší referenci je ze 111 tvrzení 60 rozhodnutelných a 51 oprávněných zdržení. Pokrytí 56/60, přesnost 56/56. Zůstávají čtyři nedoložené případy, žádná nová ztráta. Původní matice s 24 omezeními je samostatná sada, uvedená v [kontrolách](CHECKS.md).
- Odezva se při souběhu na čtyřech CPU zásadně lišila od nezatížených běhů. V prvním porovnání měly zpracování 1 800 cen v tabulce verze 1.1.7 a 1.1.9 mediány 8 401 a 9 090 ms. Při opakování to bylo 634 a 624 ms. Pro 2 000 cen v kartách při opakování 909 a 923 ms, pro 2 000 rozsahů 620 a 632 ms a pro 500 rozdělených rozsahů 235 a 246 ms. Všechny očekávané hodnoty zachovány. Projekt zde srovnává se starším Collectorem 1.1.7.
- `tests/reference/performance.mjs` porovnává Analyzer s verzí 1.0.2 nad stejným vstupem, střídá pořadí. Při opakování byl u 200 položek rozsah tří mediánů 39–47 ms pro 1.0.2 a 63–82 ms pro 1.4.8. U 800 položek 139–207 proti 240–338 ms. Při posuzování rozdílu vůči třetímu kolu nelze zaměnit verzi 1.0.2 za 1.4.7.

## Skutečné skrytí a prodlevy

Přepočet [timing.py](timing.py) uchovává vedle výroků testu [počty vzorků, přechodů, mezistavů a prodlevy](evidence/timing.json). V intervalech U29 se měří stavy od pokynu po okamžik uvolnění zdroje, nikoli do pozdějšího přečtení výsledku. Vzorkuje se přes vykreslovací cyklus a změny v rozhraní. Vzorky proto nejsou výhradně snímky obrazovky. Každý běh zahrnuje dvě otevření přes Zobrazit a čtyři skutečné návraty, včetně výpadku. [Nezávislé měření skutečných přechodů](evidence/visibility.json) je zvlášť.

| Původní balíček | Intervaly U29 | Vzorky / minimum na interval | Skryto → viditelné | Výpadek se zachyceným stavem nejistoty | Stará shoda |
|---|---:|---:|---:|---:|---:|
| [10 souběžných sérií](evidence/repeat.json) | 60 | 2 174 / 31 | 40/40 | 10/10 | 0 |
| [Úplný přímý běh při zátěži](evidence/direct.json) | 6 | 207 / 32 | 4/4 | 1/1 | 0 |
| [Společný příkaz](evidence/navrat.json) | 6 | 478 / 57 | 4/4 | 1/1 | 0 |
| [Úplný přímý běh v klidu](evidence/alone-full.json) | 6 | 402 / 32 | 4/4 | 1/1 | 0 |
| [Tři klidné série a dva další U29](evidence/isolated.json) | 30 | 2 473 / 55 | 20/20 | 5/5 | 0 |
| [Samostatné příkazy](evidence/single.json) | 18 | 1 474 / 56 | 12/12 | 3/3 | 0 |
| **Celkem** | **126** | **7 208 / 31** | **84/84** | **21/21** | **0** |

U11, U19, U20, U21, U28, U29 a U30 pod zátěží celkem 70/70. Prodleva U19 po změně CSSOM 267–1 229 ms při limitu pod 5 000 ms. U20 při nedostupné stránce 91–395 ms při limitu pod 1 000 ms. U21 po konci platnosti 83–686 ms při požadavku nad 0 a pod 4 000 ms. V pěti z deseti měření U21 proběhl ještě jeden přípravný sken kvůli požadované rezervě nad 1 500 ms. Ve všech případech se měřila skutečná hranice. U01–U32 pod zátěží mělo U19 869, U20 195 a U21 324 ms, u U21 rovněž druhý přípravný sken. Bez neúspěšného startu uvnitř těchto běhů. Claude uváděl maxima 929 a 84 ms pro U19 a U21, zde byly prodlevy při souběhu vyšší, původní limity dodržené.

Izolované U01–U32 prošlo 32/32, prodlevy U19, U20 a U21 byly 705, 20 a 57 ms. Další tři společné série 21/21, dvě přidané U29 2/2. Po třech samostatných bězích každého U11, U19, U21, U29 prošlo všech 12, nejdelší U19 byla 956 ms a nejdelší U21 43 ms. V žádném z 21 přímo doložených běhů U29 nebylo málo vzorků, chybějící stav nejistoty ani starý závěr před odpovědí. Žádné selhání startu nebo opakované stisknutí ikony v přímo exportovaných U sériích. V tabulce záměrně není nový build ze sady UI, který vypisuje výsledek U29 bez jednotlivých intervalů.

**P3 · popis hranice U29.** V předání je uvedeno 30 vzorků. [Čekání](../../tests/ui/native.mjs#L593) cílí na více než 30, ale po uplynutí čekací doby [vyhodnocení](../../tests/ui/native.mjs#L607) odmítá jen 20 a méně stejně jako v předchozí revizi. Při splnění ostatních podmínek mohou tedy projít také intervaly s 21–29 vzorky. Odlišuji původní tvrdou mez a tvrzení v předání. Vlastní přepočet hlídá obě. Doporučuji společnou konstantu a zkoušku na obou stranách deklarované meze.


## Všechny pokusy s neočekávaným stavem

- První diagnostický start přímého Chromu pro U29 skončil 134 před načtením produktu. Vnější sandbox neumožnil zprovoznit pomocný proces SUID. Kontrolní start stejným příkazem mimo vnější sandbox s vlastní izolací Chromu proběhl s kódem 0. Tuto dvojici eviduji odděleně od interního počítadla startů v sadě.
- [K při zátěži](evidence/k.json) 24/25. K20 vyčerpal 15 sekund už při čekání na výchozí done/current a viděl loading/none. Test to označil PRODUCT a celý `follow.sh` byl neúspěšný. V tomto pokusu se nepodařilo změřit následné zmizení shody. [K v klidu](evidence/quiet-k.json) 25/25, po změně zmizel aktuální stav za 2, 3, 5 a 9 ms na malé stránce, za 2, 2, 4 a 9 ms na velké. [N při zátěži](evidence/n.json) i [N v klidu](evidence/quiet-n.json) 12/12.
- [První vlastní test čerstvosti](evidence/watch-initial.json) při zátěži v druhém scénáři Zobrazit po 35 s nedoložil stav old. Výstup ve druhém scénáři neobsahuje dokončenou časovou osu, přítomnost starého výroku z něj nelze určit. [Opakování v klidu](evidence/watch.json) 6/6 dokončeno. Obě otevření od skryté Plochy ukazují kontrolu před hodnocením. Výpadek po 2 844 ms zachycen jako unsure/unconfirmed a při 5 365 ms opět ready/current bez dalšího skenu. První časový limit `tests/redaction.mjs` se kromě úspěšného opakování celého projektu neprojevil ani ve třech samostatných bězích 12/12. Celý test opakování řetězců trval 868, 817 a 669 ms.
- [Původní návrat](evidence/return.json) a [opakování](evidence/return-quiet.json) obě se stavem visible místo hidden. Ve druhém měření má nevhodná simulace 72 a 69 vzorků starého textu. Zobrazit, opakované Zobrazit a timeout mají v obou bězích nula takových vzorků. Oba běhy zapsaly všech pět výsledků. `xvfb-run` při úklidu dočasného adresáře skončil 5, stejně jako u `again-access`. Toto neovlivňuje skutečné přechody v U29. Nulové kódy pro platný návrat posuzuji samostatně.
- `logic-pre` byla chyba vytvoření nového testovacího souboru v přípravě, ještě bez spuštění AXO. Po opravě pomocného testu proběhlo všech 96 vstupů. Nenulové výsledky `logic`, `multiple`, `access1`, `access2`, `access4`, `newprivacy` a pěti opakovaných skupin popisují [nové chyby](FINDINGS.md). Souhrnné kódy nepřičítám jako další selhání.
- Mezi nálezy a měřením zátěže je rozdíl. Překročení limitu je riziko při přetížení. Z jediného zatíženého běhu nelze určit, zda ho způsobila změna verze. Neúspěšný první pokus se v hodnocení dostupnosti neztrácí.

## Změna stylu bez zásahu do DOM

[Plný test](evidence/watch.json) a [dva páry měření v klidu](evidence/quiet.json) používají stejný zdroj se dvěma tarifkami a výměnou průhlednosti pravidlem stylopisu. Změnilo se viditelné číslo 537 → 591, serializované HTML zůstalo stejné. Prodleva je čas do prvního zachyceného stavu old, nikoli do dokončení dalšího skenu. Po obnově vždy 591 a možný rozpor s původní deklarací. Před skenem i s aktivní kontrolou jsem přes CDP měřil dobu zpracování úloh na zdrojové stránce ve zhruba desetisekundových oknech, nikoli celkovou spotřebu CPU počítače.

| Stránka | Tři prodlevy | Čas úloh bez hlídání | Čas úloh s hlídáním | Podíl s hlídáním |
|---|---|---|---|---|
| Základní | 794, 743, 778 ms | 1, 3, 2 ms | 42, 53, 24 ms | 0,24–0,53 % |
| Navíc 550 odstavců | 872, 742, 724 ms | 2, 2, 5 ms | 189, 211, 156 ms | 1,56–2,10 % |

Změna v [watch.js](../../src/inspector/watch.js) vychází z nejkratšího z pěti posledních měření. Tím se omezuje účinek jednorázově dlouhé kontroly. Dlouhodobé přetížení tím není vyloučeno. Při dvou současně viditelných oknech nelze spoléhat na signál návratu. Do další pravidelné kontroly se může změna projevit se zpožděním.
