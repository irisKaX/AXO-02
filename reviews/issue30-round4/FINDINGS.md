# Reprodukce ve čtvrtém kole

Předmětem je [ZIP z předání](https://github.com/irisKaX/AXO-02/raw/d3133821531b74f0ccdd594cfc8d6940152a8722/AXO-1.5.3-test.1.zip) a stejná revize zdrojů. Následující případy používají místní HTTPS server, nikomu se nepřihlašuji. Cena je vždy viditelná v tarifce. Automatizace spouští skutečnou akci rozšíření na kartě a čte vykreslený panel. [Metoda](METHOD.md) · [výsledky](CHECKS.md) · [živý web](FIELD.md).

## P1 · přihlašovací údaj v titulku před otevřením Inspectoru

**Dopad.** Hodnotu lze přečíst přímo z rozhraní AXO, získat přes čtečku obrazovky a zkopírovat výběrem Title do schránky. Stačí sledovat sdílenou obrazovku. Skutečné přihlašovací údaje nebyly použity.

**Nejmenší postup.** V [privacy4.mjs](privacy4.mjs) stačí rodina `sms` bez kopií. Stránka má H1 „Nabídka“, tarif Proud 741 Kč a pouze v `<title>` text „Pro přihlášení opište @ z SMS“. Symbol `@` označuje čerstvou šestimístnou hodnotu vytvořenou uvnitř procesu. Karta se otevře v novém profilu. Aktivovat ikonu AXO, přečíst záhlaví, rozbalit výběr karet, zavřít ho, Skenovat → Zobrazit → Metadata → Title. Vybrat obsah hodnoty, stisknout Ctrl+C. Následně otevřít Nadpisy a Ceny. Nakonec se v oddělené relaci Inspectoru čte vrácený model.

- Očekávám skrytí před prvním vykreslením, ve všech položkách a přístupných názvech, v citaci, kopii a modelu, současně musí zůstat 741 Kč.
- [První záznam](evidence/first-leak.json) dokládá přítomnost hodnoty v záhlaví, v názvu dokumentu a přístupném názvu již před skenem. Ve výběru, v Title a citaci je celý titulek. Ruční kopie Title obsahovala hodnotu. Nezávislý klient API vrací stejný údaj. [Skupina se stejnou větou a kopií](evidence/access1.json) potvrzuje obě podoby i variantu „K přihlášení do Moje O₂ zadejte @“. [Anglická varianta](evidence/access2.json) prochází stejnou cestou.
- Tlačítko Kopírovat URL zkopírovalo správnou adresu bez údaje. Ve sledovaných síťových událostech a serializaci localStorage/sessionStorage panelu jsem nezachytil přenos ani zápis hodnoty. Obsah vyvolané ruční kopie kontroluji jen v oddělené schránce dočasného Xvfb. Závěr se nevztahuje na interní historii Chromu, jehož zdrojová karta zná vlastní titulek. Příznak čtený z celého okna na kartě Nadpisy může pocházet i ze záhlaví. Samotný výskyt v H1 ověřuji zvlášť uvnitř detailu.
- Hodnoty ani snímky těchto oken se neexportují. Vzory s `@` lze bezpečně použít k reprodukci. Původní očíslovaný účet a druhé zařízení jsou v [prvních čtyřech pozorováních](evidence/first4.json) skryté.

**Příčina.** V [codes.js](../../src/collector/codes.js#L82-L89) první z výrazů `handed` hledá sloveso, hodnotu a teprve za ní účel. Opačné pořadí vyžaduje obrat s „kódem“. Další větve [titleSpans](../../src/collector/codes.js#L115-L161) závisejí na pojmenování tajemství nebo na podobě slova. Čistě číselná hodnota bez slova „kód“ těmito větvemi projde. [Rozbor 20 tvarů](evidence/control.json) ukazuje stejný rozdíl přímo ve funkcích. „Opište @ pro přihlášení“ a „Pro přihlášení opište kód @ z SMS“ jsou chráněny vždy, změna na nejmenší vstup vede k 0/5 ochráněným hodnotám. [Inspector](../../src/inspector/index.js#L53) propustí celý titulek, když ho [ochrana](../../src/collector/privacy.js#L701-L705) ponechala beze změny.

**Doporučení.** Před použitím titulku vyhodnotit v celém sdělení vztah mezi účelem ověření, výzvou k použití a hodnotou bez závislosti na jejich pořadí. Při neurčitosti neukazovat původní text nikde v AXO. Pro stejnou funkci ověřit pre-scan výběr, kopie po skenu i data předaná do modelu. Doplnit kontrolní vstupy bez skutečného přiřazení a s veřejnými cenami. [Předáno do #29](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8310083346).

## P1 · falešná shoda i falešný rozpor při odlišném nároku

U samostatného měsíčního tarifu Severka za **753 Kč s DPH** vložit do karty

```html
<p>Cena platí jen při odběru:</p>
<ul><li>internetu za 364 Kč nebo</li><li>televize za 982 Kč.</li></ul>
```

Pro stejný produkt vložit Offer s měsíční cenou 753 nebo 791 a popisem „Cena platí jen při odběru: internetu za 364 Kč a televize za 982 Kč.“ Alternativně v zavřeném FAQ uvést cenu a stejný seznam s „a“ místo „nebo“. Přes ikonu a Skenovat → Zobrazit otevřít Ceny a nabídky.

| Podmínka na kartě → protějšek | Očekávání při 753 / 791 | Skutečnost při 753 / 791 |
|---|---|---|
| Odrážky, „nebo“ na konci → „a“ v Offer | bez závěru / bez závěru | shoda / možný rozpor |
| Odrážky, „nebo“ na konci → „a“ v FAQ, také opačně | bez závěru / bez závěru | shoda / možný rozpor |
| Odrážky, „nebo“ na konci → „nebo“ v Offer | shoda / možný rozpor | bez závěru / bez závěru |
| Souvislý odstavec, případně spojka na začátku druhé položky, změna „nebo“ na „a“ | bez závěru / bez závěru | bez závěru / bez závěru |

Všude zůstala právě jedna aktuální částka 753. Rozdíl mezi povinností odebrat obě služby a volbou jedné mění nárok. Editorka může přehlédnout skutečný rozdíl nebo prověřovat zdánlivý cenový rozpor u jiné nabídky.

- [Očekávání před měřením](EXPECTATIONS-LOGIC.md) · [generátor](logic.mjs) · [96 měření](evidence/logic.json). 80 správných, 6 falešných shod, 6 falešných rozporů a 4 vynechaná porovnání. Všechny chyby jsou v jedné ze tří struktur. Stejná čísla a slova v kontrolních strukturách prošla.
- [Panel](logic-ui.mjs) · [důkaz z původního ZIPu](evidence/logic-ui.json). Ve výběru 12 průchodů jsou 3 falešné shody, 3 falešné rozpory, 2 vynechané výsledky a 4 správná zdržení. Identita HTML je ověřena podle otisku. Těchto osm selhání nepřičítám k šestnácti podruhé.
- [condition-lists.js, ř. 35–36](../../src/analyzer/condition-lists.js#L35-L36) odstraní „a“, „i“ i „nebo“ na konci položky a vloží čárku. Informaci o volbě nelze v pozdějším kroku obnovit. [Hlášení v #29](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8310206218) · [potvrzení v ZIPu](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8310291246).

## P2 · stejná podmínka v sousedních blocích ztratí porovnání

Pod tarifkou je napsáno

```html
<div>Cena platí jen při odběru těchto služeb:</div>
<div>internet za 364 Kč,</div>
<div>televize za 982 Kč.</div>
```

V popisu Offer stejná věta, v alternativním testu stejná struktura v zavřeném FAQ. U 753 čekám shodu, u 791 možný rozpor. V obou šířkách a u obou zdrojů vrátí AXO „Bez závěru“. Ve vysvětlení podmínka karty končí už dvojtečkou. Při skutečné změně částky podmínky z 982 na 928 je zdrženlivost na místě. [Srovnávací zkouška](multiple.mjs) zachytila 4 chybějící shody a 4 chybějící rozpory. V [celé stovce](evidence/multiple.json) chybí právě těchto 8. Odstavec, řádkové zlomy, seznam a vnořené značky se stejným významem prošly. U skutečných dvou cen zůstalo v obou pořadích obou karet i ve dvou podobách téže karty 753 a 865, nikdy 364 nebo 982 jako další cena.

**Společný návrh pro obě cenové chyby.** [Čtení seznamů](../../src/analyzer/condition-lists.js#L20-L40) vyžaduje ul nebo ol s přímými li. Při přípravě podmínky uchovat členy, spojky a původní zdrojové úseky v pořadí. Pro titulek zakončený dvojtečkou vymezit pokračování také přes sousední řádky v rámci jedné karty, s ukončením při nové sazbě, platbě nebo produktu. Ze stejné reprezentace odvozovat role částek, porovnání i vysvětlení. Změnu „a“ na „nebo“, přesun spojky, členění textu a skutečnou druhou tarifku držet jako související regresní testy.
