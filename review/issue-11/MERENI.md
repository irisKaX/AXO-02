# Měření a opakování nezávislého review

[Závěr](README.md) · [Testovací případy](SCENARE.md) · [URL](URL.md)

Protokol z 29. 12. 2026. Posuzovaný commit `c1fea316dffa0db7fe0e2710366354822b87025b`, větev `claude/issue-11-visible-prices`. Shoda SHA byla ověřena při zahájení i v průběhu práce. Zdrojové kódy, oddělené pracovní kopie, historické verze exportované přes Git a čisté profily prohlížečů. Node 24.22.3, Python 3.12.14, JS Playwright 1.66.1, Python Playwright 1.62.0, Chromium 156.0.8078.79 a Google Chrome stable 159.0.8154.112 na Linuxu. Pro základní měření jsem použil nezměněný kód a původní očekávání testů.

## Sady kandidáta

| Kontrola | Výsledek nezávislého běhu |
|---|---|
| `npm run build` | 0, po sestavení žádný rozdíl proti commitu |
| `npm run check:analyzer` | **1**. Uvnitř prošlo 234/234 základních testů JS, 44/44 kontrol Collectoru, 119/119 dalších testů JS včetně 53 scénářů viditelných cen. Žádné přeskočené. Až závěrečný check.mjs selhal |
| `python -B tests/check.py --zip` | 44/44 včetně smluv o datech a A–F, shoda 9/9 souborů |
| `security.py`, `dom.py`, `prices.py`, `images.py`, `context.py`, `collector.py`, `live_guard.py`, `run.py` | Všechny samostatně kód 0. DOM 6, ceny 12, kontext 10, další skripty včetně negativních kontrol podle obsahu. Nové protipříklady z review v těchto sadách chybějí |
| `analyzer_snapshot.py --measure` | 0, syntetický vstup, tabulky 3/200/800, karty, velké obrázky, kontrola shody ve workeru |
| `tests/reference/run.mjs offline --base git:6b8489f --candidate .` | 76 případů, 111 tvrzení, bez chyby nástroje, 0 nových chyb, 0 ztrát, 2 opravy. Správně se nově rozhodla shoda 199 a rozdíl 249 u n4-per-month |
| `tests/reference/price-model.mjs` | 0. Při oddělené syntetické rekonstrukci z veřejných úryvků 61 správných z 80 a 19 zbytečných UNKNOWN. Výchozí Analyzer 1.0.2 v tomto modelu 73 opomenutých a 7 zbytečných UNKNOWN |
| `tests/reference/hbo.mjs` | Součást 119 testů, čtyři kombinace dvou šířek a dvou zápisů měny, 14/14 na každé a 56 izolovaných změn |
| `tests/hbo.py` a volitelné archivní vstupy dalších skriptů | Neprovedeno nad originálem. Vyžadují externí adresář s privátním archivem, který není součástí dodaného kandidáta |
| `tests/visible/report.mjs` | Přepočet archivu je bajtově shodný s RESULTS-110.md |
| Živé sady | `tests/live.py` kód 1, `tests/reference/run.mjs live` kód 2 s 30 chybami načtení, `isolated.mjs --all` kód 1 při první navigaci. Pět sad `tests/visible/run.mjs` kód 0 i při nedostupnosti všech 148 kombinací URL a šířky. Změny o 1 Kč na živém webu a reálné FAQ nezměřeny. [Adresy a stavy](URL.md) |
| `tests/native.py` a `tests/run.py --native` | V místním Chromiu vypršelo čekání na MV3 service worker. V samostatném testu níže fungovala explicitní instalace původního ZIPu v Google Chrome |
| `benchmark.py`, `compare.py`, `tests/reference/performance.mjs` | Všechny kód 0. Časy níže |

### Co přesně vrací check.mjs

[Skript](../../tests/reference/check.mjs#L11-L100) vyžaduje reprodukovat historickou základnu Collector 1.1.2 a Analyzer 1.0.2 z `5007156` a `0745cf2`. Naměřeno 32 správných, 15 falešných neshod a 21 falešných shod. S novým Analyzerem byly pro Collectory 1.1.2, 1.1.3, 1.1.4 i 1.1.6 výsledky konzistentní. Z 60 rozhodnutelných tvrzení bylo 56 správných a čtyři UNKNOWN. Dalších 51 UNKNOWN bylo podle reference oprávněných. V této sadě 0 falešných rozhodnutí, chybějících ID nebo duplicit. Čtyři dřívější rozhodnutí přesunul první krok historické matice mezi ztráty. To stačí pro `process.exitCode=1`. Změna check.mjs proti verzi 1.0.4 pouze doplňuje výpis příčiny.

| Statické ID | Reference | Analyzer 1.1.0 |
|---|---|---|
| control-campaign.kanaly | Shoda | UNKNOWN / UNSETTLED_COUNTER |
| control-campaign-changed.kanaly | Rozdíl | UNKNOWN / UNSETTLED_COUNTER |
| n1-finished-counter.kanaly | Shoda | UNKNOWN / UNSETTLED_COUNTER |
| n1-finished-counter-changed.kanaly | Rozdíl | UNKNOWN / UNSETTLED_COUNTER |

Na těchto čtyřech vstupech není během sběru vidět žádný pohyb ani značka konce. Odmítnutí jistého výroku je z omezeného vstupu pochopitelné. Původní kritérium zůstává nesplněné. Oproti bezprostřednímu předchůdci 1.0.4 jsou tyto čtyři ztráty starší. Pouhé přepsání očekávání nebo vynechání kontroly by znehodnotilo referenci.

## Počítadla

Zvlášť jsem spustil [pět dynamických testů](../../tests/visible/regression.mjs#L459-L508). Při běžném spuštění prošly v obou prohlížečích. Tabulka udává verdikt nad kanály, takže správný FAIL u změněných dat je úspěšný test.

| Animovaný případ | Chromium 156 | Chrome 159 | Nový izolovaný kontext při každém čtení |
|---|---|---|---|
| n1-finished-counter | PASS | PASS | UNKNOWN |
| n1-finished-counter-changed | FAIL | FAIL | UNKNOWN |
| control-campaign | PASS | PASS | UNKNOWN |
| control-campaign-changed | FAIL | FAIL | UNKNOWN |
| Skutečná nula proti 110 a proti 0 | FAIL a PASS | FAIL a PASS | První kontrola UNKNOWN, test se zastaví |
| Úspěšnost testů | 5/5 | 5/5 | 0/5 |

**Řízené ověření rozdílu.** [Pomocná funkce](../../tests/reference/lib/browser.mjs#L78-L101) mezi čteními uzavírá relaci CDP, ale vytváří svět se stejným `worldName`. V obou prohlížečích kontrolní počítadlo na globalThis zaznamenalo 1 → 2 → 3. Samotné odpojení CDP tedy historii nesmazalo. Se stálou relací shodný výsledek. V kopii testovacího ovladače mimo kandidáta jsem změnil pouze jméno světa na unikátní pro každý odběr. Všechny testy pak selhaly. Obnovení stálého názvu ve stejném ovladači opět 5/5. DOM, očekávání i produkt zůstaly stejné.

Příčinou tohoto reprodukovaného rozdílu je životnost pozorovatele v `globalThis[Symbol.for("axo.collector.1.1.counters")]`. Nový svět ztratí historii změn. Bez záznamu kontextů z cizího běhu nelze tvrdit, že právě tak vznikl každý dřívější odlišný výsledek. V běžných spuštěních jsem náhodné kolísání těchto pěti testů nepozoroval.

**Kontroly navíc v obou prohlížečích**

- První odečet, 20 snímků animace do 110, čtení bezprostředně po změně, potom 45 vykreslovacích snímků klidu. Výsledek UNKNOWN → UNKNOWN → PASS. První sběr až po dokončení animace i výměna uzlu za klon zůstaly UNKNOWN.
- Na 64. sledovaném prvku je konec rozpoznán, na 65. již chybí historie. Čítač registrací je celoživotní pro daný pozorovací kontext. Při překročení limitu by měla být v reportu diagnostika.
- Po 20 snímcích do 58, 45 snímcích pauzy a poté pokračování do 110 vznikl předčasný FAIL a následný PASS. Po 20 přepisech stejné hodnoty bez změny čísla a 45 snímcích klidu vznikl PASS. Počet mutací není spolehlivý důkaz dokončení.
- Stejný průběh s pauzou jsem vyzkoušel přes skutečný service worker ZIPu. V obou snímcích při 58 i 110 již byl příznak settled. Při jejich předání samostatnému jádru vyšly VALUE_MISMATCH a VALUE_MATCH.

## Google Chrome a instalační soubor

`AXO-1.1.6.zip` má SHA-256 `cbecc9307b27b40b28dedab8b1d723bfa8c15a08d0fa13a54f0905ef14494086`. Nezávislé sestavení přes `tests/package.py` v další dočasné kopii bylo shodné po bajtech. Manifest V3, oprávnění activeTab a scripting, volitelné hostitelské přístupy HTTP a HTTPS pouze pro www.o2.cz. Kontrola verzí a obsahu 9/9.

Použil jsem původní archiv rozbalený do dočasného adresáře, oficiální Google Chrome stable v bezhlavém režimu, nový profil, `Extensions.loadUnpacked`, `Extensions.triggerAction` na ID karty a skutečný service worker. Pro kontrolu obsahu jsem nechal stránku obsloužit lokálními HTML pod testovací cestou na hostiteli O₂. Ověřil jsem stav Hotovo, lokální test panelu ze sady run.py, metadata, strukturovaná data, nadpisy, odkazy, obrázky, přechod na další dokument a opakovaný sběr. Změnil jsem pouze vnější způsob spuštění prohlížeče v testovacím ovladači. Desktop 1260 px vrátil viditelných 317 a skrytých 285, mobilní šířka 390 px přesně naopak. Samostatně jsem potvrdil únik P0, spojení cen a předčasné settled.

Tento postup ověřil balíček a akci rozšíření. Ruční kliknutí, dialog oprávnění a živý web zůstávají neověřené. [Panel](../../extension/ui.js#L226-L240) volá vlastní původní analyze.js. Ověření Analyzeru 1.1.0 probíhá přes [samostatný vstup](../../src/analyzer/index.js), případně nad skutečným výstupem ZIPu.

## Výkon

Samostatné běhy bez souběžných zátěžových testů. Hodnoty jsou medián / p95 v milisekundách. Při porovnávání verzí je důležitý párový výsledek ve stejném prostředí. Absolutní časy nejsou přenositelné na uživatelský počítač.

| Collector, 20 měřených opakování po zahřátí, střídání pořadí | 1.1.5 | 1.1.6 |
|---|---:|---:|
| Tabulka 900 řádků, 1 800 cen | 637,5 / 761,2 | 670,9 / 856,1 |
| 1 000 karet, 2 000 cen | 807,5 / 1 009,6 | 863,2 / 1 010,5 |
| 2 000 rozsahů v odstavci | 693,3 / 802,7 | 662,3 / 780,6 |
| 500 rozsahů přes více značek | 254,8 / 353,5 | 258,9 / 533,2 |
| Totéž samostatně, série 2 | 224,2 / 288,2 | 218,9 / 338,2 |
| Totéž samostatně, série 3 | 234,6 / 287,2 | 240,2 / 299,0 |

Kontrolované počty a vazby v compare.py souhlasily u všech měření. Karty mají medián o 6,9 % vyšší, p95 prakticky stejný. U rozdělených rozsahů je p95 ve všech třech sériích vyšší, velikost rozdílu výrazně kolísala. Z těchto dat nelze vyvozovat stálé 50% zpomalení. V samostatném benchmark.py s jednou cenou a obrázkem na kartu měl Collector 1.1.6 na 1 000 kartách medián 952 ms a snímek 5 468 661 bajtů. Zde se testuje i velikost proti 1.1.0, takže tato čísla nejsou přímo srovnatelná s předchozí tabulkou.

| Analyzer a stejný vstup v každé dvojici, 3 série po 20 měřeních | Starší verze | 1.1.0 |
|---|---|---|
| 200 řádků, 1.0.2 a 1.1.0 nad Collectorem 1.1.2 | 50,83 / 81,21 · 46,20 / 83,69 · 50,07 / 79,61 | 56,93 / 78,91 · 53,31 / 67,81 · 49,50 / 63,60 |
| 800 řádků, stejné verze | 171,96 / 215,27 · 159,80 / 217,79 · 163,21 / 225,56 | 188,73 / 224,21 · 167,28 / 211,63 · 178,89 / 280,97 |
| 200 řádků, 1.0.4 a 1.1.0 nad Collectorem 1.1.5 | 45,95 / 124,80 · 44,80 / 59,61 · 38,41 / 65,80 | 49,10 / 70,40 · 44,39 / 57,46 · 40,09 / 66,60 |
| 800 řádků, stejné verze | 192,06 / 240,41 · 194,19 / 297,81 · 169,40 / 364,57 | 175,12 / 236,73 · 172,99 / 261,08 · 175,56 / 335,19 |

Původní [performance.mjs](../../tests/reference/performance.mjs) porovnává proti 1.0.2. V oddělené kopii jsem nahradil jen oba historické vstupy commitem `6b8489f`. Všechny běhy zachovaly požadované počty potvrzených nabídek. Na 800 řádcích je proti 1.0.2 medián vyšší ve všech třech sériích. Proti 1.0.4 se soustavné zpomalení nepotvrdilo. Samostatná měření obou nových modulů v analyzer_snapshot.py měla pro analýzu 800 řádků medián 206,89, p95 305,42 ms a velikost reportu 16 064 803 bajtů.

**Riziko při vyšším počtu nabídek.** [withoutAmount](../../src/analyzer/visible.js#L389-L400) znovu prochází celý seznam pro každou přiřazenou položku s režimem. [columnOf](../../src/analyzer/visible.js#L643-L650) jej filtruje po tabulkách, pro každou cenu se znovu filtrují i FAQ. Izolovaně jsem měřil jen observePrices nad snímkem se samostatnou sazbou na každé kartě, tři zahřátí a dvanáct měření. Mediány pro 250 / 500 / 1 000 / 2 000 karet byly 11,27 / 23,44 / 47,88 / 128,80 ms. Při všech velikostech zůstaly přiřazené všechny ceny. Doporučuji připravit indexy podle karty, tabulky a normalizovaného názvu s režimem a znovu měřit celé zpracování včetně přenosu. Naměřený růst sám o sobě nedokazuje přesnou časovou složitost.

## Minimální reprodukce

Při opakování použít úplnou historii uvedeného commitu, závislosti projektu i tests/reference a nastavit AXO_CHROMIUM na skutečnou cestu k prohlížeči. Základní posloupnost pro oddělenou testovací kopii je následující.

```sh
npm run build
npm run check:analyzer
# I po očekávaném kódu 1 provést zbývající kontroly.
python -B tests/check.py --zip
node tests/reference/run.mjs offline --base git:6b8489f --candidate .
node --test --test-name-pattern='the counter of|an animation that ends' tests/visible/regression.mjs
node tests/reference/price-model.mjs
python -B tests/analyzer_snapshot.py --measure
python -B tests/benchmark.py
python -B tests/compare.py
node tests/reference/performance.mjs
```

Následující samostatnou ukázku lze spustit v kořeni pomocí Node v režimu ES module. Veškeré HTML je lokální. Znakový řetězec je výhradně umělá značka pro test redakce. Ukázka nic neposílá na O₂, neukládá snímky a vypisuje pouze přítomnost testovací značky, částky a stav porovnání.

```js
import { launch, openFixture, collect } from "./tests/reference/lib/browser.mjs";
import { loadAnalyzer, loadCollector, analyzeSnapshot } from "./tests/reference/lib/candidate.mjs";
const b = await launch(), a = await loadAnalyzer("."), c = await loadCollector(".");
const box = (value, label="samostatně") =>
  `<div class="d3-tariff__price-comparison__box"><strong>${value}</strong><div class="d3-text"><p>${label}</p></div></div>`;
const card = boxes => `<div class="d3-tariff"><h3>Jantar</h3><div class="d3-tariff__price-container"><div class="d3-tariff__price-comparison">${boxes}</div></div></div>`;
const faq = s => `<div class="d3-faq"><div class="d3-faq__question"><button aria-controls="a" aria-expanded="false">Kolik stojí tarify?</button><div id="a" hidden><p>Jantar – ${s}</p></div></div></div>`;
const data = (price, settings={}) => '<script type="application/ld+json">'+ JSON.stringify({
  "@context":"https://schema.org", "@type":"ProductGroup", name:"Video",
  hasVariant:[{"@type":"Product", name:"Video Jantar", offers:[{
    "@type":"Offer", name:"Video Jantar – běžná cena na měsíc",
    price:String(price), priceCurrency:"CZK", ...settings
  }]}]
}) + '</script>';
const mon = card(box("317 Kč / měsíc"));
const marker = "xylomer";
const cases = {
  control: [mon,data(317)],
  secret: [mon+"<p>Heslo je Tajny"+marker+"</p>"],
  strike: [card(box("<s>530</s> <span>317</span> Kč"))],
  annual: [mon+faq("317 Kč / rok")],
  annualDiff: [mon+faq("3804 Kč / rok")],
  usage: [card(box("317 Kč / GB")),data(317)],
  future: [mon,data(390,{validFrom:"2027-02-01"})],
  expired: [mon,data(390,{validThrough:"2025-02-01"})],
  label: [card(box("317 Kč")+box("399 Kč","od 1. 2. 2027"))+faq("317 Kč měsíčně")],
  inline: [card(box("317 Kč první 3 měsíce, poté 490 Kč měsíčně"))],
  split: [card(box("317 Kč první 3 měsíce<br>poté 490 Kč měsíčně"))]
};
try {
  for (const view of ["desktop","mobile"]) {
    for (const [id,[body,sd=""]] of Object.entries(cases)) {
      const html = `<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>Video</title>${sd}</head><body><main><h1>Video</h1>${body}</main></body></html>`;
      const o = await openFixture(b,view,html,"/osobni/overeni");
      const s = await collect(o.page,c.script);
      s.time = "2026-12-29T11:00:00Z";
      const r = analyzeSnapshot(a,s);
      console.log(view,id,JSON.stringify(s).includes(marker),
        JSON.stringify(r.visiblePrices.map(x=>[x.amount,x.status,x.role,x.current,
          x.comparisons.filter(y=>y.field==="price").map(y=>[y.source,y.status,y.declared])])));
      await o.context.close();
    }
  }
} finally { await b.close(); }
```

Ve dvou šířkách jsem spustil i tuto přesnou ukázku z dokumentace. Všech 11 dvojic mělo stejný výstup včetně popsaných vad.

**Kontrakt.** Pro poruchový test na kopii snímku control jsem ceně nastavil `table={row:"Jiný výrobek",column:"cena",rowId:"bad-row",columnId:"bad-column",tableId:"bad-table"}`. Samostatně jsem zrušil vazby na kartu a vložil `offer.block={name:"Cizí výrobek",id:"bad-card",headingId:"bad-heading"}`. Výsledkem je v obou případech READ s neověřenou identitou. Samostatná záměna `visibility.rect=[]` skryla položku z viditelných cen a ponechala PASS v porovnání. Jako kontrola chybějících ID posloužilo vyprázdnění priceSources při ponechaných priceRefs. Adaptér správně zachytil poškození.

**Kontrola hodnotitele.** Funkci evaluate z tests/visible/evaluate.mjs předat jednu očekávanou položku s částkou 317 CZK, rolí current, typem table, produktem Jantar 100 GB a variantou bez DPH. Nabídnout jediný výstup s částkou 317 CZK, rolí current, typem card, produktem Jantar, variantou s DPH, mode null, current false, from true, status READ a structured jako prázdné pole. Vrací outcome read. Neprokazuje to chybu u konkrétního historického řádku, ale prokazuje to slabinu hodnotitele.
