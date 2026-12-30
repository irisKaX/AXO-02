"""Reconstruct the public tables solely from the sanitised traces and the committed references."""
import csv, json, os
from collections import Counter
from pathlib import Path
os.chdir(Path(__file__).parent)
def load(p):
    return json.loads(Path(p).read_text())
past=load('prior.json')
fresh=load('new.json')
urls=past['repeat']+fresh
assert len(set(urls))==90 and not (set(fresh)&set(past['exclude']))
names=['puvodni-15']+['kontrolni-'+str(i)for i in range(1,7)]
known={p['url']:p for n in names for p in load('../../tests/visible/sets/'+n+'.json')['pages']}
assert not set(known)&set(fresh)
A=sorted(sum((load('evidence/web-'+str(i)+'.json')for i in range(3)),[]),key=lambda x:(x['i'],x['view']))
assert [(x['i'],x['view']) for x in A]==[(i,v)for i in range(len(urls))for v in ['desktop','mobile']]
assert all(len(x['states'])==3 and not x.get('blocked') for x in A)
for k in ['canonicalKey','titleKey']:
    assert len({x['states'][1]['ref'][k] for x in A})==len(urls)
    assert all(A[n]['states'][1]['ref'][k]==A[n+1]['states'][1]['ref'][k] for n in range(0,len(A),2))
def seq(xs):
    return ' '.join(map(str,xs)) or '–'
def moment(s):
    return s['at'][11:19]
def label(x):
    return str(x['i'])+('D' if x['view']=='desktop' else 'M')
def variant(r):
    return ('přepínač '+seq(r['switches'])) if r['switches'] else 'výchozí'
def main(i,r):
    # The city internet cards also display a Unity saving in the copy before the four prices.
    values=[]
    for amounts,words in r['regions']:
        if 'unity' in words and 'samostatně' in words and 'o2 spolu' in words:
            assert len(amounts)==5
            amounts=amounts[1:]
        values+=amounts
    return values
def reference(x,s):
    if x['i']>=24:return main(x['i'],s['ref'])
    return [p['amount'] for p in known[urls[x['i']]]['prices'] if x['view'] in p['views']]
def successes(x,s,o):
    if x['i']<24:return sum(bool(a[3]) for a in o['known'])
    wanted=Counter(reference(x,s))
    found=Counter(a[0]for a in o['read'] if a[4]=='READ' and a[3]!='savings')
    assert all(q in s['ref']['amountsVisible'] for q in wanted)
    return sum((found&wanted).values())
def score(x,s):
    a,b=s['out']
    p,q=successes(x,s,a),successes(x,s,b)
    return (str(p) if p==q else str(p)+'→'+str(q))+'/'+str(len(reference(x,s)))
def decision(row):
    return row[5] if row[5] in ['match','difference'] else row[6] or '–'
def metric(x,s):
    if x['i']<24:
        def count(o):return sum(r[5] in ['match','difference'] for r in o['known'])
        n=sum(r[4] in ['match','difference']for r in s['out'][1]['known'])
        return str(count(s['out'][0]))+'→'+str(count(s['out'][1]))+'/'+str(n) if n else '–'
    return 'bez vazby' if s['ref']['sd'] else '–'
def faq(r):
    return str(r['faq'][1])+'/'+str(r['faq'][0])
def grid(x):
    return '1048×900' if x['view']=='desktop' else '390×844'
def tab(filename):
    return csv.writer(open(filename,'w',newline=''),lineterminator='\n')
trace=tab('STATES.csv')
trace.writerow(['pohled','URL','UTC','px','stav','varianta','FAQ otevřeno/celkem','částky v textu Kč','hlavní reference Kč','JSON-LD Kč','jádro 1.2 Kč','jádro 1.3 Kč','přiřazení','verdikty JSON-LD','snímek'])
ids=tab('ID.csv')
ids.writerow(['pohled','UTC','stav','ID','produkt','role','varianta','DPH','částka','deklarace','částka v DOM','čtení 1.2','čtení 1.3','srovnání 1.2','srovnání 1.3','FAQ 1.2','FAQ 1.3','snímek'])
rows=['# Veřejný web O₂ po adresách a šířkách','',
 '30. 12. 2026, časy UTC. D znamená 1048×900 při DPR 2, M znamená 390×844 při DPR 1. ID 0–23 jsou původní reference, 24–48 další stránky z #13, 49–89 nový vzorek. [Všechny odečty](STATES.csv) obsahují přesné časy, výchozí výběr, otevřené FAQ, samostatný odečet z DOM, JSON-LD a oba výstupy. [Původní ID](ID.csv) mají po řádku pro každý stav.','',
 'Časy a počty jdou po sobě od prvního odečtu přes ustálení po posun k nabídce. FAQ udává počet otevřených ze všech zjištěných odpovědí v posledním stavu. Čísla přepínačů jsou pozice aktivních tlačítek ve skupině. Stav byl pasivní. Změny výběru zachycuje [samostatný test ZIPu](CHROME.md).','',
 'Sloupec Kč obsahuje cílové částky v posledním stavu včetně starších cen a jednotkových sazeb. U každé jsem ověřil přítomnost hodnoty ve vykresleném obsahu. U prvních 24 stránek se do čitatele započítává správné přiřazení podle uložených ID. U dalších jde o počty číselných výskytů hlavních nabídek v kartách a tabulkách mimo FAQ. Shodný počet u obou verzí uvádím jednou. 0/0 neposkytuje důkaz pro cenové porovnání. Poslední sloupec udává počet verdiktů vůči JSON-LD před a po změně vůči jmenovateli ze známé sady.','',
 '| ID | URL | Časy UTC | Varianta | FAQ | Kč | První | Ustálení | Posun | JSON-LD |','|---|---|---|---|---|---|---|---|---|---|']
for x in A:
    i=x['i'];url=urls[i];last=x['states'][2];r=last['ref']
    assert all(p in r['amountsVisible'] for p in reference(x,last))
    vals=[label(x),'['+url[17:]+']('+url+')',seq(moment(s)for s in x['states']),variant(r),faq(r),seq(reference(x,last)),*[score(x,s)for s in x['states']],metric(x,last)]
    rows.append('| '+' | '.join(vals)+' |')
    for s in x['states']:
        r=s['ref'];a,b=s['out']
        assert not s['errors'] and r['width']==int(grid(x).split('×')[0])
        assert a['version']=='1.2.0' and b['version']=='1.3.0'
        trace.writerow([label(x),url,s['at'],grid(x),s['phase'],variant(r),faq(r),seq(r['amountsVisible']),seq(reference(x,s)),seq(v[0] for v in r['sd']),*[seq(v[0] for v in o['read'] if v[4]=='READ')for o in [a,b]],score(x,s),metric(x,s),s['fingerprint']])
        for before,after in zip(a['known'],b['known'],strict=True):
            assert before[:2]==after[:2]
            p=next(y for y in known[url]['prices'] if y['id']==after[0])
            ids.writerow([label(x),s['at'],s['phase'],after[0],p.get('product')or p.get('name'),p.get('role'),p.get('variant') or p.get('mode'),p.get('tax'),p['amount'],p.get('declared'),'ano'if p['amount'] in r['amountsVisible']else 'nedoloženo',before[2],after[2],decision(before),decision(after),before[8],after[8],s['fingerprint']])
Path('URL.md').write_text('\n'.join(rows)+'\n')
for name,g in [('24',A[:48]),('25',A[48:98]),('41',A[98:])]:
    for j in range(3):
        q=[(x,x['states'][j])for x in g]
        print(name,j,'target',sum(len(reference(x,s))for x,s in q),'read',*[sum(successes(x,s,s['out'][v])for x,s in q) for v in range(2)])
print('first',min(s['at']for x in A for s in x['states']),'last',max(s['at']for x in A for s in x['states']))
