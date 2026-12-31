# Nálezy podle rizika a podmínky pro další přejímku

A je základ z #18. B a C jsou verze z #21 bez snímků a se snímky. Vše platí pro [připnuté revize](README.md). C sdílí cenový a analytický kód s B. Kde se měřila jen základní verze, vyznačuji to. Následující návrhy jsou podmínkami pro nové ověření, žádný není aplikovanou změnou.

Nenašel jsem doložený P0. P1 znamená nebezpečí chybného redakčního rozhodnutí nebo zachycení neveřejného obsahu. P2 je chybný dílčí údaj, dopad na práci se zdrojovou kartou či nespolehlivá kontrola. P3 je omezení výkladu nebo měření. Pořadí vyjadřuje riziko, četnost cílených scénářů není četností na webu.

## P1 · Dvě částky se srovnají i při jiných podmínkách

**A, B.** Vytvořit měsíční nabídku Jiskra za 827 Kč s DPH pouze pro ISIC na kartě a obecnou nabídku se stejnou cenou v JSON-LD. Model potvrzuje shodu. Změnit cenu v datech na 854 a vynutit kód na kartě. Model hlásí rozdíl +27. V opačném směru stačí obecná karta a požadavek kódu ve druhé větě téže odpovědi FAQ. Výsledek závisí i na umístění negace kolem cenovky. [Nové vstupy](prices.mjs) a [rozdělení 214 případů](REGRESSIONS.md). Důkaz o ceně na stránce byl v těchto případech zachován.

V [offers.js](../../src/analyzer/offers.js#L613) se podmínka bere z názvů a popisů deklarace. [Ověření](../../src/analyzer/offers.js#L1134) hledá odpovídající důkaz na kartě jen pro požadavek, který má už v deklaraci. [mentioned](../../src/analyzer/restrictions.js#L104) potvrzuje výskyt slov. To nevyloučí další omezení na druhé straně. Proti tomu [viditelný text a FAQ](../../src/analyzer/visible.js#L800) používají omezený okolní text ceny. Hranice věty nebo rozdělení bloku může podmínku odpojit.

U obou stran určit stejným postupem produkt, variantu, závazek, segment, jednotku, daň, čas a rozsah každé podmínky. Porovnat až po oboustranném ověření. Při nejasném rozsahu vrátit neověřeno s důvodem. V testech obracet strany, přesouvat stejnou větu mezi sourozenci, dopředu i za částku a kontrolovat také zachování 30 oprávněných shod a 30 rozdílů.

## P1 · Stará cena po změně viditelnosti

**Originály A a B.** V jednom dokumentu přepnout dvě nabídky 827 a 854 přes třídu s `opacity:0`. Text vrácený innerText se nezměnil. I po čekání a `checkFreshness()` se vrací `done/current` s 827 a shodou. Obnovení přečte 854 a neshodu. Při opačné změně přes atribut style zůstane stará neshoda. [Reprodukce](transitions.mjs), [A](evidence/sessions-a-zip.json), [B](evidence/sessions-b-zip.json).

[watch.js](../../src/inspector/watch.js#L29) používá pro kontrolu zobrazení hlavně text. [Collector](../../src/collector/visibility.js#L121) zohledňuje i průhlednost předků. Oba potřebují stejné vstupy o skutečné viditelnosti relevantních prvků. Při možné změně ihned zrušit jistotu a před opětovným potvrzením přepočítat dotčené prvky včetně změn CSS předků. Doplnit kontrolní změny pouhé barvy a přepnutí velikosti okna. Samotné zkrácení čekání nevysvětlí rozdíl po ruční kontrole.

## P1 · Překročení platnosti bez změny stránky

**Originály A a B.** `validThrough` leží 15 s za začátkem pokusu. V reálném čase ještě 3 254 a 3 286 ms za hranicí po výslovném ověření hlásí panel `current / match`. Teprve nový sken přejde na `PAST_PRICE / unverified`. [Reprodukce](boundary.mjs), [A](evidence/period-a-zip.json), [B](evidence/period-b-zip.json).

Výpočet k okamžiku sběru je správný. Kontrola dokumentu nepřepočítává samotný čas. U výsledku evidovat nejbližší začátek či konec použitého období, při jeho dosažení stáhnout výrok a znovu jej ověřit. Totéž při návratu k pozastavenému panelu. Totéž se přímo projevilo u expirace pravidel robots v B. Samostatně testovat snímek před mezí, na mezi, po ní a otevřený panel při přechodu.

## P1 · Zelená navzdory nejasnému omezení indexace

**B, složka a originál.** Přidat `unavailable_after: neurceno` do meta robots a ověřit hlavičky odpovědí 200 bez zákazu. Detail má stav invalid, souhrn přesto `ALLOWED / green`. Platí i pro chybný termín v HTTP. Pouze ve složce jsem přidal dvě fyzická pole X-Robots-Tag. Po `bingbot: noindex` následuje obecný prošlý termín. Po spojení polí prohlížečem AXO vztáhne druhé omezení jen na předchozího robota a vrátí zelenou. Správné je alespoň upozornění na nejasný rozsah. Ověřený prošlý termín a jednoznačný zákaz pro Googlebot jsou červené. Samotné nofollow není zákaz indexace.

[Čtení data](../../src/inspector/seo.js#L25) neoznačí neplatné omezení příznakem restrictive, [rozhodnutí](../../src/inspector/seo.js#L62) právě tento příznak vyžaduje. Dát přednost známému zákazu, u každého nečitelného omezení nebo ztracené hranice pole označit nejistotu a její zdroj. [Vstupy](seo.mjs), [deset ze složky](evidence/seo-b-source.json), [devět z originálu](evidence/seo-b-zip.json). [Novější větev](FOLLOWUP.md) má zde dílčí ověřenou opravu.

**Další projev při otevřeném panelu.** V [původním B](evidence/navigation-b-zip.json) jsem v DOM nastavil bezchybné ISO datum o 15 sekund později, hned zkontroloval hlavičky a čekal. Poté jsem zopakoval ověření aktuálnosti i anonymní GET. Ještě 2 766 ms po mezi byl stav current a barva zelená. Po obnovení byl výsledek červený EXPIRED. [Skript](navigation.mjs) současně prokazuje správnou reakci na změnu base a rozlišení navigační odpovědi a následného HTTP dotazu. Termín musí zneplatnit i výrok odvozený z dosud otevřeného dokumentu, a to i kdyby se jeho obsah neměnil.

## P1 · Na snímku je obsah přihlášeného uživatele

**C, složka i originál.** V kontrolovaném HTTPS serveru na stejné cestě vracet 200, bez relace modrou přihlašovací stránku, s umělou relací červenou neveřejnou zónu. Odpovědi jsou private, no-store, liší se podle Cookie. Anonymní kontrolní GET neobsahuje relaci. Skutečná navigace dočasné karty ji použije. Dekódovaný bod je v kontrole [31,77,215], s relací **[233,46,74]**. Oba profily `ready` bez omezení. Ověřeno bez skutečných účtů či osobních dat. Zachycení bylo prokázáno, přenos soukromého obrázku mimo prohlížeč prokázán nebyl.

[Kontrola adresy](../../src/inspector/index.js) a [vykreslení](../../src/inspector/previews.js) mají různé kontexty přihlášení. Projektový P13 správně zastavil přesměrování. Stejné URL a dva stavy 200 nezaručují shodu obsahu. Vyžadovat oddělené vykreslení bez uživatelské relace pro dokument, skripty, podzdroje i úložiště. Při nemožnosti izolace snímání odmítnout. Ověřit i souběžnou existující relaci a následné stažení, zrušení a úklid. Samotný souhlas s debuggerem tuto vadu neřeší.

[Test](capture.mjs), [C složka](evidence/capture-c-source.json), [C originál](evidence/capture-c-zip.json), [B bez akce](evidence/capture-b-zip.json). Odvolání blob URL a úklid karet prošly.

## P2 · Dílčí výsledky a kontrolní postupy

- **Adresy a Link, B.** Při base `/novy/` pro `https:plan` Chrome vrátí `https://www.o2.cz/novy/plan`, AXO `https://plan/`. Chybný je i případ s jedním lomítkem. [readAddress](../../src/inspector/seo.js#L80) zkouší nejdřív adresu bez základny. Rozlišit syntaktickou klasifikaci a výpočet výsledné adresy podle skutečné základny. V HTTP Link nestačí hledat podřetězec rel=canonical v názvu odkazu s rel=alternate. U parametru anchor vztah k jinému dokumentu neaplikovat na právě kontrolovanou stránku. Vrátit jen skutečné relace po parsování jednotlivých parametrů. [Měření proti Chrome](evidence/seo-b-zip.json).
- **Viewport, B.** `width=device-width, initial-scale=xxx` vrátí v detailu chybu, ale souhrn valid, protože [parser](../../src/inspector/seo.js#L153) našel jednu dobrou položku. V souhrnu zachovat částečnou neplatnost. [Čtyři samostatné příklady i v dalších revizích](evidence/viewport-followup.json).
- **Změna přiblížení, C.** V plném [P09](evidence/p09.txt) u ZIPu zdroj přešel z 800 CSS px / 1,5 na 1200 CSS px / 1. Fokus a šířka snímku zůstaly správné. Ve složce test prošel. Stejná ztráta nastala podruhé v [úplném běhu s nově sestaveným ZIPem](evidence/p09-rebuild.txt). U [tří izolovaných opakování ZIPu](evidence/p09-repeats.txt) i [vlastní kontroly](evidence/zoom-c-zip.json) se chyba neopakovala. [Vlastní skript](zoom.mjs) měří na jiném rozměru Xvfb a sleduje i změny zoomu, jednou bez snímání a třikrát s ním. [Nastavování zoomu](../../src/inspector/previews.js#L225) mezi navigací a jejím dokončením je podezřelé místo. Přesná příčina dosud není prokázaná. Izolovat nastavení od původního webu, ověřit rozsah po dokončení navigace a znovu testovat při dalších kartách stejného webu.
- **Průkaznost živé kontroly, B.** V L01 prošly tři stránky, ačkoli hlavičky na všech třech zůstaly nezjištěné. Vyžadovat provedení dané akce, vazbu na platný výsledek a konečný stav, jinak počítat nedokončené měření zvlášť. [Vlastní běh a srovnání](FIELD.md).
- **Překročení časových mezí.** Část projektových bran doběhla s chybou. Zachovat jejich skutečné výsledky a měřit prodlevu smyčky událostí i nároky samotného výpočtu. U animací kontrolovat skutečný konec, u limitů odezvy dodržet stávající mez. [Měření](TESTS.md).

## P3 · Co musí být zřejmé z popisku

Anonymní HTTP dotaz je pozdější měření, dynamická stránka může být v mezidobí jiná. Velikost souboru, komprimovaný přenos a celkový síťový provoz mají různé významy. Také náhled z dalšího načtení může zachytit jiný stav než analýza. U každého zdroje ukázat čas a rozsah, při absenci důkazu důvod nedostupnosti. [Pravidla zobrazení včetně dostupných akcí](DASHBOARD.md).
