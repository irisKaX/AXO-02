# Analyzer 1.4.2

Opravuje dva závažné nálezy z [nezávislé přejímky #19](https://github.com/irisKaX/AXO-02/issues/19#issuecomment-8251072694) nad 1.4.1. Výstup zůstává 1.0, UI se nic nemění. Collector 1.1.7 je beze změny.

## Příčina

1.4.1 hledala podmínky podle seznamu známých slov. Co na seznamu nebylo, přešla mlčky a cenu srovnala jako obecnou. Ze 14 dalších formulací podmínky, které jsem k nálezu přidal před opravou, propadlo všech 14. Doplnit seznam by proto chybu jen odsunulo.

## Oprava

Pravidlo je teď opačné: **věta o ceně platí za přečtenou, jen když Analyzer zná každé její slovo.** Jinak ji bere jako nepřečtenou podmínku a cenu označí za neověřenou, pokud stejnou podmínku neuvádí i karta.

| Nález | Příklad | 1.4.1 | 1.4.2 |
|---|---|---|---|
| A1, podmínka v datech i ve FAQ | „Platí jen po zadání slevového kódu.“ | Shoda nebo rozdíl | Neověřeno |
| A2, popřená platnost | „Od 14. 7. 2027 nebude tato cena platná.“ | Shoda nebo rozdíl | Neověřeno |

Pravidlo platí pro popis nabídky, část názvu za pomlčkou, text za částkou ve FAQ a nadpis nad cenami. Je v `src/analyzer/restrictions.js`.

## Ověření

- **Nová sada** [review19.mjs](tests/issue17/review19.mjs), 67 případů: první část zapsaná a odeslaná před opravou (0f1e461), druhá po ní, před svým prvním spuštěním. Druhá část našla ještě pět chyb, hlavně podmínky v názvu nabídky, ty jsou opravené také. Jeden případ jsem změnil, protože odporoval záměrnému pravidlu z verze 1.0, je to v souboru okomentované.
- **Cenová sada z #19** na stejných vstupech: správně 254 z 258, 1.4.1 měla 230.
- **Dřívější sady** #14, #15 a #17 i všechny starší testy prošly beze změny očekávání. První podoba opravy byla příliš přísná na názvy nabídek a 14 starších testů neprošlo, upravil jsem pravidlo, ne testy.
- **Živý web O₂:** nad 540 snímky 90 stránek se neztratila žádná shoda, 342 s daty a 113 s FAQ.

## Co zůstává

- **Čtyři výsledky sady #19** (`conflict`) se liší dál. Data uvádějí dva různé začátky platnosti, 14. 7. v 9:17 a ve 13:43. Den poté nabídka platí podle obou, proto ji Analyzer srovná. Sada čeká neověřeno. Rozhodnutí nechávám na review.
- **Cena přísnosti:** nová neškodná formulace na webu O₂ povede k „neověřeno“, dokud se její slova nedoplní do slovníku. Falešná shoda by byla horší.
- **Věta bez slova o ceně nebo omezení** se za podmínku nepovažuje. Podmínka popsaná úplně jinak tak může dál projít.
