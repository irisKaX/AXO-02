"""Reduce local review evidence. No HTML, cookie records, pixels, absolute paths or runtime IDs."""
from pathlib import Path
import json
import re
import sys

d = Path(sys.argv[1]).resolve()
out = Path(__file__).resolve().parent / 'evidence'
out.mkdir(exist_ok=True)
def read(file):
    return json.loads((d/file).read_text())
def save(name, value, rows=False):
    if rows:
        text = '[\n' + ',\n'.join('  '+json.dumps(x,ensure_ascii=False,separators=(',',':')) for x in value) + '\n]\n'
    else:
        text = json.dumps(value, ensure_ascii=False, indent=2)+'\n'
    assert not re.search(r'(?i)bearer |cookie:|authorization:|data:image/|[?&](token|key)=|/(tmp|workspace)/|<html|@example',text), name
    (out/name).write_text(text)
pkg=read('integrity.json')
assert pkg['sha256']==pkg['rebuilt']
save('integrity.json',pkg)
for suite in ['original','direct','u11','u11-net']:
    f=suite+'.json'
    row=read(f)
    row['from']=Path(row['from']).name
    for t in row.get('results',[]):
        if 'error' in t: t['error']=re.sub(r'\x1b\[[0-9;]*m','',t['error']).replace(str(d),'…')
    row.get('environment',{}).pop('path',None)
    if suite not in ('k','n'):
        assert row['from']==pkg['archive'] and row['sha256']==pkg['sha256']
        if 'files' in row: assert row['files']==pkg['files']
    save(f,row)
for case in ['headers','display','freshness','seo','sessions','capture','period','confidential','navigation']:
    f=case+'-b-zip.json'
    row=read(f)
    if 'files' in row: assert row['files']==list(pkg['files'])
    save(f,row)
for case in ['new-prices','split','early','dates','viewport','counters','contract','more-privacy','u11-net-diag','history/prices','editor','privacy30','watch','background','return','visibility','focus','otp','titles','extra-ui','inputs','control','pilot','proof-initial','trees']:
    f=case+'.json'
    save(Path(f).name,read(f))
for case in ['independent','novel','explain','prices25','oneplay','history/prices-new','history/prices-matrix','history/prices-extra']:
    f=case+'.json'
    save(Path(f).name,read(f),True)
if '--early' in sys.argv: sys.exit(0)
for label in ['proof','shield','ordinary','confirm','return-quiet']:
    row=read(label+'.json')
    assert row['info']['sha']==pkg['sha256']
    save(label+'.json',row)
def replay(f):
    lines=(d/('log/'+f+'.log')).read_text().splitlines()
    return json.loads([x for x in lines if x.startswith('{') and '"sha256"' in x and '"exits"' in x][-1])
phase=replay('phase')
assert phase['sha256']==pkg['sha256']
save('phase.json',phase)
p2=replay('official2')
assert p2['sha256']==pkg['sha256']
save('phase2.json',p2)
for label in ['alone-full']:
    row=read(label+'.json')
    assert row['files']==pkg['files'] and row['sha256']==pkg['sha256']
    row['from']=Path(row['from']).name
    save(label+'.json',row)
def trials(names,filename):
    runs=[]
    for name in names:
        event=read('repeat/'+name+'.json')
        assert event.pop('from').endswith('/'+pkg['archive']) and event.pop('files')==pkg['files']
        assert event.pop('sha256')==pkg['sha256']
        event['name']=name
        event['exit']=int((d/'log'/(name+'.rc')).read_text())
        runs.append(event)
    save(filename,dict(sha256=pkg['sha256'],runs=runs))
trials(['trial-'+str(i) for i in range(1,11)],'repeat.json')
for suite in ['k','n']:
    f=suite+'.json'
    row=read(f)
    row['from']=Path(row['from']).name
    for t in row.get('results',[]):
        if 'error' in t: t['error']=re.sub(r'\x1b\[[0-9;]*m','',t['error']).replace(str(d),'…')
    row.get('environment',{}).pop('path',None)
    save(f,row)
log=(d/'log/ui.log').read_text()
ui=[x.replace(str(d),'…') for x in log.splitlines() if re.search(r'^(ok\s+U|FAIL U|\s+U\d+ první klik|[0-9]+/31)',x)]
assert len([x for x in ui if x.startswith(('ok','FAIL'))])==31
save('rebuilt-ui.json',ui)
if '--part' in sys.argv:
    sys.exit(0)
trials(['alone-'+str(i) for i in range(1,6)],'isolated.json')
save('quiet.json',read('quiet.json'))
print('Export verified')
