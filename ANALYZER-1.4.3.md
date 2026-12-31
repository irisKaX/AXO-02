# Analyzer 1.4.3

Opravuje závažný nález z [opakované přejímky #23](https://github.com/irisKaX/AXO-02/issues/23) nad 1.4.2: podmínka ceny se stále mohla ztratit. Collector 1.1.7 je beze změny.

## Příčina

Verze 1.4.2 hledala podmínky v datech a na vlastním řádku odpovědi FAQ. **Karty se na ně neptala vůbec** a u FAQ nečetla věty vedle částky. Z nové sady 141 případů proto propadlo 87.

## Oprava

| Kde podmínka stojí | Příklad | 1.4.2 | 1.4.3 |
|---|---|---|---|
| Jen na kartě | štítek „Pouze pro držitele průkazu ISIC.“, data ji neuvádějí | Shoda nebo rozdíl | Neověřeno |
| Vedle částky ve FAQ | „Jiskra – 827 Kč měsíčně. Platí jen po zadání slevového kódu.“ | Shoda nebo rozdíl | Neověřeno |
| Na obou stranách stejná | karta i data „Pouze pro studenty“ | Srovná | Srovná |

- Karta se čte celá, i její sbalené části. Text v boxu jiné ceny patří té ceně.
- Ve FAQ se čtou věty ve stejném odstavci a samostatné odstavce těsně nad seznamem cen a pod ním, nejvýš k nejbližšímu nadpisu nebo otázce.
- Vysvětlení říká, na které straně podmínka chybí.
- Věta „Od 14. 7. cena nebude platit“ ve štítku už nedělá z dnešní ceny budoucí. Dárek zmíněný ve štítku už nedělá z ceny úsporu.

Nové je i nepovinné pole výstupu `scope.nextMoment`: nejbližší okamžik, kdy začne nebo skončí některé datum přečtené při analýze. Inspector podle něj ukončí aktuálnost výsledku.

## Ověření

- **Vlastní sada** [review23.mjs](tests/issue17/review23.mjs): 147 případů. 141 jsem zapsal před opravou (1.4.2 jich zvládla 54), 6 přibylo během ní. Očekávání se neměnila.
- **Cenová sada Codexu z #23** na stejných vstupech: 214 z 214, verze 1.4.2 měla 142. Sada z #19 zůstává na 254 z 258, zbylé čtyři jsou sporné případy `conflict`.
- **Živý web O₂:** nad 540 snímky 90 stránek zůstalo všech 342 shod s daty a 113 s FAQ. První podoba opravy jich 36 ztratila kvůli neškodným větám, třeba krokům objednávky.

## Co zůstává

- Přísnost je vyšší než dřív, týká se teď i textu karty. Neškodná věta o ceně s neznámým slovem povede k „neověřeno“.
- Podmínka bez slova o ceně nebo omezení, popsaná úplně jinak, může dál projít.
- Podmínka v jiné části stránky než v kartě nebo v odpovědi, třeba v patičce, se s cenou nespojuje.
