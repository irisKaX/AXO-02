# Průzkumník pro o2.cz: doporučené řešení

Příprava k [issue #24](https://github.com/irisKaX/AXO-02/issues/24), stav k 31. 12. 2026. Jde o analýzu a návrh, nic z toho není implementované. Inventura ostatních částí je v [INVENTURA.md](INVENTURA.md).

## Závěr

**Doporučuji jednu cestu: AXO si bez přihlášení přečte veřejné HTML známých stránek o2.cz, uloží si z něj místní index a hledá v něm.** Stejný index obslouží fráze i assety. Hledání pak nezávisí na aktivní kartě ani na přihlášení.

- **Zdroj obsahu existuje.** Všech 11 funkčních stránek ve vzorku vrátilo celé HTML bez přihlášení a bez přesměrování.
- **ID assetů v něm jsou.** Obrázek na o2.cz má v adrese číslo ve tvaru `/-a123456?field=data`. Na třech porovnaných stránkách obsahovalo HTML stejná ID jako obrázky na vykreslené stránce.
- **Dvě věci zatím doložené nejsou:** jestli stejné čtení projde i v Chromu Iris, kde 15. 12. selhalo, a jestli číslo v adrese obrázku je totéž ID, které editor vidí v CMS.

Obojí ověří [dva krátké testy](#nejmenší-další-ověření). Do té doby má smysl připravovat vzhled a data, ne sběr.

## Co se změnilo od 15. prosince

Tehdy v Chromu Iris všech 40 stránek selhalo. Web každý dotaz přesměroval na přihlašovací bránu ([diagnostika v #47](https://github.com/irisKaX/AXO-App/issues/47#issuecomment-7736916906)). Práce na zdroji se proto zastavila.

| Zjištění | 15. 12., Chrome Iris | 31. 12., cloudové prostředí |
|---|---|---|
| Čtení `/osobni/oneplay` z rozšíření bez cookies | přesměrování na přihlášení, chyba | HTTP 200, asi 362 000 znaků, bez přesměrování |
| Totéž s cookies po běžné návštěvě | chyba | HTTP 200 |
| Prohlížeč | běžný Chrome | Chromium 159 bez okna i s oknem |

**Proč se výsledky liší, nevím.** Mohl se změnit web, například `robots.txt` má datum 17. 12. Stejně dobře může rozhodovat síť nebo nastavení prohlížeče. Úspěch z cloudu proto nedokazuje, že to půjde u Iris.

Změnil se i seznam adres. [Studie #77](https://github.com/irisKaX/AXO-App/issues/77#issuecomment-7735118983) mapu webu pro Oneplay nenašla. Dnes jich sitemapy obsahují 23 v sekci `/osobni/oneplay`.

## Seznam adres, otevřená karta a obsah webu

| Podklad | Co umí | Co neumí |
|---|---|---|
| **Seznam URL** (sitemapy) | Říct, které stránky existují | Najít frázi ani asset. Obsah v něm není. |
| **Jedna otevřená karta** (Sken) | Přesně popsat jednu stránku, i po rozbalení a po skriptech | Říct cokoli o jiných stránkách. Může obsahovat údaje přihlášeného uživatele. |
| **Index obsahu** (doporučeno) | Najít frázi i asset napříč všemi přečtenými stránkami | Ručit za stránky, které nepřečetl nebo o nich neví |

Sitemapy dnes dávají **1 940 různých adres**, z toho 701 místních stránek internetu a 139 prodejen. Datum změny uvádí jen sekce podpory. Jedenáct stránek vzorku navíc odkazovalo na 25 adres, které v sitemapách nejsou. Část z nich jsou soubory a objednávky, část skutečné stránky, třeba `/osobni/vanoce`. Seznam proto musí vznikat ze sitemap **a** z odkazů na přečtených stránkách.

## Porovnání možností

| Možnost | Pokrytí | Aktuálnost | Rychlost | Přístupy | Údržba |
|---|---|---|---|---|---|
| **1. Veřejné HTML → místní index** (doporučeno) | Sitemapy a odkazy z přečtených stránek | Podle posledního čtení, obnova na vyžádání | Prioritní sekce asi 6 min, vše asi 40 min. Hledání pod 1–2 s. | Trvalý přístup rozšíření jen k `www.o2.cz` | Nízká, většina logiky existuje |
| **2. Sdílený index z plánované úlohy** (záloha) | Stejné | Pravidelně, bez zapnutého Chromu | Pro editora jen stažení | Souhlas O₂ a místo pro index | Střední, úlohu musí někdo hlídat |
| **3. Export z CMS** | Nejlepší, včetně skutečných ID | Podle exportu | Rychlé | Neveřejný přístup | Závisí na O₂ |
| **4. Otevírání stránek v kartách na pozadí** | Jako 1 | Jako 1 | Odhad z #47: 40–110 min na 800 stránek | Relace prohlížeče | Vysoká. Hrozí čtení obsahu přihlášeného uživatele. |
| **5. Vyhledávač nebo Search Console** | Jen co vyhledávač zařadil | Neznámá | Rychlé | Cizí služba | Nízká, ale přesnou shodu ani ID assetu nezaručí |

Časy u první možnosti jsou **odhad**: stránky se stahovaly průměrně 2,6 s, počítám dvě současně. Prioritní sekce znamenají asi 280 adres Oneplay, volání a internetu bez místních stránek. Celý web by znamenal zhruba 150 MB stažených dat a 60 MB v indexu. Hledání ve 840 uložených stránkách trvalo 0,45 s, změřeno na zopakovaném vzorku.

**Proč první možnost.** Nepotřebuje žádnou službu navíc, data zůstanou v prohlížeči a zásadu čtení bez přihlášení, kterou [Iris určila v #47](https://github.com/irisKaX/AXO-App/issues/47#issuecomment-7736966202), dodržuje sama od sebe. `robots.txt` běžné stránky číst dovoluje.

**Proč druhá jako záloha.** Pokud čtení v Chromu Iris znovu narazí na přihlášení, stejný index může vznikat mimo její prohlížeč. Pro uživatele se nezmění nic, jen původ dat. Index má proto od začátku nést údaj, kdo a kdy ho vytvořil.

## Fráze

### Pravidla

1. Slova musí stát za sebou, ve stejném pořadí a stejném tvaru, včetně diakritiky.
2. Hledají se celá slova. „7 dní“ nenajde „17 dní“.
3. Nerozlišují se velká a malá písmena, pevné mezery, zalomení řádku a zápis O₂ / O2.
4. Fráze smí pokračovat přes tučné písmo nebo odkaz. **Nesmí** se složit ze dvou odstavců, položek seznamu nebo nadpisu a textu.
5. Základem je obsah stránky. Shody v menu a patičce, v metadatech, alternativních textech a strukturovaných datech se ukážou zvlášť a do hlavního počtu nevstupují.

| Text na stránce | Dotaz | Výsledek |
|---|---|---|
| Chance liga na Oneplay začíná dnes | Chance liga na Oneplay | shoda |
| Chance liga živě na Oneplay | Chance liga na Oneplay | ne, slovo navíc |
| Sledujte Chance ligu na Oneplay | Chance liga na Oneplay | ne, jiný tvar |
| Vyzkoušejte 7 dní na zkoušku | 7 dní na zkoušku | shoda |
| Vyzkoušejte na 7 dní zdarma | 7 dní na zkoušku | ne, jiná fráze |
| 17 dní na zkoušku | 7 dní na zkoušku | ne, jiné číslo |

### Co staré hledání zvládá a co ne

Spustil jsem [původní funkci](https://github.com/irisKaX/AXO-App/blob/405c55f9f39af50af50a3731a2c294e47487df74/src/tools/search/siteSearch.ts) na vlastních ukázkách, s volbou celých slov:

- **Funguje:** všechny tři příklady s Chance ligou, pevné mezery, tučné písmo uprostřed fráze, sbalené odpovědi, celá slova.
- **Falešná shoda:** „Chance liga“ v jednom bloku a „na Oneplay“ v dalším spojí a ohlásí nález. Příčina je v [ukládání textu](https://github.com/irisKaX/AXO-App/blob/405c55f9f39af50af50a3731a2c294e47487df74/src/core/collector/html.ts), které hranice bloků zahodí. Na vzorku skutečných stránek se to u šesti frází neprojevilo.
- **Diakritika:** ve výchozím stavu najde i „zkousku“. To odporuje pravidlu stejného tvaru.
- **Počítání:** jedna věta v nadpisu, titulku, popisu, alternativním textu a strukturovaných datech dá pět výskytů.

Poslední bod je na skutečném webu velmi vidět:

| Dotaz na 11 stránkách | Stránky s frází v obsahu | Výskyty v obsahu | Výskyty v menu a patičce |
|---|---|---|---|
| Chance liga | 3 | 15 | 24 |
| Chance liga na Oneplay | 1 | 1 | 0 |
| 7 dní na zkoušku | 0 | 0 | 0 |
| na 7 dní | 5 | 6 | 0 |

„Chance liga“ je v menu na všech stránkách. Bez oddělení menu by každá stránka webu byla výsledkem.

## Assety

### Kdy je ID doložené

| Zdroj na stránce | Co číslo znamená | Hledat jako asset |
|---|---|---|
| `src`, `srcset`, `source` nebo `poster` s cestou `/-a123456?field=…` | ID objektu, ze kterého se soubor načítá | **ano** |
| `/-e12345?field=image` | Jiná řada ID, ve vzorku loga TV kanálů | ano, ale vždy s písmenem |
| `_linka=a1234567` ve stejné adrese | Význam nepotvrzený | **ne** |
| `id="m-…-a123456"`, `tariff-a…` | ID sekce nebo komponenty | ne, ukázat jako komponentu |
| `data-tracking-button-id` | ID tlačítka nebo banneru | ne, ukázat jako komponentu |
| Název souboru, celá URL obrázku | Není ID | ne |

### Kde hrozí falešná shoda

- **Parametr `_linka`** měly na vzorku skoro všechny adresy obrázků a jeho číslo bylo vždy jiné než ID v cestě. Prosté hledání čísla v HTML by proto často našlo něco jiného.
- **Stejné číslo může mít obrázek i komponenta.** Na 12 stažených dokumentech to platilo pro 88 z 397 obrazových ID řady `a`. Typicky jde o banner v menu, jehož odkaz nese totéž číslo. Výsledek musí říct, v jaké roli číslo našel.
- **Písmeno rozhoduje.** `a20752` a `e20752` jsou různé věci. Zadá-li editor jen číslice, AXO hledá řadu `a` a nabídne druhou, pokud v ní shoda je.
- **Jeden obrázek má víc adres**, pro běžný displej, jemný displej a mobil. Jedno místo na stránce se počítá jednou. Když mobilní varianta používá jiné ID, je to samostatný asset na stejném místě.

### Co na vzorku vyšlo

Na 11 stránkách bylo 442 různých ID. Z toho **299 použitých jen jednou na jediné stránce** a 37 jen v menu nebo patičce. Jediný výskyt je tedy běžný a hledání ho musí ukázat.

HTML odpovídalo vykreslené stránce na `/osobni/oneplay` (123 ze 123 ID), `/osobni/internet` (58 z 58) a `/osobni/volani/mobilni-tarify` (73 ze 73). Navíc měly dvě z nich jeden obrázek na pozadí ze souboru se styly. Takové assety HTML neobsahuje a AXO to musí uvést jako mez pokrytí.

Staré AXO umí ID [přečíst z adresy](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/src/core/domains/o2.ts) a [evidovat výskyty po stránkách](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/src/core/data/assets.ts), ale jen z otevřené karty. Řadu `e` nezná. **Čtení assetů z HTML pro celý web chybí a je potřeba ho vytvořit.**

U stránek, tlačítek a sekcí shodu s CMS [dřívější porovnání doložilo](https://github.com/irisKaX/AXO-App/issues/30#issuecomment-7590863818). Výslovný doklad pro obrázky jsem nenašel.

## Výsledky a důvěryhodnost

Jednotkou výsledku je **různá URL**. Dva výskyty na stránce A a jeden na B znamenají „2 stránky, 3 výskyty“. Přesměrované adresy a varianty jen s měřicími parametry se sloučí do cílové stránky.

### Čtyři situace, které se nesmějí zaměnit

| Situace | Kdy nastane | Co editor čte |
|---|---|---|
| Žádná shoda | Všechny známé stránky přečtené a aktuální | „Nenalezeno na 280 prohledaných stránkách.“ |
| Neprohledané stránky | Část ještě nemá obsah | „Nenalezeno na 212 z 280 stránek. 68 zatím neprohledaných.“ |
| Nedostupný zdroj | Web neodpověděl nebo chtěl přihlášení | „12 stránek se nepodařilo načíst“ a důvod |
| Zastaralá data | Poslední obnova selhala nebo je starší než zvolená hranice | „Obsah ze 14. 12., novější načtení selhalo“ |

**AXO nikdy netvrdí „na webu to není“.** Tvrdí jen „není to v obsahu, který jsem přečetl“. Vždy uvede počet známých, přečtených a nedostupných stránek a stáří nejstarších dat.

Odpověď s jiným stavem než 200 se do indexu nepočítá. Dvě ze 40 adres [schválených v #77](https://github.com/irisKaX/AXO-App/issues/77#issuecomment-7735442962) dnes vracejí 404 a chybová stránka má plné menu i patičku, takže by dávala falešné nálezy.

Základ těchto stavů existuje ve [freshness.ts](https://github.com/irisKaX/AXO-App/blob/405c55f9f39af50af50a3731a2c294e47487df74/src/core/collector/freshness.ts). Kód je v [PR #152](https://github.com/irisKaX/AXO-App/pull/152), který po opravách čeká na převzetí.

### Vzor výsledku: fráze

> **Modelový příklad.** Adresy, počty i časy jsou smyšlené.

```json
{
  "example": true,
  "query": { "type": "phrase", "text": "7 dní na zkoušku" },
  "summary": { "pages": 2, "occurrences": 3 },
  "coverage": {
    "known": 280, "searched": 268, "pending": 4, "unavailable": 8, "stale": 5,
    "oldestReadAt": "2027-01-11T08:02:00Z", "newestReadAt": "2027-01-12T08:09:00Z",
    "origin": "local-index"
  },
  "searchedAt": "2027-01-12T09:15:00Z",
  "pages": [
    {
      "url": "https://www.o2.cz/priklad/a", "title": "Stránka A",
      "readAt": "2027-01-12T08:04:00Z", "freshness": "current", "count": 2,
      "occurrences": [
        { "area": "content", "section": "Vyzkoušejte si službu",
          "before": "Službu máte ", "match": "7 dní na zkoušku", "after": " bez závazku." },
        { "area": "content", "section": "Časté dotazy",
          "before": "Jak funguje ", "match": "7 dní na zkoušku", "after": "?" }
      ],
      "elsewhere": { "layout": 0, "metadata": 1, "alt": 0, "structuredData": 0 }
    },
    {
      "url": "https://www.o2.cz/priklad/b", "title": "Stránka B",
      "readAt": "2027-01-11T08:02:00Z", "freshness": "stale", "count": 1,
      "occurrences": [
        { "area": "content", "section": "Úvod",
          "before": "Nabízíme ", "match": "7 dní na zkoušku", "after": "." }
      ],
      "elsewhere": { "layout": 0, "metadata": 0, "alt": 0, "structuredData": 0 }
    }
  ]
}
```

### Vzor výsledku: asset

> **Modelový příklad.** ID, adresy i časy jsou smyšlené.

```json
{
  "example": true,
  "query": { "type": "asset", "id": "a900001" },
  "summary": { "pages": 2, "occurrences": 3 },
  "coverage": {
    "known": 280, "searched": 268, "pending": 4, "unavailable": 8, "stale": 5,
    "oldestReadAt": "2027-01-11T08:02:00Z", "newestReadAt": "2027-01-12T08:09:00Z",
    "origin": "local-index", "notChecked": ["css-backgrounds"]
  },
  "searchedAt": "2027-01-12T09:16:00Z",
  "alsoFoundAs": [{ "role": "component", "pages": 1 }],
  "pages": [
    {
      "url": "https://www.o2.cz/priklad/a", "title": "Stránka A",
      "readAt": "2027-01-12T08:04:00Z", "freshness": "current", "count": 2,
      "occurrences": [
        { "area": "content", "section": "Úvod", "alt": "Ukázkový obrázek",
          "evidence": { "element": "img", "attribute": "src", "path": "/osobni/-a900001", "field": "data" } },
        { "area": "content", "section": "Nabídka", "alt": "",
          "evidence": { "element": "source", "attribute": "srcset", "path": "/osobni/-a900001", "field": "data2x" } }
      ]
    },
    {
      "url": "https://www.o2.cz/priklad/b", "title": "Stránka B",
      "readAt": "2027-01-12T08:05:00Z", "freshness": "current", "count": 1,
      "occurrences": [
        { "area": "layout", "section": "Menu", "alt": "Ukázkový obrázek",
          "evidence": { "element": "img", "attribute": "src", "path": "/osobni/-a900001", "field": "data" } }
      ]
    }
  ]
}
```

U assetu se menu a patička do počtu započítají, protože i tam se soubor opravdu používá. Umístění je u každého výskytu vidět.

### Data pro jednotlivé stavy

| Stav | Co UI dostane | Co editor může udělat |
|---|---|---|
| Před hledáním | Pokrytí a stáří indexu, typ hledání | Zadat dotaz, obnovit data |
| Index je prázdný | Počet známých adres, odhad doby čtení | Spustit první čtení |
| Při čtení stránek | Hotovo z celku, chyby, právě čtená adresa | Zastavit. Přečtené zůstane a lze v něm hledat. |
| Při hledání | Dotaz a prohledaný rozsah | Nic, trvá nejvýš vteřiny |
| Nalezené shody | Souhrn, seznam stránek, pokrytí | Filtrovat podle části adresy, exportovat CSV |
| Detail stránky | Všechny výskyty s kontextem a důkazem, čas čtení | Otevřít stránku, zkopírovat URL, spustit Sken |
| Bez výsledků | Dotaz, prohledaný rozsah, případná shoda jinde (menu, komponenta) | Upravit dotaz |
| Neúplné pokrytí | Totéž co výsledek a počty neprohledaných a nedostupných s důvody | Dočíst zbytek |
| Chyba | Důvod: chybí přístup, web vyžaduje přihlášení, web neodpovídá, chyba úložiště | Udělit přístup, zkusit znovu. Starší data zůstanou označená. |

Neplatný vstup, například název souboru v hledání assetů, má vlastní hlášku. Nesmí vypadat jako „nenalezeno“.

## Co převzít a co vytvořit

| Část | Rozhodnutí | Zdroj |
|---|---|---|
| Šetrné čtení webu: 2 stránky najednou, rozestup 0,6 s, `robots.txt`, bez cookies | převzít | [sitePages.js](https://github.com/irisKaX/AXO-App/blob/454e8bd9baf14cd6d3d144382814c9aa05b48e21/extension/sitePages.js) |
| Rozpoznání přesměrování a zastavení při opakovaném selhání | převzít po kontrole | [PR #80](https://github.com/irisKaX/AXO-App/pull/80) na `6b2a62a`, nesloučený |
| Sitemapy a kontrola veřejných adres | převzít | [siteSearch.ts](https://github.com/irisKaX/AXO-App/blob/405c55f9f39af50af50a3731a2c294e47487df74/src/tools/search/siteSearch.ts) |
| Převod HTML na text | upravit: zachovat hranice bloků | [html.ts](https://github.com/irisKaX/AXO-App/blob/405c55f9f39af50af50a3731a2c294e47487df74/src/core/collector/html.ts) |
| Hledání fráze | upravit: diakritika, jen celá slova, oddělené oblasti | siteSearch.ts |
| Stáří a pokus o obnovu | převzít po přijetí PR #152 | freshness.ts |
| Fronta čtení | vytvořit mimo obrazovku. Dnes žije v [Search.tsx](https://github.com/irisKaX/AXO-App/blob/405c55f9f39af50af50a3731a2c294e47487df74/src/tools/search/Search.tsx) a váže se na otevřené Hledání. | – |
| Adresy z odkazů na stránkách | vytvořit, jen veřejné stránky, bez objednávek a souborů | – |
| Assety z HTML | vytvořit | pravidla z o2.ts |
| Obrazovka v prototypu 27 | jen vzhled. Dnes filtruje šest ukázkových stránek a assety hledá podle názvu souboru, ne podle ID. | [prototyp 27](https://iriskax.github.io/AXO-02/prototypes/AXO-prototyp-27.html) |

Čtečka cen a Page Inspector zůstávají oddělené. Průzkumník používá vlastní lehký převod HTML, takže na přejímce jádra v #23 **nezávisí**. Přechod z výsledku do Skenu na ní závisí.

## Nejmenší další ověření

### Test 1: přečte Chrome Iris veřejnou stránku?

Asi dvě minuty, bez instalace. Potřebuje staré AXO s povoleným přístupem k `www.o2.cz`.

1. Otevřete `chrome://extensions`, zapněte režim pro vývojáře a u AXO klikněte na **service worker**.
2. Do záložky Console vložte:

   ```js
   fetch('https://www.o2.cz/osobni/oneplay', { credentials: 'omit' })
     .then(async r => console.log('OK', r.status, r.url.split('?')[0], (await r.text()).length))
     .catch(e => console.log('CHYBA', e.message))
   ```

3. Zkopírujte vypsaný řádek do #24 a připište, na jaké síti jste byla. Pokud vyjde `CHYBA`, zkuste to ještě jednou přes jiné připojení, třeba hotspot v mobilu.

| Výsledek | Co to znamená |
|---|---|
| `OK 200`, adresa `/osobni/oneplay`, délka kolem 360 000 | Doporučená cesta je průchozí. Další krok je zkušební čtení asi 40 stránek. |
| `CHYBA` jen na jedné síti | Rozhoduje síť. Index lze číst z jiné sítě nebo přejít na zálohu. |
| `CHYBA` všude | Přejít na sdílený index, nebo požádat webový tým O₂, aby veřejné stránky nepřesměrovával. |

### Test 2: je číslo v adrese totéž ID jako v CMS?

Vyberte tři obrázky, u kterých ID z CMS znáte. Na veřejné stránce na každý klikněte pravým tlačítkem, zvolte **Kopírovat adresu obrázku** a porovnejte číslo za `-a`. Do issue stačí napsat „3 ze 3 sedí“, samotná ID ani snímky CMS nevkládejte.

Pokud čísla sedět nebudou, hledání frází se nemění a u assetů bude potřeba převodní seznam z CMS.

## Omezení této analýzy

- Vzorek má 13 adres: 11 funkčních a dvě s chybou 404. ID assetů jsem počítal i v jedné z chybových stránek, kde je to uvedeno jako 12 dokumentů. Pochází z Oneplay, volání a internetu. Podpora, firmy a prodejny ověřené nejsou.
- Počty se týkají HTML, jak ho web poslal. Text skrytý jen stylem v něm od viditelného nerozeznám.
- Vykreslení jsem porovnal na třech stránkách v cloudu, kde část cizích služeb byla nedostupná.
- Doba čtení celého webu, velikost indexu a chování při delším čtení jsou odhad.
- Celý web jsem neprocházel a nic jsem nečetl přes přihlášený účet.
