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
for suite in ['original','u11','u11-outside','u11-net','u11-local','u21-1','u21-2','phase','k','n']:
    f=suite+'.json'
    row=read(f)
    row['from']=Path(row['from']).name
    row.get('environment',{}).pop('path',None)
    if suite not in ('k','n'):
        assert row['from']==pkg['archive'] and row['sha256']==pkg['sha256']
        if 'files' in row: assert row['files']==pkg['files']
    save(f,row)
for case in ['direct','direct-outer']:
    f=case+'.json'
    rec=read(f)
    assert rec['sha256']==pkg['sha256']
    rec['from']=Path(rec['from']).name
    rec.pop('note',None)
    for row in rec['results']:
        row['error']=re.search(r'net::ERR_[A-Z_]+',row['error']).group(0)
    save(f,rec)
for case in ['headers','display','freshness','seo','sessions','capture','period','confidential','navigation']:
    f=case+'-b-zip.json'
    row=read(f)
    if 'files' in row: assert row['files']==list(pkg['files'])
    save(f,row)
for case in ['split','quiet','early','dates','viewport','counters','contract','more-privacy','u11-local-diag','u11-net-diag','history/prices','editor','privacy30','watch','background','return']:
    f=case+'.json'
    save(Path(f).name,read(f))
for case in ['prices25','oneplay','history/prices-new','history/prices-matrix','history/prices-extra']:
    f=case+'.json'
    save(Path(f).name,read(f),True)
log=(d/'log/ui.log').read_text()
ui=[x.replace(str(d),'…') for x in log.splitlines() if re.search(r'^(ok\s+U|FAIL U|\s+U\d+ první klik|[0-9]+/27)',x)]
assert len([x for x in ui if x.startswith(('ok','FAIL'))])==27
save('rebuilt-ui.json',ui)
print('Export verified')
