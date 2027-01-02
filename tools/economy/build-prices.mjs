// docs/economy/prices.csv から src/econ-table.js を作る。空欄の意味が決まっていない品があれば止まる。
// 使い方: node tools/economy/build-prices.mjs [--check]  （--check は作り直しても差が出ないかだけを見る）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const COLORS = ['白', '緑', '青', '紫', '金', '赤'];
const words = (s) => s.split(' ');
// 案買値が空欄の品はすべて「店に並べない」。理由を書いていない空欄は止める（docs/economy/id-match.md の「空欄の意味」）。
const NO_BUY = {
  廃止: words('w_g17 w_mini14 w_dbl w_r700 w_bhawk w_sav110 rig_light rig_armored rig_bulwark kcase_holder kcase_ring kcase_secure'),
  ボス限定: words('w_kongo w_hisame w_oboro w_rasetsu w_hakko w_yoiyami ar_bastion hm_kongo bp_goutetsu bp_misago bp_onikuma bp_kongo bp_hisame bp_oboro bp_kuroshio bp_yamanari bp_gesshoku l_kongo l_kuroshio l_yamanari l_suzuran l_orihime l_sekimori l_fuka l_mogura l_hakuen l_bossmedal bp_tobi bp_nowaki bp_kumabachi bp_shiranui bp_tenbin bp_rashin bp_yako bp_raicho l_tobi l_nowaki l_kumabachi l_shiranui l_tenbin l_rashin l_yako l_raicho l_gesshoku bp_reiji l_reiji bp_kodama l_kodama bp_gento l_gento bp_ikari l_ikari bp_nadare l_nadare'),
  解放品: words('w_knife w_onikudaki w_tsurara w_oborozuki'),
  市場に出ない: words('md_kb_mag br_m7_x br_mrad_x br_mk20_x br_rasetsu_x md_rasetsu_grip md_rasetsu_pg md_rasetsu_stock md_rasetsu_tac md_hakko_supp br_hakko_x md_hakko_grip md_hakko_pg md_hakko_stock md_yoiyami_supp br_yoiyami_x md_yoiyami_grip md_yoiyami_mag md_yoiyami_stock md_m7_mag br_kb_x md_kb_grip md_yoiyami_pg ar_crimson hm_crimson rig_crimson'),
  入手停止: words('m_stim m_kit2 m_band2 m_surg3 m_pain2 m_stim3 m_clear3'),
  赤い戦利品: words('l_diamond bt_tag1 bt_tag2 bt_tag3 col_crow col_mask col_globe col_katana col_crown col_medal col_vase col_musicbox l_empcrown l_qbit l_dragon l_supercore l_regalbox l_goldmask l_atomclock l_bluesap l_eternity l_crimsonruby'),
};
/** 市場でも信頼度でも値が動かない品 */
const FIXED = new Set(['l_diamond']);
const COLOR_OVERRIDE = { l_ssd: 3 };   // SSD は紫（表示の色だけ）

function parseCSV(text) {
  const rows = [];
  let cell = '', row = [], q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.slice(1).filter((r) => r[1]);
}

export function build(csv) {
  const n = (v) => (v === '' ? null : Number(v));
  const rows = parseCSV(csv.replace(/^\uFEFF/, '')).map((r) => ({ cat: r[0], id: r[1], color: r[3], buy: n(r[5]), sell: n(r[7]), note: r[8] || '', base: n(r[9] || '') }));
  const noBuyWhy = new Map(Object.entries(NO_BUY).flatMap(([why, ids]) => ids.map((id) => [id, why])));
  const ratio = {};
  for (const r of rows) if (r.buy && r.sell) (ratio[r.cat] ||= []).push(r.sell / (r.base ?? r.buy));
  for (const k in ratio) { const a = ratio[k].sort((x, y) => x - y); ratio[k] = a[a.length >> 1]; }
  const out = {}, errors = [];
  for (const r of rows) {
    if (out[r.id]) errors.push(`${r.id}: ID の重複`);
    const color = COLOR_OVERRIDE[r.id] ?? COLORS.indexOf(r.color);
    if (color < 0) errors.push(`${r.id}: 色が読めない`);
    if (r.buy === null && !noBuyWhy.has(r.id)) errors.push(`${r.id}: 案買値の空欄の意味が決まっていない`);
    if (r.sell === null && !['近接', '収納'].includes(r.cat)) errors.push(`${r.id}: 案売値の空欄の意味が決まっていない`);
    const redLoot = r.cat === '戦利品' && color === 5;   // 赤い戦利品は買えない（案買値は評価額として使う）
    const value = Number((/評価([\d,]+)/.exec(r.note)?.[1] || '').replace(/,/g, '') || 0);
    // 基準価値: CSV の10列目「基準価値」（店頭価格だけを上げる品に書く。省略可） → 案買値 → 備考の評価額 → 案売値 ÷ その分類の売値/買値の中央値（固定品は売値そのもの）
    const ref = FIXED.has(r.id) ? r.sell : r.base ?? r.buy ?? (value || (r.sell ? Math.round(r.sell / (ratio[r.cat] || 0.4)) : 0));
    const uses = r.cat === '鍵' ? Number(/→(\d+)回/.exec(r.note)?.[1]) : 0;
    if (r.cat === '鍵' && !uses) errors.push(`${r.id}: 新しい使用回数が備考にない`);
    out[r.id] = [ref, redLoot ? null : r.buy, r.sell, color, FIXED.has(r.id) ? 1 : 0, ...(uses ? [uses] : [])];
  }
  if (errors.length) throw new Error(errors.join('\n'));
  return '// 自動生成: node tools/economy/build-prices.mjs（元は docs/economy/prices.csv）。手で直さない。\n'
    + '// id: [基準価値, 店頭価格(null=非売), 基準買取(null=換金不可), 表示の色 0白…5赤, 固定価格, 鍵の使用回数]\n'
    + 'export const ECON_TABLE = {\n'
    + Object.entries(out).map(([id, v]) => `  ${id}: ${JSON.stringify(v)},`).join('\n') + '\n};\n';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const text = build(fs.readFileSync(path.join(ROOT, 'docs/economy/prices.csv'), 'utf8'));
  const dst = path.join(ROOT, 'src/econ-table.js');
  if (process.argv.includes('--check')) {
    if (fs.readFileSync(dst, 'utf8') !== text) { console.error('src/econ-table.js が CSV と違う'); process.exit(1); }
    console.log('差なし');
  } else { fs.writeFileSync(dst, text); console.log(`src/econ-table.js を書いた（${text.split('\n').length - 5}件）`); }
}
