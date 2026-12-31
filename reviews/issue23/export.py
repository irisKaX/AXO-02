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
    assert not re.search(r'(?i)bearer |cookie:|authorization:|data:image/|[?&](token|key)=|/tmp/|<html|@example',text), name
    (out/name).write_text(text)
pkg = read('integrity.json')
for k in 'abc':
    assert pkg[k]['sha256']==pkg[k]['buildTreeZip']
    for test in (['K'] if k=='a' else ['K','Nsrc','Nzip'] if k=='b' else ['Nsrc','Nzip']):
        name=f'{k}-{test}.json'
        if not (d/name).exists():
            print('waiting for',name)
            continue
        data=read(name)
        data['from']=Path(data['from']).name
        data['environment'].pop('path',None)
        assert data['files']==pkg[k]['files'],name
        if data.get('zipSha256'):
            assert data['zipSha256']==pkg[k]['sha256']
        for c in data['checks']:
            if c.get('error'):
                c['error']='See analysis of '+c['id']
        save(name,data)
    if k=='c':
        continue
    for test in ['contract','native-source','native-zip','privacy']:
        file=f'out/{k}/{test}.json'
        if not (d/file).exists():
            print('waiting for',file)
            continue
        data=read(file)
        if test.startswith('native'):
            assert data['files']==pkg[k]['files'] and data['real']
            trace=data['path']
            for key in ['identity','tab']:
                del trace[key]
            trace['transitions']=[row[:4] for row in trace['transitions']]
        save(k+'-'+test+'.json',data)
for name in ['capture-c-source','capture-c-zip','capture-b-zip','seo-b-source','seo-b-zip','details','period-a-zip','period-b-zip','sessions-a-zip','sessions-b-zip','integrity','prices']:
    save(name+'.json', read(name+'.json'))
for name in ['prices-matrix.json','prices-extra.json','prices-new.json']:
    save(name,read(name),True)
