#!/usr/bin/env bash
# Pin historical extra probes, run the viewport cases on B only.
set -euo pipefail
D=$(realpath "$1")
p=ff686d82603e224b81cbed5a5754b9ca4857d475
b=7f18ae3e903e7c05e6858a29149a280fc81355d0
git show "$p:reviews/issue23/details.mjs" | sed "s@src.slice(0, src.indexOf('const mods = {}'))@src.slice(0, src.indexOf('const mods = {}')).replace('/ra/', '/rb/')@" >"$D/prior/details.mjs"
git show "$p:reviews/issue23/viewport.mjs" | sed "/^for (const ref/,/^\\]) {/c\\for (const ref of ['$b']) {" >"$D/prior/viewport.mjs"
node "$D/prior/details.mjs" "$D"
node "$D/prior/viewport.mjs" >"$D/viewport.json"
jq -e 'length==8 and all(.[]; .a==.b)' "$D/details.json"
jq -e '.[]|map(.summary.state)==["partly-invalid","valid","partly-invalid","invalid"]' "$D/viewport.json"
