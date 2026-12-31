"""Narrow, separate retest of #21 after it moved. Use the same tests and fresh original archives."""
import hashlib
import shutil
import subprocess as sp
import sys
import zipfile
from pathlib import Path

d=Path(sys.argv[1]).resolve()
l=d/'later'
dst=d/'spot'
dst.mkdir(exist_ok=True)
sha=lambda b:hashlib.sha256(b).hexdigest()
rev='8a1c0c493977960241847e498f5f17c5fceaff5e'
assert sp.check_output(['git','-C',str(l),'rev-parse','HEAD'],text=True).strip()==rev
sp.check_call(['git','-C',str(l),'diff','--exit-code',rev,'--','extension-core','extension-previews','interface','tests/issue20/server.mjs'])
if not (dst/'b').exists(): (dst/'b').symlink_to(l)
for k,ext,suffix,digest in [
    ('b','extension-core','','137d2ec7b163990c19b294604261bda9ed9545b9698813d7eb99ff0e7f8d3837'),
    ('c','extension-previews','-snimky','5a292d73095f4eb03915da3adb572aa1446473bfb69882a50572e976a8eb47fa')
]:
    name='AXO-1.3.2-test.1'+suffix+'.zip'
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
    for f in ['common.mjs','mv3.mjs']:
        src=(d/('r'+k)/'reviews/issue19'/f).read_text()
        prev=name.replace('1.3.2','1.3.1')
        (seed/f).write_text(src.replace(prev,name).replace(sha((d/'pkg'/prev).read_bytes()),digest))
