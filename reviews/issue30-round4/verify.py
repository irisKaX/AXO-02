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
    for s,passed in [('interface',147),('expected',150),('phase',160),('ui',172)]:
        row=gates['component'][s]
        require(row['node'][0]['tests']==passed,s)
        if row['node'][0]['pass']!=passed: failures.append(s)
    for k in ('compile','compile-core','compile-ui','package','compare','diff','source-ui','source-core','contract','viewport','counters','r-prices25','r-history','r-oneplay','r-navigation','r-seo','r-capture','r-freshness','r-display','r-transitions','r-boundary','r-confidential','r-headers'):
        require(gates['component'][k]['exit']==0,k)
    first=read('replay25')
    require(first['prices25']['right']==432 and first['oneplay']['right']==48 and len(first['exits'])==6 and not any(first['exits'].values()),'phase25')
    phase=read('replay30-1')
    require(phase['sha256']==pin['sha256'] and phase['matrix']['right']==152 and phase['split']['right']==32,'phase')
    nextphase=read('replay30-2')
    require(nextphase['sha256']==pin['sha256'] and nextphase['review']=='dd4ca879bd6e095e6087101f86bd61d8f72163f2','second replay')
    require(len(nextphase['exits'])==14 and nextphase['novel']['right']==768 and nextphase['explain']['wrongAbsence']==0,'phase2 archive')

    third=read('replay30-3')
    require(third['sha256']==pin['sha256'] and third['review']=='c5da6db07d6953cd4287a7ec7dbc4f0658d89db8','third replay')
    require(third['independent']['right']==1024,'replay 3')
    all_parts=['testy','25','30-1','30-2','30-3','navrat']
    full=read('souhrn')
    require([x['name'] for x in full['results']]==all_parts and full['results']==gates['component']['phase']['summary'],'combined command')
    require(full['failed']==[x['name'] for x in full['results'] if x['code']!=0] and bool(full['failed'])==bool(gates['component']['phase']['exit']),'exit')
    if full['failed']:failures.append('check:phase2 '+str(full['failed']))
    for name,row in [('first',phase),('second',nextphase),('third',third)]:
        print(name,row['exits'])
        if any(row['exits'].values()):failures.append(name)
    fault=read('fault')
    require(fault['synthetic'] and fault['original']==hashlib.sha256((base.parents[1]/'tests/phase2/all.mjs').read_bytes()).hexdigest(),'actual runner')
    require([r['inject'] for r in fault['rows']]==['clean']+all_parts,'fault list')
    for r in fault['rows']:
        expect=[] if r['inject']=='clean' else [r['inject']]
        require(r['markers']==all_parts[1:] and r['exit']==int(bool(expect)) and r['failed']==expect and [x['name'] for x in r['results'] if x['code']] ==expect,'synthetic failure')
    for s,n in [('k',25),('n',12),('quiet-k',25),('quiet-n',12)]:
        rows=read(s)['checks']
        require(len(rows)==n,s)
        bad=[r['id'] for r in rows if r['result']!='PASS']
        print(s,n,bad)
        if bad and s.startswith('quiet'):failures.append(s)
    for i in range(1,4):
        require(gates['component'][f'redaction-{i}']['exit']==0,'redaction')
    ui=read('rebuilt-ui')
    require(len([x for x in ui if x.startswith(('ok','FAIL'))])==32,'rebuilt')
    if gates['component']['ui']['exit']: failures.append('check:ui')
    print('Rebuilt UI',gates['component']['ui']['exit'],[x for x in ui if x.startswith('FAIL')])
    for s,n in [('repeat',10),('isolated',5),('single',12)]:
        rep=read(s)
        require(n==len(rep['runs']) and rep['sha256']==pin['sha256'],s)
        tests=[]
        for i,event in enumerate(rep['runs']):
            required={event['name'].split('-')[1]} if s=='single' else {'U29'} if s=='isolated' and i>=3 else {'U11','U19','U20','U21','U28','U29','U30'}
            require({x['id'] for x in event['results']}==required and event['exit']==gates['component'][event['name']]['exit'],event['name'])
            tests.extend(event['results'])
            if any(not t['ok'] for t in event['results']): failures.append(event['name'])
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
                    if entry['samples']<30:print('Below handoff 30',event['name'],k,entry['samples'])
                    if k.endswith('nedostupna') and not any(x[1]=='unsure' for x in entry['states']):failures.append('no unsure '+event['name'])
                    if k.startswith('navrat'):
                        require([x[1] for x in entry['turns']]==['hidden','visible'],'hidden > visible')
        for k in ('U11','U19','U20','U21','U28','U29','U30'):
            rows=[r for r in tests if r['id']==k]
            if not rows:continue
            print(s,k,sum(x['ok'] for x in rows),'/',len(rows),[r.get('error','')[:50] for r in rows if not r['ok']])
            if k=='U29':
                require(all(not entry['stale'] and entry['samples']>20 for r in rows if r['ok'] for entry in r['detail'].values()),'U29')
            if k=='U21':
                require(all(r['detail']['leftMs']>1500 and 0<r['detail']['lateMs']<4000 for r in rows if r['ok']),'U21')
    active=read('navrat')
    require(active['sha256']==pin['sha256'] and [x['id'] for x in active['results']]==['U27','U29'],'actual return')
    if active['passed']!=2:failures.append('navrat')
    else:
        turns=active['results'][1]['detail']
        require(len(turns)==6 and all(not row['stale'] and row['samples']>20 and [x[1] for x in row['turns']]==(['hidden','visible'] if mode.startswith('navrat') else []) for mode,row in turns.items()),'combined real return')
    quiet=read('quiet')['rows']
    quiet=[r for r in quiet if r['mode'] in ('poll','large')]
    require(len(quiet)==4 and all(r['sameHtml'] and r['old']['display']=='outdated' and r['fresh'][0].startswith('591 Kč') for r in quiet),'quiet')


def check():
    pin=read('integrity')
    sha=pin['sha256']
    require(sha==pin['rebuilt']=='a39a63bbf196282b535eeebb23f3d18035ea4ab63aace3db167216e8d37a2c19','pin')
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
        require(doc['sha']==sha and len(doc['rows'])==4,group)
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
    require(len(live)==55,'live count')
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
    require(pin['commit']=='d3133821531b74f0ccdd594cfc8d6940152a8722' and set(pin['manifest']['permissions'])=={'activeTab','scripting'},'identity')
    tree=read('trees')
    require(tree['changes'].get('D',0)==0 and tree['prototype27']['current']==tree['prototype27']['prospective'] and set(tree['retainedPRs'])=={'32','33'},'main')
    for s,n in [('direct',32),('alone-full',32),('u11',1),('u11-net',1)]:
        r=read(s)
        require(r['sha256']==sha and r['files']==pin['files'] and len(r['results'])==n and r['total']==n,s)
        require(r['passed']==sum(x['ok'] for x in r['results']),s)
        print(s,r['passed'],'/',n)
        if r['passed']!=n: failures.append(s)
        if s=='alone-full':
            require({x['id'] for x in r['results']}=={f'U{i:02}' for i in range(1,33)},s)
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
    require(guide['tabToScan']==1 and guide['tabToShow']==0 and guide['newTime'] and guide['homeAgain']['request']==1 and guide['stale']['display']=='outdated' and guide['returnFocus']=='card-prices','keyboard')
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
    require(live2['sha256']==sha and len(live2['results'])==8 and [r['total'] for r in live2['results']]==[13,7,7,2,10,7,7,2] and all(r['status']==200 and r['unseen']==0 and r['returnWithoutScan'] and r['refreshIsNewScan'] for r in live2['results']),'provided live')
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
        summary=c[n]['after']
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
    require(len(read('first4')['rows'])==4 and all(x['ok'] for x in read('first4')['rows']),'first tests')
    require(len(read('control')['conditions'])==16 and len(read('control')['titles'])==20,'differential')
    require(c['keyComparison']['novel']['identical']==768 and c['keyComparison']['explain']['identical']==192,'prior keys')
    explain=read('explain')
    require(len({x['sha'] for x in explain})==192,'reason cases')
    for x in explain:
        require(x['offers']==[[str(x['q']),'CZK',byhtml[x['sha']]['right']]] and x['incorrect']==any(z[2]=='NO_DECLARED_OFFER' for z in x['reasons']),'offer')
    print('Incorrect reason',Counter(x['id'] for x in explain if x['incorrect']))
    if any(x['incorrect'] for x in explain): failures.append('P2 reason')
    require(c['keyComparison']['independent']['identical']==1024,'1,024 keys')
    for name,total in [('independent',1024),('novel',768),('variants',384)]:
        rows=read(name)
        require(len({(r['view'],r['sha']) for r in rows})==total and len(rows)==total,'unique '+name)
        require(c[name]['uniqueTrials']==total,'comparison')
        for r in rows:
            require(r['sourceRead'] and r['explanation'] and (r['source']!='structured' or r['offerRead']==[[str(r['q']),r['right']]]),'actual counterpart')
            if r['want']=='NONE':require('neuvád' not in r['explanation'][0],'false absence')
        if any(not x['ok'] for x in rows):failures.append(name)
    require(Counter(x['want'] for x in read('variants'))==dict(PASS=96,FAIL=96,NONE=192),'variants oracle')
    for name,n,k,ui in [('multiple',100,18,'multi-ui'),('logic',96,12,'logic-ui')]:
        rows=read(name)
        require(len(rows)==n and len({(x['view'],x['sha']) for x in rows})==n,'unique '+name)
        panels=read(ui)['rows']
        require(len(panels)==k,'supplementary UI count')
        for row in rows:
            want=row['want']
            amounts=[753,865] if want=='two' else [753]
            ok=sorted(x[0] for x in row['current'])==amounts and all(x[1]=='current' and x[2]==('unverified' if want=='two' else want) for x in row['current'])
            require(ok==row['ok'],'supplementary scoring')
        for panel in panels:
            x=next(x for x in rows if x['sha']==panel['sha'] and x['view']=='desktop')
            got=[[amount,role,state,reason,description] for amount,role,current,state,reason,description in panel['model']['items'] if current]
            require(x['current']==got and panel['scan']['request']==1 and panel['model']['status']=='done','supplementary ZIP')
            require(len(panel['folds'])==len(got),panel['id'])
            for line,item in zip(panel['folds'],got):
                require(line.startswith(str(item[0])+' Kč') and {'match':'Stejná částka','mismatch':'Možný rozpor','unverified':'Bez závěru'}[item[2]] in line,'supplementary UI')
        print(name,c[name]['groups']['total'])
        if any(not x['ok'] for x in rows):failures.append(name)
    cases=[x for f in ('pilot4','access1','access2','access3','access4','benign4') for x in read(f)['rows']]
    require(len(cases)==len({(r['id'],r['copies']) for r in cases})==52,'accessibility titles')
    for r in cases:
        require(r['sameTitle'] and r['request']==1 and r['price'] and r['api']['ready'] and r['title']['hasQuote'],'title inputs')
        require(len(r['ax'])==8 and r['clip']['selected'] and r['clip']['equal'] and r['url']['equal'] and not r['url']['has'],'readback')
    repeats=[r for f in sorted((base/'evidence').glob('again-*.json')) for r in read(f.stem)['rows']]
    require(Counter((r['id'],r['copies']) for r in repeats)==Counter({(id,cp):3 for id in ['sms','access','en2','reverse','ordinal','account'] for cp in [False,True]}),'repeat coverage')
    require(repeats and all(r['price'] and r['clip']['equal'] and r['url']['equal'] for r in repeats),'repeats')
    for scope,rows in [('new',cases),('repetitions',repeats)]:
        for r in rows:
            if r['secret']:
                stored=r['transport'] or any(x['storage'] for x in r['observed'].values())
                seen=any(x['seen'] for x in r['ax'].values()) or r['clip']['has'] or r['title']['quoteContains'] or r['api']['model']
                if stored:failures.append('transport or storage')
                require(not seen or not r['ok'],'undercounted exposure')
            else:require(r['title']['valueExact'] and r['api']['valueExact'] and r['clip']['has'],'public title')
        bad=Counter(r['id'] for r in rows if not r['ok'])
        print(scope,len(rows),bad)
        if bad:failures.append('privacy '+scope)
    timing=read('timing')
    for key in ['repeat','direct','navrat','alone-full','isolated','single']:
        u=timing[key]['U29']
        require(u['hiddenThenVisible']==u['returns'] and u['unsure']==u['timeouts'],key+' state')
        if u['stale'] or u['intervalsAtMost20']:failures.append('insufficient U29 '+key)
    suites(pin,failures)
    print('FAIL' if failures else 'PASS',failures)
    return int(bool(failures))
try:
    sys.exit(check())
except Exception as e:
    print('BLOCKED',repr(e))
    sys.exit(2)
