# Živý web a kontrola 34 výskytů

[Závěr](REVIEW.md) · [Tabulka všech URL a šířek](URL.md) · [540 stavů](STATES.csv) · [894 řádků po známých ID](ID.csv) · [Test rozšíření](CHROME.md)

## Co bylo možné zopakovat

Původní surové snímky z #14 v repozitáři nejsou. **Přesné přehrání historických 144 snímků je nedoložené.** Zopakoval jsem jejich rozsah, šířky a tři stavy a použil stejný vyhodnocovač. Měření je nové, obě verze byly spuštěny nad stejným objektem v rámci každého odečtu. Shodný výsledek starého běhu nelze zaměnit se shodou vstupních dat.

- [Výběr](prior.json) zachovává 49 adres z [#13](https://github.com/irisKaX/AXO-02/blob/d5658141682c75670a08824da83e7710e9eadbcc/reviews/issue-13-3fed047/REVIEW.md). S dalšími 109 vyloučenými adresami tvoří seznam 158 dříve známých cest ze sedmi sad, referencí a předchozích review. [Nových 41](new.json) bylo vybráno z veřejných cest před tímto měřením. Průnik s vyřazenými a se všemi 121 zveřejněnými URL z Claudeových sad je nulový. Neznámé neveřejné pokusy nelze vyloučit.
- [Běh s kontrolou geometrie FAQ a cen](https://github.com/irisKaX/AXO-02/actions/runs/52736512126) proběhl 30. 12. 2026 od 11.03.47 do 11.07.54 UTC. Kontrola odezvy a cílové cesty, 90 různých normalizovaných cest, 90 různých otisků kanonické cesty a 90 titulů, obě šířky pro každou adresu. Žádné započtené přesměrování. 180/180 pohledů dokončeno, 0 BLOCKED, všechny tři stavy v každém, 0 hlášených chyb Collectoru. Opakování šablon není důkaz nového typu řešení.
- Použil jsem čisté kontexty Chrome for Testing, přesně rozměry z [browser.mjs](../../tests/reference/lib/browser.mjs). Povoleny veřejné GET na www.o2.cz. První odečet po DOMContentLoaded a 1,5 s, potom postupný průchod stránky a 2,5 s čekání s návratem nahoru. Třetí odečet po posunu k první kartě či tabulce. Pasivně, bez přepnutí výchozího stavu. Změny variant a FAQ mají [samostatný běh](evidence/terms.json).
- Před sběrem čte [nezávislá reference](public.mjs) vykreslený text, viditelnost a geometrii prvků, polohy tlačítek, bloky cen a samostatně JSON-LD. Počítá i obsah dosažitelný svislým posuvem. Zvlášť ukládá částky z textu, kde mohou zůstat příklady, bonusy a opakování. `amountsVisible` filtruje oříznuté a skryté bloky, `amounts` je širší diagnostický soupis včetně textu sbalených odpovědí. `regions` seskupuje hlavní nabídky mimo FAQ. Skript neověřuje pixel po pixelu veškeré překryvy. Rozlišení shodné částky na více místech u známých ID vychází navíc z [původní ruční reference](../../tests/visible/sets) a jejího vyhodnocení vazeb. U každé ceny po posunu byla částka přítomna i ve vlastním odečtu.
- Soubory [0](evidence/web-0.json), [1](evidence/web-1.json) a [2](evidence/web-2.json) obsahují vybrané veřejné cenové údaje a kódy. Otisk je 20 hexadecimálních znaků SHA-256 serializovaného snímku. Slouží pro přiřazení běhu, nelze z něj rekonstruovat původní snímek. Celý veřejný snímek není součástí výstupu.

## Známé stránky

| Stav | Správně přiřazeno D + M v obou verzích | Chybí | Nalezeno bez jistého přiřazení | JSON-LD 1.2 → 1.3 | Shody FAQ 1.2 → 1.3 |
|---|---:|---:|---:|---:|---:|
| První | 143 + 139 = 282/298 | 14 | 2 | 146 → 150 ze 180 | 18 → 18 |
| Po ustálení | 148 + 144 = 292/298 | 4 | 2 | 146 → 150 ze 180 | 22 → 22 |
| Po posunu | 153 + 145 = 298/298 | 0 | 0 | 146 → 150 ze 180 | 22 → 22 |

Změnily se pouze `pro-mlade.1` a `.2` na desktopu i mobilu. Z 172 referenčních shod získalo verdikt 146 → 150. Osm numerických rozdílů nedostalo verdikt ani v jedné verzi. Vůči této pevné referenci tedy 0/8 zachyceno, 8/8 nepokryto, 0 falešných shod a 0 falešných neshod u strukturovaných dat. Nejde o osm doložených rozdílů stejné sazby. Po kontrole podmínek u těchto osmi není prokázána srovnatelnost ani u jednoho. Na webu proto v této skupině nemám příklad s jistým požadavkem na FAIL. Samostatnou zkoušku schopnosti rozdíl zachytit dávají [lokální kontroly](MODEL.md). Zbývajících 118/298 výskytů nemá v referenci povinný protějšek. Shody FAQ počítám po ID se shodou v daném snímku. Samostatný úplný jmenovatel FAQ tato sada nedefinuje.

**Rozdíl mezi vykreslením a chybou.** Při prvním čtení chybějí oběma verzím `oneplay.dopl8/9` a `bezdratovy-internet.dopl17` na obou šířkách a na Smart TV položky 1, 2, 5, 6, 7 a 8 na D a 1, 2 na M. U Smart TV 3 je na obou šířkách nejistota. Po ustálení zbývají ztráty 2, 6, 7, 8 na D a nejistá 3 na D i M. Částka sama se může objevit také u jiné nabídky. Po posunu se všechny obnoví. V prvním nezávislém průchodu [52735147431](https://github.com/irisKaX/AXO-02/actions/runs/52735147431) po ustálení chyběla jedna položka a dvě byly nejisté. Claude uvádí 150 + 144 přiřazení. Ani tuto proměnlivost nemá smysl prohlásit za regresi mezi jádry. Žádná ze 298 referenčních částek nevyžadovala přepis. Na skutečném ZIPu se opožděné doplnění Smart TV opakovalo.

## Všech 17 ID na D i M

Každý řádek představuje dva výskyty. Částky jsou v Kč. První dva řádky se obnovily. Dalších 15 řádků je stále NEOVĚŘENO. [Výstup rozšíření s přepínači a pojmy z obou stran](evidence/terms.json) doplňuje [původní vyhodnocení](ID.csv).

| ID | Karta | Deklarace / kandidáti | Závěr pro 1.3.0 |
|---|---:|---|---|
| pro-mlade.1 | 349 | 349 | Shoda. YOU 3 GB, měsíčně, Unity 300 je úspora. |
| pro-mlade.2 | 499 | 499 | Shoda. YOU 10 GB, stejná oprava vyřazení úspory. |
| pro-mlade.3 | 749 | 749, 899 | Nevyužitá volba rychlosti. Po přepnutí web i snímek přejdou na 899. |
| mobilni-tarify.neo-10gb.akcni | 349 | 349 | Oprávněné. Na kartě po 499 Kč výslovně 12 měsíců. Nabídka zná základ 499, délku nedokládá. |
| office-365.1 | od 149 | 132 | Oprávněné. Basic, rozdíl −17, chybí časový a množstevní základ sazby. |
| office-365.2 | od 289 | 263 | Oprávněné. Standard, −26, stejná mezera v důkazech. |
| office-365.3 | od 459 | 414 | Oprávněné. Premium, −45, sazba deklarace bez periody. |
| copilot.1 | 0 | 0 | Nevyužitý kontext licence na kartě i ve snímku. |
| copilot.2 | od 399 | 395, také 635 | Oprávněné. Business, −4, chybí perioda a protějšek s názvem Business není jedinečný. |
| copilot.3 | od 635 | 635 | Oprávněné. Produkt Enterprise, Offer nazvaná Business. |
| smart-tv.9 | 199 | 199 | Oprávněné. Komfort, neprokázaná vazba ceny na televizor. |
| smart-tv.10 | 399 | 399 | Oprávněné. Extra Zábava, stejná podmínka. |
| smart-tv.11 | 349 | 349 | Oprávněné. Extra Zábava zvýhodněně, stejná podmínka. |
| smart-tv.12 | 599 | 599 | Oprávněné. Extra Sport, stejná podmínka. |
| smart-tv.13 | 499 | 499 | Oprávněné. Extra Sport zvýhodněně, stejná podmínka. |
| smart-tv.14 | 799 | 799 | Oprávněné. Maximum, stejná podmínka. |
| smart-tv.15 | 699 | 699 | Oprávněné. Maximum zvýhodněně, stejná podmínka. |

**Moje klasifikace zbývajících 30** je 26 odůvodněných a 4 nevyužité shody z pohledu obsahu stránky. Těchto čtyř se týká P2-5. Toto je odborné posouzení nad rámec mechanického skóre 150/180. Neměním kvůli němu referenci ani nevydávám pochybnou shodu za již potvrzenou.

- U `pro-mlade.3` chybí shodný název karty, ale aktivní volba „30 Mb/s“ rozlišuje právě jednu ze dvou deklarací YOU NEO. Po přepnutí se současně změní aktivní tlačítko na Max 5G, popis rychlosti a cena z 749 na 899 Kč měsíčně. Tento vztah nevyžaduje vybírat podle částky. Text snímku obsahuje i neaktivní možnost. Ověřit přenos explicitního stavu tlačítka. Pokud se v jednotlivém snímku nepodaří odlišit volbu od pouhého seznamu, je konzervativní NEOVĚŘENO bezpečné. Ztracená příležitost je na úrovni celé cesty.
- U `copilot.1` tvrzení předání, že karta podmínku neuvádí, neodpovídá tomuto měření. Na kartě Microsoft Copilot za 0 a v předaném viditelném textu jsou současně slova „zahrnuto“, „licencí“ a „Microsoft 365“. Jediná odpovídající deklarace mluví o ceně doplňku k licencím Microsoft 365. Považuji nulovou cenu zahrnutého doplňku za podloženou v tomto rozsahu. Nelze ji rozšířit na každý plán či uživatele bez dalšího důkazu.
- U tří placených edic Microsoft 365 i u Copilot Business je na kartách „od“, měsíční částka a bez DPH. Názvy odpovídají licenčním plánům, na straně Offer je také bez DPH. U Basic a Standard je navíc v podmínkách zmíněn měsíční i roční interval platby. To nedokládá, kterou možnost představuje samotné číslo v JSON-LD. U Premium a Copilotu nelze takovou vazbu dovodit z jiné edice. Offer obsahuje jméno, částku, měnu, dostupnost a URL, bez doby účtování a jednotky či počtu licencí. U Copilotu nelze zaměnit limit 300 uživatelů za počet fakturovaných licencí. Položka za 635 přidává konflikt mezi vlastníkem Enterprise a názvem Business. Kandidátní hodnotu 635 vedle 395 nové jádro skutečně uvádí.
- U Smart TV je Hisense vidět na stránce, v JSON-LD je součástí jména produktů. Tarifní bloky samy neprokazují podmínku koupě TV pro konkrétní sazbu. Shoda částky, výskyt slova jinde a pořadí karet k důkazu nestačí.

## Dalších 25 a nových 41 adres

Výchozí [25 kontrol z #13](URL.md) má po ustálení ve dvou šířkách 244/244 částek v obou verzích. Zpočátku 240/240, na Multi Internet se v obou šířkách doplní dvě položky 99 Kč, jednorázová a měsíční. Modelový košík Mesh, opakování, úspora Unity a příklady mimo nabídku nejsou tarifní cíle.

Nový vzorek má 26 URL s hlavními cenovými bloky a 15 bez nich. V obou šířkách 424/424 číselných položek při všech třech odečtech a u obou jader. Zahrnuje internet v dalších městech, Data Pas a jednotkové sazby roamingu, soukromé i firemní varianty včetně DPH, rozdělenou platbu, služby pro firmy a podporu. U měst je v čitateli i stará cena, nikoli úspora. Formulář bez zpřístupněné ceny není úspěšné cenové porovnání.

U dalších 25 adres nemá 74 aktuálních položek při posledním odečtu deklaraci. U nových 41 je takových 120. Na ID 62 jsou čtyři ceny ve dvou pohledech potvrzené FAQ, celkem osm shod. Strukturované nabídky se opakují, uvádějí jiné hodnoty a u části přímo bez DPH. Na kartě není bezpečně doložen stejný daňový základ. Osm otevřených vazeb je zde oprávněných. Na těchto 66 URL jsem nezjistil rozdíl v odečtech, rolích ani verdiktech mezi verzemi. Čísla 244 a 424 měří výskyt částek v předem vymezených blocích. Nejde o další ručně anotované páry JSON-LD. U žádné z 90 adres jsem v pasivním porovnání nezaznamenal novou cenovou neshodu.
