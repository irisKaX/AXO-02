"""Read the unmodified runners' logs; retain counts, failure names and exits only."""
from pathlib import Path
import re
import sys
import json

d = Path(sys.argv[1]).resolve()
out = Path(__file__).resolve().parent/'evidence'
log = d/'log'
def text(p):
    return p.read_text(errors='replace') if p.exists() else ''
def code(t):
    x=text(log/(t+'.rc')).strip()
    return int(x) if x else None
def counts(s):
    n=re.findall(r'ℹ tests (\d+)\nℹ suites \d+\nℹ pass (\d+)\nℹ fail (\d+)\nℹ cancelled (\d+)\nℹ skipped (\d+)\nℹ todo (\d+)',s)
    return [dict(zip(('tests','pass','fail','cancelled','skipped','todo'),map(int,v))) for v in n]
def result(s):
    info={}
    if "xvfb-run: error: problem while cleaning up temporary directory" in s:
        info['xvfbCleanupError']=True
    if "kód " in s:
        info['runnerCodes']=[int(n) for n in re.findall(r'^kód (\d+)$',s,re.M)]
    if counts(s): info['node']=counts(s)
    bad=re.findall(r'^✖ (.*?) \([\d.]+ms\)',s.split('✖ failing tests:')[0],re.M)
    if bad: info['failedTests']=bad
    py=[int(x) for x in re.findall(r'Ran (\d+) tests? in',s)]
    if py: info['python']=py
    errs=re.findall(r'^(?:FAIL|ERROR): (test_\w+)',s,re.M)
    if errs: info['pythonFailures']=errs
    ids=re.findall(r'^(PASS|PRODUCT|TEST|ENVIRONMENT|SKIP)\s+([KNP]\d+)\s',s,re.M)
    if ids: info['browser']=[f'{i} {v}' for v,i in ids]
    if 'verified 8 files' in s or 'verified 9 files' in s:
        info['verifiedZips']=re.findall(r'verified \d+ files ([0-9a-f]{64})',s)
    if 'unproven: 4' in s:
        info['unchangedUnproven']=s.count('unproven: 4, lost: [], regressed: [], fixed: 0, missing: []')
        info['confirmedEnds']=len(re.findall(r'^Doložený konec .*v pořádku',s,re.M))
        info['totals']=re.findall(r'coverage: \{ numerator: (\d+), denominator: (\d+) \},\n  precision: \{ numerator: (\d+), denominator: (\d+)',s)
    if 'správné' in s:
        info['replay']=[dict(version=v,commit=c,numbers=json.loads(x)) for v,c,x in re.findall(r'^(\d+\.\d+\.\d+) (\w{7}) (\{"správné".*?})$',s,re.M)]
    ms = re.findall(r'^✖ (.*?) \(([\d.]+)ms\)',s.split('✖ failing tests:')[0],re.M)
    if ms:
        info['timesOfFailedTestsMs']=[float(t) for _, t in ms]
    if "Běhy: " in s:
        info['offlineReference'] = next(x for x in s.splitlines() if x.startswith('Běhy: '))
    if 'verified ' in s and ' | median' in s:
        info['collectorMeasurements'] = [x for x in s.splitlines() if ' | verified ' in x]
    perf = re.findall(r'^(200|800) (\d) (\d\.\d\.\d) ([\d.]+) ([\d.]+)$',s,re.M)
    if perf:
        info['performance']=[dict(size=int(size),batch=int(batch),version=v,median=float(m),p95=float(p)) for size,batch,v,m,p in perf]
    logged = len(re.findall(r'^PASS ',s,re.M))
    if logged and not ids:
        info['passLines']=logged
    return info
report={}
for k in 'ab':
    root=d/(k+'-final')
    meta=root/'final.json'
    suite=report[k]={}
    if meta.exists():
        doc=json.loads(text(meta))
        for x in doc['results']:
            x.pop('command',None)
            s=text(root/(x['name']+'.log'))
            x.update(result(s))
            x['skipLines']=len(re.findall('^SKIP',s,re.M))
        suite['offline']=doc
    else:
        print('offline pending',k)
    for name in ('interface','core','interface2','dom2','chain','collector','reference','check','13','14','17','15','replay','native2','unit','core2','unit2','counters2','13again','native3','core3','interface3','plain'):
        t=k+'-'+name
        if not (log/(t+'.log')).exists(): continue
        s=text(log/(t+'.log'))
        suite[name]={'exit':code(t),**result(s)}
        if name.startswith('13'):
            suite[name]['acceptanceOK']=len(re.findall(r'^(?:desktop|mobile) .* OK$',s,re.M))
    print(k,{name:v.get('exit',v.get('code')) for name,v in suite.items()})
report['P09']=[{'exit':code('p09-'+str(i)),**result(text(log/f'p09-{i}.log'))} for i in range(1,4)]
encoded=json.dumps(report,indent=2,ensure_ascii=False)+'\n'
assert not any(x in encoded for x in ('/tmp/','<html','authorization:','cookie:','token=','https://'))
(out/'gates.json').write_text(encoded)
