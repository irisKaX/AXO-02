# AXO 1.5.3-test.1 · společný kandidát fáze 2, čtvrté kolo

Balíček k [Issue #29](https://github.com/irisKaX/AXO-02/issues/29): `AXO-1.5.3-test.1.zip`, SHA-256 `a39a63bbf196282b535eeebb23f3d18035ea4ab63aace3db167216e8d37a2c19`.
Obsahuje Collector 1.1.9, [Analyzer 1.4.8](ANALYZER-1.4.8.md), rozhraní Inspectoru 1.1 a aplikaci s Plochou a Přehledem. Oprávnění jsou `activeTab` a `scripting`. Snímkování v něm není. Nezávislé ověření patří do [#30](https://github.com/irisKaX/AXO-02/issues/30).

## Zkouška na Macu

Zkoušej až po výsledku PASS v #30 pro stejný otisk.

1. Stáhni ZIP. Otisk ověříš v Terminálu příkazem `shasum -a 256 ~/Downloads/AXO-1.5.3-test.1.zip`.
2. Rozbal ho do nové samostatné složky, kterou pak nepřesouvej.
3. V Chromu otevři `chrome://extensions` a vypni starší AXO. Zapni **Režim pro vývojáře**, zvol **Načíst rozbalené** a vyber složku, ve které je `manifest.json`. Verze má být 1.5.3.
4. Otevři `https://www.o2.cz/osobni/oneplay` a klikni na ikonu AXO. Otevře se Plocha s názvem stránky. Sken se sám nespustí. Kdyby se po instalaci nestalo nic, klikni ještě jednou.
5. Klikni na **Skenovat** a potom na **Zobrazit**.
6. V Přehledu otevři kartu **Ceny a nabídky**. Porovnej částky se stránkou a rozbal jednu z nich. Uvidíš zdroj a cestu k prvku.
7. Zavři detail, vrať se na Plochu a znovu do Přehledu. Čas skenu zůstane. Hodnocení se na okamžik skryje a po odpovědi stránky se vrátí. Totéž se stane po přepnutí na jinou kartu a zpět.
8. Klikni na **Obnovit sken**. Čas skenu se změní.
9. Totéž projdi na `https://www.o2.cz/osobni/oneplay/hbo-a-max`.
10. Stránku O2 načti znovu. Starý výsledek přestane platit a AXO nabídne nový sken.

## Jak číst Přehled

- **Sken přečetl celou stránku** mluví o rozsahu čtení. Správnost údajů tím není potvrzená.
- **Stejná částka i v jiném zdroji** znamená, že stejnou částku za stejných podmínek uvádějí i data stránky nebo časté dotazy. Jestli je správná, AXO neví.
- **Možné rozpory** ukazují obě částky a jejich zdroje.
- **Bez závěru** říká, proč AXO ceny neporovnalo. Rozlišuje, jestli druhý zdroj podmínku neuvádí, uvádí jinou, nebo ji AXO nedokázalo přiřadit.

## Název karty

Před skenem AXO ukáže název karty, jen když v něm není nic, co vypadá jako heslo, kód, kontakt nebo jiný soukromý údaj. Jinak místo něj uvede adresu bez parametrů. Platí to pro záhlaví, seznam karet, titulek okna i názvy pro čtečku. Po skenu platí totéž pravidlo i pro Metadata, kde se skrytá část nahradí značkou. Přihlašovací, ověřovací a jednorázové kódy AXO pozná podle běžných českých a anglických označení. Čte celé sdělení, takže nevadí číslo účtu, pořadí zařízení ani zkratka před kódem. Když si není jisté, skryje i kus běžného názvu, který přihlašovací kód zmiňuje a obsahuje číslo.

## Klávesnice

Po otevření stačí jeden Tab na **Skenovat** (dřív 19). Po skenu zůstane zaměření na stejném tlačítku, takže Enter rovnou zobrazí výsledek. Rozvržení obrazovky se nezměnilo.

## Známá omezení

- Ověřeno v Google Chrome 159 na Linuxu bez okna. Mac, Windows a vykreslování v běžném okně ověřené nejsou.
- Hned po instalaci Chrome výjimečně nepředal první kliknutí na ikonu (zhruba jednou ze sta spuštění). Druhé kliknutí vždy fungovalo.
- Stejnou podmínku napsanou jinými slovy a rozpětí „od 18 do 26 let“ proti datům stránky AXO neporovná a řekne, že závěr nemá.
- Cenu, jejíž celý popisek tvoří jiná podmínka než kupón, útrata nebo datum, AXO s daty stránky neporovná.
- Kód kupónu, který se liší jen velikostí písmen, zůstává bez závěru.
- Kód složený jen z písmen, bez dvojtečky, pomlčky nebo slova „je“ uprostřed názvu, AXO nemusí poznat.
- Heslo napsané běžným slovem bez označení v názvu karty AXO nerozpozná. Naopak telefonní číslo v názvu skryje, i když je veřejné.
- Když jsou AXO a stránka vedle sebe ve dvou oknech, hodnocení se skryje až po další pravidelné kontrole. U zaseknuté stránky to trvá asi dvě až tři sekundy.
- Indexace nikdy není zelená, protože aplikace nekontroluje hlavičky serveru.
- Po několika desítkách skenů rychle za sebou se AXO může na chvíli zpomalit, než Chrome uklidí paměť zavřených karet. V měření to po 48 skenech během chvíle trvalo asi deset sekund a samo skončilo.
- Změnu stránky AXO pozná obvykle do sekundy. V kartě na pozadí může Chrome kontrolu zpomalit.
- Hlídání otevřeného výsledku zvedlo zátěž hlavního vlákna stránky z 0,8 % na 3,5 až 4,4 %.
- Ceny, které stránka vykreslí až po skenu, v něm nejsou. Pomůže **Obnovit sken**.
- Průzkumník, samostatné sekce Inspectoru, snímky a nástroje v docku zatím nefungují a po kliknutí to řeknou.

## Vývoj

`npm run check:ui` ověří kopii jádra, stavy, sestaví ZIP a projde ho v Chromu. `npm run check:phase2` zopakuje nad ZIPem reprodukce z #19, #23, #25 a všech tří kol #30. Projde vždy všechny části, každá má vlastní výsledek, a když kterákoli selže, skončí neúspěchem. Skutečný web projde `node tests/ui/live.mjs --from AXO-1.5.3-test.1.zip`, režii změří `node tests/ui/cost.mjs`. Výsledky jsou v [tests/phase2/results/1.5.3-test.1](tests/phase2/results/1.5.3-test.1), snímky obrazovky v [evidence/ui-1.5.3-test.1](evidence/ui-1.5.3-test.1).
