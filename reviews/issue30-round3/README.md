# Třetí přejímka fáze 2 · AXO 1.5.2-test.1

**FAIL. Fázi 2 ponechat otevřenou.** Dvě reprodukovatelné P1 brání převzetí. Přihlašovací kód je v určitých titulcích vidět už při otevření AXO. U výčtu nákupních podmínek se mezi aktuální ceny dostane částka za jinou službu. Editorka navíc přijde o upozornění na skutečný rozdíl mezi nabídkou a dalším zdrojem.

[Zadání #30](https://github.com/irisKaX/AXO-02/issues/30) · [předání #29](https://github.com/irisKaX/AXO-02/issues/29#issuecomment-8290311171) · [reprodukce a technické příčiny](FINDINGS.md) · [přehled kontrol a neúspěšných pokusů](CHECKS.md) · [reálné O₂ po adresách](FIELD.md) · [spuštění](METHOD.md) · [strojové důkazy](evidence)

## Jediný posuzovaný balíček

| Údaj | Skutečnost |
|---|---|
| PR a revize | [#31](https://github.com/irisKaX/AXO-02/pull/31) · `930c31f489896cd0517777e56e6697e9f1998655` |
| [AXO-1.5.2-test.1.zip](https://github.com/irisKaX/AXO-02/raw/930c31f489896cd0517777e56e6697e9f1998655/AXO-1.5.2-test.1.zip) | 894 072 B · 29 souborů · SHA-256 `de41bac80ed69afe71c25c4b0a67bc17ca846f50a36c7c9a31c987e3e16f99a3` |
| Manifest V3 | 1.5.2 · version_name 1.5.2-test.1 · Collector 1.1.8 · Analyzer 1.4.7 · rozhraní 1.1 |
| Měření | 1. 1. 2027 · Google Chrome Stable 159.0.8154.112 na Linuxu x64 · plné okno v Xvfb a headless podle testu |
| Srovnání | [První kolo](https://github.com/irisKaX/AXO-02/tree/016a732823bb37d891da1cc08bb782844b8137c8/reviews/issue30) · [druhé kolo](https://github.com/irisKaX/AXO-02/tree/dd4ca879bd6e095e6087101f86bd61d8f72163f2/reviews/issue30-round2) · [předchozí výsledek](https://github.com/irisKaX/AXO-02/issues/30#issuecomment-8286425373) |

**ZIP** označuje přímý běh rozbaleného předání v Chromu. **Sestavení** označuje čistě vytvořenou kopii. **Kombinace** označuje sběr ze ZIPu a Analyzer s modelem ze zdrojů téhož commitu. **Zdroje** zahrnují samostatné technické testy. Veřejný web je výslovně označen. Všechny ostatní webové příklady jsou řízené. Překrývající se sady, stejné dokumenty ve dvou šířkách a opakování se nesčítají.

## Očekávání, předchozí stav a výsledek

| Očekávání | Druhé kolo | Nové měření | Důkaz |
|---|---|---|---|
| Obsah, shoda čistého sestavení, původ #18 + #21 + #27 | PASS, předchozí verze | **PASS.** Shoda všech 29 položek i bajtů archivu, šest souborů společného jádra | [otisky](evidence/integrity.json) |
| Zachovat aktuální hlavní větev, #32, #33, prototyp a ostatní soubory | PASS | **PASS.** Výpočet bez konfliktu, 0 odstranění. Viz stav níže | [stromy](evidence/trees.json) |
| Oprávnění, snímky a síť ZIP | PASS ve vzorku | **PASS ve vzorku.** Pouze activeTab a scripting, snímky nedostupné, žádný pozorovaný nepřiznaný přenos | [rozsah](CHECKS.md) |
| P1, kód nesmí být čitelný v Title ani v citaci ZIP | 5 ze 7 tvarů prozrazeno | **PASS původních 7/7**, rovněž 6 původních kroků, 9 dalších kontrol a 13 variant titulku včetně přepínání | [Title](evidence/otp.json) · [varianty](evidence/titles.json) |
| Totéž s očíslovaným účtem nebo zařízením ZIP | Nová zkouška | **FAIL P1.** 32/36 chráněno. Dva tvary ve dvou umístěních čitelné i v citaci. Únik také ve 12/12 opakováních. Běžné titulky 12/12 zachované | [citlivé](evidence/shield.json) · [opakování](evidence/confirm.json) · [běžné](evidence/ordinary.json) |
| P1 kupóny, podmínky, intervaly. Vždy právě správná cena a role, 224 shod, 224 rozporů, 320 bez závěru | 672/768, 48 chybějících hlavních a 32 navíc | **PASS 768/768**, přesně 224/224/320. Žádné falešné ani ztracené rozhodnutí. 12 přímých kontrol v ZIPu odpovídá modelu | [kombinace](evidence/novel.json) · [ZIP](evidence/extra-ui.json) |
| P2 správný důvod u 192 skutečných Offer | 16 chybných výroků o absenci | **PASS**, nyní 0/192 chybných. Nabídka přítomna a u sporných případů přiznána nejistota | [důvody](evidence/explain.json) |
| Nová matice, jedna 731 Kč, 304 shod, 304 rozporů, 416 zdržení | Nová zkouška | **FAIL 896/1 024.** 240/240/544. Žádná falešná shoda, falešný rozpor či ztracená 731. Celkem 64 nesprávných dalších cen, 64 ztracených shod a 64 ztracených rozporů | [předem daný klíč](EXPECTATIONS.md) · [vstupy](evidence/independent.json) · [porovnání](evidence/comparison.json) |
| Editorka uvidí správný počet cen i pravdivý důvod ZIP | Nová zkouška | **FAIL P1** u výčtu v závorce a za dvojtečkou. **P2** pro součet, DPH v podmínce a vysvětlení o chybějícím textu FAQ. 16 přímých odečtů, z toho 10 chybných, 6 kontrolních správných | [panel](evidence/proof.json) · [reprodukce](FINDINGS.md) |
| První kolo včetně kódů, jediné 583 Kč a dělení slov značkami | 152/152, 32/32 | **PASS**, 152/152 a 32/32, `label-two` 8/8. Navíc 24 oddělených omezení, z toho 20 bez závěru při zachování ceny | [matice](evidence/new-prices.json) · [dělení](evidence/split.json) · [ZIP](evidence/editor.json) |
| #25 a původní očekávání | 432/432 a 150/150 | **PASS**, 432/432 a 150/150. Historie 214/214, 258/258 podle klíče a 8/8. Čtyři odchylky klíče vyčísleny zvlášť | [#25](evidence/prices25.json) · [sady](evidence/gates.json) |
| Oneplay, FAQ, přednost aktivní tarifky a hranice ±1 ms | 48/48 | **PASS 48/48**, 199 Kč i při zavřeném FAQ. 249 Kč až od 1. 2. 2027 při změně viditelné tarifky | [řízený čas](evidence/oneplay.json) |
| Čerstvost, CSSOM, časová změna, viditelný návrat ZIP | Opravené první kolo | **PASS v izolovaném měření.** Žádný zachycený starý výrok při skutečném návratu. Výhrady k souběhu níže | [pozadí](evidence/background.json) · [6 scénářů](evidence/visibility.json) · [CSS](evidence/display-b-zip.json) |
| Průchod editorky, klávesnice, 7 nejistých cen ZIP | 7/7 a 0 dalších Tab | **PASS ve vzorku**, 7/7 zřetelně bez závěru, 0 dalších Tab, jedno čtení do obnovy. Tři rozlišení bez vodorovného přetečení | [UI](evidence/editor.json) · [snímek](evidence/readability.png) |
| Hlavičky, pravidla, canonical, viewport, obrázky | 14/14, 48/48, 10/10 | **PASS** stejné počty, navíc čtyři viewporty. Chybějící údaje a neplatné datum se nerozhodnou jako úspěch | [hlavičky](evidence/headers-b-zip.json) · [datum](evidence/dates.json) · [SEO](evidence/seo-b-zip.json) |
| Živý web ZIP, ikona → sken → detail → návrat → obnova | 6/6, 46 doložených výskytů | **PASS** 6/6 na 4 adresách. 46/46 doložených výskytů, 29 otevřených detailů ve zvláštním měření. Původní sada také 4/4 | [po URL](FIELD.md) |
| Projektové kontroly, čisté sestavení a technické jádro | Offline 17/17, U 30/30, `check:phase2` kód 1 | Offline **17/17**, rozhraní 147/147, K 25/25, N 12/12. `check:ui` 122/122 a 31/31. `check:phase2` **kód 1, P2**, při 110/110 ve zdrojové části, druhé přehrání samostatně 14/14 | [běhy](evidence/gates.json) · [první](evidence/phase.json) · [druhé](evidence/phase2.json) |
| U01–U31 přímo z předání ZIP | 30/30, U31 přidán nyní | **31/31 v klidu**, včetně U29 i U31. Dříve 30/31 při problému se spuštěním Chromu a 27/31 při překročení limitů | [v klidu](evidence/alone-full.json) · [první](evidence/original.json) · [zátěž](evidence/direct.json) |
| U11, U21, U29 opakovaně ZIP | Izolovaně průkazné, souběh vyžadoval kontrolu vzorků | **V klidu prošly U11 i U21 3/3 a U29 5/5**. V 30 intervalech 2 843 vzorků, 20 skutečných návratů, žádná stará shoda. Při zátěži U11 10/10, U21 7/10, U29 0/10 průkazných | [samostatně](evidence/isolated.json) · [souběh](evidence/repeat.json) |
| Odezva a režie při změně CSSOM | Pravidelná kontrola | V klidu 725–751 ms, bez dalšího skenu. Se zátěží i 4 982 ms, samostatný U19 pod zátěží 10 107 ms při limitu 5 s. Změnu proti předchozí verzi na stejném stroji z toho neodvozuji | [klid](evidence/quiet.json) · [zátěž](evidence/watch.json) |

### Co zůstalo omezené

- `check:phase2` zastaví původní scénář, který v Playwrightu ponechá dokument viditelný. Při skutečném přepnutí v Chromu se nezopakoval problém s předčasným řádkem shody. V [obou pokusech při trvalé viditelnosti](evidence/return-quiet.json) před další kontrolou staré hodnocení vidět bylo. Časové vzorky ani optické odečty nemohou pokrýt každý fyzický snímek.
- V zátěžové sadě při U29 devětkrát nedostatek vzorků a jednou nezachycený přechodný stav. Při U21 třikrát nedostatečná rezerva před plánovanou změnou. Žádné takové měření nepočítám jako kladné. [Technická příloha](CHECKS.md) rozepisuje pokusy, prodlevy, zdroje, neověřené výsledky, referenční počítadla i důvody opakování.
- Živý web vyžadoval po HTTP 403 při CONNECT z tohoto prostředí jediný pro #30 výslovně povolený dočasný spouštěč na oddělené měřicí větvi. [Byl odstraněn](https://github.com/irisKaX/AXO-02/commit/19ad6bf4f44b8fb4b60f9c42c7440a05ea11e43b). Úzká šířka je měření responzivního zobrazení v Chromu. Na fyzickém telefonu ani na Macu jsem neměřil.
- Při zahájení byl main `26cfed6dd5be9610cd2a42b24ffea9509fa85a37`. Při posledním porovnání `ce419149104d0f795eee601de2ad0668c0fd08b5`. Všechny pozdější změny proti předkovi jsou v souboru prototypu 27. Výpočet stromu zachovává jeho aktuální obsah, historii #32 i konvertor #33. Žádná úprava produktu, prototypu, katalogu, Studia, Pages, plánu nebo main. Závěrečný rozdíl vůči kandidátovi je jen v `reviews/issue30-round3/`.

## Závěr pro další verzi

- **P0** se v provedených kontrolách neprokázala. **P1** jsou místní odhalení přihlašovacího údaje a nesprávná identifikace další aktuální ceny. **P2** jsou další ztráty srovnání při zápisu podmínek, nepravdivé vysvětlení o FAQ a neúplný běh automatické přejímky. Vliv zátěže na odezvu a průkaznost testů je popsán samostatně. **P3** přetrvává dlouhý přístup k první akci klávesnicí, bez zhoršení proti minulému kolu.
- **Doporučení pro #29**. Opravit rozpoznávání citlivého výroku a vymezení podmínek napříč kartou, Offer a FAQ. Důvod nejistoty musí být opřený o nalezený text. Zařadit nové kontrastní dvojice a negativní kontroly mezi trvalé testy. Opravit spolehlivost testovacího scénáře návratu a spustit všechna přehrání i při jednom chybném výsledku.
- Vyžádat vyšší verzi, plný commit, neměnný ZIP a nový SHA-256. Opakovat původní i nové testy se stejnými očekáváními. **Tento ZIP nedoporučuji předat Iris k praktickému převzetí.**
- **Mac po budoucím PASS.** Ověřit SHA-256 příkazem `shasum -a 256 název.zip`, rozbalit do nové složky, v `chrome://extensions` vypnout předchozí verzi, v režimu vývojáře načíst složku s manifestem. Na Oneplay a HBO Max projít ikonu, Skenovat, Zobrazit, Přehled, detail a obnovu. Vyzkoušet návrat do druhé karty, klávesnici i menší okno. Ověřit správné odlišení ceny, nejistoty a zastarání. Konečné praktické převzetí zůstává Iris.
