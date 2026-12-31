# AXO · Nezávislá přejímka #23

**Interní napojení vybraných částí dashboardu může začít. Úplné napojení a vydání mají verdikt FAIL.** Použít rozhraní 1.1 nad základní verzí B. Uživatel může načíst data konkrétní karty a číst výsledek získaný v určitém čase. V testech ale zůstala stará cena potvrzená po změně viditelnosti i po konci platnosti. Nezapínat automatické rozhodování o cenách, zelenou kontrolku indexace ani snímání.

[Zadání #23](https://github.com/irisKaX/AXO-02/issues/23) · [podklady #20](https://github.com/irisKaX/AXO-02/issues/20) · [pravidla pro dashboard](DASHBOARD.md) · [příčiny a reprodukce](FINDINGS.md) · [původní regrese a ceny](REGRESSIONS.md) · [živý web a časy](FIELD.md) · [počty a neúspěchy testů](TESTS.md) · [příkazy](METHOD.md) · [novější větev posouzena zvlášť](FOLLOWUP.md)

**Důležitý posun po začátku kontroly.** V [doplňku](FOLLOWUP.md) má nová 1.4.3 všech 214/214 nových cenových případů správně. Společný základ 1.3.3 už v cílených zkouškách stahuje zastaralé výsledky a odstranil zjištěné chyby robots, canonical a viewportu. Pro další přejímku doporučuji [7f18ae3](https://github.com/irisKaX/AXO-02/commit/7f18ae3e903e7c05e6858a29149a280fc81355d0) se shodným AXO-1.3.3-test.1.zip. U nových snímků je při stávajícím oprávnění ověřeno bezpečné odmítnutí. Skutečné snímání po povolení anonymního režimu zůstalo BLOCKED. Tyto pozdější archivy nebyly předmětem úplné přejímky.

## Co bylo přijímáno

| Označení | Rozhodný kód | Původní distribuce a SHA-256 | Rozhraní | Verdikt |
|---|---|---|---|---|
| A · #18 | [39a78fbd6666709196e73245036b5eef577612f9](https://github.com/irisKaX/AXO-02/tree/39a78fbd6666709196e73245036b5eef577612f9) | AXO-1.2.2-test.1.zip `32cf18e84fdeef75e94c97dae4d68615bb8e1568467ecaaa21eef35234a25173` | 1.0 | **FAIL** |
| B · #21 základ | [545a6b852cbf5cc62d0b965c59502c59d164f22f](https://github.com/irisKaX/AXO-02/tree/545a6b852cbf5cc62d0b965c59502c59d164f22f) | AXO-1.3.1-test.1.zip `e419f09c30d4e6faccbb05386ad81de41864ae6a73aa5bbf5989927ebcc16429` | 1.1 | **FAIL** |
| C · #21 snímky | Stejný commit jako B | AXO-1.3.1-test.1-snimky.zip `1c47b3d174f463dd1cff1ddd1c8bdc72e00c4fcb90732de152cdc561e25851b9` | 1.1 | **FAIL** |

**PASS pro původ a totožnost.** A je přímým druhým rodičem [b5ccf8d](https://github.com/irisKaX/AXO-02/commit/b5ccf8d) v historii B. Podstromy src/collector a src/analyzer mají mezi A a B nulový rozdíl. ZIPy jsem získal odděleně před sestavením. SHA-256 souhlasí s gitem, oběma předáními a novým sestavením. Porovnal jsem i úplný seznam a bajty jednotlivých souborů proti složkám. Manifest, načtené soubory a verze v událostech souhlasí. Collector 1.1.7 a Analyzer 1.4.2 ve všech třech případech. A a B mají activeTab a scripting, C přidává debugger. [Otisky](evidence/integrity.json).

## Verdikty podle balíčku

### PR 18

**A · FAIL.** Všech osm přesných reprodukcí #19 prošlo, ve stejném stavu zůstaly i v B. Rozšíření vstupů odhalilo P1 v porovnávání nabídek a dva způsoby poskytování zastaralého rozhodnutí. Výsledky vysvětlují, proč úspěšný běh původních testů k přijetí nestačí. Rozhraní 1.0 navíc neposkytuje doplňky #21.

### PR 21

**B · FAIL.** Samostatné posouzení bez vlivu C. Stejné tři problémy jako v A, navíc P1 u robots a P2 v canonical a viewportu. Použitelný základ pro vývoj interní čtečky nad rozhraním 1.1. Vykreslení kontrolovaného obsahu a důkazů nesmí vyznít jako schválení správnosti.

### Snímky z PR 21

**C · FAIL.** Samostatný důvod P1 je reprodukovatelné pořízení přihlášeného obsahu ve složce i originálním ZIPu. P2 je ztráta uživatelského zvětšení ve dvou úplných bězích. Příčina druhého jevu není uzavřená. Základ sdílí stejné moduly s B. Tuto variantu bych nepoužil ani jako výchozí pro práci na dashboardu. O debuggeru rozhodne Iris odděleně.

## Přehled ověření

Každý PASS se vztahuje pouze k popsané vlastnosti a rozsahu. U C jsem navíc testoval rozšíření N a P, ochranu soukromí i živé snímání. Celá cenová matice běžela nad zdroji A a B, nikoli potřetí nad UI varianty C.

| Oblast | Verdikt | Rozhodující výsledek |
|---|---|---|
| Původní [A1, A2, S1–S3, I1, UI1 a T1](REGRESSIONS.md) z #19 | PASS | 8/8 v A i B. Zachované historické hodnocení 254/258, po oddělení obou subjektů platnosti 258/258, doplněk 8/8. |
| Viditelná cena a Oneplay k okamžiku sběru | PASS | A a B na desktopu i mobilu 199 Kč se zavřeným FAQ, 249 Kč až od 1. 2. 2027. Hraniční test s nezměněnou viditelnou kartou pak odhalí skutečný rozdíl. Cena se nepřepíše. |
| Podmínky, negace a bezpečnost cenového verdiktu | **FAIL** | U 214 nových případů v každé verzi 142 správně, 34 falešných shod a 34 falešných neshod. Další 4 částky byly zachovány jako neaktuální, chybně zařazeny k následující ceně. Žádné zmizení dříve správného rozhodnutí. |
| Ikona, vazba karty, souběh, adresa, zavření, nedostupnost | PASS | Dvě odlišné ceny na stejné URL se nesmíchaly. Při obnovách se uplatnil poslední požadavek. Po změně adresy outdated, po zavření žádná data. |
| Průběžná aktuálnost výsledku | **FAIL** | Při výměně cen přes opacity ani po uplynutí validThrough nepomohlo výslovné ověření. Nový sken rozhodl jinak. |
| Rozhraní, příklady, vazby a skutečné události | PASS | 12 příkladů A, 17 B. Každá odmítla 14 porušených vazeb. V živých měřeních 24 a 42 událostí. Dvojice cen pro data a FAQ mají správné důkazy. |
| Ochrana textových dat v A a B | PASS | Vždy devět kontrol ve složce i ZIPu, žádný zásah hledané citlivé hodnoty ve výstupech, ceny zachovány. Výkon dlouhých vstupů zvlášť. |
| Dodatečný HTTP dotaz v B | PASS | Bez relace a na vyžádání, šest živých odpovědí 200. Jde o nový dotaz s vlastním časem. Původní navigační údaje jsou dostupné jen v rozsahu API prohlížeče. |
| Robots včetně rozsahu hlaviček | **FAIL** | ALLOWED i při nečitelném omezení, nejasném rozdělení polí a po vypršení platného termínu v otevřeném panelu. |
| Canonical a vztahy HTTP Link | **FAIL** | Dvě adresy v rozporu s Chrome. Nesprávná identifikace vztahu odkazu a cílového dokumentu. |
| Viewport | **FAIL** | Chyba části deklarace se ztratí v souhrnu. |
| Skutečně použité obrázky, velikosti a neznámé údaje | PASS | Známý soubor 31 237 B, kódované tělo 224 B, přenos 524 B. Dvě užití jednoho fileId. Cizí zdroj bez TAO neznámý. [Živě](FIELD.md) 339/426 výskytů změřeno v B, 327/327 porovnatelných souhlasí. |
| Základ bez snímků | PASS | Bez ladicího oprávnění, odmítnutá akce nezaložila další požadavek. |
| C, tři profily, omezení, stažení, zrušení a úklid | PASS | P01–P08, P10–P12 prošly. Devět živých snímků hlásilo ready. Po snímání byl zdroj ve třech případech zastaralý. |
| C, ochrana soukromí a zachování zvětšení | **FAIL** | P13 pokrývá přesměrování. Dvě odpovědi 200 na stejné URL odhalily soukromý snímek. Ve dvou úplných bězích P09 ztráta zoomu 150 % → 100 %. |
| Projektové brány a časové limity | **FAIL** | [Samostatné výsledky, opakování a omezení](TESTS.md). Offline příkazy skončily 14/17 a 16/17. Dílčí úspěch neopravuje původní neúspěch. |
| Integrace čtení výsledku z ikony | PASS | Pouze interní rozsah popsaný níže, včetně povinného času a zdroje. |
| Přímý sken jiné neoprávněné karty nebo URL z textu | **BLOCKED** | Výběr nepřiděluje activeTab. Chybí rozhraní pro sken adresy. Ověřená cesta vede přes ikonu na konkrétní kartě. |
| Kontrola nasazené stránky prototypu | **BLOCKED** | Pages vrátily 403. [Mapování návrhu](DASHBOARD.md) vychází z kontrolovaného HTML téhož prototypu 27 v main. |

## Dvě doporučení pro Iris

1. **Co připojit teď.** Na vývojové větvi vycházet z `545a6b852cbf5cc62d0b965c59502c59d164f22f` a `AXO-1.3.1-test.1.zip`. Připojit ikonu, Skenovat, stav a chyby, Zobrazit, Obnovit, procházení dat a dohledání důkazů k času sběru. Při nejistotě stáhnout potvrzení. Při změně zdroje, ztrátě přístupu a během nové analýzy skrýt předchozí obsah. Vypnout automatické cenové verdikty, souhrnné skóre, závěry ze sporných SEO polí i snímky. [Rozhodovací tabulka pro jednotlivé části prototypu](DASHBOARD.md).
2. **Co brání vydání a jak sjednotit větve.** Vyřešit pět P1 popsaných v [nálezech](FINDINGS.md), u samostatného vydání B jsou relevantní první čtyři. Doložit opravu dalších nepřesností a stabilní běhy bran. Samostatnou C ponechat stranou do ověření izolace, zachování zoomu a rozhodnutí o oprávnění. Budoucí sjednocení provést na nové integrační větvi z tehdejšího main. Nejprve přenést schválené změny z větve #14, na ně opravené jádro #18, následně znovu založit změny #21 včetně oprav nad tímto jádrem. Při kontrole byl základ #18 `4d05b1e058a04bb07325a1a5e21c6bc3a7f69a4c`, společný předek s main `832e0045f0aa44d43f9bb3e2733828dbfed6f04a`. #21 už rozhodné #18 obsahuje. Sled uvedených oprav již obsahuje [4ef4115](https://github.com/irisKaX/AXO-02/commit/4ef41150c24c2e99d16c8c9469ffc726ed8f9820). Pokud se převezme tento společný strom, nepřidávat #18 podruhé. Znovu ověřit rozdíly, nový SHA, ZIP, úplné brány i tuto přejímku. Teprve poté přenést připojení UI na ověřený kontrakt. Žádné sloučení ani vydání se v tomto review neprovádělo.
