# AXO Collector 1.1.2: opravy nálezů z re-review 1.1.1

Zdroj nálezů: [re-review 1.1.1](https://github.com/irisKaX/AXO-02/issues/2#issuecomment-7954843300). Zadání: [Issue #2](https://github.com/irisKaX/AXO-02/issues/2#issuecomment-7955430754). Výchozí commit: `832e004`. Regresní testy byly zapsány před opravou v samostatném commitu `2daaa3c`.

Autor oprav je zároveň autorem nálezů. Tento protokol proto není nezávislé review.

| Nález | Příčina v 1.1.1 | Oprava |
| --- | --- | --- |
| N2, únik údajů | Názvy polí se porovnávaly jako celek, popisek a hodnota jen v jednom prvku | Název se posuzuje po slovech. Páruje se `th/td`, `dt/dd`, `label` a sousední bloky. Kontakt rozdělený do více prvků se maskuje celý |
| N3, mazání běžných dat | Při shodě se zahodil celý text nebo prvek | Hledá se přesný rozsah a nahradí se jen ten. IBAN a karta se ověřují kontrolními číslicemi, EAN, modely, hash názvy a data URI zůstávají |
| N8, částky | Sestupná dvojice čísel se brala jako rozsah | Rozsah musí růst. Sporný zápis má `amountStatus: ambiguous` a `alternatives` |
| R1, název produktu | Za název se vzal nejbližší nadpis | Podnadpisy, otázky a ceny nejsou název. `offer.name` je jen u doložené karty, jinak je prázdný s `nameStatus: unknown` |
| R2, výkon tabulek | Popisky se hledaly znovu pro každou buňku | Index řádků a sloupců, sdílená mezipaměť nadpisů |

## Ověření

- Node 24/24. Sady `collector`, `security`, `dom`, `prices`, `images`, `live_guard`, `run` a `context` prošly.
- Živě `oneplay`, `hbo-a-max`, `internet` a `mobilni-tarify` při 1048 px/DPR 2 a 390 px/DPR 1: počty záznamů ve všech sledovaných skupinách jsou stejné jako v 1.1.1. ID odkazů po otevření FAQ zůstala stejná. Falešné maskování 3–7 obrázků na třech stránkách zmizelo.
- HBO Max: 14 cen v kartách se správným názvem, 7 běžných a 7 akčních.
- `tests/live.py` prošel na `internet` a `mobilni-tarify`. Test nově připouští v JSON-LD jen maskovanou infolinku, zbytek musí být shodný.
- Rozbalený ZIP se načetl v Chrome for Testing a analyzoval živou stránku Oneplay. Kontrola odkazů na kopii s předem uděleným přístupem poslala HEAD jen na `www.o2.cz`, přesměrování nenásledovala.

| Doba sběru, medián | 1.1.1 | 1.1.2 |
| --- | --- | --- |
| Tabulka 900 × 4 | 3 780 ms | 399 ms |
| 1 000 karet | 778 ms | 903 ms |
| Živé stránky | 248–299 ms | 276–375 ms |

Živé stránky jsou o 11–25 % pomalejší (nejvýše o 76 ms). Je to cena přesnějšího maskování.

## Omezení

- Maskování je heuristika. Neodhalí například `Heslo je X` nebo `Heslo - X` bez dvojtečky, `Klíč: X`, hodnotu bez popisku, parametry `?kod=` a `?refresh=` ani atribut `value` v HTML vypsaném jako text. Snímky z přihlášených stránek nelze považovat za anonymní.
- Veřejná infolinka se záměrně maskuje jako každý telefon.
- `offer.name` je nadpis karty. Na stránce `internet` je to „Rychlost až 2000 Mb/s“, tedy ne obchodní název tarifu.
- Cena umístěná před prvním nadpisem zůstává bez kontextu.

## Neověřeno

- `tests/live.py` na `oneplay` a `hbo-a-max`: v testovacím prostředí časový limit. Stránky byly ověřeny jiným skriptem.
- `tests/run.py --native`: prostředí nepovoluje `Extensions.triggerAction`.
- Archiv HBO Max (`tests/hbo.py`, neveřejné podklady), fyzické kliknutí na ikonu, dialog oprávnění a přihlášené stránky.

Beze změny: `ui.js`, `index.html`, `style.css`, `worker.js`, `http.js`, `analyze.js` a rozsah oprávnění.

SHA-256 balíčku `AXO-1.1.2.zip`: `fd296118d63118390183218706b2ab51a57e3bc4e199c48b2c36823b97d883cf`
