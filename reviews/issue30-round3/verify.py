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
def suites(pin,failures):
    gates=read('gates')
    off=gates['offline']
    require(len(off['results'])==17 and off['commit']==pin['commit'] and off['clean'],'offline')
    print('Offline',sum(not r['exit'] for r in off['results']),'/',len(off['results']),off['code'])
    if off['code']: failures.append('offline')
    analyzer=next(x for x in off['results'] if x['name']=='analyzer')
    require([t['tests'] for t in analyzer['node']]==[234,120,279,243,137,436] and all(t['pass']==t['tests'] for t in analyzer['node']),'offline node')
    require(analyzer['replay'][-1]['numbers']['správné']==1366,'issue15')
    require(not any(x['skipLines'] for x in off['results']),'no skips')
    for s,passed in [('interface',147),('expected',150),('phase',110),('ui',122)]:
        row=gates['component'][s]
        require(row['node'][0]['tests']==passed,s)
        if row['node'][0]['pass']!=passed: failures.append(s)
    for k in ('compile','compile-core','compile-ui','package','compare','diff','source-ui','source-core','contract','viewport','counters','r-prices25','r-history','r-oneplay','r-navigation','r-seo','r-capture','r-freshness','r-display','r-transitions','r-boundary','r-confidential','r-headers'):
        require(gates['component'][k]['exit']==0,k)
    first=gates['component']['phase']['replay25']
    require(first['prices25']['right']==432 and first['oneplay']['right']==48 and len(first['exits'])==6 and not any(first['exits'].values()),'phase25')
    phase=read('phase')
    require(phase['sha256']==pin['sha256'] and phase['matrix']['right']==152 and phase['split']['right']==32,'phase')
    nextphase=read('phase2')
    require(nextphase['sha256']==pin['sha256'] and nextphase['review']=='dd4ca879bd6e095e6087101f86bd61d8f72163f2','second replay')
    require(len(nextphase['exits'])==14 and nextphase['novel']['right']==768 and nextphase['explain']['wrongAbsence']==0,'phase2 archive')
    require(gates['component']['phase']['attemptedHides']==[['return','visible'],['return-same','visible']],'diagnose phase')
    print('Second replay',nextphase['exits'])
    if any(v for k,v in phase['exits'].items() if k!='return'): failures.append('first replay')
    if any(nextphase['exits'].values()): failures.append('second replay')
    print('Phase runner',gates['component']['phase']['exit'],phase['exits'])
    for s,n in [('k',25),('n',12)]:
        r=read(s)
        require(len(r['checks'])==n and all(x['result']=='PASS' for x in r['checks']),s)
        print(s,gates['component'][s]['exit'],n)
    ui=read('rebuilt-ui')
    require(len([x for x in ui if x.startswith(('ok','FAIL'))])==31,'rebuilt')
    if gates['component']['ui']['exit']: failures.append('check:ui')
    print('Rebuilt UI',gates['component']['ui']['exit'],[x for x in ui if x.startswith('FAIL')])
    for s,n in [('repeat',10),('isolated',5)]:
        rep=read(s)
        require(n==len(rep['runs']) and rep['sha256']==pin['sha256'],s)
        tests=[]
        for i,event in enumerate(rep['runs']):
            required={'U29'} if s=='isolated' and i>=3 else {'U11','U21','U28','U29','U30'}
            require({x['id'] for x in event['results']}==required and event['exit']==gates['component'][event['name']]['exit'],event['name'])
            tests.extend(event['results'])
            if s=='isolated' and any(not t['ok'] for t in event['results']): failures.append(event['name'])
            for test in event['results']:
                if test['id']!='U29': continue
                if test['ok']:
                    details=test['detail']
                elif 'MÁLO VZORKŮ' in test['error']:
                    details=json.loads(test['error'][test['error'].index('{'):])
                    require(any(entry['samples']<=20 for entry in details.values()),'samples')
                else:
                    if 'STARÁ SHODA' in test.get('error',''): failures.append(event['name']+' stale')
                    continue
                require(len(details)==6,'U29 modes')
                for k,entry in details.items():
                    if entry['stale']: failures.append(event['name']+k)
                    if k.startswith('navrat'):
                        require([x[1] for x in entry['turns']]==['hidden','visible'],'hidden > visible')
        for k in ('U11','U21','U28','U29','U30'):
            rows=[r for r in tests if r['id']==k]
            print(s,k,sum(x['ok'] for x in rows),'/',len(rows),[r.get('error','')[:50] for r in rows if not r['ok']])
            if k=='U29':
                require(all(not entry['stale'] and entry['samples']>20 for r in rows if r['ok'] for entry in r['detail'].values()),'U29')
            if k=='U21':
                require(all(r['detail']['leftMs']>1500 and 0<r['detail']['lateMs']<4000 for r in rows if r['ok']),'U21')
    quiet=read('quiet')['rows']
    quiet=[r for r in quiet if r['mode'] in ('poll','large')]
    require(len(quiet)==4 and all(r['sameHtml'] and r['old']['display']=='outdated' and r['fresh'][0].startswith('591 Kč') for r in quiet),'quiet')


def check():
    pin=read('integrity')
    sha=pin['sha256']
    require(sha==pin['rebuilt']=='de41bac80ed69afe71c25c4b0a67bc17ca846f50a36c7c9a31c987e3e16f99a3','pin')
    file=Path(sys.argv[1]) if len(sys.argv)>1 else base.parents[1]/pin['archive']
    require(hashlib.sha256(file.read_bytes()).hexdigest()==sha,'candidate')
    with zipfile.ZipFile(file) as z:
        require(len(z.namelist())==29 and pin['files']=={n:hashlib.sha256(z.read(n)).hexdigest() for n in z.namelist()},'files')
    require(read('trees')['candidate']==pin['commit'],'tree')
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
        require(doc['sha']==sha and len(doc['rows'])==(4 if group=='field' else 2),group)
        for r in doc['rows']:
            require(r['passed'] and r['http']==200 and r['reference']==r['after'] and r['prices']==r['updatedPrices'] and not r['after']['cut'],'live')
            require(r['titleMatches'] and r['samePath'] and not r['info']['errors'] and not r['info']['requestsFromPanel'] and not r['info']['fixture'],'live origin')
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
    require(all(x['ok'] and [a for a,_ in x['current']]==['583'] for x in limits),'limits retain price')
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
    for test in ('watch',):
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
    for row in read('return')['rows']+read('return-quiet')['rows']:
        if row['mode'] in ['click','click-repeat','timeout'] and row['paintedOld']: failures.append(row['mode'])
    require(pin['commit']=='930c31f489896cd0517777e56e6697e9f1998655' and set(pin['manifest']['permissions'])=={'activeTab','scripting'},'identity')
    tree=read('trees')
    require(tree['changes'].get('D',0)==0 and tree['prototype27']['current']==tree['prototype27']['prospective'] and set(tree['retainedPRs'])=={'32','33'},'main')
    for s,n in [('original',31),('direct',31),('alone-full',31),('u11',1),('u11-net',1)]:
        r=read(s)
        require(r['sha256']==sha and r['files']==pin['files'] and len(r['results'])==n and r['total']==n,s)
        require(r['passed']==sum(x['ok'] for x in r['results']),s)
        print(s,r['passed'],'/',n)
        if r['passed']!=n and s not in ['original','direct']: failures.append(s)
        if s=='alone-full':
            require({x['id'] for x in r['results']}=={f'U{i:02}' for i in range(1,32)},s)
            u29=next(t for t in r['results'] if t['id']=='U29')
            if u29['ok']:
                require(len(u29['detail'])==6 and all(not x['stale'] and x['samples']>20 and [y[1] for y in x['turns']]==(['hidden','visible'] if name.startswith('navrat') else []) for name,x in u29['detail'].items()),'primary U29')
        for t in r['results']:
            if t['id']=='U29' and 'STARÁ SHODA' in t.get('error',''): failures.append(s+' stale')
    require(len(title['rows'])==6 and not title['consoleHits'] and title['manual']['actual']==[['GET',False]],'title controls')
    variants=read('titles')
    require(len(variants['rows'])==13 and variants['switching']['ok'],'switching')
    print('Title cases',[(r['id'],len(r['hits'])) for r in variants['rows'] if not r['ok']])
    if not all(r['ok'] for r in variants['rows']): failures.append('title variants')
    otp=read('otp')
    require(len(otp['rows'])==7 and not otp['consoleHits'],'OTP inputs')
    exposed=[]
    for i,r in enumerate(otp['rows']):
        require(r['request']==1 and r['detailMatchesOriginal']==r['inTitleSection']==r['detail']['visible'],'OTP position')
        require(not any(any(r[s].values()) for s in ('before','home','list','overview','closed')),'OTP outside')
        if r['detail']['visible']: exposed.append(i)
    print('OTP, complete in Title',exposed,'of',len(otp['rows']))
    if exposed: failures.append('P1 metadata title')
    require(len(read('more-privacy')['output'])==9 and all(not x['hits'] and x['retained'] for x in read('more-privacy')['output'].values()),'secrets')
    require(all(x['cookieVisible'] and not x['exposed'] and not x['consoleHits'] for x in read('confidential-b-zip')['trials']),'cookie')
    require(read('capture-b-zip')['guest']['ok'] and read('capture-b-zip')['guest']['status']=='unavailable','capture')
    require(len(read('early')['rows'])==12 and all(x['stable']==['idle',True] for x in read('early')['rows']),'early')
    editor=read('editor')
    require(guide['tabToShow']==0 and guide['newTime'] and guide['homeAgain']['request']==1 and guide['stale']['display']=='outdated' and guide['returnFocus']=='card-prices','keyboard')
    require('7 Nalezené ceny 0 Možné rozpory 7 Bez závěru' in guide['card'] and all(not x['overflow'] for x in editor['sizes']),'readability')
    require(len(editor['trials'])==10 and all(len(x['folds'])==1 and x['folds'][0].startswith('583 Kč') for x in editor['trials'][1:]),'editor')
    for x in editor['trials'][1:]:
        want='Bez závěru' if x['id'].startswith('coupon-') else ('Stejná částka' if x['q']==583 else 'Možný rozpor')
        require(want in x['folds'][0],x['id'])
    display=read('display-b-zip')
    require(len(display['conditions'])==16 and len(display['changes'])==6 and all(t['automatic']['display']==('current' if t['mode']=='color' else 'outdated') for t in display['changes']),'css')
    seo=read('seo-b-zip')
    require(len(seo['rows'])==10 and all(x['same'] for x in seo['rows']) and seo['images']['summary']['totalBytes']==31237,'seo')
    require(len(read('viewport')[pin['commit']])==4,'viewport')
    require([c['completed']['status'] for c in read('counters')]==['FAIL','FAIL','PASS'],'counters')
    ct=read('contract')
    require(len(ct['examples'])==17 and all(x[-1]==(x[2]!='none') for x in ct['examples']) and len(ct['checks'])==14 and not any(x['accepted'] for x in ct['checks'].values()),'contract')
    api=[r for r in read('background')['rows'] if r['mode'].startswith('api-')]
    require([r['reply']['value'][1] for r in api]==['current','outdated','unconfirmed'] and not any(r['during'][0] for r in api) and api[-1]['later'][1]=='current','freshness')
    ctrl=[r for r in read('background')['rows'] if r['mode']=='return-control'][0]
    require(ctrl['background'][0]=='hidden' and ctrl['staleSamples'] and min(ctrl['staleSamples'])>=ctrl['sourceBusy'][1],'positive')
    for row in read('return-quiet')['rows']:
        if row['mode'] in ['click','click-repeat','timeout']:
            require(row['after']['request']==1 and row['after']['phase']=='old','click')
            frames=[x for x in row['frames'] if 0<=x[0]<row['sourceBusy'][1] and x[1]=='frame' and x[2]=='visible' and x[5]]
            require(bool(frames),row['mode']+' no observation')
            if any(x[6] or x[7] for x in frames): failures.append(row['mode'])
        else:
            print('Playwright attempted hide',row['mode'],row['hidden'],'samples',len(row['paintedOld']))
    require([r["seen"][1] for r in read("focus")["rows"]]==["hidden","visible","visible","hidden"],"focus emulation")
    acts=read('visibility')['rows']
    require(len(acts)==6,'visibility')
    for a in acts:
        obs=[x for x in a['trace'] if x[0]>=0 and x[2]=='visible']
        require(len([o for o in obs if o[1]=='frame'])==a['frames']>0 and a['events']==['hidden','visible']*(1+int(a['twice'])) and all(x[5]==1 for x in a['trace']),'visibility sequence')
        if not a['ok'] or any((x[6] or x[7]) and (a['changed'] or x[0]<a['busy'][1]) for x in obs): failures.append(a['mode'])
    print('Additional visible frames',sum(x['frames'] for x in acts))
    sessions=read('sessions-b-zip')
    require(sessions['winner'][3]==5 and sessions['closed'][2]=='TAB_CLOSED' and sessions['closed'][-1] is None,'document')
    live2=read('public/live')
    require(live2['sha256']==sha and len(live2['results'])==4 and all(r['status']==200 and r['unseen']==0 and r['returnWithoutScan'] and r['refreshIsNewScan'] for r in live2['results']),'provided live')
    inputs=read('inputs')
    require(sum(len(x) for x in inputs.values())==176 and len([1 for v in inputs.values() if v[0][-1]!='LIMIT'])==72 and sum(len(g)-len({x[1] for x in g}) for g in inputs.values())==8,'distinct')
    c=read('comparison')
    require(c['new-prices']['after']['correct']==len(strict)-len(bad) and c['split']['after']['correct']==len(fragments)-len(wrong),'historical comparison')
    for n in ('independent','novel'):
        rows=read(n)
        total,price,want,ui,ui_n=(1024,'731',dict(PASS=304,FAIL=304,NONE=416),'proof',16) if n=='independent' else (768,'647',dict(PASS=224,FAIL=224,NONE=320),'extra-ui',12)
        require(len(rows)==len({(x['sha'],x['view']) for x in rows})==total and len({x['sha'] for x in rows})==total//2,'unique '+n)
        require(Counter(x['want'] for x in rows)==want,'expected '+n)
        byhtml={x['sha']:x for x in rows if x['view']=='desktop'}
        require(len(byhtml)==total//2,n)
        bad=Counter()
        for x in rows:
            mains=[a for a in x['roles'] if a[1]]
            require([[a[0],a[3]] for a in mains]==x['current'],n+' role')
            role=len(mains)==1 and mains[0][0]==price and mains[0][2]=='current'
            ok=x['got']==x['want'] and not x['errors'] and role
            require(ok==x['ok'],n+' '+x['id'])
            if not ok: bad[x['id']]+=1
            require(all(x[k]==byhtml[x['sha']][k] for k in ('roles','current','got','want')),n+' widths')
        summary=c['additional'] if n=='independent' else c['novel']['after']
        require(summary['correct']==len(rows)-sum(bad.values()),'counts')
        print(n,summary['correct'],len(rows),bad)
        failures.extend(sorted(bad))
        panels=read(ui)['rows']
        require(len(panels)==ui_n,'panel count')
        for r in panels:
            x=byhtml[r['sha']]
            require(r['model']['status']=='done' and all(r[k]==x[k] for k in ('id','format','source','q','want')),'panel identity')
            require([[str(a),b,z,v,why] for a,z,b,v,why in r['model']['items']]==x['roles'],'panel model')
            require([str(f.split()[0]) for f in r['folds']]==[a for a,_ in x['current']] and r['scan']['request']==1,'UI amounts')
            for f,(_,v) in zip(r['folds'],x['current']):
                require({'match':'Stejná částka','mismatch':'Možný rozpor','unverified':'Bez závěru'}[v] in f,'UI verdict')
    for section,count in [('shield',36),('ordinary',12),('confirm',12)]:
        cases=read(section)['rows']
        require(len(cases)==count and all(x['request']==1 and x['price'] and x['api']['ready'] and x['title']['present'] and x['title']['hasQuote'] and x['sameTitle'] for x in cases),section)
        issues=Counter(x['id'] for x in cases if not x['ok'])
        leaks=Counter(x['id'] for x in cases if x['secret'] and x['title']['valueExact'] and x['title']['quoteContains'])
        print(section,'failures',issues,'whole title and citation',leaks)
        if issues or leaks: failures.append('sensitive title '+section)
    require(len({(x['id'],x['copies']) for x in read('shield')['rows']+read('ordinary')['rows']})==48,'title keys')
    require(all(x in read('shield')['rows'] for x in read('initial-shield')['rows']),'title evidence')
    require(len(read('control')['conditions'])==16 and len(read('control')['titles'])==11,'differential')
    require(c['keyComparison']['novel']['identical']==768 and c['keyComparison']['explain']['identical']==192,'prior keys')
    explain=read('explain')
    require(len({x['sha'] for x in explain})==192,'reason cases')
    for x in explain:
        require(x['offers']==[[str(x['q']),'CZK',byhtml[x['sha']]['right']]] and x['incorrect']==any(z[2]=='NO_DECLARED_OFFER' for z in x['reasons']),'offer')
    print('Incorrect reason',Counter(x['id'] for x in explain if x['incorrect']))
    if any(x['incorrect'] for x in explain): failures.append('P2 reason')
    suites(pin,failures)
    print('FAIL' if failures else 'PASS',failures)
    return int(bool(failures))
try:
    sys.exit(check())
except Exception as e:
    print('BLOCKED',repr(e))
    sys.exit(2)
