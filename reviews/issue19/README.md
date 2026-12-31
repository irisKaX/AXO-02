# AXO · Nezávislá přejímka jádra #19

**Rozhodnutí pro Iris — připojit lze čtecí části nového rozhraní v pracovní větvi. Schválení celého Inspectoru a vydání doporučuji pozastavit.** Na platné kartě může AXO potvrdit cenu s jinými podmínkami. Už změněná stránka může být označena za aktuální. Testovací panel navíc umí vysvětlit neshodu dvěma stejnými částkami.

Rozsah [Issue #19](https://github.com/irisKaX/AXO-02/issues/19) a [PR #18](https://github.com/irisKaX/AXO-02/pull/18). Všechny výroky níže platí pro [237e7672df1552c5ea138b19d565a223e3c56520](https://github.com/irisKaX/AXO-02/tree/237e7672df1552c5ea138b19d565a223e3c56520) proti [4d05b1e](https://github.com/irisKaX/AXO-02/tree/4d05b1e058a04bb07325a1a5e21c6bc3a7f69a4c). Během měření přibyly v PR [další změny včetně 1.4.2](https://github.com/irisKaX/AXO-02/compare/237e7672df1552c5ea138b19d565a223e3c56520...f49dc2947c608b1099fe79b9208fdda248a099e2). V 10:49 UTC byl poslední commit větve `f49dc29`. Jejich účinek vyžaduje samostatnou přejímku na nově určeném SHA. Vývoj #20 není posuzován.

| Oblast | Verdikt | Co rozhodlo |
|---|---|---|
| Collector 1.1.7 | **PASS** | Správná cílová částka ve 258/258 případech. Na 24 adresách se odlišil později doplněný obsah Smart TV. Po načtení byly údaje dostupné. |
| Analyzer 1.4.1 | **FAIL** | A1 a A2. Doloženo 12 falešných shod a 12 falešných rozdílů na nových formulacích včetně FAQ a popřené platnosti. |
| Návaznost na zdrojovou kartu | **FAIL** | S1 a S2. Identita karty obstála i při stejné URL. U části změn zůstává stav current i po kontrole, u běžné editace až téměř sekundu. |
| Rozhraní 1.0 a předání UI | **FAIL** | UI1 v koncovém zobrazení. Model předá obě porovnání správně, panel zvolí chybnou dvojici. Samotné schéma, 12 ukázek a 18 kontrol prošly. I1 ukazuje mez kontroly porušených vazeb. |
| Soukromí | **PASS** | V testovaném rozsahu bez doloženého úniku, přenosu či perzistence zkušebních údajů. |
| Běh v běžném Google Chrome | **FAIL** | Instalace i akce fungují. S1 a UI1 reprodukovány v obou instalacích, S2 i na samostatném stroji. |
| Původní `AXO-1.2.0-test.1.zip` | **PASS** | Identita, obsah a reprodukovatelnost. Stejné chyby jako u zdroje, proto balík není způsobilý k vydání. |

Verdikty rozlišují vady podle původu. Stejnou chybu v několika oblastech počítám jednou. **P0 žádný prokázaný, pět P1, dvě P2 a jedno P3**. Podrobnosti, omezení, postupy a podmínky oprav jsou v [nálezech](FINDINGS.md).

## Co zapojit

- **Nyní v pracovní integraci** lze číst metadata, OG, nadpisy, odkazy, akce a obrázky, používat identitu stránky a čas pořízení, přepínat sekce a filtry, prohlížet surové deklarace i jednotlivé doklady. Používat jeden stav a respektovat pokrytí, prázdné a nedostupné hodnoty. Uvést, že jde o snímek k danému času.
- **Do vyřešení P1** neprezentovat shodu, neshodu, automatickou aktuálnost ani souhrn bez chyb jako podklad pro rozhodnutí editora. Smíšená porovnání zobrazovat s vlastním zdrojem, částkou a důkazem každého výsledku. Z `unconfirmed` ani `partial` nevyvozovat potvrzení. `display=none` skryje předchozí obsah. Indexaci, odpověď HTTP ani úspěšnost CTA nelze doplnit z absence dat.
- **Další přejímka** připnout společný nový strom a odpovídající archiv. Nejprve ověřit A1/A2 proti nové verzi a zachování dříve správných výroků. U S1/S2 a UI1 vyžadovat průchod v obou instalacích včetně rychlé mutace a souběžné shody s rozporem. Potom opakovat celé brány, veřejné měření, zátěž a původ ZIPu. Vydání i merge jsou samostatná rozhodnutí Iris.

## Důkazy

- [Testy, překryvy a interpretace](TESTS.md) · [reprodukce](REPRO.md) · [dva úplné průchody](evidence/suites.json) · [ověření ZIPu](evidence/archive.json)
- [Výsledky všech adres, nejistoty a výkon](WEB.md) · [nový veřejný odběr](evidence/live.json) · [součty](evidence/public.json). Znovu zjištěno 154/180 na nových snímcích. Přesné přehrání historických snímků je **BLOCKED** pro nedostupnost podkladů. Živé měření má vlastní data a jmenovatele.
- [Předem dané případy](EXPECTATIONS.md) · [doplnění](ADDENDUM.md) · [původní a upřesněné hodnocení](evidence/totals.json) · [párový test #15](evidence/pairs.csv)
- [Zdrojová instalace](evidence/native-source.json) · [stažený ZIP](evidence/native-zip.json) · [izolované poruchy](evidence/contract.json) · [ochrana](evidence/privacy.json)

Větev `codex/review-core-237e767`. [Předpovědi](https://github.com/irisKaX/AXO-02/commit/2137183) → [první matice](https://github.com/irisKaX/AXO-02/commit/8c98941) → [vlastní instalace](https://github.com/irisKaX/AXO-02/commit/d93e59f) → [čas a simulace](https://github.com/irisKaX/AXO-02/commit/4be8479) → [páry a soukromí](https://github.com/irisKaX/AXO-02/commit/4596760) → [veřejná data](https://github.com/irisKaX/AXO-02/commit/35422e9) → [opakované kontroly](https://github.com/irisKaX/AXO-02/commit/df52c5a).
