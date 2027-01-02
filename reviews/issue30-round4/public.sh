#!/usr/bin/env bash
# Independent UI exercise first. Only the exact package at the handoff SHA.
set -eu
OUT=$1
mkdir -p "$OUT"
OUT=$(realpath "$OUT")
D=$(mktemp -d)
R=$PWD/reviews/issue30-round4
export AXO_CHROMIUM=$(command -v google-chrome)
export NODE_OPTIONS=--require=$R/path.cjs
mkdir -p "$D/pkg"
Z=AXO-1.5.3-test.1.zip
git show "d3133821531b74f0ccdd594cfc8d6940152a8722:$Z" >"$D/pkg/$Z"
echo "a39a63bbf196282b535eeebb23f3d18035ea4ab63aace3db167216e8d37a2c19  $D/pkg/$Z"|sha256sum -c -
unzip -q "$D/pkg/$Z" -d "$D/pkg/app"
diff -qr extension-ui "$D/pkg/app"
if test "$#" -gt 1 && test "$2" = context;then
 code=0
 node "$R/context.mjs" "$D" > "$D/context.log" 2>&1 || code=$?
 cp "$D/context.json" "$OUT"
 exit "$code"
fi
bad=0
for tag in field narrow;do
 node "$R/field.mjs" "$D" "$tag" > "$D/$tag.log" 2>&1 || bad=1
 if test -s "$D/$tag.json"; then
   jq -c '.rows[]|[.path,.stage,.error,.passed]' "$D/$tag.json"
   cp "$D/$tag.json" "$OUT"
 else echo "No report for $tag";bad=1;fi
done
# Separate, supplemental repeat of the project's live UI test. No raw console or log.
node tests/ui/live.mjs --from "$D/pkg/$Z" --out "$D/original.json" >"$D/repeat.log" 2>&1 || bad=1
jq '{sha256,when,results:[.results[]|{name,status,at,scanMs,firstResult,total:(.found|length),unseen:(.amountsNotDrawn|length),titleMatches,returnWithoutScan,refreshIsNewScan,repeatedClicks,logCount:(.log|length),environment,error:(.error//""|[scan("HTTP [0-9]+|net::ERR_[A-Z_]+|timeout")])}]}' "$D/original.json" >"$OUT/live.json"
exit "$bad"
