# Testovací sestavení jádra 1.2.4-test.1

Rozšíření pro Chrome s Collectorem 1.1.7, Analyzerem [1.4.4](ANALYZER-1.4.4.md) a [datovým rozhraním 1.0](interface/README.md). Místo UI má jen prostý technický výstup. Nic neposílá mimo prohlížeč a žádá jen o `activeTab` a `scripting`.

Starší sestavení 1.2.0 až 1.2.3 zůstávají v repozitáři jen kvůli přejímkám. Mají známé chyby, nepoužívejte je.

Verze 1.2.4 opravuje nálezy #25 ve společném jádru: různé podmínky ceny považované za stejné, výměnu ceny úpravou pravidel stylů, ruční kontrolu, která skončila dřív než odpověď stránky, a konec platnosti přesně v okamžiku sběru.

Verze 1.2.3 opravila nálezy #23 ve společném jádru: ztracené podmínky ceny, změnu viditelnosti ceny beze změny textu a platnost, která uplyne při otevřeném panelu.

Verze 1.2.2 opravila zbylé nálezy #19: hlídání všech vstupů sběru (S1), okamžitý konec aktuálnosti po změně (S2), opožděné potvrzení po odebrání oprávnění (S3), kontrolu vazeb mezi částmi výsledku (I1) a technický výpis ceny se dvěma zdroji (UI1).

Distribuované rozšíření v `extension/` a `AXO-1.1.7.zip` zůstává beze změny. Obě lze mít v Chromu vedle sebe.

## Instalace

1. Stáhněte `AXO-1.2.4-test.1.zip` a rozbalte ho do nové složky. Součet SHA-256 je v souboru `AXO-1.2.4-test.1.zip.sha256`.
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
- **Stáří výsledku:** aktuální je až po potvrzení ze stránky. Při každé změně, která se může týkat obsahu, hned přestane být aktuální (`CHECKING`) a kontrola pak rozhodne, zda se vrátí, nebo zastará. Změna obsahu, adresy nebo šířky ho označí jako zastaralý, nový dokument nebo zavření karty data odstraní. Panel se navíc stránky ptá pravidelně, asi jednou za sekundu, protože úprava pravidel stylů skriptem nezanechá v dokumentu stopu. Zastaralý výsledek se sám aktuálním nestane.
- **Vypnutý service worker** nevadí, stav drží otevřená karta s výsledkem.

## Výkon a paměť

Dosavadní panel 1.1.7 a nové jádro vedle sebe, šest vstupů a podmínky z #16, stejný stroj, 31. 12. 2026. Mediány v ms, deset obnov.

| Vstup | Kliknutí → výsledek | Obnova → data | Obnova → potvrzeno aktuální | Paměť panelu po 10 a 20 obnovách (KiB) |
|---|---:|---:|---:|---:|
| Alfa (jednoduchá) | 133 → 249 | 14 → 18 | 21 | 6 387, 6 406 |
| Sigma (90 karet) | 500 → 892 | 295 → 535 | 580 | 8 281, 8 301 |
| Oneplay | 1 020 → 1 279 | 842 → 919 | 969 | 9 319, 9 391 |
| Mobilní tarify | 850 → 1 104 | 594 → 693 | 736 | 8 327, 8 392 |
| Office 365 | 1 018 → 1 098 | 695 → 760 | 802 | 7 324, 7 366 |
| Smart TV | 930 → 1 075 | 703 → 745 | 784 | 7 221, 7 263 |

Šipka vede od 1.1.7 k novému jádru. Měřeno na sestavení 1.2.3-test.1 s Analyzerem 1.4.3. Stroj byl při tomto měření pomalejší než dřív, srovnávejte jen staré a nové jádro v téže tabulce.

- **Kde se čas bere:** většinu tvoří sběr, který je stejný. Rozdíl dělá nový Analyzer, který porovnává ceny důkladněji než původní `analyze.js`, příprava dat pro UI a vykreslení technického výstupu. U Sigmy je cen nejvíc, proto je tam rozdíl největší.
- **Paměť:** nové jádro drží data všech oblastí, proto začíná výš. Dalších deset obnov přidá nejvýš 72 KiB, počet uzlů a posluchačů neroste.
- **Hlídání stránky:** jeden pohled stojí na skutečných stránkách obvykle 26 až 39 ms (nejvýš 55), protože nově posuzuje i viditelnost cen. Změna se v panelu projevila za 3 až 40 ms. Od verze 1.2.4 se takový pohled opakuje asi jednou za sekundu, na náročné stránce po pětadvacetinásobku své délky, tedy nejvýš zhruba 4 % času. To je odhad z uvedených časů, tabulku jsem znovu neměřil.
- **Proti #16:** tamní časy (medián obnovy 407 až 505 ms) vznikly na jiném stroji. Porovnávat jde jen sloupce téhle tabulky.

[Všechna měření](tests/issue17/results/perf.json)

## Omezení

- Konec aktuálnosti spustí každé datum, které Analyzer přečetl, i když se týká jiné nabídky. Obnova výsledek hned vrátí.
- Zavřené shadow DOM, vnitřek iframe ani obsah kreslený do canvasu se nesledují.
- Změna jen vzhledu (barva, pozadí ze stylů) se za změnu obsahu nepovažuje. U cen se pozná přeškrtnutí, zprůhlednění, překrytí i oříznutí. Rozhodují o tom stejná pravidla jako při sběru. Úpravu pravidel stylů skriptem odhalí až pravidelná kontrola, obvykle do 1 až 2 sekund. Když je panel na pozadí, Chrome ho zpomaluje a může to trvat i minutu. Po návratu je výsledek `CHECKING`, dokud stránka neodpoví.
- Ignoruje se jen doložený odpočet: prvek s rolí `timer` nebo třídou `countdown` či `odpocet`, anebo čas s vteřinami, který stojí sám nebo za slovem „zbývá“. Jiný odpočet výsledek označí jako zastaralý.
- Rozhodnutí po změně přijde nejdřív po 100 ms, na náročné stránce až po dvacetinásobku doby jedné kontroly. Do té doby je výsledek `unconfirmed`, ne `current`. Na stránce, která se mění bez přestání, se proto stavy mohou střídat.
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
