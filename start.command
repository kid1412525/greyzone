#!/bin/bash
# GREYZONE 起動スクリプト（ダブルクリックで起動）
cd "$(dirname "$0")"
if [ -s "$HOME/.nvm/nvm.sh" ]; then . "$HOME/.nvm/nvm.sh"; fi
if [ ! -d node_modules ]; then npm install; fi
(sleep 2; open "http://localhost:5174/") &
npx vite --host --port 5174
