#!/usr/bin/env bash
# Use only after the other measurements have finished. Seven affected tests, then U29 alone.
set -eu
D=$(realpath "$1")
lib=$(cd "$(dirname "$0")" && pwd)
cd "$D/b"
run(){
 local tag=$1 code=0
 shift
 test ! -f "$D/log/$tag.rc"
 "$@" >"$D/log/$tag.log" 2>&1 || code=$?
 echo "$code" > "$D/log/$tag.rc"
 echo "$tag $code"
}
run quiet xvfb-run -a node "$lib/watch.mjs" "$D" quiet
mkdir -p "$D/repeat"
for i in 1 2 3 4 5; do
 tag=alone-$i
 if test "$i" -le 3; then whichTests=U11,U19,U20,U21,U28,U29,U30; else whichTests=U29; fi
 run "$tag" node tests/ui/native.mjs --from "$D/pkg/AXO-1.5.3-test.1.zip" --only "$whichTests" --out "$D/repeat/$tag.json"
done
for test in U11 U19 U21 U29;do
 for n in 1 2 3;do
   tag=single-$test-$n
   run "$tag" node tests/ui/native.mjs --from "$D/pkg/AXO-1.5.3-test.1.zip" --only "$test" --out "$D/repeat/$tag.json"
 done
done
