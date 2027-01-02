# AXO 1.5.1-test.1 · společný kandidát fáze 2, druhé kolo

Balíček k [Issue #29](https://github.com/irisKaX/AXO-02/issues/29): `AXO-1.5.1-test.1.zip`, SHA-256 `7962d6875dd087e7b29fd143e463e43f02552396a286678e61509343c24eb981`.
Obsahuje Collector 1.1.7, [Analyzer 1.4.6](ANALYZER-1.4.6.md), rozhraní Inspectoru 1.1 a aplikaci s Plochou a Přehledem. Oprávnění jsou `activeTab` a `scripting`. Snímkování v něm není. Nezávislé ověření patří do [#30](https://github.com/irisKaX/AXO-02/issues/30).

## Zkouška na Macu

Zkoušej až po výsledku PASS v #30 pro stejný otisk.

1. Stáhni ZIP. Otisk ověříš v Terminálu příkazem `shasum -a 256 ~/Downloads/AXO-1.5.1-test.1.zip`.
2. Rozbal ho do nové samostatné složky, kterou pak nepřesouvej.
3. V Chromu otevři `chrome://extensions` a vypni starší AXO. Zapni **Režim pro vývojáře**, zvol **Načíst rozbalené** a vyber složku, ve které je `manifest.json`. Verze má být 1.5.1.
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
- **Bez závěru** říká, proč AXO ceny neporovnalo.

## Název karty

Před skenem AXO ukáže název karty, jen když v něm není nic, co vypadá jako heslo, kód, kontakt nebo jiný soukromý údaj. Jinak místo něj uvede adresu bez parametrů. Platí to pro záhlaví, seznam karet, titulek okna i názvy pro čtečku.

## Známá omezení

- Ověřeno v Google Chrome 159 na Linuxu bez okna. Mac, Windows a vykreslování v běžném okně ověřené nejsou.
- Hned po instalaci Chrome výjimečně nepředal první kliknutí na ikonu (5 z asi 618 spuštění). Druhé kliknutí vždy fungovalo.
- Stejnou podmínku napsanou jinými slovy a rozpětí „od 18 do 26 let“ proti datům stránky AXO neporovná a řekne, že závěr nemá.
- Kód kupónu, který se liší jen velikostí písmen, zůstává bez závěru.
- Heslo napsané běžným slovem bez označení v názvu karty AXO nerozpozná.
- Když jsou AXO a stránka vedle sebe ve dvou oknech, hodnocení se skryje až po další pravidelné kontrole. U zaseknuté stránky to trvá asi dvě až tři sekundy.
- Indexace nikdy není zelená, protože aplikace nekontroluje hlavičky serveru.
- Změnu stránky AXO pozná obvykle do sekundy. V kartě na pozadí může Chrome kontrolu zpomalit.
- Hlídání otevřeného výsledku zvedlo zátěž hlavního vlákna stránky z 0,8 % na 3,5 až 4,4 %.
- Ceny, které stránka vykreslí až po skenu, v něm nejsou. Pomůže **Obnovit sken**.
- Průzkumník, samostatné sekce Inspectoru, snímky a nástroje v docku zatím nefungují a po kliknutí to řeknou.

## Vývoj

`npm run check:ui` ověří kopii jádra, stavy, sestaví ZIP a projde ho v Chromu. `npm run check:phase2` zopakuje nad ZIPem reprodukce z #19, #23, #25 a #30. Skutečný web projde `node tests/ui/live.mjs --from AXO-1.5.1-test.1.zip`, režii změří `node tests/ui/cost.mjs`. Výsledky jsou v [tests/phase2/results/1.5.1-test.1](tests/phase2/results/1.5.1-test.1), snímky obrazovky v [evidence/ui-1.5.1-test.1](evidence/ui-1.5.1-test.1).
