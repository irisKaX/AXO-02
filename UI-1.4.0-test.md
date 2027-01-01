# AXO 1.4.0-test.1 · aplikace s dashboardem a Page Inspectorem

Testovací balíček k Issue #26: `AXO-1.4.0-test.1.zip`, SHA-256 `9ac6d87ebdf92032fd246b61f0510015e98b4517c5898846dbd6954fa575880b`.
Jádro je beze změny z commitu `7f18ae3` (Collector 1.1.7, Analyzer 1.4.3, rozhraní 1.1). Oprávnění: `activeTab`, `scripting`.

## Zkouška na Macu

1. Rozbal ZIP do samostatné složky.
2. V Chromu otevři `chrome://extensions`, zapni **Režim pro vývojáře**, zvol **Načíst rozbalené** a vyber tu složku. Starší testovací AXO tam vypni.
3. Otevři stránku na `www.o2.cz`, třeba `/osobni/oneplay`, a klikni na ikonu AXO. Otevře se Plocha s názvem té stránky, sken se sám nespustí.
4. Klikni na **Skenovat** a potom na **Zobrazit**.
5. V Přehledu klikni na kartu **Metadata**. U Title uvidíš hodnotu, zjištění a cestu k prvku na stránce.
6. Vrať se na Plochu a zpět. Výsledek zůstane a sken se neopakuje.
7. Stránku O2 znovu načti. Starý výsledek zmizí a AXO nabídne nový sken.

## Co zatím neumí

- **Ceny:** shodu AXO nepotvrzuje a rozdíl ukazuje jen jako možný rozpor. Důvodem je chyba jádra z Issue #25: dvě ceny s opačnou věkovou hranicí nebo jiným slevovým kódem může jádro považovat za srovnatelné. Totéž platí pro údaj v titulku a popisu.
- **Indexace:** zelená se neukazuje. Jádro v tomto commitu čte neexistující datum v `unavailable_after` jako pozdější den.
- **Aktuálnost:** změnu provedenou jen přidáním pravidla stylu skriptem jádro samo nepozná. Aplikace se proto znovu ptá při otevření Přehledu, při návratu do karty a každých 15 sekund, kdy je vidět. Výsledek platí k uvedenému času.
- **Seznam karet:** Chrome prozradí adresu jen u karet, ve kterých už někdo klikl na ikonu AXO. Ostatní jsou v seznamu bez názvu, s možností na ně přejít.
- **Připravuje se:** Průzkumník, samostatné sekce Inspectoru, snímky, Kancelář, nástroje v docku, historie a počasí. Prvky jsou na svém místě a po kliknutí to řeknou.

## Vývoj

`extension-ui/` je celá aplikace, soubory jádra do ní kopíruje `npm run build:ui` z `extension-core/`. `npm run check:ui` ověří kopii, stavy, sestaví ZIP a projde 18 zkoušek v Chromu nad rozbaleným ZIPem. Používají vymyšlené stránky podstrčené na adresu www.o2.cz. Skutečný web měří `node tests/ui/live.mjs`. Výsledky jsou v `tests/ui/results/`, snímky obrazovky v `evidence/ui-1.4.0-test.1/`.
