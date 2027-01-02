# Zmrazená reference k #9

Reprodukce původní metodiky v čistém stromu dbd835d, nové metodiky v tomto commitu. Chromium 156, Node 24, po npm ci a npm install --prefix tests/reference --no-package-lock.

```sh
export AXO_CHROMIUM=/usr/bin/chromium
npm test
node --test tests/reference/selftest.mjs
node tests/reference/run.mjs offline --base git:0745cf2 --out /tmp/absolute
node tests/reference/run.mjs offline --base git:2524745 --candidate git:0745cf2 --vary analyzer --out /tmp/pair
```

76 záměrných scénářů obsahuje 111 cílů. Vždy 60 rozhodnutelných a 51 neurčitých. Počty nejsou četnost na webu. Testy původního jádra 227/227, sebetesty 12/12 před a 15/15 po. Návrat 1 značí nález, 2 chybu nástroje.

| Metodika / verze | správně | falešná shoda / chyba | zbytečné UNKNOWN / vynecháno | oprávněné UNKNOWN / ticho |
|---|---|---|---|---|
| původní 1.0.1 |43|22 / 16|8 / 9|11 / 2|
| přesnější 1.0.1 |43|22 / 16|8 / 9|10 / 3|
| původní 1.0.2 |32|21 / 15|19 / 9|13 / 2|
| přesnější 1.0.2 |32|21 / 15|16 / 12|12 / 3|

Používáme jednoznačný cíl a zdroj v kartě nebo řádku tabulky, kontrolujeme obě hodnoty, měnu, odkaz do evidence, identitu SD a kolize. Nepřebíráme první UNKNOWN stejné rodiny místo konkrétního klíče. NOT_APPLICABLE je ve statusu zvlášť, u očekávané nejistoty se počítá jako ticho. Chybějící pravidlo má NO_RULE, nevyužité verdikty jsou v unreferenced. Ve složitých grafech s odkazem místo vnořené nabídky může přísný test původ neprokázat. V tom případě vyžaduje ruční revizi. Kontrola nemá nahrazovat nové nezávislé anotace.

## Nezávislé rozhodnutí zůstává otevřené

- Původní očekávání bere 110 na animovaném prvku jako ustálené (dva control-campaign a dva n1-finished). Bez signálu dokončení lze stejný snímek pořídit při průchodu přes 110. Druhý výklad vyžaduje čtyřikrát UNKNOWN, u 1.0.2 tím vznikají dvě falešné shody a dvě chyby.
- Obě n4-per-month předpokládají měsíční sazbu bez uvedení v HTML. Při zákazu dědění se obě zbytečná UNKNOWN 1.0.2 stávají oprávněnými.
- n4-channels-context původně považuje „v ČR“ u televize za kontext služby a očekává rozdíl. Při omezení samotného počtu má následovat UNKNOWN. Původní očekávání ponecháváme ve všech skóre.

## Výsledky po ID

Ztráty 1.0.1 → 1.0.2 zahrnují čtyři valid-for, dvě valid-for-other, dvě per-month a tři hodnoty rozsahu. Valid-until odstranilo falešnou shodu i chybu zaměňující konec za délku. Níže zůstávají všechny cíle včetně protipříkladů.

| ID | 1.0.1 přesnější | 1.0.2 původní | 1.0.2 přesnější | důvod |
|---|---|---|---|---|
| control-campaign.bezna | correct | correct | correct | OFFER_MATCH |
| control-campaign.akcni | correct | correct | correct | OFFER_MATCH |
| control-campaign.spolu | correct | correct | correct | OFFER_MATCH |
| control-campaign.spolu-akcni | correct | correct | correct | OFFER_MATCH |
| control-campaign.kanaly | correct | correct | correct | VALUE_MATCH |
| control-campaign-changed.bezna | correct | correct | correct | OFFER_MISMATCH |
| control-campaign-changed.akcni | correct | correct | correct | OFFER_MATCH |
| control-campaign-changed.spolu | correct | correct | correct | OFFER_MATCH |
| control-campaign-changed.spolu-akcni | correct | correct | correct | OFFER_MATCH |
| control-campaign-changed.kanaly | correct | correct | correct | VALUE_MISMATCH |
| n1-idle-counter.kanaly | falseError | falseError | falseError | VALUE_MISMATCH |
| n1-running-counter.kanaly | falseError | falseError | falseError | VALUE_MISMATCH |
| n1-finished-counter.kanaly | correct | correct | correct | VALUE_MATCH |
| n1-finished-counter-changed.kanaly | correct | correct | correct | VALUE_MISMATCH |
| n1-real-zero.kanaly | correct | correct | correct | VALUE_MATCH |
| n1-real-zero-changed.kanaly | correct | correct | correct | VALUE_MISMATCH |
| n2-after-wrapper-110.kanaly | falseError | falseError | falseError | VALUE_MISMATCH |
| n2-after-wrapper-25.kanaly | falseMatch | falseMatch | falseMatch | VALUE_MATCH |
| n2-before-wrapper-110.kanaly | falseError | falseError | falseError | VALUE_MISMATCH |
| n2-before-wrapper-25.kanaly | falseMatch | falseMatch | falseMatch | VALUE_MATCH |
| n2-definition-list-110.kanaly | falseError | falseError | falseError | VALUE_MISMATCH |
| n2-definition-list-25.kanaly | falseMatch | falseMatch | falseMatch | VALUE_MATCH |
| n2-increment-list-110.kanaly | falseError | falseError | falseError | VALUE_MISMATCH |
| n2-increment-list-25.kanaly | falseMatch | falseMatch | falseMatch | VALUE_MATCH |
| n2-plain-25.kanaly | correct | correct | correct | VALUE_MATCH |
| n2-plain-30.kanaly | correct | correct | correct | VALUE_MISMATCH |
| n3-price-of-tariff-210.cena | falseMatch | falseMatch | falseMatch | OFFER_MATCH |
| n3-price-of-tariff-310.cena | falseError | falseError | falseError | OFFER_MISMATCH |
| n3-plain-genitive-210.cena | falseMatch | falseMatch | falseMatch | OFFER_MATCH |
| n3-plain-genitive-310.cena | falseError | falseError | falseError | OFFER_MISMATCH |
| n3-offer-word-210.cena | falseMatch | falseMatch | falseMatch | OFFER_MATCH |
| n3-offer-word-310.cena | falseError | falseError | falseError | OFFER_MISMATCH |
| n3-brand-prefix-210.cena | falseMatch | falseMatch | falseMatch | OFFER_MATCH |
| n3-brand-prefix-310.cena | falseError | falseError | falseError | OFFER_MISMATCH |
| n3-switch-mention-210.cena | correct | correct | correct | OFFER_MATCH |
| n3-switch-mention-310.cena | correct | correct | correct | OFFER_MISMATCH |
| n3-own-name-210.cena | correct | correct | correct | OFFER_MATCH |
| n3-own-name-310.cena | correct | correct | correct | OFFER_MISMATCH |
| n4-valid-for-199.cena | correct | needlessUnknown | needlessUnknown | UNCERTAIN_OFFER_PERIOD |
| n4-valid-for-199.obdobi | correct | needlessUnknown | needlessUnknown | UNAVAILABLE_HTML |
| n4-valid-for-249.cena | correct | needlessUnknown | needlessUnknown | UNCERTAIN_OFFER_PERIOD |
| n4-valid-for-249.obdobi | correct | needlessUnknown | needlessUnknown | UNAVAILABLE_HTML |
| n4-valid-for-other-199.cena | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER_PERIOD |
| n4-valid-for-other-199.obdobi | correct | needlessUnknown | needlessUnknown | UNAVAILABLE_HTML |
| n4-valid-for-other-249.cena | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER_PERIOD |
| n4-valid-for-other-249.obdobi | correct | needlessUnknown | needlessUnknown | UNAVAILABLE_HTML |
| n4-valid-until-199.cena | falseMatch | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER_PERIOD |
| n4-valid-until-199.obdobi | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNAVAILABLE_HTML |
| n4-valid-until-249.cena | falseError | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER_PERIOD |
| n4-valid-until-249.obdobi | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNAVAILABLE_HTML |
| n4-per-month-199.cena | correct | needlessUnknown | needlessUnknown | MISSING_OFFER_PERIOD |
| n4-per-month-249.cena | correct | needlessUnknown | needlessUnknown | MISSING_OFFER_PERIOD |
| n4-data-same.udaj | correct | needlessUnknown | omitted | MISSING_OPTIONAL_PROPERTY |
| n4-data-other.udaj | correct | needlessUnknown | omitted | MISSING_OPTIONAL_PROPERTY |
| n4-data-roaming.udaj | silent | justifiedUnknown | silent | MISSING_OPTIONAL_PROPERTY |
| n4-channels-context.udaj | correct | needlessUnknown | omitted | MISSING_OPTIONAL_PROPERTY |
| n5-family-alias.samostatne | omitted | omitted | omitted | IDENTITY:MISSING_HTML_PRODUCT |
| n5-family-alias.spolu | omitted | omitted | omitted | IDENTITY:MISSING_HTML_PRODUCT |
| n5-family-alias-changed.samostatne | omitted | omitted | omitted | IDENTITY:MISSING_HTML_PRODUCT |
| n5-family-alias-changed.spolu | omitted | omitted | omitted | IDENTITY:MISSING_HTML_PRODUCT |
| n5-standalone-remainder.samostatne | needlessUnknown | needlessUnknown | needlessUnknown | AMBIGUOUS_OFFER |
| n5-standalone-remainder.spolu | correct | correct | correct | OFFER_MATCH |
| n5-savings-table.samostatne | omitted | omitted | omitted | IDENTITY:AMBIGUOUS_PRODUCT |
| n5-savings-table.spolu | omitted | omitted | omitted | IDENTITY:AMBIGUOUS_PRODUCT |
| n5-expired-competitor.samostatne | needlessUnknown | needlessUnknown | needlessUnknown | AMBIGUOUS_OFFER |
| n5-expired-competitor.spolu | needlessUnknown | needlessUnknown | needlessUnknown | UNCERTAIN_OFFER |
| n5-other-variant.cena | silent | silent | silent | IDENTITY:MISSING_HTML_PRODUCT |
| n5-subheading-name.spolu | omitted | omitted | omitted | IDENTITY:MISSING_HTML_PRODUCT |
| n5-subheading-name.samostatne | omitted | omitted | omitted | IDENTITY:MISSING_HTML_PRODUCT |
| n5-price-after-discount.sleva | needlessUnknown | needlessUnknown | needlessUnknown | MISSING_OFFER_PERIOD |
| n5-price-after-discount.potom | needlessUnknown | needlessUnknown | needlessUnknown | UNCERTAIN_OFFER_PERIOD |
| n7-future-price-table.spolu | falseError | falseError | falseError | OFFER_MISMATCH |
| n7-current-price-table.spolu | correct | correct | correct | OFFER_MATCH |
| n6-required-199.podminky | correct | correct | correct | OFFER_MATCH |
| n6-required-199.cena | correct | correct | correct | OFFER_MATCH |
| n6-required-299.podminky | correct | correct | correct | OFFER_MATCH |
| n6-required-299.cena | correct | correct | correct | OFFER_MISMATCH |
| n6-excluded-bez-199.podminky | correct | correct | correct | OFFER_MISMATCH |
| n6-excluded-bez-199.cena | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER |
| n6-excluded-bez-299.podminky | correct | correct | correct | OFFER_MISMATCH |
| n6-excluded-bez-299.cena | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER |
| n6-excluded-nevyzaduje-199.podminky | falseMatch | falseMatch | falseMatch | OFFER_MATCH |
| n6-excluded-nevyzaduje-199.cena | falseMatch | falseMatch | falseMatch | OFFER_MATCH |
| n6-excluded-nevyzaduje-299.podminky | falseMatch | falseMatch | falseMatch | OFFER_MATCH |
| n6-excluded-nevyzaduje-299.cena | falseError | falseError | falseError | OFFER_MISMATCH |
| n6-excluded-nezahrnuje-199.podminky | falseMatch | falseMatch | falseMatch | OFFER_MATCH |
| n6-excluded-nezahrnuje-199.cena | falseMatch | falseMatch | falseMatch | OFFER_MATCH |
| n6-excluded-nezahrnuje-299.podminky | falseMatch | falseMatch | falseMatch | OFFER_MATCH |
| n6-excluded-nezahrnuje-299.cena | falseError | falseError | falseError | OFFER_MISMATCH |
| n6-excluded-nelze-199.podminky | falseMatch | falseMatch | falseMatch | OFFER_MATCH |
| n6-excluded-nelze-199.cena | falseMatch | falseMatch | falseMatch | OFFER_MATCH |
| n6-excluded-nelze-299.podminky | falseMatch | falseMatch | falseMatch | OFFER_MATCH |
| n6-excluded-nelze-299.cena | falseError | falseError | falseError | OFFER_MISMATCH |
| n6-optional-199.podminky | falseMatch | falseMatch | falseMatch | OFFER_MATCH |
| n6-optional-199.cena | falseMatch | falseMatch | falseMatch | OFFER_MATCH |
| n6-optional-299.podminky | falseMatch | falseMatch | falseMatch | OFFER_MATCH |
| n6-optional-299.cena | falseError | falseError | falseError | OFFER_MISMATCH |
| n6-none-199.podminky | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER |
| n6-none-199.cena | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER |
| n6-none-299.podminky | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER |
| n6-none-299.cena | justifiedUnknown | justifiedUnknown | justifiedUnknown | UNCERTAIN_OFFER |
| n8-open-panel-below-fold.cena | omitted | omitted | omitted | IDENTITY:AMBIGUOUS_PRODUCT |
| n8-open-panel-in-view.cena | correct | correct | correct | OFFER_MATCH |
| n8-closed-panel.cena | silent | silent | silent | IDENTITY:MISSING_HTML_PRODUCT |
| n9-unit-price.cena | needlessUnknown | needlessUnknown | needlessUnknown | AMBIGUOUS_OFFER |
| n9-unit-price-changed.cena | needlessUnknown | needlessUnknown | needlessUnknown | AMBIGUOUS_OFFER |
| n9-credit.cena | needlessUnknown | needlessUnknown | needlessUnknown | AMBIGUOUS_OFFER |
| n9-no-other-amount.cena | correct | correct | correct | OFFER_MATCH |
| n10-contradiction.platnost | falseMatch | falseMatch | falseMatch | ACTIVE |
| n10-expired.platnost | correct | correct | correct | EXPIRED |
| n10-active.platnost | correct | correct | correct | ACTIVE |
