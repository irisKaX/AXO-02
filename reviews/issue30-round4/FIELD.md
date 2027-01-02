# Veřejné O₂ v předaném ZIPu 1.5.3-test.1

**2. 1. 2027, 16.10 až 16.15 SEČ, odhlášené profily, skutečný web.** Chrome na Linuxu, bezhlavý režim. Interakci s ikonou vyvolává CDP přes `Extensions.triggerAction` na konkrétní kartě, včetně skutečného activeTab. UI vykresluje samotné rozšíření. Žádné podvržení stránky, úprava skriptu rozšíření, přihlášení nebo nastavení ručních dat. Tato část ověřuje funkci rozšíření v prohlížeči, praktické ovládání na Macu zůstává Iris.

## Od ikony po obnovení

[První měření](https://github.com/irisKaX/AXO-02/actions/runs/53315505603) · [skript](field.mjs) · [desktop](evidence/public/field.json) · [užší zdroj](evidence/public/narrow.json) · [zopakování původní sady](evidence/public/live.json)

Chrome **159.0.8154.112**, Linux 7.0.0-1024-azure x64, Node 24.24.0. AXO ve 1440 × 900. Šířka zdroje 390 znamená responzivní rozložení 390 × 844 na desktopovém Chrome. Fyzický telefon nebyl součástí tohoto měření.

| Veřejná adresa | Šířka zdroje | Ikona → Plocha | Sken | Řádky v detailu / ověřený výskyt v nabídce | Stejná částka / možný rozpor / bez závěru | Průchod |
|---|---:|---:|---:|---:|---:|---|
| [Oneplay](https://www.o2.cz/osobni/oneplay) | 1440 | 710 ms | 1790 ms | 13 / 13 | 13 / 0 / 0 | PASS |
| [Oneplay](https://www.o2.cz/osobni/oneplay) | 390 | 303 ms | 1468 ms | 10 / 10 | 10 / 0 / 0 | PASS |
| [HBO Max](https://www.o2.cz/osobni/oneplay/hbo-a-max) | 1440 | 257 ms | 1201 ms | 7 / 7 | 7 / 0 / 0 | PASS |
| [HBO Max](https://www.o2.cz/osobni/oneplay/hbo-a-max) | 390 | 262 ms | 1192 ms | 7 / 7 | 7 / 0 / 0 | PASS |
| [Mobilní tarify](https://www.o2.cz/osobni/volani/mobilni-tarify) | 1440 | 271 ms | 1139 ms | 7 / 7 | 6 / 0 / 1 | PASS |
| [Mobilní tarify](https://www.o2.cz/osobni/volani/mobilni-tarify) | 390 | 272 ms | 1140 ms | 7 / 7 | 6 / 0 / 1 | PASS |
| [Internet](https://www.o2.cz/osobni/internet) | 1440 | 268 ms | 1106 ms | 2 / 2 | 0 / 0 / 2 | PASS |
| [Internet](https://www.o2.cz/osobni/internet) | 390 | 282 ms | 1127 ms | 2 / 2 | 0 / 0 / 2 | PASS |

Všech osm požadavků skončilo HTTP 200 na požadované cestě. Po otevření ikony vždy Plocha bez skenu, poté Skenovat, Zobrazit klávesou Enter, Přehled, detail metadat a cen, zpět na Plochu, Zobrazit, Obnovit sken. Číslo požadavku vždy **0 → 1 → 1 → 2**. Titulek v detailu se shodoval s titulkem v Chromu. Před obnovou i po ní stejný souhrn, stav ready. Žádné opakované stisknutí ikony, zachycená výjimka stránky AXO ani požadavek HTTP(S) z jejího rámce. Dodaný test `tests/ui/live.mjs` prošel samostatně rovněž 8/8 se stejnými počty v obou šířkách. Jeho zkrácený výstup ukládá pořadí výsledků podle výchozího seznamu 1440, 390 v revizi kandidáta.

### Jak vzniklo srovnání

Vlastní měření čte stránku před skenem a po otevření detailu. Vyhledává v textových uzlech měnu, kontroluje rozměr rozsahu a viditelnost včetně průhlednosti a dohledává v nejbližším okolí vykreslené částky název tarifu. Vynechává mj. navigaci, formuláře a FAQ. Nepoužívá slovník výsledků AXO ani strukturovaná data jako klíč k ceně. Pro rozpoznání skupiny používá výslovný seznam veřejných názvů z těchto čtyř stránek. Referenční pravidla platí pouze pro tyto adresy. Vyhodnocení [verify.py](verify.py) požaduje vlastní nepřeškrtnutý výskyt částky ve stejné skupině v šířce zdroje pro každý řádek, včetně opakovaných cen. Při párování vyřadí již použitou položku. Všech osm referencí bylo před skenem a při čtení stejné.

Na obou šířkách dohromady je 49 shod podle AXO, nula možných rozporů a šest položek bez závěru. **55/55 je počet doložených výskytů včetně opakování.** Počet unikátních produktů je menší. Viditelnost zde znamená vykreslený obsah dosažitelný i svislým posunem, bez plošného ověření zakrytí jinou vrstvou. Nezapočítávám druhý běh ani původní sadu podruhé. Procento úplnosti všech možných nabídek webu z měření neodvozuji.

## Varianty a další částky mimo hlavní ceny

[Druhé měření](https://github.com/irisKaX/AXO-02/actions/runs/53315505603) · [skript](context.mjs) · [výsledky a kontexty](evidence/public/context.json)

Chrome **159.0.8154.112** v dalším běhu téhož stroje. Ověřen znovu stejný SHA-256, čtyři nové desktopové návštěvy. Před kontrolou se ukládají jen cenové a kontextové výrazy z omezeného slovníku. Poté jsem otevřel všech **29** položek detailu. U 26 s párem byly částky v obou polích stejné jako uvedená cena, u 3 bez závěru se pár nevytvořil. Následně byl spuštěn oddělený klient veřejného Inspector API pro kontrolu rolí částek. Je to další měření v témže dokumentu, oddělené od předchozího průchodu bez dalšího skenu.

| Stránka | Co bylo vidět a jak to zpracovalo AXO |
|---|---|
| Oneplay | Komfort **199 Kč**. Extra Zábava 399 samostatně a 349 Spolu, Extra Sport 599 a 499, Maximum 799 a 699. Druhá prezentace tří variant opakuje šest cen. V úzkém zobrazení jsou tři druhé výskyty Spolu mimo šířku, všechny tři částky zůstávají v původních kartách. V textu dotazů se vyskytuje i 249 Kč, aktivní tarifka zůstala 199. Úspory 50 a 100 se nezapočítaly jako tarify. |
| HBO Max | Balíčky Komfort 399, Extra Zábava 599/549, Extra Sport 799/699 a Maximum 999/899, v tomto pořadí samostatně/Spolu. Vedle karet jsou dvě zmínky o 200 Kč měsíčně za doplněk. Obě jsou v modelu jako `mention`. Do detailu aktuálních tarifek nevstupují. Případná potřeba kontrolovat i ceny samostatných doplňků v souvislém textu vyžaduje samostatné rozhodnutí o rozsahu. |
| Mobilní tarify | 10 GB za 349 na 12 měsíců bez závěru. Přeškrtnutých 499 je předchozí cena. U 6 GB, 15 Mb/s a MAX 5G správně dvojice Spolu/samostatně 529/629, 799/999 a 1 199/1 399. Úspora 300 není tarifka. |
| Internet | Akční 299 Spolu a 399 samostatně na prvních šest měsíců. Přeškrtnuté 499 a 599 zůstaly předchozími, 899 je následná cena. Při chybějících nabídkách v datech mají obě aktuální částky správně stav bez závěru. |

V předání není samostatně vyčíslen Oneplay na 390 px. Zde se počty 13 / 10 liší právě o tři uvedené opakované výskyty, stejně jako ve [třetím kole](https://github.com/irisKaX/AXO-02/blob/c5da6db07d6953cd4287a7ec7dbc4f0658d89db8/reviews/issue30-round3/FIELD.md).

Živých sedm HBO částek má protějšek v jiném zdroji. V [řízené zkoušce](evidence/editor.json) sedm částek žádný protějšek nemá. Obojí UI rozlišilo. Živé pozorování platí pro čas měření. Přechod z 199 na 249 k 1. 2. 2027 je samostatný [řízený experiment](evidence/oneplay.json), žádná předpověď obsahu budoucí stránky.

## Síť a izolace

Přímá cesta z cloudu vrátila HTTP 403 při CONNECT. Pro živou přejímku jsem využil GitHub Actions. Iris pro #30 výslovně povolila jediný dočasný spouštěč na oddělené měřicí větvi. Jediný běh zahrnuje veřejné testy na obou šířkách a doplňkové čtení kontextu v nových profilech. Rozšíření z gitového objektu kandidáta se před spuštěním kontrolovalo proti staženému otisku a složce. Veřejný test neměl oprávnění k zápisu. Ukládání vybraných JSON proběhlo odděleně. [Odstranění spouštěče](https://github.com/irisKaX/AXO-02/commit/b615c4a5343a24939d4918c55845634bae182e33) je ověřené na vzdálené větvi. V konečném stromu obou větví se vůči kandidátu změnilo pouze `reviews/issue30-round4/`.
