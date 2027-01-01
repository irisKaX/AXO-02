"""Verify the stored measurements offline and report a failing acceptance with exit 1.
Exit 2 means evidence is inconsistent or incomplete. Never use Python's -O.
"""
from pathlib import Path
from collections import Counter
import hashlib, json, zipfile, sys

base = Path(__file__).resolve().parent
def read(name):
    return json.loads((base/'evidence'/(name+'.json')).read_text())
def require(cond,why):
    if not cond:
        raise ValueError(why)
def check():
    pin=read('integrity')
    sha=pin['sha256']
    require(sha==pin['rebuilt']=='58ed3484c10d306e0add9a33baffabc7bda888d4f0ac099987f206f16c36012a','pin')
    file=Path(sys.argv[1]) if len(sys.argv)>1 else base.parents[1]/pin['archive']
    require(hashlib.sha256(file.read_bytes()).hexdigest()==sha,'candidate')
    with zipfile.ZipFile(file) as z:
        require(len(z.namelist())==29 and pin['files']=={n:hashlib.sha256(z.read(n)).hexdigest() for n in z.namelist()},'files')
    require(read('trees')['candidate']==pin['commit'],'tree')
    gates=read('gates')
    print('Offline:',len(gates['offline']['results']),gates['offline']['code'])
    require(len(gates['offline']['results'])==17 and gates['offline']['commit']==pin['commit'] and gates['offline']['code']==0,'offline')
    for s,passed in [('interface',147),('expected',150)]:
        require(gates['component'][s]['node'][0]['pass']==passed and gates['component'][s]['exit']==0,s)
    for s in ('original','u11-net','u11-local','u21-1','u21-2'):
        r=read(s)
        require(r['sha256']==sha and r['files']==pin['files'],s)
        print(s,r['passed'],'/',r['total'],[v['id'] for v in r['results'] if not v['ok']])
    require(read('u11-local-diag')['received']==1 and read('u11-local')['passed']==1,'U11 transport')
    original=read('prices25')
    require(len(original)==432 and all(r['want']==r['got'] and not r['errors'] and not r.get('alarmMiss') for r in original),'432')
    print('432',Counter(x['got'] for x in original))
    for k,n in [('new',214),('matrix',258),('extra',8)]:
        rows=read('prices-'+k)
        require(len(rows)==n and all(x['key']==x['next']['got'] and not x['next']['errors'] for x in rows),k)
        print(k,n,'raw',sum(x['want']==x['next']['got'] for x in rows))
    op=read('oneplay')
    require(len(op)==48 and all(x['ok'] and x['visible']==[str(x['p'])] for x in op),'oneplay')
    dates=read('dates')
    require(len(dates)==48 and all(x['ok'] for x in dates),'calendar')
    headers=read('headers-b-zip')['rows']
    require(len(headers)==14 and all(x['result']==x['want'] for x in headers),'headers')
    guide=read('editor')['trials'][0]
    require(len(guide['folds'])==7 and all('Bez závěru' in x for x in guide['folds']) and guide['sameTime'] and guide['final']['request']==2,'seven')
    live=[]
    for group in ('field','narrow'):
        doc=read('public/'+group)
        require(doc['sha']==sha,group)
        for r in doc['rows']:
            require(r['passed'] and r['http']==200 and r['reference']==r['after'] and r['prices']==r['updatedPrices'] and not r['after']['cut'],'live')
            pool=[x for x in r['after']['seen'] if x['inWidth'] and not x['strike'] and x['name']]
            for x in r['found']:
                match=next((m for m in pool if m['name'].lower() in x['label'].lower() and x['amount'] in m['numbers']),None)
                require(match,'no distinct reference for '+x['label'])
                pool.remove(match)
                live.append(x)
            require(r['idle']['request']==0 and r['overview']['request']==r['back']['request']==1 and r['again']['request']==2,'scan')
    require(len(live)==46,'live count')
    detail=read('public/context')
    require(detail['sha']==sha and len(detail['rows'])==4 and all(x['stage']=='done' for x in detail['rows']),'reverse')
    links=[x for r in detail['rows'] for x in r['detail']]
    require(len(links)==29 and all(x['pair'] in [[],[x['amount']]*2] for x in links),'price detail')
    print('Live:',len(live),'detail:',len(links),'pairs:',sum(bool(x['pair']) for x in links))
    failures=[]
    rows=read('new-prices')
    require(len(rows)==176 and len({(x['id'],x['view'],x['source'],x['q']) for x in rows})==176,'matrix')
    limits=[x for x in rows if x['want']=='LIMIT']
    strict=[x for x in rows if x['want']!='LIMIT']
    require(len(limits)==24 and len(strict)==152,'strata')
    print('Limits:',Counter(x['got'] for x in limits))
    false=Counter(x['got'] for x in strict if x['want']=='NONE' and x['got']!='NONE')
    missed=Counter(x['want'] for x in strict if x['want']!='NONE' and x['got']=='NONE')
    extra=Counter(v for x in strict for a,v in x['current'] if a!='583')
    lost=sum(not any(a=='583' for a,_ in x['current']) for x in rows)
    bad=[x for x in strict if x['got']!=x['want'] or x['errors'] or [t[0] for t in x['current']]!=['583']]
    require(all(x['ok']==(x not in bad) for x in strict),'row flags')
    print('Strict failures',len(bad),'/',len(strict),'false',false,'missed',missed,'extra',extra,'lost',lost)
    failures.extend(sorted({x['id'] for x in bad}))
    fragments=read('split')
    require(len(fragments)==32 and all(not x['errors'] and [a for a,_ in x['current']]==['583'] for x in fragments),'inline fragments')
    wrong=[x for x in fragments if x['got']!=x['want']]
    print('Split failures',len(wrong),'/',len(fragments),Counter(x['got'] for x in wrong))
    if wrong: failures.append('embedded markup')
    for test in ('quiet','watch'):
        for r in read(test)['rows']:
            if r['mode'] in ['poll','large']:
                require(r['sameHtml'] and r['old']['display']=='outdated' and r['fresh'][0].startswith('591 Kč'),test)
    title=read('privacy30')
    if any(v for r in title['rows'] for v in r['found'].values()): failures.append('tab title')
    changed=[x for x in read('background')['rows'] if x['mode'].startswith('return-') and x['changed']]
    require(len(changed)==2 and all(r['background'][0]=='hidden' and r['visible']==['591 Kč / měsíc'] and r['sameDOM'] for r in changed),'true background')
    for r in changed:
        exposed=[t for t,event,vis,phase,display,card,detail in r['trace'] if 0<=t<r['sourceBusy'][1] and event=='frame' and vis=='visible' and (card or detail)]
        print(r['mode'],len(exposed),exposed[:1],exposed[-1:])
        if exposed: failures.append(r['mode'])
    for row in read('return')['rows']:
        if row['mode'] in ['click','click-repeat','timeout'] and row['paintedOld']: failures.append(row['mode'])
    print('FAIL' if failures else 'No reproduced P1 in this subset',failures)
    return int(bool(failures))
try:
    sys.exit(check())
except Exception as e:
    print('BLOCKED',repr(e))
    sys.exit(2)
