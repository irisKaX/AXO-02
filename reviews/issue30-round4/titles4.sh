#!/usr/bin/env bash
# One new profile per 12 original observations. No data are carried between profiles.
set -eu
D=$(realpath "$1")
lib=$(cd "$(dirname "$0")" && pwd)
measure(){
 tag=$1
 ids=$2
 code=0
 test ! -f "$D/log/$tag.rc"
 xvfb-run -a node "$lib/shield.mjs" "$D" "$tag" "$ids" >"$D/log/$tag.log" 2>&1 || code=$?
 echo "$code" >"$D/log/$tag.rc"
 echo "$tag $code"
}
measure shield1 original,time,account,sentence,grouped,hyphens
measure shield2 after,before,question,diacritics,english,mobile
measure shield3 sms,short,pin,nonbreaking,second,multi
measure confirm account,second
measure ordinary tariff,shop,year,phone,how,login
