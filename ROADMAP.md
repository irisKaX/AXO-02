# AXO · Plán vývoje

**1. 1. 2027 · Fáze 2 · Sjednocení a ověření jádra v Chromu**

**Druhé kolo ukončeno s výsledkem FAIL.** Claude předal [AXO 1.5.1-test.1](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8285473876) v [PR #31](https://github.com/irisKaX/AXO-02/pull/31). [Nezávislá přejímka](https://github.com/irisKaX/AXO-02/issues/30#issuecomment-8286425373) ověřila stejný ZIP z commitu `cbabbc2` se stejným SHA-256. **Na Macu zatím nic nepřeinstalovávat.**

Čtyři původní případy i šest průchodů na živém webu prošly. Na nových řízených vstupech zůstávají [tři blokující chyby](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8286432019). V detailu metadat může být čitelný přihlašovací kód. Při kombinaci kupónů se může ztratit hlavní cena nebo se částka z podmínky zobrazí jako další cena. Z 768 nových cenových případů neprošlo 96. Jde o testovací kombinace, nikoli o počet chyb na webu O2.

| Kdo | Další krok | Kde sledovat |
|---|---|---|
| Claude | V témže PR #31 opravit tři P1 a důvod „Bez závěru“, prověřit rozmezí útraty a stabilitu testu U29. Předat nový ZIP bez snímkování s novou verzí, commitem a SHA-256. | [#29 · nálezy druhého kola](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8286432019) |
| Codex | Po novém předání ověřit právě tento ZIP, zopakovat obě sady případů a celou přejímku. | [#30 · přejímka](https://github.com/irisKaX/AXO-02/issues/30) |
| Iris a ChatGPT | Návrhy sledovat ve sjednoceném prototypu. Praktické převzetí rozšíření na Macu až po nezávislém PASS. | [Prototyp 27](https://iriskax.github.io/AXO-02/prototypes/AXO-prototyp-27.html) · [Katalog](https://iriskax.github.io/AXO-02/katalog/) |

### Jak poznat správnou verzi

Za kandidáta platí pouze poslední výslovné předání „Kandidát fáze 2“ v #29 s verzí, commitem, odkazem na konkrétní ZIP a SHA-256. Další předání musí být novější než [vrácení chyb druhého kola](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8286432019). V #30 musí být shodný otisk. Každá oprava po předání dostane nový ZIP a nové ověření. Předchozí pokus zůstává dohledatelný.

**Výchozí stav.** [1.4.0-test.1](https://github.com/irisKaX/AXO-02/issues/26#issuecomment-8280042943) slouží k posouzení vzhledu a průchodu. Obsahuje starší jádro z [přejímky #25 s výsledkem FAIL](https://github.com/irisKaX/AXO-02/issues/25#issuecomment-8280162057). Podle této verze nelze spolehlivě schvalovat ceny, aktuálnost výsledku ani indexaci. Původní balíčky na main i čísla verzí v jednotlivých větvích jsou historické podklady.

### Milníky

| Fáze | Rozsah | Podmínka dokončení |
|---|---|---|
| 1 · Hotovo | Design systém | 78 schválených položek. 06 Identita AXO a 24 Přepínače jedné volby zůstávají odložené. |
| **2 · Aktivní** | **Jádro, Chrome a první pracovní postup** | **Společný ZIP z #29, nezávislý PASS v #30 a praktické převzetí Iris na Macu.** |
| 3 · Následuje | Page Inspector | Přehled a jednotlivé sekce od metadat po strukturovaná data fungují na skutečných stránkách včetně chybových stavů. Zvlášť rozhodnout o oprávněních snímků. |
| 4 · Odloženo | [Průzkumník #28](https://github.com/irisKaX/AXO-02/issues/28) | Pro přesnou frázi i ID assetu známe nalezené URL na www.o2.cz, počty výskytů a skutečné pokrytí webu včetně mezer. |
| 5 · Čeká | Rychlé nástroje | Každá položka docku otevírá správný funkční nástroj. Ověřený vstup, výstup i předání mezi nástroji. |
| 6 · Čeká | Kancelář | Prakticky ověřené ukládání a opětovné otevření práce. |
| 7 · Čeká | Dokončení Dashboardu a systémových funkcí | Propojené widgety, rychlá poznámka, historie, upozornění, nastavení a slovníček. |
| 8 · Čeká | Identita, axolotl a živý Office | Schválená identita, světlo podle denní doby, reakce na akce a omezený pohyb. |
| 9 · Čeká | Finální testování a vydání | Kontrola celé aplikace, oprávnění, instalace, aktualizací, výkonu a regresí. Samostatné rozhodnutí o vydání. |

## Jak uzavřít fázi 2

1. **Sjednocení.** [PR #18](https://github.com/irisKaX/AXO-02/pull/18) přináší opravy cen a aktuálnosti, [#21](https://github.com/irisKaX/AXO-02/pull/21) kontroly SEO a obrázků, [#27](https://github.com/irisKaX/AXO-02/pull/27) Plochu a Přehled. Jsou to zdroje společné verze. Integrace probíhá v draftu [#31](https://github.com/irisKaX/AXO-02/pull/31). Opravy patří do stejného PR. Původní tři PR neslučovat jednotlivě. Zachovat aktuální main i práci na designu.
2. **Ověření.** Na jednom ZIPu zopakovat nálezy #25 včetně časových hranic, robots a změn přes CSS. Potvrdit správnou kartu, oprávnění, soukromí, skutečná data a srozumitelné závěry. Sedm cen bez závěru znamená sedm nalezených cen, jejichž správnost zůstává neověřená.
3. **Rozhodnutí.** Při FAIL vrátit konkrétní reprodukci do #29. Při BLOCKED doplnit chybějící důkaz. Nezakládat pro další pokusy nová zadání. Výchozí testovací balíček zůstává bez snímkování a bez rozšířených oprávnění.
4. **Praktické převzetí.** Po PASS Iris na Macu ověří Plocha → Skenovat → Zobrazit → Přehled → detail → zpět → Obnovit sken pro Oneplay a HBO Max. Zkontroluje i přepnutí karet. Do #30 zapsat její rozhodnutí a verzi. Při problému pokračovat v #29 a #30.
5. **Uzavření.** Po převzetí zapsat schválenou verzi a odkazy, uzavřít obě zadání, rozhodnout o integraci PR a posunout tento plán. Samotné předání, uzavření starého úkolu ani interní PASS nepovolují vydání.

## Souběžná kontrola designu

Katalog určuje podobu a chování jednotlivých prvků. Prototyp 27 určuje rozložení obrazovek a průchody. Aplikace čerpá skutečná data z jádra. Při tomto průchodu se upravuje odděleně pouze návrh. Přenos do aplikace projde kontrolou po ustálení společné verze.

- Schválené jsou D3, D4, D5.1, D5.2 a [PI1](https://github.com/irisKaX/AXO-02/commit/af48f28f6586fd07a1b6e7562ee5fc807a1652ac) včetně zobrazení problémových odkazů. Do hlavního prototypu je začleněný [detail historické analýzy #32](https://github.com/irisKaX/AXO-02/pull/32) i [schválený konvertor QT1.1 až QT1.3.4.4a #33](https://github.com/irisKaX/AXO-02/pull/33). [Vyzkoušet konvertor v prototypu 27](https://iriskax.github.io/AXO-02/prototypes/AXO-prototyp-27.html#konvertor). Schválení návrhu neznamená schválení testovacího ZIPu.
- U každého rozdílu určit příslušnou položku katalogu. Prověřit typografii, mezery, barvy, primární tlačítka #6D29D9, vlastní ovládací prvky, stavy při najetí, ovládání klávesnicí, delší texty, prázdné a chybové stavy, animace i omezený pohyb.
- Kontrolovat desktop včetně menšího okna MacBooku. Zaznamenat rozdíl, opravu a ověření. Odložené položky 06 a 24 ponechat stranou. Zjištění, která mění pravdivost výsledku, patří do #29.

## Odloženo na později

### QT1.3.4.4b · Detailní statistiky a grafy konvertoru

Mimo aktuální práci. Základní souhrn, čas, úspora a filtr Větší už jsou v QT1.3.4.4a. Podrobný dialog otevřít jako téma až při návratu k analytice nástrojů.

- **Přehled.** Ikona grafu v technické liště otevře katalogový dialog. Ukázat počet převodů, vstupní a výstupní velikost a dobu převodu. Prstencový graf pro úsporu, při nárůstu oranžové srovnání s originálem. Kliknutím na vodorovný sloupec Menší, Větší, Beze změny nebo Chyba otevřít příslušné výsledky.
- **Jednotlivé obrázky.** Miniatura, formáty, velikosti před a po, dvojice ukazatelů, změna v procentech a otevření stávajícího porovnání. Hledání, filtry a řazení.
- **Doporučení.** Největší úspora a nárůst, průměrné velikosti a potenciální úspora při ponechání menších originálů. Nabídnout přechod na dotčené soubory, ponechat rozhodnutí na uživatelce.
- **Výpočty a ovládání.** Rozlišit dávku a výběr. Použít součty skutečných velikostí úspěšně převedených dvojic, ZIP uvádět zvlášť. Po opravě přepočítat. Plynulé vykreslení grafů a čísel, katalogové popisky, omezený pohyb a návrat na původní pozici v galerii.

## Historie

Předchozí úkoly zůstávají s výsledky, důkazy a omezeními v [historii zadání](https://github.com/irisKaX/AXO-02/issues?q=is%3Aissue+is%3Aclosed). Zavření dokončené kontroly zachovává i její případný FAIL. Další podklady poskytuje [inventura #24](https://github.com/irisKaX/AXO-02/issues/24#issuecomment-8257365063). Aktuální práci sleduj v [otevřených úkolech](https://github.com/irisKaX/AXO-02/issues?q=is%3Aissue+is%3Aopen).
