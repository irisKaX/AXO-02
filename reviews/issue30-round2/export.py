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
for suite in ['original','u11','u11-net']:
    f=suite+'.json'
    row=read(f)
    row['from']=Path(row['from']).name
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
for case in ['split','early','dates','viewport','counters','contract','more-privacy','u11-net-diag','history/prices','editor','privacy30','watch','background','return','visibility','otp','titles','extra-ui','inputs','diagnosis','trees']:
    f=case+'.json'
    save(Path(f).name,read(f))
for case in ['novel','explain','prices25','oneplay','history/prices-new','history/prices-matrix','history/prices-extra']:
    f=case+'.json'
    save(Path(f).name,read(f),True)
