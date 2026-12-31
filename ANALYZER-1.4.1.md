# Analyzer 1.4.1

Navazuje na [1.4.0](ANALYZER-1.4.0.md). Výstup zůstává 1.0, UI se nic nemění. Collector 1.1.7 je beze změny, žádná chyba se u něj neprokázala.

## Proč vznikl

Pro #17 vznikla sada formulací ([tests/issue17/fresh.mjs](tests/issue17/fresh.mjs)), jejíž očekávání jsem zapsal a odeslal před prvním spuštěním (commit 6a4a873). Verze 1.4.0 v ní měla 36 správných a 11 chybných výsledků ze 47. Šlo o skutečné chyby, čtyři druhy vedly k falešné shodě.

| Co 1.4.0 dělala | Příklad | 1.4.1 |
|---|---|---|
| Popření platnosti nečetla jako konec | „Od 1. 2. už tato cena neplatí.“ | Neověřeno, podmínka se nepodporuje |
| Cenu s podmínkou z FAQ nebo dat srovnala s cenou bez ní | „jen při online objednávce“, „za podmínky převodu čísla“ | Neověřeno, pokud podmínku neuvádí i karta |
| Přešla hodinu konce před tečkou | „do 28. 2. 2027 20:00.“ | Hodina platí |
| Den v týdnu před datem, popisek „bez DPH“, počet licencí, jednorázový poplatek a věk „do 26 let“ zbytečně bránily srovnání | „od pondělí 1. 2.“ | Srovná se |

Podmínky čte nově jedno místo, `src/analyzer/restrictions.js`, společné pro data i FAQ.

## Úpravy očekávání, které je třeba posoudit

- **Nová sada:** u dvou případů jsem opravil vlastní očekávání, protože bylo chybné (hodina bez zóny uprostřed platného období, cizí nabídka ve stejném produktu). Oba jsou v souboru okomentované. Dřívější znění tu uvádělo i třetí úpravu, historie souboru ale dokládá jen tyto dvě (#19, T1). Po prvním běhu jsem doplnil další případy, celkem jich je 71.
- **`tests/reference/regression.mjs`, 64 kopií** (změna z 1.4.0): shodné kopie jedné nabídky jsou jedna deklarace, proto test limitu 64 dává každé nabídce vlastní číslo. Samostatně se ověřuje, že 64 stejných kopií dá jeden výsledek a 63 zaznamenaných duplicit. Různé nabídky se stejnou částkou se neslučují, hlídá to šest případů „same amount“ v nové sadě.

## Chyba, kterou odhalila až úplná kontrola

První podoba opravy zadržela dvě správně srovnané ceny s názvem „cena při přechodu z tarifu…“. Našel to `tests/reference/check.mjs`. Pravidlo jsem zúžil na „platí při…“ a kontrolu zopakoval, ztracené nejsou žádné. Očekávání se neměnila.

## Překryv sad

| Sada | Kontrol | Společné texty s ostatními |
|---|---:|---|
| #15, přehrání review | 1 366 | 4 s #14, 7 s doplňkem #15, 4 s novou |
| #14 | 243 | 4, 1, 1 |
| #15, doplněk | 137 | 7, 1, 5 |
| #17, nová | 71 | 4, 1, 5 |

Sada #15 nese mnoho kombinací stejných textů, počty kontrol proto nejsou počty nezávislých formulací. Texty jsem porovnával doslovně, podobná věta s jiným datem se počítá jako odlišná.

## Živý web O₂, 30. 12. 2026

- **24 známých stránek**, nově pořízené snímky, počítač i mobil: 154 ze 180 srovnaných, 0 falešných výsledků, žádný verdikt se proti 1.4.0 nezměnil.
- **90 stránek z #15** nad 540 uloženými snímky z téhož dne: 342 shod s daty a 113 s FAQ, stejně jako 1.4.0.
- **26 dříve neověřených výskytů:** u žádného se verdikt ani důvod nezměnil. Seznam a důvody jsou v [CANDIDATE-1.1.7-1.4.0.md](CANDIDATE-1.1.7-1.4.0.md#co-zůstává-neověřené). U Microsoftu chybí v datech O₂ období, u Smart TV doložená vazba na nabídku s televizí, u NEO+ délka akce, u Copilota si název nabídky odporuje.
- **Oneplay Komfort:** platí viditelných 199 Kč, oznámených 249 Kč od 1. 2. 2027 je jen budoucí cena.

Je to vlastní ověření, ne nezávislé review.

## Omezení

Neznámá česká formulace podmínky může dál projít nepoznaná. Nová sada to ukázala: na 1.4.0 selhala téměř čtvrtina z nich.
