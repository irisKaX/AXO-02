"""Audit the denominators and produce per-URL rows from the sanitized records."""
import json
import os
from collections import Counter
from pathlib import Path

src = Path(os.getenv('INPUT', Path(__file__).parent / 'evidence'))
out = Path(os.getenv('OUT', '/tmp/axo19/results'))
out.mkdir(parents=True, exist_ok=True)


def read(name):
    return json.loads((src / (name + '.json')).read_text())


live = read('live')
ref = read('reference')
keys = {x[0] for x in ref['ids']}
views = live['views']
assert len({(v['page'], v['view']) for v in views}) == 48
assert not live['blocked'] and not live['errors']
parts = {}
lines = ['| Veřejná stránka | Desktop | Mobil | Shody D + M | Otevřené D + M |',
         '|---|---:|---:|---:|---:|']
for page in sorted({v['page'] for v in views}):
    d, m = sorted([v for v in views if v['page'] == page], key=lambda v: v['view'])
    assert m['url'] == d['url']
    cells = []
    m_count, open_count = [], []
    for row in [d, m]:
        c = row['reference'][1]
        assert c == row['reference'][0]
        cells.append(f"{c['assigned']}/{c['visible']}")
        m_count.append(str(c['match']))
        open_count.append(str(c['comparable'] - c['compared']))
    line = [f"[{page}]({d['url']})", *cells, ' + '.join(m_count), ' + '.join(open_count)]
    lines.append('| ' + ' | '.join(line) + ' |')
for view in ['desktop', 'mobile']:
    chosen = [v for v in views if v['view'] == view]
    rows = [r for v in chosen for r in v['byId']]
    eligible = [r for r in rows if r[2] is not None]
    assert len(eligible) == 90
    assert all(r[1] and r[2] and r[5][0] == 'read' for r in eligible)
    assert len({r[0] for r in rows}) == len(rows)
    assert all(r[4] == r[5] for r in rows)
    unresolved = {r[0]: r[5][2] for r in eligible if r[5][1] == 'none'}
    assert set(unresolved) == keys
    parts[view] = {'observations': len(chosen),
                   'reference': sum((Counter(v['reference'][1]) for v in chosen), Counter()),
                   'knownPriceOnPageAndInLd': len(eligible),
                   'open': unresolved, 'incomplete': [r[0] for r in rows if r[5][0] != 'read']}
direct = {k: sum((Counter(v['dom'].get(k, {})) for v in views), Counter())
          for k in sorted(set().union(*(v['dom'] for v in views)))}
proofs = [x for v in views for x in v['links']]
sums = {'started': live['started'], 'ended': max(v['utc'] for v in views),
        'chrome': live['browser'], 'views': parts, 'nodeValues': direct,
        'decided': Counter(x[0] for x in proofs), 'badProof': sum(not all(x[2:]) for x in proofs),
        'sectionOrphans': sum(sum(s[2:]) for v in views for s in v['sections'].values()),
        'sections': {key: sum(v['sections'][key][0] for v in views) for key in views[0]['sections']}}
for side in ['source', 'zip']:
    k = read('live-' + side)
    assert k['code'] == 0 and k['files'] == read('archive')['files']
    assert len(k['checks']) == 4
    for test in k['checks']:
        assert test['result'] == 'PASS' and test['display'] == 'current'
        assert test['status'] == test['after10s'].strip() == 'done'
        assert test['versions']['analyzer'] == '1.4.1'
assert read('live-source')['checks'] == read('live-zip')['checks']
if (src / 'detail.json').exists():
    detail = read('detail')
    settled = [e for e in detail['views'] if e['phase'] == 'settled']
    follow = {'started': detail['started'], 'settled': len(settled), 'blocked': detail['blocked'],
              'absent': sum(len(x['audit']['absent']) for x in settled),
              'date': max(x['utc'] for x in detail['views'])}
    for key in ['og', 'cta', 'ld', 'prices']:
        follow[key] = [sum(col) for col in zip(*(x['audit'][key] for x in settled))]
    sums['detail'] = follow
if (src / 'diagnosis.json').exists():
    review = read('diagnosis')
    stable = [e for e in review['views'] if e['phase'] == 'settled']
    cta = [e['audit']['cta'] for e in stable]
    misses = [item for e in stable for item in e['audit']['ctaDiff']]
    sums['mobileLabelReview'] = {'views': len(stable), 'blocked': review['blocked'],
                                 'actions': sum(x[0] for x in cta), 'textContent': sum(x[1] for x in cta),
                                 'renderedInstead': sum(x.get('content') and x.get('element') or 0 for x in misses)}
if (src / 'numbers.json').exists():
    numbers = read('numbers')
    stable = [e for e in numbers['views'] if e['phase'] == 'settled']
    counts = sum((Counter(e['counts']) for e in stable), Counter())
    sums['numberReview'] = {'views': len(stable), 'blocked': numbers['blocked'], 'categories': counts,
                            'reported': sum(e['reported'] for e in stable),
                            'sourceRowsWithCheck': sum(e['sources'] for e in stable)}
(out / 'public.json').write_text(json.dumps(sums, ensure_ascii=False, indent=2) + '\n')
(out / 'urls.md').write_text('\n'.join(lines) + '\n')
print(sums.get('detail', sums['decided']))
