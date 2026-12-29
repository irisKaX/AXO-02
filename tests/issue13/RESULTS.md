# Regrese k #13: každý test na původním a opraveném kandidátovi

Testy z commitu `3fed047` spuštěné nad zdroji Collectoru 1.1.6 a Analyzeru 1.1.0 (`c1fea316`) a nad opraveným kandidátem. Název testu začíná číslem nálezu a zároveň říká správné očekávání. „chybí nové pole“ znamená, že původní kandidát prošel až ke kontrole `priceSummary` nebo jiného pole, které tehdy neexistovalo. Takový řádek nedokládá chybu čtení.

| Soubor | Testů | Původně prošlo | Původně selhalo | z toho jen chybí nové pole | Po opravě prošlo |
|---|--:|--:|--:|--:|--:|
| privacy.mjs | 16 | 2 | 14 | 0 | 16 |
| prices.mjs | 45 | 11 | 34 | 0 | 45 |
| visibility.mjs | 59 | 25 | 34 | 0 | 59 |
| terms.mjs | 97 | 41 | 56 | 0 | 97 |
| counters.mjs | 27 | 15 | 12 | 0 | 27 |
| contract.mjs | 13 | 1 | 12 | 5 | 13 |
| oneplay.mjs | 15 | 0 | 15 | 15 | 15 |

## privacy.mjs

| ID a očekávání | Původně | Po opravě |
|---|---|---|
| 01-a every phrasing with every value is hidden | SELHAL | prošel |
| 01-b instructions about passwords and offers stay word for word | prošel | prošel |
| 01-c one text: no part of the value in the snapshot or the report, the price stays | SELHAL | prošel |
| 01-c value in bold: no part of the value in the snapshot or the report, the price stays | SELHAL | prošel |
| 01-c value in two elements: no part of the value in the snapshot or the report, the price stays | SELHAL | prošel |
| 01-c value with a soft break: no part of the value in the snapshot or the report, the price stays | SELHAL | prošel |
| 01-c value in nested spans: no part of the value in the snapshot or the report, the price stays | SELHAL | prošel |
| 01-c every word its own element: no part of the value in the snapshot or the report, the price stays | SELHAL | prošel |
| 01-c after a line break: no part of the value in the snapshot or the report, the price stays | SELHAL | prošel |
| 01-c source wrapped: no part of the value in the snapshot or the report, the price stays | SELHAL | prošel |
| 01-c hard spaces: no part of the value in the snapshot or the report, the price stays | SELHAL | prošel |
| 01-c list item, cell and heading: no part of the value in the snapshot or the report, the price stays | SELHAL | prošel |
| 01-d label and value in separate blocks | SELHAL | prošel |
| 01-e metadata, structured data, alt, links and attributes, desktop | SELHAL | prošel |
| 01-e metadata, structured data, alt, links and attributes, mobile | SELHAL | prošel |
| 01-f public sentences keep their words and prices on the page | prošel | prošel |

## prices.mjs

| ID a očekávání | Původně | Po opravě |
|---|---|---|
| 02 s, own strong, desktop | SELHAL | prošel |
| 02 del, own strong, desktop | SELHAL | prošel |
| 02 class without a style, desktop | SELHAL | prošel |
| 02 one strong, desktop | SELHAL | prošel |
| 02 one strong, no space, desktop | SELHAL | prošel |
| 02 one strong, del, desktop | SELHAL | prošel |
| 02 hard space, desktop | SELHAL | prošel |
| 02 both have a currency, desktop | prošel | prošel |
| 02 block around the old one, desktop | SELHAL | prošel |
| 02 two digits, desktop | SELHAL | prošel |
| 02 thousands, desktop | SELHAL | prošel |
| 02 thousands, one strong, desktop | SELHAL | prošel |
| 02 thousands both, desktop | SELHAL | prošel |
| 02 style only, own currencies, desktop | SELHAL | prošel |
| 02 style only, one currency, desktop | SELHAL | prošel |
| 02 style on a parent, desktop | SELHAL | prošel |
| 02 style from a class, desktop | SELHAL | prošel |
| 02 new price first, desktop | prošel | prošel |
| 02 old number split, desktop | SELHAL | prošel |
| 02 really one number, desktop | prošel | prošel |
| 02 one number in two elements, desktop | prošel | prošel |
| 02 digits in two elements, desktop | prošel | prošel |
| 02 s, own strong, mobile | SELHAL | prošel |
| 02 del, own strong, mobile | SELHAL | prošel |
| 02 class without a style, mobile | SELHAL | prošel |
| 02 one strong, mobile | SELHAL | prošel |
| 02 one strong, no space, mobile | SELHAL | prošel |
| 02 one strong, del, mobile | SELHAL | prošel |
| 02 hard space, mobile | SELHAL | prošel |
| 02 both have a currency, mobile | prošel | prošel |
| 02 block around the old one, mobile | SELHAL | prošel |
| 02 two digits, mobile | SELHAL | prošel |
| 02 thousands, mobile | SELHAL | prošel |
| 02 thousands, one strong, mobile | SELHAL | prošel |
| 02 thousands both, mobile | SELHAL | prošel |
| 02 style only, own currencies, mobile | SELHAL | prošel |
| 02 style only, one currency, mobile | SELHAL | prošel |
| 02 style on a parent, mobile | SELHAL | prošel |
| 02 style from a class, mobile | SELHAL | prošel |
| 02 new price first, mobile | prošel | prošel |
| 02 old number split, mobile | SELHAL | prošel |
| 02 really one number, mobile | prošel | prošel |
| 02 one number in two elements, mobile | prošel | prošel |
| 02 digits in two elements, mobile | prošel | prošel |
| 02 an old price keeps its evidence in every text that repeats it | prošel | prošel |

## visibility.mjs

| ID a očekávání | Původně | Po opravě |
|---|---|---|
| 03 covered: z-index 1 and 2, desktop | SELHAL | prošel |
| 03 covered: another first class, desktop | SELHAL | prošel |
| 03 covered: z-index auto, desktop | SELHAL | prošel |
| 03 covered: reversed in the DOM, desktop | SELHAL | prošel |
| 03 covered: no class in common, desktop | SELHAL | prošel |
| 03 covered: background on a child, desktop | SELHAL | prošel |
| 03 covered: wrapped twice, desktop | SELHAL | prošel |
| 03 covered: one grid cell, desktop | SELHAL | prošel |
| 03 covered: pulled up by a margin, desktop | SELHAL | prošel |
| 03 covered: pointer-events none, desktop | SELHAL | prošel |
| 03 covered: opacity zero, desktop | prošel | prošel |
| 03 covered: almost transparent, desktop | SELHAL | prošel |
| 03 covered: transparent ink, desktop | SELHAL | prošel |
| 03 covered: transparent colour, desktop | SELHAL | prošel |
| 03 seen: an empty transparent layer on top, desktop | prošel | prošel |
| 03 seen: a transparent slide on top, desktop | SELHAL | prošel |
| 03 seen: gradient ink, desktop | prošel | prošel |
| 03 seen: gradient ink of the box, desktop | prošel | prošel |
| 03 seen: outlined letters, desktop | prošel | prošel |
| 03 seen: aria-hidden, desktop | prošel | prošel |
| 03 seen: aria-hidden card, desktop | SELHAL | prošel |
| 03 seen: a background below, desktop | prošel | prošel |
| 03 seen: a negative layer, desktop | prošel | prošel |
| 03 seen: side by side, desktop | prošel | prošel |
| 03 seen: a badge over the corner, desktop | prošel | prošel |
| 03 seen: a fixed bar, desktop | prošel | prošel |
| 03 scrolling changes nothing, desktop | SELHAL | prošel |
| 03 the active variant decides, desktop | prošel | prošel |
| 03 a sheet over the whole screen, desktop | SELHAL | prošel |
| 03 covered: z-index 1 and 2, mobile | SELHAL | prošel |
| 03 covered: another first class, mobile | SELHAL | prošel |
| 03 covered: z-index auto, mobile | SELHAL | prošel |
| 03 covered: reversed in the DOM, mobile | SELHAL | prošel |
| 03 covered: no class in common, mobile | SELHAL | prošel |
| 03 covered: background on a child, mobile | SELHAL | prošel |
| 03 covered: wrapped twice, mobile | SELHAL | prošel |
| 03 covered: one grid cell, mobile | SELHAL | prošel |
| 03 covered: pulled up by a margin, mobile | SELHAL | prošel |
| 03 covered: pointer-events none, mobile | SELHAL | prošel |
| 03 covered: opacity zero, mobile | prošel | prošel |
| 03 covered: almost transparent, mobile | SELHAL | prošel |
| 03 covered: transparent ink, mobile | SELHAL | prošel |
| 03 covered: transparent colour, mobile | SELHAL | prošel |
| 03 seen: an empty transparent layer on top, mobile | prošel | prošel |
| 03 seen: a transparent slide on top, mobile | SELHAL | prošel |
| 03 seen: gradient ink, mobile | prošel | prošel |
| 03 seen: gradient ink of the box, mobile | prošel | prošel |
| 03 seen: outlined letters, mobile | prošel | prošel |
| 03 seen: aria-hidden, mobile | prošel | prošel |
| 03 seen: aria-hidden card, mobile | SELHAL | prošel |
| 03 seen: a background below, mobile | prošel | prošel |
| 03 seen: a negative layer, mobile | prošel | prošel |
| 03 seen: side by side, mobile | prošel | prošel |
| 03 seen: a badge over the corner, mobile | prošel | prošel |
| 03 seen: a fixed bar, mobile | prošel | prošel |
| 03 scrolling changes nothing, mobile | SELHAL | prošel |
| 03 the active variant decides, mobile | prošel | prošel |
| 03 a sheet over the whole screen, mobile | SELHAL | prošel |
| 03 pages that differ only in classes and z-index are one picture | prošel | prošel |

## terms.mjs

| ID a očekávání | Původně | Po opravě |
|---|---|---|
| 04 FAQ per month, desktop | prošel | prošel |
| 04 FAQ per month, one more, desktop | prošel | prošel |
| 04 FAQ without a period, desktop | prošel | prošel |
| 04 FAQ per year, same number, desktop | SELHAL | prošel |
| 04 FAQ per year, twelve times, desktop | SELHAL | prošel |
| 04 FAQ for a message, desktop | SELHAL | prošel |
| 04 FAQ from another tax basis, desktop | prošel | prošel |
| 04 FAQ of the same tax basis, desktop | prošel | prošel |
| 04 FAQ in another currency, desktop | prošel | prošel |
| 04 FAQ starting price, desktop | SELHAL | prošel |
| 04 FAQ from a day to come, day first, desktop | prošel | prošel |
| 04 FAQ from a day to come, day last, desktop | prošel | prošel |
| 04 month and year side by side, desktop | SELHAL | prošel |
| 04 data per month, desktop | prošel | prošel |
| 04 data per month, one more, desktop | prošel | prošel |
| 04 data per year, desktop | prošel | prošel |
| 04 data for the whole, card per GB, desktop | SELHAL | prošel |
| 04 data for the whole, card per SMS, desktop | prošel | prošel |
| 04 data per month, card once, desktop | SELHAL | prošel |
| 04 data from a day to come, desktop | SELHAL | prošel |
| 04 data to a past day, desktop | SELHAL | prošel |
| 04 the same amount from a day to come, desktop | SELHAL | prošel |
| 04 data from a past day, desktop | prošel | prošel |
| 04 data of another service, desktop | prošel | prošel |
| 04 card from a day to come, desktop | SELHAL | prošel |
| 04 card to a past day, desktop | SELHAL | prošel |
| 04 FAQ per month, mobile | prošel | prošel |
| 04 FAQ per month, one more, mobile | prošel | prošel |
| 04 FAQ without a period, mobile | prošel | prošel |
| 04 FAQ per year, same number, mobile | SELHAL | prošel |
| 04 FAQ per year, twelve times, mobile | SELHAL | prošel |
| 04 FAQ for a message, mobile | SELHAL | prošel |
| 04 FAQ from another tax basis, mobile | prošel | prošel |
| 04 FAQ of the same tax basis, mobile | prošel | prošel |
| 04 FAQ in another currency, mobile | prošel | prošel |
| 04 FAQ starting price, mobile | SELHAL | prošel |
| 04 FAQ from a day to come, day first, mobile | prošel | prošel |
| 04 FAQ from a day to come, day last, mobile | prošel | prošel |
| 04 month and year side by side, mobile | SELHAL | prošel |
| 04 data per month, mobile | prošel | prošel |
| 04 data per month, one more, mobile | prošel | prošel |
| 04 data per year, mobile | prošel | prošel |
| 04 data for the whole, card per GB, mobile | SELHAL | prošel |
| 04 data for the whole, card per SMS, mobile | prošel | prošel |
| 04 data per month, card once, mobile | SELHAL | prošel |
| 04 data from a day to come, mobile | SELHAL | prošel |
| 04 data to a past day, mobile | SELHAL | prošel |
| 04 the same amount from a day to come, mobile | SELHAL | prošel |
| 04 data from a past day, mobile | prošel | prošel |
| 04 data of another service, mobile | prošel | prošel |
| 04 card from a day to come, mobile | SELHAL | prošel |
| 04 card to a past day, mobile | SELHAL | prošel |
| 04 every statement that decides nothing keeps its reason | SELHAL | prošel |
| 04 a declared price decides from midnight in Prague | SELHAL | prošel |
| 05 first 317, then 490: one line, desktop | SELHAL | prošel |
| 05 first 317, then 490: one line, no comma, desktop | SELHAL | prošel |
| 05 first 317, then 490: one line, a pak, desktop | SELHAL | prošel |
| 05 first 317, then 490: line break, desktop | prošel | prošel |
| 05 first 317, then 490: spans, desktop | SELHAL | prošel |
| 05 first 317, then 490: paragraphs, desktop | prošel | prošel |
| 05 first 317, then 490: paragraphs in one box, desktop | prošel | prošel |
| 05 first 317, then 490: bold amounts, desktop | SELHAL | prošel |
| 05 first 317, then 490: two boxes, desktop | prošel | prošel |
| 05 first 317, then 490: two boxes, words in labels, desktop | SELHAL | prošel |
| 05 first 317, then 490: two boxes, from a month, desktop | SELHAL | prošel |
| 05 399 from February: date in the line, desktop | prošel | prošel |
| 05 399 from February: date in the label, desktop | SELHAL | prošel |
| 05 399 from February: date in the label with words, desktop | SELHAL | prošel |
| 05 399 from February: date below, desktop | SELHAL | prošel |
| 05 399 from February: date above, desktop | SELHAL | prošel |
| 05 399 from February: paragraphs, desktop | prošel | prošel |
| 05 first 317, then 490: one line, mobile | SELHAL | prošel |
| 05 first 317, then 490: one line, no comma, mobile | SELHAL | prošel |
| 05 first 317, then 490: one line, a pak, mobile | SELHAL | prošel |
| 05 first 317, then 490: line break, mobile | prošel | prošel |
| 05 first 317, then 490: spans, mobile | SELHAL | prošel |
| 05 first 317, then 490: paragraphs, mobile | prošel | prošel |
| 05 first 317, then 490: paragraphs in one box, mobile | prošel | prošel |
| 05 first 317, then 490: bold amounts, mobile | SELHAL | prošel |
| 05 first 317, then 490: two boxes, mobile | prošel | prošel |
| 05 first 317, then 490: two boxes, words in labels, mobile | SELHAL | prošel |
| 05 first 317, then 490: two boxes, from a month, mobile | SELHAL | prošel |
| 05 399 from February: date in the line, mobile | prošel | prošel |
| 05 399 from February: date in the label, mobile | SELHAL | prošel |
| 05 399 from February: date in the label with words, mobile | SELHAL | prošel |
| 05 399 from February: date below, mobile | SELHAL | prošel |
| 05 399 from February: date above, mobile | SELHAL | prošel |
| 05 399 from February: paragraphs, mobile | prošel | prošel |
| 05 a table keeps its meaning under a group header | SELHAL | prošel |
| 05 a group header with a date keeps the whole group for later | SELHAL | prošel |
| 05 a heading that explains something is no product | SELHAL | prošel |
| 04 a number of messages in the name of a tariff is no unit | prošel | prošel |
| 04 two amounts of one cell explain each other's tax, but only at a rate of VAT | SELHAL | prošel |
| 05 a prize in a table of results is no price of an offer | SELHAL | prošel |
| 04 a trial next to a monthly price without tax does not block the comparison | SELHAL | prošel |
| 05 the contents of a tariff named by its card title stay its price | SELHAL | prošel |
| 05 both ends of a range in words | SELHAL | prošel |

## counters.mjs

| ID a očekávání | Původně | Po opravě |
|---|---|---|
| 06 as the server sent it: 110 against 110 | SELHAL | prošel |
| 06 two reads of one context around the animation: 110 against 110 | prošel | prošel |
| 06 first read while it is running: 110 against 110 | prošel | prošel |
| 06 as the server sent it: 108 against 110 | SELHAL | prošel |
| 06 two reads of one context around the animation: 108 against 110 | prošel | prošel |
| 06 first read while it is running: 108 against 110 | prošel | prošel |
| 06 as the server sent it: 3 against 3 | SELHAL | prošel |
| 06 two reads of one context around the animation: 3 against 3 | prošel | prošel |
| 06 first read while it is running: 3 against 3 | prošel | prošel |
| 06 as the server sent it: 1 against 2 | SELHAL | prošel |
| 06 two reads of one context around the animation: 1 against 2 | SELHAL | prošel |
| 06 as the server sent it: 640 against 640 | SELHAL | prošel |
| 06 two reads of one context around the animation: 640 against 640 | prošel | prošel |
| 06 first read while it is running: 640 against 640 | prošel | prošel |
| 06 as the server sent it: 641 against 640 | SELHAL | prošel |
| 06 two reads of one context around the animation: 641 against 640 | prošel | prošel |
| 06 first read while it is running: 641 against 640 | prošel | prošel |
| 06 a real zero: from the server, after the component, against 110 and 0 | SELHAL | prošel |
| 06 a zero before the animation is no zero | prošel | prošel |
| 06 a pause of the component at 58 decides nothing, the end does | SELHAL | prošel |
| 06 another animation: 58, pause, 110, long rest | SELHAL | prošel |
| 06 the same text written again and again is no movement | SELHAL | prošel |
| 06 a new context has no history and says so | prošel | prošel |
| 06 a new document starts from the beginning | prošel | prošel |
| 06 a change after the end and a replaced element lose the proof | prošel | prošel |
| 06 more counters than can be watched are reported | SELHAL | prošel |
| 06 a snapshot of 1.1.6 that only saw a pause decides nothing | prošel | prošel |

## contract.mjs

| ID a očekávání | Původně | Po opravě |
|---|---|---|
| 07 card: a reference that leads nowhere names nothing | SELHAL | prošel |
| 07 table: a reference that leads nowhere names nothing | SELHAL | prošel |
| 07 block: a reference that leads nowhere names nothing | SELHAL | prošel |
| 07 a table inside a card cannot borrow a foreign row | SELHAL | prošel |
| 07 an unusable rectangle decides nowhere | SELHAL | prošel |
| 07 an unknown producer version is refused | prošel | prošel |
| 09 one contradiction of the FAQ is one result, counted and traceable | chybí nové pole | prošel |
| 09 two independent sources are two contradictions of one price | SELHAL | prošel |
| 09 a repeated statement is one finding with all its evidence | chybí nové pole | prošel |
| 09 an offer shown in a card and in a table is contradicted once | chybí nové pole | prošel |
| 09 statements that disagree with each other are no contradiction of the card | chybí nové pole | prošel |
| 09 a confirmation and an announcement are results as well | SELHAL | prošel |
| 09 the state of the answer changes no count | chybí nové pole | prošel |

## oneplay.mjs

| ID a očekávání | Původně | Po opravě |
|---|---|---|
| 3.1 desktop, FAQ closed, without structured data: 199 is valid and the bundle has no amount | chybí nové pole | prošel |
| 3.1 desktop, FAQ closed, with structured data: 199 is valid and the bundle has no amount | chybí nové pole | prošel |
| 3.1 desktop, FAQ open, without structured data: 199 is valid and the bundle has no amount | chybí nové pole | prošel |
| 3.1 desktop, FAQ open, with structured data: 199 is valid and the bundle has no amount | chybí nové pole | prošel |
| 3.1 desktop, FAQ missing, without structured data: 199 is valid and the bundle has no amount | chybí nové pole | prošel |
| 3.1 desktop, FAQ missing, with structured data: 199 is valid and the bundle has no amount | chybí nové pole | prošel |
| 3.1 mobile, FAQ closed, without structured data: 199 is valid and the bundle has no amount | chybí nové pole | prošel |
| 3.1 mobile, FAQ closed, with structured data: 199 is valid and the bundle has no amount | chybí nové pole | prošel |
| 3.1 mobile, FAQ open, without structured data: 199 is valid and the bundle has no amount | chybí nové pole | prošel |
| 3.1 mobile, FAQ open, with structured data: 199 is valid and the bundle has no amount | chybí nové pole | prošel |
| 3.1 mobile, FAQ missing, without structured data: 199 is valid and the bundle has no amount | chybí nové pole | prošel |
| 3.1 mobile, FAQ missing, with structured data: 199 is valid and the bundle has no amount | chybí nové pole | prošel |
| 3.1 the announced price becomes a contradiction exactly at midnight in Prague | chybí nové pole | prošel |
| 3.1 the card moved to 249 and the structured data stayed behind | chybí nové pole | prošel |
| 3.1 two wrong declarations at once are both found and change nothing on the card | chybí nové pole | prošel |

## evaluator.mjs

Zkouší samotné hodnocení, původní hodnotitel má jiné rozhraní. Záměnu „Jantar 100 GB bez DPH“ za „Jantar s DPH“ podle review i vlastní reprodukce přijal jako správné čtení.

- 08 the same price of another offer is not the expected one: prošel
- 08 every offer is counted once and what nobody expected is reported: prošel
- 08 a missing label is listed, a foreign one fails: prošel
- 08 the verdict is judged apart from the reading: prošel
- 08 a correct verdict that became unknown is a regression by ID: prošel
- 08 an unmeasured page never ends like a success: prošel
- 08 two cards that swapped their equal prices are found by their place: prošel
