#!/usr/bin/env bash
# Independent controls beyond the runners. Portable copies, never mutate the original tests.
set -eu
D=$(realpath "$1")
p=ff686d82603e224b81cbed5a5754b9ca4857d475
b=d27a503b32347613652f7a5ed79de1dcad558893
m=382215cce5f5d4135c5e36e7158f53ffd65fad0e
o=0829c9dff9d008b8d97cbf8dc9a950ce8fc863fc
mkdir -p "$D/first/tests/issue17"
git show "$o:tests/issue17/review25.mjs" > "$D/first/tests/issue17/review25.mjs"
for name in issue13 issue14;do ln -sfn "$D/b/tests/$name" "$D/first/tests/$name";done
for name in tests src;do ln -sfn "$D/b/$name" "$D/rb/$name";done
git show "$m:reviews/issue19/contract.mjs" > "$D/rb/reviews/issue19/contract.mjs"
git show "$p:reviews/issue23/viewport.mjs" | sed "/^for (const ref/,/^\\]) {/c\\for (const ref of ['$b']) {" >"$D/prior/viewport.mjs"
cd "$D/b"
run(){
 local tag=$1 code=0
 shift
 "$@" >"$D/log/$tag.log" 2>&1 || code=$?
 echo "$code" >"$D/log/$tag.rc"
 echo "$tag $code"
}
run contract env OUT="$D" node "$D/rb/reviews/issue19/contract.mjs"
run viewport node "$D/prior/viewport.mjs"
cp "$D/log/viewport.log" "$D/viewport.json"
run counters node "$D/prior/counters.mjs" "$D"
run expected node --test "$D/first/tests/issue17/review25.mjs"
