#!/usr/bin/env bash
# Replay the new experiments in an empty run directory prepared by pin.py.
# Capture failures, continue independent tests, return nonzero when a test failed.
set -eu
D=$(realpath "$1")
lib=$(cd "$(dirname "$0")" && pwd)
bad=0
run(){
 local tag=$1 code=0
 shift
 test ! -f "$D/log/$tag.rc"
 "$@" >"$D/log/$tag.log" 2>&1 || code=$?
 echo "$code" > "$D/log/$tag.rc"
 echo "$tag $code"
 if ((code));then bad=1;fi
}
mkdir -p "$D/previous"
git archive d27a503b32347613652f7a5ed79de1dcad558893 src package.json | tar -x -C "$D/previous"
run novel node "$lib/novel.mjs" "$D" novel
run extra-ui xvfb-run -a node "$lib/check-ui.mjs" "$D"
run titles xvfb-run -a node "$lib/titles.mjs" "$D"
run otp xvfb-run -a node "$lib/otp.mjs" "$D"
run visibility xvfb-run -a node "$lib/background.mjs" "$D" extra
run focus xvfb-run -a node "$lib/focus.mjs" "$D"
run diagnose node "$lib/diagnose.mjs" "$D"
run explain node "$lib/explain.mjs" "$D"
exit "$bad"
