# Analyzer 1.4.6 · celý kód kupónu a částky podmínky v popisku ceny

Navazuje na [Analyzer 1.4.5](ANALYZER-1.4.5.md), vznikl v druhém kole fáze 2 ([#29](https://github.com/irisKaX/AXO-02/issues/29)) podle [přejímky #30](https://github.com/irisKaX/AXO-02/blob/016a732823bb37d891da1cc08bb782844b8137c8/reviews/issue30/FINDINGS.md). Formát vstupu i výstupu se nemění, Collector zůstává 1.1.7.

| | 1.4.5 | 1.4.6 |
|---|---|---|
| NORD-21-76 na kartě, NORD-76-21 v datech nebo FAQ | shoda nebo rozpor | bez závěru |
| VLNA-29 a VLNA_29, LETO-PLUS a PLUS-LETO | shoda nebo rozpor | bez závěru |
| Stejný kód, jiná cena | rozpor | rozpor |
| Cena 583 Kč, v popisku „…při odběru služeb za 300 Kč a 900 Kč“ | 900 Kč jako další aktuální cena | jediná cena 583 Kč, porovná se |

**Kupóny** ([same-condition.js](src/analyzer/same-condition.js)). Věta se dřív rozdělila na slova bez spojovníků a podtržítek a stejná slova se směla spárovat v libovolném pořadí. Kód se teď vyjme celý ještě před dělením na slova, se všemi znaky, pořadím i velikostí písmen. Dvě částky nebo dva kódy v jedné větě se porovnávají podle místa, prostý výčet spojený „a“ se čte stejně z obou stran. Uříznutý nebo skrytý kód shodu nedá.

**Částky v podmínce** ([thresholds.js](src/analyzer/thresholds.js)). Pravidlo vynechávalo vše, co leží v cenovém boxu. Roli teď určuje místo částky ve větě, box ne. Dva odstavce popisku, které Collector slepí, se čtou podle textu stránky, takže se neztratí porovnání.

**Testy.** [tests/phase2/review30.mjs](tests/phase2/review30.mjs) a skripty přejímky #30 v [replay30.mjs](tests/phase2/replay30.mjs).

**Co zůstává bez závěru**
- Stejná podmínka jinými slovy nebo v jiném pořadí, když obsahuje víc kódů či čísel.
- Kód, který se liší jen velikostí písmen. Jestli na ní záleží, stránka neříká.
- Věkové rozpětí „od 18 do 26 let“ proti strukturovaným datům.
