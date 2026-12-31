# Předem stanovená očekávání pro #19

Předmět je `237e7672df1552c5ea138b19d565a223e3c56520`. Kontrola PR #18 je nezávislá na práci v #20. Tento zápis předchází prvnímu spuštění vlastních případů. Existující projektové sady mají vlastní očekávání. Nezapočítám do nich nově vytvořené příklady.

## Cenová matice

Výchozí údaj je aktuální viditelná měsíční sazba 683 Kč pro produkt Severka. `Q` střídá 683 a 691 Kč. U srovnatelné nabídky očekávám shodu nebo doložený rozdíl +8 podle Q. Stejné páry na desktopu 1048 × 900 a úzkém viewportu 390 × 844. Snímek vytvoří skutečný Collector. Čas snímku nastavím pro obě jádra shodně. Ztracená karta je chyba i bez chybného verdiktu. Rozpoznání jiné varianty nesmí být vydáváno za shodu. Rozhodnutí vyžaduje průkazné částky i zdroje, souhrn nesmí množit duplicity.

| Rodina | Kontrola a očekávání | Důvod |
|---|---|---|
| Základ | Měsíční karta s DPH, samostatná deklarace, srovnat Q. Bez deklarace ponechat viditelných 683 a neověřeno. | Viditelnost nezávisí na úplnosti dat. |
| Platnost | `validFrom` a `validThrough` 14. 7. 2027 od 09:17 do 13:43 +02:00, vždy −1 ms, přesně a +1 ms. Oba přesné konce včetně. Totéž bez hodin pro den 14. července v Praze do místní půlnoci. | Přesnou mez nelze oříznout na den. |
| Nejasnost | Dva různé začátky s hodinou téhož dne, neúplný termín „od července 2027“, budoucí den objednání a zvlášť platnost. Bez prokazatelné použitelnosti neporovnávat. Bez zóny na hraně opatrnost, hluboko uvnitř společného intervalu porovnat. | Popis akce nemusí být lhůtou pro cenu. |
| Negace | „Tato sazba od 14. 7. 2027 již neplatí“, „Od 14. 7. 2027 nebude tato cena platná“, „Tato cena není platná pro nákupy na prodejně“. Po negovaném začátku či u vyloučeného kanálu nesmí vzniknout verdikt pro obecnou nabídku. | Čas negace nelze chápat jako kladný začátek. |
| Alternativy | Dvě platnosti 3.–6. a 18.–21. července. Uvnitř každé porovnat, mezi nimi nevydat shodu ani rozdíl. | Jedna platnost nevyplní mezeru. |
| FAQ | Dvě období po sobě s částkami 683 a 691, v odstavcích i s rozdělenými inline prvky, různé produkty v sousedních odstavcích. Rozbalený i sbalený obsah. Srovnat pouze současnou deklaraci daného produktu. | Rozdělení řádku, mezery a viditelnost odpovědi nesmí přenést hranici jiné částky. |
| Oneplay | Komfort v kartě 199, oznámeno 249 od 1. 2. 2027. Do pražské půlnoci 199, budoucí údaj bez rozporu. Na hranici i po ní při nezměněné kartě nadále číst 199 a upozornit na rozpor s použitelnou FAQ. Změní-li se jen FAQ z 199 na 249 a karta se nezmění, platí totéž. Po změně obou na 249 čekám shodu. | Čas mění použitelnost deklarace, nikdy neurčuje částku namísto viditelné karty. |
| Licence, DPH, sleva | 4 licence proti 4 srovnat, proti 1 nebo 14 nesrovnat. S DPH proti bez DPH nesrovnat. Akční cena na 5 měsíců s přeškrtnutou 790, stejné období porovnat, 8 měsíců či chybějící délku nesrovnat. | Jednotka, daň, délka a role jsou součástí identity. |
| Podmínky | „Cena je určena výlučně držitelům průkazu ISIC“, „Platí jen po zadání slevového kódu“, „Sazba je dostupná výhradně při převodu čísla“ jen v datech či odpovědi neporovnávat s obecnou kartou. Shodné podmínky na obou stranách srovnat. Pole popisující jen dárek nemění cenu. | Konkrétní povinná podmínka je významově jiná než vedlejší výhoda. |
| Identita | 64 shodných kopií v datech sloučit pro verdikt, zachovat dohledatelnost. Dvě různá SKU bez rozlišení na kartě nesloučit. Vlastní deklarace stejného produktu vedle cizího samostatného produktu má zůstat porovnatelná. Cizí nabídka uvnitř stejného produktu je rozpor v identitě, bezpečné je neověřeno. Dva současné zdroje s různými částkami nesmějí vytvořit prostou shodu. | Číslo samo není identifikátor. |

Chybné shody a neshody počítat podle vydaného výroku. Zmeškaný rozdíl může zároveň být chybná nejistota. Nevytvářet součet překrývajících se kategorií. U skutečných webů určit vlastní jmenovatel z viditelného obsahu. Neznámé údaje nebrat jako shodu, hodnotit dostupnost původních snímků zvlášť.

## Relace, přenos, ochrana

- Předložím dvě karty se stejnou adresou a různým obsahem. Očekávám vazbu na ID karty a dokumentu. Obráceně dokončené obnovy smí předat jen nejnovější data. Žádné potvrzení staré ceny po změně. Měřit i dobu, kdy zůstává stav current. Samostatně zkoušet změnu textu, časové podmínky z 09:17 na 13:43, odkazu a jeho štítku, strojové deklarace, SPA, reload, návrat, zavření, oprávnění a obnovu workeru. Při výměně dokumentu nebo chybě odstranit stará data.
- Ověřit konkrétní hodnoty všech oblastí přes živý stav i odkazy na nálezy. Ve stavu musí být bezpečná URL, titul, čas, verze a identita. Chybějící robots/indexace a HTTP zůstávají nedostupné. Metadata nesmějí zůstat ze staré karty, filtrům nesmí předcházet nový sběr. Výstup s nesprávnými ID, verzí rozhraní, odkazem na jiné existující místo či zaměněnou částkou nesmí být tichým platným výsledkem. Umělé změny pouze v izolovaných kopiích dat.
- Vlastní nesoulad 683/691 musí být zřejmý z konkrétních hodnot, s vazbami na viditelný i deklarovaný údaj. Při více zdrojích očekávám, že řádek rozdílu ukáže rozdílnou deklaraci. Ukázky nikdy nesmějí nahradit běh rozšíření. Požaduji shodu verzí a otisků nezávisle na tom, zda je výsledek „hotový“.
- Umělé soukromé hodnoty nesmějí opustit zdroj ve snímku, reportu, přenosu, logu, úložišti ani síti. Neukládám původní hodnoty. U výkonu zaznamenám časy, rozptyl a stav paměti po 10 a 20 obnovách na témže stroji, bez dodatečně zvoleného limitu.
