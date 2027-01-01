# Analyzer 1.4.7 · podmínka použití není cena ani úspora

Navazuje na [Analyzer 1.4.6](ANALYZER-1.4.6.md), vznikl ve třetím kole fáze 2 ([#29](https://github.com/irisKaX/AXO-02/issues/29)) podle [druhé přejímky #30](https://github.com/irisKaX/AXO-02/blob/dd4ca879bd6e095e6087101f86bd61d8f72163f2/reviews/issue30-round2/FINDINGS.md). Formát vstupu i výstupu se nemění, Collector je 1.1.8.

| | 1.4.6 | 1.4.7 |
|---|---|---|
| Cena s popiskem „platí jen s kupóny X a Y“ | hlavní cena zmizí | cena zůstane a porovná se |
| „…s kódem X7. Cena platí jen při odběru služeb za 410 Kč a 870 Kč.“ | 870 Kč jako další cena | jediná hlavní cena |
| Útrata „od“, „do“ a celé rozmezí na obou stranách | bez závěru | shoda nebo rozpor podle ceny |
| Nabídka v datech je, ale nejde přiřadit | „data žádnou nabídku neuvádějí“ | skutečný důvod |

**Konce vět** ([sentences.js](src/analyzer/sentences.js)). Karta, odpověď a data stránky měly každá své dělení vět. Tečka za číslicí se četla jako pořadové číslo, takže se věta s kódem slepila s další. Teď mají všechny jedno pravidlo.

**Text bez podmínek použití** ([thresholds.js](src/analyzer/thresholds.js)). Slovo „kupón“ nebo „sleva“ dělalo z ceny úsporu a „od“ z rozmezí útraty nejnižší cenu. Kdo určuje roli, období, daň nebo nejnižší cenu, čte teď text, ze kterého jsou podmínky použití vyjmuté. Podmínka sama se porovnává vcelku jinde. Skutečná úspora („ušetříte 120 Kč“) a hodnota kupónu zůstávají.

**Důvod** ([model.js](src/inspector/model.js), [visible.js](src/analyzer/visible.js)). Že nabídka chybí, se smí říct, jen když na stránce opravdu žádná není a data šla přečíst celá.

**Co navíc našly vlastní obměny.** Podmínka „při použití kupónu“ se četla jako cena za použití, dárkový poukaz jako dárek, „jen do 31. 12.“ jako neznámé omezení a datum v popisu nabídky měnilo kód na malá písmena. Žádný z těchto případů nedal falešný závěr, jen se ztratilo porovnání.

**Testy.** [tests/phase2/review30b.mjs](tests/phase2/review30b.mjs) a skripty druhé přejímky v [replay30.mjs](tests/phase2/replay30.mjs) (`--round 2`).

**Co zůstává bez závěru**
- Stejná podmínka jinými slovy nebo v jiném pořadí, když obsahuje víc kódů či čísel.
- Kód, který se liší jen velikostí písmen.
- Věkové rozpětí „od 18 do 26 let“ proti strukturovaným datům.
- Cena, jejíž celý popisek je jiná podmínka než kupón, útrata nebo datum („Cena platí jen pro 2. SIM kartu“), proti strukturovaným datům.
