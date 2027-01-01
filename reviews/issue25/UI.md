# Co připojit v #26

**Pro interní práci lze zapojit výběr již autorizované karty, spuštění měření a čtení výsledku k času sběru. Nelze bezpečně slíbit živou správnost ani automatické schválení.** Přejímka se týká [rozhraní 1.1](https://github.com/irisKaX/AXO-02/blob/7f18ae3e903e7c05e6858a29149a280fc81355d0/interface/README.md) a původního technického panelu. Nové ovládací prvky, obrazovky a balíček #26 zde nemají verdikt.

## Zdroj a životní cyklus

1. **Zdroj musí být skutečná podporovaná karta.** Otestována akce ikony přes Chrome `Extensions.triggerAction`, běžný profil a oprávnění `activeTab` a `scripting`. Oprávnění platí pro konkrétní kartu. Po druhém kliknutí se existující panel znovu použije a obnoví. Úspěch skenu jiné již povolené karty vyžaduje její vlastní relaci. Dvě karty se stejnou adresou daly nezávislé ceny 683 a 748. Neslučovat podle URL ani názvu.
2. **Pouhý výběr nepřidělí přístup.** U jiné nepovolené karty nemusí být vidět ani adresa. I se známým ID vrátilo jádro `PERMISSION_REQUIRED`. Ruční text adresy ani chybějící ID nepředstavují zdroj (`NO_SOURCE_TAB`). Uživatele lze navést na stránku a k ikoně v dané kartě. Neslibovat sken z řetězce, nepřebírat poslední autorizovanou kartu ani nevyžadovat širší oprávnění.
3. **Jeden vlastník relace.** Odebírat stav přes `subscribe` před `start()`. Odběr hned vydá stávající stav. Původní technický panel po kliknutí skenuje sám. Klient se samostatným tlačítkem má řídit jedinou instanci a odložit její start do volby Skenovat. Po výměně zdroje nejdřív zrušit odběr, zavolat `stop()`, vyčistit výsledek, odkazy i detaily. Starou instanci neoživovat.
4. **Identita má přednost před časem i adresou.** Pro tento klientský kontext udržet zdrojovou kartu `source.tabId` a `identity.chromeDocumentId`, `documentId` a `snapshotId`. Mezi instancemi nesrovnávat čítače. V jedné přijímat rostoucí `sequence` a neklesající `requestId`. Vyšší pořadí při stejném požadavku může zneplatnit i doplnit výsledek. Po zahájení nové obnovy nepouštět do pohledu opožděné odpovědi. Hlavičky, obrázky, nálezy a důkazy vázat vždy na stejný výsledek. Nepřidávat do něj hodnoty z předchozího.
5. **Přehled čte stav, který klient stále odebírá.** Při přechodu mezi obrazovkami či záložkami, řazení a filtrování znovu nespouštět sběr. Zobrazit nesmí odpojit hlídání. Při každém vykreslení znovu vyhodnotit podmínky níže, včetně otevřených detailů. Stav `example` musí zůstat oddělený od skutečného výsledku.

## Kdy nabídnout akci

| Stav rozhraní | Interní chování |
|---|---|
| `idle/none`, připravený zdroj po ikoně | **Skenovat** jednou přes `start()`. V idle je `can.refresh=false`. Chybí-li zdroj či přístup, vysvětlit použití ikony. |
| `loading/none` | Odstranit předchozí obsah, vypnout Zobrazit i další spuštění, ukázat průběh. |
| `done/current` se správnou identitou a daty | **Zobrazit** Přehled jako výsledek k času sběru, s omezeními níže. **Obnovit** pouze při `can.refresh`. |
| `partial/current` nebo `empty/current` | **Zobrazit** dostupné oblasti a meze sběru. Prázdný výsledek nedokazuje bezchybný web. |
| `unconfirmed`, třeba `CHECKING` nebo `SOURCE_NOT_RESPONDING` | Bez prodlení přestat tvrdit aktuálnost. Pozastavit Zobrazit. Vysvětlit `freshness.reason`. Při `PERMISSION_LOST` skrýt i původní obsah a vyžádat návrat k ikoně. |
| `stale/outdated`, `CONTENT_CHANGED` nebo `VALIDITY_CHANGED` | Odstranit platné verdikty, nabídnout **Obnovit** podle `can.refresh`. Ponechat nanejvýš výslovně označenou historii téhož dokumentu. U `ADDRESS_CHANGED` skrýt i historii. |
| `none`, jiný dokument, ztracená identita, zavřená či uspaná karta, `unavailable` nebo `error` | Vyprázdnit panel, důkazy i souhrny. Ukázat `reason.code` a bezpečný text `reason.message`, případně `freshness.reason`. Opakování pouze s odpovídajícím zdrojem a `can.refresh`. Při `can.reopenFromIcon` navést zpět na ikonu. |

**Nečekat na dokončení animace UI.** Například při změně adresy zůstal v datech starý `match`. Po vypršení robots v nich byla stále zelená. `display` už v obou případech zakazoval považovat je za současné. Také `done/unconfirmed` je reálný mezistav. K povolení akce nestačí přítomnost `data`.

## Tři omezení s dopadem do UI

- **Cena.** Zobrazit částku viditelnou v tarifce při skenu, produkt, variantu, podmínky, platnost, zdroj, roli a důkazy. Oddělit oznámení, dřívější částky a porovnání. U 683 proti datům 683 a FAQ 691 patří k neshodě 691 a vlastní `resultId`. [Naměřený příklad](evidence/native-zip.json). Do opravy P1 nevydávat shodu ani rozdíl za schválený závěr, nepromítat je do definitivního skóre. Neporovnatelné či neznámé položky vyžadují vysvětlení.
- **Aktuálnost.** Při kontrole přes otevřený port `await checkFreshness()` pouze odešle dotaz. Ve [skutečné sekvenci](evidence/freshness-b-zip.json) se Promise vrátila s pořadím 4 a původní cenou. Zneplatnění přišlo až pořadím 5. Při stejné odpovědi se pořadí nemusí změnit vůbec. Nepoužívat časovač ani čekání na libovolnou událost jako potvrzení. Pro nové měření nabídnout explicitní `refresh()` a počkat na nový požadavek s odpovídající identitou, daty a `current`. Ani potom nezaručovat trvalou aktuálnost. Před rozhodnutím editora porovnat se stránkou.
- **Indexace.** Nejprve jen deklarace stránky. Na vědomý pokyn při `can.checkHeaders` a platném zdroji samostatný anonymní GET s vlastním časem, stavem a adresou. Nekombinovat ho s původním stavem navigace jako jedinou odpověď. Do opravy P1 potlačit jisté zelené schválení. Uvést, co je doloženo, neznámo, rozporné nebo vypršelo. Z deklarací nelze odvodit skutečné zařazení do indexu vyhledávače.

Zachovat značku skryté hodnoty i při kopírování podkladu. U obrázků rozlišovat vybraný soubor, dostupnost a důvod, počítat sdílený soubor jen jednou. Nedostupná velikost neznamená nulu. V tomto ZIPu je `can.capture=false`. Snímky nenabízet.

[Změny zdroje a překryv požadavků](evidence/sessions-b-zip.json) · [K00–K23](evidence/K-original.json) · [N00–N10](evidence/N-original.json) · [ukázky a vynucená ztráta přístupu](evidence/contract.json) · [opožděná hlavička](evidence/headers-b-zip.json) · [nálezy](FINDINGS.md)
