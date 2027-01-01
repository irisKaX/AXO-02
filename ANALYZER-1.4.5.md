# Analyzer 1.4.5 · částka uvnitř podmínky není cena

Navazuje na [Analyzer 1.4.4](ANALYZER-1.4.4.md), vznikl ve fázi 2 ([#29](https://github.com/irisKaX/AXO-02/issues/29)). Formát vstupu i výstupu se nemění, Collector zůstává 1.1.7.

| | 1.4.4 | 1.4.5 |
|---|---|---|
| Karta 619 Kč s podmínkou „Cena platí jen při útratě nad 1 500 Kč“, data uvádějí totéž | neověřeno, částka z podmínky se brala jako další kandidát | 619 se porovná, podmínka se dál porovnává celá |
| „Cena platí jen při odběru služeb za 300 Kč a 900 Kč“ | 900 Kč se ukázalo jako nalezená aktuální cena | obě částky patří podmínce |
| Táž podmínka v odpovědi FAQ | věta s částkou se vynechala a výsledek tvrdil, že ji odpověď neuvádí | věta se čte jako podmínka |

**Pravidlo** je v [thresholds.js](src/analyzer/thresholds.js). Částka patří podmínce, když ji uvozuje „při, pokud, podmínka…“ spolu s útratou, odběrem, nákupem nebo vyúčtováním a mezí („nad, pod, alespoň…“). Samotné „za“ stačí jen ve větě, která už mluví o platnosti ceny. Další částky téhož výčtu patří k první.

**Testy.** Dvě zkoušky, které verze 1.4.4 převedla na omezení, mají zpět původní očekávání a procházejí ([review25.mjs](tests/issue17/review25.mjs)). Nové jsou v [tests/phase2/thresholds.mjs](tests/phase2/thresholds.mjs).

**Co zůstává neověřené**
- Stejná podmínka jinými slovy („mladší 26 let“ a „do 26 let“, kód a kupón, „500 až 900 Kč“ a „od 500 do 900 Kč“).
- Věkové rozpětí „od 18 do 26 let“ proti strukturovaným datům. Analyzer ho čte jako období, proto nevydá shodu ani rozpor ani u stejného textu.
