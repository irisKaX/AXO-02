# AXO Analyzer 1.0

Samostatné synchronní jádro pro [schválené zadání](https://github.com/irisKaX/AXO-02/issues/4#issuecomment-7957986924) a [akceptační sadu](https://github.com/irisKaX/AXO-02/issues/4#issuecomment-7957592486).
Výchozí [Collector 1.1.2](https://github.com/irisKaX/AXO-02/tree/50071564433da9672383527525a92081609f3201) zůstává jediným zdrojem dat. Tato změna nezapojuje jádro do rozšíření. Dosavadní Inspector, HTTP kontroly, oprávnění a sestavení zůstávají beze změny.

## Volání

```js
import { analyze } from "./src/analyzer/index.js";

const report = analyze({
  inputVersion: "1.0",
  snapshot: sealedCollectorResult,
  rulesetVersion: "1.0",
  policy: { version: "1.0" },
});

const changes = report.results.filter(
  (r) => r.reasonCode === "VALUE_MISMATCH" || r.reasonCode === "OFFER_MISMATCH",
);
const proofs = new Map(report.evidence.map((e) => [e.id, e]));
const evidenceFor = (result) => result.evidenceIds.map((id) => proofs.get(id));
```

`snapshot` je **celý sanitizovaný návratový objekt** z Collectoru včetně `nodes` a vnitřního `snapshot.id`. Volající odpovídá za použití pouze na veřejné nepřihlášené stránce www.o2.cz. Jádro kontroluje adresu, schéma a základní identitu. Z hostname nelze ověřit stav přihlášení.

Pro jeden snímek a nastavení volej `analyze` jednou. Při změně stránky nebo rozbalení obsahu pořiď nový snímek. Výsledek používej jen se shodným `documentId` a `snapshotId`. ID výskytů a výsledků mají lokální platnost. Změna filtru v budoucím UI má pracovat nad existujícím reportem. Vstup i výstup považuj za data pouze pro čtení. Jádro vstup nemění, nevykresluje obsah, nepoužívá síť, úložiště, hodiny, DOM ani Chrome API. Report může obsahovat vydané texty stránky. Neukládej jej do logů.

### Nastavení

Vše kromě `inputVersion` a `snapshot` je volitelné. Verze pravidel a politiky mají výchozí hodnotu `"1.0"`. Změna významu údaje vyžaduje novou hlavní verzi kontraktu. Nová volitelná pole lze přidat v dílčí verzi.

| Pole | Význam |
| --- | --- |
| `policy.requiredProperties` | Klíče, např. `["channels.total"]`, které mají být uvedeny také ve strukturovaných datech jednoznačně spárovaného produktu. Výchozí seznam je prázdný. |
| `policy.requiredOfferFields` | Výchozí pravidlo AXO pro doloženou konkrétní prodejní nabídku vyžaduje `["price","priceCurrency"]`. Lze změnit včetně `[]`. Netýká se automaticky celé skupiny, souhrnné nabídky ani nedoloženého protějšku. |
| `policy.decorativeImages`, `policy.requiresAltText` | Seznamy `nodeId` ručně potvrzených obrázků pro daný snímek. Rozpor ponechá funkci obrázku neověřenou. |
| `policy.editorialProfile` | Výchozí profil `AXO-editorial-1`. Hodnota `false` vypíná doporučení délky. |
| `measurements` | Např. `[{occurrenceId:"meta:1",widthPx:384,profile:"AXO-editorial-1"}]` pro konkrétní výskyt title ve stejném snímku. Volající změří trimovaný text na jediném řádku, 400, 20 px Arial/sans-serif, celočíselný offsetWidth v CSS px. Prostředí měření eviduje volající. Bez měření nebo při rozporném měření je šířka `UNKNOWN`. |

## Jak číst report

- `outputVersion` je `1.0`, `analyzerVersion` je `1.0.0`. Report uvádí verze Collectoru, pravidel a politiky, nastavení, přijatá měření, rozsah snímku a diagnostiku. `UNSUPPORTED_INPUT` znamená konec bez věcných závěrů. Poškození jednotlivého záznamu nebo etapy omezí závěry v dotčené oblasti.
- `coverage` uvádí počty řádků podle použitelnosti jako **viditelná HTML reference**. Skrytý prvek v hlavičce může být platným metadatem. Inventuru původních řádků, odkazů a obrázkových variant dál poskytuje vstupní snímek.
- `entities` a `relations` popisují deklarace a propojení s kartami. `claims` obsahují odvozená tvrzení, původ a použitelnost. `evidence` ukazuje na výskyt, uzel, pole a podle druhu dat na JSON Pointer nebo index v `blocks[].evidence`. Pro absenci se eviduje kontrolovaný rozsah. Zkrácený výřez má nejvýše 240 jednotek UTF-16.
- `results` obsahuje jeden záznam na výsledek pravidla. `sections` odkazují na jeho ID, součet `totals` počítá každé ID jednou. Žádné skóre ani automatické zásahy. `status` popisuje splnění podmínky, `severity` důležitost a `basis` původ pravidla. `FAIL` s úrovní `info` nebo `warning` je u délky redakční doporučení. Závažné chyby lze filtrovat přes `status === "FAIL" && severity === "error"`.
- U porovnání `expected` vždy vychází z viditelného HTML, `actual` z metadat nebo deklarace. U kontrol přítomnosti a délky je `expected` kritérium. Vedle hodnot jsou dostupné `propertyKey`, `context`, příslušná ID produktu či nabídky, `reasonCode`, české vysvětlení a `evidenceIds`. Při nejednoznačnosti se mohou vrátit `candidateIds`.
- `PASS` vyžaduje doloženou shodu, `FAIL` doložené nesplnění přesně určeného pravidla. `UNKNOWN` vyjadřuje nedostatek podkladů, `NOT_APPLICABLE` nepoužitelnost pravidla. Stav hodnoty `absent` odlišuj od `empty`, `masked`, `ambiguous` a `unavailable`. Například nepovinná chybějící vlastnost je výslovně označena `MISSING_OPTIONAL_PROPERTY`. U povinné vlastnosti bez úplného podkladu nelze potvrdit absenci.

## Rozhodování a hranice

| Modul | Co rozhoduje |
| --- | --- |
| [report](src/analyzer/report.js) | Verze, odkazy, kompaktní výchozí hodnoty, viditelnost a důkazy. Běžný svislý obsah mimo výřez s doloženým boxem se zahrnuje. Sbalené a skryté výskyty zůstávají oddělené. Nejasný ořez či ovladač nedokládá referenci. |
| [editorial](src/analyzer/editorial.js) | Title a description v hlavičce hlavního dokumentu, prázdnost, duplicity, délky, H1, text a pořadí H1–H6 po stromech. Jeden test atributu na IMG, zvlášť účel alt. Skok do hloubky o více než jednu úroveň je varování. Přístupný název a shodu s WCAG tím nelze potvrdit. |
| [graph](src/analyzer/graph.js) | Lokální profil Schema.org pro JSON-LD, Microdata a RDFa. Opakování, explicitní vazby, obrácené vazby, identifikátory a cykly. Neznámé kontexty se nestahují. Pojmenované grafy se nepoužijí k věcnému porovnání. Nejde o úplný procesor RDF. |
| [html](src/analyzer/html.js), [products](src/analyzer/products.js) | Kontext karty, její nadpis, skutečně popsané SKU nebo jednoznačný název a rodina. Tabulky vyžadují dvě viditelné hlavičky pro produkt a cenovou osu. Pozice ani částka neurčují produkt. |
| [values](src/analyzer/values.js), [properties](src/analyzer/properties.js), [metadata](src/analyzer/metadata.js) | Přímá pole i PropertyValue. Český slovník rozlišuje celkové a dílčí počty kanálů, směr rychlosti, bity a bajty, domácí a roamingová data, kvalifikátory a explicitní interval aktivace. Další štítky lze spojit doslovně. Odlišné volné texty samy neprokazují nesoulad. Chybějící rok se nedopočítává. TextContent stejného uzlu neposkytuje dva nezávislé důkazy. |
| [offers](src/analyzer/offers.js) | Částka, měna, role, období a podmínky se vyhodnotí odděleně. Obousměrné přiřazení bez testované dimenze. Přesná desetinná čísla, rozsahy a priceSpecification. Odměna, úspora ani doplněk neprokazují cenu tarifu. Platnost nabídky, délka smlouvy a úvodní měsíc mají rozdílný význam. |

Volný text má omezený český slovník. Inventura zachovává další pole i tam, kde chybí srovnatelné tvrzení. Jádro nepřekládá libovolné věty, nepřepočítává neslučitelné jednotky ani neurčuje, kdy rozpor vznikl. Pracuje pouze s hlavním dokumentem a obsahem dostupným Collectoru. Nemůže doplnit neveřejná, neemitovaná či zamaskovaná data.

Graf má rozpočet 100 000 operací pro průchod daty, maximální hloubku 48, 4 Mi jednotek UTF-16 na jeden blok, 8 Mi celkem a oddělený limit 8 Mi pro ukazatele. Jeden JSON Pointer má nejvýše 4 096 jednotek. Párování je omezené na 64 kandidátů u produktu či nabídek a 512 pokusů na metadata. Při vyčerpání těchto rozpočtů viz `LIMIT_REACHED` a související `UNKNOWN`. Dlouhé volné texty mimo lokální rozsah slovníku se neinterpretují. Spolehlivá čísla JSON vyžadují `JSON.parse` s `context.source`.

## Podklady pravidel

- [WHATWG HTML](https://html.spec.whatwg.org/multipage/semantics.html), [Google Search Central – title](https://developers.google.com/search/docs/appearance/title-link) a [úryvky](https://developers.google.com/search/docs/appearance/snippet). Description a požadavek H1 jsou kontroly AXO.
- Volitelný profil vychází z metodiky YoastSEO 3.7.0, [title do 600 px](https://github.com/Yoast/wordpress-seo/blob/81c99ea37e75110773054a05ed4c48947c2c2682/packages/yoastseo/src/scoring/assessments/seo/PageTitleWidthAssessment.js#L9-L28) a [description 121–156](https://github.com/Yoast/wordpress-seo/blob/81c99ea37e75110773054a05ed4c48947c2c2682/packages/yoastseo/src/scoring/assessments/seo/MetaDescriptionLengthAssessment.js#L22-L25) jednotek UTF-16 po trimování. Tyto hranice nezaručují způsob zobrazení ve vyhledávači.
- [WAI – nadpisy](https://www.w3.org/WAI/tutorials/page-structure/headings/) a [rozhodování o alt](https://www.w3.org/WAI/tutorials/images/decision-tree/).
- [Schema.org ProductGroup](https://schema.org/ProductGroup), [PropertyValue](https://schema.org/PropertyValue), [Offer](https://schema.org/Offer), [Google – varianty produktů](https://developers.google.com/search/docs/appearance/structured-data/product-variants), [JSON-LD 1.1](https://www.w3.org/TR/json-ld11/), [RFC 6901](https://www.rfc-editor.org/rfc/rfc6901). Detailní rozbor licencí a dalších nástrojů uvádí [specifikace, část 6](https://github.com/irisKaX/AXO-02/issues/4#issuecomment-7957592486). Jádro nepřidává knihovny ani převzatý zdrojový kód.

## Reprodukce

Spouštěj z kořene repozitáře. Pro jednotkové testy použij Node.js 24. Integrační sada navíc vyžaduje Python s Playwright, spustitelný Chromium a existující `extension/collect.js` verze 1.1.2.

```sh
node --test tests/*.mjs
python -B tests/analyzer_snapshot.py
python -B tests/analyzer_snapshot.py --measure
python -B tests/analyzer_snapshot.py --archive "$HBO_DIRECTORY" --measure
```

První tři příkazy nepotřebují archiv. Poslední použije místní adresář se čtyřmi podklady ověřenými přes [hbo.py](tests/hbo.py). Soukromé soubory ani snímky nejsou součástí repozitáře. [Integrační test](tests/analyzer_snapshot.py) spouští skutečný Collector v izolovaném světě Chromium nad offline stránkou. Výsledek předává přes standardní vstup do [kontrol v Node.js](tests/analyzer/check-snapshot.mjs), které tisknou souhrny. Změna 110 na 108 i změna pořadí probíhají jen v paměťové kopii.

`--measure` spouští 3 zahřívací a 20 měřených běhů na stejném vstupu. Čas celého jádra nezahrnuje sběr, serializaci ani UI. Dílčí mediány jsou měřeny samostatně bez finální projekce, jejich součet se může lišit. Rozdíl obsazení haldy po vynuceném GC nezměří špičku ani sám nevyloučí únik paměti. Před integrací ověřit náklady přenosu a případného Web Workeru přímo v rozšíření.

## Výsledky před předáním k review

Ověřeno na Node.js 24.22.3 a Chromium 156.0.8078.79. Vstupem byl skutečný výstup Collectoru 1.1.2 a syntetické příklady. Přístup k živým stránkám se nepodařilo ověřit.

| Sada | Ověřeno |
| --- | --- |
| Jednotkové testy | 100/100, z toho 76 nových a 24 původních. [Kontrakt](tests/analyzer-contract.mjs), [redakční kontroly](tests/analyzer-editorial.mjs), [graf](tests/analyzer-graph.mjs), [nabídky](tests/analyzer-offers.mjs), [porovnání napříč zdroji](tests/analyzer.mjs). |
| Původní Python sady | Prošly collector, security, dom (6), prices (12), images, live_guard, context (10), hbo (10 konfigurací). Test rozšíření run.py prošel nad samostatným exportem beze změn od výchozího commitu. |
| Syntetická data | 110/110 potvrzeno, 110/108 i 150/140 zachovávají směr HTML → deklarace. Obrácený vstup 108/110 obrací obě hodnoty. Nejednoznačné, skryté a zamaskované případy mají samostatné záporné kontroly. |
| Archiv HBO Max | 1048 × 900 při DPR 2 a 390 × 900 při DPR 1, pokaždé FAQ zavřené a otevřené. Čtyři shody celkového počtu kanálů (69, 110, 106, 156), 55 PropertyValue, 14 nabídek, 7 cenových boxů, dvě karty s 399 Kč, 192 IMG s atributem alt. Po změně 110 na 108 a obrácení pořadí vždy jediný nesoulad počtu kanálů a beze změny výsledků nabídek. |
| Skutečné nálezy na nezměněném archivu | Žádný FAIL se závažností error. Popis se 120 jednotkami UTF-16 je pod doporučeným rozmezím (info), skok H2 → H4 v karuselu je warning. Bez vstupního měření je šířka title neznámá. |
| Nabídky v archivu | Z 14 deklarací byla u částky i měny doložena shoda 5×, u role 3×, u období 4× a u podmínek 0×. Zbývající výsledky jednotlivých dimenzí jsou UNKNOWN. U více nabídek nelze např. odvodit samostatný režim jen z absence slov O₂ Spolu. Doložená cena doplňku 0 Kč se nepřisuzuje celému tarifu. |
| Tabulky | 3, 200 a 800 produktů, opačné pořadí deklarací, jedna vložená změna ceny v posledním řádku. Pokaždé jeden odpovídající nesoulad částky a všechny ostatní částky PASS. |

### Měření samostatného jádra

Jednotkou času je ms, změna obsazení haldy je v KiB. Jde o jeden běh celé sady na sdíleném stroji.

| Vstup | Medián | p95 | Δ po GC | Adaptér | Redakční pravidla | Graf | Produkty a nabídky | Shoda metadat |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| HBO, 1048/2, zavřeno | 21,64 | 61,68 | +116 | 5,52 | 4,64 | 2,29 | 5,99 | 0,11 |
| 1 000 HTML karet | 47,22 | 55,91 | +35 | 20,42 | 26,20 | 0,04 | 21,73 | 0,69 |
| 8 dlouhých obrazových zdrojů | 0,08 | 0,21 | +10 | 0,03 | 0,05 | 0,01 | 0,01 | 0,00 |
| Tabulka 200 produktů s Offer | 24,05 | 35,06 | +50 | 1,36 | 0,53 | 4,53 | 22,41 | 0,14 |
| Tabulka 800 produktů s Offer | 106,21 | 125,52 | +62 | 6,33 | 1,99 | 16,66 | 88,72 | 0,64 |

Čtyřnásobný počet řádků zvýšil medián 4,42×, pod předběžnou hranicí 8×. [Testovací Web Worker](tests/analyzer/worker.js) v offline Chromiu vrátil při 3 i 800 řádcích stejný serializovaný výstup jako přímé volání v prohlížeči. U 800 řádků činil medián uvnitř workeru 149,05 ms a celého volání 275,50 ms. Medián režie mimo výpočet včetně kopírování oběma směry byl 124,95 ms. Do budoucí integrace doporučuji změřit i variantu s menší projekcí reportu pro zobrazení a dohledáním podrobností podle ID. Worker je pouze v testu.

### Otevřené před vydáním

- Živé Oneplay, HBO Max, internet a mobilní tarify v obou konfiguracích. Sada live.py nedokázala kvůli síťovému omezení načíst žádnou z osmi kombinací ani při opakování. Aktuální hodnoty a očekávané páry vyžadují kontrolu na živých stránkách.
- Nezávislé bezpečnostní review Collectoru 1.1.2. Lokální regresní sady tuto kontrolu nenahrazují.
- Po samostatně schválené integraci ověřit v rozšíření jedno spuštění na snímek, odmítnutí zastaralého výsledku, shodu sekcí a dopad přenosu dat na odezvu.
