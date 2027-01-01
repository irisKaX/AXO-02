# Společný kandidát: Collector 1.1.6 a Analyzer 1.1.0

[Zadání #11](https://github.com/irisKaX/AXO-02/issues/11) · [Výsledky po stránkách a ID](tests/visible/RESULTS-110.md) · [Balíček rozšíření](AXO-1.1.6.zip) · [Výchozí kandidát 1.1.5 a 1.0.4](CANDIDATE-1.1.5-1.0.4.md)

Všechny kontroly níže jsou **vlastní ověření Clauda**. Nezávislé review neproběhlo.

## Verdikt

Platnou cenou je nově vždy částka viditelná v kartě. AXO ji čte i při zavřeném FAQ a bez strukturovaných dat. Ostatní zdroje ji mohou jen potvrdit nebo jí odporovat, nikdy ji nezmění.

| Měření na živém webu, 29. 12. 2026 | Před | Po |
|---|---|---|
| Původní metrika, 80 cen, zavřené FAQ | 69 | **79** |
| Původní metrika, otevřené FAQ | 70 | **79** |
| z toho 9 původních kontrolních cen | 0 | **9** |
| Oddělený model ze #7, ne web | 59/80 | 61/80 |
| Viditelné ceny původních stránek (81) | 81 | **81** |
| Závěrečná sada 17 nepoužitých stránek, počítač | 56/79 | **79/79** |
| Závěrečná sada, mobil | 49/61 | **61/61** |

Falešná shoda ani falešná chyba se na původních stránkách neobjevila v žádném ze 116 běhů. Osmdesátá cena (Datamánie 10 GB) zůstává NEOVĚŘENO záměrně, data webu si u ní odporují.

## Jak brát číslo 79/79

Závěrečná sada je nejpříznivější ze čtyř a sama nedokazuje, že AXO přečte každou stránku O2.

| Sada, výsledek prvního spuštění po zmrazení pravidel | Stránek | Počítač před | Počítač po | Mobil před | Mobil po |
|---|---|---|---|---|---|
| 1 | 13 | 51/73 | 64/73 | 44/57 | 46/57 |
| 2 | 16 | 75/95 | 67/95 | 67/87 | 65/87 |
| 3 | 16 | 28/67 | 54/67 | 22/49 | 36/49 |
| 4, závěrečná | 17 | 56/79 | 79/79 | 49/61 | 61/61 |

- Po každé z prvních tří sad jsem nálezy opravil obecným pravidlem. Stránky se tím staly regresními a další měření použilo nové.
- V sadě 2 byl nový kandidát při prvním spuštění horší v počtu správně přečtených cen, zato chyb měl 9 místo 16. Raději přiznal nejistotu. Po opravě čte 94/95.
- V sadě 4 opakují čtyři stránky Oneplay Sport a stránka Brno karty z původních stránek. Další čtyři mají stejnou šablonu jako stránky ze sady 3. Nové produkty jsou hlavně na čtyřech cloudových stránkách (12 cen), i ty ale používají běžné karty.
- **Na stránce s novou šablonou je potřeba počítat s tím, že část cen zůstane bez názvu nebo jako zmínka.** U sady 3 to byla pětina.
- Čtyři stránky sady 4 a dvě ze sady 3 nemají žádnou viditelnou cenu. AXO na nich žádnou aktuální cenu nehlásilo.
- **Závěrečné měření nezachytilo jednu chybu.** Při otevřeném FAQ se oznámených 249 Kč od 1. 2. 2027 hlásilo vedle správné karty také jako aktuální cena. Našel jsem ji až po něm podle doplněného zadání. Cena z FAQ se teď za aktuální nepovažuje nikdy a stejný případ hlídají testy.
- Po závěrečném měření tedy přibylo vyhodnocení oznámených cen a DPH ve FAQ (níže). Opakované spuštění sady 4 dalo u karet stejné výsledky, ale není to už nezávislé měření. Při pěti souběžných měřeních se doplňky HBO Max a Rodinné sledování na dvou stránkách nestihly načíst, samostatné spuštění je přečetlo všechny.

## Tři oddělené odpovědi

1. **Co je v kartě:** `report.visiblePrices`. Částka, měna, produkt, varianta, role (aktuální, akční, přeškrtnutá, následná, jednorázová, splátka, úspora, limit, zmínka), „od“ a důkaz. Vzniká před čtením strukturovaných dat, takže na nich nemůže záviset.
2. **Co je doložené:** `period`, `variant`, `status` a `reasonCode`. Chybějící období částku nezneplatní a nikdy se nedoplňuje.
3. **Co říkají ostatní:** `comparisons`, po polích a po zdrojích. Neshoda nese obě hodnoty, rozdíl a místo v druhém zdroji. Cena jiné doby, s jiným základem DPH nebo bez určitelného období není shoda ani neshoda.

Slovo místo částky, například „Výhodněji“ u Komfortu v O₂ Spolu, je v `visibleWithoutAmount`. Číslo se nedoplňuje. Najde-li se jinde, zapíše se vedle.

## Oneplay Komfort samostatně

| Krok | Zavřené FAQ | Otevřené FAQ | Znovu zavřené |
|---|---|---|---|
| Karta na obrazovce | 199 Kč, „samostatně“ | stejně | stejně |
| DOM a Collector 1.1.5 | částka i měna přečtené, období prázdné | stejně, navíc řádek FAQ „199 Kč / měsíčně“ | jako zavřené |
| Analyzer 1.0.4 | `MISSING_OFFER_PERIOD` pro částku i měnu | PASS, období si vzal z FAQ | `MISSING_OFFER_PERIOD` |
| Analyzer 1.1.0 | 199 Kč, PASS | 199 Kč, PASS | 199 Kč, PASS |

Období na kartě opravdu chybí, AXO ho nepřehlédlo. Chyba byla v `verdict()` v `offers.js`: bez období Analyzer zahodil i jednoznačnou částku. Nově ji potvrdí, pokud je pro danou variantu jediná, a období zvlášť označí jako nedoložené.

## Sedm cen Oneplay a oznámené zdražení

Test se sedmi cenami podle snímku prošel bez FAQ, se zavřeným i s otevřeným FAQ. Živý web dal týž výsledek.

| Čas v Praze | Karta | FAQ od 1. 2. 2027 | Výsledek |
|---|---|---|---|
| 29. 12. 2026 a 31. 1. 2027 ve 23:59 | 199 Kč | 249 Kč | bez neshody, 249 Kč zapsané jako oznámené s datem |
| 1. 2. 2027 v 0:00 | 199 Kč | 249 Kč | neshoda 50 Kč, platí karta 199 Kč |
| 1. 2. 2027 v 0:00 | 249 Kč | 249 Kč | shoda |
| dnes, 249 Kč uvedené jako aktuální ve FAQ, v JSON-LD nebo v obou | 199 Kč | | neshoda 50 Kč u každého zdroje zvlášť |

Datum se čte ze záhlaví sloupce, z otázky, z věty nad seznamem i z řádku s cenou. Sloupec „Cena v O2 Spolu“ vedle „Nová cena od 1. 2. 2027“ neříká, ke které době patří. AXO u něj hlásí nejistotu, ne chybu.

## Původních 9 kontrolních cen

| ID | Příčina | Obecná oprava |
|---|---|---|
| `internet-na-cesty.modry`, `.bronzovy`, `.stribrny`, `.zlaty` | Identita. Název je v datech celý, na kartě rozdělený do nadpisu a řádku pod ním. | Název se skládá z nadpisu a podtitulu téže karty, `identity.js` a `products.js`. |
| `tarif-pro-seniory.seniori` | Identita. Karta začíná větou „Co získáte v tarifu pro…“. | Společné doložené slovo lze vynechat, číslo ani poslední slovo ne. |
| `machine-tarify.zakladni`, `.10mb`, `.100mb`, `.120sms` | Období. „Cena na měsíc“ se četla jako jednorázová cena na dobu jednoho měsíce. | „Cena na měsíc“ je měsíční účtování, `offers.js`. |

## Rozpory na webu O2

Hodnoty z karty jsou správné, opravit by se měla data. Web jsem neměnil.

| Stránka | Na kartě | V jiném zdroji |
|---|---|---|
| Internet v notebooku pro firmy, 30 GB, **nově nalezeno** | 536 Kč bez DPH měsíčně | JSON-LD 526 |
| Datamánie 10 GB | 249 Kč | konec akce v názvu 30. 9. 2026, ve `validThrough` 30. 9. 2027 |
| Bezdrátový internet, 4 rychlosti | 399 Kč samostatně | název nabídky v datech uvádí běžnou cenu 299 Kč |
| Optika 250 Mb/s | 449 Kč od 7. měsíce | název nabídky uvádí běžnou cenu 549 Kč |
| HBO Max | běžné ceny | sedm akcí v datech skončilo 30. 4. 2026, ukazují se zvlášť a současnou cenu nenahradí |

## Šest nerozhodnutých případů z #9

- **Dvě měsíční sazby** (`n4-per-month`) se nově rozhodnou, příčina byla stejná jako u `machine-tarify`.
- **Čtyři počítadla** zůstávají NEOVĚŘENO: případy jsou nehybné HTML, ve kterém není vidět, že animace skončila. Vedle každého přibyl test s animací, který rozhodne správně shodu i rozdíl. Skutečná nula se na konci animace pozná, nula uprostřed ne.
- **`check.mjs` proto dál končí kódem 1** a nově vypíše, které čtyři případy to způsobují. Očekávání jsem nepřepisoval. Výsledek: 56/60 rozhodnutelných, 0 falešných, 51 oprávněných NEOVĚŘENO.

## Ochrana údajů

Nově se skrývají i hesla jen z písmen („Heslo je …“, „Heslo – …“), také rozdělená do více značek, v popisku obrázku, v metadatech a v JSON-LD. Na 15 živých stránkách se kvůli tomu neskrylo nic navíc a žádná cena nezmizela. Kontroly A–F jsou součástí `check.py` (44 testů), N1 až N11 součástí `check.mjs`.

**Zbývá:** jiné formulace, například „Přihlaste se heslem …“, nebo velmi dlouhá heslová fráze mohou projít. Snímky dál nejsou anonymní.

## Kontroly

| Kontrola | Výsledek |
|---|---|
| `npm test` | 234/234 |
| referenční a nové testy (`tests/visible/regression.mjs` 53) | 119/119 |
| `python tests/check.py --zip` | 44/44, ZIP odpovídá zdrojům 9/9 |
| `security`, `dom`, `prices`, `images`, `context`, `collector`, `live_guard`, `run`, `analyzer_snapshot` | prošly na 1.1.6, Collector se od té doby nezměnil |
| +1 Kč na živém webu v obou zdrojích, všech 15 stránek a obě šířky | pokaždé právě jeden rozdíl |
| HBO Max, rekonstrukce | 14/14, izolované změny 56/56 |
| ZIP ve skutečném Chromu 159, šest živých stránek | PASS, oprávnění jen `activeTab` a `scripting` |

Test ZIPu ověřuje rozšíření a sběr. **Analyzer běží jako samostatné jádro, panel rozšíření jeho výsledky zatím neukazuje**, protože UI bylo mimo zadání.

**Rychlost.** Sběr na 1 000 kartách je proti 1.1.5 o 2 až 6 % pomalejší (medián 451 až 494 ms), p95 je podobný. Analyzer na 800 řádcích je proti 1.0.2 o 4 až 8 % pomalejší (medián 100 až 115 ms), p95 119 až 148 proti 114 až 137 ms.

## Co zůstává nejisté

- `datamanie.10gb.akcni`: rozpor v datech webu. Cena 249 Kč z karty se čte, shoda nabídky se nepotvrdí.
- `mobilni-tarify.neo-10gb.akcni`: data neuvádějí, že sleva platí 12 měsíců. Mimo osmdesátku.
- Cena uvedená jen ve větě („Přenosný router … jen za 349 Kč“) zůstává zmínkou, ne nabídkou. Týká se šesti cen ze sad 2 a 3.
- Doplňková cena uvnitř karty (SMS, router) se přiřadí celé kartě a její předmět je v `subject`. V sadě 3 to referenční očekávání počítá jako chybu u čtyř cen, nechal jsem ho beze změny.
- Některé karty se načtou až při posunu stránky. Snímek hned po otevření je proto nemusí obsahovat.
- `hbo.py` a archivní část `analyzer_snapshot.py` potřebují čtyři soukromé vstupy, které nemám. Neproběhly.
- Skripty z jiných hostů O2 než `www.o2.cz` byly v testovacím prostředí blokované.
- Ručně neověřeno: kliknutí na ikonu a dialog oprávnění.

## Zopakování

```sh
npm ci && npm run build && npm run check:analyzer
python tests/check.py --zip
node tests/reference/run.mjs live --base git:6b8489f --candidate . --out /tmp/axo
node tests/reference/isolated.mjs --all
node tests/visible/run.mjs --set kontrolni-4 --before git:6b8489f --after . --out /tmp/axo
node tests/visible/report.mjs
node tests/reference/performance.mjs
python -B tests/native.py https://www.o2.cz/osobni/oneplay
```

SHA-256 `AXO-1.1.6.zip`: `cbecc9307b27b40b28dedab8b1d723bfa8c15a08d0fa13a54f0905ef14494086`

## Doporučení

K testování ano, k vydání zatím ne. Chybí nezávislé review a zobrazení výsledků Analyzeru v panelu.
