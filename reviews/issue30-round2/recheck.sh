#!/usr/bin/env bash
# First independent round-two runs. Each writes to a new directory.
set -eu
D=$(realpath "$1")
lib=$(cd "$(dirname "$0")" && pwd)
run(){
 local tag=$1 code=0
 shift
 test ! -f "$D/log/$tag.rc"
 "$@" >"$D/log/$tag.log" 2>&1 || code=$?
 echo "$code" >"$D/log/$tag.rc"
 echo "$tag $code" >>"$D/log/recheck"
}
run matrix node "$lib/matrix.mjs" "$D" run
run split node "$lib/split.mjs" "$D"
run dates node "$lib/dates.mjs" "$D"
for test in privacy more-privacy editor background return watch early; do
 run "$test" xvfb-run -a node "$lib/$test.mjs" "$D"
done
run net node "$lib/u11.mjs" "$D" net
