"""Recount raw U samples. Retain all runs, including launch attempts and failed limits."""
import json
from pathlib import Path
from statistics import median
import sys
e=Path(__file__).parent/'evidence'
def read(name):return json.loads((e/(name+'.json')).read_text())
def stats(values):
    return {'min':min(values),'max':max(values),'median':median(values),'n':len(values)} if values else None
report={}
for name in ['repeat','direct','navrat','alone-full','isolated','single']:
    data=read(name)
    assert data['sha256']==read('integrity')['sha256']
    trials=data.get('runs',[data])
    rows=[r for t in trials for r in t['results']]
    def group(u):return [r for r in rows if r['id']==u]
    keys=['U11','U19','U20','U21','U28','U29','U30']
    out={'runs':len(trials),'startFailures':sum(len(t['failedStarts']) for t in trials),
         'repeatedClicks':sum(t['repeatedClicks'] for t in trials),
         'passOfTotal':{u:[sum(r['ok'] for r in group(u)),len(group(u))] for u in keys},
         'failures':[(t.get('name',name),r['id'],r.get('kind',''),r.get('error','')[:80]) for t in trials for r in t['results'] if not r['ok']]}
    def values(u,key):return [r['detail'][key] for r in group(u) if r['ok']]
    for u,key,limit in [('U19','delayMs',5000),('U20','delayMs',1000),('U21','lateMs',4000)]:
        v=values(u,key)
        assert all((0<x if u=='U21' else 0<=x) and x<limit for x in v)
        out[u]=stats(v)
    attempts=values('U21','attempts')
    out['U21additionalScans']=sum(n-1 for n in attempts)
    assert all(1<=n<=3 for n in attempts) and all(t>1500 for t in values('U21','leftMs'))
    u29=[]
    for test in group('U29'):
        if test['ok']:u29.append(test['detail'])
        elif 'MÁLO VZORKŮ' in test.get('error',''):
            u29.append(json.loads(test['error'][test['error'].index('{'):]))
    intervals=[(key,x) for sub in u29 for key,x in sub.items()]
    counts=[x['samples'] for k,x in intervals]
    returns=[x for k,x in intervals if k.startswith('navrat')]
    unavailable=[x for k,x in intervals if k.endswith('nedostupna')]
    out['U29']=dict(samples=stats(counts),totalSamples=sum(counts),
      intervalsAtMost20=sum(n<=20 for n in counts),intervalsBelow30=sum(n<30 for n in counts),
      stale=sum(x['stale'] for k,x in intervals),returns=len(returns),
      hiddenThenVisible=sum([event[1] for event in x['turns']]==['hidden','visible'] for x in returns),
      timeouts=len(unavailable),unsure=sum(any(state[1]=='unsure' for state in x['states']) for x in unavailable))
    out['U30']=values('U30','tabs')
    report[name]=out
    print(name,out)
(e/'timing.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
