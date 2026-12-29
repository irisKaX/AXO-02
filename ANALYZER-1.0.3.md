# AXO Analyzer 1.0.3 | kandidát pro nezávislé review

[Zadání #9](https://github.com/irisKaX/AXO-02/issues/9) · [etapa A a reprodukce](tests/reference/BASE-103.md) · [111 cílů](tests/reference/RESULTS-103.md) · [80 cen](tests/reference/PRICES-103.md)

**Převzetí je blokované.** Samostatné lokální jádro je připravené k nezávislé kontrole. Čtyři dřívější rozhodnutí o animovaných počtech nemají důkaz ustálení. Kontrola PR je eviduje jako ztráty i při lepším celkovém skóre. Připravenost pro běžný web a společnou integraci není prokázána.

## Co se změnilo

Dříve se význam časových údajů řešil zvlášť po porovnání cen, kontext se opakovaně odvozoval z okolního textu a neúspěšná identita zastavila celé vyhodnocení nabídky. Nová vrstva uchovává vazby pro jeden dokument. Odkazy na uzly žijí jen po dobu analýzy. Vstup se nemění. Zůstává graf strukturovaných dat, převody, metadata, redakční kontroly a veřejný formát 1.0. Nevyžaduje síť, nový balíček knihovny ani zásah do UI.

1. [Adaptér](src/analyzer/report.js) odděluje povolené producenty od verze formátu. Přijímá konkrétní 1.1.2 a 1.1.3, kontroluje verze pravidel a politiky, původ, doklad redakce, skupiny, intervaly a vazby. Neznámá verze vrací UNSUPPORTED_INPUT, vadná reference omezuje dotčené skupiny. Jde o předpoklad správně očištěného vstupu. Adaptér neověřuje důvěryhodnost dodavatele a nezastupuje bezpečnostní review Collectoru.
2. [Index důkazů](src/analyzer/evidence.js) sdílí původ, příslušnost ke kartě, vymezení položky, lokální text cen a časová okna. [HTML](src/analyzer/html.js) používá vazby mezi fragmenty a jejich předky. Číselný uzel d3-show--number bez průkazu dokončení dostane UNSETTLED_COUNTER i při shodě. U běžné nuly se hodnoty dál porovnávají. Volné rodičovské texty nepatří automaticky každému číslu. Panel mimo výřez musí být vykreslený, vodorovně na stránce, bez překážek a propojený s ovládacím prvkem. Snímek nedokládá přímo aria-selected. Nejasný panel zůstává nejistý.
3. [Platnost](src/analyzer/validity.js) se připravuje před párováním a využívá stejná okna i při pozdějším vykázání. Rozpor explicitního českého konce akce a validThrough má přednost. Prošlou nabídku oddělit od aktuální konkurence lze při doložené alternativě a bez viditelné akční fáze. Samostatný výrok o platnosti zůstává. Odlišujeme shodu čísla a časovou použitelnost. Skupina tabulky s budoucím datem není podkladem pro dnešní rozdíl. Datum je vyhodnoceno pražským kalendářem.
4. [Produkty](src/analyzer/products.js) dovolují zkrátit doloženou rodinu, nikoli odlišnou variantu. Samostatný štítek tarifu pod hlavičkou s objemem musí být jednoznačný. Přehled úspor nevytlačí hlavní kartu. Identifikovaný cizí vlastník nabídky blokuje porovnání. Neúspěšná identita má u deklarovaných nabídek pro každou kontrolovanou osu UNKNOWN s důvodem. Nad lokálním limitem 64 má přednost diagnostika limitu. Samotná HTML karta nepředepisuje existenci SD.
5. [Nabídky](src/analyzer/offers.js) staví kontextové záznamy obou stran před porovnáním hodnot. Rozlišují se prodejní a vedlejší údaje. Nové paired-modes vyžaduje úplnou dvojici režimů, explicitní shodu balíčku, samostatný štítek, jedinou zbývající běžnou cenu a shodný časový kontext. consecutive-discount-inference vyžaduje propojenou dvojici staré a nové ceny, vymezenou úvodní slevu a přesně navazující deklarovaný měsíc. Je to odvození, nikoli samostatný důkaz budoucí účinnosti. Obě pravidla slouží jen částce a měně. Role, podmínky nebo datum použité k přiřazení se tím samy nepotvrzují. Řešení nepoužívá cenu, URL ani pořadí jako identitu.
6. [Rozsah](src/analyzer/scopes.js) a [období](src/analyzer/periods.js) odlišují délku slevy od konce akce, následnou fázi od fakturace a omezený počet od celku. Sazba na měsíc uvedená pouze na jedné straně neumožňuje potvrzení. Dvě chybějící hodnoty neprokazují shodu samostatné vlastnosti.

## Reprodukce

Z kořene úplného klonu s objekty SHA uvedenými v [etapě A](tests/reference/BASE-103.md) a obou producentů. Použito Debian 13, Node 24.22.3, Playwright 1.66.1, Chromium 156.0.8078.79 a Python s Playwright.

```sh
export AXO_CHROMIUM=/usr/bin/chromium
npm ci --ignore-scripts
npm install --prefix tests/reference --no-package-lock
npm run check:analyzer -- /tmp/axo-check.json
node tests/reference/price-model.mjs > /tmp/axo-model.json
python -B tests/analyzer_snapshot.py --measure
node tests/reference/performance.mjs
node tests/reference/run.mjs live --base git:0745cf2 --candidate . --vary analyzer --out /tmp/axo-live
```

Kontrola PR zahrnuje původní testy, sebetesty, regresní testy a [jednu matici](tests/reference/check.mjs) pro absolutní i párové výsledky. Na každé HTML získá jeden snímek od každého skutečného producenta. Shodný snímek 1.1.2 dostanou obě verze Analyzeru. Následuje porovnání proti 1.1.3 se stejným Analyzerem. Nevyužívá --accept-as. Samotné npm test nekontroluje úplnost referenčních cílů. Kód 1 celé kontroly u tohoto kandidáta je očekávaná blokace kvůli čtyřem ztrátám. Selhání měřicího nástroje má vlastní výjimku. Zámek protected-103.json přidává 105 jednotlivých správných či oprávněně nejistých ID k původnímu porovnání. Výpadek ID, nové selhání mimo anotace, kolize, změna základny ani náhrada všech výsledků nejistotou neprojde. Samostatný runner má kód 2 pro chybu běhu.

## Výkon

Samostatné integrační běhy během vývoje zahrnovaly souběžnou zátěž. Zde jsou všechny tři dvojice. Časy jsou v ms, paměť značí změnu haldy po GC v KiB, nikoliv maximum spotřeby. Worker uvádí medián jádra, celého volání a medián rozdílu pro jednotlivá volání. Měření fází je samostatné. Do staršího měřidla byl v dočasné kopii přidán jen výpis velikosti JSON.

| Verze a běh | 200 medián / p95 | 800 medián / p95 | halda 200 / 800 | Worker 800 jádro / celkem / mimo jádro |
|---|---|---|---|---|
| 1.0.2 A |45,29 / 71,83|174,53 / 262,51|32 / 133|379,85 / 736,00 / 315,75|
| 1.0.3 A |146,62 / 344,85|196,16 / 371,82|−3538 / −7|304,20 / 500,40 / 183,25|
| 1.0.2 B |33,67 / 57,92|172,50 / 234,65|35 / 71|230,95 / 432,40 / 189,15|
| 1.0.3 B |56,24 / 83,75|160,65 / 185,93|59 / 93|312,70 / 514,40 / 192,80|
| 1.0.2 C |60,45 / 80,08|472,15 / 961,23|32 / 4|252,70 / 437,05 / 175,50|
| 1.0.3 C |43,30 / 65,95|182,66 / 308,33|49 / 92|309,45 / 501,85 / 188,65|

Report měl v obou verzích 3 700 460 a 14 907 670 bajtů. Při souběhu se objevila dvě zvýšení p95 nad 20 % pro 200 produktů a také poměr nad 5× u původního jádra. Výkyvy zasáhly více fází včetně grafu. Příčinu nelze z jediného souběžného běhu izolovat. Proto jsem po zavření ostatních sad zopakoval srovnání v jednom procesu na společném snímku. [Párový test](tests/reference/performance.mjs) střídá pořadí, tři zahřátí a 20 vzorků na verzi v každé sérii. Tabulka uvádí medián / p95.

| Počet | Série | 1.0.2 | 1.0.3 |
|---|---|---|---|
|200|1|50,49 / 71,90|54,34 / 76,12|
|200|2|44,89 / 134,02|50,54 / 63,84|
|200|3|42,92 / 59,07|46,30 / 69,17|
|800|1|185,38 / 292,90|198,85 / 295,78|
|800|2|192,64 / 294,18|200,79 / 291,39|
|800|3|198,84 / 275,48|202,19 / 242,76|

Na této reprodukci se zvýšení p95 nad 20 % neopakovalo. Medián se zvýšil zhruba o 2 až 13 %, poměr mediánů 800/200 u kandidáta 3,66–4,37. Měření ve Workeru během vývoje není příslib latence v rozšíření. Hranice 64 stejných nabídek zachová 64 nejistých částek, při 65 vznikne jeden LIMIT_REACHED na dimenzi.

## Otevřené otázky

- K nezávislému posouzení zůstává N1, jednostranná měsíční sazba a interpretace „v ČR“. Návrh minimálního signálu dokončení je v [#8](https://github.com/irisKaX/AXO-02/issues/8#issuecomment-8182393191). Bez něj nelze ze samotného čísla zjistit, zda se dál mění. Nepovolovat výjimku pro hodnotu shodnou s deklarací.
- Přísná reference záměrně nedokazuje libovolný graf s nepřímými odkazy ani význam neanotovaného textu. Zkontrolovat zejména výběr rodiny podle H1, úspory vedle současné ceny, dědění platnosti záhlaví, shodné názvy, automatické vyřazení vedlejší částky a odvozenou následnou cenu. Omezený český slovník nemůže zaručit všechny formulace.
- Živý web **NEOVĚŘENO**. 29. 12. 2026 v 10:29 a 10:36 UTC skončilo vždy 30/30 načtení ERR_TUNNEL_CONNECTION_FAILED, včetně opakování mimo sandbox. Nelze potvrdit drift, jednotlivé stavy, kontrolní stránky ani zlepšení proti historickým 63/386 a 0/80. Při změně stránky je nutná nová nezávislá anotace. Soukromý archiv **NEOVĚŘENO**, nebyl dostupný. Rekonstrukce není náhradou.
- Collector 1.1.4 **NEOVĚŘENO** do předání SHA. Před integrací ověřit skutečnou verzi na celé matici, dopady redakce i rozsahy a dokončit obě nezávislá review. Přidání producenta vyžaduje výslovný zápis do adaptéru a do matice. Samotná průchodnost verze není schválením její bezpečnosti.
