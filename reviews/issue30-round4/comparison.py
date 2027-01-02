"""Use the third review only for input keys and before/after counts, never for a new conclusion."""
from pathlib import Path
import subprocess as sp
from collections import Counter
import json
e=Path(__file__).resolve().parent/'evidence'
old='c5da6db07d6953cd4287a7ec7dbc4f0658d89db8'
if not __debug__: raise RuntimeError('Assertions required')
def previous(n):
    return json.loads(sp.check_output(['git','show',old+':reviews/issue30-round3/evidence/'+n+'.json']))
def current(n):
    return json.loads((e/(n+'.json')).read_text())
def stats(xs):
    return dict(n=len(xs),correct=sum(x['ok'] for x in xs),
                falseMatch=sum(x['got']=='PASS' and x['want']!='PASS' for x in xs),
                falseMismatch=sum(x['got']=='FAIL' and x['want']!='FAIL' for x in xs),
                missingDecision=sum(x['want'] in ('PASS','FAIL') and x['got'] in ('MISSING','NONE') for x in xs),
                missingMain=sum(not any(a==str(x.get('p',583)) for a,_ in x['current']) for x in xs),
                extra=sum(a!=str(x.get('p',583)) for x in xs for a,_ in x['current']),
                wrongRole=sum(any(v[1] and v[2]!='current' for v in x.get('roles',[])) for x in xs),
                got=Counter(x['got'] for x in xs))
report={'baseline':old,'keyComparison':{}}
for n,fields in {'independent':'view sha visible id format source p q left right want','novel':'view sha visible id format source p q left right want','explain':'id format sha q offers','prices25':'id view p q source time want','oneplay':'view open structured ms p time expected','dates':'kind stamp valid ms','new-prices':'view id source q want','split':'view id source q want','headers-b-zip':'id meta tag want'}.items():
    a,b=previous(n),current(n)
    if n=='headers-b-zip': a,b=a['rows'],b['rows']
    def controls(xs):
        return Counter(json.dumps([x[k] for k in fields.split()],sort_keys=True) for x in xs)
    assert controls(a)==controls(b),n
    report['keyComparison'][n]=dict(keys=fields.split(),identical=len(b))
    if n in ['new-prices','split','novel','independent']:
        report[n]={}
        for label,lst in [('before',a),('after',b)]:
            fixed=[r for r in lst if r['want']!='LIMIT']
            report[n][label]=stats(fixed)
            report[n][label]['limits']=Counter(r['got'] for r in lst if r['want']=='LIMIT')
inputs=current('inputs')
refs=[(v,i,s,q,w) for group in inputs.values() for i,v,s,q,w in group]
assert Counter(refs)==Counter((x['view'],x['id'],x['source'],x['q'],x['want']) for x in current('new-prices'))
report['fixedDistinctHtml']=sum(1 for rows in inputs.values() if rows[0][-1]!='LIMIT')
report['repeatedHtml']=[rows for rows in inputs.values() if len(rows)>2]
report['explanation']={stage:sum(x['incorrect'] for x in fn('explain')) for stage,fn in [('before',previous),('after',current)]}

import re
for n in ('independent','novel','variants'):
    rows=current(n)
    out=report.setdefault(n,{})
    out['after']=stats(rows)
    out['distinctHtml']=len({r['sha'] for r in rows})
    out['distinctRenderedText']=len({r['visible'] for r in rows})
    out['expected']=Counter(r['want'] for r in rows)
    out['uniqueTrials']=len({(r['sha'],r['view']) for r in rows})
    out['confusion']={k:Counter(x['got'] for x in rows if x['want']==k) for k in ['PASS','FAIL','NONE']}
    reasons=out['reasons']={'structured':Counter(),'faq':Counter()}
    for r in rows:
        assert r['sourceRead'] and len(r['explanation'])==1
        if r['source']=='structured':
            assert r['offerRead']==[[str(r['q']),r['right']]]
        text=r['explanation'][0]
        if r['want']=='NONE':
            assert 'neuvád' not in text
            claims=re.findall('„(.*?)“',text)
            assert claims and claims[0] in r['right'] and claims[0] not in r['left'],r['id']
            if 'jinou' in text:
                assert len(claims)==2 and claims[1] in r['left'] and claims[1] not in r['right']
                result='different'
            else:
                assert 'nedokázalo' in text and r['left'].lower()==r['right'].lower()
                result='ambiguous'
        else:
            assert r['right']==r['left'] and (r['q']==r['p'])==(r['want']=='PASS')
            assert ('odpovídá' in text) == (r['want']=='PASS') and ('liší' in text)==(r['want']=='FAIL')
            result=r['want']
        reasons[r['source']][result]+=1
    print(n,out['after'],reasons)
for n in ['multiple','logic']:
    rows=current(n)
    summary=report[n]={'all':len(rows),'groups':{}}
    for key in ['total']+sorted({r['id'] for r in rows}):
        rs=[x for x in rows if key=='total' or x['id']==key]
        summary['groups'][key]=dict(n=len(rs),correct=sum(x['ok'] for x in rs),
            falseMatch=sum(x['want']=='unverified' and x['current'][0][2]=='match' for x in rs),
            falseMismatch=sum(x['want']=='unverified' and x['current'][0][2]=='mismatch' for x in rs),
            lostMatch=sum(x['want']=='match' and x['current'][0][2]=='unverified' for x in rs),
            lostMismatch=sum(x['want']=='mismatch' and x['current'][0][2]=='unverified' for x in rs),
            amountOrRole=sum(sorted(v[0] for v in x['current'])!=([753,865] if x['want']=='two' else [753]) or any(v[1]!='current' for v in x['current']) for x in rs))
    print(n,summary['groups']['total'])
(e/'comparison.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
