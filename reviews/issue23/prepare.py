"""Independent #23 runner. Generate disposable copies of the #19 harness, never modify project tests."""
from pathlib import Path
import subprocess as sp
import sys, hashlib, json, zipfile

D=Path(sys.argv[1]).resolve()
lib=Path(__file__).resolve().parent
P='382215cce5f5d4135c5e36e7158f53ffd65fad0e'
A='39a78fbd6666709196e73245036b5eef577612f9'
B='545a6b852cbf5cc62d0b965c59502c59d164f22f'
old='237e7672df1552c5ea138b19d565a223e3c56520'
def git(*args):
    return sp.check_output(['git', *args])
sha=lambda b:hashlib.sha256(b).hexdigest()
git('merge-base','--is-ancestor',A,B)
git('diff','--exit-code',A,B,'--','src/analyzer','src/collector')
def seed(f):
    return git('show',P+':reviews/issue19/'+f)
res={}
for k,(commit,version,expected) in {
    'a':(A,'1.2.2-test.1','32cf18e84fdeef75e94c97dae4d68615bb8e1568467ecaaa21eef35234a25173'),
    'b':(B,'1.3.1-test.1','e419f09c30d4e6faccbb05386ad81de41864ae6a73aa5bbf5989927ebcc16429'),
    'c':(B,'1.3.1-test.1','1c47b3d174f463dd1cff1ddd1c8bdc72e00c4fcb90732de152cdc561e25851b9'),
    'old':(old,None,None)
}.items():
    prod=D/('b' if k=='c' else k)
    assert git('-C',str(prod),'rev-parse','HEAD').decode().strip()==commit
    git('-C',str(prod),'diff','--exit-code',commit,'--','src','interface','extension-core','extension-previews','tests/inspector')
    if k=='old': continue
    root=D/('r'+k)
    out=root/'reviews/issue19'
    out.mkdir(parents=True,exist_ok=True)
    name='AXO-'+version+('-snimky' if k=='c' else '')+'.zip'
    orig=D/'pkg'/name
    assert sha(orig.read_bytes())==sha(git('show',commit+':'+name))==expected
    built=D/('ac' if k=='a' else 'bc')/name
    files=lambda src:{f.name:sha(f.read_bytes()) for f in src.iterdir() if f.is_file()}
    ext='extension-previews' if k=='c' else 'extension-core'
    with zipfile.ZipFile(orig) as z:
        hashes={f:sha(z.read(f)) for f in z.namelist()}
        assert len(hashes)==len(z.namelist()) and hashes==files(prod/ext)==files(D/'pkg'/k)
    res[k]=dict(commit=commit,name=name,sha256=expected,files=hashes,manifest=json.loads((prod/ext/'manifest.json').read_text()))
    if (built.parent/'node_modules').exists() and built.exists():
        res[k]['buildTreeZip']=sha(built.read_bytes())
    for fname,target in {'extension':prod/'extension','extension-core':prod/ext,'interface':prod/'interface','tests':prod/'tests','src':prod/'src',name:orig,'node_modules':lib/'node_modules'}.items():
        p=root/fname
        if not p.is_symlink(): p.symlink_to(target)
        assert p.resolve()==target.resolve()
    for f in ['matrix','common','native','contract','mv3','perf','privacy','prices']:
        s=seed(f+'.mjs').decode()
        if f=='prices':
            # Reuse the comparison predicate, but with the model matching each Analyzer version.
            s="import {amount,final,trace,verdict} from './common.mjs';\n"+s[s.index('const equal ='):s.index('\ntry {')]
            s=s.replace('function assess(s,','export function assess(buildData,s,')
            f='assess'
        if f=='common': s=s.replace('e3722879c014029182f7b1e0f7bf6a64511ca7a4071b3676428b0ef88de6e80a',expected)
        if f=='mv3':
            s=s.replace('AXO-1.2.0-test.1.zip',name)
            if k!='a': s=s.replace("'ui.js',","'signals.js', 'ui.js',",1).replace("['collect.js', 'watch.js']","['collect.js','watch.js','signals.js']")
            if k=='c': s=s.replace("['activeTab', 'scripting']","['activeTab', 'debugger', 'scripting']")
        if f=='native':
            s=s.replace('1.2.0-test.1',version).replace('1.4.1','1.4.2')
            if k!='a': s=s.replace("interfaceVersion, '1.0'","interfaceVersion, '1.1'").replace('robots.directive.index, null','robots.directive.index, false').replace("['collect.js', 'watch.js']","['collect.js','watch.js','signals.js']")
        (out/(f+'.mjs')).write_text(s)
    for f in ('checks.json','extra/checks.json'):
        (out/f.replace('/','-')).write_bytes(seed('evidence/'+f))
(D/'integrity.json').write_text(json.dumps(res,indent=2)+'\n')
