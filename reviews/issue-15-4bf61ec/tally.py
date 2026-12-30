"""One row per source, time, card, viewport. No inference from the aggregate pass rate."""
import csv, json, os
from collections import Counter
from pathlib import Path
os.chdir(Path(__file__).parent)
def load(p):
    return [json.loads(l) for l in open(p)]
def describe(b):
    def code(x):
        if not x['d']:
            return x['got']
        # A repeated statement with identical value and result is one verdict.
        if len(set(map(tuple,x['d'])))==1 and len(set(x['got'].split('+')))==1:
            return x['got'].split('+')[0]
        raise ValueError('distinct simultaneous decisions')
    val=Counter()
    for x in b:
        y=x['v'][version]
        w=x['want']
        g=code(y)
        val['total']+=1
        val['ref '+w]+=1
        val['actual '+g]+=1
        if w==g:val['right '+w]+=1
        if g=='UNKNOWN' and w!='UNKNOWN':val['extra unknown']+=1
        if g in ('PASS','FAIL') and g!=w:val['false '+g]+=1
        if w in ('PASS','FAIL') and g!=w:val['missed '+w]+=1
        if g in ('PAST','FUTURE') and g!=w:val['wrong inactive']+=1
        if y['issues']:val['contract issues']+=1
        if not y['repeat']:val['clock']+=1
        if any(q!=x['q'] or d!=x['q']-x['p']for q,d in y['d']):val['delta']+=1
    return val
def fmt(x):
    return '/'.join([x['got'],','.join(x['codes']) or '-',','.join(str(r[0]) for r in x['why']) or '-'])
rows=[]
for wave,(expect,file) in enumerate([('expectations','model'),('focus','focus'),('controls','controls')],1):
    e=load(expect+'.jsonl')
    m=load('evidence/'+file+'.jsonl')
    assert len(m)==2*len(e) and len({(x['view'],x['idx'])for x in m})==len(m)
    for x in m:
        x.update(e[x['idx']])
        x['wave']=wave
    rows.extend(m)
groups=[rows[:1084],rows[1084:1304],rows[1304:],rows]
for version in (0,1):
    for group in groups:
        v=describe(group)
        print(version,v)
        assert not any(v[k]for k in ('contract issues','clock','delta','actual MISSING'))
with open('MATRIX.csv','w',newline='') as f:
    w=csv.writer(f,lineterminator='\n')
    w.writerow(['sada','řádek reference','ID','pohled','UTC','karta','zdroj','deklarace','očekávání','důvod','1.2.0','1.3.0','rozdíl Kč 1.3.0','souhrn karet 1.2','souhrn karet 1.3','snímek'])
    for x in rows:
        a,b=x['v']
        w.writerow([x['wave'],x['idx']+1,x['id'],x['view'],x['time'],x['p'],x['source'],x['q'],x['want'],x['why'],fmt(a),fmt(b),','.join(str(d[1]) for d in b['d']),a['summary'],b['summary'],x['fingerprint']])
