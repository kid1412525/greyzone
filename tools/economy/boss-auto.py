# tools/economy/boss-auto.mjs を、テスト用セーブの開発サーバーに対して動かす。引数: 出力json 回数 地図 難度
import os, subprocess, sys
p = subprocess.run(['node', 'tools/economy/boss-auto.mjs', os.environ['URL'] + '&testsave', *sys.argv[2:]], capture_output=True, text=True, timeout=1500, env={**os.environ, "GZ_SLOT_MIN": "40"})
print(p.stdout[-6000:]); print(p.stderr[:1500])
