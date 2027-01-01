"""Re-score the anonymized archive. Exit 1 for discrepancies, 2 for an incomplete archive."""
from collections import Counter
import json
from pathlib import Path
import re
import sys

folder=Path(__file__).resolve().parent/'evidence'
def get(name):
    try:
        return json.loads((folder/(name+'.json')).read_text())
    except (OSError,ValueError):
        require(False,name)
def require(value,lab):
    if not value:
        print('Incomplete or inconsistent evidence:',lab)
        sys.exit(2)

def score():
    errors=Counter()
    for f in folder.rglob('*.json'):
        raw=f.read_text()
        require(not re.search(r'(?i)bearer |cookie:|authorization:|data:image/|[?&](token|key)=|/(tmp|workspace)/|<html|@example|"(?:tabId|snapshotId|chromeDocumentId|targetId)"\s*:',raw),f.name)
    pkg=get('integrity')
    sha='8ada5b23624e2bbd62a2057c3f922facfdeee9bfa2a6e88db9e581d574342c80'
    require(pkg['sha256']==pkg['githubContents']==pkg['rebuilt']==sha and len(pkg['files'])==9,'archive')
    g=get('gates')
    off=g['offline']
    require(off['commit']==pkg['commit']=='7f18ae3e903e7c05e6858a29149a280fc81355d0' and off['clean'],'base')
    require(len(off['results'])==17 and all(x['exit']==0 for x in off['results']),'offline')
    require(g['component']['interface']['node'][0]['pass']==121,'contract')
    for kind,n in [('K',24),('N',11)]:
        for mode in ('folder','original','rebuilt'):
            v=get(kind+'-'+mode)
            require(v['files']==pkg['files'] and (mode=='folder' or v['zipSha256']==sha),kind)
            require(len({x['id'] for x in v['checks']})==n and all(x['result']=='PASS' for x in v['checks']),kind)
    for name,n in [('new',214),('matrix',258),('extra',8)]:
        rows=get('prices-'+name)
        require(len(rows)==n and all(x['a']==x['b'] for x in rows),name)
        print(name,n,'raw',sum(x['want']==x['b']['got'] for x in rows),'key',sum(x['key']==x['b']['got'] for x in rows))
        for x in rows:
            expected=x['want']
            if name=='matrix' and x['id'] in ['conflict-683','conflict-691'] and x['time']=='2027-07-15T10:00:00.000Z':
                expected='PASS' if x['p']==x['q'] else 'FAIL'
            require(x['key']==expected,'key')
            if x['b']['errors'] or x['b']['got']!=expected: errors['historical']+=1
    time=get('oneplay')
    require(len(time)==48,'Oneplay')
    for row in time:
        if not row['ok'] or row['visible']!=[str(row['p'])]: errors['Oneplay']+=1
    rows=get('prices25')
    require(len(rows)==432 and len({(x['id'],x['view'],x['q'],x['time']) for x in rows})==432,'matrix 25')
    print('Jantar',Counter((x['want'],x['got']) for x in rows))
    for x in rows:
        if x['got']!=x['want']: errors['P1 conditions '+x['got']]+=1
        if x['errors'] or not x['ui']: errors['proof or model']+=1
        if x.get('alarmMiss'): errors['P2 validity timer']+=1
    changes=get('display-b-zip')
    require(len(changes['changes'])==6 and len(changes['conditions'])==16,'visibility')
    for x in changes['changes']:
        if x['shown']!=x['visible'] and x['automatic']['display']=='current': errors['P1 old price after swap']+=1
    flow=get('freshness-b-zip')
    require(flow['sameDoc'] and flow['distinctSnapshot'] and flow['refreshed'][-1]==['641'],'client')
    require(flow['later'][3]=='outdated' and flow['manual']['returned'][3]=='current','freshness trace')
    require(all(x['events']['iface']=='1.1' for x in [get('sessions-b-zip'),get('headers-b-zip'),get('navigation-b-zip')]),'live interface')
    demo=get('contract')
    require(len(demo['examples'])==17 and len(demo['checks'])==14 and not any(x['accepted'] for x in demo['checks'].values()),'model')
    capture=get('capture-b-zip')['guest']
    require(capture['ok'] and not capture['requests'] and capture['status']=='unavailable','capture')
    h=get('headers-b-zip')
    require(len(h['rows'])==14 and h['overlap']['newer']==h['overlap']['final'],'late answer')
    for x in h['rows']:
        if x['want']!=x['result']: errors['P1 robots']+=1
    c=get('confidential-b-zip')['trials']
    require(len(c)==2 and all(not x['exposed'] and not x['consoleHits'] and x['requests']==([] if x['hidden'] else [['GET',False,False,False]]) for x in c),'protected URL')
    require(not any(x['hits'] for v in get('privacy').values() for x in v.values()),'masked values')
    for suffix in ('zip','source'):
        s=get('seo-b-'+suffix)
        require(len(s['rows'])==10 and all(x['same'] for x in s['rows']),'canonical')
        require(s['images']['summary']['totalBytes']==31237 and s['images']['summary']['files']==1,'images')
    public=get('public/field-b')['rows']
    require(len(public)==6 and len(set(x['address'] for x in public))==4,'O2')
    for r in public:
        d=r['dom']
        require(r['valid'] and r['step']=='done' and r['http']==200 and r['state']==['1.1','1.1.7','1.4.3','done','current',True],r['address'])
        require(d['nodes']==d['resolved']==d['visible']==d['amount']==r['prices'] and d['sameBytes']==d['bytesKnown'] and d['sameSrc']==d['images'],'DOM')
        require(all(d[part][2] for part in ('canonical','viewport','robots')) and r['after'][:2]==['checked',200],'public declarations')
        if r['address'].endswith('/osobni/oneplay'):
            require(d['faqOpen']==0 and d['komfortCards']==[[199]] and r['komfort'][0][0]==199 and ['INFO','ANNOUNCED_PRICE',249] in r['komfort'][0][2],'public Komfort')
    for name in ['k90-b','l01-b']:
        for path in ['public/first/','public/']:
            data=get(path+name)
            require(data['zipSha256']==sha and len(data['checks'])==3 and all(x['result']=='PASS' for x in data['checks']),name)
    print('Public',sum(r['events'] for r in public),'events,',sum(r['prices'] for r in public),'visible price references')
    print('Discrepancies in pinned base',dict(errors))
    return 1 if errors else 0
if __name__=='__main__':
    sys.exit(score())
