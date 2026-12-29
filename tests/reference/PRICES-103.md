# 80 cen pro #9

Živý stav po změně je u všech 80 **NEOVĚŘENO**. Historie obsahuje 76 unikátních kombinací jmen, po čtyřech opakováních na Oneplay a Sport. První sloupec důvodu pochází z [měření #6](results/2026-12-29/live-1.0.2/report.md) po ustálení, další dva z nezávislého spuštění obou Analyzerů na stejném **modelu**, nikoliv z přehrání nedostupných historických snímků.

Reprodukce v kořeni pomocí `AXO_CHROMIUM=/usr/bin/chromium node tests/reference/price-model.mjs`. Používá pouze veřejná očekávání v pages. Vkládá je na obě strany minimálních karet s umělými obaly podle pokusu #7, včetně ilustrativní tabulky úspor, náhradního nadpisu u podtitulků a odsazeného panelu. Tyto konstrukce nesmí určovat pravidla produktu. Žádné přeznačení, přejmenování ani odstraňování deklarací. Přímý a odvozený údaj rozlišuje původní anotace.

- 1.0.2 na modelu 73 chybějících a 7 UNKNOWN, 1.0.3 má 17 správných shod a 63 UNKNOWN. U každé shody zvýšení jen příslušné ceny v JSON-LD o 1 vyvolalo právě jeden rozdíl u stejné nabídky a HTML zdroje, 17/17. Kontrolní stránky 0/9 v obou verzích, ostatní 0/71 → 17/71. Nevyvozovat z toho četnost ani dosažené pokrytí webu.
- MISSING_HTML_PRODUCT znamená, že pravidla neprokázala identitu. Model používá zjednodušené hlavičky, u odlišných rychlostí a názvů nelze bezpečně odstraňovat kvalifikátory. AMBIGUOUS_PRODUCT u roamingu je nedoložené otevření panelu v modelu. MISSING_OFFER_PERIOD znamená jednostranné období deklarace. U zdrojů jsou uvedena místní ID snímku, u neprokázané identity není vybrán HTML zdroj.
- **Web** může postrádat explicitní čas nebo obsahovat rozporné meze. **Sběr** nemusí zachovat pozici podtitulu či vazbu panelu. **Pravidla** nepřijímají neurčité aliasy ani nedědí automaticky měsíční sazbu. Bez nového DOM a odpovídajícího snímku nelze zbývající příčiny na webu spolehlivě rozdělit. Příznak zachování z původního #6 tuto vazbu nedokládá.

| ID | původ | Kč HTML | historie 1.0.2 | model 1.0.2 | model 1.0.3 a první důvod | HTML / SD modelu |
|---|---|---:|---|---|---|---|
| bezdratovy-internet.100.potom-samostatne.amount | inference  | 599 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:9 |
| bezdratovy-internet.100.potom-spolu.amount | inference  | 499 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:11 |
| bezdratovy-internet.100.sleva-samostatne.amount | direct  | 399 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:8 |
| bezdratovy-internet.100.sleva-spolu.amount | direct  | 299 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:10 |
| bezdratovy-internet.20.potom-samostatne.amount | inference  | 599 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:19 |
| bezdratovy-internet.20.potom-spolu.amount | inference  | 499 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:21 |
| bezdratovy-internet.20.sleva-samostatne.amount | direct  | 399 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:18 |
| bezdratovy-internet.20.sleva-spolu.amount | direct  | 299 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:20 |
| bezdratovy-internet.250.potom-samostatne.amount | inference  | 599 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:4 |
| bezdratovy-internet.250.potom-spolu.amount | inference  | 499 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:6 |
| bezdratovy-internet.250.sleva-samostatne.amount | direct  | 399 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:3 |
| bezdratovy-internet.250.sleva-spolu.amount | direct  | 299 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:5 |
| bezdratovy-internet.50.potom-samostatne.amount | inference  | 599 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:14 |
| bezdratovy-internet.50.potom-spolu.amount | inference  | 499 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:16 |
| bezdratovy-internet.50.sleva-samostatne.amount | direct  | 399 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:13 |
| bezdratovy-internet.50.sleva-spolu.amount | direct  | 299 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:15 |
| datamanie.100gb.akcni.amount | direct  | 349 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:7 |
| datamanie.100gb.bezna.amount | direct  | 449 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:6 |
| datamanie.10gb.akcni.amount | direct  | 249 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:10 |
| datamanie.10gb.bezna.amount | direct  | 299 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:9 |
| datamanie.2gb.bezna.amount | direct  | 199 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:12 |
| datamanie.neo.akcni.amount | direct  | 499 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:4 |
| datamanie.neo.bezna.amount | direct  | 849 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:3 |
| hbo-max.extra-sport.samostatne.amount | direct  | 799 | AMBIGUOUS_OFFER | needlessUnknown | OFFER_MATCH | priceSources:4 / sd:11 |
| hbo-max.extra-sport.spolu.amount | direct  | 699 | UNCERTAIN_OFFER | needlessUnknown | OFFER_MATCH | priceSources:5 / sd:12 |
| hbo-max.extra-zabava.samostatne.amount | direct  | 599 | AMBIGUOUS_OFFER | needlessUnknown | OFFER_MATCH | priceSources:2 / sd:6 |
| hbo-max.extra-zabava.spolu.amount | direct  | 549 | UNCERTAIN_OFFER | needlessUnknown | OFFER_MATCH | priceSources:3 / sd:7 |
| hbo-max.komfort.samostatne.amount | direct  | 399 | UNCERTAIN_OFFER | needlessUnknown | OFFER_MATCH | priceSources:1 / sd:3 |
| hbo-max.maximum.samostatne.amount | direct  | 999 | AMBIGUOUS_OFFER | needlessUnknown | OFFER_MATCH | priceSources:6 / sd:16 |
| hbo-max.maximum.spolu.amount | direct  | 899 | UNCERTAIN_OFFER | needlessUnknown | OFFER_MATCH | priceSources:7 / sd:17 |
| mobilni-tarify.modry.samostatne.amount | direct  | 629 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:6 |
| mobilni-tarify.modry.spolu.amount | direct  | 529 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:7 |
| mobilni-tarify.neo-10gb.bezna.amount | direct  | 499 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:3 |
| mobilni-tarify.platinovy.samostatne.amount | direct  | 1399 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:12 |
| mobilni-tarify.platinovy.spolu.amount | direct  | 1199 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:13 |
| mobilni-tarify.stribrny.samostatne.amount | direct  | 999 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:9 |
| mobilni-tarify.stribrny.spolu.amount | direct  | 799 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:10 |
| oneplay-sport.extra-sport.samostatne.amount | direct  | 599 | IDENTITY:MISSING_HTML_PRODUCT | omitted | OFFER_MATCH | priceSources:1 / sd:3 |
| oneplay-sport.extra-sport.spolu.amount | direct  | 499 | IDENTITY:MISSING_HTML_PRODUCT | omitted | OFFER_MATCH | priceSources:2 / sd:4 |
| oneplay-sport.maximum.samostatne.amount | direct  | 799 | IDENTITY:MISSING_HTML_PRODUCT | omitted | OFFER_MATCH | priceSources:3 / sd:6 |
| oneplay-sport.maximum.spolu.amount | direct  | 699 | IDENTITY:MISSING_HTML_PRODUCT | omitted | OFFER_MATCH | priceSources:4 / sd:7 |
| oneplay.extra-sport.samostatne.amount | direct  | 599 | IDENTITY:MISSING_HTML_PRODUCT | omitted | OFFER_MATCH | priceSources:4 / sd:8 |
| oneplay.extra-sport.spolu.amount | direct  | 499 | IDENTITY:MISSING_HTML_PRODUCT | omitted | OFFER_MATCH | priceSources:5 / sd:9 |
| oneplay.extra-zabava.samostatne.amount | direct  | 399 | IDENTITY:MISSING_HTML_PRODUCT | omitted | OFFER_MATCH | priceSources:2 / sd:5 |
| oneplay.extra-zabava.spolu.amount | direct  | 349 | IDENTITY:MISSING_HTML_PRODUCT | omitted | OFFER_MATCH | priceSources:3 / sd:6 |
| oneplay.komfort.samostatne.amount | direct  | 199 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_OFFER_PERIOD | priceSources:1 / sd:3 |
| oneplay.maximum.samostatne.amount | direct  | 799 | IDENTITY:MISSING_HTML_PRODUCT | omitted | OFFER_MATCH | priceSources:6 / sd:11 |
| oneplay.maximum.spolu.amount | direct  | 699 | IDENTITY:MISSING_HTML_PRODUCT | omitted | OFFER_MATCH | priceSources:7 / sd:12 |
| optika.1000.potom-samostatne.amount | inference  | 599 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:9 |
| optika.1000.potom-spolu.amount | inference  | 499 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:11 |
| optika.1000.sleva-samostatne.amount | direct  | 399 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:8 |
| optika.1000.sleva-spolu.amount | direct  | 299 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:10 |
| optika.2000.potom-samostatne.amount | inference  | 899 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:4 |
| optika.2000.potom-spolu.amount | inference  | 699 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:6 |
| optika.2000.sleva-samostatne.amount | direct  | 399 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:3 |
| optika.2000.sleva-spolu.amount | direct  | 199 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:5 |
| optika.250.potom-samostatne.amount | inference  | 449 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:19 |
| optika.250.potom-spolu.amount | inference  | 349 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:21 |
| optika.250.sleva-samostatne.amount | direct  | 399 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:18 |
| optika.250.sleva-spolu.amount | direct  | 299 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:20 |
| optika.500.potom-samostatne.amount | inference  | 549 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:14 |
| optika.500.potom-spolu.amount | inference  | 449 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:16 |
| optika.500.sleva-samostatne.amount | direct  | 399 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:13 |
| optika.500.sleva-spolu.amount | direct  | 299 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:15 |
| predplacena-karta.10gb.karta.amount | direct  | 299 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:7 |
| predplacena-karta.den.karta.amount | inference  | 99 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:3 |
| predplacena-karta.junior.karta.amount | direct  | 199 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:5 |
| roaming.14dni.cena.amount | direct  | 399 | IDENTITY:AMBIGUOUS_PRODUCT | omitted | AMBIGUOUS_PRODUCT | — / sd:5 |
| roaming.30dni.cena.amount | direct  | 499 | IDENTITY:AMBIGUOUS_PRODUCT | omitted | AMBIGUOUS_PRODUCT | — / sd:7 |
| roaming.3dny.cena.amount | direct  | 199 | IDENTITY:AMBIGUOUS_PRODUCT | omitted | AMBIGUOUS_PRODUCT | — / sd:3 |
| roaming.svet.cena.amount | direct  | 999 | IDENTITY:AMBIGUOUS_PRODUCT | omitted | AMBIGUOUS_PRODUCT | — / sd:9 |
| internet-na-cesty.bronzovy.cena.amount | inference kontrola | 399 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:5 |
| internet-na-cesty.modry.cena.amount | inference kontrola | 199 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:3 |
| internet-na-cesty.stribrny.cena.amount | inference kontrola | 649 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:7 |
| internet-na-cesty.zlaty.cena.amount | inference kontrola | 999 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:9 |
| machine-tarify.100mb.cena.amount | direct kontrola | 110 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:7 |
| machine-tarify.10mb.cena.amount | direct kontrola | 56 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:5 |
| machine-tarify.120sms.cena.amount | direct kontrola | 69 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:9 |
| machine-tarify.zakladni.cena.amount | direct kontrola | 19 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:3 |
| tarif-pro-seniory.seniori.cena.amount | inference kontrola | 499 | IDENTITY:MISSING_HTML_PRODUCT | omitted | MISSING_HTML_PRODUCT | — / sd:3 |
