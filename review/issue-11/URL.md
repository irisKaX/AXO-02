# Ověření veřejných URL O₂

[Závěr review](README.md) · [Offline scénáře](SCENARE.md)

Dne 29. 12. 2026 se nepodařilo získat žádnou z níže uvedených stránek. **Živá kontrola je neúplná.** Tunel k `www.o2.cz` odmítla síťová politika prostředí před načtením dokumentu. HTTP 403 při CONNECT tedy nevypovídá o odpovědi O₂. Chrome hlásil `net::ERR_TUNNEL_CONNECTION_FAILED`. Značka **B** znamená blokováno před načtením. Nelze rozhodovat o shodách, neshodách, existenci adresy, přesměrováních, obsahu ani počtu cen.

## Nový výběr pro review

Celkem 24 navržených cest mimo 77 adres v podkladech. Vycházejí z cest měst, roamingu a sekcí pro firmy. Automaticky jsem vyloučil shody URL s dostupnými sadami. Zda existují, nesměřují na kopie a nebyly použity mimo zveřejněné sady, musí potvrdit až živý běh. Do požadovaného minima 20 se započítává **0**. Při dalším měření je třeba výběr doplnit z aktuálních odkazů O₂ o různé produktové šablony s cenami a vyřadit duplicitní cíle. Samotné obměny zemí nabídky dostatečně nepokrývají.

Google Chrome 159, čisté kontexty, desktop 1440 × 900 a mobilní emulace 390 × 844 s dotykem. Pouze veřejné GET na stejném hostiteli.

| Cesta na https://www.o2.cz | Desktop | Mobil |
|---|---|---|
| [/osobni/internet/ostrava](https://www.o2.cz/osobni/internet/ostrava) | B | B |
| [/osobni/internet/plzen](https://www.o2.cz/osobni/internet/plzen) | B | B |
| [/osobni/internet/liberec](https://www.o2.cz/osobni/internet/liberec) | B | B |
| [/osobni/internet/olomouc](https://www.o2.cz/osobni/internet/olomouc) | B | B |
| [/osobni/internet/pardubice](https://www.o2.cz/osobni/internet/pardubice) | B | B |
| [/osobni/internet/zlin](https://www.o2.cz/osobni/internet/zlin) | B | B |
| [/osobni/internet/hradec-kralove](https://www.o2.cz/osobni/internet/hradec-kralove) | B | B |
| [/osobni/internet/ceske-budejovice](https://www.o2.cz/osobni/internet/ceske-budejovice) | B | B |
| [/osobni/volani/roaming/nemecko](https://www.o2.cz/osobni/volani/roaming/nemecko) | B | B |
| [/osobni/volani/roaming/rakousko](https://www.o2.cz/osobni/volani/roaming/rakousko) | B | B |
| [/osobni/volani/roaming/slovensko](https://www.o2.cz/osobni/volani/roaming/slovensko) | B | B |
| [/osobni/volani/roaming/chorvatsko](https://www.o2.cz/osobni/volani/roaming/chorvatsko) | B | B |
| [/osobni/volani/roaming/italie](https://www.o2.cz/osobni/volani/roaming/italie) | B | B |
| [/osobni/volani/roaming/spanelsko](https://www.o2.cz/osobni/volani/roaming/spanelsko) | B | B |
| [/osobni/volani/roaming/recko](https://www.o2.cz/osobni/volani/roaming/recko) | B | B |
| [/osobni/volani/roaming/turecko](https://www.o2.cz/osobni/volani/roaming/turecko) | B | B |
| [/podnikatele-a-firmy/volani/roaming/nemecko](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/nemecko) | B | B |
| [/podnikatele-a-firmy/volani/roaming/slovensko](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/slovensko) | B | B |
| [/podnikatele-a-firmy/volani/roaming/polsko](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/polsko) | B | B |
| [/podnikatele-a-firmy/volani/roaming/rakousko](https://www.o2.cz/podnikatele-a-firmy/volani/roaming/rakousko) | B | B |
| [/podnikatele-a-firmy/internet](https://www.o2.cz/podnikatele-a-firmy/internet) | B | B |
| [/podnikatele-a-firmy/volani](https://www.o2.cz/podnikatele-a-firmy/volani) | B | B |
| [/podnikatele-a-firmy/cloud](https://www.o2.cz/podnikatele-a-firmy/cloud) | B | B |
| [/podnikatele-a-firmy/telefony-a-zarizeni](https://www.o2.cz/podnikatele-a-firmy/telefony-a-zarizeni) | B | B |

## Opakování původních sad a kontrola uložených výsledků

Původní `tests/reference/run.mjs live` zkusil 15 URL ve dvou šířkách. Pět sad `tests/visible/run.mjs` zahrnuje 74 URL. Po odstranění překryvu jde o 77 adres. Běhy s Chromium 156 používaly 1048 × 900, DPR 2, a 390 × 844, DPR 1. Zde jde o změnu rozměrů okna. Skript neaktivuje dotykové ovládání.

Přepočet posledních dvou sloupců vychází pouze ze souborů [tests/visible/results](../../tests/visible/results) ve stavu `settled` se zavřeným FAQ, pole `after`. Zápis znamená správně podle původního hodnotitele / počet očekávání, případně + počet nepřiřazených výstupů s `current=true` a `READ`. Ty nelze bez obrazu prohlásit za chybu ani potvrdit. Pomlčka značí vynechání z cenové sady. 0/0 znamená nulový počet anotací. Žádné archivní číslo není nezávislým měřením finální verze.

| Sada | Commit Analyzeru | Šířka | URL | Čekáno | Přečteno | Nejasné | Chybně | Nenalezeno | Porovnáno s daty | Navíc |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| puvodni-15 | 6b28864 | desktop | 12 | 81 | 81 | 0 | 0 | 0 | 79 | 9 |
| puvodni-15 | 6b28864 | mobile | 12 | 81 | 81 | 0 | 0 | 0 | 79 | 6 |
| kontrolni-1 | 6849062 | desktop | 13 | 73 | 64 | 3 | 6 | 0 | 2 | 3 |
| kontrolni-1 | 6849062 | mobile | 13 | 57 | 46 | 2 | 6 | 3 | 2 | 11 |
| kontrolni-2 | bfb8a50 | desktop | 16 | 95 | 67 | 19 | 9 | 0 | 12 | 0 |
| kontrolni-2 | bfb8a50 | mobile | 16 | 87 | 65 | 13 | 9 | 0 | 10 | 0 |
| kontrolni-3 | e3ffd1a | desktop | 16 | 67 | 54 | 8 | 5 | 0 | 0 | 0 |
| kontrolni-3 | e3ffd1a | mobile | 16 | 49 | 36 | 8 | 5 | 0 | 0 | 0 |
| kontrolni-4 | 08c47ca | desktop | 17 | 79 | 79 | 0 | 0 | 0 | 10 | 0 |
| kontrolni-4 | 08c47ca | mobile | 17 | 61 | 61 | 0 | 0 | 0 | 10 | 0 |

V sadě `puvodni-15` je 12 adres. Tři bez anotovaných cen a sedm ukončených akcí HBO byly předem vyřazeny podle [popisu sady](../../tests/visible/sets/puvodni-15.json). Historické výsledky různých verzí se nesčítají. 79/80 z referenční sady a 79/79 z poslední kontrolní sady měří jiné věci.

| Cesta na https://www.o2.cz | Sada | Desktop teď | Mobil teď | Archiv desktop | Archiv mobil |
|---|---|---|---|---:|---:|
| [/osobni/internet/bezdratovy-internet](https://www.o2.cz/osobni/internet/bezdratovy-internet) | puvodni-15 | B | B | 16/16 +1 | 16/16 +1 |
| [/osobni/volani/datamanie](https://www.o2.cz/osobni/volani/datamanie) | puvodni-15 | B | B | 7/7 | 7/7 |
| [/osobni/oneplay/hbo-a-max](https://www.o2.cz/osobni/oneplay/hbo-a-max) | puvodni-15 | B | B | 7/7 | 7/7 |
| [/osobni/internet/internet-na-cesty](https://www.o2.cz/osobni/internet/internet-na-cesty) | puvodni-15 | B | B | 4/4 | 4/4 |
| [/osobni/internet/machine-tarify](https://www.o2.cz/osobni/internet/machine-tarify) | puvodni-15 | B | B | 4/4 | 4/4 |
| [/osobni/volani/mobilni-tarify](https://www.o2.cz/osobni/volani/mobilni-tarify) | puvodni-15 | B | B | 8/8 | 8/8 |
| [/osobni/oneplay/sport](https://www.o2.cz/osobni/oneplay/sport) | puvodni-15 | B | B | 4/4 | 4/4 |
| [/osobni/oneplay](https://www.o2.cz/osobni/oneplay) | puvodni-15 | B | B | 7/7 +8 | 7/7 +5 |
| [/osobni/internet/optika](https://www.o2.cz/osobni/internet/optika) | puvodni-15 | B | B | 16/16 | 16/16 |
| [/osobni/volani/predplacena-karta](https://www.o2.cz/osobni/volani/predplacena-karta) | puvodni-15 | B | B | 3/3 | 3/3 |
| [/osobni/volani/roaming](https://www.o2.cz/osobni/volani/roaming) | puvodni-15 | B | B | 4/4 | 4/4 |
| [/osobni/volani/tarif-pro-seniory](https://www.o2.cz/osobni/volani/tarif-pro-seniory) | puvodni-15 | B | B | 1/1 | 1/1 |
| [/osobni/o2spolu](https://www.o2.cz/osobni/o2spolu) | kontrolni-1 | B | B | 8/13 +2 | 3/8 +6 |
| [/osobni/internet/o2security](https://www.o2.cz/osobni/internet/o2security) | kontrolni-1 | B | B | 8/8 | 8/8 |
| [/osobni/volani/prejdete-k-nam](https://www.o2.cz/osobni/volani/prejdete-k-nam) | kontrolni-1 | B | B | 8/8 | 8/8 |
| [/osobni/volani/o2-pro-deti](https://www.o2.cz/osobni/volani/o2-pro-deti) | kontrolni-1 | B | B | 1/1 | 1/1 |
| [/osobni/oneplay/smart-tv](https://www.o2.cz/osobni/oneplay/smart-tv) | kontrolni-1 | B | B | 13/15 +1 | 10/11 +1 |
| [/osobni/volani/muj-cloud](https://www.o2.cz/osobni/volani/muj-cloud) | kontrolni-1 | B | B | 6/6 | 6/6 |
| [/podnikatele-a-firmy/volani/mobilni-tarify](https://www.o2.cz/podnikatele-a-firmy/volani/mobilni-tarify) | kontrolni-1 | B | B | 6/6 | 2/2 +4 |
| [/podnikatele-a-firmy/pokladni-reseni](https://www.o2.cz/podnikatele-a-firmy/pokladni-reseni) | kontrolni-1 | B | B | 5/5 | 5/5 |
| [/osobni/oneplay/mini](https://www.o2.cz/osobni/oneplay/mini) | kontrolni-1 | B | B | 7/7 | 1/4 |
| [/osobni/unity](https://www.o2.cz/osobni/unity) | kontrolni-1 | B | B | 0/1 | 0/1 |
| [/osobni/volani/mobilni-tarify/levny-tarif](https://www.o2.cz/osobni/volani/mobilni-tarify/levny-tarif) | kontrolni-1 | B | B | 2/2 | 2/2 |
| [/podnikatele-a-firmy/volani/sms-connector](https://www.o2.cz/podnikatele-a-firmy/volani/sms-connector) | kontrolni-1 | B | B | 0/1 | 0/1 |
| [/osobni/oneplay/zabava](https://www.o2.cz/osobni/oneplay/zabava) | kontrolni-1 | B | B | 0/0 | 0/0 |
| [/osobni/vanoce](https://www.o2.cz/osobni/vanoce) | kontrolni-2 | B | B | 5/16 | 5/16 |
| [/osobni/oneplay/chance-liga](https://www.o2.cz/osobni/oneplay/chance-liga) | kontrolni-2 | B | B | 4/4 | 4/4 |
| [/osobni/oneplay/rodinne-sledovani](https://www.o2.cz/osobni/oneplay/rodinne-sledovani) | kontrolni-2 | B | B | 0/1 | 0/1 |
| [/osobni/volani/nase-sit](https://www.o2.cz/osobni/volani/nase-sit) | kontrolni-2 | B | B | 8/8 | 8/8 |
| [/osobni/volani/mobilni-tarify/tarif-14gb](https://www.o2.cz/osobni/volani/mobilni-tarify/tarif-14gb) | kontrolni-2 | B | B | 2/5 | 2/5 |
| [/osobni/volani/roaming/egypt](https://www.o2.cz/osobni/volani/roaming/egypt) | kontrolni-2 | B | B | 6/8 | 6/8 |
| [/osobni/internet/prevod-internetu](https://www.o2.cz/osobni/internet/prevod-internetu) | kontrolni-2 | B | B | 4/5 | 4/5 |
| [/osobni/internet/5g-na-doma](https://www.o2.cz/osobni/internet/5g-na-doma) | kontrolni-2 | B | B | 16/16 | 16/16 |
| [/osobni/internet/praha](https://www.o2.cz/osobni/internet/praha) | kontrolni-2 | B | B | 4/4 | 4/4 |
| [/podnikatele-a-firmy/internet/internet-do-kancelare](https://www.o2.cz/podnikatele-a-firmy/internet/internet-do-kancelare) | kontrolni-2 | B | B | 4/4 | 4/4 |
| [/podnikatele-a-firmy/internet/internet-v-notebooku](https://www.o2.cz/podnikatele-a-firmy/internet/internet-v-notebooku) | kontrolni-2 | B | B | 4/4 | 4/4 |
| [/podnikatele-a-firmy/internet/pevna-ip-adresa](https://www.o2.cz/podnikatele-a-firmy/internet/pevna-ip-adresa) | kontrolni-2 | B | B | 3/3 | 1/1 |
| [/podnikatele-a-firmy/oneplay](https://www.o2.cz/podnikatele-a-firmy/oneplay) | kontrolni-2 | B | B | 0/4 | 0/2 |
| [/podnikatele-a-firmy/volani/roaming](https://www.o2.cz/podnikatele-a-firmy/volani/roaming) | kontrolni-2 | B | B | 4/4 | 4/4 |
| [/podnikatele-a-firmy/volani/prejdete-k-nam](https://www.o2.cz/podnikatele-a-firmy/volani/prejdete-k-nam) | kontrolni-2 | B | B | 0/6 | 0/2 |
| [/podnikatele-a-firmy/cloud/office-365](https://www.o2.cz/podnikatele-a-firmy/cloud/office-365) | kontrolni-2 | B | B | 3/3 | 3/3 |
| [/osobni/oneplay/vsechny-kanaly](https://www.o2.cz/osobni/oneplay/vsechny-kanaly) | kontrolni-3 | B | B | 13/13 | 7/7 |
| [/osobni/oneplay/sportovni-souteze](https://www.o2.cz/osobni/oneplay/sportovni-souteze) | kontrolni-3 | B | B | 4/4 | 4/4 |
| [/osobni/oneplay/extra-zabava](https://www.o2.cz/osobni/oneplay/extra-zabava) | kontrolni-3 | B | B | 13/15 | 7/9 |
| [/osobni/volani/tarif-a-mobil-pro-mlade](https://www.o2.cz/osobni/volani/tarif-a-mobil-pro-mlade) | kontrolni-3 | B | B | 3/3 | 3/3 |
| [/osobni/volani/data-pro-chytra-zarizeni](https://www.o2.cz/osobni/volani/data-pro-chytra-zarizeni) | kontrolni-3 | B | B | 3/5 | 3/5 |
| [/osobni/volani/mobilni-tarify/tarif-15-mbs](https://www.o2.cz/osobni/volani/mobilni-tarify/tarif-15-mbs) | kontrolni-3 | B | B | 4/5 | 4/5 |
| [/osobni/volani/rodinne-tarify](https://www.o2.cz/osobni/volani/rodinne-tarify) | kontrolni-3 | B | B | 9/9 | 4/4 |
| [/osobni/volani/pruvodce/nejlepsi-cloud-uloziste-srovnani](https://www.o2.cz/osobni/volani/pruvodce/nejlepsi-cloud-uloziste-srovnani) | kontrolni-3 | B | B | 0/2 | 0/2 |
| [/osobni/internet/wifi-na-cesty](https://www.o2.cz/osobni/internet/wifi-na-cesty) | kontrolni-3 | B | B | 0/3 | 0/3 |
| [/osobni/internet/pevna-ip-adresa-pro-internet-na-doma](https://www.o2.cz/osobni/internet/pevna-ip-adresa-pro-internet-na-doma) | kontrolni-3 | B | B | 2/2 | 1/1 |
| [/osobni/internet/bonding](https://www.o2.cz/osobni/internet/bonding) | kontrolni-3 | B | B | 0/0 | 0/0 |
| [/osobni/internet/internet-na-chatu](https://www.o2.cz/osobni/internet/internet-na-chatu) | kontrolni-3 | B | B | 0/1 | 0/1 |
| [/osobni/smart-box](https://www.o2.cz/osobni/smart-box) | kontrolni-3 | B | B | 0/1 | 0/1 |
| [/podnikatele-a-firmy/internet/internet-business](https://www.o2.cz/podnikatele-a-firmy/internet/internet-business) | kontrolni-3 | B | B | 0/1 | 0/1 |
| [/podnikatele-a-firmy/cloud/office-365/enterprise](https://www.o2.cz/podnikatele-a-firmy/cloud/office-365/enterprise) | kontrolni-3 | B | B | 3/3 | 3/3 |
| [/podnikatele-a-firmy/telefony-a-zarizeni/o2-hw-flexi](https://www.o2.cz/podnikatele-a-firmy/telefony-a-zarizeni/o2-hw-flexi) | kontrolni-3 | B | B | 0/0 | 0/0 |
| [/osobni/oneplay/komfort](https://www.o2.cz/osobni/oneplay/komfort) | kontrolni-4 | B | B | 14/14 | 8/8 |
| [/osobni/oneplay/extra-sport](https://www.o2.cz/osobni/oneplay/extra-sport) | kontrolni-4 | B | B | 15/15 | 9/9 |
| [/osobni/oneplay/maximum](https://www.o2.cz/osobni/oneplay/maximum) | kontrolni-4 | B | B | 13/13 | 7/7 |
| [/osobni/oneplay/tipsport-extraliga](https://www.o2.cz/osobni/oneplay/tipsport-extraliga) | kontrolni-4 | B | B | 4/4 | 4/4 |
| [/osobni/oneplay/liga-mistru](https://www.o2.cz/osobni/oneplay/liga-mistru) | kontrolni-4 | B | B | 4/4 | 4/4 |
| [/osobni/oneplay/motorsport](https://www.o2.cz/osobni/oneplay/motorsport) | kontrolni-4 | B | B | 4/4 | 4/4 |
| [/osobni/oneplay/premier-league](https://www.o2.cz/osobni/oneplay/premier-league) | kontrolni-4 | B | B | 4/4 | 4/4 |
| [/osobni/volani/mobilni-tarify/tarif-40-mbs](https://www.o2.cz/osobni/volani/mobilni-tarify/tarif-40-mbs) | kontrolni-4 | B | B | 5/5 | 5/5 |
| [/osobni/volani/pruvodce/jak-vybrat-datovy-tarif-gigabyty-vs-rychlost](https://www.o2.cz/osobni/volani/pruvodce/jak-vybrat-datovy-tarif-gigabyty-vs-rychlost) | kontrolni-4 | B | B | 0/0 | 0/0 |
| [/osobni/internet/brno](https://www.o2.cz/osobni/internet/brno) | kontrolni-4 | B | B | 4/4 | 4/4 |
| [/osobni/internet/zrychlujeme](https://www.o2.cz/osobni/internet/zrychlujeme) | kontrolni-4 | B | B | 0/0 | 0/0 |
| [/osobni/moje-o2](https://www.o2.cz/osobni/moje-o2) | kontrolni-4 | B | B | 0/0 | 0/0 |
| [/osobni/ai-eva](https://www.o2.cz/osobni/ai-eva) | kontrolni-4 | B | B | 0/0 | 0/0 |
| [/podnikatele-a-firmy/cloud/office-365/microsoft-copilot](https://www.o2.cz/podnikatele-a-firmy/cloud/office-365/microsoft-copilot) | kontrolni-4 | B | B | 3/3 | 3/3 |
| [/podnikatele-a-firmy/cloud/office-365/microsoft-defender](https://www.o2.cz/podnikatele-a-firmy/cloud/office-365/microsoft-defender) | kontrolni-4 | B | B | 3/3 | 3/3 |
| [/podnikatele-a-firmy/cloud/office-365/microsoft-teams](https://www.o2.cz/podnikatele-a-firmy/cloud/office-365/microsoft-teams) | kontrolni-4 | B | B | 3/3 | 3/3 |
| [/podnikatele-a-firmy/cloud/datove-centrum](https://www.o2.cz/podnikatele-a-firmy/cloud/datove-centrum) | kontrolni-4 | B | B | 3/3 | 3/3 |
| [/osobni/internet](https://www.o2.cz/osobni/internet) | reference | B | B | — | — |
| [/osobni/internet/o2-mesh](https://www.o2.cz/osobni/internet/o2-mesh) | reference | B | B | — | — |
| [/podpora/vyuctovani/reklamace](https://www.o2.cz/podpora/vyuctovani/reklamace) | reference | B | B | — | — |
