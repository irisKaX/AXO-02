#!/usr/bin/env bash
# Independent follow-up on two moving PRs. Never construct or substitute a new combined product.
set -eu
D=$(realpath "$1")
R=$(cd "$(dirname "$0")" && pwd)
s="$D/spot"
mkdir -p "$s/18" "$s/21" "$s/history"
git worktree add --detach "$s/18/b" 0829c9dff9d008b8d97cbf8dc9a950ce8fc863fc
git worktree add --detach "$s/21/b" e5afad22734fa93624b0d99e814f9cdbf8be76a6
for v in 18 21 history;do
  ln -s "$D/rb" "$s/$v/rb"
  ln -s "$D/prior" "$s/$v/prior"
done
for v in a b old; do ln -s "$D/$v" "$s/history/$v"; done
ln -s "$s/18/b" "$s/history/next"
export ORIGINAL="$D/pkg/b"
run(){
  local n=$1 rc=0
  shift
  "$@" >"$s/$n.log" 2>&1 || rc=$?
  echo "$rc" >"$s/$n.rc"
  echo "$n exit $rc"
}
run headers xvfb-run -a node "$R/headers.mjs" "$s/21" b source
run extended node "$R/prices25.mjs" "$s/18"
run oneplay node "$R/oneplay.mjs" "$s/18"
sed "s/\\['old', 'a', 'b'\\]/['old', 'a', 'b', 'next']/" "$D/prior/prices.mjs" >"$s/compare.mjs"
run history node "$s/compare.mjs" "$s/history"
jq -e 'all(.[]; .next.key==.n and .next.errors==0)' "$s/history/prices.json"
jq -e '.manifest=="1.3.4-test.1" and all(.rows[]; .want==.result)' "$s/21/headers-b-source.json"
