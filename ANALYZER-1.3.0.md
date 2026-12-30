# Analyzer 1.3.0: časová platnost deklarované ceny

Doplňuje [ANALYZER-1.0.md](ANALYZER-1.0.md). Vstupní kontrakt, Collector 1.1.7 a sběr se nemění. Snímky, které přijímal Analyzer 1.2.0, přijímá i tato verze. Do výstupu se údaje jen přidávají.

## Příčina chyby

Analyzer 1.2.0 znal jen data ve strukturovaných polích. Datum v názvu nebo popisu nabídky nikdo nepřevedl na mez platnosti, takže nabídka bez polí platila vždy. Číselné datum se přitom ignorovalo a slovní („od 1. února“) se četlo jako „od *částka*“. Dva zápisy téhož dne proto dávaly různý výsledek.

## Jeden doklad o čase

1. [stated-validity.js](src/analyzer/stated-validity.js) je jediné místo, které čte kalendářní meze z věty. Používá ho název a popis nabídky, `PriceSpecification` i odpověď ve FAQ.
2. [validity.js](src/analyzer/validity.js) spojí meze z textu a z polí do jednoho závěru pro každou deklarovanou cenu: `current`, `inactive`, nebo `uncertain`, vždy s důvodem.
3. Porovnání se na čas ptá dřív než na období, roli nebo částku. Závěr je proto stejný v detailu ceny, `OFFER.AMOUNT`, výsledcích i `priceSummary`.

Cena z karty se při tom nikdy nemění.

| Co text nebo pole říká | Uvnitř doby | Mimo dobu |
|---|---|---|
| cena nebo nabídka platí od, do | porovná se | `ANNOUNCED_PRICE`, `PAST_PRICE` |
| aktivace, objednání | porovná se | `UNCERTAIN_VALIDITY`, důvod `OUTSIDE_ACTIVATION` |
| dostupnost služby, `availabilityStarts/Ends` | porovná se | `UNCERTAIN_VALIDITY`, důvod `OUTSIDE_AVAILABILITY` |
| čerpání zvýhodnění | porovná se | `UNCERTAIN_VALIDITY`, důvod `OUTSIDE_BENEFIT` |
| délka smlouvy, dárek, datum dokumentu | cenu neomezuje | cenu neomezuje |
| „prvních 6 měsíců“, „od 7. měsíce“, „do odvolání“ | není kalendářní datum | není kalendářní datum |

Další pravidla:

- Dny se mění o půlnoci v Europe/Prague. Poslední uvedený den platí celý.
- Čte se číselný i slovní zápis, pevné mezery, ISO datum a čas s posunem, rozsah s pomlčkou a zkrácený rozsah („od 1. 2. do 31. 3. 2027“).
- Neexistující den, chybějící rok, čas bez pásma, „od února 2027“, zápor nebo výjimka znamenají NEOVĚŘENO s vlastním důvodem. Nikdy se neberou jako „bez omezení“.
- Různé zdroje se doplňují. Uvádějí-li pro stejnou mez jiný den, výsledek je `CONFLICTING_VALIDITY`.
- Údaj platí jen pro nabídku nebo `PriceSpecification`, ve které stojí. Uvádí-li nabídka víc cen pro různou dobu, použije se jen ta, která platí v okamžiku snímku.
- Budoucí nebo ukončená nabídka není kandidátem, pokud stejnou variantu popisuje jiná, dnes platná nabídka. Na pořadí nezáleží.
- Mluví-li věta s datem o jiné částce, neposouvá deklarovanou cenu. V době, kdy má platit ta jiná částka, je výsledek NEOVĚŘENO (`OTHER_PRICE_APPLIES`).

## Nové údaje ve výstupu

- `context.timing` u `OFFER.*` a `timing` u porovnání ceny: stav, důvod, čas snímku a seznam mezí. Každá mez uvádí pole, původní text, den, zda se použila, a doklad.
- `VALIDITY.ACTIVE` s `propertyKey: "stated"`: platnost uvedená jen v textu. Ohlášená budoucí cena je informace (`NOT_APPLICABLE`), ukončená nabídka varování.
- `explanation` a `candidates` u neporovnané ceny: který důkaz chybí a které deklarované nabídky zůstaly bez karty. Kandidáti se nevybírají podle částky.

## Souvisící opravy

- „S Unity můžete ušetřit 300 Kč“ v textu karty už není druhá cena, která brání porovnání té skutečné.
- Sbalená odpověď ve FAQ spojuje odstavce bez mezery („…ceny:Komfort“). Datum z odstavce nad cenou se teď neztratí. Dřív mohla ohlášená cena platit hned.
- `/ měsíc` na kartě je způsob placení, ne omezení slevy. Nebrání vyřazení nabídky pro jinou dobu.

## Kontroly

```
npm run check:issue14
AXO_ANALYZER=git:3fed047 npm run check:issue14        # stejné testy na výchozí verzi, musí selhat
node tests/issue14/live.mjs --snapshots <složka> --capture --out <soubor>
```
