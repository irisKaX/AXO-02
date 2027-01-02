# Důkazy a omezení čtvrtého kola

[Souhrn](README.md) · [nálezy a reprodukce](FINDINGS.md) · [O₂](FIELD.md) · [metoda a příkazy](METHOD.md)

## Co bylo skutečně načteno

- [Originál](evidence/integrity.json) z GitHub Contents na předaném SHA. 900 516 bajtů, objekt `ca8c6a42a266f0dbf09f79aab9e77437e5366413`, vlastní SHA-256 souhlasí s #29 i součtem u ZIPu. Všechny položky prošly kontrolou CRC, všech 29 souborů z rozbalení odpovídá bajtově `extension-ui` z gitu a čistému sestavení. `build-core.mjs --check` a `build-ui.mjs --check` prošly. Oba nové archivy po sestavení v oddělených kopiích mají tutéž SHA-256. Rozdíly uvnitř i na úrovni ZIPu jsou nulové. Funkční přímé zkoušky kromě výslovně označených nových sestavení četly originál.
- [Původ a porovnání stromů](evidence/trees.json). Předci #18 `773b813`, #21 `0f69126`, UI #27 `5fbcd74`, tři předchozí kandidáti i společný základ main mají doloženou cestu k předanému commitu. Proti #21 se změnilo 20 cest v `src` a proti #27 jedenáct cest v `extension-ui`. Samotné předky doplňuje shoda sestavení a vykonání opravených scénářů ve skutečném panelu včetně metadat, hlídání aktuálnosti, rolí, důvodů a přepínání karet.
- Kompatibilita je zjištěná výpočtem výsledného stromu přes `git merge-tree --write-tree`, bez merge commitu. Main `449c8d92c1f075276f8e67db84baf36b41738e19`, výsledek `9c157f4f9cd839b809b480ce7fdad5f8670f61e8`. Proti původnímu základu si main zachovává všech 13 vlastních cest. V porovnání s tímto main přináší kandidát 467 nových a 16 změněných cest, žádné smazání. [Záznam](evidence/trees.json). Ověřuji všechny cesty, které od společného základu změnil main, navíc celé chráněné oblasti. Výsledek zachovává prototyp 27 včetně PI10 a navazujících změn, QT3, katalog, AXO Studio, Pages a ROADMAP. Nemění testovaný kód ani ZIP proti předání. Přejímka nepřidává produktové změny na žádnou z obou větví.
- [Kombinované testy](METHOD.md) používají stejný sběr, Analyzer a model dané revize. [K](evidence/k.json) a [N](evidence/n.json) spouštějí technické sestavení `extension-core`. [Projektová kontrola](evidence/gates.json) sestavuje technický Collector 1.1.9. Tyto výsledky jsou oddělené od přímého ověření instalace.

## Ochrana a povolení

Manifest V3 má `activeTab` a `scripting`. Oprávnění byla zkontrolována i za běhu. Žádné hosty, volitelná oprávnění ani trvalý content script. [Snímkování](evidence/capture-b-zip.json) hlásí nedostupnost. V bundlu je sdílená větev s `chrome.debugger` a lokálním převodem data URI, bez oprávnění k jejímu využití. [Inventura](evidence/trees.json) nenašla přímé externí zdroje ani hledané vzory testovacích dat. V místním úložišti aplikace je téma `axo-theme`.

Explicitní [dotaz na hlavičky](evidence/headers-b-zip.json) technického klienta používá režim bez přihlašovacích údajů. Měření obrázků využívá dostupné záznamy, případně místní data. [Dva případy s cookie](evidence/confidential-b-zip.json) potvrdily její přítomnost na webu a absenci v kontrolovaných výstupech a konzoli. [Před skenem](evidence/privacy30.json) šest kontrol, uživatelem vyvolaná navigace na vlastní URL měla upozornění a GET. [Další citlivé údaje](evidence/more-privacy.json) 9/9. Bez zaznamenaných HTTP(S) požadavků z panelu při měřených veřejných návštěvách. Tím není zmapován všechen provoz počítače.

| Sada | Výsledek |
|---|---|
| [První účet a druhé zařízení](evidence/first4.json) | 4/4 chráněno před skenem i po něm |
| [Původních 7](evidence/otp.json) a [dalších 13](evidence/titles.json) | 7/7 a 13/13, včetně změny zdroje |
| [36 z minulého kola](evidence/shield.json), [12 opakování](evidence/confirm.json), [běžné](evidence/ordinary.json) | 36/36, 12/12, 12/12, zachováno 741 Kč |
| Rozšířená kontrola dostupnosti a schránky [pilot](evidence/pilot4.json), [A](evidence/access1.json), [B](evidence/access2.json), [C](evidence/access3.json), [D](evidence/access4.json), [běžné](evidence/benign4.json) | 26/36 citlivých chráněno, 16/16 veřejných čitelných. Z těchto 36 jsou 4 pozitivní kontroly účet a zařízení. Z ostatních 32 chráněno 22. |
| Opakování [SMS](evidence/again-sms.json), [přihlášení](evidence/again-access.json), [anglicky](evidence/again-en2.json), [pořadí](evidence/again-reverse.json), [ověření](evidence/again-ordinal.json), [kontrola účtu](evidence/again-account.json) | 30/30 odhalení u pěti chybných tvarů. 6/6 u účtu chráněno. V H1 při kopiích 15/15 odhalení, bez kopií 0/15 uvnitř samotného detailu. |

Všechny první i opakované chyby u těchto pěti tvarů zahrnují hodnotu před skenem, přístupný název, Title, citaci, Ctrl+C a model. Tlačítko kopírující URL přeneslo pouze adresu. V záznamech nejsou hodnoty ani snímky těchto oken. [P1 platí i bez kopírování](FINDINGS.md). Souhrnná pole `.observed.h1` ze začátku měření zachycují celé okno, pole `detailOnly` u opakování izoluje obsah otevřeného detailu. Měření `again-access` má všech šest výsledků, Xvfb při úklidu vrátil kód 5.

## Ceny, čas, důvody

[Stálé klíče a změny](evidence/comparison.json) jsou porovnány po řádcích s třetím kolem. Pro každou pozici jsou uložené očekávání i skutečnost. K hlavní ceně se počítá pouze aktuální nabídka. Například zmínka částky v podmínce se smí zachovat jako `mention`. Při započtení do aktivních cen znamená chybu. Sloupce s chybami se mohou překrývat.

| Řízená sada | Výsledek | Shody / možné rozpory / bez závěru |
|---|---|---|
| [#25](evidence/prices25.json) | 432/432 | 80 / 80 / 272 |
| [První 583](evidence/new-prices.json) | 152/152 závazných, 72 různých HTML kvůli překryvům. [Klíč](evidence/inputs.json) | 24 oddělených omezení má 2 / 2 / 20 |
| [Značky v textu](evidence/split.json) | 32/32 včetně rozdělení slov a částek | 583 zachováno |
| [647](evidence/novel.json) | 768/768, 384 HTML. [12 průchodů v panelu](evidence/extra-ui.json) | 224 / 224 / 320 |
| [Jiskra 731](evidence/independent.json) | 1 024/1 024, 512 HTML. [16 průchodů v panelu](evidence/proof.json) | 304 / 304 / 416 |
| [Severka 753](evidence/variants.json) | 384/384, 192 HTML, měna, DPH, haléře, hranice, přiřazení služeb a kupóny | 96 / 96 / 192 |
| [Struktury a druhé platby](evidence/multiple.json) | 92/100. [18 průchodů v panelu](evidence/multi-ui.json) | 4 ztracené shody, 4 ztracené možné rozpory |
| [Přesun spojek](evidence/logic.json) | 80/96. [12 průchodů v panelu](evidence/logic-ui.json) | 6 falešných shod, 6 falešných rozporů, 2 ztracené shody a 2 ztracené možné rozpory |

- U 731 oproti třetímu kolu klesl počet přidaných aktivních cen 64 → 0, chybějících porovnání 128 → 0. Chybná role aktuální ceny, ztracená hlavní cena, falešná shoda a falešný rozpor jsou v této sadě nulové. 731/769 a podmínka 385 a 965 fungují i v závorce, za dvojtečkou a v součtu, včetně intervalů s DPH či bez ní. Platí také pro zavřené FAQ. [583 přímo v panelu](evidence/editor.json) zůstává jedinou částkou při dvou částkách v podmínce, změna kódu ani interpunkce nevyvolá porovnání. Dva kupóny zůstávají odlišitelné.
- Kontrola důvodů se týká všech protějšků v 1 024 + 768 + 384. U FAQ je před sběrem doložena částka a celý text v zavřeném prvku, u Offer navíc přečtený popis a částka v entitě. U shod a rozporů kontroluji výsledek i formulaci. Při nejistotě ověřuji citaci proti správné straně a zákaz tvrzení o absenci uvedené podmínky. U Jiskry 416 rozdílů správně přiznáno. U 647 rozlišeno 288 rozdílů a 32 nejistých přiřazení kvůli velikosti písmen. U 753 je to 176 a 16. [192 původních Offer](evidence/explain.json) se překrývá s předchozí sadou, 0 nepravdivých tvrzení o chybějící nabídce. V panelu jsem zvlášť zkontroloval skutečnou absenci na obou stranách a jinou podmínku u obou zdrojů. Nové dvě chyby popisují [reprodukce](FINDINGS.md).
- [Historie A](evidence/prices-new.json) 214/214, [matice](evidence/prices-matrix.json) 258/258 podle opraveného klíče, [doplňky](evidence/prices-extra.json) 8/8. V původním `want` je shoda s výsledkem u 254/258, dvojice conflict-683 a conflict-691 měla v obou šířkách uvedeno NONE. Zachovávám i tento sloupec. Původní sada před přeřazením očekávání na omezení byla spuštěna zvlášť, 150/150.
- [Oneplay](evidence/oneplay.json) 48/48 při změně 199 → 249 od půlnoci v Praze 1. 2. 2027, včetně −1, 0 a +1 ms. Rozhoduje viditelná karta. [Samočinný přechod](evidence/period-b-zip.json) u 827 Kč začíná shodou v požadavku 2. Ve vzorku 2 614 ms po hranici je stále 2 a stav outdated. Obnova 3 vrací 827 bez potvrzení z již neplatné nabídky. Čas odběru vzorku není přesná prodleva rozhraní.

## Provoz a srozumitelnost

[Průchod editorky](evidence/editor.json) · [snímek výhradně umělých běžných cen](evidence/readability.png). Sedm nalezených, 0 možných rozporů, 7 bez závěru. Přehled i detail výslovně říkají „Správnost žádné z nalezených cen není ověřená.“ Úspěšné načtení má vlastní sdělení. První Skenovat vyžaduje 1 Tab místo 19, po skenu 0 k Zobrazit a 7 k otevření cen. Návrat fokusu na kartu, bez nového skenu do obnovy. Šířky 1280 × 720, 1366 × 768 a 1440 × 900 bez vodorovného přetékání. Při nízkém okně se poslední řádky čtou svislým posunem.

- [Karty](evidence/sessions-b-zip.json), [navigace, dostupnost a opožděné odpovědi](evidence/navigation-b-zip.json), [12 časných otevření](evidence/early.json) a [U11](evidence/u11.json) ověřují dvě karty s totožnou adresou, zavření, změnu dokumentu, odmítnutí přístupu, vlastní adresu a výběr posledního výsledku. Po zavření zdroje `TAB_CLOSED`, bez starých dat. Při rychlém přepínání vyhrál požadavek 5.
- [CSS a zobrazení](evidence/display-b-zip.json) pokrývá 16 podmínek a šest změn včetně CSSOM bez změny DOM, výměny stylopisu a pozadí. Při přechodu 619 → 641 starý výsledek označen jako zastaralý. Samotná barva výsledek nezneplatní. [Přímé API](evidence/background.json) neukončilo kontrolu před odpovědí. Při stejném stavu vrací current, při změně outdated, při výpadku unconfirmed, poté se zotaví. Měřené čekání 805, 827 a 2 181 ms.
- [Šest skutečných přepnutí](evidence/visibility.json) má celkem 817 viditelných snímků, dvakrát jeden a čtyřikrát dva přechody hidden → visible, se změnou, beze změny i s výpadkem. Žádná stará shoda před odpovědí ani další sken. [Krátké a dlouhé opuštění](evidence/background.json) po změně CSSOM zachytilo skrytou kartu, návrat bez staré shody a nový viditelný text 591. Pozitivní kontrola beze změny obnovila shodu až po odpovědi. Naproti tomu [pokus o skrytí přes Playwright](evidence/return.json) vrátil u obou návratů viditelnost `visible`. Jeho 46 a 17 vzorků starého textu nelze vykládat jako návrat ze skryté karty. [Kontrola samotné viditelnosti](evidence/focus.json).
- [Robots a hlavičky](evidence/headers-b-zip.json) 14/14 včetně 29. února nepřestupného roku, neexistujícího dne v dubnu, konfliktu s hlavičkou, nečitelných pravidel a vypršení platnosti. [Časové hranice](evidence/dates.json) 48/48 pro −1, 0 a +1 ms. [Canonical, viewport, obrázky](evidence/seo-b-zip.json) 10/10 kontrol URL a [čtyři další varianty viewportu](evidence/viewport.json). U tří zobrazených obrazů byly dva měřitelné, jeden nedostupný. Po deduplikaci jeden soubor 31 237 B. Před dotazem HEADERS_NOT_CHECKED. ALLOWED po dotazu znamená povolení dle zjištěných pravidel, skutečnou přítomnost v indexu nepotvrzuje.
- [Kontrakt](evidence/contract.json) 17 pozitivních či hraničních příkladů a 14 odmítnutých neplatných vstupů. [Animovaná počítadla](evidence/counters.json) zachovala rozhodnutí FAIL, FAIL, PASS podle očekávaného nesouladu či shody testované stránky.

## Automatizace a časování

Podrobné vyhodnocení je v [protokolu běhů](RUNS.md).
