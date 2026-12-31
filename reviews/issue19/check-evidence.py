"""Check the evidence package, not the product. Exit 0 means the recorded findings are reproducible."""
from pathlib import Path
import json
import re
from hashlib import sha256
from zipfile import ZipFile
from subprocess import check_output

directory = Path(__file__).resolve().parent
repo = directory.parents[1]


def read(file):
    return json.loads((directory / 'evidence' / (file + '.json')).read_text())


archive = read('archive')
assert not check_output(['git', 'diff', '--name-only', archive['pin'], '--',
                         '.', ':(exclude)reviews/issue19'], cwd=repo)
zip_file = repo / archive['archive']
assert sha256(zip_file.read_bytes()).hexdigest() == archive['sha256']
with ZipFile(zip_file) as z:
    assert {k: sha256(z.read(k)).hexdigest() for k in z.namelist()} == archive['files']
for record in read('suites')['official']:
    assert record['final']['commit'] == archive['pin']
    assert record['final']['clean'] and record['final']['code'] == record['coreExit'] == 0
    assert len(record['final']['results']) == 17 and all(x['exit'] == 0 for x in record['final']['results'])
    assert [g['pass'] for g in record['suites'].values()] == [234, 120, 279, 243, 137, 71]
    assert all(x['pass'] == x['tests'] for x in record['suites'].values())
    assert record['interface'][0]['pass'] == 18 and record['issue15Protected']
    assert record['package'] == [archive['sha256']]
    assert record['native'] == [f'K{i:02}' for i in range(19)] * 2
    assert not any(record['skips'].values())
for kind in ['source', 'zip']:
    k = read('k-' + kind)
    assert k['code'] == 0 and k['files'] == archive['files']
    assert len(k['checks']) == 19 and all(x['result'] == 'PASS' for x in k['checks'])
    assert len(read('issue16')[kind]) == 7
    evidence = read('native-' + kind)
    assert evidence['real'] and evidence['files'] == archive['files']
    assert all(evidence['loaded'][n] == archive['files'][n] for n in ('ui.js','inspector.js','watch.js','collect.js'))
    assert not any(evidence['privacy'].values())
    assert all(not x['hits'] and x['retained'] for x in read('privacy')[kind].values())
    assert {x['test'] for x in evidence['watch'] if x['forced'][1] == 'current'} == {'time','label','role','ld-charset'}
    assert evidence['mixed']['verdict'] == 'mismatch' and '691' not in evidence['mixed']['line']
    assert evidence['path']['filterAndTabsAnalysisCalls'] == 1
totals = read('totals')
assert totals['review15']['byTimeAndView'] == 1366
assert [x['correct'] for x in totals['adjusted']] == [222,234]
assert [x['correct'] for x in totals['extra']] == [8,8]
assert read('matrix')['newFailures'] == 0
assert read('contract')['simulated']['afterLateSame'] == 'current'
public = read('public')
assert public['badProof'] == public['sectionOrphans'] == 0
assert public['decided'] == {'structured':154,'faq':45}
assert not public['detail']['blocked']
for key in ['live','detail','diagnosis','numbers']:
    assert not read(key)['blocked']
    assert len({(x['page'],x['view']) for x in read(key)['views']}) == 48
for file in directory.glob('*.md'):
    for path in re.findall(r'\]\(([^)]+)\)',file.read_text()):
        if not path.startswith('https://'):
            assert (directory / path.split('#')[0]).exists(), path
print('Recorded review checks passed. Candidate verdict remains FAIL.')
