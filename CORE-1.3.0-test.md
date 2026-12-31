# Testovací sestavení jádra 1.3.0-test.1

Navazuje na [1.2.0-test.1](CORE-1.2.0-test.md) a přidává canonical, robots, viewport, velikosti souborů obrázků a snímky celé stránky. Collector 1.1.7 a Analyzer 1.4.1 jsou beze změny, [datové rozhraní](interface/README.md) má verzi 1.1. Místo UI je jen technický výstup.

> **Převzaté vady základu.** Sestavení stojí na commitu 237e767, který [nezávislá kontrola #19](https://github.com/irisKaX/AXO-02/issues/18#issuecomment-8251893715) neschválila. Ceny ani označení „aktuální“ zatím neberte jako spolehlivě ověřené. Podrobnosti jsou v části [Omezení](#omezení).

## Dva balíčky

Obsahují stejný kód, liší se jen manifestem.

| | `AXO-1.3.0-test.1.zip` | `AXO-1.3.0-test.1-snimky.zip` |
|---|---|---|
| Oprávnění | `activeTab`, `scripting` (jako dosud) | navíc `debugger` |
| Analýza, canonical, robots, viewport | ano | ano |
| Velikosti souborů obrázků | ano | ano |
| Snímky stránky | ne, zobrazí důvod | desktop, tablet, mobil |
| Upozornění Chromu | žádné nové | při instalaci přístup k ladění a ke všem webům, při snímání lišta „… ladí tento prohlížeč“ |

**Proč druhý balíček:** přesnou šířku 390 px a celou délku bez opakovaných lišt umí v rozšíření jen `debugger`. Chrome ho nedovolí žádat dodatečně, musí být v manifestu od instalace. Samo oprávnění je široké. AXO ho používá jen pro kartu, kterou si samo otevře. Zda patří do finálního produktu, je rozhodnutí pro Iris.

## Instalace a vyzkoušení

1. Stáhněte ZIP a rozbalte ho do nové složky. Součet SHA-256 je v souboru `.sha256` vedle něj.
2. V Chromu 116 nebo novějším otevřete `chrome://extensions`, zapněte **Režim pro vývojáře**, zvolte **Načíst rozbalené** a vyberte složku.
3. Otevřete https://www.o2.cz/osobni/oneplay a klikněte na ikonu AXO.
4. **Vyhledávače:** svítí oranžová, protože hlavičky nejsou ověřené. Po **Ověřit hlavičky novým dotazem** se změní na zelenou.
5. **Soubory obrázků:** rozbalte Seznam. U každého souboru je velikost, přesné bajty a způsob měření, jinak důvod.
6. **Snímky stránky** (jen druhý balíček): **Pořídit všechny tři**. Trvá to zhruba půl minuty, průběh je vidět a jde zrušit. Snímek si přepnete, zvětšíte na 1∶1 a stáhnete jako PNG.

**Návrat zpět:** na `chrome://extensions` testovací rozšíření odeberte. AXO 1.1.7 i 1.2.0-test.1 běží dál, jejich soubory se nezměnily. PR není sloučený, stačí ho zavřít.

## Jak to funguje

```
ikona → watch.js, signals.js a collect.js v jednom okamžiku
      → Analyzer → výsledek → velikosti souborů se doplní hned potom
na vyžádání: samostatný dotaz na hlavičky · snímky v dočasné kartě
```

- **Canonical, robots, viewport** čte `signals.js` z dokumentu, jak právě je, včetně změn od skriptů. Změna značky výsledek označí jako zastaralý.
- **Hlavičky původní odpovědi** rozšíření nevidí. Samostatný dotaz jde bez cookies a výsledek je tak označený.
- **Velikost** pochází ze záznamu prohlížeče o už načteném souboru (`decodedBodySize`). Nic se nestahuje znovu.
- **Snímek** vzniká novým načtením veřejné adresy v dočasné kartě na pozadí. AXO nejdřív bez cookies ověří, že stránku vidí i nepřihlášený. Potom ji Chrome vykreslí v dané šířce, AXO ji projde, aby se načetly odložené obrázky, a zachytí celou délku.
- **Úklid:** dočasná karta zmizí po dokončení, zrušení, chybě i zavření panelu. Zdrojové karty se snímání nedotkne. Snímky jsou jen v paměti panelu.

| Profil | Okno | DPR | Režim |
|---|---|---|---|
| Desktop | 1440 × 810 | 1 | desktop |
| Tablet | 768 × 1024 | 1 | mobilní vykreslení, dotyk |
| Mobil | 390 × 844 | 1 | mobilní vykreslení, dotyk |

## Ověření

Běžný Google Chrome 159.0.8154.112 na Linuxu, skutečná okna na virtuální obrazovce, 31. 12. 2026.

- **[Snímky a nové funkce ze ZIPu](tests/issue20/results/google-chrome-zip-snimky.json):** 21 situací proti místnímu serveru se známými bajty, barvami a hlavičkami.
- **[Standardní ZIP](tests/issue20/results/google-chrome-zip.json):** 9 situací nových funkcí a [19 původních](tests/issue20/results/google-chrome-zip-core.json) z #17.
- **[Rozbalené složky](tests/issue20/results):** stejné situace, soubory `google-chrome-dir-*`.
- **Canonical, robots, viewport:** 68 kontrol, [očekávání](tests/issue20/seo-cases.mjs) zapsaná před prvním spuštěním.
- **Původní sady:** `check:final --offline` z čistého checkoutu na 224ca4a prošel 17/17. Pozdější commity Collector, Analyzer ani jejich testy nemění.

### Živé stránky

[Úplný záznam](tests/issue20/results/google-chrome-live.json)

| | Oneplay | Smart TV | Mobilní tarify |
|---|---|---|---|
| Canonical | jedna, shodná | jedna, shodná | jedna, shodná |
| Robots v HTML / hlavička | není / není | není / není | není / není |
| URL blok před a po ověření | oranžová → zelená | oranžová → zelená | oranžová → zelená |
| Změřené zobrazené obrázky `img` | 80 z 81 | 79 z 80 | 33 z 34 |
| Největší soubor | 533 690 B | 750 522 B | 143 992 B |
| Desktop, výška snímku | 9 957 px | 7 933 px | 9 720 px |
| Tablet | 14 441 px | 11 658 px | 15 046 px |
| Mobil | 15 016 px | 11 371 px | 17 135 px |
| Doba jednoho profilu | 8 až 11 s | 7 až 10 s | 7 až 11 s |

Zbývající zápisy bez velikosti jsou odložené obrázky, které se ještě nenačetly, a u Smart TV a tarifů po jednom pozadí bez záznamu. Tři stránky se měřily souběžně, jednotlivě je snímání rychlejší.

### Výkon a paměť

Medián, 1.2.0 → 1.3.0. Kliknutí 3 měření, obnovení 10 měření. [Úplný záznam](tests/issue20/results/perf.json)

| Vstup | Kliknutí až výsledek | Obnovení až potvrzení | Paměť panelu po 20 obnoveních |
|---|---|---|---|
| Alfa | 170 → 195 ms | 15 → 18 ms | 4 934 → 5 240 KiB |
| Sigma | 626 → 685 ms | 428 → 402 ms | 7 252 → 7 516 KiB |
| Oneplay | 1 042 → 1 184 ms | 709 → 714 ms | 8 254 → 8 548 KiB |
| Mobilní tarify | 932 → 1 109 ms | 608 → 620 ms | 7 350 → 7 635 KiB |
| Office 365 | 964 → 965 ms | 635 → 637 ms | 6 642 → 6 920 KiB |
| Smart TV | 1 109 → 1 002 ms | 692 → 722 ms | 6 443 → 6 725 KiB |

- **První výsledek** přišel u čtyř vstupů později, nejvíc o 177 ms. U Office 365 je stejný a u Smart TV rychlejší. Tři měření na vstup mají rozptyl až 270 ms, menší rozdíly proto nejsou průkazné.
- **Obnovení** se liší nejvýš o 31 ms. Velikosti souborů se doplňují až po výsledku a neblokují ho.
- **Paměť panelu** je o 260 až 310 KiB vyšší a mezi 10. a 20. obnovením neroste víc než dřív.
- **Opakované snímání:** po první trojici snímků měl panel 2 522 KiB, po páté 2 533 KiB. Karty ani posluchače nepřibyly. Měří se paměť JavaScriptu, ne samotné obrázky.

## Omezení

**Převzaté z 237e767, opravují se v #18, tady opravené nejsou:**

- **A1, A2:** podmíněná cena nebo popřená platnost může dát falešnou shodu nebo falešný rozdíl.
- **S1:** změna strukturovaných dat s parametrem v typu (`application/ld+json; charset=UTF-8`), času platnosti nebo `aria-label` výsledek neoznačí jako zastaralý.
- **S2:** změna krátce po obnovení se projeví až zhruba za sekundu. Stejný hlídač používá i canonical, robots a viewport.
- **UI1:** technický výstup může u rozporu ukázat nesprávnou dvojici cen.

Větev #18 už obsahuje Analyzer 1.4.2 s opravou A1 a A2. S touto větví koliduje ve čtyřech souborech, dva z nich se generují nebo nesou jen verzi. Po dokončení oprav je potřeba obě větve spojit, sestavit nové ZIPy a zopakovat ověření.

**Nové části:**

- **Přihlášení:** dočasná karta používá cookies tohoto Chromu. Stránku jen pro přihlášené AXO odmítne. Pokud ale veřejná stránka přihlášenému ukazuje třeba jeho jméno, bude na snímku. Snímek zůstává v počítači, dokud ho sami nestáhnete.
- **Návštěva navíc:** každý profil je běžné načtení stránky, započítá se tedy i do měření návštěvnosti.
- **Snímek není skutečný telefon:** vykresluje desktopový Chrome a hlásí se jako desktop. Obrázky vybírá pro DPR 1.
- **Délka:** nejvýš 30 000 px a 40 milionů bodů, u desktopu tedy 27 777 px. Delší stránka dá označený částečný snímek.
- **Lišta o ladění** na chvíli sníží okno prohlížeče. Šířka stránky se nemění, analýza zůstane platná.
- **Velikost cizích souborů:** Chrome ji sdělí jen s hlavičkou `Timing-Allow-Origin`. Jinak je „Nezjištěno“.
- **Pozadí ze stylů** se po analýze nehlídají. Změna vybraného souboru se pozná jen u `img` a `picture`.
- **Zelená barva** neznamená, že stránka je v Googlu. `robots.txt` ani původní HTML před skripty AXO neprověřuje.
- **Neověřeno:** Windows a macOS, skutečná grafická karta a text upozornění při instalaci. V testovacím prostředí byly navíc blokované některé služby O₂ mimo `www.o2.cz`, na snímcích proto chybí cookie lišta a část obsahu.

## Příkazy

`python`, `chromium` a `xvfb-run` musí být v PATH, Python potřebuje Playwright 1.63.

```
npm ci
npm run build:core        # sestaví extension-core/ a extension-previews/
npm run package:core      # vytvoří oba ZIPy a součty
npm run check:interface   # rozhraní, relace, canonical, robots, viewport
npm run check:core        # vše výše a běhy v Chromu z obou ZIPů
xvfb-run -a node tests/issue20/native.mjs --from AXO-1.3.0-test.1-snimky.zip --browser <cesta ke Google Chrome>
```
