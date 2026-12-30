# Veřejný web O₂ po adresách a šířkách

30. 12. 2026, časy UTC. D znamená 1048×900 při DPR 2, M znamená 390×844 při DPR 1. ID 0–23 jsou původní reference, 24–48 další stránky z #13, 49–89 nový vzorek. [Všechny odečty](STATES.csv) obsahují přesné časy, výchozí výběr, otevřené FAQ, samostatný odečet z DOM, JSON-LD a oba výstupy. [Původní ID](ID.csv) mají po řádku pro každý stav.

Časy a počty jdou po sobě od prvního odečtu přes ustálení po posun k nabídce. FAQ udává počet otevřených ze všech zjištěných odpovědí v posledním stavu. Čísla přepínačů jsou pozice aktivních tlačítek ve skupině. Stav byl pasivní. Změny výběru zachycuje [samostatný test ZIPu](CHROME.md).

Sloupec Kč obsahuje cílové částky v posledním stavu včetně starších cen a jednotkových sazeb. U každé jsem ověřil přítomnost hodnoty ve vykresleném obsahu. U prvních 24 stránek se do čitatele započítává správné přiřazení podle uložených ID. U dalších jde o počty číselných výskytů hlavních nabídek v kartách a tabulkách mimo FAQ. Shodný počet u obou verzí uvádím jednou. 0/0 neposkytuje důkaz pro cenové porovnání. Poslední sloupec udává počet verdiktů vůči JSON-LD před a po změně vůči jmenovateli ze známé sady.

| ID | URL | Časy UTC | Varianta | FAQ | Kč | První | Ustálení | Posun | JSON-LD |
|---|---|---|---|---|---|---|---|---|---|
| 0D | [/osobni/oneplay](https://www.o2.cz/osobni/oneplay) | 11:03:50 11:03:56 11:03:57 | výchozí | 0/17 | 199 399 349 599 499 799 699 200 99 | 7/9 | 9/9 | 9/9 | 7→7/7 |
| 0M | [/osobni/oneplay](https://www.o2.cz/osobni/oneplay) | 11:03:50 11:03:55 11:03:56 | výchozí | 0/17 | 199 399 349 599 499 799 699 200 99 | 7/9 | 9/9 | 9/9 | 7→7/7 |
| 1D | [/osobni/oneplay/hbo-a-max](https://www.o2.cz/osobni/oneplay/hbo-a-max) | 11:03:58 11:04:03 11:04:05 | výchozí | 0/9 | 399 599 549 799 699 999 899 | 7/7 | 7/7 | 7/7 | 7→7/7 |
| 1M | [/osobni/oneplay/hbo-a-max](https://www.o2.cz/osobni/oneplay/hbo-a-max) | 11:03:57 11:04:02 11:04:04 | výchozí | 0/9 | 399 599 549 799 699 999 899 | 7/7 | 7/7 | 7/7 | 7→7/7 |
| 2D | [/osobni/volani/mobilni-tarify](https://www.o2.cz/osobni/volani/mobilni-tarify) | 11:04:13 11:04:18 11:04:19 | výchozí | 0/7 | 499 349 629 529 999 799 1399 1199 | 8/8 | 8/8 | 8/8 | 7→7/8 |
| 2M | [/osobni/volani/mobilni-tarify](https://www.o2.cz/osobni/volani/mobilni-tarify) | 11:04:13 11:04:18 11:04:19 | výchozí | 0/7 | 499 349 629 529 999 799 1399 1199 | 8/8 | 8/8 | 8/8 | 7→7/8 |
| 3D | [/podnikatele-a-firmy/cloud/office-365](https://www.o2.cz/podnikatele-a-firmy/cloud/office-365) | 11:03:47 11:03:52 11:03:53 | přepínač 1 | 0/12 | 149 289 459 | 3/3 | 3/3 | 3/3 | 0→0/3 |
| 3M | [/podnikatele-a-firmy/cloud/office-365](https://www.o2.cz/podnikatele-a-firmy/cloud/office-365) | 11:03:59 11:04:04 11:04:04 | přepínač 1 | 0/12 | 149 289 459 | 3/3 | 3/3 | 3/3 | 0→0/3 |
| 4D | [/osobni/volani/datamanie](https://www.o2.cz/osobni/volani/datamanie) | 11:03:55 11:04:01 11:04:02 | výchozí | 0/11 | 849 499 449 349 299 249 199 | 7/7 | 7/7 | 7/7 | 4→4/4 |
| 4M | [/osobni/volani/datamanie](https://www.o2.cz/osobni/volani/datamanie) | 11:04:09 11:04:14 11:04:16 | výchozí | 0/11 | 849 499 449 349 299 249 199 | 7/7 | 7/7 | 7/7 | 4→4/4 |
| 5D | [/osobni/oneplay/sport](https://www.o2.cz/osobni/oneplay/sport) | 11:04:14 11:04:19 11:04:20 | výchozí | 0/11 | 599 499 799 699 | 4/4 | 4/4 | 4/4 | 4→4/4 |
| 5M | [/osobni/oneplay/sport](https://www.o2.cz/osobni/oneplay/sport) | 11:04:27 11:04:32 11:04:32 | výchozí | 0/11 | 599 499 799 699 | 4/4 | 4/4 | 4/4 | 4→4/4 |
| 6D | [/osobni/internet/optika](https://www.o2.cz/osobni/internet/optika) | 11:04:01 11:04:06 11:04:07 | výchozí | 0/5 | 399 899 199 699 399 599 299 499 399 549 299 449 399 449 299 349 | 16/16 | 16/16 | 16/16 | 16→16/16 |
| 6M | [/osobni/internet/optika](https://www.o2.cz/osobni/internet/optika) | 11:04:01 11:04:06 11:04:07 | výchozí | 0/5 | 399 899 199 699 399 599 299 499 399 549 299 449 399 449 299 349 | 16/16 | 16/16 | 16/16 | 16→16/16 |
| 7D | [/osobni/internet/internet-na-cesty](https://www.o2.cz/osobni/internet/internet-na-cesty) | 11:04:10 11:04:14 11:04:15 | výchozí | 0/2 | 199 399 649 999 | 4/4 | 4/4 | 4/4 | 4→4/4 |
| 7M | [/osobni/internet/internet-na-cesty](https://www.o2.cz/osobni/internet/internet-na-cesty) | 11:04:10 11:04:15 11:04:16 | výchozí | 0/2 | 199 399 649 999 | 4/4 | 4/4 | 4/4 | 4→4/4 |
| 8D | [/osobni/internet/machine-tarify](https://www.o2.cz/osobni/internet/machine-tarify) | 11:04:26 11:04:30 11:04:31 | výchozí | 0/7 | 19 56 110 69 | 4/4 | 4/4 | 4/4 | 4→4/4 |
| 8M | [/osobni/internet/machine-tarify](https://www.o2.cz/osobni/internet/machine-tarify) | 11:04:26 11:04:30 11:04:31 | výchozí | 0/7 | 19 56 110 69 | 4/4 | 4/4 | 4/4 | 4→4/4 |
| 9D | [/podnikatele-a-firmy/volani/mobilni-tarify](https://www.o2.cz/podnikatele-a-firmy/volani/mobilni-tarify) | 11:04:10 11:04:14 11:04:15 | výchozí | 0/2 | 529 629 799 999 1199 1399 | 6/6 | 6/6 | 6/6 | – |
| 9M | [/podnikatele-a-firmy/volani/mobilni-tarify](https://www.o2.cz/podnikatele-a-firmy/volani/mobilni-tarify) | 11:04:12 11:04:16 11:04:17 | výchozí | 0/2 | 529 629 | 2/2 | 2/2 | 2/2 | – |
| 10D | [/osobni/volani/data-pro-chytra-zarizeni](https://www.o2.cz/osobni/volani/data-pro-chytra-zarizeni) | 11:04:22 11:04:26 11:04:27 | výchozí | 0/6 | 649 999 249 15 2 | 5/5 | 5/5 | 5/5 | – |
| 10M | [/osobni/volani/data-pro-chytra-zarizeni](https://www.o2.cz/osobni/volani/data-pro-chytra-zarizeni) | 11:04:22 11:04:27 11:04:28 | výchozí | 0/6 | 649 999 249 15 2 | 5/5 | 5/5 | 5/5 | – |
| 11D | [/osobni/oneplay/smart-tv](https://www.o2.cz/osobni/oneplay/smart-tv) | 11:04:47 11:04:52 11:04:53 | výchozí | 0/13 | 9140 136 109 1000 17960 12940 199 1000 199 399 349 599 499 799 699 | 8/15 | 10/15 | 15/15 | 0→0/7 |
| 11M | [/osobni/oneplay/smart-tv](https://www.o2.cz/osobni/oneplay/smart-tv) | 11:04:46 11:04:51 11:04:52 | výchozí | 0/13 | 9140 136 109 1000 199 399 349 599 499 799 699 | 8/11 | 10/11 | 11/11 | 0→0/7 |
| 12D | [/osobni/volani/tarif-a-mobil-pro-mlade](https://www.o2.cz/osobni/volani/tarif-a-mobil-pro-mlade) | 11:04:13 11:04:17 11:04:18 | přepínač 1 2 | 0/6 | 349 499 749 | 3/3 | 3/3 | 3/3 | 0→2/3 |
| 12M | [/osobni/volani/tarif-a-mobil-pro-mlade](https://www.o2.cz/osobni/volani/tarif-a-mobil-pro-mlade) | 11:04:21 11:04:25 11:04:26 | přepínač 1 2 | 0/6 | 349 499 749 | 3/3 | 3/3 | 3/3 | 0→2/3 |
| 13D | [/osobni/volani/tarif-pro-seniory](https://www.o2.cz/osobni/volani/tarif-pro-seniory) | 11:04:22 11:04:27 11:04:28 | výchozí | 0/8 | 499 | 1/1 | 1/1 | 1/1 | 1→1/1 |
| 13M | [/osobni/volani/tarif-pro-seniory](https://www.o2.cz/osobni/volani/tarif-pro-seniory) | 11:04:33 11:04:38 11:04:39 | výchozí | 0/8 | 499 | 1/1 | 1/1 | 1/1 | 1→1/1 |
| 14D | [/osobni/internet/bezdratovy-internet](https://www.o2.cz/osobni/internet/bezdratovy-internet) | 11:04:39 11:04:43 11:04:44 | výchozí | 0/4 | 399 599 299 499 399 599 299 499 399 599 299 499 399 599 299 499 249 | 16/17 | 17/17 | 17/17 | 16→16/16 |
| 14M | [/osobni/internet/bezdratovy-internet](https://www.o2.cz/osobni/internet/bezdratovy-internet) | 11:04:50 11:04:55 11:04:56 | výchozí | 0/4 | 399 599 299 499 399 599 299 499 399 599 299 499 399 599 299 499 249 | 16/17 | 17/17 | 17/17 | 16→16/16 |
| 15D | [/osobni/volani/predplacena-karta](https://www.o2.cz/osobni/volani/predplacena-karta) | 11:04:22 11:04:27 11:04:28 | výchozí | 0/21 | 99 199 299 | 3/3 | 3/3 | 3/3 | 3→3/3 |
| 15M | [/osobni/volani/predplacena-karta](https://www.o2.cz/osobni/volani/predplacena-karta) | 11:04:23 11:04:28 11:04:29 | výchozí | 0/21 | 99 199 299 | 3/3 | 3/3 | 3/3 | 3→3/3 |
| 16D | [/osobni/volani/mobilni-tarify/tarif-14gb](https://www.o2.cz/osobni/volani/mobilni-tarify/tarif-14gb) | 11:04:32 11:04:36 11:04:37 | výchozí | 0/0 | 679 799 999 5.6 6.5 | 5/5 | 5/5 | 5/5 | – |
| 16M | [/osobni/volani/mobilni-tarify/tarif-14gb](https://www.o2.cz/osobni/volani/mobilni-tarify/tarif-14gb) | 11:04:33 11:04:37 11:04:38 | výchozí | 0/0 | 679 799 999 5.6 6.5 | 5/5 | 5/5 | 5/5 | – |
| 17D | [/podnikatele-a-firmy/cloud/office-365/microsoft-copilot](https://www.o2.cz/podnikatele-a-firmy/cloud/office-365/microsoft-copilot) | 11:05:00 11:05:04 11:05:05 | výchozí | 0/5 | 0 399 635 | 3/3 | 3/3 | 3/3 | 0→0/3 |
| 17M | [/podnikatele-a-firmy/cloud/office-365/microsoft-copilot](https://www.o2.cz/podnikatele-a-firmy/cloud/office-365/microsoft-copilot) | 11:05:00 11:05:05 11:05:05 | výchozí | 0/5 | 0 399 635 | 3/3 | 3/3 | 3/3 | 0→0/3 |
| 18D | [/osobni/internet/olomouc](https://www.o2.cz/osobni/internet/olomouc) | 11:04:31 11:04:35 11:04:36 | výchozí | 0/6 | 299 499 399 599 | 4/4 | 4/4 | 4/4 | – |
| 18M | [/osobni/internet/olomouc](https://www.o2.cz/osobni/internet/olomouc) | 11:04:32 11:04:36 11:04:37 | výchozí | 0/6 | 299 499 399 599 | 4/4 | 4/4 | 4/4 | – |
| 19D | [/osobni/volani/roaming/japonsko](https://www.o2.cz/osobni/volani/roaming/japonsko) | 11:04:42 11:04:46 11:04:46 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 19M | [/osobni/volani/roaming/japonsko](https://www.o2.cz/osobni/volani/roaming/japonsko) | 11:04:42 11:04:46 11:04:47 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 20D | [/podnikatele-a-firmy/volani/roaming/kanada](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/kanada) | 11:05:02 11:05:05 11:05:06 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 20M | [/podnikatele-a-firmy/volani/roaming/kanada](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/kanada) | 11:05:10 11:05:14 11:05:15 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 21D | [/osobni/oneplay/pruvodce](https://www.o2.cz/osobni/oneplay/pruvodce) | 11:04:33 11:04:37 11:04:37 | výchozí | 0/0 | – | 0/0 | 0/0 | 0/0 | – |
| 21M | [/osobni/oneplay/pruvodce](https://www.o2.cz/osobni/oneplay/pruvodce) | 11:04:40 11:04:43 11:04:44 | výchozí | 0/0 | – | 0/0 | 0/0 | 0/0 | – |
| 22D | [/podnikatele-a-firmy/5g](https://www.o2.cz/podnikatele-a-firmy/5g) | 11:04:46 11:04:50 11:04:51 | přepínač 1 | 0/3 | – | 0/0 | 0/0 | 0/0 | – |
| 22M | [/podnikatele-a-firmy/5g](https://www.o2.cz/podnikatele-a-firmy/5g) | 11:04:52 11:04:56 11:04:57 | přepínač 1 | 0/3 | – | 0/0 | 0/0 | 0/0 | – |
| 23D | [/osobni/volani/roaming/svycarsko](https://www.o2.cz/osobni/volani/roaming/svycarsko) | 11:05:11 11:05:14 11:05:15 | výchozí | 0/3 | 199 399 499 42.35 24.2 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 23M | [/osobni/volani/roaming/svycarsko](https://www.o2.cz/osobni/volani/roaming/svycarsko) | 11:05:11 11:05:15 11:05:16 | výchozí | 0/3 | 199 399 499 42.35 24.2 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 24D | [/osobni/internet/pardubice](https://www.o2.cz/osobni/internet/pardubice) | 11:04:45 11:04:49 11:04:50 | výchozí | 0/6 | 499 299 599 399 | 4/4 | 4/4 | 4/4 | – |
| 24M | [/osobni/internet/pardubice](https://www.o2.cz/osobni/internet/pardubice) | 11:04:45 11:04:49 11:04:50 | výchozí | 0/6 | 499 299 599 399 | 4/4 | 4/4 | 4/4 | – |
| 25D | [/osobni/internet/hradec-kralove](https://www.o2.cz/osobni/internet/hradec-kralove) | 11:04:56 11:05:00 11:05:01 | výchozí | 0/6 | 499 299 599 399 | 4/4 | 4/4 | 4/4 | – |
| 25M | [/osobni/internet/hradec-kralove](https://www.o2.cz/osobni/internet/hradec-kralove) | 11:04:56 11:05:01 11:05:02 | výchozí | 0/6 | 499 299 599 399 | 4/4 | 4/4 | 4/4 | – |
| 26D | [/osobni/internet/karlovy-vary](https://www.o2.cz/osobni/internet/karlovy-vary) | 11:05:21 11:05:25 11:05:26 | výchozí | 0/6 | 499 299 599 399 | 4/4 | 4/4 | 4/4 | – |
| 26M | [/osobni/internet/karlovy-vary](https://www.o2.cz/osobni/internet/karlovy-vary) | 11:05:21 11:05:25 11:05:26 | výchozí | 0/6 | 499 299 599 399 | 4/4 | 4/4 | 4/4 | – |
| 27D | [/osobni/internet/o2-mesh](https://www.o2.cz/osobni/internet/o2-mesh) | 11:04:49 11:04:53 11:04:53 | výchozí | 0/8 | – | 0/0 | 0/0 | 0/0 | – |
| 27M | [/osobni/internet/o2-mesh](https://www.o2.cz/osobni/internet/o2-mesh) | 11:04:55 11:04:59 11:05:00 | výchozí | 0/8 | – | 0/0 | 0/0 | 0/0 | – |
| 28D | [/osobni/internet/pruvodce/instalace-a-zapojeni-internetu](https://www.o2.cz/osobni/internet/pruvodce/instalace-a-zapojeni-internetu) | 11:05:04 11:05:09 11:05:09 | výchozí | 0/9 | – | 0/0 | 0/0 | 0/0 | – |
| 28M | [/osobni/internet/pruvodce/instalace-a-zapojeni-internetu](https://www.o2.cz/osobni/internet/pruvodce/instalace-a-zapojeni-internetu) | 11:05:07 11:05:13 11:05:14 | výchozí | 0/9 | – | 0/0 | 0/0 | 0/0 | – |
| 29D | [/podpora/oneplay](https://www.o2.cz/podpora/oneplay) | 11:05:22 11:05:25 11:05:26 | výchozí | 0/0 | – | 0/0 | 0/0 | 0/0 | – |
| 29M | [/podpora/oneplay](https://www.o2.cz/podpora/oneplay) | 11:05:32 11:05:36 11:05:36 | výchozí | 0/0 | – | 0/0 | 0/0 | 0/0 | – |
| 30D | [/podpora/oneplay/zapojeni-a-instalace](https://www.o2.cz/podpora/oneplay/zapojeni-a-instalace) | 11:04:55 11:04:58 11:04:58 | výchozí | 0/0 | – | 0/0 | 0/0 | 0/0 | – |
| 30M | [/podpora/oneplay/zapojeni-a-instalace](https://www.o2.cz/podpora/oneplay/zapojeni-a-instalace) | 11:04:57 11:05:01 11:05:01 | výchozí | 0/0 | – | 0/0 | 0/0 | 0/0 | – |
| 31D | [/podpora/oneplay/zapojeni-a-instalace/sledovani-na-webu](https://www.o2.cz/podpora/oneplay/zapojeni-a-instalace/sledovani-na-webu) | 11:05:07 11:05:11 11:05:11 | výchozí | 0/0 | – | 0/0 | 0/0 | 0/0 | – |
| 31M | [/podpora/oneplay/zapojeni-a-instalace/sledovani-na-webu](https://www.o2.cz/podpora/oneplay/zapojeni-a-instalace/sledovani-na-webu) | 11:05:14 11:05:18 11:05:19 | výchozí | 0/0 | – | 0/0 | 0/0 | 0/0 | – |
| 32D | [/podpora/volani-z-mobilu/tarify](https://www.o2.cz/podpora/volani-z-mobilu/tarify) | 11:05:32 11:05:36 11:05:36 | výchozí | 0/0 | – | 0/0 | 0/0 | 0/0 | – |
| 32M | [/podpora/volani-z-mobilu/tarify](https://www.o2.cz/podpora/volani-z-mobilu/tarify) | 11:05:32 11:05:36 11:05:37 | výchozí | 0/0 | – | 0/0 | 0/0 | 0/0 | – |
| 33D | [/podpora/volani-z-mobilu/tarify/multi-internet](https://www.o2.cz/podpora/volani-z-mobilu/tarify/multi-internet) | 11:05:03 11:05:07 11:05:07 | výchozí | 0/3 | 99 99 | 0/0 | 2/2 | 2/2 | – |
| 33M | [/podpora/volani-z-mobilu/tarify/multi-internet](https://www.o2.cz/podpora/volani-z-mobilu/tarify/multi-internet) | 11:05:04 11:05:08 11:05:09 | výchozí | 0/3 | 99 99 | 0/0 | 2/2 | 2/2 | – |
| 34D | [/podpora/moje-o2-pro-podnikatele-a-firmy/hlasovy-tarif](https://www.o2.cz/podpora/moje-o2-pro-podnikatele-a-firmy/hlasovy-tarif) | 11:05:16 11:05:20 11:05:20 | výchozí | 0/0 | – | 0/0 | 0/0 | 0/0 | – |
| 34M | [/podpora/moje-o2-pro-podnikatele-a-firmy/hlasovy-tarif](https://www.o2.cz/podpora/moje-o2-pro-podnikatele-a-firmy/hlasovy-tarif) | 11:05:18 11:05:22 11:05:22 | výchozí | 0/0 | – | 0/0 | 0/0 | 0/0 | – |
| 35D | [/podnikatele-a-firmy/bezpecnost/o2-cyber-academy](https://www.o2.cz/podnikatele-a-firmy/bezpecnost/o2-cyber-academy) | 11:05:46 11:05:50 11:05:51 | výchozí | 0/9 | – | 0/0 | 0/0 | 0/0 | – |
| 35M | [/podnikatele-a-firmy/bezpecnost/o2-cyber-academy](https://www.o2.cz/podnikatele-a-firmy/bezpecnost/o2-cyber-academy) | 11:05:45 11:05:50 11:05:51 | výchozí | 0/9 | – | 0/0 | 0/0 | 0/0 | – |
| 36D | [/podnikatele-a-firmy/cloud/pruvodce/server-housing-v-praze](https://www.o2.cz/podnikatele-a-firmy/cloud/pruvodce/server-housing-v-praze) | 11:05:05 11:05:09 11:05:10 | výchozí | 0/0 | – | 0/0 | 0/0 | 0/0 | – |
| 36M | [/podnikatele-a-firmy/cloud/pruvodce/server-housing-v-praze](https://www.o2.cz/podnikatele-a-firmy/cloud/pruvodce/server-housing-v-praze) | 11:05:12 11:05:16 11:05:16 | výchozí | 0/0 | – | 0/0 | 0/0 | 0/0 | – |
| 37D | [/osobni/volani/roaming/francie](https://www.o2.cz/osobni/volani/roaming/francie) | 11:05:24 11:05:28 11:05:29 | výchozí | 0/0 | 6.5 | 1/1 | 1/1 | 1/1 | – |
| 37M | [/osobni/volani/roaming/francie](https://www.o2.cz/osobni/volani/roaming/francie) | 11:05:25 11:05:29 11:05:30 | výchozí | 0/0 | 6.5 | 1/1 | 1/1 | 1/1 | – |
| 38D | [/osobni/volani/roaming/mexiko](https://www.o2.cz/osobni/volani/roaming/mexiko) | 11:05:42 11:05:46 11:05:46 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 38M | [/osobni/volani/roaming/mexiko](https://www.o2.cz/osobni/volani/roaming/mexiko) | 11:05:52 11:05:56 11:05:56 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 39D | [/osobni/volani/roaming/thajsko](https://www.o2.cz/osobni/volani/roaming/thajsko) | 11:05:12 11:05:16 11:05:17 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 39M | [/osobni/volani/roaming/thajsko](https://www.o2.cz/osobni/volani/roaming/thajsko) | 11:05:14 11:05:17 11:05:18 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 40D | [/osobni/volani/roaming/indie](https://www.o2.cz/osobni/volani/roaming/indie) | 11:05:27 11:05:31 11:05:31 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 40M | [/osobni/volani/roaming/indie](https://www.o2.cz/osobni/volani/roaming/indie) | 11:05:33 11:05:37 11:05:38 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 41D | [/osobni/volani/roaming/australie](https://www.o2.cz/osobni/volani/roaming/australie) | 11:05:56 11:05:59 11:06:00 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 41M | [/osobni/volani/roaming/australie](https://www.o2.cz/osobni/volani/roaming/australie) | 11:05:56 11:06:00 11:06:01 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 42D | [/osobni/volani/roaming/brazilie](https://www.o2.cz/osobni/volani/roaming/brazilie) | 11:05:20 11:05:23 11:05:24 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 42M | [/osobni/volani/roaming/brazilie](https://www.o2.cz/osobni/volani/roaming/brazilie) | 11:05:20 11:05:24 11:05:25 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 43D | [/podnikatele-a-firmy/volani/roaming/francie](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/francie) | 11:05:35 11:05:38 11:05:39 | výchozí | 0/0 | 5.37 6.5 | 2/2 | 2/2 | 2/2 | – |
| 43M | [/podnikatele-a-firmy/volani/roaming/francie](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/francie) | 11:05:36 11:05:40 11:05:41 | výchozí | 0/0 | 5.37 6.5 | 2/2 | 2/2 | 2/2 | – |
| 44D | [/podnikatele-a-firmy/volani/roaming/mexiko](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/mexiko) | 11:06:02 11:06:06 11:06:06 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 44M | [/podnikatele-a-firmy/volani/roaming/mexiko](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/mexiko) | 11:06:06 11:06:09 11:06:10 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 45D | [/podnikatele-a-firmy/volani/roaming/thajsko](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/thajsko) | 11:05:22 11:05:26 11:05:26 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 45M | [/podnikatele-a-firmy/volani/roaming/thajsko](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/thajsko) | 11:05:28 11:05:32 11:05:33 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 46D | [/podnikatele-a-firmy/volani/roaming/indie](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/indie) | 11:05:43 11:05:47 11:05:48 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 46M | [/podnikatele-a-firmy/volani/roaming/indie](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/indie) | 11:05:44 11:05:48 11:05:50 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 47D | [/podnikatele-a-firmy/volani/roaming/australie](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/australie) | 11:06:06 11:06:10 11:06:11 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 47M | [/podnikatele-a-firmy/volani/roaming/australie](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/australie) | 11:06:12 11:06:16 11:06:17 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 48D | [/podnikatele-a-firmy/volani/roaming/brazilie](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/brazilie) | 11:05:29 11:05:32 11:05:33 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 48M | [/podnikatele-a-firmy/volani/roaming/brazilie](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/brazilie) | 11:05:30 11:05:34 11:05:35 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 49D | [/osobni/esim](https://www.o2.cz/osobni/esim) | 11:05:48 11:05:53 11:05:54 | přepínač 1 | 0/21 | – | 0/0 | 0/0 | 0/0 | – |
| 49M | [/osobni/esim](https://www.o2.cz/osobni/esim) | 11:05:55 11:06:00 11:06:01 | přepínač 1 | 0/21 | – | 0/0 | 0/0 | 0/0 | – |
| 50D | [/podnikatele-a-firmy/bezpecnost/antispam](https://www.o2.cz/podnikatele-a-firmy/bezpecnost/antispam) | 11:06:17 11:06:21 11:06:22 | výchozí | 0/4 | – | 0/0 | 0/0 | 0/0 | – |
| 50M | [/podnikatele-a-firmy/bezpecnost/antispam](https://www.o2.cz/podnikatele-a-firmy/bezpecnost/antispam) | 11:06:17 11:06:21 11:06:22 | výchozí | 0/4 | – | 0/0 | 0/0 | 0/0 | – |
| 51D | [/podnikatele-a-firmy/bezpecnost/mobile-device-management](https://www.o2.cz/podnikatele-a-firmy/bezpecnost/mobile-device-management) | 11:05:38 11:05:42 11:05:43 | výchozí | 0/4 | – | 0/0 | 0/0 | 0/0 | – |
| 51M | [/podnikatele-a-firmy/bezpecnost/mobile-device-management](https://www.o2.cz/podnikatele-a-firmy/bezpecnost/mobile-device-management) | 11:05:38 11:05:42 11:05:42 | výchozí | 0/4 | – | 0/0 | 0/0 | 0/0 | – |
| 52D | [/podnikatele-a-firmy/bezpecnost/o2-cyber-guard](https://www.o2.cz/podnikatele-a-firmy/bezpecnost/o2-cyber-guard) | 11:05:56 11:06:00 11:06:01 | výchozí | 0/4 | – | 0/0 | 0/0 | 0/0 | – |
| 52M | [/podnikatele-a-firmy/bezpecnost/o2-cyber-guard](https://www.o2.cz/podnikatele-a-firmy/bezpecnost/o2-cyber-guard) | 11:06:01 11:06:05 11:06:06 | výchozí | 0/4 | – | 0/0 | 0/0 | 0/0 | – |
| 53D | [/podnikatele-a-firmy/cloud/dedikovany-server](https://www.o2.cz/podnikatele-a-firmy/cloud/dedikovany-server) | 11:06:23 11:06:27 11:06:28 | výchozí | 0/4 | – | 0/0 | 0/0 | 0/0 | – |
| 53M | [/podnikatele-a-firmy/cloud/dedikovany-server](https://www.o2.cz/podnikatele-a-firmy/cloud/dedikovany-server) | 11:06:28 11:06:32 11:06:32 | výchozí | 0/4 | – | 0/0 | 0/0 | 0/0 | – |
| 54D | [/podnikatele-a-firmy/cloud/virtualni-server](https://www.o2.cz/podnikatele-a-firmy/cloud/virtualni-server) | 11:05:39 11:05:43 11:05:44 | výchozí | 0/4 | – | 0/0 | 0/0 | 0/0 | – |
| 54M | [/podnikatele-a-firmy/cloud/virtualni-server](https://www.o2.cz/podnikatele-a-firmy/cloud/virtualni-server) | 11:05:47 11:05:51 11:05:51 | výchozí | 0/4 | – | 0/0 | 0/0 | 0/0 | – |
| 55D | [/podnikatele-a-firmy/cloud/zalohovani](https://www.o2.cz/podnikatele-a-firmy/cloud/zalohovani) | 11:06:08 11:06:13 11:06:14 | výchozí | 0/7 | – | 0/0 | 0/0 | 0/0 | – |
| 55M | [/podnikatele-a-firmy/cloud/zalohovani](https://www.o2.cz/podnikatele-a-firmy/cloud/zalohovani) | 11:06:08 11:06:12 11:06:13 | výchozí | 0/7 | – | 0/0 | 0/0 | 0/0 | – |
| 56D | [/podnikatele-a-firmy/firemni-reseni/iot](https://www.o2.cz/podnikatele-a-firmy/firemni-reseni/iot) | 11:06:28 11:06:32 11:06:33 | výchozí | 0/14 | – | 0/0 | 0/0 | 0/0 | – |
| 56M | [/podnikatele-a-firmy/firemni-reseni/iot](https://www.o2.cz/podnikatele-a-firmy/firemni-reseni/iot) | 11:06:34 11:06:38 11:06:39 | výchozí | 0/14 | – | 0/0 | 0/0 | 0/0 | – |
| 57D | [/podnikatele-a-firmy/internet/ip-connect](https://www.o2.cz/podnikatele-a-firmy/internet/ip-connect) | 11:05:49 11:05:53 11:05:54 | výchozí | 0/4 | – | 0/0 | 0/0 | 0/0 | – |
| 57M | [/podnikatele-a-firmy/internet/ip-connect](https://www.o2.cz/podnikatele-a-firmy/internet/ip-connect) | 11:05:49 11:05:53 11:05:54 | výchozí | 0/4 | – | 0/0 | 0/0 | 0/0 | – |
| 58D | [/podnikatele-a-firmy/internet/zabezpeceny-internet](https://www.o2.cz/podnikatele-a-firmy/internet/zabezpeceny-internet) | 11:06:12 11:06:16 11:06:17 | výchozí | 0/0 | – | 0/0 | 0/0 | 0/0 | – |
| 58M | [/podnikatele-a-firmy/internet/zabezpeceny-internet](https://www.o2.cz/podnikatele-a-firmy/internet/zabezpeceny-internet) | 11:06:19 11:06:23 11:06:24 | výchozí | 0/0 | – | 0/0 | 0/0 | 0/0 | – |
| 59D | [/podnikatele-a-firmy/volani/barevne-linky](https://www.o2.cz/podnikatele-a-firmy/volani/barevne-linky) | 11:06:39 11:06:43 11:06:43 | výchozí | 0/0 | – | 0/0 | 0/0 | 0/0 | – |
| 59M | [/podnikatele-a-firmy/volani/barevne-linky](https://www.o2.cz/podnikatele-a-firmy/volani/barevne-linky) | 11:06:40 11:06:44 11:06:45 | výchozí | 0/0 | – | 0/0 | 0/0 | 0/0 | – |
| 60D | [/podnikatele-a-firmy/volani/hromadne-sms](https://www.o2.cz/podnikatele-a-firmy/volani/hromadne-sms) | 11:05:55 11:05:59 11:06:00 | výchozí | 0/0 | – | 0/0 | 0/0 | 0/0 | – |
| 60M | [/podnikatele-a-firmy/volani/hromadne-sms](https://www.o2.cz/podnikatele-a-firmy/volani/hromadne-sms) | 11:05:58 11:06:01 11:06:02 | výchozí | 0/0 | – | 0/0 | 0/0 | 0/0 | – |
| 61D | [/podnikatele-a-firmy/volani/pevne-linky](https://www.o2.cz/podnikatele-a-firmy/volani/pevne-linky) | 11:06:19 11:06:23 11:06:23 | výchozí | 0/0 | – | 0/0 | 0/0 | 0/0 | – |
| 61M | [/podnikatele-a-firmy/volani/pevne-linky](https://www.o2.cz/podnikatele-a-firmy/volani/pevne-linky) | 11:06:22 11:06:25 11:06:26 | výchozí | 0/0 | – | 0/0 | 0/0 | 0/0 | – |
| 62D | [/podnikatele-a-firmy/volani/roaming/rozdelena-platba](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/rozdelena-platba) | 11:06:45 11:06:49 11:06:50 | přepínač 1 | 0/8 | 199 399 499 999 | 4/4 | 4/4 | 4/4 | bez vazby |
| 62M | [/podnikatele-a-firmy/volani/roaming/rozdelena-platba](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/rozdelena-platba) | 11:06:49 11:06:53 11:06:54 | přepínač 1 | 0/8 | 199 399 499 999 | 4/4 | 4/4 | 4/4 | bez vazby |
| 63D | [/podnikatele-a-firmy/volani/wifi-volani](https://www.o2.cz/podnikatele-a-firmy/volani/wifi-volani) | 11:05:59 11:06:03 11:06:03 | výchozí | 0/7 | – | 0/0 | 0/0 | 0/0 | – |
| 63M | [/podnikatele-a-firmy/volani/wifi-volani](https://www.o2.cz/podnikatele-a-firmy/volani/wifi-volani) | 11:06:05 11:06:08 11:06:09 | výchozí | 0/7 | – | 0/0 | 0/0 | 0/0 | – |
| 64D | [/podpora/oneplay/podporovana-zarizeni](https://www.o2.cz/podpora/oneplay/podporovana-zarizeni) | 11:06:28 11:06:32 11:06:33 | výchozí | 0/6 | – | 0/0 | 0/0 | 0/0 | – |
| 64M | [/podpora/oneplay/podporovana-zarizeni](https://www.o2.cz/podpora/oneplay/podporovana-zarizeni) | 11:06:28 11:06:32 11:06:33 | výchozí | 0/6 | – | 0/0 | 0/0 | 0/0 | – |
| 65D | [/osobni/internet/kladno](https://www.o2.cz/osobni/internet/kladno) | 11:06:52 11:06:56 11:06:56 | výchozí | 0/7 | 499 299 599 399 | 4/4 | 4/4 | 4/4 | – |
| 65M | [/osobni/internet/kladno](https://www.o2.cz/osobni/internet/kladno) | 11:07:00 11:07:04 11:07:05 | výchozí | 0/7 | 499 299 599 399 | 4/4 | 4/4 | 4/4 | – |
| 66D | [/osobni/internet/most](https://www.o2.cz/osobni/internet/most) | 11:06:09 11:06:14 11:06:14 | výchozí | 0/7 | 499 299 599 399 | 4/4 | 4/4 | 4/4 | – |
| 66M | [/osobni/internet/most](https://www.o2.cz/osobni/internet/most) | 11:06:14 11:06:19 11:06:19 | výchozí | 0/7 | 499 299 599 399 | 4/4 | 4/4 | 4/4 | – |
| 67D | [/osobni/internet/opava](https://www.o2.cz/osobni/internet/opava) | 11:06:37 11:06:41 11:06:42 | výchozí | 0/7 | 499 299 599 399 | 4/4 | 4/4 | 4/4 | – |
| 67M | [/osobni/internet/opava](https://www.o2.cz/osobni/internet/opava) | 11:06:39 11:06:43 11:06:45 | výchozí | 0/7 | 499 299 599 399 | 4/4 | 4/4 | 4/4 | – |
| 68D | [/osobni/internet/teplice](https://www.o2.cz/osobni/internet/teplice) | 11:07:00 11:07:04 11:07:05 | výchozí | 0/7 | 499 299 599 399 | 4/4 | 4/4 | 4/4 | – |
| 68M | [/osobni/internet/teplice](https://www.o2.cz/osobni/internet/teplice) | 11:07:02 11:07:07 11:07:07 | výchozí | 0/7 | 499 299 599 399 | 4/4 | 4/4 | 4/4 | – |
| 69D | [/osobni/internet/prerov](https://www.o2.cz/osobni/internet/prerov) | 11:06:13 11:06:17 11:06:18 | výchozí | 0/7 | 499 299 599 399 | 4/4 | 4/4 | 4/4 | – |
| 69M | [/osobni/internet/prerov](https://www.o2.cz/osobni/internet/prerov) | 11:06:19 11:06:23 11:06:24 | výchozí | 0/7 | 499 299 599 399 | 4/4 | 4/4 | 4/4 | – |
| 70D | [/osobni/volani/roaming/cina](https://www.o2.cz/osobni/volani/roaming/cina) | 11:06:38 11:06:42 11:06:43 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 70M | [/osobni/volani/roaming/cina](https://www.o2.cz/osobni/volani/roaming/cina) | 11:06:47 11:06:51 11:06:52 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 71D | [/osobni/volani/roaming/vietnam](https://www.o2.cz/osobni/volani/roaming/vietnam) | 11:07:10 11:07:14 11:07:15 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 71M | [/osobni/volani/roaming/vietnam](https://www.o2.cz/osobni/volani/roaming/vietnam) | 11:07:11 11:07:14 11:07:15 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 72D | [/osobni/volani/roaming/maroko](https://www.o2.cz/osobni/volani/roaming/maroko) | 11:06:22 11:06:25 11:06:26 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 72M | [/osobni/volani/roaming/maroko](https://www.o2.cz/osobni/volani/roaming/maroko) | 11:06:23 11:06:27 11:06:28 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 73D | [/osobni/volani/roaming/tunisko](https://www.o2.cz/osobni/volani/roaming/tunisko) | 11:06:48 11:06:52 11:06:52 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 73M | [/osobni/volani/roaming/tunisko](https://www.o2.cz/osobni/volani/roaming/tunisko) | 11:06:49 11:06:53 11:06:54 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 74D | [/osobni/volani/roaming/izrael](https://www.o2.cz/osobni/volani/roaming/izrael) | 11:07:13 11:07:16 11:07:17 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 74M | [/osobni/volani/roaming/izrael](https://www.o2.cz/osobni/volani/roaming/izrael) | 11:07:20 11:07:24 11:07:24 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 75D | [/osobni/volani/roaming/norsko](https://www.o2.cz/osobni/volani/roaming/norsko) | 11:06:28 11:06:32 11:06:32 | výchozí | 0/0 | 6.5 | 1/1 | 1/1 | 1/1 | – |
| 75M | [/osobni/volani/roaming/norsko](https://www.o2.cz/osobni/volani/roaming/norsko) | 11:06:30 11:06:33 11:06:34 | výchozí | 0/0 | 6.5 | 1/1 | 1/1 | 1/1 | – |
| 76D | [/osobni/volani/roaming/kena](https://www.o2.cz/osobni/volani/roaming/kena) | 11:06:57 11:07:01 11:07:01 | výchozí | 0/2 | 999 66.55 54.45 12.1 9.6 3.9 | 6/6 | 6/6 | 6/6 | – |
| 76M | [/osobni/volani/roaming/kena](https://www.o2.cz/osobni/volani/roaming/kena) | 11:06:57 11:07:01 11:07:02 | výchozí | 0/2 | 999 66.55 54.45 12.1 9.6 3.9 | 6/6 | 6/6 | 6/6 | – |
| 77D | [/osobni/volani/roaming/singapur](https://www.o2.cz/osobni/volani/roaming/singapur) | 11:07:20 11:07:24 11:07:25 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 77M | [/osobni/volani/roaming/singapur](https://www.o2.cz/osobni/volani/roaming/singapur) | 11:07:22 11:07:25 11:07:26 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 78D | [/osobni/volani/roaming/jihoafricka-republika](https://www.o2.cz/osobni/volani/roaming/jihoafricka-republika) | 11:06:32 11:06:35 11:06:36 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 78M | [/osobni/volani/roaming/jihoafricka-republika](https://www.o2.cz/osobni/volani/roaming/jihoafricka-republika) | 11:06:36 11:06:40 11:06:40 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 79D | [/osobni/volani/roaming/novy-zeland](https://www.o2.cz/osobni/volani/roaming/novy-zeland) | 11:06:59 11:07:03 11:07:03 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 79M | [/osobni/volani/roaming/novy-zeland](https://www.o2.cz/osobni/volani/roaming/novy-zeland) | 11:07:06 11:07:10 11:07:11 | výchozí | 0/3 | 199 399 499 66.55 54.45 12.1 9.6 3.9 | 8/8 | 8/8 | 8/8 | – |
| 80D | [/podnikatele-a-firmy/volani/roaming/cina](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/cina) | 11:07:30 11:07:33 11:07:34 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 80M | [/podnikatele-a-firmy/volani/roaming/cina](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/cina) | 11:07:30 11:07:34 11:07:35 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 81D | [/podnikatele-a-firmy/volani/roaming/vietnam](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/vietnam) | 11:06:38 11:06:42 11:06:42 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 81M | [/podnikatele-a-firmy/volani/roaming/vietnam](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/vietnam) | 11:06:40 11:06:44 11:06:45 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 82D | [/podnikatele-a-firmy/volani/roaming/maroko](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/maroko) | 11:07:07 11:07:11 11:07:12 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 82M | [/podnikatele-a-firmy/volani/roaming/maroko](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/maroko) | 11:07:08 11:07:13 11:07:14 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 83D | [/podnikatele-a-firmy/volani/roaming/tunisko](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/tunisko) | 11:07:31 11:07:35 11:07:36 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 83M | [/podnikatele-a-firmy/volani/roaming/tunisko](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/tunisko) | 11:07:39 11:07:43 11:07:44 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 84D | [/podnikatele-a-firmy/volani/roaming/izrael](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/izrael) | 11:06:44 11:06:48 11:06:49 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 84M | [/podnikatele-a-firmy/volani/roaming/izrael](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/izrael) | 11:06:46 11:06:50 11:06:51 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 85D | [/podnikatele-a-firmy/volani/roaming/norsko](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/norsko) | 11:07:16 11:07:20 11:07:21 | výchozí | 0/0 | 5.37 6.5 | 2/2 | 2/2 | 2/2 | – |
| 85M | [/podnikatele-a-firmy/volani/roaming/norsko](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/norsko) | 11:07:17 11:07:21 11:07:22 | výchozí | 0/0 | 5.37 6.5 | 2/2 | 2/2 | 2/2 | – |
| 86D | [/podnikatele-a-firmy/volani/roaming/kena](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/kena) | 11:07:40 11:07:44 11:07:44 | výchozí | 0/3 | 825.62 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 11/11 | 11/11 | 11/11 | – |
| 86M | [/podnikatele-a-firmy/volani/roaming/kena](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/kena) | 11:07:41 11:07:45 11:07:46 | výchozí | 0/3 | 825.62 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 11/11 | 11/11 | 11/11 | – |
| 87D | [/podnikatele-a-firmy/volani/roaming/singapur](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/singapur) | 11:06:49 11:06:52 11:06:53 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 87M | [/podnikatele-a-firmy/volani/roaming/singapur](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/singapur) | 11:06:52 11:06:56 11:06:57 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 88D | [/podnikatele-a-firmy/volani/roaming/jihoafricka-republika](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/jihoafricka-republika) | 11:07:19 11:07:22 11:07:23 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 88M | [/podnikatele-a-firmy/volani/roaming/jihoafricka-republika](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/jihoafricka-republika) | 11:07:26 11:07:30 11:07:31 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 89D | [/podnikatele-a-firmy/volani/roaming/novy-zeland](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/novy-zeland) | 11:07:49 11:07:53 11:07:54 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
| 89M | [/podnikatele-a-firmy/volani/roaming/novy-zeland](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/novy-zeland) | 11:07:50 11:07:54 11:07:54 | výchozí | 0/4 | 164.47 329.76 412.4 55 66.55 45 54.45 10 12.1 7.93 9.6 3.23 3.9 | 13/13 | 13/13 | 13/13 | – |
