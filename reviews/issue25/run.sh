#!/usr/bin/env bash
# Run only on disposable copies made by METHOD.md. Keep the first exit for every component.
set -eu
D=$(realpath "$1")
lib=$(cd "$(dirname "$0")" && pwd)
export ORIGINAL="$D/pkg/b" OUT="$D/out"
archive=AXO-1.3.3-test.1.zip
: "${AXO_CHROMIUM:?Set AXO_CHROMIUM to the Chrome binary}"
export NODE_OPTIONS="--require=$lib/path.cjs"
mkdir -p "$OUT" "$D/log"
failed=0
record(){
  local tag=$1 code=0
  shift
  if test -f "$D/log/$tag.rc";then echo "Refusing to overwrite $tag";exit 2;fi
  date -u "+%FT%TZ $tag start" >>"$D/log/progress"
  "$@" >"$D/log/$tag.log" 2>&1 || code=$?
  printf '%s\n' "$code" >"$D/log/$tag.rc"
  date -u "+%FT%TZ $tag exit $code" >>"$D/log/progress"
  if ((code));then failed=1;fi
}
cd "$D/bc"
record build node build-core.mjs --check
record interface npm run check:interface
record package npm run package:core
record compare cmp "$archive" "$D/pkg/$archive"
python3 "$lib/prepare.py" "$D"
for mode in folder original rebuilt;do
  case $mode in
    folder) from=extension-core;;
    original) from="$D/pkg/$archive";;
    rebuilt) from="$archive";;
  esac
  record K-$mode node tests/native/core.mjs --from "$from" --out "$D/K-$mode.json"
  record N-$mode xvfb-run -a node tests/issue20/native.mjs --from "$from" --out "$D/N-$mode.json"
done
cd "$D"
for suite in contract native privacy perf;do
  record "$suite" node "$D/rb/reviews/issue19/$suite.mjs"
done
for suite in prices counters timers redaction-time;do
  record "$suite" node "$D/prior/$suite.mjs" "$D"
done
for suite in transitions boundary navigation seo capture;do
  record "$suite" xvfb-run -a node "$D/prior/$suite.mjs" "$D" b
done
record seo-source xvfb-run -a node "$D/prior/seo.mjs" "$D" b source
exit "$failed"
