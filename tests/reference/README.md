# Nezávislá referenční sada AXO

Nástroj porovnává výsledky AXO s tím, co na veřejných stránkách www.o2.cz ručně ověřil člověk nebo nezávislý recenzent. Nemění produkční kód a mimo složku `--out` nic nezapisuje. Není součástí `npm test` ani CI.

- [Zpráva o nálezech N1 až N11, příčiny, návrhy oprav a akceptační testy](NALEZY.md)
- [Collector 1.1.5 s Analyzerem 1.0.4, živý web podle ID](RESULTS-104.md)
- [Výsledky z 29. 12. 2026](results/2026-12-29)

## Rychlý start

Potřebuje Node 22 a Playwright s Chromiem. Pokud Playwright v prostředí není:

```sh
cd tests/reference && npm install --no-package-lock && npx playwright install chromium && cd ../..
```

Všechny další příkazy se spouštějí z kořene repozitáře.

```sh
# offline sada, bez přístupu k internetu
node tests/reference/run.mjs offline

# kontrola samotného nástroje
node --test tests/reference/selftest.mjs

# živý web, 15 stránek, dvě velikosti okna, přibližně minuta a půl
node tests/reference/run.mjs live --out /tmp/axo-live
```

## Porovnání dvou verzí

Zdrojem je složka s AXO nebo `git:<větev či commit>`. Větve se nepřepínají ani nepřepisují.

```sh
# změna Analyzeru: obě verze dostanou tentýž snímek
node tests/reference/run.mjs offline --base git:0745cf2 --candidate ../AXO-kandidat --vary analyzer --out /tmp/axo

# změna Collectoru: totéž HTML a tentýž Analyzer
node tests/reference/run.mjs offline --base git:0745cf2 --candidate git:45f0251 --vary collector --accept-as 1.1.2 --out /tmp/axo
```

Stejné volby fungují s `live`. Oba Collectory pak čtou tutéž otevřenou stránku. Vlastní pravidla kandidáta mimo tuto sadu, například ochranu osobních údajů, nástroj neposuzuje.

`--accept-as` přepíše označení verze v testovacím snímku. Bez něj Analyzer 1.0.2 každý Collector jiný než 1.1.2 odmítne (nález N11). Přepsání je ve výstupu vždy uvedeno.

| Návratový kód | Bez `--candidate` | S `--candidate` |
| --- | --- | --- |
| 0 | žádné falešné rozhodnutí | žádná nová chyba ani ztráta |
| 1 | falešná shoda nebo chyba | nová chyba nebo ztracený správný výsledek |
| 2 | selhání nástroje nebo načtení | totéž |

Offline sada nad 1.0.2 končí kódem 1. Je to správně, protože známé chyby nejsou zapsané jako očekávané chování. S `--candidate` se staré chyby obou verzí do kódu nepočítají, ale zůstávají ve zprávě.

Další volby: `--pages optika,roaming` (u offline začátek jména případu, např. `n6-`) a `--ablation` (co chybí k potvrzení cen).

## Jak číst výsledek

| Výsledek | Význam |
| --- | --- |
| správně | AXO rozhodlo stejně jako reference |
| falešná shoda | PASS tam, kde shoda není doložená nebo neplatí |
| falešná chyba | FAIL u správného nebo nerozhodnutelného údaje |
| zbytečné UNKNOWN | údaj šel rozhodnout, AXO to neudělalo |
| opomenuto | údaj šel rozhodnout, AXO o něm nevrátilo nic |
| oprávněné UNKNOWN | ani člověk z podkladů nemůže rozhodnout |
| neurčité bez výsledku | totéž, ale AXO o údaji mlčí |
| změna webu | hodnota z reference už na stránce není, AXO se nehodnotí |

- **Pokrytí** je počet správných ku všem rozhodnutelným údajům v referenci, i když AXO nevrátilo nic. Prázdný výsledek má 0 %.
- **Přesnost** je počet správných ku všem rozhodnutím PASS a FAIL. Jen podle ní nelze AXO hodnotit.
- Nulový jmenovatel se značí jako nepoužitelný.
- Stejný tarif na více stránkách je v tabulce unikátních nabídek jednou.
- Rozhodnutí AXO, která reference nepokrývá, jsou vypsaná zvlášť a nezapočítaná.

Stavy živé stránky: `initial` hned po načtení, `settled` po doběhnutí animací, `cards-in-view` s kartami ve výřezu, `faq-open` s rozbaleným FAQ. Okna: desktop 1048 px / DPR 2, mobil 390 px / DPR 1.

## Údržba reference

Referenci žádný příkaz automaticky nepřepisuje. Soubory v `pages/` se upravují ručně.

1. Výsledek „změna webu“ nejdřív ověřte na stránce i ve strukturovaných datech.
2. Opravte `html` a `sd`, znovu určete `expected`, doplňte `reason` a datum v `observed`. Nevycházejte z verdiktu AXO.
3. Neměňte `id`, pokud jde o tentýž údaj. Podle něj se porovnávají verze.
4. Spusťte `selftest.mjs`, který kontroluje i strukturu reference.

`expected` je `match`, `mismatch`, `uncertain`, `missing` nebo `not-applicable`. Stránky s `holdout: true` jsou nezávislá kontrola a podle jejich výsledků se nástroj ani AXO nemají ladit.

**Do 31. 1. 2027 je potřeba připravit obnovu stránek Oneplay, Oneplay Sport a HBO Max.** O₂ na nich od 1. 2. 2027 ohlašuje nové ceny.

## Omezení

- Živý běh načítá jen GET z www.o2.cz, bez přihlášení. Ostatní domény, měření a chat blokuje. Stránku s jiným obsahem pro přihlášené neposuzuje.
- Kontrola změny webu hledá hodnotu u stejného produktu. Nově přidanou nabídku sama neodhalí, ta se projeví nejvýš v rozhodnutích mimo referenci.
- Offline případy jsou vlastní minimální HTML. `pozorovaná struktura` napodobuje živou stránku, `syntetická změna` je vymyšlená obměna. Počty z offline sady nejsou odhadem chybovosti na webu.
- Údaje do reference přepsal a vyložil jeden recenzent. Druhé nezávislé čtení neproběhlo.
