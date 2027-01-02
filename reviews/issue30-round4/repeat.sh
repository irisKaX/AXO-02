#!/usr/bin/env bash
# Keep individual timing, file hashes, attempts and failures.
set -eu
D=$(realpath "$1")
mkdir -p "$D/repeat"
cd "$D/b"
for i in $(seq 1 10);do
  tag=trial-$i
  test ! -f "$D/log/$tag.rc"
  code=0
  timeout 320 node tests/ui/native.mjs --from "$D/pkg/AXO-1.5.3-test.1.zip" --only U11,U19,U20,U21,U28,U29,U30 --out "$D/repeat/$tag.json" >"$D/log/$tag.log" 2>&1 || code=$?
  echo "$code" > "$D/log/$tag.rc"
  echo "$tag $code" >> "$D/log/attempts"
done
