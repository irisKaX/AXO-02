"""Read the candidate and Git trees only. No checkout or merge into any branch."""
from pathlib import Path
import subprocess as sp
import json

root = Path(__file__).resolve().parent
def git(*args):
    return sp.check_output(['git', *args], cwd=root.parents[1], text=True).strip()
data = json.loads((root/'evidence/integrity.json').read_text())
b = data['commit']
orig = data['ancestors']['main']
now = 'f9c115e0ed560689b7e090228b9fa1a0d8ce025c'
prototype = 'prototypes/AXO-prototyp-27.html'
tree = git('merge-tree', '--write-tree', now, b)
assert git('merge-base', now, b) == orig
assert git('diff','--name-only',orig,now)==git('diff','--name-only',b,tree)==prototype
assert git('diff','--name-only',orig,b,'--','prototypes','ROADMAP.md','.github','index.html')==''
assert git('rev-parse',now+':'+prototype)==git('rev-parse',tree+':'+prototype)
changes=git('diff','--name-status',now+'...'+b).splitlines()
counts={k:sum(r.startswith(k+'\t') for r in changes) for k in ['A','M','D']}
assert sum(counts.values())==len(changes)
assert counts['D']==0
out=dict(candidate=b,mainAtStart=orig,mainAtEnd=now,mergeBase=orig,computedTree=tree,
         differencesFromCandidate=[prototype],changes=counts,prototypeBlobs=[
             git('rev-parse',ref+':'+prototype) for ref in (b,now,tree)])
(root/'evidence/trees.json').write_text(json.dumps(out,indent=2)+'\n')
print(out)
