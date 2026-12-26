#!/bin/sh
# 使い方: sh run-all.sh <greyzone の clone（5530f4a）>  … npm install は不要。Node 22 以上。前の版との比較に git の履歴（2169c79）を使う
cd "$(dirname "$0")" && export GZ="$1" && python3 -I names.py "$GZ" >/dev/null
O=$(mktemp -d); for f in r*.mjs; do node "$f" > "$O/$f.txt" 2>&1 & done; wait
for f in r*.mjs; do echo "== $f"; grep -v '^\[lights\]' "$O/$f.txt"; echo; done
