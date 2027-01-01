// 試験の共通部。乱数・日付の固定とゲームの読み込みは ../lib.mjs。
import assert from 'node:assert/strict';
export * from '../lib.mjs';
export { assert };
let n = 0, bad = 0;
export async function test(name, fn) {
  try { await fn(); n++; } catch (e) { bad++; process.stdout.write(`NG ${name}\n  ${e.stack.split('\n').slice(0, 8).join('\n  ')}\n`); }
}
export function done(file) {
  process.stdout.write(`${bad ? 'NG' : 'OK'} ${file}: ${n}/${n + bad}\n`);
  process.exit(bad ? 1 : 0);
}
