# Veřejné O2 a rychlost

**PASS v rozsahu ověřených vstupů.** Dne 1. 1. 2027 od 11:24:41 UTC. Google Chrome 159.0.8154.112 na Linuxu, čisté profily bez přihlášení, původní základní ZIP. Čtyři adresy, šest měření. Úzký viewport 390 × 844 na stejném Chrome není fyzický telefon. Nepořizoval jsem snímky stránek.

## Vlastní srovnání s prohlížečem

[Šest pozorování](evidence/public/field-b.json) · [skript s výpočtem](https://github.com/irisKaX/AXO-02/blob/ff686d82603e224b81cbed5a5754b9ca4857d475/reviews/issue23/field.mjs) · [příkazy](public.sh). Všechny navigace i šest samostatných anonymních GET vrátily 200. Při prvním skenu i v nezávislém odběru byl zdroj správný a stav `done/current`. V každém odběru sedm událostí, celkem 42/42 vyhovělo schématu 1.1, pořadí a vazbě na kartu. Před dotazem vždy `HEADERS_NOT_CHECKED`, po dotazu `ALLOWED`. Výrok popisuje pozorované deklarace.

| Veřejná adresa | Šířka | Ikona → výsledek v ms | Viditelné částky | Vybrané zdroje | Změřené zobrazené obrázky | Nezávisle shodné velikosti |
|---|---:|---:|---:|---:|---:|---:|
| [Oneplay](https://www.o2.cz/osobni/oneplay) | 1440 | 1 252 | 13/13 | 135/135 | 80/135 | 78/78 |
| [Mobilní tarify](https://www.o2.cz/osobni/volani/mobilni-tarify) | 1440 | 773 | 7/7 | 34/34 | 33/34 | 31/31 |
| [Office 365 pro firmy](https://www.o2.cz/podnikatele-a-firmy/cloud/office-365) | 1440 | 811 | 3/3 | 32/32 | 32/32 | 30/30 |
| [Oneplay Smart TV](https://www.o2.cz/osobni/oneplay/smart-tv) | 1440 | 903 | 7/7 | 80/80 | 79/80 | 77/77 |
| [Oneplay](https://www.o2.cz/osobni/oneplay) | 390 | 1 116 | 10/10 | 111/111 | 81/111 | 79/79 |
| [Mobilní tarify](https://www.o2.cz/osobni/volani/mobilni-tarify) | 390 | 799 | 7/7 | 34/34 | 34/34 | 32/32 |
| **Součet výskytů** | | | **47/47** | **426/426** | **339/426** | **327/327** |

- Při každém měření odpovídaly canonical, meta robots a viewport počtem a obsahem živému dokumentu (18/18 porovnání). Dvě deklarace viewportu na Oneplay zůstaly dvě.
- U vykázaných aktuálních cen šla cesta v dokumentu dohledat, prvek měl rozměry a prošel kontrolou viditelnosti včetně průhlednosti. Částka byla obsažena v normalizovaném textu prvku. Tato kontrola používá hledání řetězce. Neprokazuje, že byly nalezeny všechny ceny na stránce nebo že u každé souhlasí význam podmínek. Přesná číselná a významová očekávání zkoušejí řízené matice.
- **Oneplay Komfort** při zavřeném FAQ na obou šířkách. V článku tarifky z dvojice 199/249 pouze 199. V Inspectoru jediná aktuální částka Komfortu 199, dvakrát shodný údaj z FAQ 199 a `INFO / ANNOUNCED_PRICE` 249. U Smart TV rovněž 199, bez rozhodujícího porovnání s FAQ a se stavem `unverified`. Živý běh neověřuje skutečnou nabídku v únoru. Přechod o půlnoci 1. 2. v Praze pokrývá [samostatný řízený test](evidence/oneplay.json).
- U vybraných obrázků se kontroloval `currentSrc`. Jen pokud prohlížeč vydal jedinou jednoznačnou nenulovou hodnotu `decodedBodySize` a Inspector počet bajtů, porovnal jsem je. Zbývajících 12 měření Inspectoru nemá toto nezávislé potvrzení. Dalších 87 zobrazených výskytů nemělo uvedenou velikost. Součet výskytů napříč šířkami není počet unikátních souborů. Obrázky pozadí a další soubory mohou vstoupit do přehledu souborů jinak než zobrazené img.

## Dva běhy K90 a L01

Pořadí URL v obou sadách je Oneplay, Smart TV, Mobilní tarify. V obou bězích [K90](evidence/public/k90-b.json) 3/3 s 13, 7 a 7 položkami, první stav current, po deseti sekundách zaznamenán status done. [L01](evidence/public/l01-b.json) 3/3 s úspěšným dotazem na hlavičky. **L01 neměří jistotu prvního výsledku.** V [prvním běhu](evidence/public/first/l01-b.json) byly dvě první čtení ze tří již zastaralá, ve druhém tři ze tří. [Kód testu](https://github.com/irisKaX/AXO-02/blob/7f18ae3e903e7c05e6858a29149a280fc81355d0/tests/issue20/native.mjs#L685-L711) si uloží stav před dotazem a dovoluje až tři obnovy. Uložený výběr neobsahuje skutečný počet obnov ani konečný display. Příčinu změny stránky z toho nelze určit. Vlastní měření začíná po 4,5 s a používá samostatný odběr. L01 čeká 3 s a používá Chrome s oknem. Není prokázáno, který rozdíl výsledek způsobil.

Přímý přístup z cloudu blokoval CONNECT 403 i mimo sandbox. [První místní pokus](evidence/public-direct.json) a [druhý pokus](evidence/public-outer.json) skončily před načtením stránek. Samotný field skript tehdy vrátil 0. Výsledek proto posuzuji podle jednotlivých řádků. Iris povolila pro #25 jediný dočasný spouštěč na samostatné větvi. V [prvním vzdáleném běhu](https://github.com/irisKaX/AXO-02/actions/runs/53131255925) byla v mém skriptu chybná cesta k field.mjs. Běh neprošel kontrolou úplnosti. [Tři zachované výstupy](evidence/public/first) včetně [K90](evidence/public/first/k90-b.json) pocházejí z tohoto běhu. Po opravě cesty proběhly všechny kroky znovu, [úspěšný běh](https://github.com/irisKaX/AXO-02/actions/runs/53131629243) a [jeho výsledky](https://github.com/irisKaX/AXO-02/commit/1ef900331ad270bef1faf8cfab1a07b24b4841d6). [Spouštěč odstraněn](https://github.com/irisKaX/AXO-02/commit/41573396c4af93eeb345f04f214d5024cc1ceb48), obě větve se ve výsledku liší od základu jen v reviews/issue25.

## Doba zobrazení a zneplatnění

[Lokální výsledky](evidence/perf.json) a [druhé prostředí](evidence/public/timing-b.json). V obou případech totožné umělé stránky #17 a původní ZIP, řádky `zip`. Sloupec `old` je separátní starší panel používaný skriptem #19 jako porovnání. Tři studené starty, 20 teplých obnov a pět změn ceny pro každou kombinaci. Vše v milisekundách. První změna stavu zbaví výsledek potvrzení. Definitivní outdated může následovat později.

| Kde a co | Ikona, medián | Obnova do current, medián / p95 | První odvolání current | Outdated |
|---|---:|---:|---:|---:|
| Lokálně, malá | 405,2 | 39,3 / 139,8 | 1,4–9 | 2,6–99,7 |
| Lokálně, velká | 1 368,9 | 766,3 / 1 023,9 | 13,4–81,6 | 48,9–1 090,7 |
| Druhé prostředí, malá | 230,1 | 17,2 / 54,8 | 0,6–2,1 | 1,8–98,9 |
| Druhé prostředí, velká | 785,1 | 416,6 / 452,3 | 8,6–28,1 | 28,1–451,8 |

Časy zneplatnění jsou od editace v DOM do pozorované změny atributu technického panelu, s různým odstupem editace od skenu. Na lokálním stroji souběžně běžely offline sady. Není stanoven rozpočet výkonu. Jde o konkrétní vzorky. Neplatí pro výměnu pravidel přes CSSOM, kde automatická reakce v pozorovaném okně selhala.

V [projektovém benchmarku](evidence/gates.json) se u 800 položek pohyboval medián Analyzeru 1.4.3 v rozsahu 210–232 ms proti 126–154 ms u 1.0.2. V každém běhu kontrolováno 799 potvrzení. U 2 000 karet měl Collector 1.1.7 medián 782 ms proti 648 ms u 1.1.6. Srovnávají se rozdílné verze a rozsah práce. Nelze to připsat integraci do UI. Nový balíček měřit na stejném stroji s opakovanými vzorky a sledovat zpoždění při větších stránkách.
