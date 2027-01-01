#!/bin/bash
# tools/training/run.sh [OUT] [SIZE]   訓練を最初から最後まで通して撮る（テスト用セーブ、専用サーバー）
S=/private/tmp/claude-501/s/760798487519/scratchpad
export PATH=/Users/kid1412525/.nvm/versions/node/v24.20.0/bin:$PATH; WT=$(cd "$(dirname "$0")/../.." && pwd)
OUT=${1:-$WT/docs/ui/after-instructor}; P=$((5900 + RANDOM % 90)); while lsof -nP -iTCP:$P -sTCP:LISTEN >/dev/null 2>&1; do P=$((P + 1)); done
cd "$WT" || exit 1
node node_modules/vite/bin/vite.js --port $P --strictPort >/dev/null 2>&1 & V=$!
trap 'kill $V 2>/dev/null' EXIT
for i in $(seq 1 80); do curl -s -o /dev/null http://localhost:$P/ && break; sleep 0.5; done
node tools/training/e2e.mjs "http://localhost:$P/?test&testsave&boss=none&bounty=0" "$OUT" ${2:-1280x720}
