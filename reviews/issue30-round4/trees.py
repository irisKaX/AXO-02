"""Compute a prospective tree in the object database, without a merge or checkout."""
import re, json, subprocess as sp, zipfile, sys
from pathlib import Path
from collections import Counter
if not __debug__:
    raise RuntimeError('Assertions required')
d=Path(sys.argv[1])
pin=json.loads((d/'integrity.json').read_text())
b=pin['commit']
def git(*args):
    return sp.check_output(['git',*args]).decode().strip()
main=git('rev-parse',sys.argv[2] if len(sys.argv)>2 else 'origin/main')
first='d27a503b32347613652f7a5ed79de1dcad558893'
p={**pin['ancestors'],'first':first,'third':'930c31f489896cd0517777e56e6697e9f1998655','second':'cbabbc254876b3d01b5e75a7d554fdd0c80723c8'}
for ancestor in p.values():
    git('merge-base','--is-ancestor',ancestor,b)
prior={'32':'ff45f64e15bf51d51a1283372ec0d5c2b7fa0cd9','33':'bd7795f145cd046811becb8a546a3cf9a7925557'}
for h in prior.values():
    git('merge-base','--is-ancestor',h,main)
mergebase=git('merge-base',main,b)
tree=git('merge-tree','--write-tree',main,b)
assert re.fullmatch('[a-f0-9]{40}',tree)
def diff(a,b,*names):
    return git('diff','--name-only',a,b,'--',*names).splitlines()
preserved=diff(mergebase,main)
assert diff(b,tree)==preserved
if preserved:
    assert not diff(main,tree,*preserved)
assert not diff(main,tree,'ROADMAP.md','prototypes','katalog','.github','index.html')
assert not diff(b,tree,'extension-ui','src','package.json',pin['archive'])
summary=Counter(line.split('\t')[0] for line in git('diff','--name-status',main,tree).splitlines())
assert 'D' not in summary
assert not diff(b,'HEAD','.',':(exclude)reviews/issue30-round4')
evidence={'candidate':b,'retainedPRs':prior,'parents':p,'main':main,'base':mergebase,'prospectiveTree':tree,'uniqueMain':preserved,
         'protected':{file:git('rev-parse',main+':'+file) for file in preserved},'changes':summary,
         'differencesVsFirst':diff(first,b),'changedVsMain':git('diff','--diff-filter=M','--name-only',main,tree).splitlines()}
evidence['prototype27']={ref:git('rev-parse',commit+':prototypes/AXO-prototyp-27.html') for ref,commit in [('start',p['main']),('current',main),('prospective',tree)]}
assert evidence['prototype27']['current']==evidence['prototype27']['prospective']
patterns={
    'requests':r'\b(fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|WebTransport)\s*(?:\(|\.)',
    'capture':r'\b(captureVisibleTab|tabCapture|desktopCapture|getDisplayMedia|captureScreenshot|chrome\.debugger)\b',
    'storage':r'\b(localStorage|sessionStorage|indexedDB|chrome\.storage)\b',
    'externalResources':r'''(?:src=|href=|url\()\s*["']?(?:https?:)?//''',
    'specificFixtures':r'VELA-44|RAK-23|ALBA8|Vánek|Zefír|Sedm nabídek|label-two|SNEH-75|VLNA-29'}
evidence['matches']={}
with zipfile.ZipFile(d/'pkg'/pin['archive']) as z:
    for label,pat in patterns.items():
        evidence['matches'][label]=[f'{file}:{n}:{x[0]}' for file in z.namelist() if file.endswith(('.js','.css','.html')) for n,s in enumerate(z.read(file).decode().splitlines(),1) for x in re.finditer(pat,s,re.I)]
(d/'trees.json').write_text(json.dumps(evidence,indent=2,ensure_ascii=False)+'\n')
print(main,tree,summary,preserved,evidence['matches'])
