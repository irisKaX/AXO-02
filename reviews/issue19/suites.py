"""Numerical audit of the logs (no URLs, page text or snapshots are exported)."""
import json
import re
import os
import subprocess as sp
from pathlib import Path
from importlib.metadata import version

area = Path(os.getenv('AREA', '/tmp/axo19'))
out = Path(os.getenv('OUT', area / 'results'))
pin = '237e7672df1552c5ea138b19d565a223e3c56520'
base = '4d05b1e058a04bb07325a1a5e21c6bc3a7f69a4c'


def command(*args):
    return sp.check_output(args, stderr=sp.DEVNULL, text=True).strip()


def raw(p):
    return p.read_text(encoding='utf-8', errors='replace')


def exit_code(stem):
    return int(raw(area / (stem + '.rc')))


def groups(log):
    return [dict(zip(('tests', 'pass', 'fail', 'cancelled', 'skipped', 'todo'), map(int, match)))
            for match in re.findall(r'ℹ tests (\d+)\nℹ suites \d+\nℹ pass (\d+)\nℹ fail (\d+)\n'
                                    r'ℹ cancelled (\d+)\nℹ skipped (\d+)\nℹ todo (\d+)', log)]


def replay(log):
    return [dict(version=v, commit=c, numbers=json.loads(x))
            for v, c, x in re.findall(r'^(\d+\.\d+\.\d+) (\w{7}) (\{"správné".*?})$', log, re.M)]


def suite(n, path):
    f = json.loads(raw(path / 'final.json'))
    assert f['commit'] == pin
    assert f['code'] == exit_code('final-' + n)
    analyzer = raw(path / 'analyzer.log')
    core = raw(area / ('core-' + n + '.log'))
    tests = groups(analyzer)
    counts = ['tests/*.mjs', 'reference + visible', '#13', '#14', '#15 new', '#17']
    assert len(tests) == len(counts)
    passed = re.findall(r'^PASS\s+(K\d\d) ', core, re.M)
    return {
        'final': f, 'coreExit': exit_code('core-' + n),
        'package': re.findall(r'verified 8 files ([0-9a-f]{64})', core),
        'interface': groups(core), 'native': passed,
        'suites': dict(zip(counts, tests)),
        'python': {file.stem: list(map(int, re.findall(r'Ran (\d+) tests?', raw(file))))
                   for file in sorted(path.glob('*.log')) if 'Ran ' in raw(file)},
        'skips': {file.stem: len(re.findall(r'skipped [1-9]|skipped=| \.\.\. skipped|# SKIP', raw(file)))
                  for file in sorted(path.glob('*.log'))},
        'reference': {'fourUnsettled': analyzer.count('unproven: 4, lost: [], regressed: [], fixed: 0, missing: []'),
                      'withEnd': analyzer.count('Doložený konec')},
        'issue15': replay(analyzer),
        'issue15Protected': 'zhoršené: 0 opravené: 168' in analyzer,
    }


def original(stem):
    log = raw(area / (stem + '.log'))
    failed = re.findall(r'^✖ (.*?) \([\d.]+ms\)', log.split('✖ failing tests:')[0], re.M)
    g = groups(log)
    assert len(failed) == g[0]['fail']
    return {'exit': exit_code(stem), 'totals': g[0], 'failed': failed}


result = {
    'environment': {'os': command('uname', '-sm'), 'node': command('node', '-v'), 'npm': command('npm', '-v'),
                    'python': command('python', '--version'), 'pythonPlaywright': version('playwright'),
                    'chromium': command('chromium', '--version'),
                    'chrome': command(os.environ['AXO_CHROMIUM'], '--version'),
                    'playwright': json.loads(raw(area / 'node_modules/playwright/package.json'))['version']},
    'original47': {v: original('first-' + v) for v in [base, pin]},
    'revised71Before': original('fresh-before'),
    'paired': {'exit': exit_code('pairs'), 'results': replay(raw(area / 'pairs.log'))},
    'official': [suite(str(i + 1), Path(p)) for i, p in enumerate(['/tmp/axo-review', '/tmp/axo-review-repeat'])],
}
(out / 'suites.json').write_text(json.dumps(result, indent=2, ensure_ascii=False) + '\n')
for run in result['official']:
    print(run['final']['code'], run['coreExit'], len(run['native']), run['reference'])
