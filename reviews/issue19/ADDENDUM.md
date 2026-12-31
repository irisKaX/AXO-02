# Doplňková kontrola po prvním měření

Původní běh [8c98941](https://github.com/irisKaX/AXO-02/commit/8c98941300a44ad5ed3b271be184802b86c69856) a jeho předpovědi ponechávám dohledatelné. U `conflict` vznikly meze nad dvěma různými předměty. Jedna je začátkem nabídky a druhá specifické ceny. Po začátku obou lze uplatnit průnik. Čtyři takové odchylky po obou počátcích vedu v původním výstupu, ve vyhodnocení je oddělím od prokázaných chyb. Původní #15 vyžaduje rozpor nad stejným předmětem. Před novou zkouškou doplňuji následující očekávání.

- **same-subject** porovná údaj „Cena platí od 2027-07-14T09:17:00+02:00.“ s `validFrom` stejné nabídky v 13:43. Po obou začátcích nesmí být vydán cenový verdikt. Kontrolní 07:17 UTC označuje týž okamžik jako 09:17 v Praze, porovnat.
- **mixed** spojí shodnou měsíční cenu v JSON-LD se současně platnou rozdílnou ve FAQ. Při hlášeném rozdílu musí i uživatel vidět příslušnou deklarovanou částku. Samostatnou shodu nezaměňovat za vysvětlení rozdílu.
- **Čtení důkazu** v prvním průchodu kontrolní skript hledal text FAQ mimo `priceSources`. Důkaz částky FAQ je samostatný výskyt `priceSources`, u shody musí být odlišen od stejně velké částky karty. U obou zdrojů kontroluji odkazy `actual.evidenceIds` a `expected.evidenceIds` proti dvěma různým identitám. Přepočítám výsledky bez změny původních očekávání.
