#!/usr/bin/env bash
# Run from the repository root. Only public, signed-out GETs. No snapshots on disk.
set -euo pipefail
review=reviews/issue19
: "${AXO_CHROMIUM:?Set AXO_CHROMIUM to regular Google Chrome}"
: "${OUT:?Set OUT for sanitized results}"
mkdir -p "$OUT"
export NODE_PATH="$PWD/$review/node_modules"
"$AXO_CHROMIUM" --version | grep '^Google Chrome [0-9]'
echo 'e3722879c014029182f7b1e0f7bf6a64511ca7a4071b3676428b0ef88de6e80a  AXO-1.2.0-test.1.zip' | sha256sum -c
rc=0
node "$review/live.mjs" || rc=$?
test -s "$OUT/live.json"
test "$rc" = "$(jq .exit "$OUT/live.json")"
tmp=$(mktemp -d)
for kind in source zip; do
  f=extension-core
  if [[ "$kind" == zip ]]; then f=AXO-1.2.0-test.1.zip; fi
  row=0
  node tests/native/core.mjs --from "$f" --browser "$AXO_CHROMIUM" --only K90 --out "$tmp/live-$kind.json" \
    https://www.o2.cz/osobni/oneplay https://www.o2.cz/osobni/volani/mobilni-tarify \
    https://www.o2.cz/podnikatele-a-firmy/cloud/office-365 https://www.o2.cz/osobni/oneplay/smart-tv > "$tmp/test-$kind.log" 2>&1 || row=$?
  test "$row" = "$(jq .code "$tmp/live-$kind.json")"
  # Do not publish external text, raw URLs other than the requested ones, or browser messages.
  jq '{from,zipSha256,files,environment,code,checks:[.checks[]|{id,what,result,status,display,after10s,prices,versions,
  amounts:[.offers[]? | capture(" (?<number>[0-9.,]+) (?<state>[a-zA-Z]+)$")],
  failure:(if .error then (.error | [scan("net::ERR_[A-Z_]+|HTTP [0-9]+|timeout")]) else null end)}]}' \
    "$tmp/live-$kind.json" > "$OUT/live-$kind.json"
  echo "$kind K90 $row"
  if [[ "$row" != 0 ]]; then rc=$row; fi
done
echo "Overall web exit $rc"
exit "$rc"
