"""Export selected evidence only. No raw profiles, browsing logs or injected title values."""
from pathlib import Path
import json,re,sys
d=Path(sys.argv[1]).resolve()
out=Path(__file__).resolve().parent/'evidence'
out.mkdir(exist_ok=True)
partial='--partial' in sys.argv
def read(n):
    return json.loads((d/(n+'.json')).read_text())
def code(n):
    return int((d/'log'/(n+'.rc')).read_text().strip())
def exists(n):
    if (d/(n+'.json')).is_file(): return True
    if not partial: raise FileNotFoundError(n)
    return False
def save(n,x,lines=False):
    if lines:
        text='[\n'+',\n'.join('  '+json.dumps(row,ensure_ascii=False,separators=(',',':')) for row in x)+'\n]\n'
    else:
        text=json.dumps(x,ensure_ascii=False,indent=2)+'\n'
    assert not re.search(r'(?i)bearer |cookie:|authorization:|data:image/|[?&](token|key)=|/(tmp|workspace)/|<html|@example',text),n
    (out/(n+'.json')).write_text(text)
def sanitize(event):
    if 'from' in event:event['from']=Path(event['from']).name
    event.get('environment',{}).pop('path',None)
    for t in event.get('results',[]):
        if 'error' in t:
            t['error']=re.sub(r'\x1b\[[0-9;]*m','',t['error']).replace(str(d),'…')
    return event
pkg=read('integrity')
assert pkg['sha256']==pkg['rebuilt']
save('integrity',pkg)
def original(row):
    assert row['from']==pkg['archive'] and row['sha256']==pkg['sha256']
    if 'files' in row:assert row['files']==pkg['files']
for n in ['direct','alone-full','u11','u11-net','k','n','quiet-k','quiet-n']:
    if not exists(n):continue
    data=sanitize(read(n))
    if n.endswith(('k','n')):
        for test in data['checks']:
            if test['result']!='PASS':
                for key in ['reason','message','detail','error']:
                    if key in test and isinstance(test[key],str):test[key]=test[key].split(' {')[0][:165]
    else:original(data)
    save(n,data)
for n in 'headers display freshness seo sessions capture period confidential navigation'.split():
    f=n+'-b-zip'
    if exists(f):
        data=read(f)
        if 'files' in data:assert data['files']==list(pkg['files'])
        save(f,data)
for f in ('new-prices split early dates viewport counters contract more-privacy u11-net-diag history/prices editor privacy30 watch-initial watch background return visibility focus otp titles extra-ui inputs control trees fault quiet').split():
    if exists(f):save(Path(f).name,read(f))
for f in ('independent novel variants multiple logic explain prices25 oneplay history/prices-new history/prices-matrix history/prices-extra').split():
    if exists(f):save(Path(f).name,read(f),True)
for f in 'proof multi-ui logic-ui shield1 shield2 shield3 ordinary confirm first4 pilot4 access1 access2 access3 access4 benign4 return-quiet'.split()+sorted(p.stem for p in d.glob('again-*.json')):
    if not exists(f):continue
    data=read(f)
    assert data['info']['sha']==pkg['sha256']
    if f.startswith(('access','again-','pilot','benign','shield','first4','confirm','ordinary')):
        for r in data['rows']:
            if r['secret']:
                assert '@' in r['label'] and not re.search(r'\d{6}',json.dumps(r))
            assert not r.keys() & {'marker','n','page','key'}
    save(f,data)
if all((d/('shield'+i+'.json')).is_file() for i in '123'):
    save('shield',dict(rows=[r for i in '123' for r in read('shield'+i)['rows']]))
for f in ['replay25','replay30-1','replay30-2','replay30-3','navrat','souhrn']:
    if not exists('phase/'+f):continue
    data=sanitize(read('phase/'+f))
    if f!='souhrn':original(data)
    save(f,data)
def trials(names,filename):
    runs=[]
    for name in names:
        event=sanitize(read('repeat/'+name))
        original(event)
        for k in ['from','files','sha256']:event.pop(k)
        event.update(name=name,exit=code(name))
        runs.append(event)
    save(filename,dict(sha256=pkg['sha256'],runs=runs))
if partial:sys.exit(0)
trials(['trial-'+str(i) for i in range(1,11)],'repeat')
trials(['alone-'+str(i) for i in range(1,6)],'isolated')
trials(['single-'+u+'-'+str(i) for u in ['U11','U19','U21','U29'] for i in range(1,4)],'single')
log=(d/'log/ui.log').read_text()
ui=[x.replace(str(d),'…') for x in log.splitlines() if re.search(r'^(ok\s+U|FAIL U|\s+U\d+ první klik|[0-9]+/32)',x)]
assert len([x for x in ui if x.startswith(('ok','FAIL'))])==32
save('rebuilt-ui',ui)
print('Export verified')
