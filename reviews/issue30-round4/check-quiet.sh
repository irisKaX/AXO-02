#!/usr/bin/env bash
# Repeat all checks affected by load with the original waits and input sizes.
set -eu
D=$(realpath "$1")
lib=$(cd "$(dirname "$0")" && pwd)
cd "$D/bc"
export NODE_OPTIONS=--require=$lib/path.cjs
run(){
 local tag=$1 code=0
 shift
 test ! -f "$D/log/$tag.rc"
 "$@" >"$D/log/$tag.log" 2>&1 || code=$?
 echo "$code" > "$D/log/$tag.rc"
 echo "$tag $code"
}
run quiet-k node tests/native/core.mjs --from extension-core --out "$D/quiet-k.json"
run quiet-n xvfb-run -a node tests/issue20/native.mjs --from extension-core --out "$D/quiet-n.json"
# watch.mjs always uses watch.json for the full selection. Preserve the initial data first.
if ! test -s "$D/watch-initial.json";then cp "$D/watch.json" "$D/watch-initial.json";fi
run watch-again xvfb-run -a node "$lib/watch.mjs" "$D"
run return-quiet xvfb-run -a node "$lib/return.mjs" "$D" quiet
for n in 1 2 3;do
 run "redaction-$n" node --test tests/redaction.mjs
done
