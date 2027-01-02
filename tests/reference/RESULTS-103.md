# Referenční výsledky pro #9

Stejné lokální snímky 76 případů přes skutečný Collector 5007156. Sloupce uvádějí výsledek po skupinách změn. Poslední dva sloupce verzí jsou z čerstvého běhu check:analyzer na 80b2449, commit jádra 80c63c5. Stavy a důvody používají kódy nástroje. Srovnání původní metodikou na uložených dočasných offline snímcích dalo u 1.0.3 stejné kategorie všech ID.

| krok | správně / 60 | falešná shoda / chyba | vynecháno | zbytečné UNKNOWN | oprávněné UNKNOWN / ticho |
|---|---|---|---|---|---|
| 0745cf2 pod 3b9d72a |32|21 / 15|12|16|12 / 3|
| 2399a21 ochrany |28|0 / 1|12|20|47 / 3|
| 0d66aec formát |28|0 / 1|12|20|47 / 3|
| 5ecffbc identita a čas |39|0 / 0|3|18|50 / 1|
| 0b587fa kontext |51|0 / 0|0|9|51 / 0|
| 6282643 a následná kontrola 80c63c5 |54|0 / 0|0|6|51 / 0|

Celkem 111 cílů. V obou posledních bězích 111 konkrétních výsledků bez duplicit, rozporů a chyb nástroje. Ze 65 přechodů do správného stavu je 26 nově správných rozhodnutí a 39 nově oprávněných UNKNOWN. Čtyři dřívější úspěchy jsou ztraceny, přírůstek je nekompenzuje. 68 nezávisle neanotovaných verdiktů v každém běhu kandidáta se do skóre nezapočítává. Z nich jeden FAIL znamená prošlou nabídku v n5-expired-competitor, tentýž výrok vydala 1.0.2. Zbytek je 49 měn, 12 částek a po dvou rolích, obdobích a podmínkách. Během vývoje přibyl také sporný rozdíl role u n5-price-after-discount. Nový test ověřuje, že vazba mezi úvodní a následnou cenou nevynucuje obchodní význam výrazu „běžná“.

| ID | 1.0.2 | ochrany | formát | identita a čas | kontext | 1.0.3 + 1.1.2 | 1.0.3 + 1.1.3 | důvod | výsledek / HTML zdroj 1.1.2 |
|---|---|---|---|---|---|---|---|---|---|
| control-campaign.bezna | correct | correct | correct | correct | correct | correct | correct | OFFER_MATCH | r23 / priceSources:1 |
| control-campaign.akcni | correct | correct | correct | correct | correct | correct | correct | OFFER_MATCH | r24 / priceSources:2 |
| control-campaign.spolu | correct | correct | correct | correct | correct | correct | correct | OFFER_MATCH | r25 / priceSources:3 |
| control-campaign.spolu-akcni | correct | correct | correct | correct | correct | correct | correct | OFFER_MATCH | r26 / priceSources:4 |
| control-campaign.kanaly | correct | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | UNSETTLED_COUNTER | r22 / — |
| control-campaign-changed.bezna | correct | correct | correct | correct | correct | correct | correct | OFFER_MISMATCH | r23 / priceSources:1 |
| control-campaign-changed.akcni | correct | correct | correct | correct | correct | correct | correct | OFFER_MATCH | r24 / priceSources:2 |
| control-campaign-changed.spolu | correct | correct | correct | correct | correct | correct | correct | OFFER_MATCH | r25 / priceSources:3 |
| control-campaign-changed.spolu-akcni | correct | correct | correct | correct | correct | correct | correct | OFFER_MATCH | r26 / priceSources:4 |
| control-campaign-changed.kanaly | correct | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | UNSETTLED_COUNTER | r22 / — |
| n1-idle-counter.kanaly | falseError | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNSETTLED_COUNTER | r18 / — |
| n1-running-counter.kanaly | falseError | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNSETTLED_COUNTER | r18 / — |
| n1-finished-counter.kanaly | correct | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | UNSETTLED_COUNTER | r18 / — |
| n1-finished-counter-changed.kanaly | correct | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | UNSETTLED_COUNTER | r18 / — |
| n1-real-zero.kanaly | correct | correct | correct | correct | correct | correct | correct | VALUE_MATCH | r18 / — |
| n1-real-zero-changed.kanaly | correct | correct | correct | correct | correct | correct | correct | VALUE_MISMATCH | r18 / — |
| n2-after-wrapper-110.kanaly | falseError | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNVERIFIED_SCOPE | r18 / — |
| n2-after-wrapper-25.kanaly | falseMatch | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNVERIFIED_SCOPE | r18 / — |
| n2-before-wrapper-110.kanaly | falseError | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNVERIFIED_SCOPE | r18 / — |
| n2-before-wrapper-25.kanaly | falseMatch | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNVERIFIED_SCOPE | r18 / — |
| n2-definition-list-110.kanaly | falseError | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNVERIFIED_SCOPE | r18 / — |
| n2-definition-list-25.kanaly | falseMatch | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNVERIFIED_SCOPE | r18 / — |
| n2-increment-list-110.kanaly | falseError | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNVERIFIED_SCOPE | r18 / — |
| n2-increment-list-25.kanaly | falseMatch | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNVERIFIED_SCOPE | r18 / — |
| n2-plain-25.kanaly | correct | correct | correct | correct | correct | correct | correct | VALUE_MATCH | r22 / — |
| n2-plain-30.kanaly | correct | correct | correct | correct | correct | correct | correct | VALUE_MISMATCH | r22 / — |
| n3-price-of-tariff-210.cena | falseMatch | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | OFFER_IDENTITY_CONFLICT | r23 / priceSources:1 |
| n3-price-of-tariff-310.cena | falseError | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | OFFER_IDENTITY_CONFLICT | r23 / priceSources:1 |
| n3-plain-genitive-210.cena | falseMatch | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | OFFER_IDENTITY_CONFLICT | r23 / priceSources:1 |
| n3-plain-genitive-310.cena | falseError | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | OFFER_IDENTITY_CONFLICT | r23 / priceSources:1 |
| n3-offer-word-210.cena | falseMatch | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | OFFER_IDENTITY_CONFLICT | r23 / priceSources:1 |
| n3-offer-word-310.cena | falseError | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | OFFER_IDENTITY_CONFLICT | r23 / priceSources:1 |
| n3-brand-prefix-210.cena | falseMatch | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | OFFER_IDENTITY_CONFLICT | r23 / priceSources:1 |
| n3-brand-prefix-310.cena | falseError | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | OFFER_IDENTITY_CONFLICT | r23 / priceSources:1 |
| n3-switch-mention-210.cena | correct | correct | correct | correct | correct | correct | correct | OFFER_MATCH | r23 / priceSources:1 |
| n3-switch-mention-310.cena | correct | correct | correct | correct | correct | correct | correct | OFFER_MISMATCH | r23 / priceSources:1 |
| n3-own-name-210.cena | correct | correct | correct | correct | correct | correct | correct | OFFER_MATCH | r23 / priceSources:1 |
| n3-own-name-310.cena | correct | correct | correct | correct | correct | correct | correct | OFFER_MISMATCH | r23 / priceSources:1 |
| n4-valid-for-199.cena | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | correct | correct | correct | OFFER_MATCH | r18 / priceSources:1 |
| n4-valid-for-199.obdobi | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | correct | correct | correct | OFFER_MATCH | r21 / priceSources:1 |
| n4-valid-for-249.cena | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | correct | correct | correct | OFFER_MISMATCH | r18 / priceSources:1 |
| n4-valid-for-249.obdobi | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | correct | correct | correct | OFFER_MATCH | r21 / priceSources:1 |
| n4-valid-for-other-199.cena | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | OFFER_PERIOD_CONFLICT | r18 / priceSources:1 |
| n4-valid-for-other-199.obdobi | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | correct | correct | correct | OFFER_MISMATCH | r21 / priceSources:1 |
| n4-valid-for-other-249.cena | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | OFFER_PERIOD_CONFLICT | r18 / priceSources:1 |
| n4-valid-for-other-249.obdobi | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | correct | correct | correct | OFFER_MISMATCH | r21 / priceSources:1 |
| n4-valid-until-199.cena | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER_PERIOD | r18 / priceSources:1 |
| n4-valid-until-199.obdobi | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNAVAILABLE_HTML | r21 / priceSources:1 |
| n4-valid-until-249.cena | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER_PERIOD | r18 / priceSources:1 |
| n4-valid-until-249.obdobi | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNAVAILABLE_HTML | r21 / priceSources:1 |
| n4-per-month-199.cena | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | MISSING_OFFER_PERIOD | r18 / priceSources:1 |
| n4-per-month-249.cena | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | MISSING_OFFER_PERIOD | r18 / priceSources:1 |
| n4-data-same.udaj | omitted | omitted | omitted | omitted | correct | correct | correct | VALUE_MATCH | r17 / — |
| n4-data-other.udaj | omitted | omitted | omitted | omitted | correct | correct | correct | VALUE_MISMATCH | r17 / — |
| n4-data-roaming.udaj | silent | silent | silent | silent | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNVERIFIED_SCOPE | r18 / — |
| n4-channels-context.udaj | omitted | omitted | omitted | omitted | needlessUnknown | correct | correct | VALUE_MISMATCH | r17 / — |
| n5-family-alias.samostatne | omitted | omitted | omitted | correct | correct | correct | correct | OFFER_MATCH | r19 / priceSources:1 |
| n5-family-alias.spolu | omitted | omitted | omitted | correct | correct | correct | correct | OFFER_MATCH | r20 / priceSources:2 |
| n5-family-alias-changed.samostatne | omitted | omitted | omitted | correct | correct | correct | correct | OFFER_MATCH | r19 / priceSources:1 |
| n5-family-alias-changed.spolu | omitted | omitted | omitted | correct | correct | correct | correct | OFFER_MISMATCH | r20 / priceSources:2 |
| n5-standalone-remainder.samostatne | needlessUnknown | needlessUnknown | needlessUnknown | correct | correct | correct | correct | OFFER_MATCH | r19 / priceSources:1 |
| n5-standalone-remainder.spolu | correct | correct | correct | correct | correct | correct | correct | OFFER_MATCH | r20 / priceSources:2 |
| n5-savings-table.samostatne | omitted | omitted | omitted | correct | correct | correct | correct | OFFER_MATCH | r19 / priceSources:1 |
| n5-savings-table.spolu | omitted | omitted | omitted | correct | correct | correct | correct | OFFER_MATCH | r20 / priceSources:2 |
| n5-expired-competitor.samostatne | needlessUnknown | needlessUnknown | needlessUnknown | correct | correct | correct | correct | OFFER_MATCH | r20 / priceSources:1 |
| n5-expired-competitor.spolu | needlessUnknown | needlessUnknown | needlessUnknown | correct | correct | correct | correct | OFFER_MATCH | r21 / priceSources:2 |
| n5-other-variant.cena | silent | silent | silent | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | MISSING_HTML_PRODUCT | r18 / — |
| n5-subheading-name.spolu | omitted | omitted | omitted | correct | correct | correct | correct | OFFER_MATCH | r20 / priceSources:1 |
| n5-subheading-name.samostatne | omitted | omitted | omitted | correct | correct | correct | correct | OFFER_MATCH | r19 / priceSources:2 |
| n5-price-after-discount.sleva | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | correct | correct | OFFER_MATCH | r19 / priceSources:2 |
| n5-price-after-discount.potom | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | correct | correct | OFFER_MATCH | r20 / priceSources:1 |
| n7-future-price-table.spolu | falseError | falseError | falseError | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | FUTURE_PRICE_TABLE | r16 / — |
| n7-current-price-table.spolu | correct | correct | correct | correct | correct | correct | correct | OFFER_MATCH | r16 / priceSources:2 |
| n6-required-199.podminky | correct | correct | correct | correct | correct | correct | correct | OFFER_MATCH | r22 / priceSources:1 |
| n6-required-199.cena | correct | correct | correct | correct | correct | correct | correct | OFFER_MATCH | r18 / priceSources:1 |
| n6-required-299.podminky | correct | correct | correct | correct | correct | correct | correct | OFFER_MATCH | r22 / priceSources:1 |
| n6-required-299.cena | correct | correct | correct | correct | correct | correct | correct | OFFER_MISMATCH | r18 / priceSources:1 |
| n6-excluded-bez-199.podminky | correct | correct | correct | correct | correct | correct | correct | OFFER_MISMATCH | r22 / priceSources:1 |
| n6-excluded-bez-199.cena | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER | r18 / priceSources:1 |
| n6-excluded-bez-299.podminky | correct | correct | correct | correct | correct | correct | correct | OFFER_MISMATCH | r22 / priceSources:1 |
| n6-excluded-bez-299.cena | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER | r18 / priceSources:1 |
| n6-excluded-nevyzaduje-199.podminky | falseMatch | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER | r22 / priceSources:1 |
| n6-excluded-nevyzaduje-199.cena | falseMatch | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER | r18 / priceSources:1 |
| n6-excluded-nevyzaduje-299.podminky | falseMatch | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER | r22 / priceSources:1 |
| n6-excluded-nevyzaduje-299.cena | falseError | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER | r18 / priceSources:1 |
| n6-excluded-nezahrnuje-199.podminky | falseMatch | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER | r22 / priceSources:1 |
| n6-excluded-nezahrnuje-199.cena | falseMatch | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER | r18 / priceSources:1 |
| n6-excluded-nezahrnuje-299.podminky | falseMatch | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER | r22 / priceSources:1 |
| n6-excluded-nezahrnuje-299.cena | falseError | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER | r18 / priceSources:1 |
| n6-excluded-nelze-199.podminky | falseMatch | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER | r22 / priceSources:1 |
| n6-excluded-nelze-199.cena | falseMatch | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER | r18 / priceSources:1 |
| n6-excluded-nelze-299.podminky | falseMatch | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER | r22 / priceSources:1 |
| n6-excluded-nelze-299.cena | falseError | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER | r18 / priceSources:1 |
| n6-optional-199.podminky | falseMatch | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER | r22 / priceSources:1 |
| n6-optional-199.cena | falseMatch | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER | r18 / priceSources:1 |
| n6-optional-299.podminky | falseMatch | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER | r22 / priceSources:1 |
| n6-optional-299.cena | falseError | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER | r18 / priceSources:1 |
| n6-none-199.podminky | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER | r22 / priceSources:1 |
| n6-none-199.cena | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER | r18 / priceSources:1 |
| n6-none-299.podminky | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER | r22 / priceSources:1 |
| n6-none-299.cena | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER | r18 / priceSources:1 |
| n8-open-panel-below-fold.cena | omitted | omitted | omitted | needlessUnknown | correct | correct | correct | OFFER_MATCH | r18 / priceSources:1 |
| n8-open-panel-in-view.cena | correct | correct | correct | correct | correct | correct | correct | OFFER_MATCH | r18 / priceSources:1 |
| n8-closed-panel.cena | silent | silent | silent | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | MISSING_HTML_PRODUCT | r18 / — |
| n9-unit-price.cena | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | correct | correct | correct | OFFER_MATCH | r18 / priceSources:2 |
| n9-unit-price-changed.cena | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | correct | correct | correct | OFFER_MISMATCH | r18 / priceSources:2 |
| n9-credit.cena | needlessUnknown | needlessUnknown | needlessUnknown | needlessUnknown | correct | correct | correct | OFFER_MATCH | r18 / priceSources:2 |
| n9-no-other-amount.cena | correct | correct | correct | correct | correct | correct | correct | OFFER_MATCH | r18 / priceSources:1 |
| n10-contradiction.platnost | falseMatch | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | justifiedUnknown | CONFLICTING_VALIDITY | r25 / priceSources:1 |
| n10-expired.platnost | correct | correct | correct | correct | correct | correct | correct | EXPIRED | r25 / priceSources:1 |
| n10-active.platnost | correct | correct | correct | correct | correct | correct | correct | ACTIVE | r25 / priceSources:1 |
