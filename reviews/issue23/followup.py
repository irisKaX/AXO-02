"""Narrow, separate retest of #21 after it moved. Use the same tests and fresh original archives."""
import hashlib
import shutil
import subprocess as sp
import sys
import zipfile
from pathlib import Path

d=Path(sys.argv[1]).resolve()
updated = sys.argv[2:] == ['--post21']
l=d/('post21' if updated else 'later')
dst=d/('spot21' if updated else 'spot')
version='1.3.3' if updated else '1.3.2'
dst.mkdir(exist_ok=True)
sha=lambda b:hashlib.sha256(b).hexdigest()
rev='4ef41150c24c2e99d16c8c9469ffc726ed8f9820' if updated else '8a1c0c493977960241847e498f5f17c5fceaff5e'
assert sp.check_output(['git','-C',str(l),'rev-parse','HEAD'],text=True).strip()==rev
sp.check_call(['git','-C',str(l),'diff','--exit-code',rev,'--','extension-core','extension-previews','interface','tests/issue20/server.mjs'])
if not (dst/'b').exists(): (dst/'b').symlink_to(l)
for k,ext,suffix,digest in [
    ('b','extension-core','','137d2ec7b163990c19b294604261bda9ed9545b9698813d7eb99ff0e7f8d3837'),
    ('c','extension-previews','-snimky','5a292d73095f4eb03915da3adb572aa1446473bfb69882a50572e976a8eb47fa')
]:
    if updated:
        digest={'b':'8ada5b23624e2bbd62a2057c3f922facfdeee9bfa2a6e88db9e581d574342c80',
                'c':'6bcf98ca2e6c6faab5cc3e0538e8cbbce2ed3857cbd92a59174841dc83c94707'}[k]
    name='AXO-'+version+'-test.1'+suffix+'.zip'
    orig=l/name
    assert sha(orig.read_bytes())==sha(sp.check_output(['git','show',rev+':'+name]))==digest
    with zipfile.ZipFile(orig) as z:
        assert set(z.namelist())=={f.name for f in (l/ext).iterdir() if f.is_file()}
        for f in z.namelist():
            assert z.read(f)==(l/ext/f).read_bytes()
        z.extractall(dst/'pkg'/k)
    root=dst/('r'+k)
    seed=root/'reviews/issue19'
    seed.mkdir(parents=True,exist_ok=True)
    for n,target in [(name,orig),('extension-core',l/ext),('interface',l/'interface'),('node_modules',Path(__file__).resolve().parent/'node_modules')]:
        if not (root/n).exists(): (root/n).symlink_to(target)
    shutil.copyfile(d/('r'+k)/'reviews/issue19/matrix.mjs',seed/'matrix.mjs')
    for f in ['common.mjs','mv3.mjs']:
        src=(d/('r'+k)/'reviews/issue19'/f).read_text()
        prev=name.replace(version,'1.3.1')
        (seed/f).write_text(src.replace(prev,name).replace(sha((d/'pkg'/prev).read_bytes()),digest))
