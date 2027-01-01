#!/bin/bash
# tools/ui/run.sh OUT SIZES ONLY [PREFS]   いまのソースを控えに写し、専用サーバーで撮る（編集しながらでも撮影が乱れない）
S=/private/tmp/claude-501/s/760798487519/scratchpad
if [ -z "$GZ_JOB" ]; then export GZ_JOB=1; exec /usr/bin/python3 -I $S/bin/slot.py run 1 -- /bin/bash "$0" "$@"; fi
export PATH=/Users/kid1412525/.nvm/versions/node/v24.20.0/bin:$PATH; WT=$(cd "$(dirname "$0")/../.." && pwd); N=$S/uisnap_$$; P=$((5700 + RANDOM % 200)); while lsof -nP -iTCP:$P -sTCP:LISTEN >/dev/null 2>&1; do P=$((P + 1)); done
mkdir -p $N && rsync -a --exclude node_modules --exclude .git --exclude public --exclude dist --exclude docs $WT/ $N/ && ln -sfn $(readlink $WT/node_modules || echo $WT/node_modules) $N/node_modules && ln -sfn $WT/public $N/public
cat > $N/vite.snap.mjs <<J
export default { cacheDir: '$N/.vite', server: { port: $P, strictPort: true, hmr: false, watch: null, fs: { strict: false } } };
J
(cd $N && exec node node_modules/.bin/vite --config vite.snap.mjs > $N/vite.log 2>&1) & V=$!
trap 'pkill -P $V 2>/dev/null; kill $V 2>/dev/null; rm -rf $N' EXIT
for i in $(seq 1 80); do curl -s -o /dev/null http://localhost:$P/ && break; sleep 0.5; done
cd $WT; node tools/ui/shoot.mjs --url "http://localhost:$P/?test&boss=none&bounty=0${Q}" --out "$1" --sizes "$2" ${3:+--only $3} ${4:+--prefs $4}
