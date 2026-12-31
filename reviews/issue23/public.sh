#!/usr/bin/env bash
# From review root. One disposable directory, clean profiles and unmodified ZIPs.
set -euo pipefail
k=$1
export OUT=$2
mkdir -p "$OUT"
OUT=$(realpath "$OUT")
D=$(mktemp -d)
R=$PWD/reviews/issue23
export NODE_OPTIONS=--require=$R/path.cjs
export AXO_CHROMIUM=`which google-chrome`
"$AXO_CHROMIUM" --version
git worktree add --detach "$D/a" 39a78fbd6666709196e73245036b5eef577612f9
git worktree add --detach "$D/b" 545a6b852cbf5cc62d0b965c59502c59d164f22f
git worktree add --detach "$D/old" 237e7672df1552c5ea138b19d565a223e3c56520
ln -s "$R/node_modules" "$D/node_modules"
mkdir "$D/pkg"
for file in "$D/a/AXO-1.2.2-test.1.zip" "$D/b/"AXO-1.3.1-test.1*.zip; do
  cp "$file" "$D/pkg/"
  n=b
  if [[ "$file" = *1.2.2* ]]; then n=a; fi
  if [[ "$file" = *snimky* ]]; then n=c; fi
  unzip -q "$file" -d "$D/pkg/$n"
done
python3 "$R/prepare.py" "$D"
export ORIGINAL=$D/pkg/$k
zip=$D/pkg/$(jq -r --arg k "$k" '.[$k].name' "$D/integrity.json")
cd "$D/b"
if [[ $k == a ]]; then cd "$D/a"; fi
urls=(https://www.o2.cz/osobni/oneplay https://www.o2.cz/osobni/oneplay/smart-tv https://www.o2.cz/osobni/volani/mobilni-tarify)
if [[ $k != c ]]; then
  # The manual measurement compares a second state subscription with the actual DOM.
  node "$R/field.mjs" "$D" "$k" "$OUT/field-$k.json" >"$D/field.log" 2>&1 || echo "field interrupted"
  rc=0
  node tests/native/core.mjs --from "$zip" --only K90 --out "$D/k.json" "${urls[@]}" >"$D/k.log" 2>&1 || rc=$?
  echo "K90 exit $rc"
  jq '{zipSha256,code,version:.environment.version,checks:[.checks[]|{id,result,status,display,prices,after10s,versions,error:(.error//""|[scan("HTTP [0-9]+|net::ERR_[A-Z_]+|timeout")])}]}' "$D/k.json" > "$OUT/k90-$k.json"
fi
if [[ $k != a ]]; then
  rc=0
  xvfb-run -a node tests/issue20/native.mjs --only L01 --from "$zip" --out "$D/l.json" "${urls[@]}" >"$D/l.log" 2>&1 || rc=$?
  echo "L01 exit $rc"
  jq '{zipSha256,code,version:.environment.version,checks:[.checks[]|{id,result,status,display,prices,signal,files,headers,previews,after,canonical:[.canonical[0:2]],error:(.error//""|[scan("HTTP [0-9]+|net::ERR_[A-Z_]+|timeout")])}]}' "$D/l.json" > "$OUT/l01-$k.json"
fi
if [[ $k != c ]]; then
  # Local calibration for the live timings using the original #19 reference runner.
  node "$D/r$k/reviews/issue19/perf.mjs" > "$D/timing.log" 2>&1 || echo "timing interrupted"
  if [[ -s "$OUT/perf.json" ]]; then mv "$OUT/perf.json" "$OUT/timing-$k.json"; fi
fi
for f in "$OUT"/*.json; do jq -e 'type == "object"' "$f" >/dev/null; done
