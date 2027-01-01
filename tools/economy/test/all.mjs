// 画面の要らない経済の試験を全部動かす。1ファイル = 1プロセス（状態が混ざらない）。
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
let failed = 0;
for (const f of fs.readdirSync(dir).filter((f) => /^t-.*\.mjs$/.test(f)).sort()) {
  try { process.stdout.write(execFileSync(process.execPath, [path.join(dir, f)], { stdio: ['ignore', 'pipe', 'pipe'] })); }
  catch (e) { failed++; process.stdout.write(`NG ${f}\n${e.stdout}${e.stderr}`); }
}
console.log(failed ? `失敗 ${failed} ファイル` : '全部通った');
process.exit(failed ? 1 : 0);
