"""Separate, bounded recheck of the three #18 fixes after #23 began. Never write into a pinned run."""
from pathlib import Path
import hashlib
import subprocess as sp
import sys
import zipfile

d = Path(sys.argv[1]).resolve()
lib = Path(__file__).resolve().parent
new = d/'post18'
target = d/'spot18'
archive = 'AXO-1.2.3-test.1.zip'
digest = '15fde181229acd6ea5096f42f462d8c4a28b2a135b05af40f4e0a5af031236bf'
ref = '2a0eb3d48301c11af3e0000e9597c3acb9509e5c'
assert sp.check_output(['git', '-C', str(new), 'rev-parse', 'HEAD'], text=True).strip() == ref
sp.check_call(['git', '-C', str(new), 'diff', '--exit-code', ref, '--', 'src', 'extension-core', 'interface'])
assert hashlib.sha256((new/archive).read_bytes()).hexdigest() == digest
with zipfile.ZipFile(new/archive) as z:
    assert {f.name for f in (new/'extension-core').iterdir() if f.is_file()} == set(z.namelist())
    for name in z.namelist():
        assert z.read(name) == (new/'extension-core'/name).read_bytes()
    z.extractall(target/'pkg/a')
orig = d/'ra/reviews/issue19'
runner = target/'ra/reviews/issue19'
runner.mkdir(parents=True,exist_ok=True)
for path,src in [(target/'a',new),(target/'old',d/'old'),(target/'b',d/'b'),(target/'current18',new),
                 (target/'ra'/archive,new/archive),(target/'ra/extension-core',new/'extension-core'),
                 (target/'ra/extension',new/'extension'),(target/'ra/src',new/'src'),
                 (target/'ra/interface',new/'interface'),(target/'ra/node_modules',lib/'node_modules')]:
    if not path.exists(): path.symlink_to(src)
    assert path.resolve()==src.resolve()
for name in ['matrix.mjs','assess.mjs','common.mjs','mv3.mjs','checks.json','extra-checks.json']:
    content = (orig/name).read_text().replace('AXO-1.2.2-test.1.zip',archive)
    content = content.replace('32cf18e84fdeef75e94c97dae4d68615bb8e1568467ecaaa21eef35234a25173',digest)
    (runner/name).write_text(content)
# Use the same price generator. 'old' remains the #19 reference. Compare the pinned B to the new revision.
script = (lib/'prices.mjs').read_text()
script = script.replace("['old', 'a', 'b']", "['old', 'b', 'current18']")
script = script.replace("? '1.4.1' : '1.4.2'", "? '1.4.1' : k === 'current18' ? '1.4.3' : '1.4.2'")
script = script.replace("assert.deepEqual(row.a, row.b);", "assert.ok(row.current18 && row.b);")
(target/'prices.mjs').write_text(script)
if '--export' in sys.argv[2:]:
    import json
    import shutil
    dest=lib/'evidence'/ref[:7]
    dest.mkdir(exist_ok=True)
    for name in ['prices-matrix.json','prices-extra.json','prices-new.json']:
        data=json.loads((target/name).read_text())
        frozen=json.loads((lib/'evidence'/name).read_text())
        assert len(data)==len(frozen)
        items=[]
        for i,(before,after) in enumerate(zip(frozen,data)):
            for key in ['view','id','p','q','source','time','want','key','old','b']:
                assert before[key] == after[key]
            items.append(dict(row=i, id=after['id'], view=after['view'], key=after['key'], **after['current18']))
        (dest/name).write_text('[\n'+',\n'.join('  '+json.dumps(x,ensure_ascii=False,separators=(',',':')) for x in items)+'\n]\n')
    for name in ['period-a-zip.json','sessions-a-zip.json','prices.json']:
        shutil.copyfile(target/name,dest/name)
