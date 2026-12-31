# Měření na veřejných stránkách

[Skutečný běh 52988008955](https://github.com/irisKaX/AXO-02/actions/runs/52988008955) dne 31. 12. 2026 UTC. Google Chrome 159.0.8154.58 v čistých profilech bez přihlášení. [Spuštění](https://github.com/irisKaX/AXO-02/commit/627455dfe66b480124eccf5b22fde4f93a21db08), [výsledky](https://github.com/irisKaX/AXO-02/commit/a1b42cf55d5238876ecd15c4d7bd606f0d280382), [odebrání povoleného dočasného spouštěče](https://github.com/irisKaX/AXO-02/commit/db2934f2b0df819526b833ecab9dba1208f5d0b8). Místní síť odmítala CONNECT na veřejný web O₂ stavem 403 i mimo sandbox. Měřicí větev skončila bez změn mimo reviews. Testovací skript [public.sh](public.sh) je použitelný také bez GitHub Actions.

A označuje originál 1.2.2, B základ 1.3.1, C variantu 1.3.1 se snímky. Vlastní [sonda](field.mjs) měří čas od vyvolání skutečné akce rozšíření do výsledku panelu. Pro srovnání dat vůči DOM založí v témže panelu druhou relaci veřejného API se samostatným odběrem. Cesty k prvkům ověří v živé kartě, vyžaduje viditelnost včetně průhlednosti a přítomnost částky v textu. Pole snímku, URL obrázků a texty stránek neukládá. Všech 12 vstupů HTTP 200, první výsledek i kontrolní relace nad správnou kartou, `done/current`. Schéma a pořadí ověřeny na 24 událostech A a 42 událostech B.

## Naměřené hodnoty

| Stránka | Šířka | První výsledek A / B v ms | Aktuální částky v DOM A i B | Shoda currentSrc A i B | B změřené / vybrané | B souhlas bajtů s nezávislým odečtem |
|---|---:|---:|---:|---:|---:|---:|
| [Oneplay](https://www.o2.cz/osobni/oneplay) | 1440 | 1349 / 890 | 13/13 | 135/135 | 80/135 | 78/78 |
| [Mobilní tarify](https://www.o2.cz/osobni/volani/mobilni-tarify) | 1440 | 925 / 641 | 7/7 | 34/34 | 33/34 | 31/31 |
| [Office 365 pro firmy](https://www.o2.cz/podnikatele-a-firmy/cloud/office-365) | 1440 | 956 / 649 | 3/3 | 32/32 | 32/32 | 30/30 |
| [Smart TV](https://www.o2.cz/osobni/oneplay/smart-tv) | 1440 | 1082 / 770 | 7/7 | 80/80 | 79/80 | 77/77 |
| [Oneplay](https://www.o2.cz/osobni/oneplay) | 390 | 1267 / 900 | 10/10 | 111/111 | 81/111 | 79/79 |
| [Mobilní tarify](https://www.o2.cz/osobni/volani/mobilni-tarify) | 390 | 889 / 637 | 7/7 | 34/34 | 34/34 | 32/32 |

[Záznam A](evidence/public/field-a.json) · [Záznam B](evidence/public/field-b.json). Šířka 390 je mobilní rozvržení v Chrome, žádný fyzický telefon. 47/47 je dohledatelnost **vrácených** částek, nepředstavuje nezávislý soupis všech cen webu ani ověření všech podmínek. Stejná výhrada platí pro 426/426 porovnaných currentSrc. `shown` v API počítá vybrané výskyty včetně nenačtených, více výskytů může odkazovat na tentýž soubor. V B je měřená velikost u 339 ze 426 výskytů. U 327 bylo navíc v prohlížeči dostupné právě jedno nenulové decodedBodySize a změřená hodnota AXO, shoda 327/327. Jde o nezávislý odečet téže veličiny prohlížeče. Nezávislou známou délku souboru zajišťuje zvlášť řízený server.

- Na Oneplay v obou šířkách a verzích byla jediná nalezená hodnota z dvojice 199/249 v zobrazené kartě Komfort **199**, žádná otázka s `aria-expanded=true`. Dvě porovnání FAQ s 199 jsou PASS, 249 je INFO / ANNOUNCED_PRICE. Na Smart TV byla rovněž vidět 199 a Inspector ji ponechal neověřenou.
- B se v šesti kontrolách shodoval s živým DOM na jedné canonical, dvou deklaracích viewportu a absenci meta robots/googlebot. Před dotazem vždy HEADERS_NOT_CHECKED, po něm checked / 200 / ALLOWED. Rozsah je omezen na živý dokument a samostatný anonymní dotaz. Výsledek neprokazuje skutečné zařazení do indexu.
- Projektový [K90 v A](evidence/public/k90-a.json) a [K90 v B](evidence/public/k90-b.json) prošel vždy 3/3. V pořadí **Oneplay, Smart TV, mobilní tarify** vyšlo 13, 7 a 7 aktuálních cen. Po 10 s status done. Kontrola nové verze [L01 v B](evidence/public/l01-b.json) s grafickým Chromem po 3 s má u všech tří vstupů už `outdated`, hlavičky nezjištěné, oranžová. Skript přesto uvádí 3× PASS. Zde se nedá z PASS usoudit na ověřené hlavičky. Dříve se měnící stránky a okamžik vstupu je nutné v dashboardu respektovat. Samostatnou funkčnost následného dotazu dokládá jiný běh výše.
- U [L01 v C](evidence/public/l01-c.json) byl na Oneplay výsledek zastaralý již při čtení, u ostatních dvou byl aktuální. Po snímání byly všechny tři stavy `stale/CONTENT_CHANGED` se změnou textu a viditelnosti. Nové načtení pro snímek a původní analýza nejsou jedním okamžikem.

| C, nové načtení | Desktop 1440 px, výška a ms | Tablet 768 px, výška a ms | Mobil 390 px, výška a ms |
|---|---:|---:|---:|
| Oneplay | 11862 / 10341 | 16390 / 11151 | 16528 / 9668 |
| Smart TV | 7933 / 5544 | 11658 / 7668 | 11371 / 7424 |
| Mobilní tarify | 9809 / 7003 | 15135 / 8313 | 17269 / 8011 |

Všech devět profilů hlásilo ready. Zaznamenány jen rozměry, bajty, stavy a časy. Obrazová správnost je ověřena kontrolními značkami v řízených scénářích. Soukromí zůstává samostatnou překážkou.

## Odezva a paměť

Stejný běh zahrnuje původní [měřicí metodu #19](https://github.com/irisKaX/AXO-02/blob/382215cce5f5d4135c5e36e7158f53ffd65fad0e/reviews/issue19/perf.mjs) proti [A](evidence/public/timing-a.json) a [B](evidence/public/timing-b.json). Čistý profil třikrát, obnova 20×, editace pětkrát po 0, 100, 450, 1250 a 0 ms. Měřeno od změny textu po změnu atributu panelu. Uvedeny statistiky větve `zip`. Doprovodná větev `old` je referenční staré rozšíření v adresáři extension. Běhy A a B proběhly na různých strojích, nepřisuzuji rozdíl času samotnému kódu.

| Verze a zátěž | První potvrzení, medián ms | Opakování, medián ms | Odchod z current, min–max ms | Finální outdated, min–max ms | Halda panelu 0 → 20 v KiB |
|---|---:|---:|---:|---:|---:|
| A Alfa | 242,0 | 16,3 | 0,4–1,5 | 1,3–98,3 | 4235 → 5608 |
| A velká | 920,8 | 450,1 | 9,6–23,9 | 15,9–152,2 | 7474 → 7933 |
| B Alfa | 190,1 | 13,6 | 0,6–2,3 | 1,8–98,6 | 4454 → 5910 |
| B velká | 605,2 | 321,6 | 5,9–12,6 | 10,5–69,1 | 7660 → 8206 |

Při druhém měření velké stránky B zůstala kontrola po 100 ms přímo outdated za 11,5 ms. Přechod přes unconfirmed je u ostatních měření legitimní okamžité zrušení jistoty. Počet dokumentů, uzlů a posluchačů v panelu po 20 obnovách byl stejný jako na začátku. Halda po vynuceném GC narostla, tyto tři odběry samy nestačí k závěru o úniku ani k jeho vyloučení.
