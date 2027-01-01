# Analyzer 1.4.4

Opravuje dva nálezy z [přejímky #25](https://github.com/irisKaX/AXO-02/issues/25) nad 1.4.3. Collector 1.1.7 je beze změny.

## Různé podmínky se braly jako stejné

Podmínka karty a podmínka druhé strany se porovnávaly jako množina slov zkrácených na šest znaků, bez krátkých a obvyklých slov. „Do 26 let“ tak bylo totéž co „od 26 let“ a kód PRAMENJARO totéž co PRAMENZIMA.

Nově se porovnává **celá podmínka na obou stranách** ([same-condition.js](src/analyzer/same-condition.js)). Vynechá se jen krátký seznam slov bez významu pro podmínku („cena platí“, „pouze“, „pro“) a název nabídky.

| Co musí souhlasit | Příklad, který už neprojde jako stejný |
|---|---|
| Směr a hodnota hranice, jednotka | do 26 let / od 26 let, na 12 měsíců / na 12 let |
| Přesný kód | AB / CD, CENA / AKCE |
| Spojka a zápor | studenti a senioři / studenti nebo senioři, s inkasem / bez inkasa |
| Celá slova, liší se jen koncovkou | zaměstnanci / zaměstnavatelé, koupě tarifu / koupě zařízení |
| Všechny podmínky, ne jen první | ISIC / ISIC a inkaso |

Když se shoda nepozná, cena zůstane neověřená. Viditelná částka se nemění.

## Konec platnosti přesně v okamžiku sběru

Když `validThrough` připadl přesně na čas sběru, `scope.nextMoment` byl `null` a výsledek by zůstal aktuální. Teď vrací okamžik o 1 ms později.

## Ověření

- **Vlastní sada** [review25.mjs](tests/issue17/review25.mjs). První podobu se 150 zkouškami jsem zapsal před opravou a verze 1.4.3 jich zvládla 91. Dvě z nich (stejná podmínka „při útratě nad 1 500 Kč“ na obou stranách) čekaly srovnání, ale propadají i po opravě. Převedl jsem je na popsané omezení níže.
- **Cenová sada Codexu z #25** na stejných vstupech: 432 ze 432.
- **Živý web O₂:** nad 540 uloženými snímky zůstalo všech 342 shod s daty a 113 s FAQ.

## Co zůstává

- Stejná podmínka řečená jinými slovy („mladší 26 let“ a „do 26 let“) vede k „neověřeno“.
- Částku uvnitř podmínky na kartě („při útratě nad 1 500 Kč“) čte Analyzer jako další cenu, proto nabídka zůstane neověřená.
- Omezení z [1.4.3](ANALYZER-1.4.3.md) platí dál.
