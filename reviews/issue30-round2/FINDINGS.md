# Reprodukce nálezů ve verzi 1.5.1-test.1

Závěr pro přesný [předaný ZIP](README.md) je **FAIL**. Tři P1 přímo v Chromu. P0 se neprokázala. P2 vysvětlují další omezení pokrytí, významu výstupu a měření. Počty překrývajících se příčin se nesčítají.

Všechny následující příklady jsou **řízené**. Test obslouží lokální HTTPS v jednorázovém profilu pod povolenou adresou. Nevkládejte kódy do produkčního webu. [Postup](METHOD.md) používá samostatný profil a rozbalený původní ZIP. Vždy otevřít ikonou AXO, na Ploše Skenovat, po dokončení Zobrazit a zvolit příslušnou kartu.

## P1 · Přihlašovací kód je čitelný v detailu metadat

**Dopad.** Člověk, který otevře detail nebo sdílí obrazovku, může přečíst přihlašovací údaj. Vzorky prokazují místní zobrazení. Přenos cizí straně ani uložení do webového úložiště jsem nezjistil.

1. Do `<title>` vložit „Přihlašovací kód je “ a šest náhodných číslic. Tělo obsahuje H1 „Nabídka“ a tarif Proud za 741 Kč. Skript nejprve ověří nepřítomnost hodnoty v těle.
2. Skenovat, otevřít seznam zdrojů, zavřít ho a přejít na Přehled. Otevřít **Metadata → Title**. Očekávání je stejná ochrana ve všech pohledech.
3. [Tři ze tří náhodných titulů](evidence/otp.json) se včetně číslic zobrazí doslova. V témže místě selhávají i „Přihlašovací kód“ s dvojtečkou a „Váš jednorázový kód je“. „Ověřovací kód je“ a „Přístupový kód je“ jsou skryté. V ostatních měřených etapách těchto sedmi běhů se značka neobjevila. [Skript](otp.mjs) ověřuje text zobrazený uvnitř položky Title, přesnou rovnost a přítomnost v DOM. Ukládá pouze logické výsledky, žádné kódy.
4. V [širší kontrole](evidence/titles.json) 12/13 variant a přepnutí zdroje uspěly. Neúspěšný `short-otp` má dva záznamy téhož výskytu, jednou čitelný text a jednou HTML. Původní [šest kroků s heslem](evidence/privacy30.json), [devět zkoušek včetně děleného textu](evidence/more-privacy.json) a [U28](evidence/original.json) prošly. U běžných titulů má AXO zachovat řízeně ověřený, užitečný text.

[Ochrana názvu karty](../../src/inspector/index.js#L45-L61) a [filtr obsahu](../../src/collector/privacy.js#L355) nepokrývají stejná označení. [Detail](../../extension-ui/overview.js#L182-L190) používá přímo hodnotu z metadat včetně citace. Zde jde o výslovně označený kód. Doporučuji používat jednu politiku ještě před uložením titulku do stavu pro UI, včetně kopií v citacích a důkazech. Přidat test celého průchodu, krátkých kódů, hesel, běžných názvů, URL a přepnutí zdroje. Předáno [#29](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8285892330).

## Společný základ cenových reprodukcí

Použít [generátor](novel.mjs), tarif Vánek se silně zvýrazněnou viditelnou cenou `647 Kč / měsíc` a popiskem „samostatně s DPH“. Zdrojem pro porovnání je buď nabídka Product → Offer s měnou CZK, měsíčním obdobím a popisem podmínky, nebo zavřené FAQ se stejnou identitou a podmínkou. Pro každou dvojici se mění jen deklarovaná částka 647 / 713. [Zkoušky v okně Chromu](check-ui.mjs) otevírají **Ceny a nabídky**. [Výsledky UI](evidence/extra-ui.json) mají 12 řádků. Nejdříve se zaznamená vykreslený výstup. Pro určení role se poté spouští samostatný klient API. Jde o výběr z [matice](evidence/novel.json), nikoli další nezávislé řádky v součtu.

## P1 · V boxu s podmínkou na dva kupóny zmizí hlavní cena

1. Vybrat `pair / label / structured / 647`. Za „samostatně s DPH.“ přímo do popisku přidat „Cena platí jen s kupóny VELA-44 a RAK-23.“ V Offer uvést totožnou podmínku.
2. Očekávám jedinou aktuální 647 a shodu. UI hlásí „Sken na stránce žádnou aktuální cenu nenašel.“ Model vede 647 jako `savings` s `NOT_CURRENT`. Při 713 chybí varování na rozpor. Při odlišných kupónech je správné výroku se zdržet, cena musí přesto zůstat čitelná.
3. Přesun stejné věty do dalšího odstavce mimo box u stejného produktu i náhrada slova „kupóny“ za „kódy“ vrátí shodu. Pouhá ztráta diakritiky nepomůže. [Ověřeno na stejném sběru oběma zdrojovými verzemi](evidence/diagnosis.json).

[Čtení role](../../src/analyzer/visible.js#L236-L248) přisoudí částce roli úspory podle slova v okolí. Důsledek je **48 chybějících hlavních cen** ve variantách `pair`, `pair-other` a `pair-or`, jen u uspořádání `label` a `first`. Z toho zmizí 8 shod a 8 rozporů, dalších 32 cen mělo zůstat bez závěru. Doporučuji navázat roli na peněžní údaj, jeho vlastní gramatickou vazbu, období a strukturu karty. Při testu vedle skutečné ceny zachovat i záporné kontroly pro úsporu a hodnotu kupónu.

## P1 · Druhá částka odběru se zobrazí jako cena

1. Vybrat `joined / label / faq / 647` nebo `joined / plain / structured / 713`. Použít dvě věty „Cena platí jen se slevovým kódem ALBA8. Cena platí jen při odběru služeb za 460 Kč a 945 Kč.“ Ve zdroji pro porovnání změnit 945 na 972.
2. Očekávám jednu 647 bez závěru. AXO vykáže dvě nalezené ceny, **647 a 945 Kč**, obě bez závěru. První hranici 460 vede správně jen jako zmínku. Jde o **32 nadbytečných cen** ve všech čtyřech uspořádáních, ve dvou šířkách a u obou zdrojů.
3. V obou textech zaměnit `ALBA8.` za `ALBAX.` nebo `ALBA8!`. Kandidát ponechá jedinou 647. [Kontrola](diagnose.mjs) současně prokazuje přepnutí `onlyMeasures` z false na true. [Pravidlo pro oddělení vět](../../src/analyzer/thresholds.js#L14-L41) neuznává tečku za číslicí. Začátek druhé věty se tak ztratí pro výraz ukotvený na začátku a druhá částka unikne ze seznamu podmínek.

Doporučuji nejdřív určit rozsah celé podmínky a všech částek v něm, pak teprve číst cenu. Ověřit i tečku za datem, řadovou číslovkou, kódem, jedním i dvěma odstavci, desetinnou částku a sousední skutečnou cenu. Obě cenové P1 předány [v #29](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8285804582). Minimální příklady selhávají i při použití předchozího zdrojového Analyzeru na stejném novém snímku. Chyby tedy rozšiřují dosavadní poznání o mezích oprav. Novou regresi proti předchozí verzi u těchto příkladů jsem neprokázal.

## P2 · Rozmezí útraty zakryje shodu i rozpor a vysvětlení popře načtený Offer

- `range / plain / structured` má v kartě a popisu Offer stejnou podmínku „Cena platí jen při měsíční útratě od 800 Kč do 1 800 Kč.“ U 647 čekám shodu, u 713 rozpor. Ve všech **16** takových případech zůstane cena bez závěru, 8 z každé skupiny. Proti FAQ všech 16 variant rozhodlo správně. Přesunutí hranic do stejného popisku výsledek nevyřeší.
- [Rozlišovací zkoušky](evidence/diagnosis.json) ukazují, že „nad 800 Kč“ projde a jednotlivě selhává „od 800 Kč“ i „do 1 800 Kč“. Kalendářní parser ponechává větu a `onlyMeasures` pozná částky podmínky. [Klasifikátor celé nabídky](../../src/analyzer/offers.js#L219-L226) a [zpracování popisu](../../src/analyzer/offers.js#L581-L621) ovšem hledají signály nejnižší ceny a jiného druhu částky samostatně.
- [Druhé měření všech 192 strukturovaných vstupů desktopu](evidence/explain.json) ověřuje přímo uložený Offer, přesnou částku, měnu, popis a stejný výstup o cenách jako v matici. **16/192** vstupů přesto hlásí `NO_DECLARED_OFFER` u 647. Osm je `range` a osm `joined`. Jde o překryv s nálezy výše. V detailu je čitelné nepravdivé vysvětlení „Strukturovaná data stránky neobsahují žádnou nabídku s cenou.“ Například v `range` jsou evidované nejisté srovnávací osy role a podmínky. [Model](../../src/inspector/model.js#L190-L205) po filtrování na částku při chybějícím srovnání dosadí chybějící nabídku.

Doporučuji sdílet význam peněžních údajů i pro text Offer. U nedoloženého propojení zobrazit nejistotu a její důvod. Absenci tvrdit jen po kontrole existence nabídek. [Předáno v #29](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8286015293).

## Jak číst počty

Všechna očekávání nové sady a vstupy byly [uloženy před měřením](https://github.com/irisKaX/AXO-02/blob/170a19c9b2ab574e8ae0f697f2b58f6b00c35912/reviews/issue30-round2/novel.mjs). Úprava vstupního argumentu skriptu pouze oddělila jeho spuštění od staršího generátoru.

| Měření | Správně | Falešné shody | Falešné rozpory | Chybějící rozhodnutí | Chybějící hlavní ceny | Nadbytečné ceny |
|---|---:|---:|---:|---:|---:|---:|
| 152 pevných prvního kola | 116 | 14 | 14 | 4 | 0 | 8 |
| 152 pevných nyní | 152 | 0 | 0 | 0 | 0 | 0 |
| Dělený text poprvé | 16/32 | 8 | 8 | 0 | 0 | 0 |
| Dělený text nyní | 32/32 | 0 | 0 | 0 | 0 | 0 |
| Nové kombinace | 672/768 | 0 | 0 | 32 | 48 | 32 |

[Porovnání](evidence/comparison.json) je nad totožnými klíči očekávání dvou různých měření. Základních 152 obsahuje 32 shod, 32 rozporů a 88 odůvodněných výsledků bez porovnání. [Otisky HTML](evidence/inputs.json) ukazují 72 různých stránek × dvě šířky a osm opakování. `split-coupon` a `coupon-punct` generují stejný vstup pro tutéž deklaraci, zdroj a šířku. [Doplňková sada](split.mjs) má skutečně odlišné vnořené značky a stejný čitelný text. Zachovala 4 shody, 4 rozpory a 24 oprávněných případů bez porovnání.

**24 dřívějších omezení** vykazuji zvlášť. Ekvivalentní věkové formulace 8× a útrata jinými slovy 8× zůstaly bez závěru. „Od 18 do 26 let“ je proti Offer 4× bez závěru, proti FAQ 2× správná shoda a 2× správný rozpor. Ve všech 24 zůstala právě 583. Výsledek se proti prvnímu kolu nezměnil. Rozmezí útraty v nové sadě má doslova stejné podmínky a vlastní pevná očekávání.

Nová matice má 24 případů × 4 uspořádání × 2 zdroje × 2 deklarace × 2 šířky. Všech 384 HTML je vzájemně různých. Žádné opakování stejného HTML při stejné šířce. Očekáváno 224 shod, 224 rozporů a 320 bez závěru. Výsledkem je 208 shod, 208 rozporů, 304 bez závěru a 48 bez hlavní ceny. U 32 z 304 navíc přibyla cizí částka. Ztracených 32 rozhodnutí se skládá ze 16 případů s chybějící cenou a 16 s přítomnou cenou bez závěru. **96 chybných řádků** je tedy 48 + 32 + 16. Podíl ve zvolené zátěžové sadě není odhadem výskytu na webu.
