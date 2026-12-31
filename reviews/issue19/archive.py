"""Audit preserved archive, fresh bundles, branch boundary and negative controls."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess as sp
import tempfile
import zipfile

pin = '237e7672df1552c5ea138b19d565a223e3c56520'
base = '4d05b1e058a04bb07325a1a5e21c6bc3a7f69a4c'
prior = 'b520203d21e7c4aa5fdbc1f2a33f4c8dbd3e8afa'
expected = 'e3722879c014029182f7b1e0f7bf6a64511ca7a4071b3676428b0ef88de6e80a'
name = 'AXO-1.2.0-test.1.zip'
area = Path(os.getenv('AREA', '/tmp/axo19'))
out = Path(os.getenv('OUT', area / 'results'))
out.mkdir(parents=True, exist_ok=True)
root = Path(__file__).resolve().parents[2]


def git(*args):
    return sp.check_output(['git', *args], cwd=root)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read(path):
    return {f.name: f.read_bytes() for f in path.iterdir()}


def same_version(files):
    return (files == reference and
            json.loads(files['manifest.json'])['version_name'] == '1.2.0-test.1')


assert not git('diff', '--name-only', pin, '--', '.', ':(exclude)reviews/issue19')
extra = git('diff', '--name-only', prior, pin).decode().splitlines()
assert extra == ['tests/issue17/results/google-chrome-' + f + '.json' for f in ('dir', 'zip')]
for commit in [base, '4bf61ec95c6703c196c6c09b51f3033940fc4e41']:
    assert not git('diff', '--name-only', commit, pin, '--', 'src/collector', 'extension/collect.js', 'AXO-1.1.7.zip')
for f in (root / 'tests/issue15/review').iterdir():
    assert git('show', 'f13fec5bd9551107eaeec0492d619b1ce63a5433:reviews/issue-15-4bf61ec/' + f.name) == f.read_bytes()
reference = read(root / 'extension-core')
assert len(reference) == 8
preserved = (area / name).read_bytes()
assert digest(preserved) == expected
assert preserved == git('show', pin + ':' + name)
with zipfile.ZipFile(area / name) as z:
    assert z.testzip() is None
    assert len(z.namelist()) == len(set(z.namelist())) == 8
    assert same_version({f: z.read(f) for f in z.namelist()})
manifest = json.loads(reference['manifest.json'])
assert sorted(manifest['permissions']) == ['activeTab', 'scripting']
assert manifest['version'] == '1.2.0' and manifest['manifest_version'] == 3
assert not any(k in manifest for k in ['host_permissions', 'optional_host_permissions', 'externally_connectable'])
for d in ['build', 'repeat']:
    assert (area / d / name).read_bytes() == preserved
    assert same_version(read(area / d / 'extension-core'))
negative = {}
with tempfile.TemporaryDirectory() as work:
    # Private fixture, no writes into any product tree or the distribution.
    temp = Path(work)
    shutil.copytree(root / 'src', temp / 'src')
    for f in ['extension', 'build-core.mjs', 'package.json']:
        (temp / f).symlink_to(root / f)
    (temp / 'node_modules').symlink_to(area / 'build/node_modules')
    (temp / 'extension-core').mkdir()

    def check(mode):
        return sp.run(['node', '--preserve-symlinks-main', 'build-core.mjs', mode], cwd=temp,
                      capture_output=True, check=False)

    assert check('--build').returncode == 0
    bundles = read(temp / 'extension-core')
    assert set(bundles) == {'watch.js', 'collect.js', 'inspector.js', 'THIRD-PARTY.txt'}
    assert all(v == reference[k] for k, v in bundles.items())
    assert check('--check').returncode == 0
    (temp / 'extension-core/inspector.js').write_bytes((root / 'extension/analyze.js').read_bytes())
    wrong = check('--check')
    assert wrong.returncode == 1 and b'extension-core/inspector.js' in wrong.stderr
    negative['legacyAnalyzerCheckExit'] = wrong.returncode
    negative['swappedBundleAccepted'] = same_version({**reference, **read(temp / 'extension-core')})
    negative['otherVersionAccepted'] = same_version({**reference, 'manifest.json': (root / 'extension/manifest.json').read_bytes()})
    negative['oldZipAccepted'] = digest((root / 'AXO-1.1.7.zip').read_bytes()) == expected
    assert sum(negative.values()) == 1

proof = {'pin': pin, 'base': base, 'prior': prior, 'added': extra, 'source15IdenticalFiles': 6,
         'archive': name, 'sha256': expected, 'identical': ['github-api', 'git', 'build', 'repeat'],
         'files': {k: digest(v) for k, v in sorted(reference.items())},
         'bundled': sorted(bundles), 'manifest': manifest, 'negativeControls': negative}
(out / 'archive.json').write_text(json.dumps(proof, indent=2, ensure_ascii=False) + '\n')
print(expected, negative)
