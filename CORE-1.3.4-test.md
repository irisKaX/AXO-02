# Testovací sestavení jádra 1.3.4-test.1

Stojí na opraveném jádru [1.2.4-test.1](CORE-1.2.0-test.md) z PR #18 (commit 773b813) a přidává canonical, robots, viewport, velikosti souborů obrázků a snímky celé stránky. Collector 1.1.7 a Analyzer [1.4.4](ANALYZER-1.4.4.md) přebírá beze změny, [datové rozhraní](interface/README.md) má verzi 1.1. Místo UI je jen technický výstup.

> **Stav.** Nálezy přejímek [#23](https://github.com/irisKaX/AXO-02/issues/23) a [#25](https://github.com/irisKaX/AXO-02/issues/25) jsou opravené. Přejímka #25 skončila pro 1.3.3 verdiktem FAIL, pro tuto verzi je potřeba nová. Starší balíčky 1.3 nepoužívejte: 1.3.3 a starší mohou potvrdit cenu s jinou podmínkou, ve verzích 1.3.0 a 1.3.1 se navíc na snímek mohl dostat obsah přihlášeného účtu.

## Dva balíčky

Obsahují stejný kód, liší se jen manifestem.

| | `AXO-1.3.4-test.1.zip` | `AXO-1.3.4-test.1-snimky.zip` |
|---|---|---|
| Oprávnění | `activeTab`, `scripting` (jako dosud) | navíc `debugger` |
| Analýza, canonical, robots, viewport | ano | ano |
| Velikosti souborů obrázků | ano | ano |
| Snímky stránky | ne, zobrazí důvod | desktop, tablet, mobil |
| Nastavení navíc | žádné | zapnout **Povolit v anonymním režimu** |
| Upozornění Chromu | žádné nové | při instalaci přístup k ladění a ke všem webům, při snímání lišta „… ladí tento prohlížeč“ |

**Proč druhý balíček:** přesnou šířku 390 px a celou délku bez opakovaných lišt umí v rozšíření jen `debugger`. Chrome ho nedovolí žádat dodatečně, musí být v manifestu od instalace. Samo oprávnění je široké. AXO ho používá jen pro kartu v anonymním okně, které si samo otevře. Zda patří do finálního produktu, je rozhodnutí pro Iris.

## Instalace a vyzkoušení

1. Stáhněte ZIP a rozbalte ho do nové složky. Součet SHA-256 je v souboru `.sha256` vedle něj.
2. V Chromu 116 nebo novějším otevřete `chrome://extensions`, zapněte **Režim pro vývojáře**, zvolte **Načíst rozbalené** a vyberte složku. Pro snímky otevřete u AXO **Podrobnosti** a zapněte **Povolit v anonymním režimu**.
3. Otevřete https://www.o2.cz/osobni/oneplay a klikněte na ikonu AXO.
4. **Vyhledávače:** svítí oranžová, protože hlavičky nejsou ověřené. Po **Ověřit hlavičky novým dotazem** se změní na zelenou.
5. **Soubory obrázků:** rozbalte Seznam. U každého souboru je velikost, přesné bajty a způsob měření, jinak důvod.
6. **Snímky stránky** (jen druhý balíček): zavřete ostatní anonymní okna a zvolte **Pořídit všechny tři**. Na chvíli se objeví malé anonymní okno. Trvá to zhruba půl minuty, průběh je vidět a jde zrušit. Snímek si přepnete, zvětšíte na 1∶1 a stáhnete jako PNG.

**Návrat zpět:** na `chrome://extensions` testovací rozšíření odeberte. AXO 1.1.7 i starší testovací sestavení běží dál, jejich soubory se nezměnily. PR není sloučený, stačí ho zavřít.

## Jak to funguje

```
ikona → watch.js, signals.js a collect.js v jednom okamžiku
      → Analyzer → výsledek → velikosti souborů se doplní hned potom
na vyžádání: samostatný dotaz na hlavičky · snímky v dočasném anonymním okně
```

- **Canonical, robots, viewport** čte `signals.js` z dokumentu, jak právě je, včetně změn od skriptů. Změna značky hned ukončí stav „aktuální“ a výsledek pak označí jako zastaralý.
- **Hlavičky původní odpovědi** rozšíření nevidí. Samostatný dotaz jde bez cookies a výsledek je tak označený.
- **Velikost** pochází ze záznamu prohlížeče o už načteném souboru (`decodedBodySize`). Nic se nestahuje znovu.
- **Snímek** vzniká novým načtením veřejné adresy v dočasném anonymním okně. To má vlastní prázdné cookies a úložiště, snímek proto ukazuje, co vidí nepřihlášený. Chrome stránku vykreslí v dané šířce, AXO ji projde, aby se načetly odložené obrázky, a zachytí celou délku.
- **Bez zaručeného oddělení snímek nevznikne:** když anonymní režim není povolený, je otevřené jiné anonymní okno nebo se otevře během snímání.
- **Čas:** když uplyne platnost ceny nebo termín `unavailable_after`, výsledek přestane být aktuální i beze změny stránky.
- **Změna jen ve stylech:** otevřený panel se stránky ptá asi jednou za sekundu, takže pozná i cenu vyměněnou bez zásahu do dokumentu.
- **Datum v `unavailable_after`**, které v kalendáři není (například 29. 2. 2099), je nečitelné pravidlo a dá oranžovou.
- **Úklid:** anonymní okno zmizí po dokončení, zrušení, chybě i zavření panelu. Zdrojové karty se snímání nedotkne. Snímky jsou jen v paměti panelu.

| Profil | Okno | DPR | Režim |
|---|---|---|---|
| Desktop | 1440 × 810 | 1 | desktop |
| Tablet | 768 × 1024 | 1 | mobilní vykreslení, dotyk |
| Mobil | 390 × 844 | 1 | mobilní vykreslení, dotyk |

## Ověření

Běžný Google Chrome 159.0.8154.112 na Linuxu, skutečná okna na virtuální obrazovce, 1. 1. 2027.

- **[Snímky a nové funkce ze ZIPu](tests/issue20/results/google-chrome-zip-snimky.json):** 25 situací proti místnímu serveru se známými bajty, barvami a hlavičkami.
- **[Standardní ZIP](tests/issue20/results/google-chrome-zip.json):** 12 situací nových funkcí a [25 situací jádra](tests/issue20/results/google-chrome-zip-core.json) včetně K19 až K24 pro nálezy #19, #23 a #25.
- **[Rozbalené složky](tests/issue20/results):** stejné situace, soubory `google-chrome-dir-*`.
- **Canonical, robots, viewport:** [očekávání](tests/issue20/seo-cases.mjs) zapsaná před prvním spuštěním i před opravami #23 a #25. Celé `check:interface` má 147 kontrol, všechny prošly.
- **Původní sady:** `check:final --offline` z čistého checkoutu na e4955ae prošel 17 ze 17. Pozdější commit mění jen tento návod.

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
| Doba jednoho profilu | asi 12 s | asi 12 s | 8 až 10 s |

Zbývající zápisy bez velikosti jsou odložené obrázky, které se ještě nenačetly, a u Smart TV a tarifů po jednom pozadí bez záznamu.

### Výkon a paměť

**Průběžná kontrola** otevřeného panelu zabere stránce při mediánu 19 až 23 ms přibližně jednou za sekundu, tedy kolem 2 % času. Nové funkce ji proti samotnému jádru 1.2.4 měřitelně nezdražily. [Záznam](tests/issue20/results/poll.json), Chromium 159 bez okna, 12 odpovědí na stránku.

Tabulka je z předchozí verze 1.3.3 proti jádru 1.2.3, pro 1.3.4 se neopakovala. Hodnoty jsou mediány. Měřeno v testovacím Chromiu 159 bez okna, ne v běžném Google Chrome. Kliknutí 3 měření, obnovení 10 měření. [Úplný záznam](tests/issue20/results/perf.json)

| Vstup | Kliknutí až výsledek | Obnovení až potvrzení | Paměť panelu po 20 obnoveních |
|---|---|---|---|
| Alfa | 228 → 256 ms | 22 → 21 ms | 6 406 → 6 719 KiB |
| Sigma | 921 → 797 ms | 504 → 510 ms | 8 349 → 8 620 KiB |
| Oneplay | 1 231 → 1 125 ms | 896 → 846 ms | 9 423 → 9 691 KiB |
| Mobilní tarify | 1 116 → 1 146 ms | 698 → 718 ms | 8 394 → 8 691 KiB |
| Office 365 | 1 046 → 940 ms | 689 → 762 ms | 7 366 → 7 650 KiB |
| Smart TV | 1 037 → 1 085 ms | 912 → 793 ms | 7 259 → 7 552 KiB |

- **První výsledek** přišel nejvýš o 48 ms později, u tří vstupů o víc než 100 ms dřív. Tři měření na vstup mají rozptyl až 223 ms, rozdíly proto nejsou průkazné.
- **Obnovení** trvalo nejvýš o 73 ms déle. Velikosti souborů se doplňují až po výsledku a neblokují ho.
- **Paměť panelu** je o 268 až 313 KiB vyšší.
- **Opakované snímání:** po první trojici snímků měl panel verze 1.3.4 2 946 KiB, po páté 2 949 KiB. Karty ani posluchače nepřibyly. Měří se paměť JavaScriptu, ne samotné obrázky.

## Omezení

- **Krátké „Kontroluji“:** po každé podezřelé změně je výsledek chvíli nepotvrzený, na neustále se měnící stránce se stavy mohou střídat.
- **Přihlášený obsah** na snímku není ani tehdy, když ho zdrojová karta ukazuje. Snímek se pak od karty liší.
- **Anonymní okno** blokuje cookies třetích stran, takže se některé vložené části mohou chovat jinak než v běžném okně.
- **Cookie lišta a jiné pozdější změny** stránky výsledek označí za zastaralý. Pomůže obnovení.
- **Panel na pozadí** Chrome zpomaluje, změna stylů se tam může poznat až za minutu. Po návratu je výsledek nepotvrzený, dokud stránka neodpoví.
- **Stejná podmínka jinými slovy** („mladší 26 let“ a „do 26 let“) nechá cenu neověřenou, stejně tak částka uvnitř podmínky na kartě.
- **Zastaralý výsledek** dál obsahuje dřívější ceny i barvu. UI se musí řídit polem `display`.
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
xvfb-run -a node tests/issue20/native.mjs --from AXO-1.3.4-test.1-snimky.zip --browser <cesta ke Google Chrome>
```
