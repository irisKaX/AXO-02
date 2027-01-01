"""Use the first review only for input keys and before/after counts, never for a new conclusion."""
from pathlib import Path
import subprocess as sp
from collections import Counter
import json
e=Path(__file__).resolve().parent/'evidence'
old='016a732823bb37d891da1cc08bb782844b8137c8'
if not __debug__: raise RuntimeError('Assertions required')
def previous(n):
    return json.loads(sp.check_output(['git','show',old+':reviews/issue30/evidence/'+n+'.json']))
def current(n):
    return json.loads((e/(n+'.json')).read_text())
def stats(xs):
    return dict(n=len(xs),correct=sum(x['ok'] for x in xs),
                falseMatch=sum(x['got']=='PASS' and x['want']!='PASS' for x in xs),
                falseMismatch=sum(x['got']=='FAIL' and x['want']!='FAIL' for x in xs),
                missingDecision=sum(x['want'] in ('PASS','FAIL') and x['got'] in ('MISSING','NONE') for x in xs),
                missingMain=sum(not any(a==str(x.get('p',583)) for a,_ in x['current']) for x in xs),
                extra=sum(a!=str(x.get('p',583)) for x in xs for a,_ in x['current']),
                got=Counter(x['got'] for x in xs))
report={'baseline':old,'keyComparison':{}}
for n,fields in {'prices25':'id view p q source time want','oneplay':'view open structured ms p time expected','dates':'kind stamp valid ms','new-prices':'view id source q want','split':'view id source q want','headers-b-zip':'id meta tag want'}.items():
    a,b=previous(n),current(n)
    if n=='headers-b-zip': a,b=a['rows'],b['rows']
    def controls(xs):
        return Counter(json.dumps([x[k] for k in fields.split()],sort_keys=True) for x in xs)
    assert controls(a)==controls(b),n
    report['keyComparison'][n]=dict(keys=fields.split(),identical=len(b))
    if n in ['new-prices','split']:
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
allcases=current('novel')
report['additional']=stats(allcases)
report['additional']['distinctHtml']=len({r['sha'] for r in allcases})
report['issues']={id:stats([x for x in allcases if x['id']==id and not x['ok']]) for id in sorted({x['id'] for x in allcases if not x['ok']})}
(e/'comparison.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
print(report['fixedDistinctHtml'],len(report['repeatedHtml']),report['additional'])
