from pathlib import Path
import json,os
os.chdir(Path(__file__).parent)
def read(p):
    return json.loads(Path(p).read_text())
urls=read('prior.json')['repeat']+read('new.json')
a,b=read('evidence/chrome.json'),read('evidence/terms.json')
for run in (a,b):
    assert run['digest']=='1018c0c8a4c023235d6e79b674951302295ceb52a62a93665810ee6e0498d877'
    assert run['permissions']==run['after']=={'origins':[], 'permissions':['activeTab','scripting']}
    fingerprints=set()
    for n,t in enumerate(run['checks']):
        assert t['complete'] and t['first']['ok'] and (not n or t['isolated'])
        assert t.get('newSnapshot',True)
        for r in t['checks']:
            assert r['ui']['ok'] and len(r['ui']['counts'])==5 and r['fingerprint'] not in fingerprints
            fingerprints.add(r['fingerprint'])
            assert [o['version'] for o in r['out']]==['1.2.0','1.3.0']
assert a['answered'] and a['switched']
text="""# ZIP 1.1.7 v Google Chrome for Testing

**PASS pro spuštění, opakovaný přenos dat a oddělení karet.** Přesnost výstupu Analyzeru 1.3.0 má [vlastní verdikt](REVIEW.md). Jeho napojení do UI nelze tímto ZIPem ověřit.

[První úplný běh](https://github.com/irisKaX/AXO-02/actions/runs/52736716982) má [17 URL a 24 odebraných snímků](evidence/chrome.json). [Doplňující běh](https://github.com/irisKaX/AXO-02/actions/runs/52737666979) obsahuje [7 URL a 19 snímků](evidence/terms.json), z toho jednu další URL 62. Celkem 18 různých adres. Použil jsem Google Chrome for Testing 159.0.8154.112, Linux x86_64 na ubuntu-latest, čistý trvalý profil pro každý běh, headless, desktop 1048×900, cs-CZ a Europe/Prague. Bez účtu, dotazů na neveřejné služby a udělení dalších oprávnění.

## Co ověřuje měření

- [Skript](chrome.mjs) kontroluje SHA-256 před rozbalením, čte číslo řádku původního volání a načte adresář z nezměněného ZIPu přes CDP Extensions.loadUnpacked. Přepínač pro ladění rozšíření slouží pro testovací ovládání Chrome. Extensions.triggerAction spustí skutečnou akci s activeTab a otevře nový panel. Test nevolá interní funkci sběru napřímo.
- Manifest MV3 má activeTab a scripting, volitelné hosty HTTP a HTTPS na www.o2.cz. Zjištěná oprávnění přes chrome.permissions.getAll před i po běhu obsahují jen activeTab, scripting a prázdné origins. Tlačítko pro síťové ověření odkazů jsem nepoužil.
- U prvního spuštění test kontroluje URL, stav Hotovo a čte pět počtů panelu. Při dalším sběru přes tlačítko panelu odečte debugger argument frame.result přímo na řádku analyze(frame.result) v [ui.js](../../extension/ui.js). Po obnovení běhu musejí souhlasit URL, verze 1.1.7, prázdný seznam chyb a všech pět počtů proti položkám s path. Jde o metadata, strukturovaná data, nadpisy, odkazy a obrázky. Obě verze jádra jsem volal odděleně nad tímto stejným objektem. Panel sám importuje [extension/analyze.js](../../extension/analyze.js).
- Mezi dvěma souběžnými kartami jsem kontroloval různé identifikátory a původní adresu předchozího panelu. 16 a 6 kontrol prošlo. Při čtyřech a třech reloadech zdroje se změnil čas i otisk nového snímku. Všech 43 opakovaných předání souhlasilo s panelem. Po prvotní akci jsem nesnímal argument debuggerem, ten je doložen od prvního opakování.
- V [předběžném pokusu](https://github.com/irisKaX/AXO-02/actions/runs/52735487601) test po FAQ chybně vyžadoval stejnou adresu včetně fragmentu. Zastavil se u 15 ze 17 stránek. Úplný běh kontroluje host a cestu, uchovává jen boolean fragmentu. Příklad 0 má po kliknutí fragment a jednu otevřenou odpověď. Dřívější částečný pokus není započítán.

## Odečty z prvního úplného běhu

Časy jsou v UTC 30. 12. 2026. Výřezy panelu ukazují URL, stav, počty a původ cen. Samostatný výřez webu je dílčí doklad prvního vhodného čísla na stránce. U 12 jde o úsporu 300 Kč, u 4 o dílčí částku 2 Kč. Referencí pro jednotlivé ceny jsou vykreslené bloky, jejich role a vybraná varianta.

| ID a cesta | Čas | Panel po ustálení | Postup | Výřezy |
|---|---|---|---|---|
"""
for t in a['checks']:
    i=t['i'];url=urls[i];first=t['checks'][0]
    shots=[]
    for f,title in [('panel','URL'),('status','stav'),('tabs','počty'),('detail1','původ'),('detail3','odpovědi'),('price','web')]:
        p='evidence/'+f+'-'+str(i)+'.png'
        if Path(p).exists():shots.append('['+title+']('+p+')')
    text+='| '+str(i)+' ['+url[17:]+']('+url+') | '+first['at'][11:19]+' | '+' / '.join(map(str,first['ui']['counts']))+' | '+' → '.join(r['phase'] for r in t['checks'])+' | '+' · '.join(shots)+' |\n'
text+="""
## Srovnání s obsahem stránky

- U Oneplay zůstalo v každém ze tří snímků 199 Kč samostatně, 249 Kč z FAQ má ANNOUNCED_PRICE. Před otevřením 0 ze 17 odpovědí, po otevření 1 ze 17. Ani po reloadu si panel nespletl adresu. O₂ Spolu za 349, 499 a 699 Kč je u ostatních karet.
- U nabídky pro mladé je po přepnutí v textu i v jádře 899 Kč místo 749 Kč. Obě verze nechávají variantu bez verdiktu. Statická reference pro výchozí stav proto po přepnutí nenajde 749 Kč. Jde o skutečnou změnu nabídky. U Office 365 se aktivní tlačítko změnilo z 1 na 2, tři částky hlavních karet zůstaly stejné.
- U Smart TV po ustálení chybí přiřazení pěti ID. Doplňkový běh přímo z rozšíření potvrzuje obnovu všech 15 po posunu k nabídce. U zbývajících 11 z 12 známých URL prvního běhu byla po ustálení přiřazena všechna jejich výchozí ID. Na nových stránkách Čína pro osobní a firemní zákazníky čtou obě jádra 8 a 13 položek. U eSIM, hromadných SMS a virtuálního serveru není v cílových blocích cena. Další stránka 62 má čtyři ceny 199, 399, 499 a 999 Kč.
- Jde o funkční kontrolu headless prohlížeče v čistém profilu a o ověření dat. Neověřuje distribuci přes Chrome Web Store ani ruční ovládání myší na uživatelském profilu. Výstupy neobsahují zdrojové HTML živých stránek, cookies ani úplné snímky.
"""
Path('CHROME.md').write_text(text)
