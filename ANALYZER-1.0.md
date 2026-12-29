# AXO Analyzer 1.0

Samostatné synchronní jádro pro [schválené zadání](https://github.com/irisKaX/AXO-02/issues/4#issuecomment-7957986924) a [akceptační sadu](https://github.com/irisKaX/AXO-02/issues/4#issuecomment-7957592486).
Výchozí [Collector 1.1.2](https://github.com/irisKaX/AXO-02/tree/50071564433da9672383527525a92081609f3201) a kompatibilní 1.1.3 jsou podporované zdroje snímků. Tato změna nezapojuje jádro do rozšíření. Dosavadní Inspector, HTTP kontroly, oprávnění a sestavení zůstávají beze změny.

Aktuální [kandidát 1.0.3 a podmínky jeho převzetí](ANALYZER-1.0.3.md) navazují na [druhé review](#druhé-review-a-analyzer-102).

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
  (r) => ["VALUE_MISMATCH", "OFFER_MISMATCH", "DATE_MISMATCH"].includes(r.reasonCode),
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

- `outputVersion` je `1.0`, `analyzerVersion` je `1.0.3`. Report uvádí verze Collectoru, pravidel a politiky, nastavení, přijatá měření, rozsah snímku a diagnostiku. `UNSUPPORTED_INPUT` znamená konec bez věcných závěrů. Poškození jednotlivého záznamu nebo etapy omezí závěry v dotčené oblasti.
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

## Rozšíření kontraktu od verze 1.0.1

`analyzerVersion: "1.0.1"` označuje první opravu samotného jádra v tomto PR. Vstup, report, politika a pravidla zachovávají rozhraní 1.0. Rozšíření přidává typy výsledků, důvodů a kontext bez změny rozšíření pro Chrome.

- [Kanály](src/analyzer/values.js) odlišují `channels.total`, `channels.hd`, `channels.4k`, `channels.children` a `channels.sports`. Meze mají vlastní kvalifikátor, např. `at-least`. Věta s celkem a podmnožinou může poskytnout více tvrzení se stejným důkazem.
- [Nabídky](src/analyzer/offers.js) zachovávají jednotlivé hodnoty a důkazy. `context.paired` vyjadřuje doloženou dvojici pro danou dimenzi. `context.resolution` uvádí `explicit-context`, [`paired-discounts`](src/analyzer/discounts.js) nebo `unresolved`. Společná vazba slev se používá pouze pro částku a měnu. `context.mode` označuje režim HTML zdroje, `context.previousId` doložený původní uzel. Chybějící nepokrytá nabídka se vykáže jednou u částky.
- [Termíny z textu](src/analyzer/time-references.js) pracují s nejmenším použitelným výskytem v rámci jedné karty, případně cenového boxu. `claims` uchovávají `activation`, `offer`, `price` a `benefit` s příponou `.start` nebo `.end`. Nejasný text, jiná akce, metadata a skryté výskyty nemohou založit rozpor. Zkratku „od 1. do 27. prosince 2026“ lze rozvinout v rámci jediného výrazu. Obecné texty mimo kartu jsou jen podklady k ověření. Rozsah je omezen na 4 096 jednotek UTF-16 na text a 64 mezí na kartu, s nejvýše 16 globálními vodítky v kontextu jednotlivého výsledku.
- [Platnost](src/analyzer/validity.js) čte již vyřešené vazby. Výsledky `VALIDITY.MATCH` a `VALIDITY.ACTIVE` mají vlastní ID, sdílené sekcemi `structuredData` a `offers`. Při zobrazení nesčítej délky obou sekcí. Konec uplatnění akce, platnost tarifu, platnost ceny a délka výhody jsou různé údaje.

| Pravidlo | Co porovnává | Výklad |
| --- | --- | --- |
| `VALIDITY.MATCH` | `expected` je doložený viditelný termín téže nabídky a kampaně. `actual` je deklarace. Počátek a konec se posuzují zvlášť. | Shoda je PASS, doložený rozdíl FAIL / error. Neúplný termín, chybějící rok, konflikt, neznámá vazba či různý význam jsou UNKNOWN. `context.references` zachovává i příčinu vyloučení a ID důkazu. |
| `VALIDITY.ACTIVE` | `expected` je okamžik z kořenového `time` Collectoru, `actual` jsou doložené meze nabídky nebo ceny. | PASS znamená splnění uvedených mezí. Před začátkem se vydá FAIL / NOT_STARTED / info, po konci FAIL / EXPIRED / warning. Bez ověřitelného okamžiku nebo při neplatných či protichůdných mezích UNKNOWN. Vypršení historické deklarace neprokazuje chybu aktuální kampaně. |
| `OFFER.PERIOD` | Doba zvýhodnění nebo fakturace se porovnává v rámci stejného významu. | „Na první měsíc“ popisuje dobu výhody. Sama neurčuje konec akce, období aktivace ani délku smlouvy. |

`Offer.validFrom` a `Offer.validThrough` ohraničují nabídku. `Offer.priceValidUntil` a meze související `PriceSpecification` ohraničují cenu. `priceValidFrom` je interní klíč pro `PriceSpecification.validFrom`. Shodné konce se spojí s důkazy ze všech cest. Rozdílné specifikace se neskládají do nového intervalu. Nabídka bez časového údaje sama nezakládá chybu. Hodiny systému se nepoužívají.

[Datum](src/analyzer/dates.js) bez času se vyhodnocuje v `Europe/Prague` včetně celého posledního dne. Přesný čas vyžaduje `Z` nebo číselný offset, podporovaná přesnost je do milisekund. Datum a okamžik se při porovnání tvrzení nesjednotí odhadem. Viz [Schema.org validFrom](https://schema.org/validFrom), [validThrough](https://schema.org/validThrough), [priceValidUntil](https://schema.org/priceValidUntil), [PriceSpecification](https://schema.org/PriceSpecification) a [ECMA-402 DateTimeFormat](https://tc39.es/ecma402/#datetimeformat-objects).

### Reprodukce s opravenou i původní verzí

K porovnání s dalším lokálním zdrojovým HTML použij `--source`. Volitelná proměnná `AXO_BASELINE_MODULE` ukazuje na důvěryhodný místní modul původního Analyzeru. Následující příkazy zpracují stejné snímky oběma verzemi, bez přepnutí větve.

```sh
baseline=$(mktemp -d)
git archive 0bb679a51b63dbaf1f816607d3cca5f001e73013 src/analyzer package.json | tar -x -C "$baseline"
AXO_BASELINE_MODULE="$baseline/src/analyzer/index.js" python -B tests/analyzer_snapshot.py \
  --archive "$HBO_DIRECTORY" --source "$SOURCE_HTML" --measure
```

Syntetické scénáře jsou v [párování](tests/analyzer-pairing.mjs), [slevách](tests/analyzer-discounts.mjs), [kanálech](tests/analyzer-channels.mjs), [datech](tests/analyzer-dates.mjs) a [platnosti](tests/analyzer-validity.mjs). Adresy a ručně potvrzené hodnoty patří výhradně do testů a dokumentace.

## Druhé review a Analyzer 1.0.2

[Zadání](https://github.com/irisKaX/AXO-02/pull/5#pullrequestreview-6465136236) vychází z [2524745](https://github.com/irisKaX/AXO-02/commit/2524745). [První commit](https://github.com/irisKaX/AXO-02/commit/54bfb33) přidal pouze testy nad `analyze()`. Na původním jádře prošlo 156 dosavadních testů a 3 nové kontroly, 42 nových testů selhalo. [Oprava](https://github.com/irisKaX/AXO-02/commit/ecc02ed) ponechává graf, lokální zdroje, pravidla a veřejný kontrakt. Nové členy kontextu lze při čtení staršího reportu vynechat.

### Co musí být doloženo před porovnáním

Původní index kandidátů dokázal najít podobnou nabídku. Chyběl samostatný krok pro vyřazení významově neslučitelných údajů. [compareAxis](src/analyzer/comparison.js) rozlišuje shodnou a odlišnou normalizovanou dimenzi, chybějící a neprůkazný údaj. Zdroje drží původní stavy, hodnoty a odkazy. Teprve podle významu dané osy se rozhoduje, co lze porovnat.

1. **Vlastník.** [Produkty](src/analyzer/products.js) nejprve určí vztahy všech viditelných karet k entitám. [Index identity](src/analyzer/ownership.js) ověří deklarované vazby `offers` a `itemOffered`, vlastní `Offer.name`, názvy variant včetně doložených zkratek a `alternateName`, přesné SKU a nadpisy. Úplný název má přednost před zkrácenou verzí balíčku. Obecný popisek sám nedokazuje jiný produkt. Názvy cenových specifikací, cena, pořadí ani shodné prefixy čtyř nabídek nedokazují vlastníka. Konflikt názvu a SKU na úrovni karty má důvod `PRODUCT_IDENTITY_CONFLICT`. Protikladná nabídka dostává `OFFER_IDENTITY_CONFLICT`, nerozhodnutelná `AMBIGUOUS_OFFER_IDENTITY`. V `context.ownership` jsou označení karty a nabídek, při potížích také důvody a konkurenční identity. V obou cestách párování zůstává `paired=false`, bez přepojení na konkurenta. Pokud se rozpadne společný důkaz čtyř slev, je stále možné prokázat jinou nabídku samostatně.
2. **Čas.** [Rozbor období](src/analyzer/periods.js) pracuje s číselným i slovním zápisem v češtině, odlišuje úvodní období, prostou délku a frekvenci účtování. Zachová více různých os i jejich vzájemné rozpory. Týden odpovídá sedmi dnům, rok dvanácti kalendářním měsícům. Přesný měsíc nelze bez kalendářní kotvy převést na pevný počet dnů. [Párování](src/analyzer/offers.js) ověřuje časovou podmínku pro částku i měnu v obou směrech včetně [slev](src/analyzer/discounts.js). Dvě nabídky bez časového omezení lze porovnat podle ostatních důkazů. Jednostranný údaj, nečitelnost a rozdíl mají samostatné důvody `MISSING_OFFER_PERIOD`, `UNCERTAIN_OFFER_PERIOD` a `OFFER_PERIOD_CONFLICT`. Pro `OFFER.PERIOD` se samotné období z výběru vynechá. Doložený rozpor může být FAIL i při UNKNOWN částce. Sdílenou poznámku o výhodě nepřipisujeme přeškrtnuté ceně, pokud obě ceny prokazatelně sdílejí box, vazbu na starou cenu a ID poznámky. Původní text zůstává v kontextu. Závazek, aktivace a platnost neposkytují délku výhody. Platnost vůči času snímku lze posoudit i bez HTML shody.
3. **Veličina.** [Lokální rozbor](src/analyzer/scopes.js) vyhodnocuje zvlášť každé číslo s jednotkou a okolními slovy v HTML, metadatech i deklaracích. Rozlišuje celek, vymezenou podmnožinu, směr přenosu, domácí a roamingová data, přírůstek, úbytek, mez a interval. Pro jednoduchý interval celých čísel se společnou jednotkou je `qualifier=range` a normalizovaná hodnota obsahuje obě meze. Neznámé omezení ani přírůstek bez základu neprokazují celkovou hodnotu. Pokud protějšek stejného významu chybí, `context.htmlScopes` může uvést až osm souvisejících pozorování s odkazy. Samostatnou podmnožinu lze testovat proti stejné podmnožině.

### Důkazy a rozsah testů

| Změna vstupu | 1.0.1 | 1.0.2 |
| --- | --- | --- |
| [Jiný vlastník](tests/analyzer-ownership.mjs) při zachování čtyř cen, pak výměna dvou sad | 4 falešné PASS, při výměně 8 falešných FAIL | 4 a 8 UNKNOWN s konfliktem identity. Dalších 10 a 6 částek zůstalo PASS. |
| [První rok nebo šest měsíců](tests/analyzer-periods.mjs) proti prvnímu měsíci | 199/199 PASS, 199/249 FAIL, období UNKNOWN | V obou případech částka UNKNOWN, období FAIL. Ostatních 13 cen zůstalo PASS. |
| [Pět omezení počtu](tests/analyzer-scopes.mjs) × dvě čísla × dva směry × čtyři zdroje | 40 falešných PASS a 40 falešných FAIL | 80 UNKNOWN u nesrovnatelných tvrzení. Celek 110/110 je PASS, 110/108 i 150/140 vždy jeden správně orientovaný FAIL. |

Matice 80 porovnání a příklady s modemy, přípojkami, daty v EU, limity, směry rychlosti a více obdobími jsou syntetické. [Archivní kontroly](tests/analyzer/re-review.mjs) mění kopie výsledku skutečného sběru pouze v paměti. Dvě změny identity, čtyři změny období a deset změn vlastnosti probíhají na archivním DOM 1048/2 se zavřeným FAQ. Samostatně běží původních 14 změn cen a 7 změn termínu.

Pro ověření proti 1.0.1 použij následující příkazy. `AXO_BASELINE_MODULE` pro starší 1.0.0 lze přidat současně. Obě volitelné cesty smějí vést jen na vlastní důvěryhodné lokální exporty.

```sh
review=$(mktemp -d)
git archive 2524745c0ec1d97d56dd1780794bfd37aea06679 src/analyzer package.json | tar -x -C "$review"
AXO_REVIEW_MODULE="$review/src/analyzer/index.js" python -B tests/analyzer_snapshot.py \
  --archive "$HBO_DIRECTORY" --source "$SOURCE_HTML" --measure
```

### Ověření a výkon 1.0.2

- **227/227 testů Node.js 24.22.3** včetně původních 156 a nových 24 pro identitu, 22 pro období a 25 pro vlastnosti. Sada 40 testů období, dat a platnosti prošla v každém z pásem Europe/Prague, America/Los_Angeles, Asia/Kathmandu a Pacific/Kiritimati. Prettier a `git diff --check` prošly.
- **6/6 offline průchodů** přes původní Collector 1.1.2 v Chromium 156.0.8078.79. Zdrojové HTML a archivní DOM se zavřeným i otevřeným FAQ, vždy 1048 CSS px při DPR 2 a 390 při DPR 1. Nezávislé čtení kampaně ověřilo shodné podklady. Ve všech konfiguracích jsou souhrny a pět cenových dimenzí proti 1.0.1 stejné. Proti původní 1.0.0 zůstává posun z 5 na 14 potvrzených částek i měn ze 14. Celky 69, 110, 106 a 156 mají PASS. Obrácení pořadí nezměnilo vazby. Změna 110 na 108 vytvořila právě jeden odpovídající FAIL.
- Na DOM 1048/2 zůstalo **704 PASS, 9 FAIL, 44 UNKNOWN a 234 NOT_APPLICABLE**. Z toho 0 FAIL úrovně error. Sedm varování EXPIRED vůči času offline sběru je odděleno od sedmi UNKNOWN při porovnání dubnové platnosti s prosincovou aktivací. Zbylé dva FAIL jsou délka popisu a skok H2 → H4. Role ceny 3 PASS, období 4 PASS, podmínky 0 PASS ze 14. U každé ze 14 změn ceny se změnila právě jedna částka, u každé ze 7 změn termínu jeden výsledek platnosti při zachování cen. Prošlo všech 16 nových zásahů do kopií snímku.
- Původní sady `collector`, `security`, `dom`, `prices`, `images`, `live_guard`, `context`, `hbo` a `run.py` prošly nad odděleným exportem nezměněného rozšíření. Živé načtení čtyř stránek ve dvou velikostech selhalo i při druhém pokusu, 0/8, `URLError`. Živý web zůstává neověřený.

Střídavé měření spustilo obě verze nad totožným vstupem v jednom procesu. Pro každou verzi 4 zahřívací a 20 měřených běhů se střídáním pořadí. Všechny časy jsou v ms. Sloupec haldy pochází ze samostatného běhu nové verze se 3 zahřívacími a 20 měřenými průchody.

| Vstup | Medián 1.0.1 | Medián 1.0.2 | p95 1.0.1 | p95 1.0.2 | Změna po GC v KiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| HBO, DOM 1048/2, zavřeno | 18,23 | 18,61 | 27,57 | 24,52 | +48 |
| 1 000 HTML karet | 45,59 | 53,17 | 59,70 | 65,67 | +84 |
| 8 dlouhých zdrojů obrázků | 0,16 | 0,12 | 0,28 | 0,21 | +11 |
| Tabulka 200 produktů | 30,25 | 27,81 | 39,34 | 35,59 | −3 834 |
| Tabulka 800 produktů | 133,47 | 136,07 | 182,05 | 154,96 | +27 |

Největší naměřené zpomalení bylo u tisíce karet, o 7,58 ms (16,6 %). Při růstu tabulky z 200 na 800 produktů vzrostl medián nové verze 4,89×, pod předběžnou hranicí 8×. Worker v Chromiu vrátil shodný report při 3 a 800 řádcích. Pro 800 řádků měl medián jádra 193,40 ms a celého volání 334,75 ms. Časy kolísají podle zatížení hostitele. Samotné měření po GC nevypovídá o špičce alokací.


### Zdroje a meze

- [Schema.org 30.1](https://github.com/schemaorg/schemaorg/blob/5f2d8cdec99b7329459ef6584e94b6a840f88471/data/releases/30.1/schemaorg-current-https.ttl#L20294-L20318) popisuje varianty a obrácené vazby. [Název](https://schema.org/name) popisuje samotnou entitu. Povinná rovnost jmen produktu a nabídky z něj neplyne. [Fakturace](https://github.com/schemaorg/schemaorg/blob/5f2d8cdec99b7329459ef6584e94b6a840f88471/data/releases/30.1/schemaorg-current-https.ttl#L9694-L9724) a [porovnání délek](https://tc39.es/proposal-temporal/#sec-temporal.duration.compare) pomáhají odlišit časové osy.
- [OpenRefine](https://github.com/OpenRefine/OpenRefine/blob/bde8a36dc188f7846aeafc2910969e7d0fbc8e7c/modules/core/src/main/java/com/google/refine/model/Recon.java#L105-L146) odděluje záznam kandidátů od rozhodnutí. [Splink](https://github.com/moj-analytical-services/splink/blob/d07960fe9a7e94f08ddb5cdb389ad210de9307ed/docs/topic_guides/blocking/blocking_rules.md#L25-L37) odděluje předvýběr od hodnocení dvojic. Využit je princip oddělení kroků. Jádro nepotřebuje Java, Python, skórování ani vzdálenou službu. [chrono-node 2.10.3](https://github.com/wanasit/chrono/blob/v2.10.3/src/index.ts#L1-L42) nemá český jazykový profil a sám neurčí obchodní význam období. Zůstávají lokální moduly JS v mezích [MV3 CSP](https://developer.chrome.com/docs/extensions/reference/manifest/content-security-policy).
- Názvy kampaní mohou být libovolné. Bez rozpoznatelného protikladu zůstává určující explicitní vazba. Volný jazyk, neznámé zkratky, složené podmínky, složité rozsahy a změny bez doloženého základu vyžadují ruční posouzení. Rozbor názvu nabídky má limit 512 jednotek UTF-16, časového textu 4 096. Přímé dělené HTML se zkoumá do čtyř potomků a 400 jednotek ve společném výskytu. Vzdálené nebo vnořené omezení může zůstat nerozpoznané.
- [Collector 1.1.2](src/collector/prices.js#L432-L475) čte první popisek v boxu a první právní poznámku ve vybraném kontejneru. `periodId` identifikuje uzel, ne příslušnost poznámky k určité roli nebo kampani. [Agregace textu](src/collector/prices.js#L610-L624) odkazuje na výskyty v opačném průchodu, bez přesných rozpětí dětí v textu. Příští kontrakt by mohl přidat seznam viditelných poznámek s ID zdroje, boxu a cenových uzlů, doložené explicitní odkazy a rozsahy textových fragmentů v rodiči. Ponechat maskování, význam vyhodnotit až v Analyzeru. Tyto tři reprodukce šlo opravit nad současným snímkem.


## Výsledky prvního review verze 1.0.1

[Nezávislé review](https://github.com/irisKaX/AXO-02/pull/5#pullrequestreview-6464251819) a [doplněné zadání](https://github.com/irisKaX/AXO-02/pull/5#issuecomment-7959313642) vycházejí z [0bb679a](https://github.com/irisKaX/AXO-02/commit/0bb679a51b63dbaf1f816607d3cca5f001e73013). Nejprve jsem uložil [samotné regresní testy](https://github.com/irisKaX/AXO-02/commit/3c33d94) nad původním jádrem. Selhalo 28 z 30 nových testů. Původních 100 testů tyto případy neodhalilo.

| Review | Před opravou | Po opravě |
| --- | --- | --- |
| P1, opačné režimy | „Bez O₂ Spolu 199 Kč“ vs „V O₂ Spolu 299 Kč“ chybně potvrdilo režim a nahlásilo rozdíl částky. Při 199/199 dvě falešné shody. | U jediné dvojice s výslovně opačnými podmínkami se liší režim, částka je UNKNOWN. Při více kandidátech se podmínka neurčuje z ceny ani pořadí. Ověřeno oběma směry, s O2 i O₂. |
| P1, kanály | Podmnožiny v HD, ve 4K, pro děti a dolní mez se zaměňovaly za přesný celek. Ve 64 kombinacích zdrojů, hodnot a směrů 32 falešných FAIL a 32 falešných PASS. | Při rozdílném významu není žádný PASS ani FAIL. Stejná podmnožina se dá porovnat samostatně. 110/110 je PASS, při 110/108 i 150/140 vzniká vždy jediný nesoulad změněné vlastnosti. |
| P2, částečná deklarace | Pouze shoda 199/199 v O₂ Spolu. Samostatná HTML cena 299 nebyla ve výsledcích. | Vedle shody je právě jeden UNKNOWN / MISSING_OFFER s HTML 299, režimem, produktem, důkazem a `actual.state=absent`. Nejasný, skrytý či neúplný kontext absenci neprokazuje. |

### Původ všech 14 cen

Nově dodané zdrojové HTML, původní HTML a uložený DOM mají po normalizaci bílých znaků stejný title, description, H1, celý ProductGroup, nadpisy a boxy karet. Ověřeno přímo v HTML s vypnutými skripty a následně přes Collector 1.1.2. Komfort a Extra Zábava odpovídají ručně potvrzené referenci Iris. Extra Sport a Maximum vycházejí ze zdrojového kódu. Komfort v O₂ Spolu obsahuje prázdné `s` a „Výhodněji“ bez ceny. Nevzniká 15. nabídka. Doplněk za 0 Kč ani částka ve vysvětlení slevy se nepoužívají jako cena balíčku.

Předchozí i nové jádro dostalo **totožný snímek v paměti**. Čísla HTML označují `priceSources:N`, popisky `visible:N` na archivním DOM při 1048/2. Sloupec SD uvádí dvojici `i/j` v `blocks:9` pro JSON Pointer `/hasVariant/i/offers/j/price`. Všechny částky jsou v Kč, deklarovaná měna je CZK. Indexy slouží pouze k dohledání.

| Produkt | Režim | Role | HTML / SD | Zdroj / popisek | SD | Před → po | Původní kandidáti |
| --- | --- | --- | ---: | --- | --- | --- | --- |
| Komfort | Samostatně | běžná | 399 / 399 | 8 / 47 | 0/0 | PASS → PASS | 8 |
| Komfort | Samostatně | akční | 199 / 199 | 9 / 47 | 0/1 | PASS → PASS | 9 |
| Extra Zábava | Samostatně | běžná | 599 / 599 | 11 / 92 | 1/0 | **UNKNOWN → PASS** | A · 11, 13 |
| Extra Zábava | Samostatně | akční | 399 / 399 | 12 / 92 | 1/1 | **UNKNOWN → PASS** | B · 12, 14 |
| Extra Zábava | O₂ Spolu | běžná | 549 / 549 | 13 / 97 | 1/2 | **UNKNOWN → PASS** | C · 13, 14 |
| Extra Zábava | O₂ Spolu | akční | 349 / 349 | 14 / 97 | 1/3 | PASS → PASS | 14 |
| Extra Sport | Samostatně | běžná | 799 / 799 | 16 / 138 | 2/0 | **UNKNOWN → PASS** | A · 16, 18 |
| Extra Sport | Samostatně | akční | 599 / 599 | 17 / 138 | 2/1 | **UNKNOWN → PASS** | B · 17, 19 |
| Extra Sport | O₂ Spolu | běžná | 699 / 699 | 18 / 143 | 2/2 | **UNKNOWN → PASS** | C · 18, 19 |
| Extra Sport | O₂ Spolu | akční | 499 / 499 | 19 / 143 | 2/3 | PASS → PASS | 19 |
| Maximum | Samostatně | běžná | 999 / 999 | 21 / 184 | 3/0 | **UNKNOWN → PASS** | A · 21, 23 |
| Maximum | Samostatně | akční | 799 / 799 | 22 / 184 | 3/1 | **UNKNOWN → PASS** | B · 22, 24 |
| Maximum | O₂ Spolu | běžná | 899 / 899 | 23 / 189 | 3/2 | **UNKNOWN → PASS** | C · 23, 24 |
| Maximum | O₂ Spolu | akční | 699 / 699 | 24 / 189 | 3/3 | PASS → PASS | 24 |

U všech devíti šlo o `AMBIGUOUS_OFFER`. **Collector nic z rozhodujících podkladů neztratil.** Získal kartu, nadpis, oba viditelné popisky, box, přeškrtnutou cenu, zvýrazněnou cenu a `previousId`. Zdrojová stránka používá zkrácené názvy Offer. Původní Analyzer posuzoval každou deklaraci odděleně.

- **A** · „běžná cena“ dokládá roli, ale nevyslovuje režim. Původně přicházely v úvahu obě přeškrtnuté ceny. Základní cena má výslovný protějšek v odkazu „sleva z běžné ceny“.
- **B** · „akční cena … na první měsíc“ popisuje dvě zvýrazněné částky. Oba názvy popisují stejnou výhodu a odlišují základ slevy. Jedna sleva odkazuje na běžnou cenu, druhá na běžnou cenu O₂ Spolu.
- **C** · „cena v rámci balíčku O2 Spolu“ určuje box, ale samostatně nerozlišuje běžnou a akční roli. Druhá deklarace téhož režimu výslovně pojmenovává akci a její běžný základ. HTML jejich vztah dokládá přes `previousId`.

Společné přiřazení vyžaduje úplné, jednoznačné dvojice na obou stranách, shodný produkt, dvě různé viditelné cenové skupiny, souhlas období i popisu akce a všechny čtyři doklady názvů. Bez těchto důkazů samotné vynechání názvu balíčku nestačí. Při chybějícím či cizím popisku, nejasné době, další variantě nebo odlišné kampani se tato metoda nepoužije. Pro vyšší jednoznačnost může autor stránky uvádět v každém Offer i režim a roli. Pro tyto případy není doložen důvod měnit Collector.

### Sedm termínů platnosti

V tabulce odpovídají akčním řádkům **0/1, 1/1, 1/3, 2/1, 2/3, 3/1, 3/3**. Každý má vlastní `offerId` a `/hasVariant/i/offers/j/validThrough` s hodnotou `2026-04-30`.

- **7× VALIDITY.ACTIVE → FAIL / EXPIRED, warning.** Při offline sběru 22. 12. 2026 již uplynul celý 30. duben pražského času. Jde o čas nového sběru archivu. Datum původního uložení stránky z něj nelze určit.
- **7× VALIDITY.MATCH → UNKNOWN / DIFFERENT_TIME_CONDITION.** Prosincové období vymezuje aktivaci. Jeho konec není doložen jako konec platnosti dané Offer. Nelze potvrdit nesoulad ani automaticky dosadit 27. prosinec. Dubnové datum je podnět pro editora k ověření.
- Archivní DOM při 1048/2 obsahuje viditelný úvod `visible:34` s aktivací 1.–27. 12. 2026 i text nad kartami `visible:40` bez roku. FAQ `visible:529` je použitelné jen po rozbalení a novém sběru. `meta:2` je samostatná deklarace. Rok se nepřenáší mezi výskyty.

### Testy a měření

- **156/156 Node.js** na 24.22.3, původních 100 a 56 doplněných. Z toho 18 testů dat a platnosti prošlo také při každém nastavení hostitele Europe/Prague, America/Los_Angeles, Asia/Kathmandu a Pacific/Kiritimati. Prettier, Ruff a kontrola mezer v diffu prošly.
- **6/6 offline průchodů** přes Chromium 156.0.8078.79 a skutečný Collector. Nové zdrojové HTML při 1048/2 a 390/1, archivní DOM v obou velikostech se zavřeným a otevřeným FAQ. Vždy 14/14 částek i měn, čtyři správné celkové počty kanálů, nezměněné vazby po obrácení pořadí nabídek, vlastností a produktů. Izolovaná změna 110 → 108 vyvolala jediný odpovídající nesoulad.
- **21 samostatných změn v paměti** na archivním DOM 1048/2. Každá ze 14 změn `price` vyvolala jeden nesoulad a zachovala dalších 13 shod. Každá ze 7 změn `validThrough` změnila jediný výsledek platnosti vůči pevnému času snímku. Všech pět cenových dimenzí zůstalo stejných.
- Na DOM 1048/2 se celkový report změnil z 686 PASS / 2 FAIL / 55 UNKNOWN / 234 N/A na 704 / 9 / 44 / 234. Devět nových shod částek a devět shod měn snížilo počet UNKNOWN o 18. Přibylo sedm UNKNOWN pro význam termínů a sedm varování o vypršení. Původní rada k délce popisu a upozornění na H2 → H4 zůstaly. **Nula FAIL se závažností error.** Samostatné kontroly role mají 3 PASS, období 4 PASS a podmínek 0 PASS ze 14. Zbytek je UNKNOWN, protože vlastnost použitá pro přiřazení nemůže sama sebe potvrdit.
- Původní offline sady collector, security, dom (6), prices (12), images, live_guard, context (10), hbo (10 konfigurací) a run.py prošly. run.py běželo nad odděleným exportem dosavadního rozšíření.
- **Živé stránky neověřeny.** U čtyř URL ve dvou velikostech selhalo načtení i po opakování (`URLError`, 0/8). Otevřené zůstává živé ověření, nezávislé bezpečnostní review Collectoru a samostatně schvalovaná integrace do UI.

### Měření samostatného jádra po opravě

Časy jsou v ms. Sloupec platnosti je samostatně měřený medián obou nových pravidel včetně klasifikace termínů. Naměřené hodnoty platí pro tento běh na sdíleném stroji.

| Vstup | Medián | p95 | Platnost | Změna haldy po GC v KiB |
| --- | ---: | ---: | ---: | ---: |
| HBO, 1048/2, zavřeno | 19,76 | 28,05 | 1,53 | +100 |
| 1 000 HTML karet | 52,27 | 59,14 | 0,42 | +32 |
| 8 dlouhých obrazových zdrojů | 0,12 | 0,56 | 0,00 | +11 |
| Tabulka 200 produktů s Offer | 33,00 | 40,94 | 1,48 | −3 808 |
| Tabulka 800 produktů s Offer | 107,21 | 136,70 | 4,34 | +66 |

Čtyřnásobný počet řádků zvýšil medián 3,25×, pod předběžnou hranicí 8×. Při 3, 200 a 800 produktech se vždy našla právě jedna vložená změna ceny v posledním řádku při obráceném pořadí deklarací. [Testovací Web Worker](tests/analyzer/worker.js) vrátil při 3 a 800 řádcích stejný serializovaný výstup jako přímé volání v Chromiu. U 800 řádků měl výpočet uvnitř workeru medián 181,35 ms, celé volání 329,15 ms a samostatně měřená režie 138,70 ms. Worker je pouze v testu. Před integrací ověřit cenu přenosu a obsluhu zastaralých výsledků v rozšíření.
