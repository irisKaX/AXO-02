# AXO Collector 1.1.4 · kandidát pro nezávislé review

[Zadání](https://github.com/irisKaX/AXO-02/issues/8) · [Nálezy A–F](https://github.com/irisKaX/AXO-02/issues/2#issuecomment-8182232014) · [Testovací ZIP](AXO-1.1.4.zip)

Základ větve je `45f025125c061d5dd826544187ee02f8784afd77`. Samostatný [commit s reprodukcemi](https://github.com/irisKaX/AXO-02/commit/3b4cf6a2949f86366d2ec0ebc7597bc93b73a7d3) ponechal produkční kód 1.1.3. Autor oprav je zároveň autorem review 1.1.3, konečné převzetí proto patří jinému kontrolorovi.

## Kritická analýza 1.1.3

### Cesta údaje

1. `dom.js` projde DOM, vyloučí formuláře a soukromé části a pro uzly připraví veřejnou podobu textu.
2. Z ní čtou `markup.js` (texty, FAQ, microdata) a `prices.js` (částky, rozsahy, nabídky). Nadřazené prvky přebírají text potomků jako agregáty.
3. `privacy.js` při závěrečném `seal` znovu posoudí každý hotový řetězec. `index.js` data zabalí.

### Kde se podoby rozcházely

O tomtéž odstavci se rozhodovalo pětkrát, pokaždé nad jiným textem: nad jednotlivým textovým uzlem, nad souvislým během prvků, nad textem složeným prohlížečem, nad dvojicí buněk či bloků a nad výsledným řetězcem. Lišily se hranicemi uzlů, odsazením ve zdroji a zalomením `<br>`.

- **Proč zůstal zakrytý údaj jinde.** `Heslo: modrá <strong>velryba</strong>` znal jako dvojici jen celek. Potomek `<strong>` viděl samotné slovo „velryba“ bez popisku a uložil ho jako vlastní záznam. Závěrečný `seal` už nemá z čeho poznat, že šlo o část hesla.
- **Proč jedna oprava rozbila jinou.** Pravidla byla obecná, ale platila jen v jedné vrstvě. „Silný popisek zakryje vše za sebou“ opravilo víceslovná hesla a zakrylo počty tokenů i odpovědi FAQ. „Číslo za měnou je cena“ zachránilo ceny a pustilo telefon za cenou. „Podnadpis není jméno“ odstranilo falešné produkty a smazalo jména nabídek pod společným nadpisem.
- **Proč to testy nezachytily.** Hlídaly přesné znění příkladů, nikoli to, že rozdělení stejného textu do jiných značek nesmí změnit rozhodnutí.

### Zvolená změna

Rozhoduje se jednou nad odstavcem tak, jak ho čte člověk, a výsledek se promítne zpět do uzlů. Bodové opravy jednotlivých vrstev by ponechaly stejný zdroj regresí.

| Pravidlo | Místo |
|---|---|
| Jediná klasifikace popisku a hodnoty pro text, tabulky, seznamy, adresy i JSON-LD | [labels.js](src/collector/labels.js) |
| Rozsahy citlivých údajů nad textem se sjednocenými mezerami a mapou zpět na zdroj | [privacy.js](src/collector/privacy.js) |
| Složení odstavce, dvojice popisku a hodnoty napříč bloky, promítnutí do uzlů | [dom.js](src/collector/dom.js) |
| Rozsahy cen a jména nabídek podle struktury skupiny | [prices.js](src/collector/prices.js) |

Formát výstupu, rozhraní, `analyze.js`, `http.js`, `worker.js` a oprávnění jsou beze změny. Manifest mění jen verzi.

## Nálezy A–F

Sloupec 1.1.3 uvádí počet selhání konečné sady nad nezměněným skriptem 1.1.3. Jde o jednotlivé varianty, ne o počet samostatných chyb. V 1.1.4 selhání není žádné.

| Nález | 1.1.3 | Příčina | Pravidlo 1.1.4 | Opačná kontrola |
|---|---|---|---|---|
| A · část hesla v potomkovi | 319 | Dvojici znal jen celek. | Rozsah hodnoty se promítne do všech uzlů, agregátů, odkazů i tlačítek uvnitř. | Sousední odstavec, záložky, menu a dlaždice vedle sebe zůstanou. |
| B · tokeny a jednotky | 173 | Popisek se posuzoval bez podoby hodnoty. | Přístupový údaj se skryje, doložené množství nebo cena jednotky zůstane. | `card[number]`, API klíč a číselné heslo zůstanou skryté. |
| C · veřejné odpovědi | 160 | Téma otázky se bralo jako popisek hesla. | Vysvětlující text zůstane, skutečná hodnota uvnitř odpovědi se skryje. | Víceslovné heslo v odpovědi, tabulce i seznamu. |
| D · jména nabídek | 146 | Každý podnadpis ztratil jméno. | Podnadpis pojmenuje nabídku jen ve skupině se sourozencem a bez vlastní ceny rodiče. | Platba, doručení a poplatky jméno nedostanou. |
| E · telefon za cenou | 158 | Číslo za měnou se vždy četlo jako cena. | Částka končí svou měnou, zbytek se posuzuje jako kontakt. | Dvě ceny za sebou a tisíce v částce zůstanou. |
| F · zalomené rozsahy | 449 | Rozsah se hledal v textu se zdrojovým odsazením. | Rozsah se hledá v textu, jak ho vidí čtenář. | Sestupný, neúplný a nezávislý zápis se nespojí. |

Dalších 48 selhání připadá na společný snímek (2), dvojice nálezů (31) a náhodné členění značkami (15).

**Trvalá prevence** je v [boundaries.py](tests/boundaries.py): `test_markup_never_changes_the_decision` náhodně rozdělí stejný text do značek, komentářů a odsazených řádků a vyžaduje stejné rozhodnutí. Během vývoje odhalila vlastní nový únik 1.1.4, telefon s odsazeným zalomením, který původní příklady neobsahovaly.

**Únik nalezený až při závěrečné kontrole.** `Heslo: modrá <button>velryba</button>` unikalo v 1.1.3 i v prvním sestavení 1.1.4, protože tlačítko má výchozí `inline-block` a bralo se jako konec odstavce. Nyní se tlačítko nebo řádkový box čte jako slovo, pokud vedle něj stojí text nebo fráze. Přibyly tři testy a oba prvky jsou i v náhodném členění.

Mimo stálou sadu prošlo na konečném sestavení dalších 8 000 náhodných variant ve čtyřech semínkách.

Po prvním commitu přibyl uvedený invariant a testy řádkových boxů a `test_c_split_answers` přijímá i odpověď uloženou po částech v `dd`, pokud je úplná.

## Změny výstupu proti 1.1.3

- Zmizí samostatná horní mez u zalomeného rozsahu. Rozsah s pomlčkou nebo `<br>` rozdělený značkami je jeden zdroj s `amount` a `endAmount`.
- Dvě stejné částky rozdělené značkami v jednom odstavci dají dva zdroje, dříve jeden.
- Nabídky pod společným nadpisem mají `offer.name` a užší `cardId`. První nabídka za nadpisem skupiny má kontext.
- Nadpisy o platbě a doručení na stejné úrovni jako produkt ztratí `offer.name`. Kontext zůstane a `nameStatus` je `unknown`.
- Vrátí se veřejné texty a ceny o tokenech, heslech a kódech. Prvek ležící celý uvnitř hesla se do výstupu nedostane, včetně odkazu.
- V zakrytém odstavci se zdrojové odsazení sjednotí na jednu mezeru.

## Ověření

Debian, Node 22.24.0, Python 3.13.18, Playwright 1.63.0, Chrome for Testing 159.0.8154.112.

| Druh | Kontrola | Výsledek |
|---|---|---|
| Simulace | `npm test` | PASS, Node 31/31, sestavený Collector 40/40 |
| Simulace | `npm run check:collector -- --zip` | PASS 40/40 nad skriptem ze ZIPu včetně A–F, shoda 9/9 souborů |
| Simulace | collector, security, dom, prices, images, live_guard, run, context, benchmark | PASS. Původních 13 smluvních testů (šest oprav 1.1.3) beze změny očekávání. `run` prošel všech pět panelů. |
| Matice review | 16 kombinací značek × 5 zápisů, 27 telefonů × 6 zápisů ceny, 588 rozsahů, 144 uspořádání nabídek | PASS |
| Živý web | 15 stránek www.o2.cz × 2 šířky, obě verze nad stejným DOM, celý normalizovaný snímek včetně odkazů | 29/30 shodných. Oneplay Sport 1048 px se lišil animací stránky. Ve stejných skupinách se liší i dva běhy samotné 1.1.3, po ustálení je shodný v obou pořadích. |
| Živý web | `live.py`, 4 stránky × 2 velikosti | PASS s limitem prodlouženým z 25 na 100 s kvůli pomalé síti. Test v repozitáři je beze změny. |
| Analyzer | Referenční sada, Collector 1.1.3 → 1.1.4 | Analyzer 1.0.3 (`a2f646f`): 76 offline a 116 živých běhů. Analyzer 1.0.2: 76 offline běhů, živě 116 jen na sestavení před poslední opravou. Všude 0 nových chyb, 0 ztrát, 0 oprav. Verze se vydávala za přijímanou. Ochranu údajů sada neposuzuje. |
| Skutečný Chrome | ZIP v Chrome 159 bez okna, skutečný worker, akce spuštěná ladicím protokolem | PASS na syntetické stránce (pět panelů, žádný testovací údaj) i na /osobni/oneplay/hbo-a-max. Oprávnění jen `activeTab` a `scripting`. |

### Výkon

Deset střídavých měření zabalených verzí po jednom zahřátí, medián a mezikvartilové rozpětí v ms.

| Případ | 1.1.3 | 1.1.4 |
|---|---|---|
| Tabulka 900 × 4 | 364,8 (352,4–423,4) | 380,4 (349,2–477,6) |
| 1 000 karet | 460,3 (434,8–522,1) | 479,9 (463,3–578,9) |
| 2 000 rozsahů v odstavci | 571,8 (482,0–655,6) | 536,4 (486,3–671,3) |
| 500 rozsahů dělených značkami | 181,2 (170,4–217,4) | 150,2 (128,0–165,0) |

U tabulky a karet je medián 1.1.4 o 4 % vyšší, u dvou předchozích měření o 2 až 11 %. Rozpětí se překrývají, malé zpomalení je ale pravděpodobné. Všechny ceny, vazby a odkazy na zdroje byly v každém běhu úplné.

## Omezení

- Neskryje se heslo ve volné větě („Heslo je X“, „Heslo - X“), neoznačené tajemství ani telefon rozdělený do samostatných bloků. Heslo formulované jako pokyn může projít jako vysvětlení. Snímky nejsou anonymní.
- Opačně se může zakrýt jednoslovná veřejná odpověď pod samotným popiskem „Heslo“, sousední blok začínající malým písmenem a hodnota `filter[key]` nebo `filter[code]`.
- Popisek veřejného tlačítka hned za heslem ve stejné větě, například „Kopírovat“, se může zakrýt spolu s heslem.
- Číslo rozdělené mezi dva sousední prvky je nejednoznačné.
- „200 až 400 Kč“ a „mezi 200 a 400 Kč“ jsou samostatné rozšíření rozsahu, 1.1.4 je neřeší.

**NEOVĚŘENO**

- Soukromý archiv HBO Max: čtyři vstupní soubory nejsou dostupné. Nedoloženo zůstává 14 cen na čtyřech kartách a matice FAQ × šířka × DPR.
- Fyzické kliknutí na ikonu a dialog volitelného oprávnění: prostředí nemá displej.
- Skutečné HTTP kontroly z rozšíření: závisejí na dialogu oprávnění. Kód je bajtově shodný s 1.1.3 a simulace prošla.
- `run.py --native`: Chrome vrací `Extensions.triggerAction: Method not allowed`. Skutečný běh výše použil vlastní pomocný skript mimo repozitář.

## Balíček

SHA-256 `AXO-1.1.4.zip` je `e05acd905913aab823f5466bda25b4d5b96db3fb2468ba1af82965b1a5d42c76`. Čistý klon s instalací podle lockfilu vytvořil bajtově stejný ZIP.
