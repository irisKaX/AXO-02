# Přejímka jádra AXO 1.3.3-test.1 · FAIL

[Issue #25](https://github.com/irisKaX/AXO-02/issues/25) · měřeno 1. 1. 2027 · [přesný základ PR #21](https://github.com/irisKaX/AXO-02/tree/7f18ae3e903e7c05e6858a29149a280fc81355d0) · [původní ZIP](https://github.com/irisKaX/AXO-02/raw/7f18ae3e903e7c05e6858a29149a280fc81355d0/AXO-1.3.3-test.1.zip).

**Interní UI lze připojit pro práci s výsledkem skenu k uvedenému času.** V tomto balíčku nelze bezpečně potvrzovat aktuální stav, správnost nabídky ani povolení indexace. K plnému schválení a vydání chybí vyřešení tří P1 a ověření oprav v jednom balíčku. Nové UI z #26 vyžaduje samostatnou přejímku.

[Podmínky připojení UI](UI.md) · [nálezy, reprodukce a opravy v novějších zdrojích](FINDINGS.md) · [veřejné URL a latence](FIELD.md) · [příkazy a prostředí](METHOD.md) · [přepočet důkazů](verify.py).

## Rozsah a výsledky

Commit `7f18ae3e903e7c05e6858a29149a280fc81355d0` již obsahuje [a29d83a z #18](https://github.com/irisKaX/AXO-02/commit/a29d83aff1953d951ecfbb9e878aaf85efa4b082). Žádný další přenos. SHA-256 základního ZIPu `8ada5b23624e2bbd62a2057c3f922facfdeee9bfa2a6e88db9e581d574342c80`. Collector 1.1.7, Analyzer 1.4.3, rozhraní 1.1, Chrome MV3.

| Oblast | Verdikt | Podklad |
|---|---|---|
| Původ, sestavení, oprávnění | **PASS** | Nezávislá kopie z GitHub Contents, blob z gitu a nové sestavení shodné. Devět souborů odpovídá složce. Pouze activeTab a scripting, bez trvalého přístupu k webům. [Otisky](evidence/integrity.json) |
| Projektové sady | **PASS** | [17/17 offline, 121/121 rozhraní](evidence/gates.json). Vždy 24/24 K a 11/11 N ze složky, originálu i opětovně vytvořeného ZIPu. [Přesné kroky](METHOD.md) |
| Ikona, autorizovaná karta, zdroj, překrytí, zavření, obnovení | **PASS** | [K00–K23](evidence/K-original.json), [stejná URL, poslední odpověď, změny hlaviček i souborů](evidence/N-original.json), [sekvence včetně vítězného požadavku 5](evidence/sessions-b-zip.json). Po odchodu na jiný web chybí oprávnění, pozdní odpověď nic nevrací zpět. |
| Jiná nepovolená karta a ručně zadaná URL | **PASS** | Správné odmítnutí PERMISSION_REQUIRED a NO_SOURCE_TAB, bez dat. Výběr sám neuděluje oprávnění. Přímý sken z textu adresy rozhraní nepodporuje. |
| Rozhraní, identity, důkazy | **PASS** | [17 příkladů, 14 odmítnutých porušení vazeb, ztráta přístupu a pozdní potvrzení](evidence/contract.json). [Skutečná složka](evidence/native-source.json) i [originál](evidence/native-zip.json) drží devět sekcí a páry částek. Při přechodech mezi záložkami a filtrech stále jen jedno volání analýzy. Nové odběry, ukončení a životní cyklus v [záznamu klienta](evidence/freshness-b-zip.json). |
| Opakování historických cen | **PASS** | [214/214, 258/258 podle průniku období, 8/8](evidence/prices.json). Shoda #18 a #21 po řádcích, žádná ztráta oproti 1.4.1. |
| Přednost tarifky, FAQ a čas Oneplay | **PASS** | [48/48 dalších řízených případů](evidence/oneplay.json), dvě šířky a různé zdroje, před i po změně. [Veřejný web](FIELD.md) samostatně. |
| Srovnatelnost podmínek | **FAIL P1** | [320/432 správně](evidence/prices25.json). 56 falešných shod a 56 falešných neshod u rozdílných podmínek. |
| Aktuálnost viditelné ceny | **FAIL P1** | Běžná záměna přes třídu či atribut funguje. [Změna jen přes pravidla CSS](evidence/display-b-zip.json) ponechá 619 jako aktuální i při viditelných 641. Dokončení checkFreshness není potvrzení kontroly. |
| Běžný konec platnosti ceny a robots bez změny DOM | **PASS** | [Cena](evidence/period-b-zip.json) i [indexace](evidence/navigation-b-zip.json) automaticky zastarají, po obnově nový výsledek. N10 zahrnuje i HTTP. |
| Přesně poslední milisekunda platnosti | **FAIL P2** | [Čtyři případy](evidence/prices25.json) se správným výrokem a chybějícím termínem přehodnocení. |
| Canonical a viewport | **PASS** | Deset sestav v [originálu](evidence/seo-b-zip.json) a [složce](evidence/seo-b-source.json), shoda s adresou Chrome, řešení přes base, relativní adresy, Link s uvozovkami a anchor. [Čtyři viewporty](evidence/viewport.json), smíšené vstupy správně partly-invalid. |
| Kontrola hlaviček | **PASS** | Oddělený GET až na pokyn, bez relace a Refereru. [Starý zákaz z požadavku 16 s prodlevou 2,6 s nepřepíše 17](evidence/headers-b-zip.json). [Navigace 404](evidence/navigation-b-zip.json) je PAGE_ERROR. |
| Rozhodnutí robots | **FAIL P1** | Původní opravy fungují. V rozšířené sadě 10/14 správně, čtyři neexistující termíny končí zeleným ALLOWED. |
| Obrázky a nedostupná data | **PASS** | [Kontrolní soubor](evidence/seo-b-zip.json) 31 237 B, kódované tělo 224 B, přenos 524 B. Dvě užití znamenají jeden soubor. Dvě nevybrané varianty NOT_SELECTED, třetí host NOT_EXPOSED s neznámou velikostí. Změnu hustoty a varianty ověřují N01–N03. |
| Soukromí a zákaz snímků | **PASS** | [9 + 9 scénářů](evidence/privacy.json) bez výskytu hledaných hodnot, [chráněná adresa](evidence/confidential-b-zip.json) bez opětovného požadavku. [Odmítnutí snímků](evidence/capture-b-zip.json) bez dalšího požadavku, obrázku či nové karty. |
| Veřejné O2 a měření času | **PASS** | [4 adresy, 6 pozorování](FIELD.md), 47/47 vykázaných částek ve viditelném prvku, 42/42 validních událostí, 426/426 vybraných zdrojů. Od ikony 773–1 252 ms. Bez garance úplnosti webu či výkonu na jiném zařízení. |
| Fyzický telefon, Windows, macOS a samostatná kontrola 12 velikostí bez jednoznačného údaje prohlížeče | **BLOCKED** | K dispozici Linux, mobilní rozměry a nezávislé srovnání 327 z 339 změřených výskytů. Další platformy nejsou podmínkou tohoto zadání. |

## Jak číst klíč cen

Při [258 reprodukcích](evidence/prices-matrix.json) se před vyhodnocením kontroluje všech sedm vstupních polí #19 včetně původního `want`. Doslova 254/258. V případech conflict-683 a conflict-691 je začátek Offer 14. 7. 2027 v 09:17 pražského času a jeho UnitPriceSpecification ve 13:43. V poledne 14. 7. platí jen první podmínka. V poledne následujícího dne už obě. Pro průnik platností proto [předem popsaný klíč #23](https://github.com/irisKaX/AXO-02/blob/ff686d82603e224b81cbed5a5754b9ca4857d475/reviews/issue23/REGRESSIONS.md) očekává u dvou cen ve dvou šířkách shodu 683 a rozdíl proti 691. Původní sloupec zůstává. Získáno 56 shod, 64 neshod a 138 případů bez výroku. [Osm doplňků](evidence/prices-extra.json) stále odlišuje nerozhodnutelný spor od různých zápisů stejných okamžiků.

V [214 případech z #23](evidence/prices-new.json) je 30 shod, 30 neshod a 154 bez výroku. Každý snímek dostal shodně Analyzer 1.4.1, 1.4.3 z #18 i 1.4.3 z #21, vždy s vlastním modelem. Kontrola ověřuje i přesnou protistranu, rozdíl, existenci obou důkazů, rozpory proti výsledkům a viditelnou částku v modelu. Počty zahrnují více okamžiků a rozměrů stejné nabídky.

Viditelných 199 Kč v tarifce se změnou ve FAQ nepřepíše. O 1 ms před 1. 2. 2027 00:00 v Praze je 249 oznámení. Na hranici a po ní znamená stále viditelných 199 proti již platným 249 rozdíl +50 Kč. Při změně tarifky na 249 se FAQ shoduje. Rozporná strukturovaná data mají vlastní výsledek.

## Další rozhodnutí

1. **Nyní** připojit tok Dashboard → Skenovat → Zobrazit → Přehled v interním režimu podle [pravidel stavů](UI.md). Zachovat autorizovanou kartu a průběžný odběr. Ukazovat čas skenu, důkazy, nejistoty a Obnovit. Nepropagovat automatické závěry o shodě ceny, aktuálnosti a povolení indexace.
2. **Před vydáním** prověřit v jediném kandidátu nové porovnávání podmínek a kalendářní validaci, ověřit bezpečné zneplatnění cen při změně vykreslení a přepočet na konci platnosti. Zopakovat všechny brány i hraniční zkoušky a přijmout nový ZIP s UI proti jeho vlastnímu SHA. [Dílčí úspěchy novějších revizí](FINDINGS.md#posuny-během-přejímky-oddělené-od-verdiktu) neplatí zpětně pro tento ZIP. Varianta se snímky zůstala mimo rozsah.
