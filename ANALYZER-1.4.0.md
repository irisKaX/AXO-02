# Analyzer 1.4.0: jedno rozhodnutí o čase, odstavce FAQ a stejná jednotka

Doplňuje [ANALYZER-1.0.md](ANALYZER-1.0.md) a [ANALYZER-1.3.0.md](ANALYZER-1.3.0.md). Vstupní kontrakt, Collector 1.1.7, stavy a kódy ve výstupu se nemění. Údaje se jen přidávají.

## Posouzení návrhu

Cesta údaje: snímek → karty a ceny (`visible.js`) → deklarace (`graph.js`, `products.js`) → párování nabídky (`offers.js`) a řádků FAQ (`visible.js`) → čas (`validity.js`) → verdikt a důvod (`report.js`).

| Co se opakovaně kazilo | Druh chyby | Rozhodnutí |
|---|---|---|
| O čase rozhodovala nabídka i FAQ zvlášť, každá jinými pravidly | architektura | **Nahrazeno.** Rozhoduje jen `applicability.js`. |
| Platnost byla jeden začátek a jeden konec. „Od 1. 1. do 31. 1. nebo od 1. 3.“ se do ní nevešlo, přesný čas se ořezal na den. | architektura | **Nahrazeno** seznamem období s přesnými mezemi. |
| Sbalená odpověď FAQ se četla jako jeden slepený text, takže se ztratilo, ke kterému řádku datum patří | architektura | **Nahrazeno.** `answers.js` čte odstavce podle uzlů snímku, otevřené i zavřené FAQ stejně. |
| Neurčitý termín nebo podmínka se ve FAQ mlčky přeskočily | implementace | Opraveno, vede k NEOVĚŘENO s důvodem. |
| Počet licencí nebyl součástí jednotky | implementace | Opraveno v `terms.js`. |
| Opsaný stejný JSON-LD blok vypadal jako konkurenční nabídka | implementace | Opraveno v `repeated.js`. |
| Deklarace neuvádí období, licenci nebo společný název | chybějící vstup | Zůstává NEOVĚŘENO s konkrétním důvodem. |
| Test vyžadoval 64 nejistot u 64 totožných kopií jedné nabídky | testovací očekávání | Opraveno, viz [zpráva o kandidátovi](CANDIDATE-1.1.7-1.4.0.md). |

**Zachováno** je čtení ceny z karty, vazba karty na produkt, skupiny slev a skladba výstupu. V nich review ani vlastní zkoušky systémovou chybu nenašly. Úplný přepis by zahodil chování, které hlídají stovky testů, a příčiny by neodstranil lépe.

## Pravidla

1. **Platná cena je cena viditelná v kartě.** Deklarace ji jen potvrdí, nebo vyvrátí.
2. **Každý zdroj předá času stejná tvrzení.** Období uvnitř jednoho tvrzení jsou alternativy, stačí jedno. Různá tvrzení musí platit současně. Prázdný průnik je `CONFLICTING_VALIDITY`.
3. **Meze se porovnají tak přesně, jak je zdroj uvádí.** Den platí celý, okamžik se zónou přesně. Čas bez zóny nic nerozhodne.
4. **Datum ve FAQ platí pro nejbližší seznam nebo tabulku pod ním.** Nepřechází přes další otázku ani pod nadpis jiného seznamu. Datum pod seznamem jej omezí, jen pokud za ním není další cena. „Od 1. 4. se ceny změní“ končí ceny nad větou.
5. **Dvě ceny v jedné větě** o stejném produktu: druhá začíná tam, kde první končí. Je-li mezi nimi jiné jméno, jsou to dvě samostatná tvrzení.
6. **Jednotka zahrnuje počet.** Cena za 5 licencí se neporovná s cenou za jednu ani se nepřepočítává.
7. **Omezení musí být na obou stranách.** „Jen pro studenty“ nebo „jen na 12 měsíců“ v deklaraci, o kterém karta nemluví, znamená NEOVĚŘENO.
8. **Totožná kopie nabídky není druhá nabídka.** Liší-li se v jakémkoli poli, je.
9. **Přepínač varianty** určí produkt jen tehdy, když každá jiná varianta má vlastní kartu a zbylé možnosti se s variantami spárují jedna ku jedné podle názvu. Částka ani pořadí nerozhodují.
10. **Nejnižší cena („od“)** se porovná jen s nejnižší cenou.

Každý neporovnaný údaj má `reasonCode` a `explanation`, porovnání času uvádí `timing.limits` s původním textem a dokladem. Řádky FAQ nově také.

## Kontroly

```
npm run check:issue15                          # 137 vlastních testů a 1 366 kontrol z #15
node tests/issue15/replay.mjs --before git:3fed047      # proti 1.2.0
AXO_ANALYZER=git:4bf61ec node --test tests/issue15/new.mjs   # stejné případy na 1.3.0
node tests/issue15/live.mjs --snapshots <složka> --capture   # 90 stránek, obě verze nad týmiž snímky
```
