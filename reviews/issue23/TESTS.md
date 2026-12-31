# Běhy, neúspěchy a hranice závěru

[Metoda a příkazy](METHOD.md) · [strojově čitelný souhrn](evidence/gates.json) · [extrakce z lokálních protokolů](gates.py) · [kontrola součtů](verify.py). V tabulkách jsou nové běhy pro připnuté revize. A znamená #18, B základ #21, C snímky #21. Stejná zkouška se v různých příkazech opakuje. Řádky se nesčítají do jednoho procenta. Časové limity ani očekávání produktu se neměnily.

## Originály v Google Chrome

| Který kód | Ve složce | Samostatně uložený a rozbalený původní ZIP |
|---|---|---|
| A, K00–K21 | 22/22 v obou bězích check:core | [22/22](evidence/a-K.json) |
| B, K00–K21 | V tabulce check:core níže | [22/22](evidence/b-K.json) |
| B, N00–N09 | [10/10](evidence/b-Nsrc.json) | [10/10](evidence/b-Nzip.json) |
| C, N00–N07, N09 a P01–P13 | [22/22](evidence/c-Nsrc.json) | [21/22](evidence/c-Nzip.json), P09 selhal |
| A i B, nativní scénáře #19 | [A](evidence/a-native-source.json) a [B](evidence/b-native-source.json), oba PASS | [A](evidence/a-native-zip.json) a [B](evidence/b-native-zip.json), oba PASS |
| Kontrolní hodnoty v textových datech #19 | [A](evidence/a-privacy.json) a [B](evidence/b-privacy.json), po 9/9 | Každý 9/9, stejná evidence, větev zip |

Každý běh nativního #19 obsahoval 9 změn sledovaných údajů, 2 současné karty stejné adresy s cenami 683 a 748, cestu od ikony k důkazu, přepnutí zobrazení a rozdílné páry částek ve dvou zdrojích. [K20](../../tests/native/core.mjs#L519) pro každý ZIP měří čtyři časy od posledního ověření, vždy malou i velkou stránku. Odchod z aktuálního stavu A 3–23 ms, B 3–44 ms, limit 150 ms. Přepnutí průhlednosti a uplynutí platnosti jsou jiné situace, [jejich výsledky jsou nepříznivé](FINDINGS.md).

N08 se týká právě základní varianty bez snímání. Ve variantě C se místo toho testují profily. Kontrola P13 s přesměrováním prošla, doplňková kontrola privátního obsahu na stejné adrese selhala v obou bězích C. [Živé K90 a L01, časy a paměť](FIELD.md) uvádím samostatně.

### Snímky ze ZIPu C

| Profil | Skutečný viewport v CSS px | DPR | Hrubý ukazatel | Celá PNG v P01 | Výsledek rozměrů a značek |
|---|---:|---:|---|---:|---|
| Desktop | 1440 × 810 | 1 | ne | 1440 × 7168 | PASS |
| Tablet | 768 × 1024 | 1 | ano | 768 × 7168 | PASS |
| Mobil | 390 × 844 | 1 | ano | 390 × 7168 | PASS |

P02 kontroloval švy na 28 000 px. P03 omezil příliš dlouhý i rostoucí dokument na 30 000 px a přiznal částečný výsledek. P04–P08 pokrývají přesah, chybějící viewport, chyby stránky, zrušení, opakování, navigaci i zavření panelu. P10 kontroloval adresu s citlivým údajem, P11 náhledy, měřítko a stažení. U P12 bylo po jednom a pěti kompletních opakováních v ZIPu 2 995 → 3 000 KiB a ve složce 2 996 → 3 004 KiB. V obou 27 posluchačů. Žádné zapomenuté karty v těchto zkouškách. P09 selhal dvakrát, v celé sadě s originálním i nově sestaveným ZIPem. Tři samostatná opakování zoom zachovala.

### Rozšířená měření B

Z [N01](evidence/b-Nzip.json) bylo změřeno 11 položek, 7 nedostupných, 4 bez použitelného souboru či nevybrané. V souhrnu 10 z 15 zobrazených, 10 souborů, 67 119 B. Kontrolovalo se i rozlišení cache, nevybrané varianty, několika možných verzí, nezpřístupněné velikosti, skryté adresy, odloženého a chybného načtení. N02 ověřil přepnutí varianty bez ztráty analýzy a N03 jinou hustotu obrazovky. N04 kontroloval samostatný dotaz bez cookies. N05 a N09 dynamické změny deklarací, N06 a N07 oddělení zdrojů a požadavků.

[Nezávislý server](seo.mjs) vrátil přesně 31 237 B PNG ve 224 B gzip. U obou odkazů na vybraný soubor se shodla hodnota 31 237 B i fileId. Ze sítě byl načten jedenkrát. Při chybějícím přístupu k měření vráceno null s NOT_EXPOSED. Další [zkouška navigace](evidence/navigation-b-zip.json) odlišila jednu 302 a výsledný dokument text/html 200, následný samostatný dotaz a původní 404. Samotná změna základny pro relativní canonical správně vyvolala outdated. Výslovný dotaz po vypršení platného omezení robots ovšem stále hlásil zelenou.

## Projektové brány

`check:final -- --offline` běžel na obou čistých pracovních kopiích. Hlídá mimo jiné distribuční **AXO-1.1.7.zip**, SHA-256 `1018c0c8a4c023235d6e79b674951302295ceb52a62a93665810ee6e0498d877`. Kontrola nových balíčků je navíc v check:core a v samostatných nativních bězích výše.

| Krok offline | A | B |
|---|---|---|
| build, package, same-zip | 3/3 | 3/3 |
| zip-equals-sources | 44/44 | 44/44 |
| analyzer | 233/234 v prvním bloku, exit 1 | 233/234 v prvním bloku, exit 1 |
| python-security, python-collector, python-images, python-live_guard, python-run | 5/5 skriptů | 5/5 skriptů |
| python-dom | 6 metod, 2 chyby dílčích případů jedné metody. Opakování 6/6 | 6/6 |
| python-context, python-prices | 10/10 a 12/12 | 10/10 a 12/12 |
| python-compare, performance | 8 a 12 řádků měření, exit 0 | 8 a 12 řádků měření, exit 0 |
| native N0–N3 | 3/4, při opakování 4/4 | 4/4 |
| reference-offline | 76 běhů bez chyb nástroje, falešných shod, neshod či ztrát vůči klíči | Stejný výsledek, 76 běhů |
| **Souhrnný příkaz** | **FAIL 14/17, exit 1** | **FAIL 16/17, exit 1** |

Volba offline vynechává živou část historické distribuční kontroly a veřejné argumenty jejího N testu. Živé stránky pro skutečně přijímané balíčky se ověřovaly zvlášť. Neúspěch jednoho příkazu s `&&` přerušuje jeho navazující části. Ty byly spouštěny samostatně. Úplný počet zahrnuje jen provedené případy.

### Jak vykládat výpadky

- Obě kontrolní sady Node u redakce dlouhých opakování překročily mez 1 500 ms na jeden vstup ve [stejném testu](../../tests/redaction.mjs#L259). Během offline měření trval celý tento test do pádu 1 653,6 a 1 752,0 ms. V obou případech u opakování `key=a` s mezerou. [Vlastní měření 13 vstupů](redaction-time.mjs) se stejnou funkcí a rozměrem v [souběhu](evidence/redaction-time.json) zaznamenalo u indexu 1 v A 2 385 ms proti 1 129 ms času procesu, v B 2 372 proti 1 054 ms. Vliv zátěže je významný. Čas procesu neslouží jako náhrada skutečného čekání uživatele.
- V A selhaly dva podtesty python-dom při vyhodnocení v izolovaném kontextu pro `parentElement` a `childNodes`. Limit 1 500 ms v [tests/dom.py](../../tests/dom.py#L175). N3 [kontroluje](../../tests/native/run.mjs#L231), zda po čekání a sběru je stále vidět 58. První běh pauzu minul. Samostatně DOM i N3 prošly. U původních chybných běhů nebyl zaznamenán každý krok animace.
- V rozhraní A se objevilo CHECKING místo SOURCE_NOT_RESPONDING. [Ověření](timers.mjs) v [obou verzích](evidence/timers.json) ukázalo, že při 90ms obsazení smyčky událostí se nejprve opožděně založí další časovač a test se ptá dříve, než má tento druhý časovač šanci vypršet. Výsledek zůstal unconfirmed a poté přešel na očekávaný důvod. V kontrolách bez zdržení přišel důvod včas.
- K20 v prvním pokusu check:core selhal na čekání na `done/current`. V daném okamžiku byl panel `done/unconfirmed / CHECKING`. Je to zdržení úvodního potvrzení. [Ověření reakce na změnu](FIELD.md) se musí měřit od jiné události.
- Dílčí sada počítadel #13 v B dostala v čase pevného odečtu UNSETTLED_COUNTER místo FAIL u 108 proti 110. V dalším scénáři test po 45 snímcích ověřil 63 místo očekávaných 58 ještě před analýzou pauzy. [Komponenta](../../tests/issue13/component.mjs) pozastavuje na 1 500 ms, pomocná funkce čeká na konec obvykle 1 600 ms. [Moje tři zkoušky](counters.mjs) měřily okamžik dosažení poslední hodnoty [přímo v DOM](evidence/counters.json). Běžně 108 po 1 251 ms. Při trojnásobném zpomalení po 2 852 ms, v okamžiku pevného odečtu 59. V průběhu pauzy 58, konec 110 po 2 625 ms. Při nedokončeném pohybu i pauze správně UNKNOWN. Po doloženém konci správně dvě neshody 108/110 a shoda 110/110. Z těchto pozorování nelze zpětně určit přesné číslo v prvním chybném běhu.

Výkonové srovnání v performance má 2 velikosti × 3 série × 2 verze, 20 měření v sérii. Pro 800 položek byly mediány tří sérií u 1.4.2 přibližně 1,86–3,24 s v A a 2,40–2,99 s v B. Srovnávací 1.0.2 přibližně 1,37–1,71 s a 1,43–1,58 s. Podmínky zatíženého stroje i rozsah analýzy omezují výklad. Výstup bez chyby není zárukou rychlosti. Pro rozhodnutí o odezvě dashboardu mají větší význam [měření od ikony až po stav panelu](FIELD.md).

### Rozhraní, sestavení a prohlížeč

| Příkaz | A | B a navazující C |
|---|---|---|
| check:interface samostatně | 21/22, další pokus 22/22 | 96/96 |
| check:core poprvé | 22/22 rozhraní, sestavení shodné, K složka 22/22, K sestavený ZIP 21/22. K20, exit 1 | 96/96 rozhraní, obě sestavení shodná, K složka 21/22. K20, exit 1. Zbývající K ZIP a N/P se v tomto příkazu po chybě neprovedly |
| check:core znovu | **PASS**, 22/22 rozhraní, K 22/22 ze složky i sestaveného ZIPu, exit 0 | **FAIL**, 96/96 rozhraní, K 22/22 ze složky i sestaveného ZIPu. V sestaveném B 10/10 N, v sestaveném C 21/22 N a P. [Znovu selhal P09](evidence/p09-rebuild.txt). Test rozšíření kód 1, po něm xvfb-run oznámil problém s úklidem dočasného adresáře a celý příkaz skončil kódem 5 |

Chyba obalu Xvfb při ukončení není důkazem zapomenuté karty rozšíření. Předcházela jí přímo změřená změna zoomu ve zdrojové kartě. Samostatnou variantu B lze hodnotit bez snímání. Úspěch jejích K a N na druhý pokus nemění P1 doložené nezávislými případy.

### Dokončené části check:analyzer

V obou verzích samostatné opakování check:analyzer a samostatná sada Node za souběhu opět skončily 233/234. Při postupném spuštění po skončení ostatních sad prošlo všech 234/234 v A i B s volbou --test-concurrency=1. Pak jsem v každé kopii znovu spustil také výchozí node --test tests/*.mjs bez této volby, obě 234/234 včetně dlouhých vstupů (plain v evidenci). V [samostatném měření](evidence/redaction-alone.json) bylo maximum z 13 vstupů 380 ms a 370 ms. Zatížení ovlivňuje výsledek, při překročení limitu test hodnotil dobu výpočtu. Samotné zachování soukromí ověřují jiné testy. Původní neúspěch celého příkazu ponechávám. U níže uvedených dokončených sad Node bylo 0 přeskočených a 0 zrušených testů.

| Část za prvním přerušením | A | B |
|---|---|---|
| check:collector | 44/44 | 44/44 |
| reference a visible, pět souborů Node | 120/120 | 120/120 |
| tests/reference/check.mjs | exit 0 | exit 0 |
| check:issue13 | acceptance 34/34, Node 279/279 | acceptance 34/34, Node 277/279, dva případy počítadel výše. Soubor counters.mjs při samostatném opakování 27/27 |
| check:issue14 | 243/243 | 243/243 |
| check:issue17 | 138/138 | 138/138 |
| issue15/new.mjs | 137/137 | 137/137 |
| issue15/replay.mjs | 1 366/1 366 | 1 366/1 366 |

V [referenční kontrole](../../tests/reference/check.mjs) se u kandidáta z 111 tvrzení v obou revizích ověřilo 56 z 60 rozhodnutelných, z nich 56 správně. Oprávněných nejistot 51, další čtyři zůstaly bez doloženého konce animace. U čtyř doplňkových ověření skutečného cíle došlo ke dvěma správným potvrzením a dvěma správným neshodám. Čtyři původní neurčité výsledky tím nezapočítávám jako potvrzení.

Replay #15 porovnává se starším Analyzerem 1.3.0 na 4bf61ec, který měl v tomto běhu 1 198 správných. A i B zlepšují 168 a nezhoršují žádný. V B byl vyplněn prázdný adresář mezipaměti, A nad stejným Collectorem znovu použila 582 uložených vstupních snímků. Výstupy Analyzeru byly v obou případech znovu vypočteny. Tato sada má vlastní rozsah a kontrolní klíč, nezahrnuje nové výměny stran a oddělené podmínky z [nezávislé sady](REGRESSIONS.md).
