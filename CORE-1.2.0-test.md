# Testovací sestavení jádra 1.2.1-test.1

Rozšíření pro Chrome s Collectorem 1.1.7, Analyzerem [1.4.2](ANALYZER-1.4.2.md) a [datovým rozhraním 1.0](interface/README.md). Místo UI má jen prostý technický výstup. Nic neposílá mimo prohlížeč a žádá jen o `activeTab` a `scripting`.

Předchozí `AXO-1.2.0-test.1.zip` zůstává v repozitáři jen kvůli přejímce #19. Obsahuje Analyzer 1.4.1 se dvěma známými chybami, nepoužívejte ho.

Distribuované rozšíření v `extension/` a `AXO-1.1.7.zip` zůstává beze změny. Obě lze mít v Chromu vedle sebe.

## Instalace

1. Stáhněte `AXO-1.2.1-test.1.zip` a rozbalte ho do nové složky. Součet SHA-256 je v souboru `AXO-1.2.1-test.1.zip.sha256`.
2. V Chromu 116 nebo novějším otevřete `chrome://extensions` a zapněte **Režim pro vývojáře**.
3. Zvolte **Načíst rozbalené** a vyberte rozbalenou složku.

## Rychlá kontrola

1. Otevřete https://www.o2.cz/osobni/oneplay, posuňte stránku dolů a klikněte na ikonu „AXO (testovací jádro)“. Otevře se karta se stavem `done / current` a seznamem cen. U Oneplay Komfort je na stránce 199.
2. Přepněte Oblast a Stav nálezu. `requestId` se nezmění, nic se nesbírá znovu.
3. Zdrojovou stránku znovu načtěte. Výsledek zmizí a zobrazí se „Ve zdrojové kartě je už jiná stránka.“ Tlačítko **Obnovit** ho získá znovu.
4. Zdrojovou kartu zavřete. Stav bude `unavailable / none`.

## Jak to funguje

```
ikona → worker.js otevře index.html#<karta>
      → inspector.js vloží do karty watch.js a collect.js
      → Analyzer → model rozhraní → jeden stav pro UI
      → watch.js hlídá stránku a hlásí jen názvy změněných oblastí
```

- **Jedna cesta:** původní `analyze.js` ani ukázková data v sestavení nejsou, hlídá to balicí skript.
- **Stáří výsledku:** aktuální je až po potvrzení ze stránky. Změna obsahu, adresy nebo šířky ho označí jako zastaralý, nový dokument nebo zavření karty data odstraní. Zastaralý výsledek se sám aktuálním nestane.
- **Vypnutý service worker** nevadí, stav drží otevřená karta s výsledkem.

## Výkon a paměť

Dosavadní panel 1.1.7 a nové jádro vedle sebe, šest vstupů a podmínky z #16, stejný stroj, 30. 12. 2026. Mediány v ms, deset obnov.

| Vstup | Kliknutí → výsledek | Obnova → data | Obnova → potvrzeno aktuální | Paměť panelu po 10 a 20 obnovách (KiB) |
|---|---:|---:|---:|---:|
| Alfa (jednoduchá) | 138 → 225 | 14 → 21 | 25 | 4 916, 4 934 |
| Sigma (90 karet) | 488 → 726 | 313 → 458 | 506 | 7 227, 7 289 |
| Oneplay | 882 → 1 139 | 678 → 810 | 836 | 8 136, 8 220 |
| Mobilní tarify | 815 → 953 | 635 → 633 | 646 | 7 254, 7 352 |
| Office 365 | 831 → 1 018 | 628 → 711 | 726 | 6 601, 6 637 |
| Smart TV | 893 → 1 326 | 738 → 816 | 831 | 6 386, 6 434 |

Šipka vede od 1.1.7 k novému jádru. Měřeno na sestavení 1.2.0-test.1 s Analyzerem 1.4.1.

- **Kde se čas bere:** většinu tvoří sběr, který je stejný. Rozdíl dělá Analyzer 1.4.1, který porovnává ceny důkladněji než původní `analyze.js`, příprava dat pro UI a vykreslení technického výstupu. U Sigmy je cen nejvíc, proto je tam rozdíl největší.
- **Paměť:** nové jádro drží data všech oblastí, proto začíná výš. Dalších deset obnov přidá nejvýš 98 KiB, počet uzlů a posluchačů neroste.
- **Hlídání stránky:** jeden pohled stojí 1 až 8 ms, změna se v panelu projevila za 4 až 24 ms.
- **Proti #16:** tamní časy (medián obnovy 407 až 505 ms) vznikly na jiném stroji. Porovnávat jde jen sloupce téhle tabulky.

[Všechna měření](tests/issue17/results/perf.json)

## Omezení

- Zavřené shadow DOM, vnitřek iframe ani obsah kreslený do canvasu se nesledují.
- Změna jen vzhledu (barva, pozadí ze stylů) se za změnu obsahu nepovažuje. Přeškrtnutí ceny stylem se pozná.
- Běžící čas ve tvaru 12:41:07 se ignoruje. Odpočet zapsaný jinak výsledek označí jako zastaralý.
- Na náročné stránce se změna pozná nejpozději po dvacetinásobku doby jedné kontroly.
- Po přechodu karty na jiný web je pro obnovu potřeba znovu kliknout na ikonu.

## Příkazy

`python` a Chromium musí být v PATH.

```
npm ci
npm run build:core        # sestaví extension-core/
npm run package:core      # vytvoří ZIP a součet
npm run check:core        # sestavení, rozhraní, relace a oba běhy v Chromu
node tests/native/core.mjs --only K90 https://www.o2.cz/osobni/oneplay
npm run check:final -- --offline --out /tmp/axo
node tests/issue17/perf.mjs --out /tmp/perf.json
```

## Návrat zpět

- **V Chromu:** na `chrome://extensions` testovací rozšíření odeberte. Původní AXO 1.1.7 běží dál.
- **Ve zdrojích:** PR není sloučený, stačí ho zavřít. Po sloučení stačí vrátit slučovací commit (`git revert -m 1 <commit>`). Složky `extension/` a soubor `AXO-1.1.7.zip` změna neobsahuje, distribuované rozšíření se nemusí obnovovat.
