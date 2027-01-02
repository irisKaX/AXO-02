#!/usr/bin/env bash
# Isolated ephemeral clipboards. No marker in arguments, reports, output, or screenshot.
set -eu
D=$(realpath "$1")
lib=$(cd "$(dirname "$0")" && pwd)
bad=0
run(){
 local tag=$1 code=0
 test ! -f "$D/log/$tag.rc"
 ISOLATED_DISPLAY=yes xvfb-run -a node "$lib/privacy4.mjs" "$D" "$tag" "$2" >"$D/log/$tag.log" 2>&1 || code=$?
 echo "$code" > "$D/log/$tag.rc"
 echo "$tag $code"
 if ((code));then bad=1;fi
}
if test $# -eq 3;then
 run "$2" "$3"
else
 run access1 second,sms,access,q,alias
 run access2 reply,bar,before,en,en2
 run access3 forward,split,pin,pair
 run access4 suffix,reverse,ordinal
 run benign4 help,sale,pn,model,promo,public-year,shopping
fi
exit "$bad"
