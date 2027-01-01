# AXO · Nezávislá přejímka fáze 2 · 1. 1. 2027

**FAIL. Fázi 2 ponechat otevřenou.** Čtyři chyby P1 mohou změnit rozhodnutí editorky nebo odhalit citlivý údaj. Při prvním otevření Přehledu a po návratu z jiné karty se lze spolehnout na starou shodu právě ve chvíli, kdy už se na webu cena změnila. Ani úspěšný průchod živými stránkami tato selhání nevylučuje.

[Zadání #30](https://github.com/irisKaX/AXO-02/issues/30) · [Předání #29](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8281525575) · [Draft PR #31](https://github.com/irisKaX/AXO-02/pull/31) · [Nálezy a reprodukce](FINDINGS.md) · [Živé návštěvy](FIELD.md) · [Metoda a příkazy](METHOD.md) · [Rychlé ověření dat](verify.py)

## Jediný posuzovaný soubor

| Údaj | Ověřeno |
|---|---|
| Originál | [AXO-1.5.0-test.1.zip](https://github.com/irisKaX/AXO-02/blob/d27a503b32347613652f7a5ed79de1dcad558893/AXO-1.5.0-test.1.zip), 879 214 B, 29 souborů |
| SHA-256 | `58ed3484c10d306e0add9a33baffabc7bda888d4f0ac099987f206f16c36012a` |
| Zdroj | `d27a503b32347613652f7a5ed79de1dcad558893`, Collector 1.1.7, Analyzer 1.4.5, rozhraní 1.1, UI 1.5.0-test.1 |
| Technologie | Manifest V3, verze 1.5.0, oprávnění activeTab a scripting, žádné trvalé hosty. Samostatné varianty mimo tento ZIP nebyly kandidátem. |

Staženo přes GitHub Contents API na přesný commit před sestavením. Obsah je po bajtech totožný s blobem `fb51b07617734f774124ef4a69f610d7fe30677f` a s čistým sestavením. Nula rozdílů v archivu i po rozbalení. [Integrita a původ jednotlivých souborů](evidence/integrity.json).

## Co brání převzetí

| Priorita | Problém | Prokazatelný dopad | Předáno do #29 |
|---|---|---|---|
| P1 | Bezpečnost titulku | V AXO se před skenem objeví citlivý titulek a po skenu se vrátí ve viditelném výběru zdroje. | [Postup](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8282186171) |
| P1 | Identita kupónů | Různé kódy dostávají shodu či rozpor. Potvrzeno v detailu a po skutečném rozdělení textu značkami. | [Postup](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8282220309) · [doplnění](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8282663802) |
| P1 | Cena uvnitř podmínky | K ceně 583 přibude v 8/8 případech smyšlená aktuální cena 900. Čtyři skutečná porovnání se ztratí. | [Postup](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8282220309) |
| P1 | Stará shoda během čekání | Při Zobrazit a při návratu z pozadí zůstává jistý výrok o 537 při již viditelných 591. | [Zobrazit](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8282312759) · [pozadí](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8282401020) |

Bez doložené P0. Jako P2 pro spolehlivost testování vedu nedostatečnou síťovou izolaci U11 a citlivost přípravy U21 na načasování. U jednotlivých testů jsou níže uvedeny výsledky včetně neúspěšných pokusů. P3 pro použitelnost představuje delší cesta klávesnicí. V řízeném případu sedmi cen vedlo od otevření k tlačítku Skenovat 19 kroků Tab. Po skenu bylo k tlačítku Zobrazit potřeba dalších 33 stisků Tab. Cesta je průchodná. Vhodné je ověřit pořadí při praktickém převzetí.

## Tabulka kontrol

Z je původní rozbalený ZIP v reálném Google Chrome, S jsou zdroje revize, H je samostatný test historických vstupů s Collectorem ze ZIPu a modelem ze zdrojů. Pokud není uveden živý web, používají se řízené nebo uložené vstupy. Podrobné kroky jsou v [METHOD.md](METHOD.md).

| Oblast | Očekávání | Měření a důkaz | Verdikt |
|---|---|---|---|
| Obsah a zdroje S/Z | Platný původ a totožné sestavení | [29/29](evidence/integrity.json), včetně shody šesti společných souborů jádra. [Strom současného main](evidence/trees.json) zachován při výpočtu bez sloučení. | PASS |
| Oprávnění a snímky Z | Jen aktivovaná karta, bez automatického přístupu a snímků | [Nedostupné snímání](evidence/capture-b-zip.json), žádná nová karta či požadavek při pokusu. Sdílený kód obsahuje větev pro debugger, který tato varianta nemá. [Ručně zadaná URL](evidence/privacy30.json) bez automatického skenu. | PASS |
| Soukromí Z | Bez citlivých údajů na všech obrazovkách | [Devět kontrol](evidence/more-privacy.json) zachovalo cenu bez zásahu značek. [Titulek](evidence/privacy30.json) ochranu obešel. Bez potvrzeného přenosu do sítě nebo úložiště. | **FAIL P1** |
| Původní projektové sady S | Trvalé ochrany jádra a UI | [17/17 offline, 147/147 rozhraní, 32/32 stavů UI a prahů, 150/150 neupravených očekávání před opravou #25](evidence/gates.json). [6/6 přehrání](evidence/phase.json). Technická složka [25/25 K](evidence/k.json) a [12/12 N](evidence/n.json). | PASS v tomto rozsahu |
| Projektové UI Z a kontrolní build | Všechny U bez zásahu | [Z 26/27](evidence/original.json), U11 chrome-error. [Sestavení 25/27](evidence/rebuilt-ui.json), navíc U21. [U11 1/1 při lokálním HTTPS](evidence/u11-local.json), U21 nad Z 3/3. [Diagnostika](METHOD.md). | **FAIL původního běhu** |
| Kontrakt S/Z | Vyloučit nesprávný dokument a pozdní potvrzení | [17 příkladů a 14 odmítnutých porušení vazeb](evidence/contract.json). [Požadavek 5 vítězí, po zavření žádná data](evidence/sessions-b-zip.json). | PASS |
| Ceny #25 H | Udržet viditelnou cenu a správný výrok | [432/432](evidence/prices25.json), 80 shod, 80 rozporů, 272 oprávněně bez porovnání. Žádné falešné výroky ani chybějící přehodnocení. | PASS |
| Historie #19 a #23 H | Dříve správné výsledky bez ztráty | [214/214, 258/258 podle průniku období a 8/8](evidence/prices.json). Původní doslovný klíč 254/258, vysvětlení níže. | PASS s popsaným klíčem |
| Oneplay, FAQ a čas H/Z | Viditelná cena má přednost, konec +1 ms | [48/48](evidence/oneplay.json) před, na a po hranici 1. 2. v Praze, otevřený i zavřený FAQ, s deklarací i bez ní. [Časová změna bez zásahu](evidence/period-b-zip.json) zneplatnila výsledek. | PASS |
| Nové kombinace H/Z | Jen porovnatelné podmínky, správný počet cen | [116/152 pevných očekávání, 24 případů omezení](evidence/new-prices.json). [Dalších 16/32 s HTML uvnitř kódu](evidence/split.json). [V UI se chyby projevily v 6 z 10 vybraných scénářů](evidence/editor.json). | **FAIL 2× P1** |
| Změny zdroje a API Z | CSSOM bez mutace DOM, odpověď před dokončením | [display](evidence/display-b-zip.json) 16 vstupů, pět změn ceny a jedna čistě vizuální kontrola. [Původní API](evidence/freshness-b-zip.json) a [3 zpožděné odpovědi včetně výpadku](evidence/background.json) vracejí odpovídající stav. | PASS pro detekci a čekání |
| Přehled a detail Z | Při čekání žádný jistý výrok | [Tři aktivace Zobrazit](evidence/return.json) a [dva skutečné návraty](evidence/background.json) ukázaly starou shodu. Poté ji AXO odebralo. | **FAIL P1** |
| Robots, hlavičky, termíny Z/S | Neexistující data nezakládají povolení, vypršení v okamžiku T | [14/14 meta a HTTP](evidence/headers-b-zip.json), čtyři dřívější chyby nyní UNCLEAR_RULE. [48/48 kalendář a ±1 ms](evidence/dates.json). [Změna v čase, přesměrování a 404](evidence/navigation-b-zip.json). | PASS |
| Canonical, viewport, obrázky Z/S | Správná URL a rozlišení neznámé velikosti od nuly | [10/10 sestav](evidence/seo-b-zip.json) včetně base a hlavičky Link. [4 viewporty](evidence/viewport.json). Dvě užití jednoho souboru 31 237 B, kódované tělo 224 B, přenos 524 B. 2× NOT_SELECTED a 1× NOT_EXPOSED. | PASS |
| Ikona, oprávnění a karty Z | Oddělit stejnou URL, zavření, navigaci i pozdní výsledky | [U01, U06–10, U14, U18, U26](evidence/original.json), [ruční výběr](evidence/u11-local.json) a [12 doplňujících aktivací](evidence/early.json). Nepravidelnost prvního kliknutí viz metodu. | PASS pro vazbu na kartu |
| Význam pro editorku Z | Odlišit sběr, stáří a výsledek, nehlásit indexaci | [7/0/7](evidence/editor.json) v Přehledu i detailu, žádné ověřené ceny. Nový čas i 689 místo 533 po obnově. U12, U13, U16, U17, U22, U24 a U25 prošly. [Kontrola čitelnosti](evidence/readability.png). | PASS mimo uvedené P1 |
| Reálný web Z | Ikona, Plocha, sken, Přehled, detail, návrat, obnova | [4 adresy, 6 průchodů, 46/46 doložených výskytů a dalších 29 otevřených detailů](FIELD.md). Komfort 199, HBO Max 7 cen balíčků. | PASS v měřeném rozsahu |

## Původ, změny a omezení

- Ověřil jsem předky #18 `773b813`, #21 `0f69126`, #27 `5fbcd74` a původní main `cefc734`. Proti #21 se v src změnily pouze offers.js, report.js, thresholds.js a visible.js v Analyzeru. Proti #27 se v extension-ui změnilo sedm souborů. Sestavení prokazuje společný Collector, watch, Inspector, signals, worker a licence. Mezi 402 novými a 15 měněnými soubory vůči společnému základu není smazání. Změny stávajících souborů se týkají dokumentace, sestavení, Collectoru a jeho testů. Kontrola generovaného UI nenašla ukázková vyhodnocení. Odlišné řízené i veřejné stránky vracely odpovídající různá data. Mimo požadavek na vlastní URL nevznikl v kontrolovaných cestách UI neočekávaný přístup k webu. Volitelné HTTP měření jádra proběhlo až na pokyn odděleného klienta, bez cookie a Refereru. UI hlavičky samo nezjišťuje a nedokládá skutečnou indexaci.
- Během přejímky se main posunul až na `75e9d09` pouze v prototypu 27. Commit kandidáta tuto pozdější změnu neobsahuje. Výpočet `git merge-tree --write-tree` pomocí [trees.py](trees.py) nahlásil nula konfliktů a ponechal přesně novější blob prototypu. Žádný merge, zásah do prototypu, katalogu, ROADMAP ani změna cílové větve. Dvě koncové mezery v licenčním textu fontů jsou formální rozdíl při kontrole diffu. Nemají vliv na binární shodu.
- [Historický klíč](evidence/prices-matrix.json) uchovává oba sloupce. U conflict-683 a conflict-691 je začátek Offer 14. 7. v 09:17 a UnitPriceSpecification ve 13:43 pražského času. V poledne téhož dne platí jen první, následující den oba. [Dřívější klíč #23](https://github.com/irisKaX/AXO-02/blob/ff686d82603e224b81cbed5a5754b9ca4857d475/reviews/issue23/REGRESSIONS.md) tak vysvětluje rozdíl čtyř očekávání ve dvou šířkách. [214 dalších případů](evidence/prices-new.json) a [osm doplňků](evidence/prices-extra.json) souhlasí doslova.
- V [referenci 111 tvrzení](evidence/gates.json) je 56/60 doložených rozhodnutí při přesnosti 56/56, 51 odůvodněných nejistot a čtyři nedoložené konce animovaných počítadel. Po doloženém konci všechny čtyři kontroly projdou. [Vlastní zpomalení a zastavení](evidence/counters.json) ukazuje mezihodnotu 78 či 58 oproti konečným 108 a 110. Pevná pauza nepotvrzuje dokončení animace. Offline přehrání 76 běhů nehlásí nové chyby nebo ztráty.
- Při kontrole [7/0/7](evidence/editor.json) vedly Tab, Enter a Escape na detail i zpět, fokus se vrátil na kartu prices. Při 1280 × 720, 1366 × 768 a 1440 × 900 nulové vodorovné přetečení dokumentu. Detail na menší výšce vyžaduje svislé posouvání. Snímek pořídila automatizace na syntetické stránce, rozšíření nesnímalo obrazovku.

## Prodleva a režie

Měřeno od změny pravidla po první pozorovaný stav old. Podíl času je rozdíl hodnot TaskDuration z CDP ve zdrojové kartě za přibližně 10 s dělený dobou měření. Nejde o spotřebu CPU celého počítače. Výsledky při souběhu ostatních sad a při samostatném běhu se výrazně liší.

| Scénář | Bez sledování | Se sledováním | Rozpoznání CSSOM |
|---|---:|---:|---:|
| [Malá stránka, souběh](evidence/watch.json) | 0,01 % | 0,20 % | 743 ms |
| [550 dalších odstavců, souběh](evidence/watch.json) | 0,03 % | 3,13 % | 9 376 ms |
| [Malá stránka samostatně, 2 běhy](evidence/quiet.json) | 0,01 % | 0,17 % | 697 a 700 ms |
| [550 odstavců samostatně, 2 běhy](evidence/quiet.json) | 0,01–0,02 % | 1,55–1,61 % | 707 a 720 ms |

[Plánování kontroly](../../src/inspector/index.js#L174-L180) upravuje interval podle nákladnosti až na 10 sekund. Není zaručena reakce do jedné či dvou sekund. Při 5,3s neodpovídajícím zdroji se panel přepnul na nejistý v +2 786 ms a po zotavení zpět v +5 349 ms. Samostatná měření nižší režie neruší závažnost chyby při aktivaci panelu. Pro velké dokumenty doporučuji sledovat skutečné stáří potvrzení a při návratu na novou odpověď počkat.

## Další postup

Claude má čtyři reprodukce v #29. Po opravě předat novou verzi v témže PR, nový commit, SHA-256 a jeden ZIP. Zachovat přísné klíče, počty i původní částky. Při další přejímce znovu zahrnout všechna selhání, skutečně odlišné HTML, aktivaci z pozadí, časové hranice a živé O₂. Ověřit znovu soulad s tehdejším main. Do úspěšné přejímky nepokračovat uzavřením fáze nebo navazující implementací.

## Praktická zkouška pro Iris na Macu

Až po novém technickém PASS použít výhradně stejnou schválenou verzi a otisk.

1. V Terminálu ověřit `shasum -a 256 cesta/k/souboru.zip` proti #30, rozbalit. V samostatném profilu Chromu na `chrome://extensions` zapnout režim vývojáře, načíst rozbalenou složku s manifest.json. Nenechat zapnutou starší verzi AXO.
2. Otevřít Oneplay a HBO Max. Na každé zkusit ikonu hned po instalaci, ověřit správný zdroj a Plochu bez samovolného skenu. Skenovat → Zobrazit → Přehled → detail ceny. Porovnat viditelnou kartu, samostatnou cenu a Spolu. Shoda částky nepotvrzuje správnost ceníku.
3. Zpět na Plochu a Zobrazit musí zachovat čas. Přepnout zdroj i záložku, změnit viditelnou nabídku, vrátit se do AXO. Dokud stránka neodpoví, nesmí být vidět stará shoda. Obnovit sken musí změnit čas a načíst nový obsah. Zavřít jednu zdrojovou kartu a ověřit, že druhá zůstane správně přiřazená.
4. Vyzkoušet klávesnici, čitelnost, výběr karty a vlastní adresu. Do #30 zapsat verzi, otisk, Chrome/macOS, výsledek a případnou reprodukci bez citlivých dat. Při chybě pokračovat v #29 a #30. Konečné rozhodnutí náleží Iris.
