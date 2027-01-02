# Analyzer 1.4.8 · podmínka se čte celá

Navazuje na [Analyzer 1.4.7](ANALYZER-1.4.7.md), vznikl ve čtvrtém kole fáze 2 ([#29](https://github.com/irisKaX/AXO-02/issues/29)) podle [třetí přejímky #30](https://github.com/irisKaX/AXO-02/blob/c5da6db07d6953cd4287a7ec7dbc4f0658d89db8/reviews/issue30-round3/FINDINGS.md). Formát vstupu i výstupu se nemění, Collector je 1.1.9.

| | 1.4.7 | 1.4.8 |
|---|---|---|
| „…při odběru dvou služeb (za 415 Kč a 885 Kč)“, „…za tyto částky: 415 Kč a 885 Kč“ | 885 Kč jako další cena | jediná hlavní cena, porovná se |
| „…za 415 Kč + 885 Kč“, rozmezí s „bez DPH“ u obou mezí | bez závěru | shoda nebo rozpor podle ceny |
| Podmínka pokračuje v HTML odrážkách a v odpovědi je jiná částka | mohla vyjít shoda | bez závěru, obě podmínky v důvodu |
| Částka podmínky „bez DPH“ proti „včetně DPH“ nebo proti eurům | shoda | bez závěru |
| Druhá strana uvádí jinou podmínku | „odpověď ji neuvádí“ | „odpověď uvádí jinou“ a její znění |

**Podmínka je jeden celek** ([thresholds.js](src/analyzer/thresholds.js)). Dřív se každá částka posuzovala podle konce textu před ní, takže záleželo na tom, čím jsou částky spojené. Teď věta, která nabídku omezuje, zůstává podmínkou od uvození do konce. Ukončí ji jen slova, která přecházejí k ceně, úspoře nebo jiné platbě („jinak zaplatíte“, „aktivace vyjde na“). Částka hned za dvojtečkou nebo čárkou zůstává cenou, pokud nejde o ohlášený výčet.

**Seznam v HTML** ([condition-lists.js](src/analyzer/condition-lists.js)). Uvozující řádek a jeho odrážky se čtou jako jedna podmínka na kartě i v odpovědi. Týká se to i řádků oddělených `<br>`.

**Tři různé důvody** ([same-condition.js](src/analyzer/same-condition.js)). Zdroj podmínku neuvádí, uvádí jinou, nebo ji uvádí také, ale AXO ji nedokázalo ke stejné ceně přiřadit. Přehled i detail vycházejí ze stejného nálezu.

**Co navíc našly vlastní obměny.** Shodu při jiných odrážkách, jiné dani a jiné měně podmínky dávala i verze 1.4.7. Byly to falešné shody, ne jen ztracená porovnání.

**Testy.** [tests/phase2/review30c.mjs](tests/phase2/review30c.mjs) a skripty třetí přejímky v [replay30.mjs](tests/phase2/replay30.mjs) (`--round 3`).

**Co zůstává bez závěru**
- Stejná podmínka jinými slovy nebo v jiném pořadí, když obsahuje víc kódů či čísel.
- Podmínka, za kterou v odpovědi hned následuje cena jiné varianty („Bez televize 885 Kč“).
- Částky oddělené lomítkem proti stejným částkám spojeným „a“.
- Kód, který se liší jen velikostí písmen, a věkové rozpětí „od 18 do 26 let“ proti strukturovaným datům.
- Cena, jejíž celý popisek je jiná podmínka než kupón, útrata nebo datum, proti strukturovaným datům.
