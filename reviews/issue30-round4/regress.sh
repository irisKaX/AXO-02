#!/usr/bin/env bash
set -eu
D=$(realpath "$1")
lib=$(cd "$(dirname "$0")" && pwd)
bad=0
run(){
 local tag=$1 code=0
 shift
 test ! -f "$D/log/r-$tag.rc"
 "$@" >"$D/log/r-$tag.log" 2>&1 || code=$?
 echo "$code" >"$D/log/r-$tag.rc"
 echo "$tag $code" >>"$D/log/old"
 if ((code));then bad=1;fi
}
cd "$D/b"
run original-u11 node tests/ui/native.mjs --from "$D/pkg/AXO-1.5.3-test.1.zip" --only U11 --out "$D/u11.json"
run prices25 node "$D/prices25.mjs" "$D"
run oneplay node "$D/oneplay.mjs" "$D"
run history node "$D/history/prices.mjs" "$D/history"
for probe in display headers freshness confidential;do
  run "$probe" xvfb-run -a node "$D/$probe.mjs" "$D" b
done
for probe in navigation seo boundary transitions capture;do
  run "$probe" xvfb-run -a node "$D/prior/$probe.mjs" "$D" b
done
exit "$bad"
