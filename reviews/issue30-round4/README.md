# Nezávislá přejímka fáze 2 · čtvrté kolo

**FAIL pro AXO 1.5.3-test.1.** Fázi 2 ponechat otevřenou. Dvě P1 brání bezpečnému převzetí. Při výzvě k přihlášení lze v AXO přečíst hodnotu ještě před skenem. Při porovnání cen může záměna „nebo“ za „a“ zůstat bez povšimnutí a vyvolat falešný závěr. Obě chyby jsem ověřil přímo v rozbaleném předání. Původní reprodukce z minulého kola přitom prošly.

[Zadání #30](https://github.com/irisKaX/AXO-02/issues/30) · [předání v #29](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8297647772) · [draft PR #31](https://github.com/irisKaX/AXO-02/pull/31) · [třetí kolo](https://github.com/irisKaX/AXO-02/blob/c5da6db07d6953cd4287a7ec7dbc4f0658d89db8/reviews/issue30-round3/README.md)

| Identita | Ověřeno |
|---|---|
| Verze | AXO 1.5.3-test.1, manifest 1.5.3, Collector 1.1.9, Analyzer 1.4.8, rozhraní 1.1 |
| Commit | [`d3133821531b74f0ccdd594cfc8d6940152a8722`](https://github.com/irisKaX/AXO-02/commit/d3133821531b74f0ccdd594cfc8d6940152a8722) |
| Archiv | [AXO-1.5.3-test.1.zip](https://github.com/irisKaX/AXO-02/raw/d3133821531b74f0ccdd594cfc8d6940152a8722/AXO-1.5.3-test.1.zip) |
| SHA-256 | `a39a63bbf196282b535eeebb23f3d18035ea4ab63aace3db167216e8d37a2c19` |
| Samostatná kontrolní větev | `codex/review-30-round4-d313382`, změny pouze v `reviews/issue30-round4/` |

## Rozhodnutí po oblastech

| Očekávání | Třetí kolo | Čtvrté kolo | Důkaz |
|---|---|---|---|
| Obsah shodný s čistým sestavením, slučitelnost s aktuálním main | shoda | **PASS** 29/29, oba čisté archivy bajtově shodné, výpočet stromu bez konfliktu | [obsah](evidence/integrity.json), [main](evidence/trees.json) |
| Žádná trvalá oprávnění, snímky ani nepřiznaný přenos | ve vzorku v pořádku | **PASS ve vzorku**, pouze activeTab a scripting | [oprávnění a síť](CHECKS.md) |
| Ochrana titulku účtu a zařízení | 32/36, opakovaně 12 odhalení | **PASS pro původní případy** 36/36, starších 7/7, opakování 12/12, veřejné 12/12, cena 741 zachována | [první čtyři](evidence/first4.json), [celá sada](evidence/shield.json), [opakování](evidence/confirm.json) |
| Ochrana i při změně slovosledu a výzvě přes SMS | nová kontrola | **FAIL P1**, 10 odhalení z 36 citlivých včetně kontrol, dalších 30/30 opakovaných odhalení. Všech 16 běžných čitelných | [reprodukce](FINDINGS.md), [první pozorování](evidence/first-leak.json) |
| Jiskra 731, role, jedna částka, správné rozhodnutí | 896/1 024, 64 cen navíc, ztráta 64 shod a 64 rozporů | **PASS** 1 024/1 024, 304 shod, 304 možných rozporů, 416 bez závěru. Všech pět sledovaných druhů chyb 0. Panel 16/16 | [porovnání](evidence/comparison.json), [panel](evidence/proof.json) |
| 647, kupóny a změna jedné podmínky, pravdivé důvody | 768/768, 0/192 nesprávných tvrzení o absenci Offer. U 731 zbývala chybná vysvětlení | **PASS** 768/768, 224/224/320 a 0/192, u všech dotčených FAQ a Offer v obou sadách zkontrolovány zdroje, citace a důvody | [647](evidence/novel.json), [731](evidence/independent.json), [192](evidence/explain.json) |
| Nové kombinace 753 a 791 | nová kontrola | **PASS** 384/384, 96/96/192 | [klíč](EXPECTATIONS.md), [výsledky](evidence/variants.json) |
| Odlišit souběžný a alternativní odběr napříč HTML | nová kontrola | **FAIL P1** 80/96. Šest falešných shod, šest falešných rozporů a čtyři vynechaná porovnání. V panelu potvrzeno osm vybraných selhání | [klíč](EXPECTATIONS-LOGIC.md), [matice](evidence/logic.json), [panel](evidence/logic-ui.json) |
| Stejné podmínky v blocích, skutečná druhá cena | nová kontrola | **FAIL P2** 92/100. U sousedních bloků div chybí čtyři shody a čtyři možné rozpory. Obě skutečné platby 753 a 865 správně zachovány | [matice](evidence/multiple.json), [panel](evidence/multi-ui.json) |
| 583 Kč, dělený text a původní očekávání | 152/152, 32/32 a 150/150 | **PASS** stejné počty. Odděleně 24 známých omezení, 20 bez závěru | [583](evidence/new-prices.json), [dělení](evidence/split.json), [běhy](evidence/gates.json) |
| #25 a Oneplay, viditelná cena a hranice ±1 ms | 432/432 a 48/48 | **PASS** 432/432 a 48/48. Komfort 199 i při zavřeném FAQ. 249 od 1. 2. 2027 při změně viditelné tarifky | [#25](evidence/prices25.json), [Oneplay](evidence/oneplay.json) |
| Spustit společně, pokračovat při chybě a nahlásit ji | kód 1, druhé přehrání až zvlášť | **PASS** všech šest částí v jednom běhu s kódem 0. Izolovaně 6 chyb, pokaždé nenulový konec a dokončené další části | [souhrn](evidence/souhrn.json), [kontrolovaná chyba](evidence/fault.json) |
| Aktuálnost, skutečný návrat a ovládání | bez staré shody při skutečném návratu, 19 Tab k prvnímu skenu | **PASS v ověřených průchodech**, 1 Tab na Skenovat a 0 na Zobrazit. Sedm cen bez závěru výslovně neověřeno | [editor](evidence/editor.json), [návraty](evidence/visibility.json), [prodlevy a neúspěšné pokusy](RUNS.md) |
| U11, U19, U21, U29 samostatně i souběžně | 10 107 ms u U19 pod zátěží, nestabilní odběr vzorků | **PASS** 12/12 jednotlivě, souběh 70/70 včetně U20, U28, U30. Celkem 0 starých shod v 7 208 vzorcích ze 126 intervalů | [časování](evidence/timing.json), [limity a P3](RUNS.md) |
| SEO, hlavičky, obrázky, nedostupnost údajů | 14/14, 48/48, 10/10 | **PASS**, stejné počty a čtyři samostatné viewporty. Bez potvrzení indexace | [kontroly](CHECKS.md) |
| Celé UI, Chrome a technické kontroly | 31/31 v klidu, časové a startovací problémy při zátěži | **PASS po opakování** 172/172 a 32/32 v čistém sestavení, 32/32 přímo pod zátěží i 32/32 v klidu. Projekt 16/17 → 17/17, K 24/25 → 25/25, N 12/12 | [protokol včetně izolovaných sérií](RUNS.md) |
| Živý web v Chromu, návrat a obnovení | 6 průchodů, 46 doložených výskytů | **PASS** 8/8 ve dvou šířkách, 55/55 výskytů a 29 otevřených detailů. Oneplay při 390 px 10 řádků proti 13 na desktopu | [čtyři URL a skutečné nabídky](FIELD.md) |

## Rozdíl proti předání a další krok

Claude správně popsal konkrétní opravy obou starých P1, obou P2 i pořadí klávesnice. Nová měření prokazují nedostatečnou ochranu při jiném slovosledu a ztrátu významu při práci se seznamem nebo bloky. U29 má navíc odlišnou popsanou a skutečně vynucenou minimální velikost vzorku (P3). Při souběhu dosáhlo U19 maxima 1 229 ms proti 929 ms u Clauda a U21 maxima 686 ms proti 84 ms. Pět z deseti měření U21 potřebovalo druhý přípravný sken. Limity zůstaly zachované. [Protokol](RUNS.md) odděluje výpadky testovací infrastruktury, překročení limitů a pozorovatelný stav aplikace.

Živý web byl měřen 2. 1. 2027 v Google Chrome 159 na Linuxu. Jde o časově omezený vzorek, šířka 390 je responzivní zobrazení na desktopu. P1 i P2 byly reprodukovány na řízených vstupech v dodaném rozšíření. Nevyvozuji z nich výskyt na každé živé stránce. Neprováděl jsem akceptaci na fyzickém telefonu, Windows ani Macu.

**P0 jsem nezjistil.** Obě P1 a P2 mají přímé reprodukce v předaném ZIPu. Všech 126 skutečně měřených intervalů splnilo i vyšší hranici uváděnou Claudem.

**Doporučení pro #29.** Zachovat úspěšné případy, odstranit obě P1 a vyřešit P2 na úrovni společné interpretace podmínek. Sjednotit popis a vyhodnocení U29. Při novém předání vyžádat vyšší verzi, plný commit, ZIP a otisk a spustit celou přejímku včetně nových vstupů. Bez nezávislého PASS fázi 2 neuzavírat a nepředávat Iris k praktickému převzetí na Macu. Žádné zahájení #28, merge ani vydání.

[Spuštění, prostředí a kontrola uložených důkazů](METHOD.md)
