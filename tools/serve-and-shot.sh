#!/usr/bin/env bash
# Start vite on :5174, wait for it, run tools/shot.mjs with passed-through args, then stop vite.
# Usage: tools/serve-and-shot.sh [shot.mjs args...]
set -u
cd "$(dirname "$0")/.."
if [ -s "$HOME/.nvm/nvm.sh" ] && ! command -v node >/dev/null 2>&1; then
  . "$HOME/.nvm/nvm.sh" >/dev/null 2>&1
fi

PORT=5174
LOG="${TMPDIR:-/tmp}/aetherfall-vite.log"
npx vite --port "$PORT" --strictPort >"$LOG" 2>&1 &
VITE_PID=$!
cleanup() {
  kill "$VITE_PID" 2>/dev/null
  pkill -P "$VITE_PID" 2>/dev/null
  wait "$VITE_PID" 2>/dev/null
}
trap cleanup EXIT INT TERM

ok=0
for _ in $(seq 1 60); do
  if curl -s -o /dev/null "http://localhost:$PORT/"; then ok=1; break; fi
  if ! kill -0 "$VITE_PID" 2>/dev/null; then break; fi
  sleep 0.5
done
if [ "$ok" != 1 ]; then
  echo "vite failed to start on :$PORT (port in use?). Log:" >&2
  cat "$LOG" >&2
  exit 1
fi

node tools/shot.mjs --url "http://localhost:$PORT/" "$@"
rc=$?
if grep -qiE 'error' "$LOG"; then
  echo; echo "===== VITE SERVER LOG (contains errors) ====="; cat "$LOG"
fi
exit $rc
