// 経済の測定で使う共通部。ゲームのモジュールを画面なし（three と DOM は空の代役）で読み込み、乱数と日付を固定する。
// 代役は docs/duet/economy/scripts/hooks.mjs をそのまま使う。本番のセーブには触れない（localStorage はメモリ上の代役）。
import '../../docs/duet/economy/scripts/hooks.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const DATA = path.join(ROOT, 'docs/economy/data');
export const log = console.log;
console.log = console.info = console.warn = console.error = () => {};

// ---- 乱数: Math.random を種つきに差し替える。測定ごとに reseed(名前) を呼ぶので、測る順番を変えても結果は変わらない
export const SEED = +(process.env.ECON_SEED || 20270101);
let s = SEED | 0;
const hash = (t) => { let h = 2166136261; for (const c of String(t)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h | 0; };
Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const reseed = (name) => { s = (SEED ^ hash(name)) | 0; };

const im = (f) => import(path.join(ROOT, 'src', f));
await im('main.js').catch(() => {});          // 副作用の登録（鍵・部品・ボスの品・表）を全部そろえる
export const { ITEMS, LOOT_TABLES, TYPE_LABEL } = await im('items.js');
export const Inv = await im('inventory.js'), T = await im('traders.js'), Rar = await im('rarity.js'), HR = await im('high-rate.js'), Mk = await im('market.js');
export const Mods = await im('mods.js'), Base = await im('base.js'), Ins = await im('insurance.js'), Rep = await im('repair.js'), Prog = await im('progress.js');
(await im('maps/space-game.js')).lunarTables();
export const load = im;
export const { newItem, generateLoot, pocketKey, Profile, Grid, itemValue } = Inv;
Mk.setMarketDate(new Date(2026, 11, 27, 12));       // 価格表の「現買値・現売値」と同じ日

/** 信頼度 ll・レベル lv の客 */
export function prof(ll = 1, lv = 60) {
  const p = new Profile(); T.ensureTraders(p); for (const t of T.TRADERS) p.traders.floor[t.id] = ll;
  Prog.ensureProgress(p); let xp = 0; for (let L = 1; L < lv; L++) xp += Prog.xpStep(L); p.progress.xp = xp; return p;
}
/** その日の相場を除いた（相場 1.00 の）倍率で割る */
export const flat = (id, v) => (ITEMS[id]?.type === 'loot' ? v / Mk.marketMult(id) : v);

// ---- 価格表
export function readPrices() {
  const rows = [], text = fs.readFileSync(path.join(ROOT, 'docs/economy/prices.csv'), 'utf8').replace(/^\uFEFF/, '');
  let cell = '', row = [], q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const n = (v) => (v === '' ? null : +v);
  return rows.slice(1).filter((r) => r[1]).map((r) => ({ cat: r[0], id: r[1], name: r[2], color: r[3], buy0: n(r[4]), buy: n(r[5]), sell0: n(r[6]), sell: n(r[7]), note: r[8] || '', value: +(/評価([\d,]+)/.exec(r[8] || '')?.[1] || '').replace(/,/g, '') || null }));
}
export const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
export const quant = (a, p) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(p * b.length))] : 0; };
export const man = (v, d = 1) => (v / 1e4).toLocaleString('ja-JP', { maximumFractionDigits: d });
export const yen = (v) => Math.round(v).toLocaleString('ja-JP');
export const table = (head, rows) => `| ${head.join(' | ')} |\n|${head.map(() => '---').join('|')}|\n${rows.map((r) => `| ${r.join(' | ')} |`).join('\n')}\n`;
