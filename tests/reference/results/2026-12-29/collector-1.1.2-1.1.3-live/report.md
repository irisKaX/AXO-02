# AXO · živý běh nad www.o2.cz

Spuštěno 2026-12-29T09:48:41.357Z (UTC). Nástroj 8f45ec0542d494de827abd650e15b20519648bdc.

| Kandidát | Collector | SHA Collectoru | Analyzer | SHA Analyzeru |
| --- | --- | --- | --- | --- |
| výchozí | 1.1.2 | 0745cf2418ae9b0798190bdc8e7e9548221633e1 | 1.0.2 | 0745cf2418ae9b0798190bdc8e7e9548221633e1 |
| kandidát | 1.1.3 | 45f025125c061d5dd826544187ee02f8784afd77 | 1.0.2 | 0745cf2418ae9b0798190bdc8e7e9548221633e1 |

> Verze Collectoru byla pro Analyzer v testu přepsána na 1.1.2. Bez toho Analyzer novější verzi odmítne.

## Výsledky · výchozí

### Unikátní tvrzení podle stavu stránky

Každé ID jednou. Při rozdílu mezi velikostmi okna platí horší výsledek.

| Stav | ID | Pokrytí rozhodnutelných | Přesnost rozhodnutí | Falešné shody | Falešné chyby | Zbytečné UNKNOWN | Opomenuto | Oprávněné UNKNOWN | Neurčité bez výsledku | Duplicity | Změna webu |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| initial | 425 | 59/375 (16 %) | 59/64 (92 %) | 1 | 4 | 23 | 293 | 15 | 27 | 0 | 0 |
| settled | 425 | 63/386 (16 %) | 63/64 (98 %) | 1 | 0 | 23 | 300 | 11 | 20 | 0 | 0 |
| cards-in-view | 416 | 56/379 (15 %) | 56/57 (98 %) | 1 | 0 | 29 | 294 | 11 | 20 | 0 | 0 |
| faq-open | 425 | 63/386 (16 %) | 63/64 (98 %) | 1 | 0 | 23 | 300 | 11 | 20 | 0 | 0 |

### Podle druhu údaje, ustálená stránka

| Druh | ID | Pokrytí rozhodnutelných | Přesnost rozhodnutí | Falešné shody | Falešné chyby | Zbytečné UNKNOWN | Opomenuto | Oprávněné UNKNOWN | Neurčité bez výsledku | Duplicity | Změna webu |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| amount | 88 | 0/80 (0 %) | nepoužitelné (0/0) | 0 | 0 | 7 | 73 | 7 | 1 | 0 | 0 |
| currency | 80 | 0/80 (0 %) | nepoužitelné (0/0) | 0 | 0 | 7 | 73 | 0 | 0 | 0 | 0 |
| period | 53 | 0/46 (0 %) | nepoužitelné (0/0) | 0 | 0 | 0 | 46 | 0 | 7 | 0 | 0 |
| conditions | 40 | 0/27 (0 %) | nepoužitelné (0/0) | 0 | 0 | 3 | 24 | 4 | 9 | 0 | 0 |
| basis | 21 | 0/21 (0 %) | nepoužitelné (0/0) | 0 | 0 | 0 | 21 | 0 | 0 | 0 | 0 |
| property | 68 | 4/61 (7 %) | 4/4 (100 %) | 0 | 0 | 4 | 53 | 0 | 3 | 0 | 0 |
| text | 30 | 30/30 (100 %) | 30/30 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| h1 | 15 | 15/15 (100 %) | 15/15 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| role | 8 | 0/8 (0 %) | nepoužitelné (0/0) | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 0 |
| validity | 10 | 9/9 (100 %) | 9/10 (90 %) | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| validity-text | 1 | 0/1 (0 %) | nepoužitelné (0/0) | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 |
| alt | 5 | 5/5 (100 %) | 5/5 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| declaration | 3 | nepoužitelné (0/0) | nepoužitelné (0/0) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| meta | 3 | 0/3 (0 %) | nepoužitelné (0/0) | 0 | 0 | 2 | 1 | 0 | 0 | 0 | 0 |

### Unikátní nabídky, ustálená stránka

Stejný tarif na více stránkách se počítá jednou. Cenových údajů 88, unikátních nabídek 84, z toho na více stránkách 4.

| Nabídky | Pokrytí rozhodnutelných | Přesnost rozhodnutí | Falešné shody | Falešné chyby | Zbytečné UNKNOWN | Opomenuto | Oprávněné UNKNOWN | Neurčité bez výsledku | Duplicity | Změna webu |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 84 | 0/76 (0 %) | nepoužitelné (0/0) | 0 | 0 | 7 | 69 | 7 | 1 | 0 | 0 |

### Ladicí a kontrolní stránky, ustálený stav

| Skupina | ID | Pokrytí rozhodnutelných | Přesnost rozhodnutí | Falešné shody | Falešné chyby | Zbytečné UNKNOWN | Opomenuto | Oprávněné UNKNOWN | Neurčité bez výsledku | Duplicity | Změna webu |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ladicí stránky | 383 | 54/349 (15 %) | 54/55 (98 %) | 1 | 0 | 23 | 272 | 11 | 15 | 0 | 0 |
| nezávislá kontrola | 42 | 9/37 (24 %) | 9/9 (100 %) | 0 | 0 | 0 | 28 | 0 | 5 | 0 | 0 |

### Jednotlivé běhy

| Stránka | Okno | Stav | ID | Pokrytí rozhodnutelných | Přesnost rozhodnutí | Falešné shody | Falešné chyby | Zbytečné UNKNOWN | Opomenuto | Oprávněné UNKNOWN | Neurčité bez výsledku | Duplicity | Změna webu |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| bezdratovy-internet | desktop | initial | 75 | 3/75 (4 %) | 3/3 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| bezdratovy-internet | desktop | settled | 75 | 3/75 (4 %) | 3/3 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| bezdratovy-internet | desktop | cards-in-view | 75 | 3/75 (4 %) | 3/3 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| bezdratovy-internet | desktop | faq-open | 75 | 3/75 (4 %) | 3/3 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| bezdratovy-internet | mobile | initial | 75 | 3/75 (4 %) | 3/3 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| bezdratovy-internet | mobile | settled | 75 | 3/75 (4 %) | 3/3 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| bezdratovy-internet | mobile | cards-in-view | 75 | 3/75 (4 %) | 3/3 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| bezdratovy-internet | mobile | faq-open | 75 | 3/75 (4 %) | 3/3 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| datamanie | desktop | initial | 39 | 5/35 (14 %) | 5/6 (83 %) | 1 | 0 | 0 | 30 | 0 | 3 | 0 | 0 |
| datamanie | desktop | settled | 39 | 5/35 (14 %) | 5/6 (83 %) | 1 | 0 | 0 | 30 | 0 | 3 | 0 | 0 |
| datamanie | desktop | cards-in-view | 39 | 5/35 (14 %) | 5/6 (83 %) | 1 | 0 | 0 | 30 | 0 | 3 | 0 | 0 |
| datamanie | desktop | faq-open | 39 | 5/35 (14 %) | 5/6 (83 %) | 1 | 0 | 0 | 30 | 0 | 3 | 0 | 0 |
| datamanie | mobile | initial | 39 | 5/35 (14 %) | 5/6 (83 %) | 1 | 0 | 0 | 30 | 0 | 3 | 0 | 0 |
| datamanie | mobile | settled | 39 | 5/35 (14 %) | 5/6 (83 %) | 1 | 0 | 0 | 30 | 0 | 3 | 0 | 0 |
| datamanie | mobile | cards-in-view | 39 | 5/35 (14 %) | 5/6 (83 %) | 1 | 0 | 0 | 30 | 0 | 3 | 0 | 0 |
| datamanie | mobile | faq-open | 39 | 5/35 (14 %) | 5/6 (83 %) | 1 | 0 | 0 | 30 | 0 | 3 | 0 | 0 |
| hbo-max | desktop | initial | 49 | 11/30 (37 %) | 11/15 (73 %) | 0 | 4 | 17 | 2 | 15 | 0 | 0 | 0 |
| hbo-max | desktop | settled | 49 | 15/34 (44 %) | 15/15 (100 %) | 0 | 0 | 17 | 2 | 11 | 0 | 0 | 0 |
| hbo-max | desktop | cards-in-view | 49 | 15/34 (44 %) | 15/15 (100 %) | 0 | 0 | 17 | 2 | 11 | 0 | 0 | 0 |
| hbo-max | desktop | faq-open | 49 | 15/34 (44 %) | 15/15 (100 %) | 0 | 0 | 17 | 2 | 11 | 0 | 0 | 0 |
| hbo-max | mobile | initial | 49 | 11/30 (37 %) | 11/15 (73 %) | 0 | 4 | 17 | 2 | 15 | 0 | 0 | 0 |
| hbo-max | mobile | settled | 49 | 15/34 (44 %) | 15/15 (100 %) | 0 | 0 | 17 | 2 | 11 | 0 | 0 | 0 |
| hbo-max | mobile | cards-in-view | 49 | 15/34 (44 %) | 15/15 (100 %) | 0 | 0 | 17 | 2 | 11 | 0 | 0 | 0 |
| hbo-max | mobile | faq-open | 49 | 15/34 (44 %) | 15/15 (100 %) | 0 | 0 | 17 | 2 | 11 | 0 | 0 | 0 |
| internet-na-cesty | desktop | initial | 18 | 3/14 (21 %) | 3/3 (100 %) | 0 | 0 | 0 | 11 | 0 | 4 | 0 | 0 |
| internet-na-cesty | desktop | settled | 18 | 3/14 (21 %) | 3/3 (100 %) | 0 | 0 | 0 | 11 | 0 | 4 | 0 | 0 |
| internet-na-cesty | desktop | cards-in-view | 18 | 3/14 (21 %) | 3/3 (100 %) | 0 | 0 | 0 | 11 | 0 | 4 | 0 | 0 |
| internet-na-cesty | desktop | faq-open | 18 | 3/14 (21 %) | 3/3 (100 %) | 0 | 0 | 0 | 11 | 0 | 4 | 0 | 0 |
| internet-na-cesty | mobile | initial | 18 | 3/14 (21 %) | 3/3 (100 %) | 0 | 0 | 0 | 11 | 0 | 4 | 0 | 0 |
| internet-na-cesty | mobile | settled | 18 | 3/14 (21 %) | 3/3 (100 %) | 0 | 0 | 0 | 11 | 0 | 4 | 0 | 0 |
| internet-na-cesty | mobile | cards-in-view | 18 | 3/14 (21 %) | 3/3 (100 %) | 0 | 0 | 0 | 11 | 0 | 4 | 0 | 0 |
| internet-na-cesty | mobile | faq-open | 18 | 3/14 (21 %) | 3/3 (100 %) | 0 | 0 | 0 | 11 | 0 | 4 | 0 | 0 |
| internet | desktop | initial | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| internet | desktop | settled | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| internet | desktop | cards-in-view | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| internet | desktop | faq-open | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| internet | mobile | initial | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| internet | mobile | settled | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| internet | mobile | cards-in-view | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| internet | mobile | faq-open | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| machine-tarify | desktop | initial | 17 | 3/17 (18 %) | 3/3 (100 %) | 0 | 0 | 0 | 14 | 0 | 0 | 0 | 0 |
| machine-tarify | desktop | settled | 17 | 3/17 (18 %) | 3/3 (100 %) | 0 | 0 | 0 | 14 | 0 | 0 | 0 | 0 |
| machine-tarify | desktop | cards-in-view | 17 | 3/17 (18 %) | 3/3 (100 %) | 0 | 0 | 0 | 14 | 0 | 0 | 0 | 0 |
| machine-tarify | desktop | faq-open | 17 | 3/17 (18 %) | 3/3 (100 %) | 0 | 0 | 0 | 14 | 0 | 0 | 0 | 0 |
| machine-tarify | mobile | initial | 17 | 3/17 (18 %) | 3/3 (100 %) | 0 | 0 | 0 | 14 | 0 | 0 | 0 | 0 |
| machine-tarify | mobile | settled | 17 | 3/17 (18 %) | 3/3 (100 %) | 0 | 0 | 0 | 14 | 0 | 0 | 0 | 0 |
| machine-tarify | mobile | cards-in-view | 17 | 3/17 (18 %) | 3/3 (100 %) | 0 | 0 | 0 | 14 | 0 | 0 | 0 | 0 |
| machine-tarify | mobile | faq-open | 17 | 3/17 (18 %) | 3/3 (100 %) | 0 | 0 | 0 | 14 | 0 | 0 | 0 | 0 |
| mobilni-tarify | desktop | initial | 32 | 3/27 (11 %) | 3/3 (100 %) | 0 | 0 | 0 | 24 | 0 | 5 | 0 | 0 |
| mobilni-tarify | desktop | settled | 32 | 3/27 (11 %) | 3/3 (100 %) | 0 | 0 | 0 | 24 | 0 | 5 | 0 | 0 |
| mobilni-tarify | desktop | cards-in-view | 32 | 3/27 (11 %) | 3/3 (100 %) | 0 | 0 | 0 | 24 | 0 | 5 | 0 | 0 |
| mobilni-tarify | desktop | faq-open | 32 | 3/27 (11 %) | 3/3 (100 %) | 0 | 0 | 0 | 24 | 0 | 5 | 0 | 0 |
| mobilni-tarify | mobile | initial | 32 | 3/27 (11 %) | 3/3 (100 %) | 0 | 0 | 0 | 24 | 0 | 5 | 0 | 0 |
| mobilni-tarify | mobile | settled | 32 | 3/27 (11 %) | 3/3 (100 %) | 0 | 0 | 0 | 24 | 0 | 5 | 0 | 0 |
| mobilni-tarify | mobile | cards-in-view | 32 | 3/27 (11 %) | 3/3 (100 %) | 0 | 0 | 0 | 24 | 0 | 5 | 0 | 0 |
| mobilni-tarify | mobile | faq-open | 32 | 3/27 (11 %) | 3/3 (100 %) | 0 | 0 | 0 | 24 | 0 | 5 | 0 | 0 |
| o2-mesh | desktop | initial | 4 | 3/3 (100 %) | 3/3 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| o2-mesh | desktop | settled | 4 | 3/3 (100 %) | 3/3 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| o2-mesh | desktop | faq-open | 4 | 3/3 (100 %) | 3/3 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| o2-mesh | mobile | initial | 4 | 3/3 (100 %) | 3/3 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| o2-mesh | mobile | settled | 4 | 3/3 (100 %) | 3/3 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| o2-mesh | mobile | faq-open | 4 | 3/3 (100 %) | 3/3 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| oneplay-sport | desktop | initial | 20 | 3/16 (19 %) | 3/3 (100 %) | 0 | 0 | 0 | 13 | 0 | 4 | 0 | 0 |
| oneplay-sport | desktop | settled | 20 | 3/18 (17 %) | 3/3 (100 %) | 0 | 0 | 0 | 15 | 0 | 2 | 0 | 0 |
| oneplay-sport | desktop | cards-in-view | 20 | 3/18 (17 %) | 3/3 (100 %) | 0 | 0 | 0 | 15 | 0 | 2 | 0 | 0 |
| oneplay-sport | desktop | faq-open | 20 | 3/18 (17 %) | 3/3 (100 %) | 0 | 0 | 0 | 15 | 0 | 2 | 0 | 0 |
| oneplay-sport | mobile | initial | 20 | 3/16 (19 %) | 3/3 (100 %) | 0 | 0 | 0 | 13 | 0 | 4 | 0 | 0 |
| oneplay-sport | mobile | settled | 20 | 3/18 (17 %) | 3/3 (100 %) | 0 | 0 | 0 | 15 | 0 | 2 | 0 | 0 |
| oneplay-sport | mobile | cards-in-view | 20 | 3/18 (17 %) | 3/3 (100 %) | 0 | 0 | 0 | 15 | 0 | 2 | 0 | 0 |
| oneplay-sport | mobile | faq-open | 20 | 3/18 (17 %) | 3/3 (100 %) | 0 | 0 | 0 | 15 | 0 | 2 | 0 | 0 |
| oneplay | desktop | initial | 39 | 4/29 (14 %) | 4/4 (100 %) | 0 | 0 | 2 | 23 | 0 | 10 | 0 | 0 |
| oneplay | desktop | settled | 39 | 4/34 (12 %) | 4/4 (100 %) | 0 | 0 | 2 | 28 | 0 | 5 | 0 | 0 |
| oneplay | desktop | cards-in-view | 39 | 4/34 (12 %) | 4/4 (100 %) | 0 | 0 | 2 | 28 | 0 | 5 | 0 | 0 |
| oneplay | desktop | faq-open | 39 | 4/34 (12 %) | 4/4 (100 %) | 0 | 0 | 2 | 28 | 0 | 5 | 0 | 0 |
| oneplay | mobile | initial | 39 | 4/29 (14 %) | 4/4 (100 %) | 0 | 0 | 2 | 23 | 0 | 10 | 0 | 0 |
| oneplay | mobile | settled | 39 | 4/34 (12 %) | 4/4 (100 %) | 0 | 0 | 2 | 28 | 0 | 5 | 0 | 0 |
| oneplay | mobile | cards-in-view | 39 | 4/34 (12 %) | 4/4 (100 %) | 0 | 0 | 2 | 28 | 0 | 5 | 0 | 0 |
| oneplay | mobile | faq-open | 39 | 4/34 (12 %) | 4/4 (100 %) | 0 | 0 | 2 | 28 | 0 | 5 | 0 | 0 |
| optika | desktop | initial | 76 | 4/76 (5 %) | 4/4 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| optika | desktop | settled | 76 | 4/76 (5 %) | 4/4 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| optika | desktop | cards-in-view | 76 | 4/76 (5 %) | 4/4 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| optika | desktop | faq-open | 76 | 4/76 (5 %) | 4/4 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| optika | mobile | initial | 76 | 4/76 (5 %) | 4/4 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| optika | mobile | settled | 76 | 4/76 (5 %) | 4/4 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| optika | mobile | cards-in-view | 76 | 4/76 (5 %) | 4/4 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| optika | mobile | faq-open | 76 | 4/76 (5 %) | 4/4 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| predplacena-karta | desktop | initial | 20 | 3/20 (15 %) | 3/3 (100 %) | 0 | 0 | 0 | 17 | 0 | 0 | 0 | 0 |
| predplacena-karta | desktop | settled | 20 | 3/20 (15 %) | 3/3 (100 %) | 0 | 0 | 0 | 17 | 0 | 0 | 0 | 0 |
| predplacena-karta | desktop | cards-in-view | 20 | 3/20 (15 %) | 3/3 (100 %) | 0 | 0 | 0 | 17 | 0 | 0 | 0 | 0 |
| predplacena-karta | desktop | faq-open | 20 | 3/20 (15 %) | 3/3 (100 %) | 0 | 0 | 0 | 17 | 0 | 0 | 0 | 0 |
| predplacena-karta | mobile | initial | 20 | 3/20 (15 %) | 3/3 (100 %) | 0 | 0 | 0 | 17 | 0 | 0 | 0 | 0 |
| predplacena-karta | mobile | settled | 20 | 3/20 (15 %) | 3/3 (100 %) | 0 | 0 | 0 | 17 | 0 | 0 | 0 | 0 |
| predplacena-karta | mobile | cards-in-view | 20 | 3/20 (15 %) | 3/3 (100 %) | 0 | 0 | 0 | 17 | 0 | 0 | 0 | 0 |
| predplacena-karta | mobile | faq-open | 20 | 3/20 (15 %) | 3/3 (100 %) | 0 | 0 | 0 | 17 | 0 | 0 | 0 | 0 |
| reklamace | desktop | initial | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| reklamace | desktop | settled | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| reklamace | desktop | faq-open | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| reklamace | mobile | initial | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| reklamace | mobile | settled | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| reklamace | mobile | faq-open | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| roaming | desktop | initial | 19 | 3/19 (16 %) | 3/3 (100 %) | 0 | 0 | 4 | 12 | 0 | 0 | 0 | 0 |
| roaming | desktop | settled | 19 | 3/19 (16 %) | 3/3 (100 %) | 0 | 0 | 4 | 12 | 0 | 0 | 0 | 0 |
| roaming | desktop | cards-in-view | 19 | 3/19 (16 %) | 3/3 (100 %) | 0 | 0 | 10 | 6 | 0 | 0 | 0 | 0 |
| roaming | desktop | faq-open | 19 | 3/19 (16 %) | 3/3 (100 %) | 0 | 0 | 4 | 12 | 0 | 0 | 0 | 0 |
| roaming | mobile | initial | 19 | 3/19 (16 %) | 3/3 (100 %) | 0 | 0 | 4 | 12 | 0 | 0 | 0 | 0 |
| roaming | mobile | settled | 19 | 3/19 (16 %) | 3/3 (100 %) | 0 | 0 | 4 | 12 | 0 | 0 | 0 | 0 |
| roaming | mobile | cards-in-view | 19 | 3/19 (16 %) | 3/3 (100 %) | 0 | 0 | 10 | 6 | 0 | 0 | 0 | 0 |
| roaming | mobile | faq-open | 19 | 3/19 (16 %) | 3/3 (100 %) | 0 | 0 | 4 | 12 | 0 | 0 | 0 | 0 |
| tarif-pro-seniory | desktop | initial | 7 | 3/6 (50 %) | 3/3 (100 %) | 0 | 0 | 0 | 3 | 0 | 1 | 0 | 0 |
| tarif-pro-seniory | desktop | settled | 7 | 3/6 (50 %) | 3/3 (100 %) | 0 | 0 | 0 | 3 | 0 | 1 | 0 | 0 |
| tarif-pro-seniory | desktop | cards-in-view | 7 | 3/6 (50 %) | 3/3 (100 %) | 0 | 0 | 0 | 3 | 0 | 1 | 0 | 0 |
| tarif-pro-seniory | desktop | faq-open | 7 | 3/6 (50 %) | 3/3 (100 %) | 0 | 0 | 0 | 3 | 0 | 1 | 0 | 0 |
| tarif-pro-seniory | mobile | initial | 7 | 3/6 (50 %) | 3/3 (100 %) | 0 | 0 | 0 | 3 | 0 | 1 | 0 | 0 |
| tarif-pro-seniory | mobile | settled | 7 | 3/6 (50 %) | 3/3 (100 %) | 0 | 0 | 0 | 3 | 0 | 1 | 0 | 0 |
| tarif-pro-seniory | mobile | cards-in-view | 7 | 3/6 (50 %) | 3/3 (100 %) | 0 | 0 | 0 | 3 | 0 | 1 | 0 | 0 |
| tarif-pro-seniory | mobile | faq-open | 7 | 3/6 (50 %) | 3/3 (100 %) | 0 | 0 | 0 | 3 | 0 | 1 | 0 | 0 |

### Falešné shody a chyby

| ID | Výsledek | Důvod AXO | AXO vidělo (HTML → deklarace) |
| --- | --- | --- | --- |
| datamanie.10gb.akcni.validity | falešná shoda | ACTIVE | "2026-12-29T09:48:48.298Z" → {"validThrough":"2027-09-30"} |
| hbo-max.komfort.kanaly | falešná chyba | VALUE_MISMATCH | "0" → "69" |
| hbo-max.extra-zabava.kanaly | falešná chyba | VALUE_MISMATCH | "0" → "110" |
| hbo-max.extra-sport.kanaly | falešná chyba | VALUE_MISMATCH | "0" → "106" |
| hbo-max.maximum.kanaly | falešná chyba | VALUE_MISMATCH | "0" → "156" |

### Proč rozhodnutelné případy zůstaly bez rozhodnutí

| Druh údaje | Důvod AXO | Kde se údaj ztratil | Počet ID | Příklad |
| --- | --- | --- | --- | --- |
| amount | IDENTITY:MISSING_HTML_PRODUCT | analyzer | 69 | bezdratovy-internet.250.sleva-samostatne.amount |
| currency | IDENTITY:MISSING_HTML_PRODUCT | analyzer | 69 | bezdratovy-internet.250.sleva-samostatne.currency |
| period | IDENTITY:MISSING_HTML_PRODUCT | analyzer | 42 | bezdratovy-internet.250.sleva-samostatne.period |
| property | IDENTITY:MISSING_HTML_PRODUCT | analyzer | 35 | bezdratovy-internet.250.stahovani |
| conditions | IDENTITY:MISSING_HTML_PRODUCT | analyzer | 24 | bezdratovy-internet.250.sleva-spolu.conditions |
| basis | NO_RULE | analyzer | 21 | bezdratovy-internet.250.sleva-spolu.basis |
| property | NO_RULE | analyzer | 18 | datamanie.neo.sms |
| role | IDENTITY:MISSING_HTML_PRODUCT | analyzer | 8 | datamanie.neo.bezna.role |
| amount | UNCERTAIN_OFFER | analyzer | 4 | hbo-max.komfort.samostatne.amount |
| currency | UNCERTAIN_OFFER | analyzer | 4 | hbo-max.komfort.samostatne.currency |
| amount | IDENTITY:AMBIGUOUS_PRODUCT | analyzer | 4 | roaming.3dny.cena.amount |
| currency | IDENTITY:AMBIGUOUS_PRODUCT | analyzer | 4 | roaming.3dny.cena.currency |
| period | IDENTITY:AMBIGUOUS_PRODUCT | analyzer | 4 | roaming.3dny.cena.period |
| property | UNVERIFIED_CONTEXT | analyzer | 4 | roaming.3dny.data |
| amount | AMBIGUOUS_OFFER | analyzer | 3 | hbo-max.extra-zabava.samostatne.amount |
| currency | AMBIGUOUS_OFFER | analyzer | 3 | hbo-max.extra-zabava.samostatne.currency |
| conditions | AMBIGUOUS_OFFER | analyzer | 3 | hbo-max.extra-zabava.spolu.conditions |
| meta | UNVERIFIED_CONTEXT | analyzer | 2 | oneplay.meta.title.cena |
| validity-text | NO_RULE | analyzer | 1 | datamanie.10gb.akcni.validity-text |
| meta | NO_RESULT | analyzer | 1 | oneplay.meta.title.kanaly |

### Ceny po jedné, ustálená stránka

| ID | HTML | Deklarace | Má vyjít | Výsledek | Důvod AXO | Vysvětlení |
| --- | --- | --- | --- | --- | --- | --- |
| bezdratovy-internet.250.sleva-samostatne.amount | 399 | 399 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.250.potom-samostatne.amount | 599 | 599 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.250.sleva-spolu.amount | 299 | 299 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.250.potom-spolu.amount | 499 | 499 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.100.sleva-samostatne.amount | 399 | 399 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.100.potom-samostatne.amount | 599 | 599 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.100.sleva-spolu.amount | 299 | 299 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.100.potom-spolu.amount | 499 | 499 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.50.sleva-samostatne.amount | 399 | 399 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.50.potom-samostatne.amount | 599 | 599 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.50.sleva-spolu.amount | 299 | 299 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.50.potom-spolu.amount | 499 | 499 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.20.sleva-samostatne.amount | 399 | 399 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.20.potom-samostatne.amount | 599 | 599 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.20.sleva-spolu.amount | 299 | 299 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.20.potom-spolu.amount | 499 | 499 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| datamanie.neo.bezna.amount | 849 | 849 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| datamanie.neo.akcni.amount | 499 | 499 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| datamanie.100gb.bezna.amount | 449 | 449 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| datamanie.100gb.akcni.amount | 349 | 349 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| datamanie.10gb.bezna.amount | 299 | 299 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| datamanie.10gb.akcni.amount | 249 | 249 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| datamanie.2gb.bezna.amount | 199 | 199 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| hbo-max.komfort.samostatne.amount | 399 | 399 | match | zbytečné UNKNOWN | UNCERTAIN_OFFER | Zobrazené ceně odpovídá více deklarací, např. i skončená akce. |
| hbo-max.komfort.promo-samostatne.amount | nezobrazeno | 199 | uncertain | oprávněné UNKNOWN | MISSING_OFFER_PERIOD | Období je doloženo jen na jedné straně. |
| hbo-max.extra-zabava.samostatne.amount | 599 | 599 | match | zbytečné UNKNOWN | AMBIGUOUS_OFFER | Deklaraci odpovídá více zobrazených cen a chybí údaj, který by je rozlišil. |
| hbo-max.extra-zabava.spolu.amount | 549 | 549 | match | zbytečné UNKNOWN | UNCERTAIN_OFFER | Zobrazené ceně odpovídá více deklarací, např. i skončená akce. |
| hbo-max.extra-zabava.promo-samostatne.amount | nezobrazeno | 399 | uncertain | oprávněné UNKNOWN | AMBIGUOUS_OFFER | Deklaraci odpovídá více zobrazených cen a chybí údaj, který by je rozlišil. |
| hbo-max.extra-zabava.promo-spolu.amount | nezobrazeno | 349 | uncertain | oprávněné UNKNOWN | MISSING_OFFER_PERIOD | Období je doloženo jen na jedné straně. |
| hbo-max.extra-sport.samostatne.amount | 799 | 799 | match | zbytečné UNKNOWN | AMBIGUOUS_OFFER | Deklaraci odpovídá více zobrazených cen a chybí údaj, který by je rozlišil. |
| hbo-max.extra-sport.spolu.amount | 699 | 699 | match | zbytečné UNKNOWN | UNCERTAIN_OFFER | Zobrazené ceně odpovídá více deklarací, např. i skončená akce. |
| hbo-max.extra-sport.promo-samostatne.amount | nezobrazeno | 599 | uncertain | oprávněné UNKNOWN | AMBIGUOUS_OFFER | Deklaraci odpovídá více zobrazených cen a chybí údaj, který by je rozlišil. |
| hbo-max.extra-sport.promo-spolu.amount | nezobrazeno | 499 | uncertain | oprávněné UNKNOWN | MISSING_OFFER_PERIOD | Období je doloženo jen na jedné straně. |
| hbo-max.maximum.samostatne.amount | 999 | 999 | match | zbytečné UNKNOWN | AMBIGUOUS_OFFER | Deklaraci odpovídá více zobrazených cen a chybí údaj, který by je rozlišil. |
| hbo-max.maximum.spolu.amount | 899 | 899 | match | zbytečné UNKNOWN | UNCERTAIN_OFFER | Zobrazené ceně odpovídá více deklarací, např. i skončená akce. |
| hbo-max.maximum.promo-samostatne.amount | nezobrazeno | 799 | uncertain | oprávněné UNKNOWN | AMBIGUOUS_OFFER | Deklaraci odpovídá více zobrazených cen a chybí údaj, který by je rozlišil. |
| hbo-max.maximum.promo-spolu.amount | nezobrazeno | 699 | uncertain | oprávněné UNKNOWN | MISSING_OFFER_PERIOD | Období je doloženo jen na jedné straně. |
| internet-na-cesty.modry.cena.amount | 199 | 199 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| internet-na-cesty.bronzovy.cena.amount | 399 | 399 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| internet-na-cesty.stribrny.cena.amount | 649 | 649 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| internet-na-cesty.zlaty.cena.amount | 999 | 999 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| machine-tarify.zakladni.cena.amount | 19 | 19 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| machine-tarify.10mb.cena.amount | 56 | 56 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| machine-tarify.100mb.cena.amount | 110 | 110 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| machine-tarify.120sms.cena.amount | 69 | 69 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| mobilni-tarify.neo-10gb.bezna.amount | 499 | 499 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| mobilni-tarify.neo-10gb.akcni.amount | 349 | 349 | uncertain | bez výsledku, neurčitý případ | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| mobilni-tarify.modry.samostatne.amount | 629 | 629 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| mobilni-tarify.modry.spolu.amount | 529 | 529 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| mobilni-tarify.stribrny.samostatne.amount | 999 | 999 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| mobilni-tarify.stribrny.spolu.amount | 799 | 799 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| mobilni-tarify.platinovy.samostatne.amount | 1399 | 1399 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| mobilni-tarify.platinovy.spolu.amount | 1199 | 1199 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| oneplay-sport.extra-sport.samostatne.amount | 599 | 599 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| oneplay-sport.extra-sport.spolu.amount | 499 | 499 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| oneplay-sport.maximum.samostatne.amount | 799 | 799 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| oneplay-sport.maximum.spolu.amount | 699 | 699 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| oneplay.komfort.samostatne.amount | 199 | 199 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| oneplay.extra-zabava.samostatne.amount | 399 | 399 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| oneplay.extra-zabava.spolu.amount | 349 | 349 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| oneplay.extra-sport.samostatne.amount | 599 | 599 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| oneplay.extra-sport.spolu.amount | 499 | 499 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| oneplay.maximum.samostatne.amount | 799 | 799 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| oneplay.maximum.spolu.amount | 699 | 699 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.2000.sleva-samostatne.amount | 399 | 399 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.2000.potom-samostatne.amount | 899 | 899 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.2000.sleva-spolu.amount | 199 | 199 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.2000.potom-spolu.amount | 699 | 699 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.1000.sleva-samostatne.amount | 399 | 399 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.1000.potom-samostatne.amount | 599 | 599 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.1000.sleva-spolu.amount | 299 | 299 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.1000.potom-spolu.amount | 499 | 499 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.500.sleva-samostatne.amount | 399 | 399 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.500.potom-samostatne.amount | 549 | 549 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.500.sleva-spolu.amount | 299 | 299 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.500.potom-spolu.amount | 449 | 449 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.250.sleva-samostatne.amount | 399 | 399 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.250.potom-samostatne.amount | 449 | 449 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.250.sleva-spolu.amount | 299 | 299 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.250.potom-spolu.amount | 349 | 349 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| predplacena-karta.den.karta.amount | 99 | 99 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| predplacena-karta.junior.karta.amount | 199 | 199 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| predplacena-karta.10gb.karta.amount | 299 | 299 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| roaming.3dny.cena.amount | 199 | 199 | match | opomenuto | IDENTITY:AMBIGUOUS_PRODUCT | Produkt má více kandidátů nebo jeho karta není považována za doloženě viditelnou. |
| roaming.14dni.cena.amount | 399 | 399 | match | opomenuto | IDENTITY:AMBIGUOUS_PRODUCT | Produkt má více kandidátů nebo jeho karta není považována za doloženě viditelnou. |
| roaming.30dni.cena.amount | 499 | 499 | match | opomenuto | IDENTITY:AMBIGUOUS_PRODUCT | Produkt má více kandidátů nebo jeho karta není považována za doloženě viditelnou. |
| roaming.svet.cena.amount | 999 | 999 | match | opomenuto | IDENTITY:AMBIGUOUS_PRODUCT | Produkt má více kandidátů nebo jeho karta není považována za doloženě viditelnou. |
| tarif-pro-seniory.seniori.cena.amount | 499 | 499 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |

### Rozhodnutí AXO mimo referenci

Žádná.

## Výsledky · kandidát

### Unikátní tvrzení podle stavu stránky

Každé ID jednou. Při rozdílu mezi velikostmi okna platí horší výsledek.

| Stav | ID | Pokrytí rozhodnutelných | Přesnost rozhodnutí | Falešné shody | Falešné chyby | Zbytečné UNKNOWN | Opomenuto | Oprávněné UNKNOWN | Neurčité bez výsledku | Duplicity | Změna webu |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| initial | 425 | 59/375 (16 %) | 59/64 (92 %) | 1 | 4 | 23 | 293 | 15 | 27 | 0 | 0 |
| settled | 425 | 63/386 (16 %) | 63/64 (98 %) | 1 | 0 | 23 | 300 | 11 | 20 | 0 | 0 |
| cards-in-view | 416 | 56/379 (15 %) | 56/57 (98 %) | 1 | 0 | 29 | 294 | 11 | 20 | 0 | 0 |
| faq-open | 425 | 63/386 (16 %) | 63/64 (98 %) | 1 | 0 | 23 | 300 | 11 | 20 | 0 | 0 |

### Podle druhu údaje, ustálená stránka

| Druh | ID | Pokrytí rozhodnutelných | Přesnost rozhodnutí | Falešné shody | Falešné chyby | Zbytečné UNKNOWN | Opomenuto | Oprávněné UNKNOWN | Neurčité bez výsledku | Duplicity | Změna webu |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| amount | 88 | 0/80 (0 %) | nepoužitelné (0/0) | 0 | 0 | 7 | 73 | 7 | 1 | 0 | 0 |
| currency | 80 | 0/80 (0 %) | nepoužitelné (0/0) | 0 | 0 | 7 | 73 | 0 | 0 | 0 | 0 |
| period | 53 | 0/46 (0 %) | nepoužitelné (0/0) | 0 | 0 | 0 | 46 | 0 | 7 | 0 | 0 |
| conditions | 40 | 0/27 (0 %) | nepoužitelné (0/0) | 0 | 0 | 3 | 24 | 4 | 9 | 0 | 0 |
| basis | 21 | 0/21 (0 %) | nepoužitelné (0/0) | 0 | 0 | 0 | 21 | 0 | 0 | 0 | 0 |
| property | 68 | 4/61 (7 %) | 4/4 (100 %) | 0 | 0 | 4 | 53 | 0 | 3 | 0 | 0 |
| text | 30 | 30/30 (100 %) | 30/30 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| h1 | 15 | 15/15 (100 %) | 15/15 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| role | 8 | 0/8 (0 %) | nepoužitelné (0/0) | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 0 |
| validity | 10 | 9/9 (100 %) | 9/10 (90 %) | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| validity-text | 1 | 0/1 (0 %) | nepoužitelné (0/0) | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 |
| alt | 5 | 5/5 (100 %) | 5/5 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| declaration | 3 | nepoužitelné (0/0) | nepoužitelné (0/0) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| meta | 3 | 0/3 (0 %) | nepoužitelné (0/0) | 0 | 0 | 2 | 1 | 0 | 0 | 0 | 0 |

### Unikátní nabídky, ustálená stránka

Stejný tarif na více stránkách se počítá jednou. Cenových údajů 88, unikátních nabídek 84, z toho na více stránkách 4.

| Nabídky | Pokrytí rozhodnutelných | Přesnost rozhodnutí | Falešné shody | Falešné chyby | Zbytečné UNKNOWN | Opomenuto | Oprávněné UNKNOWN | Neurčité bez výsledku | Duplicity | Změna webu |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 84 | 0/76 (0 %) | nepoužitelné (0/0) | 0 | 0 | 7 | 69 | 7 | 1 | 0 | 0 |

### Ladicí a kontrolní stránky, ustálený stav

| Skupina | ID | Pokrytí rozhodnutelných | Přesnost rozhodnutí | Falešné shody | Falešné chyby | Zbytečné UNKNOWN | Opomenuto | Oprávněné UNKNOWN | Neurčité bez výsledku | Duplicity | Změna webu |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ladicí stránky | 383 | 54/349 (15 %) | 54/55 (98 %) | 1 | 0 | 23 | 272 | 11 | 15 | 0 | 0 |
| nezávislá kontrola | 42 | 9/37 (24 %) | 9/9 (100 %) | 0 | 0 | 0 | 28 | 0 | 5 | 0 | 0 |

### Jednotlivé běhy

| Stránka | Okno | Stav | ID | Pokrytí rozhodnutelných | Přesnost rozhodnutí | Falešné shody | Falešné chyby | Zbytečné UNKNOWN | Opomenuto | Oprávněné UNKNOWN | Neurčité bez výsledku | Duplicity | Změna webu |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| bezdratovy-internet | desktop | initial | 75 | 3/75 (4 %) | 3/3 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| bezdratovy-internet | desktop | settled | 75 | 3/75 (4 %) | 3/3 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| bezdratovy-internet | desktop | cards-in-view | 75 | 3/75 (4 %) | 3/3 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| bezdratovy-internet | desktop | faq-open | 75 | 3/75 (4 %) | 3/3 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| bezdratovy-internet | mobile | initial | 75 | 3/75 (4 %) | 3/3 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| bezdratovy-internet | mobile | settled | 75 | 3/75 (4 %) | 3/3 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| bezdratovy-internet | mobile | cards-in-view | 75 | 3/75 (4 %) | 3/3 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| bezdratovy-internet | mobile | faq-open | 75 | 3/75 (4 %) | 3/3 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| datamanie | desktop | initial | 39 | 5/35 (14 %) | 5/6 (83 %) | 1 | 0 | 0 | 30 | 0 | 3 | 0 | 0 |
| datamanie | desktop | settled | 39 | 5/35 (14 %) | 5/6 (83 %) | 1 | 0 | 0 | 30 | 0 | 3 | 0 | 0 |
| datamanie | desktop | cards-in-view | 39 | 5/35 (14 %) | 5/6 (83 %) | 1 | 0 | 0 | 30 | 0 | 3 | 0 | 0 |
| datamanie | desktop | faq-open | 39 | 5/35 (14 %) | 5/6 (83 %) | 1 | 0 | 0 | 30 | 0 | 3 | 0 | 0 |
| datamanie | mobile | initial | 39 | 5/35 (14 %) | 5/6 (83 %) | 1 | 0 | 0 | 30 | 0 | 3 | 0 | 0 |
| datamanie | mobile | settled | 39 | 5/35 (14 %) | 5/6 (83 %) | 1 | 0 | 0 | 30 | 0 | 3 | 0 | 0 |
| datamanie | mobile | cards-in-view | 39 | 5/35 (14 %) | 5/6 (83 %) | 1 | 0 | 0 | 30 | 0 | 3 | 0 | 0 |
| datamanie | mobile | faq-open | 39 | 5/35 (14 %) | 5/6 (83 %) | 1 | 0 | 0 | 30 | 0 | 3 | 0 | 0 |
| hbo-max | desktop | initial | 49 | 11/30 (37 %) | 11/15 (73 %) | 0 | 4 | 17 | 2 | 15 | 0 | 0 | 0 |
| hbo-max | desktop | settled | 49 | 15/34 (44 %) | 15/15 (100 %) | 0 | 0 | 17 | 2 | 11 | 0 | 0 | 0 |
| hbo-max | desktop | cards-in-view | 49 | 15/34 (44 %) | 15/15 (100 %) | 0 | 0 | 17 | 2 | 11 | 0 | 0 | 0 |
| hbo-max | desktop | faq-open | 49 | 15/34 (44 %) | 15/15 (100 %) | 0 | 0 | 17 | 2 | 11 | 0 | 0 | 0 |
| hbo-max | mobile | initial | 49 | 11/30 (37 %) | 11/15 (73 %) | 0 | 4 | 17 | 2 | 15 | 0 | 0 | 0 |
| hbo-max | mobile | settled | 49 | 15/34 (44 %) | 15/15 (100 %) | 0 | 0 | 17 | 2 | 11 | 0 | 0 | 0 |
| hbo-max | mobile | cards-in-view | 49 | 15/34 (44 %) | 15/15 (100 %) | 0 | 0 | 17 | 2 | 11 | 0 | 0 | 0 |
| hbo-max | mobile | faq-open | 49 | 15/34 (44 %) | 15/15 (100 %) | 0 | 0 | 17 | 2 | 11 | 0 | 0 | 0 |
| internet-na-cesty | desktop | initial | 18 | 3/14 (21 %) | 3/3 (100 %) | 0 | 0 | 0 | 11 | 0 | 4 | 0 | 0 |
| internet-na-cesty | desktop | settled | 18 | 3/14 (21 %) | 3/3 (100 %) | 0 | 0 | 0 | 11 | 0 | 4 | 0 | 0 |
| internet-na-cesty | desktop | cards-in-view | 18 | 3/14 (21 %) | 3/3 (100 %) | 0 | 0 | 0 | 11 | 0 | 4 | 0 | 0 |
| internet-na-cesty | desktop | faq-open | 18 | 3/14 (21 %) | 3/3 (100 %) | 0 | 0 | 0 | 11 | 0 | 4 | 0 | 0 |
| internet-na-cesty | mobile | initial | 18 | 3/14 (21 %) | 3/3 (100 %) | 0 | 0 | 0 | 11 | 0 | 4 | 0 | 0 |
| internet-na-cesty | mobile | settled | 18 | 3/14 (21 %) | 3/3 (100 %) | 0 | 0 | 0 | 11 | 0 | 4 | 0 | 0 |
| internet-na-cesty | mobile | cards-in-view | 18 | 3/14 (21 %) | 3/3 (100 %) | 0 | 0 | 0 | 11 | 0 | 4 | 0 | 0 |
| internet-na-cesty | mobile | faq-open | 18 | 3/14 (21 %) | 3/3 (100 %) | 0 | 0 | 0 | 11 | 0 | 4 | 0 | 0 |
| internet | desktop | initial | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| internet | desktop | settled | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| internet | desktop | cards-in-view | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| internet | desktop | faq-open | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| internet | mobile | initial | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| internet | mobile | settled | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| internet | mobile | cards-in-view | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| internet | mobile | faq-open | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| machine-tarify | desktop | initial | 17 | 3/17 (18 %) | 3/3 (100 %) | 0 | 0 | 0 | 14 | 0 | 0 | 0 | 0 |
| machine-tarify | desktop | settled | 17 | 3/17 (18 %) | 3/3 (100 %) | 0 | 0 | 0 | 14 | 0 | 0 | 0 | 0 |
| machine-tarify | desktop | cards-in-view | 17 | 3/17 (18 %) | 3/3 (100 %) | 0 | 0 | 0 | 14 | 0 | 0 | 0 | 0 |
| machine-tarify | desktop | faq-open | 17 | 3/17 (18 %) | 3/3 (100 %) | 0 | 0 | 0 | 14 | 0 | 0 | 0 | 0 |
| machine-tarify | mobile | initial | 17 | 3/17 (18 %) | 3/3 (100 %) | 0 | 0 | 0 | 14 | 0 | 0 | 0 | 0 |
| machine-tarify | mobile | settled | 17 | 3/17 (18 %) | 3/3 (100 %) | 0 | 0 | 0 | 14 | 0 | 0 | 0 | 0 |
| machine-tarify | mobile | cards-in-view | 17 | 3/17 (18 %) | 3/3 (100 %) | 0 | 0 | 0 | 14 | 0 | 0 | 0 | 0 |
| machine-tarify | mobile | faq-open | 17 | 3/17 (18 %) | 3/3 (100 %) | 0 | 0 | 0 | 14 | 0 | 0 | 0 | 0 |
| mobilni-tarify | desktop | initial | 32 | 3/27 (11 %) | 3/3 (100 %) | 0 | 0 | 0 | 24 | 0 | 5 | 0 | 0 |
| mobilni-tarify | desktop | settled | 32 | 3/27 (11 %) | 3/3 (100 %) | 0 | 0 | 0 | 24 | 0 | 5 | 0 | 0 |
| mobilni-tarify | desktop | cards-in-view | 32 | 3/27 (11 %) | 3/3 (100 %) | 0 | 0 | 0 | 24 | 0 | 5 | 0 | 0 |
| mobilni-tarify | desktop | faq-open | 32 | 3/27 (11 %) | 3/3 (100 %) | 0 | 0 | 0 | 24 | 0 | 5 | 0 | 0 |
| mobilni-tarify | mobile | initial | 32 | 3/27 (11 %) | 3/3 (100 %) | 0 | 0 | 0 | 24 | 0 | 5 | 0 | 0 |
| mobilni-tarify | mobile | settled | 32 | 3/27 (11 %) | 3/3 (100 %) | 0 | 0 | 0 | 24 | 0 | 5 | 0 | 0 |
| mobilni-tarify | mobile | cards-in-view | 32 | 3/27 (11 %) | 3/3 (100 %) | 0 | 0 | 0 | 24 | 0 | 5 | 0 | 0 |
| mobilni-tarify | mobile | faq-open | 32 | 3/27 (11 %) | 3/3 (100 %) | 0 | 0 | 0 | 24 | 0 | 5 | 0 | 0 |
| o2-mesh | desktop | initial | 4 | 3/3 (100 %) | 3/3 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| o2-mesh | desktop | settled | 4 | 3/3 (100 %) | 3/3 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| o2-mesh | desktop | faq-open | 4 | 3/3 (100 %) | 3/3 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| o2-mesh | mobile | initial | 4 | 3/3 (100 %) | 3/3 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| o2-mesh | mobile | settled | 4 | 3/3 (100 %) | 3/3 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| o2-mesh | mobile | faq-open | 4 | 3/3 (100 %) | 3/3 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| oneplay-sport | desktop | initial | 20 | 3/16 (19 %) | 3/3 (100 %) | 0 | 0 | 0 | 13 | 0 | 4 | 0 | 0 |
| oneplay-sport | desktop | settled | 20 | 3/18 (17 %) | 3/3 (100 %) | 0 | 0 | 0 | 15 | 0 | 2 | 0 | 0 |
| oneplay-sport | desktop | cards-in-view | 20 | 3/18 (17 %) | 3/3 (100 %) | 0 | 0 | 0 | 15 | 0 | 2 | 0 | 0 |
| oneplay-sport | desktop | faq-open | 20 | 3/18 (17 %) | 3/3 (100 %) | 0 | 0 | 0 | 15 | 0 | 2 | 0 | 0 |
| oneplay-sport | mobile | initial | 20 | 3/16 (19 %) | 3/3 (100 %) | 0 | 0 | 0 | 13 | 0 | 4 | 0 | 0 |
| oneplay-sport | mobile | settled | 20 | 3/18 (17 %) | 3/3 (100 %) | 0 | 0 | 0 | 15 | 0 | 2 | 0 | 0 |
| oneplay-sport | mobile | cards-in-view | 20 | 3/18 (17 %) | 3/3 (100 %) | 0 | 0 | 0 | 15 | 0 | 2 | 0 | 0 |
| oneplay-sport | mobile | faq-open | 20 | 3/18 (17 %) | 3/3 (100 %) | 0 | 0 | 0 | 15 | 0 | 2 | 0 | 0 |
| oneplay | desktop | initial | 39 | 4/29 (14 %) | 4/4 (100 %) | 0 | 0 | 2 | 23 | 0 | 10 | 0 | 0 |
| oneplay | desktop | settled | 39 | 4/34 (12 %) | 4/4 (100 %) | 0 | 0 | 2 | 28 | 0 | 5 | 0 | 0 |
| oneplay | desktop | cards-in-view | 39 | 4/34 (12 %) | 4/4 (100 %) | 0 | 0 | 2 | 28 | 0 | 5 | 0 | 0 |
| oneplay | desktop | faq-open | 39 | 4/34 (12 %) | 4/4 (100 %) | 0 | 0 | 2 | 28 | 0 | 5 | 0 | 0 |
| oneplay | mobile | initial | 39 | 4/29 (14 %) | 4/4 (100 %) | 0 | 0 | 2 | 23 | 0 | 10 | 0 | 0 |
| oneplay | mobile | settled | 39 | 4/34 (12 %) | 4/4 (100 %) | 0 | 0 | 2 | 28 | 0 | 5 | 0 | 0 |
| oneplay | mobile | cards-in-view | 39 | 4/34 (12 %) | 4/4 (100 %) | 0 | 0 | 2 | 28 | 0 | 5 | 0 | 0 |
| oneplay | mobile | faq-open | 39 | 4/34 (12 %) | 4/4 (100 %) | 0 | 0 | 2 | 28 | 0 | 5 | 0 | 0 |
| optika | desktop | initial | 76 | 4/76 (5 %) | 4/4 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| optika | desktop | settled | 76 | 4/76 (5 %) | 4/4 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| optika | desktop | cards-in-view | 76 | 4/76 (5 %) | 4/4 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| optika | desktop | faq-open | 76 | 4/76 (5 %) | 4/4 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| optika | mobile | initial | 76 | 4/76 (5 %) | 4/4 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| optika | mobile | settled | 76 | 4/76 (5 %) | 4/4 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| optika | mobile | cards-in-view | 76 | 4/76 (5 %) | 4/4 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| optika | mobile | faq-open | 76 | 4/76 (5 %) | 4/4 (100 %) | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 0 |
| predplacena-karta | desktop | initial | 20 | 3/20 (15 %) | 3/3 (100 %) | 0 | 0 | 0 | 17 | 0 | 0 | 0 | 0 |
| predplacena-karta | desktop | settled | 20 | 3/20 (15 %) | 3/3 (100 %) | 0 | 0 | 0 | 17 | 0 | 0 | 0 | 0 |
| predplacena-karta | desktop | cards-in-view | 20 | 3/20 (15 %) | 3/3 (100 %) | 0 | 0 | 0 | 17 | 0 | 0 | 0 | 0 |
| predplacena-karta | desktop | faq-open | 20 | 3/20 (15 %) | 3/3 (100 %) | 0 | 0 | 0 | 17 | 0 | 0 | 0 | 0 |
| predplacena-karta | mobile | initial | 20 | 3/20 (15 %) | 3/3 (100 %) | 0 | 0 | 0 | 17 | 0 | 0 | 0 | 0 |
| predplacena-karta | mobile | settled | 20 | 3/20 (15 %) | 3/3 (100 %) | 0 | 0 | 0 | 17 | 0 | 0 | 0 | 0 |
| predplacena-karta | mobile | cards-in-view | 20 | 3/20 (15 %) | 3/3 (100 %) | 0 | 0 | 0 | 17 | 0 | 0 | 0 | 0 |
| predplacena-karta | mobile | faq-open | 20 | 3/20 (15 %) | 3/3 (100 %) | 0 | 0 | 0 | 17 | 0 | 0 | 0 | 0 |
| reklamace | desktop | initial | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| reklamace | desktop | settled | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| reklamace | desktop | faq-open | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| reklamace | mobile | initial | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| reklamace | mobile | settled | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| reklamace | mobile | faq-open | 5 | 4/4 (100 %) | 4/4 (100 %) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| roaming | desktop | initial | 19 | 3/19 (16 %) | 3/3 (100 %) | 0 | 0 | 4 | 12 | 0 | 0 | 0 | 0 |
| roaming | desktop | settled | 19 | 3/19 (16 %) | 3/3 (100 %) | 0 | 0 | 4 | 12 | 0 | 0 | 0 | 0 |
| roaming | desktop | cards-in-view | 19 | 3/19 (16 %) | 3/3 (100 %) | 0 | 0 | 10 | 6 | 0 | 0 | 0 | 0 |
| roaming | desktop | faq-open | 19 | 3/19 (16 %) | 3/3 (100 %) | 0 | 0 | 4 | 12 | 0 | 0 | 0 | 0 |
| roaming | mobile | initial | 19 | 3/19 (16 %) | 3/3 (100 %) | 0 | 0 | 4 | 12 | 0 | 0 | 0 | 0 |
| roaming | mobile | settled | 19 | 3/19 (16 %) | 3/3 (100 %) | 0 | 0 | 4 | 12 | 0 | 0 | 0 | 0 |
| roaming | mobile | cards-in-view | 19 | 3/19 (16 %) | 3/3 (100 %) | 0 | 0 | 10 | 6 | 0 | 0 | 0 | 0 |
| roaming | mobile | faq-open | 19 | 3/19 (16 %) | 3/3 (100 %) | 0 | 0 | 4 | 12 | 0 | 0 | 0 | 0 |
| tarif-pro-seniory | desktop | initial | 7 | 3/6 (50 %) | 3/3 (100 %) | 0 | 0 | 0 | 3 | 0 | 1 | 0 | 0 |
| tarif-pro-seniory | desktop | settled | 7 | 3/6 (50 %) | 3/3 (100 %) | 0 | 0 | 0 | 3 | 0 | 1 | 0 | 0 |
| tarif-pro-seniory | desktop | cards-in-view | 7 | 3/6 (50 %) | 3/3 (100 %) | 0 | 0 | 0 | 3 | 0 | 1 | 0 | 0 |
| tarif-pro-seniory | desktop | faq-open | 7 | 3/6 (50 %) | 3/3 (100 %) | 0 | 0 | 0 | 3 | 0 | 1 | 0 | 0 |
| tarif-pro-seniory | mobile | initial | 7 | 3/6 (50 %) | 3/3 (100 %) | 0 | 0 | 0 | 3 | 0 | 1 | 0 | 0 |
| tarif-pro-seniory | mobile | settled | 7 | 3/6 (50 %) | 3/3 (100 %) | 0 | 0 | 0 | 3 | 0 | 1 | 0 | 0 |
| tarif-pro-seniory | mobile | cards-in-view | 7 | 3/6 (50 %) | 3/3 (100 %) | 0 | 0 | 0 | 3 | 0 | 1 | 0 | 0 |
| tarif-pro-seniory | mobile | faq-open | 7 | 3/6 (50 %) | 3/3 (100 %) | 0 | 0 | 0 | 3 | 0 | 1 | 0 | 0 |

### Falešné shody a chyby

| ID | Výsledek | Důvod AXO | AXO vidělo (HTML → deklarace) |
| --- | --- | --- | --- |
| datamanie.10gb.akcni.validity | falešná shoda | ACTIVE | "2026-12-29T09:48:48.825Z" → {"validThrough":"2027-09-30"} |
| hbo-max.komfort.kanaly | falešná chyba | VALUE_MISMATCH | "0" → "69" |
| hbo-max.extra-zabava.kanaly | falešná chyba | VALUE_MISMATCH | "0" → "110" |
| hbo-max.extra-sport.kanaly | falešná chyba | VALUE_MISMATCH | "0" → "106" |
| hbo-max.maximum.kanaly | falešná chyba | VALUE_MISMATCH | "0" → "156" |

### Proč rozhodnutelné případy zůstaly bez rozhodnutí

| Druh údaje | Důvod AXO | Kde se údaj ztratil | Počet ID | Příklad |
| --- | --- | --- | --- | --- |
| amount | IDENTITY:MISSING_HTML_PRODUCT | analyzer | 69 | bezdratovy-internet.250.sleva-samostatne.amount |
| currency | IDENTITY:MISSING_HTML_PRODUCT | analyzer | 69 | bezdratovy-internet.250.sleva-samostatne.currency |
| period | IDENTITY:MISSING_HTML_PRODUCT | analyzer | 42 | bezdratovy-internet.250.sleva-samostatne.period |
| property | IDENTITY:MISSING_HTML_PRODUCT | analyzer | 35 | bezdratovy-internet.250.stahovani |
| conditions | IDENTITY:MISSING_HTML_PRODUCT | analyzer | 24 | bezdratovy-internet.250.sleva-spolu.conditions |
| basis | NO_RULE | analyzer | 21 | bezdratovy-internet.250.sleva-spolu.basis |
| property | NO_RULE | analyzer | 18 | datamanie.neo.sms |
| role | IDENTITY:MISSING_HTML_PRODUCT | analyzer | 8 | datamanie.neo.bezna.role |
| amount | UNCERTAIN_OFFER | analyzer | 4 | hbo-max.komfort.samostatne.amount |
| currency | UNCERTAIN_OFFER | analyzer | 4 | hbo-max.komfort.samostatne.currency |
| amount | IDENTITY:AMBIGUOUS_PRODUCT | analyzer | 4 | roaming.3dny.cena.amount |
| currency | IDENTITY:AMBIGUOUS_PRODUCT | analyzer | 4 | roaming.3dny.cena.currency |
| period | IDENTITY:AMBIGUOUS_PRODUCT | analyzer | 4 | roaming.3dny.cena.period |
| property | UNVERIFIED_CONTEXT | analyzer | 4 | roaming.3dny.data |
| amount | AMBIGUOUS_OFFER | analyzer | 3 | hbo-max.extra-zabava.samostatne.amount |
| currency | AMBIGUOUS_OFFER | analyzer | 3 | hbo-max.extra-zabava.samostatne.currency |
| conditions | AMBIGUOUS_OFFER | analyzer | 3 | hbo-max.extra-zabava.spolu.conditions |
| meta | UNVERIFIED_CONTEXT | analyzer | 2 | oneplay.meta.title.cena |
| validity-text | NO_RULE | analyzer | 1 | datamanie.10gb.akcni.validity-text |
| meta | NO_RESULT | analyzer | 1 | oneplay.meta.title.kanaly |

### Ceny po jedné, ustálená stránka

| ID | HTML | Deklarace | Má vyjít | Výsledek | Důvod AXO | Vysvětlení |
| --- | --- | --- | --- | --- | --- | --- |
| bezdratovy-internet.250.sleva-samostatne.amount | 399 | 399 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.250.potom-samostatne.amount | 599 | 599 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.250.sleva-spolu.amount | 299 | 299 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.250.potom-spolu.amount | 499 | 499 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.100.sleva-samostatne.amount | 399 | 399 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.100.potom-samostatne.amount | 599 | 599 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.100.sleva-spolu.amount | 299 | 299 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.100.potom-spolu.amount | 499 | 499 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.50.sleva-samostatne.amount | 399 | 399 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.50.potom-samostatne.amount | 599 | 599 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.50.sleva-spolu.amount | 299 | 299 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.50.potom-spolu.amount | 499 | 499 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.20.sleva-samostatne.amount | 399 | 399 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.20.potom-samostatne.amount | 599 | 599 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.20.sleva-spolu.amount | 299 | 299 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| bezdratovy-internet.20.potom-spolu.amount | 499 | 499 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| datamanie.neo.bezna.amount | 849 | 849 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| datamanie.neo.akcni.amount | 499 | 499 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| datamanie.100gb.bezna.amount | 449 | 449 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| datamanie.100gb.akcni.amount | 349 | 349 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| datamanie.10gb.bezna.amount | 299 | 299 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| datamanie.10gb.akcni.amount | 249 | 249 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| datamanie.2gb.bezna.amount | 199 | 199 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| hbo-max.komfort.samostatne.amount | 399 | 399 | match | zbytečné UNKNOWN | UNCERTAIN_OFFER | Zobrazené ceně odpovídá více deklarací, např. i skončená akce. |
| hbo-max.komfort.promo-samostatne.amount | nezobrazeno | 199 | uncertain | oprávněné UNKNOWN | MISSING_OFFER_PERIOD | Období je doloženo jen na jedné straně. |
| hbo-max.extra-zabava.samostatne.amount | 599 | 599 | match | zbytečné UNKNOWN | AMBIGUOUS_OFFER | Deklaraci odpovídá více zobrazených cen a chybí údaj, který by je rozlišil. |
| hbo-max.extra-zabava.spolu.amount | 549 | 549 | match | zbytečné UNKNOWN | UNCERTAIN_OFFER | Zobrazené ceně odpovídá více deklarací, např. i skončená akce. |
| hbo-max.extra-zabava.promo-samostatne.amount | nezobrazeno | 399 | uncertain | oprávněné UNKNOWN | AMBIGUOUS_OFFER | Deklaraci odpovídá více zobrazených cen a chybí údaj, který by je rozlišil. |
| hbo-max.extra-zabava.promo-spolu.amount | nezobrazeno | 349 | uncertain | oprávněné UNKNOWN | MISSING_OFFER_PERIOD | Období je doloženo jen na jedné straně. |
| hbo-max.extra-sport.samostatne.amount | 799 | 799 | match | zbytečné UNKNOWN | AMBIGUOUS_OFFER | Deklaraci odpovídá více zobrazených cen a chybí údaj, který by je rozlišil. |
| hbo-max.extra-sport.spolu.amount | 699 | 699 | match | zbytečné UNKNOWN | UNCERTAIN_OFFER | Zobrazené ceně odpovídá více deklarací, např. i skončená akce. |
| hbo-max.extra-sport.promo-samostatne.amount | nezobrazeno | 599 | uncertain | oprávněné UNKNOWN | AMBIGUOUS_OFFER | Deklaraci odpovídá více zobrazených cen a chybí údaj, který by je rozlišil. |
| hbo-max.extra-sport.promo-spolu.amount | nezobrazeno | 499 | uncertain | oprávněné UNKNOWN | MISSING_OFFER_PERIOD | Období je doloženo jen na jedné straně. |
| hbo-max.maximum.samostatne.amount | 999 | 999 | match | zbytečné UNKNOWN | AMBIGUOUS_OFFER | Deklaraci odpovídá více zobrazených cen a chybí údaj, který by je rozlišil. |
| hbo-max.maximum.spolu.amount | 899 | 899 | match | zbytečné UNKNOWN | UNCERTAIN_OFFER | Zobrazené ceně odpovídá více deklarací, např. i skončená akce. |
| hbo-max.maximum.promo-samostatne.amount | nezobrazeno | 799 | uncertain | oprávněné UNKNOWN | AMBIGUOUS_OFFER | Deklaraci odpovídá více zobrazených cen a chybí údaj, který by je rozlišil. |
| hbo-max.maximum.promo-spolu.amount | nezobrazeno | 699 | uncertain | oprávněné UNKNOWN | MISSING_OFFER_PERIOD | Období je doloženo jen na jedné straně. |
| internet-na-cesty.modry.cena.amount | 199 | 199 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| internet-na-cesty.bronzovy.cena.amount | 399 | 399 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| internet-na-cesty.stribrny.cena.amount | 649 | 649 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| internet-na-cesty.zlaty.cena.amount | 999 | 999 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| machine-tarify.zakladni.cena.amount | 19 | 19 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| machine-tarify.10mb.cena.amount | 56 | 56 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| machine-tarify.100mb.cena.amount | 110 | 110 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| machine-tarify.120sms.cena.amount | 69 | 69 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| mobilni-tarify.neo-10gb.bezna.amount | 499 | 499 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| mobilni-tarify.neo-10gb.akcni.amount | 349 | 349 | uncertain | bez výsledku, neurčitý případ | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| mobilni-tarify.modry.samostatne.amount | 629 | 629 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| mobilni-tarify.modry.spolu.amount | 529 | 529 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| mobilni-tarify.stribrny.samostatne.amount | 999 | 999 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| mobilni-tarify.stribrny.spolu.amount | 799 | 799 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| mobilni-tarify.platinovy.samostatne.amount | 1399 | 1399 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| mobilni-tarify.platinovy.spolu.amount | 1199 | 1199 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| oneplay-sport.extra-sport.samostatne.amount | 599 | 599 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| oneplay-sport.extra-sport.spolu.amount | 499 | 499 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| oneplay-sport.maximum.samostatne.amount | 799 | 799 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| oneplay-sport.maximum.spolu.amount | 699 | 699 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| oneplay.komfort.samostatne.amount | 199 | 199 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| oneplay.extra-zabava.samostatne.amount | 399 | 399 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| oneplay.extra-zabava.spolu.amount | 349 | 349 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| oneplay.extra-sport.samostatne.amount | 599 | 599 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| oneplay.extra-sport.spolu.amount | 499 | 499 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| oneplay.maximum.samostatne.amount | 799 | 799 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| oneplay.maximum.spolu.amount | 699 | 699 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.2000.sleva-samostatne.amount | 399 | 399 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.2000.potom-samostatne.amount | 899 | 899 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.2000.sleva-spolu.amount | 199 | 199 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.2000.potom-spolu.amount | 699 | 699 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.1000.sleva-samostatne.amount | 399 | 399 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.1000.potom-samostatne.amount | 599 | 599 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.1000.sleva-spolu.amount | 299 | 299 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.1000.potom-spolu.amount | 499 | 499 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.500.sleva-samostatne.amount | 399 | 399 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.500.potom-samostatne.amount | 549 | 549 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.500.sleva-spolu.amount | 299 | 299 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.500.potom-spolu.amount | 449 | 449 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.250.sleva-samostatne.amount | 399 | 399 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.250.potom-samostatne.amount | 449 | 449 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.250.sleva-spolu.amount | 299 | 299 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| optika.250.potom-spolu.amount | 349 | 349 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| predplacena-karta.den.karta.amount | 99 | 99 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| predplacena-karta.junior.karta.amount | 199 | 199 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| predplacena-karta.10gb.karta.amount | 299 | 299 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |
| roaming.3dny.cena.amount | 199 | 199 | match | opomenuto | IDENTITY:AMBIGUOUS_PRODUCT | Produkt má více kandidátů nebo jeho karta není považována za doloženě viditelnou. |
| roaming.14dni.cena.amount | 399 | 399 | match | opomenuto | IDENTITY:AMBIGUOUS_PRODUCT | Produkt má více kandidátů nebo jeho karta není považována za doloženě viditelnou. |
| roaming.30dni.cena.amount | 499 | 499 | match | opomenuto | IDENTITY:AMBIGUOUS_PRODUCT | Produkt má více kandidátů nebo jeho karta není považována za doloženě viditelnou. |
| roaming.svet.cena.amount | 999 | 999 | match | opomenuto | IDENTITY:AMBIGUOUS_PRODUCT | Produkt má více kandidátů nebo jeho karta není považována za doloženě viditelnou. |
| tarif-pro-seniory.seniori.cena.amount | 499 | 499 | match | opomenuto | IDENTITY:MISSING_HTML_PRODUCT | Jméno v deklaraci se neshoduje s nadpisem karty, pár vůbec nevznikl. |

### Rozhodnutí AXO mimo referenci

Žádná.

## Porovnání po ID: výchozí → kandidát

Nové chyby: 0 · Ztracené správné výsledky: 0 · Opravené případy: 0 · Jiné změny: 0 · Nová ID: 0 · Chybějící ID: 0

Žádná změna.
