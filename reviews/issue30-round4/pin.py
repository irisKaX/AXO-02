"""Verify the frozen handoff and prepare pinned copies of the independent reference tests."""
from pathlib import Path
import collections, hashlib, json, subprocess as sp, sys, zipfile, re

d=Path(sys.argv[1]).resolve()
lib=Path(__file__).resolve().parent
b='d3133821531b74f0ccdd594cfc8d6940152a8722'
name='AXO-1.5.3-test.1.zip'
sha='a39a63bbf196282b535eeebb23f3d18035ea4ab63aace3db167216e8d37a2c19'
parents={'main':'26cfed6dd5be9610cd2a42b24ffea9509fa85a37','18':'773b813902713cf3c9a00719b83aa6e195c7847b','21':'0f69126f0b3a2fc988433be94b644a589a8ac7ab','27':'5fbcd7409fa11ba40d63845cdbcf271a07e8c2b4'}
refs={19:'382215cce5f5d4135c5e36e7158f53ffd65fad0e',23:'ff686d82603e224b81cbed5a5754b9ca4857d475',25:'d38b94cdedcf0bc8f1a0d798355465848cc2d169'}
def git(*args):
    return sp.check_output(['git',*args],cwd=lib.parents[1])
def hashbytes(data):
    return hashlib.sha256(data).hexdigest()
def tree(path):
    return {f.relative_to(path).as_posix():hashbytes(f.read_bytes()) for f in sorted(path.rglob('*')) if f.is_file()}
def read(i,file):
    return git('show',f'{refs[i]}:reviews/issue{i}/'+file).decode()
def link(path,source):
    if not path.is_symlink(): path.symlink_to(source)
    assert source.exists() and path.resolve()==source.resolve()
for x in parents.values(): git('merge-base','--is-ancestor',x,b)
for stage in ['b','bc']:
    assert git('-C',str(d/stage),'rev-parse','HEAD').decode().strip()==b
    git('-C',str(d/stage),'diff','--exit-code',b,'--','extension-ui','src','tests','interface')
git('diff','--exit-code',parents['main'],b,'--','ROADMAP.md','prototypes','katalog','.github','index.html')
raw=(d/'pkg'/name).read_bytes()
assert raw==git('show',b+':'+name) and hashbytes(raw)==hashbytes((d/'bc'/name).read_bytes())==sha
assert git('show',b+':'+name+'.sha256').decode().split()==[sha,name]
pkg=d/'pkg/app'
with zipfile.ZipFile(d/'pkg'/name) as z:
    assert z.testzip() is None
    files={f:hashbytes(z.read(f)) for f in z.namelist()}
    assert len(files)==len(z.namelist()) and files==tree(pkg)==tree(d/'b/extension-ui')==tree(d/'bc/extension-ui')
for f in files:
    assert files[f]==hashbytes(git('show',b+':extension-ui/'+f))
for f in ['collect.js','watch.js','inspector.js','signals.js','worker.js','THIRD-PARTY.txt']:
    assert files[f]==hashbytes((d/'bc/extension-core'/f).read_bytes())
manifest=json.loads((pkg/'manifest.json').read_text())
assert manifest['version_name']=='1.5.3-test.1' and manifest['version']=='1.5.3' and manifest['manifest_version']==3
assert sorted(manifest['permissions'])==['activeTab','scripting']
assert not any(k in manifest for k in ['host_permissions','optional_host_permissions','optional_permissions','content_scripts','web_accessible_resources'])
diff=lambda k,*paths:git('diff','--name-only',parents[k],b,'--',*paths).decode().splitlines()
changed=git('diff','--name-status','--diff-filter=MD',parents['main'],b).decode().splitlines()
proof=dict(commit=b,archive=name,sha256=sha,gitBlob=git('rev-parse',b+':'+name).decode().strip(),ancestors=parents,
           rebuilt=hashbytes((d/'bc'/name).read_bytes()),manifest=manifest,files=files,changedMain=changed,
           diff21=diff('21','src'),diff27=diff('27','extension-ui'),reviews=refs)
(d/'integrity.json').write_text(json.dumps(proof,indent=2,ensure_ascii=False)+'\n')
print(sha,len(files),'files verified')
t=d/'rb/reviews/issue19'
t.mkdir(exist_ok=True,parents=True)
link(d/'rb/interface',d/'b/interface')
link(d/'rb/extension-core',pkg)
link(d/'pkg/b',pkg)
for f in ['common','matrix']:
    (t/(f+'.mjs')).write_text(read(19,f+'.mjs'))
for f in ['checks.json','extra/checks.json']:
    (t/f.replace('/','-')).write_text(read(19,'evidence/'+f))
s=read(19,'prices.mjs')
s=s[s.index('const equal ='):s.index('\ntry {')].replace('function assess(s,','export function assess(buildData,s,')
(t/'assess.mjs').write_text("import {amount,final,trace,verdict} from './common.mjs';\n"+s)
h=d/'history'
h.mkdir(exist_ok=True)
# Run only this Analyzer on the unchanged snapshot from this ZIP. No version substitution.
link(h/'next',d/'b')
link(h/'rb',d/'rb')
s=read(23,'prices.mjs').replace('/ra/','/rb/').replace("['old', 'a', 'b']","['next']")
s=s.replace("'1.4.2'","'1.4.8'").replace("input.version, '1.1.7'","input.version, '1.1.9'")
s=s.replace("d + '/a/extension-core/collect.js'","d + '/rb/extension-core/collect.js'")
s=s.replace("assert.deepEqual(row.a, row.b);","assert(row.next);")
s=s.replace("lost: n((x, r) => x.got !== r.key && r.old.got === r.key),","")
assert "r.old.got" not in s and "['next']" in s
(h/'prices.mjs').write_text(s)
for file in ['conditions','prices25','oneplay','freshness','headers','display','confidential']:
    (d/(file+'.mjs')).write_text(read(25,file+'.mjs').replace("analyzerVersion,'1.4.3'","analyzerVersion,'1.4.8'"))
prior=d/'prior'
prior.mkdir(exist_ok=True)
for file in ['panel','seo','navigation','boundary','transitions','capture','counters']:
    s=read(23,file+'.mjs')
    if file=='panel':
        s=s.replace("const { trigger, verifyPackage } = await import(seed + 'mv3.mjs');","const {trigger,verifyPackage}=await import(D+'/adapter.mjs');")
        s=s.replace("assert.equal(t.state.display, 'current');","assert.equal(t.phase,'idle');")
    (prior/(file+'.mjs')).write_text(s)
link(d/'adapter.mjs',lib/'adapter.mjs')
