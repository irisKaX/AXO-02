# Datové rozhraní AXO pro uživatelské rozhraní, verze 1.1

UI dostává od jádra jeden objekt **stav** a jen ho vykresluje. Samo nic neměří, neporovnává ani neposuzuje.

| Soubor | K čemu je |
|---|---|
| [state.schema.json](state.schema.json) | Přesný popis všech polí (JSON Schema 2020-12), včetně významu a jednotek |
| [examples/](examples) | Ukázkové stavy jako JSON, použitelné bez Chromu |
| [sample.js](sample.js) | Stejné volání jako ostrý modul, ale nad ukázkami |

Verze 1.1 přidává canonical, robots, viewport, velikosti souborů a snímky stránky. Kde která hodnota je, říká [mapa pro UI](#kde-ui-najde-nové-hodnoty). Co se mění proti 1.0, popisuje [Verzování](#verzování).

Ukázky vytvořil skutečný Collector 1.1.7 a Analyzer 1.4.6 ze smyšlené stránky. Mají `example: true` a pevné identifikátory. Ostrá data mají vždy `example: false`. Shodu ukázek s jádrem i schématem hlídá `npm run check:interface`.

## Rychlý začátek bez Chromu

```js
import { createInspector } from "./interface/sample.js";

const inspector = createInspector({ load: "done" });
const unsubscribe = inspector.subscribe((state) => render(state));
await inspector.start();
await inspector.show("stale-content"); // jen v ukázkách: přepne na jiný stav
```

Stránku je potřeba otevřít z místního serveru (`python3 -m http.server`), ne jako soubor z disku.

## Volání

| Volání | Co dělá |
|---|---|
| `createInspector({ tabId })` | Připraví relaci pro jednu zdrojovou kartu. Sama nic nespustí, stav je `idle`. |
| `subscribe(fn)` | Hned předá současný stav a pak každou změnu. Vrací funkci pro odhlášení. |
| `getState()` | Vrátí poslední stav. |
| `start()`, `refresh()` | Nový sběr a analýza. Opakované volání zruší předchozí, platí jen poslední. |
| `checkFreshness()` | Ověří, zda data stále odpovídají stránce. Skončí až odpovědí stránky (nejdéle asi po 2 s) a vrátí stav, který z ní vyplynul, stejný jako `getState()`. Beze změny přijde stav s novým `freshness.checkedAt`. Jádro se ptá i samo, asi jednou za sekundu. |
| `publicTab({ url, title })` | Samostatná funkce modulu. Vrátí adresu bez parametrů a název karty, který se smí ukázat, nebo `title: null`. UI nesmí použít název ani adresu z `chrome.tabs` přímo. |
| `checkHeaders()` | Zeptá se serveru znovu na adresu stránky, bez cookies, a doplní hlavičky. Jen po akci uživatele. |
| `capture(profily)` | Pořídí snímky: `"desktop"`, `"tablet"`, `"mobile"`, jejich seznam, bez parametru všechny tři. Jen po akci uživatele. |
| `cancelCapture()` | Zruší probíhající snímání. Hotové profily zůstanou. |
| `formatBytes(bajty)` | Samostatná funkce modulu: „144 kB“, „1,23 MB“, pro `null` „Nezjištěno“. |
| `stop()` | Ukončí relaci a sledování stránky. Pak už nic nepřijde. |

Přepnutí sekce, filtr ani řazení **nevolají nic**. Všechna data jsou ve stavu.

## Přechod z ukázek na skutečná data

1. Do složky `extension-core/` vložte stránku nového UI místo `index.html` a `ui.js`. Soubory `inspector.js`, `watch.js`, `signals.js`, `collect.js` a `worker.js` nechte beze změny.
2. Změňte jediný import a vynechte volbu `load`:

   ```diff
   - import { createInspector } from "./interface/sample.js";
   - const inspector = createInspector({ load: "done" });
   + import { createInspector } from "./inspector.js";
   + const inspector = createInspector();
   ```

3. Metoda `show()` je jen v ukázkách, z ostrého UI ji odstraňte.
4. Nové soubory UI připište do seznamu v `tests/package-core.py` a spusťte `npm run check:core`. Testy v `tests/native/core.mjs` čtou technický výstup (`#status`, `#about`, `#refresh`, `body.dataset`), pro nové UI je bude třeba navázat na jeho prvky.

Číslo zdrojové karty bere jádro z adresy stránky (`index.html#123`), kterou otevírá `worker.js`. Jinou kartu lze předat jako `createInspector({ tabId })`. Stránka se musí jmenovat `index.html`, jinak upravte i `worker.js`.

Hned po analýze je výsledek na okamžik `unconfirmed` s důvodem `CHECKING` (obvykle desítky ms), než zdrojová stránka potvrdí, že se mezitím nezměnila. Stejný stav přijde krátce i při každé pozdější změně stránky, než se ověří, zda se týkala obsahu. Upozornění kvůli tomuto důvodu proto nezobrazujte dřív než asi po půl sekundě.

## Stavy

Dvě pole se čtou odděleně: `status` říká, co se stalo, `display` říká, jak smí UI zacházet s daty.

| `status` | Význam | `data` | Ukázka |
|---|---|---|---|
| `idle` | Připraveno, zatím bez analýzy | ne | [idle](examples/idle.json) |
| `loading` | Probíhá sběr nebo analýza | ne | [loading](examples/loading.json) |
| `done` | Hotovo, vše přečteno | ano | [done](examples/done.json) |
| `empty` | Hotovo, stránka nemá nic ze sledovaných oblastí | ano, s nálezy | [empty](examples/empty.json) |
| `partial` | Hotovo, část se nepodařilo přečíst | ano | [partial](examples/partial.json) |
| `stale` | Stránka se od sběru změnila | podle důvodu | [změna obsahu](examples/stale-content.json), [jiná stránka](examples/stale-document.json) |
| `unavailable` | Karta, oprávnění nebo podporovaná stránka chybí | ne | [zavřená karta](examples/unavailable-closed.json), [oprávnění](examples/unavailable-permission.json), [jiný web](examples/unavailable-page.json) |
| `error` | Sběr nebo analýza selhaly | ne | [error](examples/error.json) |

| `display` | Co má UI udělat |
|---|---|
| `current` | Zobrazit běžně. |
| `outdated` | Data smí zůstat, ale viditelně označená jako zastaralá, s nabídkou obnovy. |
| `unconfirmed` | Data zobrazit s poznámkou, že jejich aktuálnost nejde ověřit. [Ukázka](examples/unconfirmed.json) |
| `none` | Žádná data nezobrazovat ani neponechat z dřívějška. |

- `reason.message` je hotová česká věta. `reason.code` je stálý kód.
- `can.refresh` říká, zda nabídnout obnovu. `can.reopenFromIcon` znamená, že uživatel musí kliknout na ikonu AXO přímo na zdrojové stránce.
- `VALIDITY_CHANGED` znamená, že od sběru začalo nebo skončilo některé datum na stránce, třeba konec akce. Stránka se nezměnila, ale verdikty už nemusí platit. Stav je `stale / outdated` jako u změny obsahu.
- `freshness.areas` jmenuje oblasti, které se změnily. `since` je čas zjištění změny.
- Zastaralý výsledek se sám nestane aktuálním. Pomůže jen `refresh()`.
- Při `loading` nejsou žádná data, ani předchozí.
- `stale` může mít neúplná data. Úplnost vždy říká `data.completeness`.

## Zdroj, identita a verze

- `source`: karta, bezpečná adresa, název a čas sběru (UTC). Zůstává i po zavření karty, aby UI mohlo říct, o kterou stránku šlo. Adresa prošla ochranou citlivých hodnot.
- `identity.snapshotId` je nové při každém sběru. `documentId` se mění s načtením stránky. **ID položek, nálezů a důkazů platí jen uvnitř jednoho `snapshotId`**, mezi obnovami je nespojujte.
- `requestId` je pořadí analýzy, `sequence` pořadí stavu.
- `versions`: Collector, Analyzer a verze jejich výstupu a pravidel.

## Kde UI najde nové hodnoty

Cesty začínají ve `state`. V ukázkách si je lze projít v souboru z posledního sloupce.

| Místo v UI | Cesta | Ukázka |
|---|---|---|
| **URL blok**, barva a věta | `data.sections.robots.signal.color`, `.message`, co se prověřilo: `.scope` | [červená](examples/done.json), [oranžová](examples/search-unverified.json), [zelená](examples/search-allowed.json) |
| **Metadata**, canonical | `data.sections.metadata.canonical`: `state`, `message`, `relation`, `problems`, `items[].raw` a `.url` | [relativní](examples/search-unverified.json) |
| **Metadata**, robots | `data.sections.robots.items` (deklarace), `.effective` (výsledek pro `robots` a `googlebot`), `.headers` | [done](examples/done.json) |
| **Metadata**, viewport | `data.sections.metadata.viewport`: `state`, `message`, `items[].content`. U `partly-invalid` ukažte i `invalid` | [search-unverified](examples/search-unverified.json) |
| **Přehled**, malá mobilní ukázka | `previews.profiles.mobile.image.thumbnail.url` | [previews-ready](examples/previews-ready.json) |
| **Galerie a seznam**, velikost | `data.sections.images.items[].file.bytes` přes `formatBytes()`, důvod v `.file.message` | [search-unverified](examples/search-unverified.json) |
| **Detail obrázku** | `file.fileId` → `data.sections.images.files[]`: přesné `bytes`, `method`, `measuredAt`, `usedBy` | [search-unverified](examples/search-unverified.json) |
| **Náhledy** | `previews.profiles.desktop`, `.tablet`, `.mobile`: `state`, `step`, `progress`, `image.url`, `run`, `limits` | [běží](examples/previews-running.json), [hotovo](examples/previews-ready.json), [potíže](examples/previews-problems.json) |

### Údaj pro URL blok

- **Červená:** prokázaný zákaz indexace pro Googlebot, ze stránky nebo ze samostatně ověřené hlavičky. `decidedBy` jmenuje deklaraci, která rozhodla.
- **Zelená:** zákaz není v dokumentu **ani** v samostatně ověřených hlavičkách. Bez `checkHeaders()` proto zelená nevznikne.
- **Oranžová:** něco chybí nebo to nejde vyhodnotit. `code` a `message` říkají co.

Barva mluví jen o zákazu v prověřených zdrojích. Neříká, zda Google stránku má v indexu ani kterou adresu si zvolil jako canonical. `robots.txt` a původní HTML před úpravou skripty AXO neprověřuje, `scope` to uvádí jako `not-checked`.

Chybějící značka v prověřeném dokumentu je `robots.state: "empty"` a `directive.reason: "NO_TAG"`. Nepřečtený dokument je `unavailable`.

**Hlavičky** původní odpovědi rozšíření nevidí. `headers.state` je `not-observed`, dokud uživatel nespustí `checkHeaders()`. Potom `checked`, vždy s časem. Je to nová odpověď bez přihlášení a UI ji tak má označit. O původní odpovědi je známý jen stavový kód, typ a počet přesměrování v `data.page.response`.

### Velikost souboru

- `bytes` jsou bajty souboru po odstranění HTTP komprese, před rozbalením do pixelů. Přepočet: 1 kB = 1 000 B, 1 MB = 1 000 000 B.
- `encodedBytes` a `transferredBytes` jsou tělo odpovědi a přenos sítí. S velikostí souboru je nezaměňujte.
- `file.state`: `measured`, `pending` (hned po analýze, desítky ms), `unavailable` (chybí s důvodem), `outdated` (prohlížeč mezitím vybral jiný soubor), `not-applicable` (vložené SVG nebo nezobrazená varianta).
- Neznámá velikost je `null`, nikdy 0. Ukažte „Nezjištěno“ a `file.message`.
- Když se načte odložený obrázek, velikost se doplní sama ve stejném snímku dat.

### Snímky

- `previews` nezávisí na analýze. Chyba snímku nechá `data` beze změny.
- `available: false` znamená balíček bez oprávnění `debugger`. Tlačítko pro pořízení řiďte podle `can.capture`.
- Snímek je **nové načtení** veřejné adresy, ne obraz původní karty. `run` má výslednou adresu, čas, přesměrování i skutečně naměřené rozměry.
- Stránka se načítá v dočasném **anonymním okně**, bez cookies a úložišť uživatele. Snímek proto ukazuje to, co vidí nepřihlášený (`run.session: "anonymous"`). Okno se na chvíli objeví, fokus nepřevezme.
- Uživatel musí AXO povolit anonymní režim v nastavení rozšíření. Bez toho má profil důvod `ANONYMOUS_NOT_ALLOWED`, ukažte jeho `message`. Další otevřené anonymní okno znamená `ANONYMOUS_IN_USE`. V obou případech snímek nevznikne.
- `partial` ukazuje jen část stránky, UI to musí označit. `limits[].message` jsou hotové věty.
- `image.url` je dočasná adresa v paměti panelu. Stažení: odkaz s `download`. V ukázkách je místo ní `data:`.
- Obnova analýzy, jiná adresa, jiný dokument a zavření karty snímky zahodí. Změna obsahu stránky ne.

## Data

`data.sections` má devět oblastí. Každá má `state` (`ready`, `empty`, `partial`, `unavailable`), `count`, `items`, `findingIds` a `coverage`. **Prázdná oblast je něco jiného než nedostupná:** `empty` znamená zkontrolováno a nic tam není.

| Oblast | Položky a důležitá pole | Co jádro nezískává |
|---|---|---|
| `metadata` | title a description, `lengthUtf16` ve znacích, `missing`, `canonical`, `viewport`, `headLinks` (hreflang, alternate, ikony) | keywords, twitter: `unavailable`. Šířka titulku v pixelech: nález `META.LENGTH` je UNKNOWN. |
| `openGraph` | `property`, `value`, `absoluteUrl`, `missing` | Vzhled náhledu na sociální síti a dostupnost obrázku pro cizí službu |
| `robots` | `items`, `effective`, `directive` (pravidla pro všechny roboty), `headers`, `signal` | `indexed`, skutečné zařazení ve vyhledávači. Z pravidel ho neodvozujte. |
| `headings` | `level` 1–6, `text`, pořadí podle stránky, `missingH1` | |
| `links` | `kind`, `url`, `text`, `action`, `uniqueAddresses` | Odpověď serveru: `http.state` je vždy `unavailable` |
| `actions` | Odkazy v roli tlačítka (`element: "link"`) a tlačítka s vlastním textem (`"button"`) | Tlačítka bez textu, účel tlačítka a co se po kliknutí stane |
| `images` | `alt.state`, `selected`, `naturalSizePx`, `renderedSizeCssPx`, `file`, `files`, `fileSummary` | `format.basis: "url"` je jen odhad podle přípony. |
| `structuredData` | Zdrojové bloky, `readable`, `entities`, `relations` | |
| `prices` | Viditelné ceny v `items`, deklarované v `declared`, souhrn v `summary` | |

### Ceny

- `items[].amount` je **viditelná** cena, desetinné číslo jako text bez měny (`"317"`, `"99.5"`).
- `current: true` je platná cena nabídky. Ostatní částky (`role`: `previous`, `savings`, `usage`…) se neporovnávají.
- `verdict.state`: `match`, `mismatch`, `unverified`, `not-compared`. `unverified` není chyba stránky, chybí jen důkaz. `verdict.explanation` je věta pro uživatele.
- Deklarovaná částka je v `comparisons[]` s `field: "price"`: `declared`, `visible`, `difference`.
- Jedna cena může mít víc porovnání, třeba s daty (`source: "structured"`) a s FAQ (`"faq"`). Při `mismatch` ukažte to se `status: "FAIL"` a jeho vlastní částkou, ne první v pořadí. Data mohou souhlasit a FAQ ne.
- `period.normalized`: `billing:1M` za měsíc, `intro:6M` prvních šest měsíců.
- `summary.contradicted` počítá nabídky s rozporem. Stejná nabídka v kartě i tabulce se počítá jednou, proto se může lišit od počtu položek.

### Nálezy a důkazy

```
položka.findingIds → data.findings[id].evidenceIds → data.evidence[id]
cena.comparisons[].resultId → data.findings[id]
cena.comparisons[].offerId → prices.declared[].offerId → priceEvidenceId → data.evidence[id].pointer
```

V [done.json](examples/done.json) je to vidět na nabídce Atlas Alfa: karta ukazuje 317 Kč, data uvádějí 324. Nálezy bez konkrétní položky, třeba chybějící H1, jsou jen ve `findingIds` oblasti.

`status` nálezu: `PASS`, `FAIL`, `UNKNOWN` (chybí důkaz), `NOT_APPLICABLE`, `INFO`. `explanation` je hotová česká věta.

### Bezpečnost při vykreslení

- Texty vkládejte přes `textContent`, nikdy jako HTML. Pocházejí z cizí stránky, i ukázka zdrojového bloku.
- Adresy z dat neotvírejte automaticky. Odkazem je dělejte jen u `http` a `https`.
- `data.limits.protected.marker` je značka na místě skryté citlivé hodnoty. Nechte ji viditelnou.

## Verzování

**Proti 1.0** nic nezmizelo ani se nepřejmenovalo, UI pro 1.0 čte 1.1 beze změny. Hlídá to test se starým schématem. Dvě místa ale mají nově hodnoty tam, kde dřív bylo vždy „nezískává se“:

- `robots.state`, `items` a `directive` mohou být vyplněné,
- z `metadata.unavailable` ubyly `canonical`, `viewport` a `hreflang`.

Po výsledku přijde navíc jeden stav se stejným `requestId`, až se doplní velikosti souborů.

Nové nepovinné pole zvýší verzi na 1.2 a stávající UI se nemění. Přejmenování, odebrání nebo změna významu znamená 2.0. Doplněný kód důvodu verzi nemění: UI se řídí poli `status`, `display` a `reason.message`. Verze jádra 1.2.3 takto přidala `VALIDITY_CHANGED`. Od verze 1.3.4 (samostatné jádro 1.2.4) čeká `checkFreshness()` na odpověď stránky a vrací stav, tvar stavu se nezměnil. Od verze 1.3.6 potvrdí výsledek po návratu do karty jen odpověď na dotaz položený po něm a modul nabízí `publicTab()`. Změny 1.1 jsou v [issue #20](https://github.com/irisKaX/AXO-02/issues/20), starší v [issue #17](https://github.com/irisKaX/AXO-02/issues/17) s dopadem na UI.
