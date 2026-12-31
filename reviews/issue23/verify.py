"""Verify the frozen observations and denominators of #23. No network or browser.
A successful audit means the report agrees with the evidence, including known failures.
"""
from collections import Counter
import hashlib
import json
from pathlib import Path
import subprocess as sp

root = Path(__file__).resolve().parent
if not __debug__:
    raise SystemExit("Run without -O")

def load(name):
    return json.loads((root / 'evidence' / (name + '.json')).read_text())

def git(*args):
    return sp.check_output(['git', *args], cwd=root)

archives = load('integrity')
for k, data in archives.items():
    raw = git('show', data['commit'] + ':' + data['name'])
    assert hashlib.sha256(raw).hexdigest() == data['sha256'] == data['buildTreeZip']
    assert sorted(data['manifest']['permissions']) == (
        ['activeTab', 'debugger', 'scripting'] if k == 'c' else ['activeTab', 'scripting']
    )
a = archives['a']['commit']
b = archives['b']['commit']
assert a != b == archives['c']['commit']
git('merge-base', '--is-ancestor', a, b)
git('diff', '--exit-code', a, b, '--', 'src/collector', 'src/analyzer')
print("Origins and module trees agree")

for suite, n, raw, adjusted in [
    ('matrix', 258, (230, 254, 254), (234, 258, 258)),
    ('extra', 8, (8, 8, 8), (8, 8, 8)),
    ('new', 214, (134, 142, 142), (134, 142, 142))
]:
    rows = load('prices-' + suite)
    assert len(rows) == n
    assert len({(r['id'], r['view'], r['time'], r['p'], r['q'], r['source']) for r in rows}) == n
    rekeyed = [r for r in rows if r['want'] != r['key']]
    assert len(rekeyed) == (4 if suite == 'matrix' else 0)
    assert all(r['id'] in ['conflict-683', 'conflict-691'] and r['time'].startswith('2027-07-15') for r in rekeyed)
    for k, expected, actual in zip(['old', 'a', 'b'], raw, adjusted):
        assert sum(r[k]['got'] == r['want'] for r in rows) == expected
        assert sum(r[k]['got'] == r['key'] for r in rows) == actual
        assert not any(r[k]['errors'] for r in rows)
    for r in rows:
        assert r['a'] == r['b']
        if r['old']['got'] == r['key']:
            assert r['a']['got'] == r['key']
    observed = Counter((r['key'], r['a']['got']) for r in rows)
    if suite == 'new':
        assert observed == {('PASS','PASS'):30, ('FAIL','FAIL'):30, ('NONE','NONE'):82,
                            ('NONE','PASS'):34, ('NONE','FAIL'):34, ('NONE','MISSING'):4}
    print(suite, n, dict(observed))

for k, cases in [('a', 12), ('b', 17)]:
    contract = load(k+'-contract')
    assert len(contract['examples']) == cases and all(c[3] == (c[2] != 'none') for c in contract['examples'])
    assert len(contract['checks']) == 14 and all(not c['accepted'] for c in contract['checks'].values())
    assert contract['simulated']['afterLateSame'] == 'unconfirmed' and contract['simulated']['lateDiscarded']
    for origin in ['source', 'zip']:
        run = load(k+'-native-'+origin)
        assert run['real'] and run['status'] == 'PASS' and run['files'] == archives[k]['files']
        versions = run['path']['versions']
        assert (versions['collector'], versions['analyzer']) == ('1.1.7', '1.4.2')
        assert [c[:3] for c in run['mixed']['claims']] == [['structured','PASS','683'], ['faq','FAIL','691']]
        assert len(run['watch']) == 9 and all(c['automatic'][1] == 'outdated' for c in run['watch'])
        privacy = load(k+'-privacy')[origin]
        assert len(privacy) == 9 and all(not c['hits'] and c['retained'] for c in privacy.values())
    session = load('sessions-'+k+'-zip')
    assert session['closed'][1:] == ['none', 'TAB_CLOSED', 6, None]
    assert session['winner'][3] == 5 and session['address'][2] == 'ADDRESS_CHANGED'
    assert session['other']['byId'][2] == 'PERMISSION_REQUIRED'
    assert session['other']['manual'][2] == 'NO_SOURCE_TAB'
    for mode in ('swap', 'inline'):
        sample = session[mode]
        assert sample['checked'][1] == 'current' and sample['checked'][-1] != sample['fresh'][-1]
    period = load('period-'+k+'-zip')
    assert period['checked']['nowDelta'] > 3000 and period['checked']['prices'][0][2] == 'match'
    assert period['after']['prices'][0][2] == 'unverified' and 'PAST_PRICE' in period['after']['prices'][0][3]
    rows = load('public/field-'+k)['rows']
    assert len(rows) == 6 and all(r['http'] == 200 and r['valid'] for r in rows)
    assert sum(r['events'] for r in rows) == (24 if k=='a' else 42)
    assert all(r['prices'] == r['dom']['amount'] == r['dom']['visible'] for r in rows)
    assert all(r['dom']['images'] == r['dom']['sameSrc'] for r in rows)
    assert sum(r['prices'] for r in rows) == 47 and sum(r['dom']['images'] for r in rows) == 426
    oneplay = [r for r in rows if r['address'].endswith('/oneplay')]
    assert len(oneplay) == 2 and all(r['dom']['komfortCards'] == [[199]] and r['dom']['faqOpen'] == 0
                                   and ['INFO','ANNOUNCED_PRICE',249] in r['komfort'][0][-1] for r in oneplay)
    if k == 'b':
        assert all(r['after'] == ['checked', 200, 'ALLOWED'] for r in rows)
        assert sum(r['files']['shownMeasured'] for r in rows) == 339
        assert sum(r['dom']['bytesKnown'] for r in rows) == sum(r['dom']['sameBytes'] for r in rows) == 327
    print(k, 'API, browser, privacy controls, two stale results and public page totals verified')

for k, tag, count in [('a','K',22), ('b','K',22), ('b','Nsrc',10), ('b','Nzip',10),
                      ('c','Nsrc',22), ('c','Nzip',22)]:
    run = load(k+'-'+tag)
    assert run['files'] == archives[k]['files']
    if tag != 'Nsrc':
        assert run['zipSha256'] == archives[k]['sha256']
    assert len({r['id'] for r in run['checks']}) == count == len(run['checks'])
    failed = [r['id'] for r in run['checks'] if r['result'] != 'PASS']
    assert failed == (['P09'] if (k,tag) == ('c','Nzip') else [])
for k, tag in [('a','k90'), ('b','k90'), ('b','l01'), ('c','l01')]:
    run = load('public/'+tag+'-'+k)
    assert run['zipSha256'] == archives[k]['sha256'] and len(run['checks']) == 3
    if tag == 'l01' and k == 'c':
        assert all(r['after'][0] == 'stale' and len(r['previews']) == 3
                   and all(p['state']=='ready' for p in r['previews'].values()) for r in run['checks'])
    if tag == 'l01' and k == 'b':
        assert all(r['display']=='outdated' and r['headers'][0]=='not-observed' for r in run['checks'])
for origin in ['source','zip']:
    test = load('capture-c-'+origin)
    assert test['guest']['pixel'] == [31,77,215]
    assert test['signed']['capturedPrivate'] and test['signed']['pixel'] == [233,46,74]
    seo = load('seo-b-'+origin)
    indexed = {r['id']:r for r in seo['rows']}
    assert len(indexed) == (10 if origin=='source' else 9)
    assert [r['id'] for r in seo['rows'] if not r['same']] == ['same-scheme', 'one-slash']
    assert all(indexed[name]['after'][:2] == ['ALLOWED','green'] for name in ['unknown-date','scope','one-slash'])
    assert indexed['valid-expired']['after'][0] == 'EXPIRED'
    image = seo['images']
    assert (image['size'], image['gzipBytes']) == (31237,224)
    measured = [r for r in image['rows'] if r[3]=='measured']
    assert [r[4] for r in measured] == [31237,31237] and measured[0][5] == measured[1][5]
    assert image['rows'][-1][-1] == 'NOT_EXPOSED'
assert load('capture-b-zip')['guest']['requests'] == []
print("K, N, P, live observations, SEO, images and private-content failure verified")


for branch in ['', '8a1c0c4/', '4ef4115/']:
    nav=load(branch+'navigation-b-zip')
    assert nav['first']['response']['redirectCount']==1
    assert nav['base']['status'][1]=='outdated'
    assert nav['changed']['response']['status']==404 and nav['changed']['headers']==['checked',200]
    assert nav['early']['offset'] < 0 < nav['late']['offset']
    assert nav['lateHeaders']['decision'] == ['ALLOWED','green']
    assert nav['lateHeaders']['status'][1]==('outdated' if branch=='4ef4115/' else 'current')
    assert nav['refreshed']['decision'] == ['EXPIRED','red']
for suite in ['matrix','extra','new']:
    after=load('2a0eb3d/prices-'+suite)
    before=load('prices-'+suite)
    assert len(after)==len(before)
    assert all(r['got']==r['key']==before[r['row']]['key'] and not r['errors'] for r in after)
for rev,k in [('2a0eb3d','a'), ('4ef4115','b')]:
    assert load(rev+'/period-'+k+'-zip')['automatic']['display']=='outdated'
    s=load(rev+'/sessions-'+k+'-zip')
    assert s['swap']['automatic'][1]==s['inline']['automatic'][1]=='outdated'
for rev in ['8a1c0c4', '4ef4115']:
    r=load(rev+'/capture-c-zip')
    assert all(r[t]['code']=='ANONYMOUS_NOT_ALLOWED' and not r[t]['requests'] for t in ['guest','signed'])
print('Follow-up findings checked separately')

gates = load('gates')
for k, n in [('a', 14), ('b', 16)]:
    group = gates[k]
    report = group['offline']
    assert report['commit'] == archives[k]['commit'] and report['clean'] and report['code']==1
    assert len(report['results'])==17 and sum(x['exit']==0 for x in report['results'])==n
    assert group['collector']['python']==[44] and group['reference']['node'][0]['pass']==120
    assert group['check']['confirmedEnds']==4 and group['check']['totals'][-1]==['56','60','56','56']
    assert group['13']['acceptanceOK']==34
    for name,total in [('chain',234), ('unit',234), ('unit2',234), ('plain',234), ('13',279),
                       ('14',243), ('15',137), ('17',138)]:
        row=group[name]['node'][0]
        failures=int(name in ('chain','unit'))+2*int(k=='b' and name=='13')
        assert (row['tests'],row['pass'],row['fail'])==(total,total-failures,failures)
        assert not row['skipped'] and not row['cancelled']
    assert group['replay']['replay'][-1]['numbers']['správné']==1366
    assert group['core2']['node'][0]['pass']==(22 if k=='a' else 96)
    assert [s for s in group['core']['browser'] if not s.endswith('PASS')]==['K20 PRODUCT']
    assert [s for s in group['core2']['browser'] if not s.endswith('PASS')]==([] if k=='a' else ['P09 PRODUCT'])
    assert len(group['core2']['browser'])==(44 if k=='a' else 76)
assert gates['b']['core2']['xvfbCleanupError'] and gates['b']['core2']['exit']==5
assert gates['b']['counters2']['node'][0]['pass']==27
assert gates['a']['dom2']['exit']==gates['a']['native2']['exit']==gates['a']['interface2']['exit']==0
assert all(r['exit']==0 for r in gates['P09']) and len(gates['P09'])==3
assert len(load('redaction-alone'))==26 and all(r['ok'] for r in load('redaction-alone'))
print('All project run counts and reported failures checked')
print('These are evidence consistency checks. The product verdict is FAIL.')
