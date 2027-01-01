#!/usr/bin/env bash
# Signed-out, unmodified original base only. Export the same aggregates as #23.
set -euo pipefail
export OUT=$1
mkdir -p "$OUT"
OUT=$(realpath "$OUT")
D=$(mktemp -d)
R=$PWD/reviews/issue25
export NODE_OPTIONS=--require=$R/path.cjs
export AXO_CHROMIUM=$(command -v google-chrome)
"$AXO_CHROMIUM" --version
git worktree add --detach "$D/a" a29d83aff1953d951ecfbb9e878aaf85efa4b082
git worktree add --detach "$D/b" 7f18ae3e903e7c05e6858a29149a280fc81355d0
git worktree add --detach "$D/old" 237e7672df1552c5ea138b19d565a223e3c56520
mkdir "$D/pkg"
zip=$D/pkg/AXO-1.3.3-test.1.zip
cp "$D/b/AXO-1.3.3-test.1.zip" "$zip"
export ORIGINAL=$D/pkg/b
unzip -q "$zip" -d "$ORIGINAL"
python3 "$R/prepare.py" "$D"
k=b
cd "$D/b"
urls=(https://www.o2.cz/osobni/oneplay https://www.o2.cz/osobni/oneplay/smart-tv https://www.o2.cz/osobni/volani/mobilni-tarify)
# The manual measurement compares a second state subscription with the actual DOM.
node "$D/prior/field.mjs" "$D" "$k" "$OUT/field-$k.json" >"$D/field.log" 2>&1 || echo "field interrupted"
rc=0
node tests/native/core.mjs --from "$zip" --only K90 --out "$D/k.json" "${urls[@]}" >"$D/k.log" 2>&1 || rc=$?
echo "K90 exit $rc"
jq '{zipSha256,code,version:.environment.version,checks:[.checks[]|{id,result,status,display,prices,after10s,versions,error:(.error//""|[scan("HTTP [0-9]+|net::ERR_[A-Z_]+|timeout")])}]}' "$D/k.json" > "$OUT/k90-$k.json"
rc=0
xvfb-run -a node tests/issue20/native.mjs --only L01 --from "$zip" --out "$D/l.json" "${urls[@]}" >"$D/l.log" 2>&1 || rc=$?
echo "L01 exit $rc"
jq '{zipSha256,code,version:.environment.version,checks:[.checks[]|{id,result,status,display,prices,signal,files,headers,previews,after,canonical:[.canonical[0:2]],error:(.error//""|[scan("HTTP [0-9]+|net::ERR_[A-Z_]+|timeout")])}]}' "$D/l.json" > "$OUT/l01-$k.json"
# Local calibration for the live timings using the original #19 reference runner.
node "$D/r$k/reviews/issue19/perf.mjs" > "$D/timing.log" 2>&1 || echo "timing interrupted"
if [[ -s "$OUT/perf.json" ]]; then mv "$OUT/perf.json" "$OUT/timing-$k.json"; fi
for f in "$OUT"/*.json; do jq -e 'type == "object"' "$f" >/dev/null; done
jq -e '(.rows|length)==6 and all(.rows[]; .step=="done" and .valid and .http==200)' "$OUT/field-b.json"
for f in k90 l01; do jq -e '(.checks|length)==3 and all(.checks[]; .result=="PASS")' "$OUT/$f-b.json"; done
