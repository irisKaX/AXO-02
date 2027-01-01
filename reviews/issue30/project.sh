#!/usr/bin/env bash
# Independent exits in a disposable build copy. Only the supplied package is used for acceptance.
set -eu
D=$(realpath "$1")
lib=$(cd "$(dirname "$0")" && pwd)
cd "$D/bc"
export NODE_OPTIONS=--require=$lib/path.cjs
zip=AXO-1.5.0-test.1.zip
bad=0
record(){
 local tag=$1 code=0
 shift
 test ! -f "$D/log/$tag.rc"
 date -u "+%FT%TZ $tag start" >>"$D/log/progress"
 "$@" >"$D/log/$tag.log" 2>&1 || code=$?
 echo "$code" >"$D/log/$tag.rc"
 date -u "+%FT%TZ $tag exit $code" >>"$D/log/progress"
 if ((code));then bad=1;fi
}
record source-core node build-core.mjs --check
record source-ui node build-ui.mjs --check
record compile npm run build
record compile-core npm run build:core
record compile-ui npm run build:ui
record package npm run package:ui
record compare cmp "$zip" "$D/pkg/$zip"
record diff diff -qr extension-ui "$D/pkg/app"
record interface npm run check:interface
record original node tests/ui/native.mjs --from "$D/pkg/$zip" --out "$D/original.json"
record phase npm run check:phase2 -- --from "$D/pkg/$zip" --out "$D/phase.json"
record ui npm run check:ui
record k node tests/native/core.mjs --from extension-core --out "$D/k.json"
record n xvfb-run -a node tests/issue20/native.mjs --from extension-core --out "$D/n.json"
exit "$bad"
