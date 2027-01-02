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
    if counts(s): info['node']=counts(s)
    bad=re.findall(r'^✖ (.*?) \([\d.]+ms\)',s.split('✖ failing tests:')[0],re.M)
    if bad: info['failedTests']=bad
    py=[int(x) for x in re.findall(r'Ran (\d+) tests? in',s)]
    if py: info['python']=py
    errs=re.findall(r'^(?:FAIL|ERROR): (test_\w+)',s,re.M)
    if errs: info['pythonFailures']=errs
    ids=re.findall(r'^(PASS|PRODUCT|TEST|ENVIRONMENT|SKIP)\s+([KNP]\d+)\s',s,re.M)
    if ids: info['browser']=[f'{i} {v}' for v,i in ids]
    if ' kód ' in s:
        info['subcommands']={tag:{'exit':int(code),'seconds':int(t)} for tag,code,t in re.findall(r'^([\w-]+) kód (\d+) (\d+) s$',s,re.M)}
        if not info['subcommands']: info.pop('subcommands')
    if re.search(r'verified \d+ files ',s):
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
def offline(folder):
    data=json.loads(text(d/folder/'final.json'))
    for step in data['results']:
        step.pop('command',None)
        s=text(d/folder/(step['name']+'.log'))
        step.update(result(s))
        step['skipLines']=len(re.findall('^SKIP',s,re.M))
        if step['name'].startswith('python-'):
            step.pop('browser',None)
            step['passLines']=len(re.findall('^PASS ',s,re.M))
        if step['name']=='analyzer':
            final=s.split('\n1.1.9 {')[-1].split('\n}\n{ unproven:')[0]
            step['referenceCounts']={k:int(v) for k,v in re.findall(r'^  (\w+): (\d+),$',final,re.M)}
            step['acceptanceOK']=len(re.findall(r'^(?:desktop|mobile) .* OK$',s,re.M))
    return data
report={'offline':offline('second-offline'),'initial':offline('offline'),'component':{},'timeline':text(log/'progress').splitlines()}
for f in sorted(log.glob('*.rc')):
    name=f.stem
    raw=text(log/(name+'.log'))
    report['component'][name]={'exit':code(name),**result(raw)}
    if name=='phase':
        report['component'][name]['summary']=json.loads(text(d/'phase/souhrn.json'))['results']
    if name in ('watch-initial','watch','low-load','probe','return','return-quiet','again-access','logic-pre','second-offline'):
        choices=['Timeout 35000ms exceeded','SUID sandbox','Cannot find module','error while loading shared libraries','problem while cleaning up temporary directory']
        report['component'][name]['notes']=[x for x in choices if x in raw]
encoded=json.dumps(report,indent=2,ensure_ascii=False)+'\n'
assert not any(x in encoded for x in ('/tmp/','/workspace/','<html','authorization:','cookie:','token=','https://'))
(out/'gates.json').write_text(encoded)
print('Offline',report['offline']['code'],len(report['offline']['results']))
print('Nonzero',[(k,v['exit']) for k,v in report['component'].items() if v['exit']])
