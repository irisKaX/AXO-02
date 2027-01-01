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
assert pkg['sha256']==pkg['rebuilt']==pkg['githubContents']
for group,count in [('K',24),('N',11)]:
    for folder in ('folder','original','rebuilt'):
        name=f'{group}-{folder}.json'
        data=read(name)
        data['from']=Path(data['from']).name
        data['environment'].pop('path',None)
        assert data['files']==pkg['files']
        if folder!='folder':
            assert data['zipSha256']==pkg['sha256']
        assert len(data['checks'])==count
        assert all(c['result']=='PASS' for c in data['checks'])
        save(name,data)
for part in ['contract','privacy','native-source','native-zip','perf']:
    data=read('out/'+part+'.json')
    if part.startswith('native'):
        assert data['files']==pkg['files'] and data['real']
        trace=data['path']
        for key in ['identity','tab']:
            del trace[key]
        trace['transitions']=[row[:4] for row in trace['transitions']]
    save(part+'.json',data)
for part in ['integrity','capture-b-zip','seo-b-source','seo-b-zip','navigation-b-zip','period-b-zip','sessions-b-zip',
             'timers','counters','prices','details','viewport','oneplay','confidential-b-zip','headers-b-zip',
             'freshness-b-zip','display-b-zip','public-direct','public-outer']:
    save(part+'.json',read(part+'.json'))
save('redaction-time.json',read('log/redaction-time.log'))
for part in ['prices-matrix','prices-extra','prices-new','prices25']:
    save(part+'.json',read(part+'.json'),True)
print('Exported results and projections, no raw page content.')
