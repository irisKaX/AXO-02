"""Pin every input and generate disposable adapters for #19 and #23, outside the worktrees."""
import hashlib
import json
from pathlib import Path
import subprocess as sp
import sys
import zipfile

D=Path(sys.argv[1]).resolve()
lib=Path(__file__).resolve().parent
A='a29d83aff1953d951ecfbb9e878aaf85efa4b082'
B='7f18ae3e903e7c05e6858a29149a280fc81355d0'
P='ff686d82603e224b81cbed5a5754b9ca4857d475'
O='382215cce5f5d4135c5e36e7158f53ffd65fad0e'
old='237e7672df1552c5ea138b19d565a223e3c56520'
version='1.3.3-test.1'
archive='AXO-'+version+'.zip'
expected='8ada5b23624e2bbd62a2057c3f922facfdeee9bfa2a6e88db9e581d574342c80'
def git(*args):
    return sp.check_output(['git',*args],cwd=lib)
def read19(name):
    return git('show',O+':reviews/issue19/'+name)
def read23(name):
    return git('show',P+':reviews/issue23/'+name)
def sha(b):
    return hashlib.sha256(b).hexdigest()
def replace(text,old,new):
    assert old in text,old
    return text.replace(old,new)
def link(path,source):
    if not path.is_symlink(): path.symlink_to(source)
    assert path.resolve()==source.resolve()
git('merge-base','--is-ancestor',A,B)
git('diff','--exit-code',A,B,'--','src/analyzer','src/collector')
for k,ref in [('a',A),('b',B),('old',old),('bc',B)]:
    folder=D/k
    if k=='bc' and not folder.exists(): continue
    assert git('-C',str(folder),'rev-parse','HEAD').decode().strip()==ref
    git('-C',str(folder),'diff','--exit-code',ref,'--','src','extension-core','interface','tests/inspector','tests/issue20','package.json')
prod=D/'b'
orig=D/'pkg'/archive
assert sha(orig.read_bytes())==sha(git('show',B+':'+archive))==expected
assert git('show',B+':'+archive+'.sha256').decode().split()==[expected,archive]
def files(folder):
    return {f.name:sha(f.read_bytes()) for f in folder.iterdir()}
with zipfile.ZipFile(orig) as z:
    assert z.testzip() is None
    hashes={name:sha(z.read(name)) for name in z.namelist()}
    assert len(hashes)==len(z.namelist())==9 and hashes==files(prod/'extension-core')==files(D/'pkg/b')
manifest=json.loads((D/'pkg/b/manifest.json').read_text())
assert manifest['version_name']==version and manifest['manifest_version']==3
assert sorted(manifest['permissions'])==['activeTab','scripting']
assert {'host_permissions','optional_permissions','optional_host_permissions','content_scripts','web_accessible_resources'}.isdisjoint(manifest)
proof=dict(commit=B,parentIncluded=A,review23=P,review19=O,archive=archive,sha256=expected,manifest=manifest,files=hashes)
if (D/'pkg/original.zip').exists():
    proof['githubContents']=sha((D/'pkg/original.zip').read_bytes())
    assert proof['githubContents']==expected
if (D/'log/package.rc').exists():
    assert (D/'log/package.rc').read_text().strip()=='0'
    proof['rebuilt']=sha((D/'bc'/archive).read_bytes())
    assert proof['rebuilt']==expected
root=D/'rb'
out=root/'reviews/issue19'
out.mkdir(parents=True,exist_ok=True)
for f in ['extension','extension-core','interface','tests','src']:
    link(root/f,prod/f)
link(root/archive,orig)
link(root/'node_modules',lib/'node_modules')
link(D/'node_modules',lib/'node_modules')
for f in ['matrix','common','native','contract','mv3','perf','privacy','prices']:
    src=read19(f+'.mjs').decode()
    if f=='prices':
        src="import {amount,final,trace,verdict} from './common.mjs';\n"+src[src.index('const equal ='):src.index('\ntry {')]
        src=replace(src,'function assess(s,','export function assess(buildData,s,')
        f='assess'
    if f=='common':
        src=replace(src,'e3722879c014029182f7b1e0f7bf6a64511ca7a4071b3676428b0ef88de6e80a',expected)
    if f=='mv3':
        src=replace(src,'AXO-1.2.0-test.1.zip',archive)
        src=src.replace("'ui.js',","'signals.js', 'ui.js',",1)
    if f=='native':
        src=replace(replace(src,'1.2.0-test.1',version),'1.4.1','1.4.3')
        src=replace(src,"interfaceVersion, '1.0'","interfaceVersion, '1.1'")
        src=replace(src,'robots.directive.index, null','robots.directive.index, false')
        src=replace(src,"['collect.js', 'watch.js']","['collect.js','watch.js','signals.js']")
    (out/(f+'.mjs')).write_text(src)
for f in ['checks.json','extra/checks.json']:
    (out/f.replace('/','-')).write_bytes(read19('evidence/'+f))
h=D/'prior'
h.mkdir(exist_ok=True)
for name in ['prices','panel','capture','transitions','navigation','boundary','seo','timers','counters','redaction-time','field']:
    src=read23(name+'.mjs').decode()
    if name=='prices':
        src=replace(src,'/ra/reviews/issue19/','/rb/reviews/issue19/')
        src=replace(src,"'1.4.2'","'1.4.3'")
    (h/(name+'.mjs')).write_text(src)
link(h/'node_modules',lib/'node_modules')
proof['runners']={f.name:sha(f.read_bytes()) for f in list(h.glob('*.mjs'))+list(out.glob('*.mjs'))}
(D/'integrity.json').write_text(json.dumps(proof,indent=2,ensure_ascii=False)+'\n')
print(B,archive,expected,'verified')
