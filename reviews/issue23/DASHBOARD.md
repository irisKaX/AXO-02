# Připojení dashboardu a Page Inspectoru

**Doporučuji zahájit interní připojení Skenu z ikony a čtecích částí nad rozhraním 1.1.** Použít základní `AXO-1.3.1-test.1.zip` na [545a6b8](https://github.com/irisKaX/AXO-02/tree/545a6b852cbf5cc62d0b965c59502c59d164f22f). Zobrazovat výsledek konkrétního sběru s časem. Dosud nelze slíbit, že se po každé změně obsahu pozná jeho zastarání. Vydání a úplné napojení prototypu mají otevřené překážky.

## Co bylo skutečně zkontrolováno

[Prototyp 27](https://github.com/irisKaX/AXO-02/blob/3dfca816a4e3f3ceb20d976975946134a8f3bd9e/prototypes/AXO-prototyp-27.html) jsem četl z připnutého souboru v main. SHA-256 `7100eab39c86c922b98ddc5616aa9be3cad7773de2bc40fb7068c676a21e093e`. Živá Pages v tomto prostředí vracela 403. Stejný SHA-256 jsem ověřil i po posunu main na 24ee2939c11ccff5a54db11e93f8e20384d79967. Kontroloval jsem volbu stránky (ř. 18664), podmínku pro výsledek a akce (18803–18828) i vstup, směrování a popisky dashboardu (19398). Jde o porovnání s [kontraktem](../../interface/README.md) a reálnými událostmi v rozšíření. Implementace ani uživatelská přejímka nového UI nebyly zadány.

**Stav vázaný jen na URL je nedostatečný.** Dvě karty se stejnou adresou ukázaly 683 a 748 Kč. Znovunačtení na stejné adrese může znamenat jiný dokument. Do nového dashboardu nepřenášet pravidlo `inspection.url === currentUrl()` jako důkaz totožnosti. Vázat relaci na zdrojovou kartu, dokument a požadavek.

| Vstup z prototypu | Co umí běžný balíček | Důsledek pro další práci |
|---|---|---|
| Kliknutí na ikonu AXO v podporované kartě | Chrome dá dočasný `activeTab`. Pracovník otevře či obnoví panel pro její číselné ID. `start()` zahájí sběr. | Lze napojit hned. Podporováno je HTTP(S) na přesném hostiteli www.o2.cz bez nestandardního portu či údajů pro přihlášení. Dokončený výsledek už při zobrazení znovu nesbírat. |
| Jiná otevřená karta, i se stejnou URL | `createInspector({tabId})` přijme ID. Bez vlastního oprávnění jsem u druhé karty nedostal URL ani data. Odpověď byla `PERMISSION_REQUIRED`. | ID ani výběr v seznamu nepřidělují přístup. Pro již oprávněnou kartu nová nebo její vlastní relace. Jinak nabídnout přepnutí a kliknutí na ikonu tam. Úplný vyhledatelný seznam názvů a adres nemá tento balíček k dispozici. |
| Ručně zadaná URL | `tabFromAddress` čte číselný fragment. Vložená URL sama skončila `NO_SOURCE_TAB`. `createInspector` nemá vstup pro sken libovolné adresy. | Nezapínat přímý sken z textu. Případné otevření veřejné stránky je samostatný krok. Poté ikona na této kartě. Nezkoušet zadat URL do relace, která má implicitně ID jiné karty. |
| Snímek třeba jen pro dlaždici | Základní ZIP nevyžádal ani obrázek, ani další webový požadavek. | Skrýt živý náhled nebo dát vysvětlení nedostupnosti. Variantu s debuggerem zatím nepoužívat. |

[Zdrojová pravidla](../../src/inspector/index.js) · [měření ID, ruční URL, přepnutí a zániku v 1.0](evidence/sessions-a-zip.json) · [totéž v 1.1](evidence/sessions-b-zip.json).

## Kdy změnit tlačítko a co s dřívějšími daty

| Situace | Zobrazení a akce |
|---|---|
| Vybraná přístupná karta bez výsledku, `idle` | **Skenovat**. Před startem odebírat stav. Pokud panel spustil sběr sám, další start přeskočit. |
| Bez volby nebo oprávnění | Výzva k volbě zdroje nebo k ikoně podle `reason` a `can.reopenFromIcon`. Samotné `choose` z prototypu neopravňuje k akci **Zobrazit**. |
| `loading` | Probíhá sken. Skrýt dřívější data včetně souhrnů, dříve otevřených důkazů a náhledů. Překryté požadavky nesmějí vrátit starší výsledek. |
| `done/current` a odpovídající zdroj | **Zobrazit** naposledy získaný výsledek s časem sběru. Přechod mezi sekcemi, filtr a řazení bez nového běhu. Uživatel může výslovně **Obnovit**. I při `current` držet omezení popsaná níže. |
| `partial/current` či `empty/current` | **Zobrazit** jen získané části s rozsahem a důvodem. Prázdný sběr není potvrzení správnosti stránky. |
| `unconfirmed`, včetně `CHECKING` a `PERMISSION_LOST` | Okamžitě odebrat indikaci aktuálnosti. Při dočasné kontrole lze ukázat čas posledního sběru a průběh. Při ztrátě přístupu skrýt obsah, požadovat návrat k ikoně. Nezakrývat nejistotu zelenou indikací po dobu animace. |
| `stale/outdated`, stejný dokument | **Obnovit**. Nejvýše označený historický výsledek, bez současných verdiktů. Po změně adresy data na dashboardu skrýt, i když ještě zůstávají v objektu stavu. |
| `stale/none`, jiný dokument, zavřená či uspaná karta, nepodporovaný web | Skrýt vše včetně podrobností a paměti předchozí karty. Vysvětlit důvod. Obnovit jen při vhodném zdroji a `can.refresh`. |
| `error/none`, časový limit | Skrýt obsah. Nabídnout opakování podle `can.refresh`. Pozdější zpráva z neplatné relace nemá přednost. |

Živá sekvence ve zkoušce 1.1 končí po dvou překrývajících se obnovách požadavkem 5, změnou adresy na `stale/outdated` a zavřením na `unavailable/none` bez dat. Kontrolovat dvojici `source.tabId` a `identity.chromeDocumentId`, identitu dokumentu a `snapshotId`, ve stejné relaci pořadí `requestId` a `sequence`. Mezi dvěma instancemi čítače nesrovnávat. Při výměně zdroje ukončit odběr a zavolat `stop()`. Vyprázdnit odkazy na stará ID. Na návrat do panelu lze použít `checkFreshness()`, kontrola sama nedokazuje změnu všech vstupů. Před rozhodnutím editora je nutná nová analýza.

## Přehled po částech prototypu

| Část | Lze připojit pro interní práci | Co zatím neslibovat |
|---|---|---|
| Přehled a blok URL | Identita, bezpečná URL, název, čas, rozsah, počty, stavy, důkazy. | Trvale aktuální stav, potvrzená indexace nebo souhrn bez chyby. |
| Metadata, OG Social | Hodnoty z DOM, chybějící údaje, alternativa více deklarací, jednotlivé části viewportu. | Spolehlivé vyřešení každého canonical, bezchybný viewport při neplatné části, výsledný vzhled na sociální síti. |
| Robots, odpověď | Surové bezpečné deklarace a jejich zdroj. Údaj o navigaci jen když byl zjištěn. `checkHeaders()` jen na vyžádání, s časem a důvodem. | Zelenou při nejasné restrikci, ověření robots.txt, původního HTML, skutečného zařazení do indexu ani původní hlavičky z pozdějšího anonymního GET. |
| Obrázky | `selected`, ALT, přirozený a vykreslený rozměr, `file.bytes`, metoda a čas, deduplikace podle `fileId`. | Velikost z rozměrů, z hodnoty přenosu, u nepřístupné varianty či z URL samotné. Při `pending`, `unavailable`, `outdated` uvést stav a důvod. Součet neznámých hodnot nevydávat za 0. |
| Nadpisy, Odkazy a CTA | Úrovně, pořadí, popisky, bezpečné adresy, tlačítka a odkazy, které byly skutečně získány. | Kontrolu HTTP každého odkazu, účelu CTA nebo funkčnosti tlačítka. |
| Ceny a nabídky | Číst zdroje s rolí a obdobím, oddělené výroky a cesty k důkazům. Při neshodě vždy zobrazit právě dvojici přiřazenou k danému `resultId`. | Automatické potvrzení, opravu či výstrahu vycházející jen z částky. Neověřená, budoucí a neporovnaná položka nesmí vypadat jako shoda. Číselné skóre z těchto údajů také zadržet. |
| Strukturovaná data | Bloky, čitelnost, entity a vazby v témže výsledku. | Nahrazení viditelné ceny deklarací. |
| Responzivní náhledy | Bezpečný prázdný stav v základní verzi. | Živé snímání v základním ZIPu, náhradu ladicího oprávnění ani ochranu přihlášeného obsahu ve variantě C. |

Ověřeno na stavu 1.1 a jeho 17 příkladech. Při čtení 1.0 (12 příkladů) chybějící rozšíření zobrazit jako nedostupná, případně držet jediný vstup 1.1. Aplikace má používat veřejné rozhraní a jeho odběr událostí. Selektory technického panelu a diagnostické body z kontrolních skriptů nejsou API dashboardu.
