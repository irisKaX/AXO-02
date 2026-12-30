"""Small extracts for the local examples only. Do not feed real page output to this tool."""
import json,sys
from pathlib import Path
src=Path(sys.argv[1])
data=[]
for id in ['answer-pair-false-1','answer-split-false-1','answer-vague-false-1','mark-true-1','mark-false-1','conflictExact-1','seats-other-1','activeOr-1']:
    rows=[json.loads(line)for line in (src/(id+'.detail')).read_text().splitlines()]
    result={'id':id,'fixture':rows[0]['html'],'text':list(dict.fromkeys(rows[0]['text'])),'prices':rows[0]['prices'],'sample':[]}
    for r in rows[1:]:
        if r['version']!='1.3.0' or result['sample'] and r['time']==result['sample'][-1]['at']:continue
        if any(s['at']==r['time'] for s in result['sample']):continue
        out={'at':r['time'],'contradicted':r['summary']['contradicted'],'verdicts':[]}
        for v in r['results']:
            c=v['context']
            t=c.get('timing',{})
            out['verdicts'].append({**{k:v[k]for k in ('ruleId','reasonCode','status','explanation')},**{k:c[k]for k in ('productName','offerNames','place','period','label','role','basis','validFrom','validThrough','paired','resolution')if k in c},'time':t.get('reason'),'limits':[[l.get(k)for k in ('property','edge','original','normalized','applied')]for l in t.get('limits',[])]})
        result['sample'].append(out)
    data.append(result)
Path(__file__).with_name('evidence').joinpath('examples.json').write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n')
