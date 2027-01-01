// ============================================================
// GREYZONE — 霧ヶ崎旧市街: art kit (src/maps/metro.js builds the layout with it).
//  • Surface materials (plaster, clapboard, corrugated sheet, roll shutter, paving, roof tiles):
//    canvas textures on low quality, composed from the PBR photo sets on medium/high
//    (registerSurface `compose`), all tinted per box through vertex colours.
//  • One decal atlas (Japanese shop signs, station signage, windows, doors, vending machine
//    fronts, posters, road markings, grime): every decal in the map is a quad in one of three
//    merged meshes (cut-out / blended / self-lit) → 3 draw calls for all signage.
//  • Merged helper meshes: glass, puddles, tiled gable roofs, overhead wires (line segments).
//  • Instanced props: cylinders, tilted debris boxes, blobs (plants, rubbish bags), cones, bicycles.
// Nothing here adds lights or collision: collision stays with World.B() boxes in metro.js.
// ============================================================
import { Wires } from './wires.js';
import { weatherSurface } from '../surface-fx.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTexture } from '../utils.js';
import { mulberry32 } from '../noise.js';
import { registerSurface } from '../surfaces.js';

const GO = '"Hiragino Kaku Gothic ProN","Hiragino Sans","Noto Sans JP","Yu Gothic","Meiryo",sans-serif';
const MI = '"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","MS Mincho",serif';
const EN = '"Bahnschrift","Helvetica Neue",Arial,sans-serif';
const PI = Math.PI;

// ------------------------------------------------------------ canvas helpers
function tx(c, s, x, y, px, col, o = {}) {
  c.font = `${o.w ?? 'bold'} ${Math.round(px)}px ${o.f || GO}`;
  c.fillStyle = col; c.textAlign = o.a || 'center'; c.textBaseline = 'middle';
  if (o.stroke) { c.lineWidth = o.sw || 3; c.strokeStyle = o.stroke; c.strokeText(s, x, y, o.max); }
  c.fillText(s, x, y, o.max);
}
/** Vertical (tategaki) text, one glyph per line. */
function tv(c, s, x, y0, px, col, o = {}) {
  [...s].forEach((ch, i) => {
    const y = y0 + px * (i + 0.5) * (o.lh || 1.06);
    if (ch === 'ー') { c.save(); c.translate(x, y); c.rotate(PI / 2); tx(c, ch, 0, 0, px, col, o); c.restore(); } else tx(c, ch, x, y, px, col, o);
  });
}
function grime(c, w, h, seed = 1, k = 1) {
  const r = mulberry32(seed * 977 + 13);
  for (let i = 0; i < 9 * k; i++) { c.fillStyle = `rgba(38,30,20,${r() * 0.13})`; c.fillRect(r() * w, 0, 2 + r() * w * 0.06, h * (0.3 + r() * 0.7)); }
  for (let i = 0; i < 6 * k; i++) { c.fillStyle = `rgba(96,56,24,${r() * 0.16})`; c.beginPath(); c.arc(r() * w, r() * h, 2 + r() * h * 0.14, 0, 7); c.fill(); }
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,0.16)'); g.addColorStop(0.25, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(30,24,16,0.12)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
}
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };

// ------------------------------------------------------------ decal painters
/** Horizontal shop fascia. */
const sign = (bg, fg, main, sub, o = {}) => (c, w, h) => {
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  if (o.band) { c.fillStyle = o.band; c.fillRect(0, h * 0.82, w, h * 0.18); }
  if (o.top) { c.fillStyle = o.top; c.fillRect(0, 0, w, h * 0.12); }
  if (o.border) { c.strokeStyle = o.border; c.lineWidth = 4; c.strokeRect(4, 4, w - 8, h - 8); }
  const mx = o.mark ? h : 0;
  if (o.mark) o.mark(c, h);
  const cx = mx + (w - mx) / 2;
  tx(c, main, cx, sub ? h * 0.4 : h * 0.53, h * (sub ? 0.5 : 0.6), fg, { f: o.f, max: w - mx - 20 });
  if (sub) tx(c, sub, cx, h * 0.8, h * 0.16, o.subc || fg, { f: o.sf || EN, max: w - mx - 20, w: '600' });
  grime(c, w, h, main.length * 7 + w, o.g ?? 1);
};
/** Vertical projecting sign (袖看板). */
const vsign = (bg, fg, main, o = {}) => (c, w, h) => {
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  c.strokeStyle = o.border || 'rgba(255,255,255,0.5)'; c.lineWidth = 4; c.strokeRect(4, 4, w - 8, h - 8);
  const n = [...main].length, px = Math.min(w * 0.68, (h - 30) / (n * 1.06));
  tv(c, main, w / 2, (h - px * n * 1.06) / 2, px, fg, { f: o.f });
  grime(c, w, h, main.length * 5 + h, 1.2);
};
const mark = {
  maru: (ch, bg, fg) => (c, h) => { c.fillStyle = bg; c.beginPath(); c.arc(h / 2, h / 2, h * 0.38, 0, 7); c.fill(); c.lineWidth = 3; c.strokeStyle = fg; c.stroke(); tx(c, ch, h / 2, h * 0.53, h * 0.46, fg, { f: MI }); },
  cross: (col) => (c, h) => { c.fillStyle = col; c.fillRect(h * 0.4, h * 0.2, h * 0.2, h * 0.6); c.fillRect(h * 0.2, h * 0.4, h * 0.6, h * 0.2); },
  p: () => (c, h) => { c.fillStyle = '#fff'; rr(c, h * 0.14, h * 0.14, h * 0.72, h * 0.72, 8); c.fill(); tx(c, 'P', h / 2, h * 0.54, h * 0.6, '#1d4f9a', { f: EN }); },
  metro: () => (c, h) => { c.fillStyle = '#2a8a6a'; c.beginPath(); c.arc(h / 2, h / 2, h * 0.38, 0, 7); c.fill(); tx(c, 'M', h / 2, h * 0.54, h * 0.5, '#fff', { f: EN }); },
};
const win = (kind) => (c, w, h) => {
  const r = mulberry32(kind.length * 31 + 5);
  c.fillStyle = '#7d8482'; c.fillRect(0, 0, w, h);
  c.fillStyle = kind === 'frost' ? '#8f9c9a' : kind === 'amado' ? '#a39a84' : '#161b1f'; c.fillRect(7, 7, w - 14, h - 14);
  if (kind === 'sash' || kind === 'curtain' || kind === 'broken') {
    const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, 'rgba(150,170,180,0.32)'); g.addColorStop(0.45, 'rgba(150,170,180,0.04)'); g.addColorStop(1, 'rgba(150,170,180,0.2)');
    c.fillStyle = g; c.fillRect(7, 7, w - 14, h - 14);
  }
  if (kind === 'curtain') { for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? '#a79c86' : '#8f846e'; c.fillRect(7 + i * (w * 0.05), 7, w * 0.05, h - 14); } c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(7 + w * 0.45, 7, 4, h - 14); }
  if (kind === 'frost') { c.strokeStyle = 'rgba(60,70,70,0.5)'; c.lineWidth = 2; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(7, (h * i) / 4); c.lineTo(w - 7, (h * i) / 4); c.stroke(); } }
  if (kind === 'amado') { c.strokeStyle = 'rgba(50,44,34,0.45)'; c.lineWidth = 2; for (let x = 14; x < w - 8; x += 9) { c.beginPath(); c.moveTo(x, 8); c.lineTo(x, h - 8); c.stroke(); } }
  if (kind === 'board') { for (let i = 0; i < 5; i++) { c.fillStyle = `rgb(${110 + r() * 30},${88 + r() * 24},${58 + r() * 20})`; c.fillRect(4, 8 + i * ((h - 16) / 5), w - 8, (h - 16) / 5 - 3); } c.fillStyle = '#3a3026'; for (let i = 0; i < 5; i++) { c.fillRect(12, 16 + i * ((h - 16) / 5), 4, 4); c.fillRect(w - 16, 16 + i * ((h - 16) / 5), 4, 4); } }
  if (kind === 'broken') { c.strokeStyle = 'rgba(210,225,230,0.7)'; c.lineWidth = 1.5; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(w * 0.62, h * 0.4); c.lineTo(w * 0.62 + Math.cos(i * 0.7) * w * (0.2 + r() * 0.3), h * 0.4 + Math.sin(i * 0.7) * h * (0.2 + r() * 0.3)); c.stroke(); } c.fillStyle = '#07090a'; c.beginPath(); c.arc(w * 0.62, h * 0.4, w * 0.1, 0, 7); c.fill(); }
  c.fillStyle = '#7d8482';
  if (kind !== 'board') { c.fillRect(w / 2 - 3, 7, 6, h - 14); if (kind === 'sash' || kind === 'broken') c.fillRect(7, h * 0.62, w - 14, 4); }
  grime(c, w, h, kind.length * 3, 0.8);
};
const door = (kind) => (c, w, h) => {
  if (kind === 'slide') {      // 引き戸: wooden lattice with frosted glass
    c.fillStyle = '#4a3a2a'; c.fillRect(0, 0, w, h);
    for (const x0 of [6, w / 2 + 2]) { c.fillStyle = '#a9b0a4'; c.fillRect(x0, 8, w / 2 - 8, h * 0.62); c.fillStyle = '#5a4632'; for (let i = 1; i < 6; i++) c.fillRect(x0 + (i * (w / 2 - 8)) / 6 - 2, 8, 4, h * 0.62); for (let j = 1; j < 3; j++) c.fillRect(x0, 8 + (j * h * 0.62) / 3, w / 2 - 8, 4); c.fillStyle = '#54402e'; c.fillRect(x0, h * 0.66, w / 2 - 8, h * 0.3); }
  } else if (kind === 'steel') {
    c.fillStyle = '#5d6660'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2c302e'; c.lineWidth = 5; c.strokeRect(3, 3, w - 6, h - 6);
    c.fillStyle = '#15191b'; c.fillRect(w * 0.3, h * 0.12, w * 0.4, h * 0.16); c.fillStyle = '#b9b29a'; c.fillRect(w * 0.78, h * 0.5, w * 0.1, h * 0.04);
  } else if (kind === 'glass') {
    c.fillStyle = '#8a908e'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a2024'; c.fillRect(8, 8, w - 16, h - 16);
    const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, 'rgba(150,170,180,0.3)'); g.addColorStop(1, 'rgba(150,170,180,0.05)'); c.fillStyle = g; c.fillRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#e8e2d0'; c.fillRect(w * 0.22, h * 0.36, w * 0.56, h * 0.1); tx(c, '準備中', w / 2, h * 0.412, h * 0.07, '#7a2a20');
    c.fillStyle = '#8a908e'; c.fillRect(8, h * 0.72, w - 16, 5);
  } else {                     // rusty service door
    c.fillStyle = '#6a5a48'; c.fillRect(0, 0, w, h); c.strokeStyle = '#33291e'; c.lineWidth = 5; c.strokeRect(3, 3, w - 6, h - 6);
    c.fillStyle = '#2a2622'; c.fillRect(w * 0.76, h * 0.48, w * 0.12, h * 0.05);
  }
  grime(c, w, h, kind.length * 11, 1.6);
};
const vend = (body, accent, label) => (c, w, h) => {
  c.fillStyle = body; c.fillRect(0, 0, w, h);
  c.fillStyle = '#e9ede6'; c.fillRect(8, 10, w - 16, h * 0.5);
  const cols = ['#c23a2a', '#2a6ac2', '#e0b030', '#2a8a4a', '#e8e8e0', '#6a3a1a', '#d86a2a'];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 7; i++) { c.fillStyle = cols[(i * 3 + j * 5) % 7]; c.fillRect(13 + i * ((w - 26) / 7), 16 + j * (h * 0.16), (w - 26) / 7 - 4, h * 0.1); c.fillStyle = '#20242a'; c.fillRect(13 + i * ((w - 26) / 7), 16 + j * (h * 0.16) + h * 0.115, (w - 26) / 7 - 4, h * 0.02); }
  c.fillStyle = accent; c.fillRect(8, h * 0.54, w - 16, h * 0.09); tx(c, label, w / 2, h * 0.588, h * 0.055, '#fff');
  c.fillStyle = '#15181a'; c.fillRect(w * 0.62, h * 0.67, w * 0.26, h * 0.07); c.fillRect(14, h * 0.84, w - 28, h * 0.1);
  grime(c, w, h, label.length, 1.4);
};
const poster = (bg, fg, lines, o = {}) => (c, w, h) => {
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  if (o.frame) { c.strokeStyle = o.frame; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6); }
  if (o.head) { c.fillStyle = o.head; c.fillRect(0, 0, w, h * 0.2); }
  if (o.vert) tv(c, lines[0], w / 2, h * 0.06, Math.min(w * 0.6, (h * 0.88) / ([...lines[0]].length * 1.06)), fg, { f: o.f });
  else lines.forEach((s, i) => { const big = i === 0; tx(c, s, w / 2, big ? h * (o.head ? 0.105 : 0.2) : h * (0.24 + (i * 0.66) / Math.max(1, lines.length - 1)) , big ? h * 0.13 : h * (o.small || 0.075), big && o.head ? '#fff' : fg, { max: w - 14, f: o.f, w: big ? 'bold' : '500' }); });
  grime(c, w, h, lines[0].length * 3 + h, 1.5);
};
const exitSign = (num, text, arrow) => (c, w, h) => {
  c.fillStyle = '#e8c21a'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#16181a'; rr(c, 8, 10, h - 20, h - 20, 6); c.fill(); tx(c, num, 8 + (h - 20) / 2, h * 0.53, h * 0.4, '#e8c21a', { f: EN });
  tx(c, '出口', h + 34, h * 0.36, h * 0.34, '#16181a'); tx(c, 'Exit', h + 34, h * 0.76, h * 0.2, '#16181a', { f: EN, w: '600' });
  tx(c, text, h + 78, h * 0.5, h * 0.3, '#16181a', { a: 'left', max: w - h - 78 - (arrow ? h * 0.7 : 10) });
  if (arrow) tx(c, arrow, w - h * 0.36, h * 0.5, h * 0.6, '#16181a');
  grime(c, w, h, num.length + 3, 0.5);
};
const platSign = (n, dir, to) => (c, w, h) => {
  c.fillStyle = '#1d2a30'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#2a8a6a'; c.beginPath(); c.arc(h * 0.5, h * 0.5, h * 0.36, 0, 7); c.fill(); tx(c, n, h * 0.5, h * 0.54, h * 0.5, '#fff', { f: EN });
  tx(c, `環状線 ${dir}`, h + 4, h * 0.34, h * 0.3, '#f0eee4', { a: 'left', max: w - h - 12 });
  tx(c, to, h + 4, h * 0.74, h * 0.22, '#a9c4b8', { a: 'left', max: w - h - 12, w: '500' });
  grime(c, w, h, 9, 0.5);
};

const STATIONS = ['朝凪', '白浜口', '日暮坂', '霧ヶ崎', 'かすみ橋', '汐見台', '北大路', '栄町', '港湾前', '七番埠頭', '緑ヶ丘', '学園通'];

/** [name, w, h, painter, layer?] — layer 'b' = alpha blended (stains, road paint), default cut-out. */
const DECALS = [
  // ---- shop fascias
  ['f_pawn', 384, 96, sign('#1d2c4a', '#f0e8d0', '丸八質店', 'PAWN SHOP MARUHACHI — 高価買取', { mark: mark.maru('質', '#f0e8d0', '#1d2c4a'), f: MI })],
  ['f_diner', 384, 96, sign('#e8dcc0', '#5a2a1a', 'お食事処 きりや', '定食・丼・麺類', { f: MI, border: '#5a2a1a', sf: GO })],
  ['f_hotel', 448, 96, sign('#3a1418', '#e0c070', 'ホテル霧ヶ崎', 'HOTEL KIRIGASAKI', { f: MI, border: '#e0c070' })],
  ['f_conbini', 448, 96, sign('#f2f2ec', '#1a6a3a', 'キリマート', 'KIRI MART — 年中無休', { band: '#e07a1a', top: '#1a6a3a', subc: '#1a4a2a' })],
  ['f_koban', 384, 96, sign('#f0f0ea', '#1a2a5a', '霧ヶ崎駅前交番', 'KOBAN — POLICE BOX', { border: '#1a2a5a' })],
  ['f_sento', 384, 96, sign('#22305a', '#f4f0e0', '霧の湯', '天然温泉・サウナ', { f: MI, mark: mark.maru('ゆ', '#f4f0e0', '#22305a'), sf: GO })],
  ['f_arcade', 384, 96, sign('#3a1a5a', '#f0d020', 'ゲーム キング', 'GAME KING — VIDEO & MEDAL', { band: '#c8206a' })],
  ['f_market', 512, 96, sign('#1e5a3a', '#f4f0e0', '霧ヶ崎中央市場', '鮮魚・青果・精肉・乾物', { sf: GO, border: '#f4f0e0' })],
  ['f_parking', 448, 96, sign('#1d4f9a', '#fff', '霧ヶ崎パーキング', '立体駐車場 24H — 30分 200円', { mark: mark.p(), sf: GO })],
  ['f_maint', 384, 96, sign('#d8d6cc', '#22282a', '霧ヶ崎保線区', '環状線 整備事務所', { sf: GO, border: '#22282a' })],
  ['f_ware', 384, 96, sign('#e8e4d8', '#1a3a6a', '丸霧運輸', '霧ヶ崎営業所 — 倉庫', { mark: mark.maru('霧', '#1a3a6a', '#e8e4d8'), sf: GO })],
  ['f_izakaya', 384, 96, sign('#241a14', '#f0e6d0', '酒処 かすみ', '焼鳥・おでん・地酒', { f: MI, sf: GO, subc: '#d8a040' })],
  ['f_ramen', 384, 96, sign('#b8281c', '#f8e060', '中華そば 霧龍', 'ラーメン・餃子・チャーハン', { sf: GO, border: '#f8e060' })],
  ['f_kusuri', 384, 96, sign('#f0f0ea', '#1a7a4a', '霧ヶ崎薬局', 'クスリ・処方せん受付', { mark: mark.cross('#1a7a4a'), sf: GO })],
  ['f_barber', 320, 80, sign('#f0f0ea', '#1a3a8a', '理容 さくら', 'BARBER', { band: '#c8281c' })],
  ['f_kissa', 384, 96, sign('#4a2c1a', '#f0dcb0', '純喫茶 エデン', 'COFFEE & LIGHT MEAL', { f: MI })],
  ['f_book', 320, 80, sign('#d8ccb0', '#2a2018', '古書 文月堂', '', { f: MI, border: '#2a2018' })],
  ['f_yao', 320, 80, sign('#2a7a3a', '#f8f4e0', '八百源 青果', '', { f: MI })],
  ['f_denki', 384, 96, sign('#f0e020', '#c8201c', '霧ヶ崎デンキ', 'テレビ・冷蔵庫・修理承ります', { sf: GO, subc: '#1a1a1a' })],
  ['f_cycle', 320, 80, sign('#e8e8e0', '#1a5a9a', 'サイクル 風', 'パンク修理', { sf: GO })],
  ['f_tabako', 256, 80, sign('#c8281c', '#fff', 'たばこ', '塩・切手・印紙', { sf: GO })],
  ['f_snack', 320, 80, sign('#3a1a4a', '#f0b0d0', 'スナック 灯', 'あかり', { f: MI, sf: GO })],
  ['f_mahjong', 320, 80, sign('#1a3a2a', '#f0e8c0', '麻雀 東風荘', 'フリー・セット', { f: MI, sf: GO })],
  ['f_clean', 320, 80, sign('#e0f0f8', '#1a5a9a', 'クリーニング 白洋', '', {})],
  ['f_kome', 320, 80, sign('#e8dcc0', '#3a2a1a', '米・酒 かどや', '', { f: MI, border: '#3a2a1a' })],
  ['f_fudo', 384, 96, sign('#f0f0ea', '#c8201c', '霧ヶ崎不動産', '売地・貸家・アパート', { sf: GO, subc: '#1a1a1a' })],
  ['f_apart', 256, 64, sign('#3a3a36', '#e8e4d8', 'コーポ霧ヶ崎', '', { f: MI })],
  ['f_temple', 256, 64, sign('#3a2a1a', '#e8d8a0', '霧雲寺', '', { f: MI, border: '#e8d8a0' })],
  // ---- projecting signs
  ['v_snack', 96, 288, vsign('#4a1a5a', '#f8c0e0', 'スナック灯', { f: MI })],
  ['v_mahjong', 96, 288, vsign('#1a4a2a', '#f8f0c0', '麻雀')],
  ['v_sake', 96, 288, vsign('#f0e8d0', '#1a1a1a', '酒たばこ', { f: MI, border: '#8a2a1a' })],
  ['v_pawn', 96, 288, vsign('#1d2c4a', '#f0e8d0', '質丸八', { f: MI })],
  ['v_kusuri', 96, 288, vsign('#1a7a4a', '#fff', 'クスリ')],
  ['v_hotel', 112, 400, vsign('#3a1418', '#e0c070', 'ホテル霧ヶ崎', { f: MI, border: '#e0c070' })],
  ['v_kissa', 96, 288, vsign('#4a2c1a', '#f0dcb0', '純喫茶', { f: MI })],
  ['v_karaoke', 96, 288, vsign('#c8206a', '#fff', 'カラオケ')],
  ['v_izakaya', 96, 288, vsign('#b8281c', '#fff', '居酒屋', { f: MI })],
  ['v_game', 96, 288, vsign('#f0d020', '#3a1a5a', 'ゲーム')],
  // ---- cloth
  ['n_yu', 320, 112, (c, w, h) => { for (let i = 0; i < 3; i++) { c.fillStyle = '#22305a'; c.fillRect(i * (w / 3) + 2, 0, w / 3 - 4, h - (i === 1 ? 0 : 6)); } tx(c, 'ゆ', w / 2, h * 0.54, h * 0.78, '#f4f0e0', { f: MI }); grime(c, w, h, 4, 0.6); }],
  ['n_ramen', 320, 112, (c, w, h) => { for (let i = 0; i < 4; i++) { c.fillStyle = '#b8281c'; c.fillRect(i * (w / 4) + 2, 0, w / 4 - 4, h - (i % 2) * 6); } tx(c, 'ラーメン', w / 2, h * 0.54, h * 0.58, '#fff'); grime(c, w, h, 5, 0.6); }],
  ['n_sake', 320, 112, (c, w, h) => { for (let i = 0; i < 3; i++) { c.fillStyle = '#1e2430'; c.fillRect(i * (w / 3) + 2, 0, w / 3 - 4, h - (i % 2) * 5); } tx(c, '酒 処', w / 2, h * 0.54, h * 0.66, '#f0e6d0', { f: MI }); grime(c, w, h, 6, 0.6); }],
  // ---- windows / doors / machines
  ['w_sash', 128, 128, win('sash')], ['w_curtain', 128, 128, win('curtain')], ['w_frost', 128, 128, win('frost')],
  ['w_board', 128, 128, win('board')], ['w_broken', 128, 128, win('broken')], ['w_amado', 128, 128, win('amado')],
  ['d_slide', 192, 224, door('slide')], ['d_steel', 112, 240, door('steel')], ['d_glass', 112, 240, door('glass')], ['d_back', 112, 240, door('back')],
  ['vm_red', 128, 232, vend('#b8241c', '#b8241c', 'つめた〜い')], ['vm_blue', 128, 232, vend('#e8eaec', '#1d4f9a', 'あったか〜い')], ['vm_tabako', 128, 232, vend('#3a3a3c', '#8a6a2a', 'たばこ')],
  ['ac', 128, 96, (c, w, h) => { c.fillStyle = '#c9c7bb'; c.fillRect(0, 0, w, h); c.strokeStyle = '#6f6e66'; c.lineWidth = 2; c.strokeRect(2, 2, w - 4, h - 4); c.fillStyle = '#3a3c3a'; c.beginPath(); c.arc(w * 0.38, h / 2, h * 0.38, 0, 7); c.fill(); c.strokeStyle = '#a9a79b'; for (let i = 1; i < 5; i++) { c.beginPath(); c.arc(w * 0.38, h / 2, h * 0.38 * (i / 5), 0, 7); c.stroke(); } c.fillStyle = '#8a887c'; c.fillRect(w * 0.76, h * 0.12, w * 0.16, h * 0.76); grime(c, w, h, 21, 2); }],
  ['meter', 96, 96, (c, w, h) => { c.fillStyle = '#b9b7a9'; c.fillRect(0, 0, w, h); c.fillStyle = '#dcdcd2'; c.beginPath(); c.arc(w / 2, h * 0.42, h * 0.3, 0, 7); c.fill(); c.fillStyle = '#1a1a1a'; c.fillRect(w * 0.3, h * 0.36, w * 0.4, h * 0.1); c.fillStyle = '#6a6a60'; c.fillRect(w * 0.2, h * 0.8, w * 0.6, h * 0.1); grime(c, w, h, 22, 2); }],
  // ---- posters / notices
  ['p_fire', 96, 256, poster('#f4f0e0', '#c8201c', ['火の用心'], { vert: true, frame: '#c8201c', f: MI })],
  ['p_evac', 192, 256, poster('#f4f0e4', '#1a1a1a', ['避難指示', '霧ヶ崎地区は', '封鎖されました', '住民は速やかに', '区域外へ避難', 'してください', '— 霧ヶ崎区役所 —'], { head: '#c8201c', small: 0.07 })],
  ['p_matsuri', 192, 256, poster('#1e2a5a', '#f8e080', ['霧ヶ崎夏祭り', '八月十五日', '駅前広場', '盆踊り・夜店', '花火大会'], { f: MI, small: 0.09, frame: '#c8201c' })],
  ['p_beer', 192, 256, poster('#e8b020', '#3a1a0a', ['生ビール', '冷えてます', '一杯 四八〇円'], { f: MI, small: 0.11 })],
  ['p_onigiri', 192, 256, poster('#2a6a48', '#f6f2e4', ['おにぎり', '手づくり 三種', '一個 百二十円'], { small: 0.10, frame: '#f6f2e4' })],
  ['p_keepout', 256, 160, (c, w, h) => { c.fillStyle = '#e8c21a'; c.fillRect(0, 0, w, h); c.fillStyle = '#16181a'; for (let x = -h; x < w; x += 44) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 22, 0); c.lineTo(x + 22 + 26, 26); c.lineTo(x + 26, 26); c.fill(); c.beginPath(); c.moveTo(x, h - 26); c.lineTo(x + 22, h - 26); c.lineTo(x + 48, h); c.lineTo(x + 26, h); c.fill(); } tx(c, '立入禁止', w / 2, h * 0.44, h * 0.34, '#16181a'); tx(c, 'KEEP OUT', w / 2, h * 0.7, h * 0.14, '#16181a', { f: EN }); grime(c, w, h, 31, 1.4); }],
  ['p_danger', 256, 160, (c, w, h) => { c.fillStyle = '#f0f0e8'; c.fillRect(0, 0, w, h); c.fillStyle = '#c8201c'; c.fillRect(0, 0, w, h * 0.3); tx(c, '崩落危険', w / 2, h * 0.16, h * 0.22, '#fff'); tx(c, 'この先 通行止', w / 2, h * 0.52, h * 0.2, '#16181a'); tx(c, '霧ヶ崎区 土木課', w / 2, h * 0.82, h * 0.11, '#3a3a3a', { w: '500' }); grime(c, w, h, 32, 1.4); }],
  ['p_tomare', 160, 144, (c, w, h) => { c.fillStyle = '#c8201c'; c.beginPath(); c.moveTo(4, 6); c.lineTo(w - 4, 6); c.lineTo(w / 2, h - 4); c.closePath(); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.moveTo(18, 14); c.lineTo(w - 18, 14); c.lineTo(w / 2, h - 20); c.closePath(); c.stroke(); tx(c, '止まれ', w / 2, h * 0.34, h * 0.24, '#fff'); }],
  ['p_nobike', 128, 160, poster('#f0f0e8', '#c8201c', ['駐輪禁止', '放置自転車は', '撤去します', '霧ヶ崎区'], { frame: '#c8201c', small: 0.1 })],
  ['p_hinan', 256, 96, (c, w, h) => { c.fillStyle = '#1a7a4a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 3; c.strokeRect(4, 4, w - 8, h - 8); tx(c, '避難場所', w * 0.4, h * 0.36, h * 0.34, '#fff'); tx(c, '霧ヶ崎小学校 300m', w * 0.4, h * 0.74, h * 0.18, '#fff', { w: '500' }); tx(c, '→', w * 0.86, h * 0.5, h * 0.6, '#fff'); grime(c, w, h, 33, 1); }],
  ['p_ad1', 256, 192, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2a4a6a'); g.addColorStop(1, '#c8a070'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,0.25)'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(w * (0.2 + i * 0.16), h * 0.62 - i * 6, 22 + i * 4, 0, 7); c.fill(); } tx(c, '霧ヶ崎温泉', w / 2, h * 0.3, h * 0.24, '#fff', { f: MI }); tx(c, '湯けむりの宿へ 環状線で12分', w / 2, h * 0.84, h * 0.09, '#fff', { w: '500', max: w - 20 }); grime(c, w, h, 34, 1.2); }],
  ['p_ad2', 256, 192, (c, w, h) => { c.fillStyle = '#f0e6d0'; c.fillRect(0, 0, w, h); c.fillStyle = '#8a2a2a'; c.fillRect(0, h * 0.72, w, h * 0.28); c.fillStyle = '#f8f4ea'; c.strokeStyle = '#c8b890'; c.lineWidth = 3; for (let i = 0; i < 3; i++) { rr(c, w * (0.16 + i * 0.25), h * 0.38, w * 0.18, h * 0.2, 14); c.fill(); c.stroke(); } tx(c, '銘菓 きりもち', w / 2, h * 0.2, h * 0.2, '#3a2a1a', { f: MI }); tx(c, '霧ヶ崎駅 売店にて', w / 2, h * 0.86, h * 0.1, '#fff', { w: '500' }); grime(c, w, h, 35, 1.2); }],
  ['p_ad3', 256, 192, (c, w, h) => { c.fillStyle = '#16202a'; c.fillRect(0, 0, w, h); c.fillStyle = '#e8c21a'; c.fillRect(0, h * 0.1, w, 6); c.fillRect(0, h * 0.9, w, 6); tx(c, '終電にご注意', w / 2, h * 0.34, h * 0.2, '#fff'); tx(c, '内回り 0:12 ／ 外回り 0:08', w / 2, h * 0.6, h * 0.1, '#e8c21a', { w: '500', max: w - 20 }); tx(c, '霧ヶ崎交通局', w / 2, h * 0.78, h * 0.08, '#9aa4a8', { w: '500' }); grime(c, w, h, 36, 1.2); }],
  ['tape', 256, 32, (c, w, h) => { c.fillStyle = '#e8c21a'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 128) tx(c, '立入禁止', x + 64, h * 0.55, h * 0.72, '#16181a'); }],
  // ---- station
  ['st_name', 512, 176, (c, w, h) => {
    c.fillStyle = '#eceee8'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a8a6a'; c.fillRect(0, h * 0.62, w, h * 0.1);
    c.fillStyle = '#c8201c'; c.fillRect(w / 2 - 18, h * 0.62, 36, h * 0.1);
    tx(c, '霧ヶ崎', w / 2, h * 0.3, h * 0.4, '#16181a', { max: w - 40 }); tx(c, 'きりがさき', w / 2, h * 0.54, h * 0.1, '#16181a', { w: '500' });
    tx(c, 'Kirigasaki', w / 2, h * 0.82, h * 0.11, '#3a3e40', { f: EN, w: '600' });
    tx(c, '◀ 日暮坂', 16, h * 0.82, h * 0.1, '#3a3e40', { a: 'left', w: '600' }); tx(c, 'かすみ橋 ▶', w - 16, h * 0.82, h * 0.1, '#3a3e40', { a: 'right', w: '600' });
    grime(c, w, h, 41, 0.8);
  }],
  ['st_big', 512, 128, (c, w, h) => { c.fillStyle = '#1e2a30'; c.fillRect(0, 0, w, h); mark.metro()(c, h); tx(c, '霧ヶ崎駅', h + 6, h * 0.4, h * 0.44, '#e6e2d6', { a: 'left', max: w - h - 16 }); tx(c, 'KIRIGASAKI STA. — 環状線', h + 8, h * 0.78, h * 0.16, '#9aa4a8', { a: 'left', w: '600', max: w - h - 16 }); grime(c, w, h, 42, 0.8); }],
  ['st_exA', 448, 80, exitSign('A1', '駅前広場・交番', '↑')], ['st_exB', 448, 80, exitSign('A2', '南口・大通り', '↑')],
  ['st_exC', 448, 80, exitSign('B1', 'ホテル霧ヶ崎 連絡通路', '→')], ['st_exD', 448, 80, exitSign('A3', '中央市場・商店街', '↑')],
  ['st_plat1', 448, 80, platSign('1', '内回り', '日暮坂・白浜口・朝凪 方面')], ['st_plat2', 448, 80, platSign('2', '外回り', 'かすみ橋・汐見台・北大路 方面')],
  ['st_route', 512, 256, (c, w, h) => {
    c.fillStyle = '#eef0ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#1e2a30'; c.fillRect(0, 0, w, h * 0.16); tx(c, '環状線 路線図  LOOP LINE', w / 2, h * 0.085, h * 0.09, '#fff');
    const cx = w / 2, cy = h * 0.58, rx = w * 0.36, ry = h * 0.27;
    c.strokeStyle = '#2a8a6a'; c.lineWidth = 9; c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, 7); c.stroke();
    STATIONS.forEach((s, i) => { const a = (i / STATIONS.length) * PI * 2 - PI / 2, x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry, me = s === '霧ヶ崎'; c.fillStyle = me ? '#c8201c' : '#fff'; c.strokeStyle = '#16181a'; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, me ? 9 : 6, 0, 7); c.fill(); c.stroke(); tx(c, s, cx + Math.cos(a) * (rx - 44), cy + Math.sin(a) * (ry - 26), me ? 17 : 13, me ? '#c8201c' : '#16181a', { w: me ? 'bold' : '500' }); });
    tx(c, '現在地', cx, cy, 15, '#c8201c'); grime(c, w, h, 43, 0.8);
  }],
  ['st_fare', 512, 160, (c, w, h) => {
    c.fillStyle = '#f0f0ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a8a6a'; c.fillRect(0, 0, w, h * 0.2); tx(c, 'きっぷ運賃表  Fare', w / 2, h * 0.105, h * 0.12, '#fff');
    STATIONS.forEach((s, i) => { const x = 14 + (i % 6) * ((w - 28) / 6), y = h * 0.3 + Math.floor(i / 6) * h * 0.32; c.strokeStyle = '#9aa09a'; c.lineWidth = 1.5; c.strokeRect(x, y, (w - 28) / 6 - 6, h * 0.26); tx(c, s, x + ((w - 28) / 6 - 6) / 2, y + h * 0.09, h * 0.085, s === '霧ヶ崎' ? '#c8201c' : '#16181a', { max: (w - 28) / 6 - 12 }); tx(c, s === '霧ヶ崎' ? '当駅' : String(160 + ((i * 7) % 5) * 30), x + ((w - 28) / 6 - 6) / 2, y + h * 0.2, h * 0.075, '#3a3e40', { f: EN, w: '600' }); });
    grime(c, w, h, 44, 0.8);
  }],
  ['st_tvm', 128, 208, (c, w, h) => {
    c.fillStyle = '#5f6b76'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a8a6a'; c.fillRect(0, 0, w, h * 0.08); tx(c, 'きっぷ', w / 2, h * 0.045, h * 0.055, '#fff');
    c.fillStyle = '#0c1014'; c.fillRect(w * 0.12, h * 0.12, w * 0.76, h * 0.3); c.fillStyle = 'rgba(120,160,170,0.12)'; c.fillRect(w * 0.12, h * 0.12, w * 0.76, h * 0.1);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) { c.fillStyle = '#c9cdc4'; c.fillRect(w * 0.12 + i * w * 0.195, h * 0.46 + j * h * 0.075, w * 0.16, h * 0.055); }
    c.fillStyle = '#15181a'; c.fillRect(w * 0.14, h * 0.66, w * 0.3, h * 0.03); c.fillRect(w * 0.56, h * 0.64, w * 0.3, h * 0.06); c.fillRect(w * 0.18, h * 0.78, w * 0.64, h * 0.12);
    grime(c, w, h, 45, 1.4);
  }],
  ['st_kippu', 448, 72, sign('#2a8a6a', '#fff', 'きっぷうりば', 'Tickets', { g: 0.5 })],
  ['st_gate', 448, 72, sign('#1e2a30', '#fff', '改札口', 'Ticket Gates — 環状線のりば', { g: 0.5, sf: GO })],
  ['st_office', 256, 72, sign('#e8e8e0', '#1e2a30', '駅事務室', 'Station Office', { g: 0.6 })],
  ['st_staff', 256, 72, sign('#e8e8e0', '#c8201c', '関係者以外立入禁止', 'Staff Only', { g: 0.6, subc: '#3a3a3a' })],
  ['st_sub', 256, 72, sign('#e8c21a', '#16181a', '変電室 高電圧危険', 'DANGER — HIGH VOLTAGE', { g: 0.6 })],
  ['st_time', 192, 256, (c, w, h) => { c.fillStyle = '#f0f0ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#1e2a30'; c.fillRect(0, 0, w, h * 0.12); tx(c, '時刻表  霧ヶ崎', w / 2, h * 0.065, h * 0.06, '#fff'); for (let j = 0; j < 19; j++) { c.fillStyle = j % 2 ? '#e2e4dc' : '#f0f0ea'; c.fillRect(6, h * 0.14 + j * h * 0.044, w - 12, h * 0.044); tx(c, String(5 + j), 20, h * 0.163 + j * h * 0.044, h * 0.032, '#c8201c', { f: EN }); c.fillStyle = '#3a3e40'; for (let i = 0; i < 6 + ((j * 5) % 5); i++) c.fillRect(38 + i * 14, h * 0.152 + j * h * 0.044, 9, h * 0.022); } grime(c, w, h, 46, 1); }],
  ['st_notice', 192, 256, poster('#f4f0e4', '#16181a', ['お知らせ', '環状線は全線で', '運転を見合わせて', 'おります', '再開の見込みは', '立っておりません', '霧ヶ崎交通局'], { head: '#1e2a30', small: 0.068 })],
  ['st_green', 192, 72, (c, w, h) => { c.fillStyle = '#0d8a4a'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.fillRect(8, 8, h - 16, h - 16); c.fillStyle = '#0d8a4a'; c.beginPath(); c.arc(h * 0.46, h * 0.3, h * 0.09, 0, 7); c.fill(); c.fillRect(h * 0.36, h * 0.42, h * 0.22, h * 0.26); tx(c, '非常口', h + (w - h) / 2 - 4, h * 0.42, h * 0.36, '#fff'); tx(c, 'EXIT', h + (w - h) / 2 - 4, h * 0.8, h * 0.2, '#fff', { f: EN }); }],
  ['st_hyd', 96, 144, (c, w, h) => { c.fillStyle = '#b8241c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#5a100c'; c.lineWidth = 4; c.strokeRect(3, 3, w - 6, h - 6); tv(c, '消火栓', w / 2, h * 0.12, h * 0.22, '#fff'); grime(c, w, h, 47, 1.4); }],
  ['st_km', 128, 56, (c, w, h) => { c.fillStyle = '#e8e8e0'; c.fillRect(0, 0, w, h); tx(c, '12K 4', w / 2, h * 0.55, h * 0.6, '#16181a', { f: EN }); grime(c, w, h, 48, 1.6); }],
  ['st_clock', 112, 112, (c, w, h) => { c.fillStyle = '#2a2e30'; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 2, 0, 7); c.fill(); c.fillStyle = '#eceee6'; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 9, 0, 7); c.fill(); c.strokeStyle = '#16181a'; c.lineWidth = 3; for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * (w / 2 - 18), h / 2 + Math.sin(a) * (w / 2 - 18)); c.lineTo(w / 2 + Math.cos(a) * (w / 2 - 12), h / 2 + Math.sin(a) * (w / 2 - 12)); c.stroke(); } c.lineWidth = 4; c.beginPath(); c.moveTo(w / 2, h / 2); c.lineTo(w / 2 - 18, h / 2 - 14); c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(w / 2, h / 2); c.lineTo(w / 2 + 8, h / 2 - 32); c.stroke(); }],
  ['st_tact', 192, 64, (c, w, h) => { c.fillStyle = '#d8b020'; c.fillRect(0, 0, w, h); for (let i = 0; i < 3; i++) { c.fillStyle = '#b89010'; c.fillRect(i * 64, 0, 2, h); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = '#eccc48'; c.beginPath(); c.arc(i * 64 + 10 + x * 15, 9 + y * 15, 4.5, 0, 7); c.fill(); c.fillStyle = 'rgba(90,70,0,0.35)'; c.beginPath(); c.arc(i * 64 + 11 + x * 15, 10.5 + y * 15, 4.5, 0.2, 2.2); c.fill(); } } grime(c, w, h, 49, 1.5); }],
  ['st_gatetop', 64, 256, (c, w, h) => { c.fillStyle = '#b9c0bc'; c.fillRect(0, 0, w, h); c.fillStyle = '#16181a'; c.fillRect(8, 14, w - 16, 44); c.fillStyle = '#2ac86a'; c.beginPath(); c.moveTo(w / 2, 20); c.lineTo(w - 16, 44); c.lineTo(16, 44); c.fill(); c.fillStyle = '#1d4f9a'; rr(c, 10, 70, w - 20, 50, 8); c.fill(); tx(c, 'IC', w / 2, 96, 22, '#fff', { f: EN }); c.fillStyle = '#16181a'; c.fillRect(14, 136, w - 28, 8); c.fillRect(8, h - 58, w - 16, 44); c.fillStyle = '#c8201c'; c.fillRect(22, h - 40, w - 44, 8); grime(c, w, h, 50, 1); }],
  // ---- train
  ['tr_dest', 256, 64, (c, w, h) => { c.fillStyle = '#080808'; c.fillRect(0, 0, w, h); tx(c, '回 送', w / 2, h * 0.54, h * 0.7, '#ff9a20'); c.fillStyle = 'rgba(0,0,0,0.35)'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1.5); }],
  ['tr_num', 160, 48, (c, w, h) => { tx(c, 'クハ 1203', w / 2, h * 0.55, h * 0.6, '#1e2a30', { stroke: 'rgba(255,255,255,0.4)', sw: 2 }); }, 'b'],
  ['tr_line', 256, 48, (c, w, h) => { c.fillStyle = '#2a8a6a'; rr(c, 2, 4, w - 4, h - 8, 8); c.fill(); tx(c, '環状線 LOOP LINE', w / 2, h * 0.55, h * 0.5, '#fff'); }],
  ['tr_seat', 160, 64, (c, w, h) => { c.fillStyle = '#e8e4d0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c8206a'; c.lineWidth = 5; c.strokeRect(3, 3, w - 6, h - 6); tx(c, '優先席', w / 2, h * 0.42, h * 0.44, '#c8206a'); tx(c, 'Priority Seat', w / 2, h * 0.8, h * 0.2, '#3a3a3a', { f: EN, w: '600' }); }],
  ['tr_strip', 448, 56, (c, w, h) => { c.fillStyle = '#eef0ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a8a6a'; c.fillRect(10, h * 0.6, w - 20, 5); STATIONS.slice(0, 9).forEach((s, i) => { const x = 28 + i * ((w - 56) / 8); c.fillStyle = s === '霧ヶ崎' ? '#c8201c' : '#fff'; c.strokeStyle = '#16181a'; c.lineWidth = 2; c.beginPath(); c.arc(x, h * 0.64, 5, 0, 7); c.fill(); c.stroke(); tx(c, s, x, h * 0.3, h * 0.24, '#16181a', { w: '500', max: 46 }); }); }],
  // ---- ground / grime (blended)
  ['g_tomare', 192, 384, (c, w, h) => { c.fillStyle = 'rgba(226,226,214,0.82)'; c.save(); c.scale(1, 2.2); tv(c, '止まれ', w / 2, 6, w * 0.6, 'rgba(226,226,214,0.82)', { lh: 0.92 }); c.restore(); c.globalCompositeOperation = 'destination-out'; const r = mulberry32(5); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(0,0,0,${r() * 0.6})`; c.fillRect(r() * w, r() * h, 2 + r() * 10, 2 + r() * 6); } c.globalCompositeOperation = 'source-over'; }, 'b'],
  ['g_manhole', 128, 128, (c, w, h) => { c.fillStyle = '#3a3a38'; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 2, 0, 7); c.fill(); c.strokeStyle = '#5a5850'; c.lineWidth = 3; for (const k of [0.92, 0.66, 0.4]) { c.beginPath(); c.arc(w / 2, h / 2, (w / 2 - 2) * k, 0, 7); c.stroke(); } for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * 24, h / 2 + Math.sin(a) * 24); c.lineTo(w / 2 + Math.cos(a) * 56, h / 2 + Math.sin(a) * 56); c.stroke(); } tx(c, '霧', w / 2, h / 2 + 2, 28, '#6a685e', { f: MI }); }],
  ['g_grate', 160, 80, (c, w, h) => { c.fillStyle = '#2c2c2a'; c.fillRect(0, 0, w, h); c.fillStyle = '#0a0a0a'; for (let x = 8; x < w - 8; x += 12) c.fillRect(x, 8, 6, h - 16); c.strokeStyle = '#55534c'; c.lineWidth = 4; c.strokeRect(2, 2, w - 4, h - 4); }],
  ['g_crack', 256, 256, (c, w, h) => { const r = mulberry32(77); c.strokeStyle = 'rgba(12,12,12,0.8)'; for (let k = 0; k < 5; k++) { let x = r() * w, y = r() * h, a = r() * 7; c.lineWidth = 1 + r() * 2.4; c.beginPath(); c.moveTo(x, y); for (let i = 0; i < 16; i++) { a += (r() - 0.5) * 1.1; x += Math.cos(a) * 14; y += Math.sin(a) * 14; c.lineTo(x, y); } c.stroke(); } }, 'b'],
  ['g_stain', 192, 192, (c, w, h) => { const r = mulberry32(81); for (let i = 0; i < 9; i++) { const x = w * (0.3 + r() * 0.4), y = h * (0.3 + r() * 0.4), rad = w * (0.12 + r() * 0.2); const g = c.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, 'rgba(14,12,10,0.5)'); g.addColorStop(1, 'rgba(14,12,10,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); } }, 'b'],
  ['g_rust', 96, 256, (c, w, h) => { const r = mulberry32(83); for (let i = 0; i < 7; i++) { const x = w * (0.15 + r() * 0.7), ww = 4 + r() * 14, len = h * (0.4 + r() * 0.6); const g = c.createLinearGradient(0, 0, 0, len); g.addColorStop(0, `rgba(${60 + r() * 50},${36 + r() * 20},16,0.55)`); g.addColorStop(1, 'rgba(60,40,20,0)'); c.fillStyle = g; c.fillRect(x, 0, ww, len); } }, 'b'],
  ['g_moss', 256, 96, (c, w, h) => { const r = mulberry32(85); for (let i = 0; i < 90; i++) { const x = r() * w, y = h - r() * r() * h; c.fillStyle = `rgba(${30 + r() * 30},${50 + r() * 40},${20 + r() * 20},${0.25 + r() * 0.35})`; c.beginPath(); c.arc(x, y, 3 + r() * 9, 0, 7); c.fill(); } }, 'b'],
  ['g_litter', 192, 192, (c, w, h) => { const r = mulberry32(87); for (let i = 0; i < 16; i++) { c.save(); c.translate(r() * w, r() * h); c.rotate(r() * 7); c.fillStyle = ['rgba(220,214,196,0.85)', 'rgba(170,150,110,0.85)', 'rgba(120,70,40,0.8)', 'rgba(200,200,205,0.8)'][Math.floor(r() * 4)]; c.fillRect(-6 - r() * 8, -4 - r() * 5, 12 + r() * 16, 8 + r() * 10); c.restore(); } }, 'b'],
  ['g_bike', 256, 80, (c, w, h) => { tx(c, '駐輪場', w / 2, h * 0.55, h * 0.72, 'rgba(226,226,214,0.8)'); }, 'b'],
  ['g_graf1', 256, 128, (c, w, h) => { c.lineCap = 'round'; c.strokeStyle = 'rgba(30,30,34,0.75)'; c.lineWidth = 7; c.beginPath(); c.moveTo(20, 90); c.bezierCurveTo(60, 10, 90, 120, 130, 40); c.bezierCurveTo(160, -10, 190, 110, 236, 50); c.stroke(); c.strokeStyle = 'rgba(190,40,40,0.7)'; c.lineWidth = 5; c.beginPath(); c.moveTo(30, 110); c.lineTo(226, 104); c.stroke(); }, 'b'],
  ['g_graf2', 256, 128, (c, w, h) => { tx(c, '出口ナシ', w / 2, h * 0.5, h * 0.42, 'rgba(200,36,30,0.78)', { f: MI }); c.strokeStyle = 'rgba(200,36,30,0.6)'; c.lineWidth = 4; c.beginPath(); c.moveTo(20, h - 22); c.lineTo(w - 30, h - 16); c.stroke(); }, 'b'],
  ['g_teikyu', 128, 96, (c, w, h) => { c.fillStyle = '#eee8d6'; c.fillRect(6, 6, w - 12, h - 12); tx(c, '本日休業', w / 2, h * 0.4, h * 0.24, '#16181a', { f: MI }); tx(c, '当分の間', w / 2, h * 0.7, h * 0.16, '#8a2a20', { f: MI }); }],
  ['g_tatami', 256, 128, (c, w, h) => {   // rush matting gone grey and brown with age; stains are laid on top, never in the pattern itself
    c.fillStyle = '#8f8a70'; c.fillRect(0, 0, w, h); const r = mulberry32(91);
    for (let y = 0; y < h; y += 1) { const k = r(); c.fillStyle = `rgba(${96 + k * 62},${91 + k * 58},${68 + k * 46},0.45)`; c.fillRect(0, y, w, 1); }
    for (let x = 0; x < w; x += 4) { c.fillStyle = `rgba(50,44,30,${0.04 + r() * 0.07})`; c.fillRect(x, 0, 1, h); }
    for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '60,50,34' : '178,170,142'},0.16)`; c.fillRect(r() * w, r() * h, 8 + r() * 40, 1); }
    const e = c.createLinearGradient(0, 0, 0, h); e.addColorStop(0, 'rgba(40,34,24,0.35)'); e.addColorStop(0.16, 'rgba(40,34,24,0)'); e.addColorStop(0.84, 'rgba(40,34,24,0)'); e.addColorStop(1, 'rgba(40,34,24,0.35)'); c.fillStyle = e; c.fillRect(0, 0, w, h);
    c.fillStyle = '#24291f'; c.fillRect(0, 0, w, 5); c.fillRect(0, h - 5, w, 5); c.fillStyle = 'rgba(20,18,12,0.5)'; c.fillRect(0, 0, 1, h); c.fillRect(w - 1, 0, 1, h);
  }],
  ['g_arrow', 96, 256, (c, w, h) => { c.fillStyle = 'rgba(226,226,214,0.8)'; c.beginPath(); c.moveTo(w / 2, 6); c.lineTo(w - 8, h * 0.4); c.lineTo(w * 0.62, h * 0.4); c.lineTo(w * 0.62, h - 6); c.lineTo(w * 0.38, h - 6); c.lineTo(w * 0.38, h * 0.4); c.lineTo(8, h * 0.4); c.fill(); }, 'b'],
  ['g_lantern', 80, 112, (c, w, h) => { c.fillStyle = '#c0261c'; c.beginPath(); c.ellipse(w / 2, h / 2, w * 0.44, h * 0.4, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(80,10,6,0.45)'; c.lineWidth = 2; for (let i = 1; i < 6; i++) { c.beginPath(); c.ellipse(w / 2, h / 2, w * 0.44, h * 0.4 * Math.abs(1 - i / 3), 0, 0, 7); c.stroke(); } c.fillStyle = '#16181a'; c.fillRect(w * 0.28, 2, w * 0.44, h * 0.1); c.fillRect(w * 0.28, h * 0.9 - 2, w * 0.44, h * 0.1); tv(c, '酒', w / 2, h * 0.3, h * 0.36, '#16181a', { f: MI }); }],
  ['g_laundry', 256, 128, (c, w, h) => { const cols = ['#d8d4c8', '#8a9ab0', '#c8b890', '#b05a4a', '#e8e4dc', '#6a7a6a']; const r = mulberry32(93); let x = 6; for (let i = 0; i < 6; i++) { const ww = 26 + r() * 22, hh = h * (0.5 + r() * 0.45); c.fillStyle = cols[i]; if (i % 3 === 1) { c.beginPath(); c.moveTo(x, 8); c.lineTo(x + ww, 8); c.lineTo(x + ww * 1.15, hh * 0.5); c.lineTo(x + ww * 0.85, hh * 0.55); c.lineTo(x + ww * 0.85, hh); c.lineTo(x + ww * 0.15, hh); c.lineTo(x + ww * 0.15, hh * 0.55); c.lineTo(x - ww * 0.15, hh * 0.5); c.fill(); } else c.fillRect(x, 8, ww, hh); c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(x + ww * 0.45, 8, 3, hh); x += ww + 12; } c.fillStyle = '#9a9a92'; c.fillRect(0, 2, w, 7); }],
];

// ------------------------------------------------------------ atlas (built once)
const ATLAS = 2048;
let _atlas = null;
function atlas() {
  if (_atlas) return _atlas;
  const uv = {};
  // shelf packing; if the list outgrows the sheet every decal is scaled down a little rather than dropped
  const list = [...DECALS].sort((a, b) => b[2] - a[2]);
  const layout = (S) => {
    const out = []; let x = 2, y = 2, rowH = 0;
    for (const [name, w0, h0, draw, layer] of list) {
      const w = Math.round(w0 * S), h = Math.round(h0 * S);
      if (x + w + 2 > ATLAS) { x = 2; y += rowH + 4; rowH = 0; }
      if (y + h + 2 > ATLAS) return null;
      out.push([name, x, y, w, h, w0, h0, draw, layer]);
      x += w + 4; rowH = Math.max(rowH, h);
    }
    return out;
  };
  let S = 1, cells = layout(1);
  while (!cells && S > 0.5) { S -= 0.03; cells = layout(S); }
  if (!cells) { console.warn('[metro] decal atlas overflow'); cells = []; }
  const tex = canvasTexture(ATLAS, (c) => {
    for (const [name, x, y, w, h, w0, h0, draw, layer] of cells) {
      c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); c.scale(w / w0, h / h0);
      try { draw(c, w0, h0); } catch (e) { console.warn('[metro] decal', name, e); }
      c.restore();
      uv[name] = { u0: (x + 0.5) / ATLAS, v0: 1 - (y + h - 0.5) / ATLAS, u1: (x + w - 0.5) / ATLAS, v1: 1 - (y + 0.5) / ATLAS, asp: w0 / h0, layer: layer || 'o' };
    }
  });
  if (S < 1) console.info('[metro] decal atlas scale', S.toFixed(2));
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  _atlas = {
    tex, uv,
    cut: new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, roughness: 0.75, metalness: 0.05, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    blend: new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.9, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    glow: new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, vertexColors: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
  };
  return _atlas;
}

// ------------------------------------------------------------ surface materials (built once)
function surf(base, overlay, set, { tiles = 2, filter = 'none', rough = 0.9, metal = 0, tint = 1, normal = 1, detail, bare = false } = {}) {   // bare: the photo has its own boards / ribs, the drawn ones are for low quality
  const tex = canvasTexture(512, (c, W, H) => {
    c.fillStyle = base; c.fillRect(0, 0, W, H);
    const r = mulberry32(base.length * 91 + W);
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.05})`; c.fillRect(r() * W, r() * H, 1 + r() * 4, 1 + r() * 4); }
    overlay(c, W, H);
  });
  const mat = new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: rough, metalness: metal });
  if (set) {
    registerSurface(mat, set, {
      tint, normal, detail: detail ?? tiles, metal,
      compose: (img) => {
        const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S;
        const g = cv.getContext('2d'), u = S / tiles;
        g.filter = filter;
        for (let y = 0; y < tiles; y++) for (let x = 0; x < tiles; x++) g.drawImage(img, x * u, y * u, u, u);
        g.filter = 'none';
        if (!bare) overlay(g, S, S);
        return cv;
      },
    });
  }
  return mat;
}
const OV = {
  plaster(c, W, H) {
    const r = mulberry32(11);
    for (let i = 0; i < 26; i++) { const x = r() * W, len = H * (0.15 + r() * 0.6), y = r() * H; const g = c.createLinearGradient(0, y, 0, y + len); g.addColorStop(0, `rgba(50,44,34,${0.05 + r() * 0.14})`); g.addColorStop(1, 'rgba(50,44,34,0)'); c.fillStyle = g; c.fillRect(x, y, W * (0.004 + r() * 0.02), len); }
    for (let i = 0; i < 9; i++) { const x = r() * W, y = r() * H, rad = W * (0.03 + r() * 0.1); const g = c.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, `rgba(${r() < 0.5 ? '70,62,48' : '236,232,220'},0.16)`); g.addColorStop(1, 'rgba(70,62,48,0)'); c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    c.strokeStyle = 'rgba(30,28,24,0.3)'; c.lineWidth = W / 512;
    for (let k = 0; k < 4; k++) { let x = r() * W, y = r() * H, a = r() * 7; c.beginPath(); c.moveTo(x, y); for (let i = 0; i < 10; i++) { a += (r() - 0.5) * 1.2; x += Math.cos(a) * W * 0.03; y += Math.sin(a) * W * 0.03; c.lineTo(x, y); } c.stroke(); }
  },
  siding(c, W, H) {
    const r = mulberry32(12), n = 20, bh = H / n;
    for (let i = 0; i < n; i++) {
      c.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,240,210'},${r() * 0.13})`; c.fillRect(0, i * bh, W, bh);
      const g = c.createLinearGradient(0, i * bh, 0, (i + 1) * bh); g.addColorStop(0, 'rgba(0,0,0,0.5)'); g.addColorStop(0.14, 'rgba(0,0,0,0.05)'); g.addColorStop(0.9, 'rgba(255,255,255,0.05)'); g.addColorStop(1, 'rgba(255,255,255,0.14)');
      c.fillStyle = g; c.fillRect(0, i * bh, W, bh);
      for (let k = 0; k < 2; k++) { c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(r() * W, i * bh, W / 400, bh); }
    }
    for (let i = 0; i < 16; i++) { c.fillStyle = `rgba(30,24,16,${r() * 0.12})`; c.fillRect(r() * W, r() * H, W * (0.01 + r() * 0.03), H * (0.1 + r() * 0.4)); }
  },
  corr(c, W, H) {
    const r = mulberry32(13), n = 32, bw = W / n;
    for (let i = 0; i < n; i++) { const g = c.createLinearGradient(i * bw, 0, (i + 1) * bw, 0); g.addColorStop(0, 'rgba(0,0,0,0.34)'); g.addColorStop(0.5, 'rgba(255,255,255,0.16)'); g.addColorStop(1, 'rgba(0,0,0,0.34)'); c.fillStyle = g; c.fillRect(i * bw, 0, bw, H); }
    for (let i = 0; i < 34; i++) { const x = r() * W, y = r() * H, rad = W * (0.01 + r() * 0.06); const g = c.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, `rgba(${100 + r() * 40},${50 + r() * 20},20,${0.25 + r() * 0.3})`); g.addColorStop(1, 'rgba(110,60,24,0)'); c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2.6); }
    for (let j = 1; j < 2; j++) { c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(0, (j * H) / 2, W, H / 256); }
  },
  shutter(c, W, H) {
    const r = mulberry32(14), n = 40, bh = H / n;
    for (let i = 0; i < n; i++) { const g = c.createLinearGradient(0, i * bh, 0, (i + 1) * bh); g.addColorStop(0, 'rgba(255,255,255,0.2)'); g.addColorStop(0.55, 'rgba(0,0,0,0.04)'); g.addColorStop(1, 'rgba(0,0,0,0.5)'); c.fillStyle = g; c.fillRect(0, i * bh, W, bh); }
    for (let i = 0; i < 22; i++) { const x = r() * W, len = H * (0.1 + r() * 0.5), y = r() * H; const g = c.createLinearGradient(0, y, 0, y + len); g.addColorStop(0, `rgba(96,54,22,${0.15 + r() * 0.25})`); g.addColorStop(1, 'rgba(96,54,22,0)'); c.fillStyle = g; c.fillRect(x, y, W * (0.004 + r() * 0.016), len); }
  },
  pave(c, W, H) {
    const r = mulberry32(15), n = 8, s = W / n;
    { const d = c.getImageData(0, 0, W, H), D = d.data, X = new Float32Array(W), Y = new Float32Array(H); let m = 0; for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { X[x] += D[i]; Y[y] += D[i]; m += D[i]; } m /= W * H; const soft = (A, k) => A.map((_, i) => { let q = 0; for (let j = -6; j <= 6; j++) q += A[(i + j + A.length) % A.length]; return m / Math.max(1, q / 13 / k); }), kx = soft(X, H), ky = soft(Y, W); for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { const k = kx[x] * ky[y]; D[i] *= k; D[i + 1] *= k; D[i + 2] *= k; } c.putImageData(d, 0, 0); }      // the photo is lighter along one side: laid out over a lane that made long stripes
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,250,235'},${r() * 0.12})`; c.fillRect(i * s, j * s, s, s); }
    c.strokeStyle = 'rgba(30,30,26,0.55)'; c.lineWidth = W / 220;
    for (let i = 0; i <= n; i++) { c.beginPath(); c.moveTo(i * s, 0); c.lineTo(i * s, H); c.stroke(); c.beginPath(); c.moveTo(0, i * s); c.lineTo(W, i * s); c.stroke(); }
    for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(40,60,30,${r() * 0.3})`; const k = Math.floor(r() * n) * s; if (r() < 0.5) c.fillRect(r() * W, k - W / 200, W * (0.02 + r() * 0.05), W / 100); else c.fillRect(k - W / 200, r() * H, W / 100, W * (0.02 + r() * 0.05)); }
    for (let i = 0; i < 8; i++) { const x = r() * W, y = r() * H, rad = W * (0.04 + r() * 0.1); for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) { const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad); g.addColorStop(0, 'rgba(20,18,14,0.16)'); g.addColorStop(1, 'rgba(20,18,14,0)'); c.fillStyle = g; c.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2); } }
  },
  tunnel(c, W, H) {      // board-marked concrete with seepage
    const r = mulberry32(16);
    for (let i = 0; i < 8; i++) { c.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.07})`; c.fillRect(0, (i * H) / 8, W, H / 8); c.fillStyle = 'rgba(0,0,0,0.32)'; c.fillRect(0, (i * H) / 8, W, H / 200); }
    for (let i = 0; i < 30; i++) { const x = r() * W, len = H * (0.2 + r() * 0.8), y = r() * H * 0.5; const g = c.createLinearGradient(0, y, 0, y + len); g.addColorStop(0, `rgba(${r() < 0.4 ? '70,46,22' : '14,18,16'},${0.16 + r() * 0.3})`); g.addColorStop(1, 'rgba(14,18,16,0)'); c.fillStyle = g; c.fillRect(x, y, W * (0.006 + r() * 0.03), len); }
    for (let i = 0; i < 12; i++) { const x = r() * W, y = r() * H, rad = W * (0.03 + r() * 0.08); const g = c.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, 'rgba(220,220,205,0.12)'); g.addColorStop(1, 'rgba(220,220,205,0)'); c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  },
};

let _mats = null;
function kitMats(w) {
  if (_mats) return _mats;
  const kawara = canvasTexture(256, (c, W, H) => {
    c.fillStyle = '#5a5f62'; c.fillRect(0, 0, W, H);
    const r = mulberry32(17), nx = 8, ny = 6, sx = W / nx, sy = H / ny;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const g = c.createLinearGradient(i * sx, 0, (i + 1) * sx, 0); g.addColorStop(0, 'rgba(0,0,0,0.5)'); g.addColorStop(0.3, 'rgba(255,255,255,0.16)'); g.addColorStop(0.75, 'rgba(0,0,0,0.06)'); g.addColorStop(1, 'rgba(0,0,0,0.45)');
      c.fillStyle = g; c.fillRect(i * sx, j * sy, sx, sy);
      c.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '200,210,215'},${r() * 0.14})`; c.fillRect(i * sx, j * sy, sx, sy);
      c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(i * sx, (j + 1) * sy - 3, sx, 3); c.fillStyle = 'rgba(255,255,255,0.1)'; c.fillRect(i * sx, j * sy, sx, 2);
    }
    for (let i = 0; i < 14; i++) { c.fillStyle = `rgba(60,70,40,${r() * 0.25})`; c.beginPath(); c.arc(r() * W, r() * H, 4 + r() * 16, 0, 7); c.fill(); }
  });
  const inst = (o = {}) => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, metalness: 0.15, ...o });
  const worn = canvasTexture(1024, (c, W, H) => {   // road paint: scuffed through to the stones, cracks, tyre tracks
    const r = mulberry32(77); c.clearRect(0, 0, W, H); c.fillStyle = '#e9e7de'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 150; i++) {   // road film: soft, without an outline
      const x = r() * W, y = r() * H, R0 = 40 + r() * 150, k = 0.03 + r() * 0.09;
      for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) { if (x + ox + R0 < 0 || x + ox - R0 > W || y + oy + R0 < 0 || y + oy - R0 > H) continue; const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, R0); g.addColorStop(0, `rgba(70,66,58,${k})`); g.addColorStop(0.5, `rgba(70,66,58,${k * 0.45})`); g.addColorStop(1, 'rgba(70,66,58,0)'); c.fillStyle = g; c.fillRect(x + ox - R0, y + oy - R0, R0 * 2, R0 * 2); }
    }
    c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.strokeStyle = '#000';
    // worn thin by tyres: fine grain where the stones stand proud, thicker in soft patches, never cut out in one piece
    const at = (x, y, w, h) => { for (const ox of [0, -W]) for (const oy of [0, -H]) if (x + ox + w > 0 && y + oy + h > 0) c.fillRect(x + ox, y + oy, w, h); };
    for (let i = 0; i < 26000; i++) { c.globalAlpha = 0.10 + 0.35 * r(); const q = 0.8 + r() * 1.6; at(r() * W, r() * H, q, q); }
    for (let i = 0; i < 46; i++) { const x = r() * W, y = r() * H, R0 = 40 + r() * 110, k = 0.25 + r() * 0.45; for (let n = 0; n < R0 * 9; n++) { const a = r() * 6.283, d = Math.sqrt(-2 * Math.log(1 - r() * 0.98)) * R0 * 0.42; c.globalAlpha = k * (0.4 + 0.6 * r()); const q = 1 + r() * 2.2; at((x + Math.cos(a) * d + W) % W, (y + Math.sin(a) * d * 0.7 + H) % H, q, q); } }
    for (let i = 0; i < 7; i++) { let x = r() * W, y = r() * H, a = r() * 6.3; c.globalAlpha = 0.55; c.lineWidth = 1 + r() * 0.8; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 40; k++) { a += (r() - 0.5) * 0.7; x += Math.cos(a) * 11; y += Math.sin(a) * 11; c.lineTo(x, y); } c.stroke(); }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  });
  _mats = {
    line: new THREE.MeshStandardMaterial({ map: worn, vertexColors: true, roughness: 0.75, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    plaster: surf('#cfcabd', OV.plaster, 'plaster', { filter: 'grayscale(0.85) brightness(1.18)', tint: 1.0, normal: 0.8 }),
    siding: surf('#b0a590', OV.siding, 'plank_siding', { filter: 'brightness(2.1) contrast(0.9)', tint: 1.0, normal: 1.0, bare: true }),
    corr: surf('#b4b8b4', OV.corr, 'metal', { filter: 'grayscale(0.6) brightness(1.9)', rough: 0.7, metal: 0.2, tint: 1.2, normal: 1.0, bare: true }),
    shutter: surf('#b6bab4', OV.shutter, 'metal', { filter: 'grayscale(0.4) brightness(1.3)', rough: 0.65, metal: 0.3, tint: 1.3, normal: 0.4 }),
    pave: surf('#a9a59a', OV.pave, 'concrete', { filter: 'grayscale(0.5) brightness(1.15)', tint: 1.0, tiles: 2 }),
    tunnel: surf('#8a8a84', OV.tunnel, 'concrete_dark', { filter: 'brightness(1.5)', tint: 1.0 }),
    kawara: new THREE.MeshStandardMaterial({ map: kawara, vertexColors: true, roughness: 0.50, metalness: 0 }),   // see below
    glass: new THREE.MeshStandardMaterial({ color: '#1e2a2e', roughness: 0.08, metalness: 0.6, transparent: true, opacity: 0.42, depthWrite: false }),
    puddle: new THREE.MeshStandardMaterial({ color: '#1a1e1f', roughness: 0.05, metalness: 0.35, vertexColors: true, transparent: true, opacity: 0.66, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    wire: new THREE.LineBasicMaterial({ color: '#0e0e10' }),
    cyl: inst(), cone: inst({ roughness: 0.8 }), bike: inst({ metalness: 0.5, roughness: 0.5 }),
    blob: inst({ roughness: 1, metalness: 0, flatShading: true }),
    box: inst({ roughness: 0.95, metalness: 0, map: w.M.concreteDark.map }),
    slope: new THREE.MeshStandardMaterial({ map: w.M.concrete.map, vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }),
  };
  registerSurface(_mats.kawara, 'kawara', { uvm: 1.3, normal: 1, compose: (img) => { const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const g = cv.getContext('2d'); g.filter = 'grayscale(0.72) brightness(2.3)'; g.drawImage(img, 0, 0, 1024, 1024); return cv; } });
  for (const [m, kind] of [['plaster', 'wall'], ['siding', 'wall'], ['corr', 'sheet'], ['shutter', 'sheet'], ['pave', 'floor'], ['tunnel', 'wall'], ['kawara', 'paint'], ['slope', 'asphalt']]) weatherSurface(_mats[m], kind);
  return _mats;
}

function bikeGeometry() {
  const parts = [];
  const add = (g, x, y, z, rz = 0, rx = 0) => { g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z); parts.push(g); };
  for (const x of [-0.52, 0.52]) add(new THREE.TorusGeometry(0.32, 0.022, 4, 10), x, 0.34, 0);
  add(new THREE.BoxGeometry(0.62, 0.035, 0.035), -0.02, 0.62, 0, 0.12);          // top tube
  add(new THREE.BoxGeometry(0.66, 0.035, 0.035), 0.06, 0.48, 0, -0.62);          // down tube
  add(new THREE.BoxGeometry(0.035, 0.6, 0.035), -0.3, 0.62, 0, 0.3);             // seat tube
  add(new THREE.BoxGeometry(0.5, 0.03, 0.03), -0.42, 0.42, 0, -0.5);             // stay
  add(new THREE.BoxGeometry(0.035, 0.66, 0.035), 0.42, 0.62, 0, 0.32);           // fork
  add(new THREE.BoxGeometry(0.04, 0.04, 0.52), 0.3, 0.96, 0);                    // handlebar
  add(new THREE.BoxGeometry(0.26, 0.05, 0.14), -0.4, 0.92, 0);                   // saddle
  add(new THREE.BoxGeometry(0.3, 0.2, 0.34), 0.56, 0.86, 0);                     // basket
  add(new THREE.BoxGeometry(0.4, 0.02, 0.14), -0.56, 0.7, 0);                    // rack
  return mergeGeometries(parts.map((g) => g.toNonIndexed ? g.toNonIndexed() : g));
}

const FACES = {   // normal, viewer's right, up
  n: [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], s: [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
  e: [[1, 0, 0], [0, 0, -1], [0, 1, 0]], w: [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  u: [[0, 1, 0], [1, 0, 0], [0, 0, -1]], d: [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
};
const _c = new THREE.Color();

/** Per-build collector for the merged / instanced helper meshes. Call finish() once the layout is done. */
export class MetroKit {
  constructor(w) {
    this.w = w;
    this.A = atlas();
    this.M = kitMats(w);
    Object.assign(w.M, { mplaster: this.M.plaster, msiding: this.M.siding, mcorr: this.M.corr, mshutter: this.M.shutter, mpave: this.M.pave, mtunnel: this.M.tunnel, mline: this.M.line });
    this.q = { o: [], b: [], g: [] };          // decal quads per layer: flat arrays [pos(12) uv(8) nrm(3) col(3)]
    this.gl = []; this.pd = []; this.pa = []; this.rf = { p: [], n: [], u: [], c: [] }; this.sp = { p: [], n: [], u: [], c: [] }; this.ge = { p: [], n: [], u: [], c: [] }; this.wr = [];
    this.cables = w.props.on ? new Wires(w) : null;
    this.in = { cyl: [], cone: [], bike: [], blob: [], box: [] };
  }

  has(name) { return !!this.A.uv[name]; }

  /**
   * Decal quad centred at (x, y, z) on a surface facing `face` ('n' −z, 's' +z, 'e' +x, 'w' −x, 'u' up, 'd' down).
   * w = width in metres (height from the decal's aspect unless h is given). o: { rot (rad, 'u'/'d' only), glow 0..1, tint '#hex', off }
   */
  dec(name, x, y, z, face, wd, h, o = {}) {
    const d = this.A.uv[name];
    if (!d || this.w._ghost) return;   // _ghost: a Blender model is drawn instead (World.look)
    const hh = (h ?? wd / d.asp) / 2, hw = wd / 2;
    let [n, r, u] = FACES[face];
    if (o.rot && (face === 'u' || face === 'd')) {   // turn about +y
      const cs = Math.cos(o.rot), sn = Math.sin(o.rot), ry = (v) => [v[0] * cs + v[2] * sn, 0, -v[0] * sn + v[2] * cs];
      r = ry(r); u = ry(u);
    }
    const off = o.off ?? 0.012;
    const cx = x + n[0] * off, cy = y + n[1] * off, cz = z + n[2] * off;
    const P = (a, b) => [cx + r[0] * a * hw + u[0] * b * hh, cy + r[1] * a * hw + u[1] * b * hh, cz + r[2] * a * hw + u[2] * b * hh];
    const layer = o.glow ? 'g' : d.layer;
    _c.set(o.tint || '#ffffff'); if (o.glow) _c.multiplyScalar(o.glow);
    this.q[layer].push({ p: [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], uv: d, n, c: [_c.r, _c.g, _c.b] });
  }
  /** Same decal on both faces of a thin panel (axis 'x': faces n/s at z ± t/2; axis 'z': faces e/w). */
  dec2(name, x, y, z, axis, wd, h, t = 0.06, o = {}) {
    if (axis === 'x') { this.dec(name, x, y, z + t / 2, 's', wd, h, o); this.dec(name, x, y, z - t / 2, 'n', wd, h, o); } else { this.dec(name, x + t / 2, y, z, 'e', wd, h, o); this.dec(name, x - t / 2, y, z, 'w', wd, h, o); }
  }

  glass(x0, y0, z0, x1, y1, z1) { if (!this.w._ghost) this.gl.push([x0, y0, z0, x1, y1, z1]); }
  /** Irregular puddle on a floor at height y. */
  puddle(x, y, z, rx, rz = rx, seed = 1) {
    const r = mulberry32(Math.round(x * 31 + z * 17 + seed)), n = 9, K0 = [];
    for (let i = 0; i < n; i++) K0.push(0.6 + r() * 0.45);
    if (this.w._ghost) return;
    // smooth outline, thinning out over the last fifth
    const N = 40, ring = (i, f) => { const t = (i % N) / N, u = t * n, j = Math.floor(u), q = u - j, s = q * q * (3 - 2 * q), k = (K0[j % n] * (1 - s) + K0[(j + 1) % n] * s + 0.045 * Math.sin(t * 44 + K0[0] * 20)) * f; return [x + Math.cos(t * PI * 2) * rx * k, z + Math.sin(t * PI * 2) * rz * k]; };
    const v = (p, a) => { this.pd.push(p[0], y + 0.006, p[1]); this.pa.push(1, 1, 1, a); }, C = [x, z];
    for (let i = 0; i < N; i++) { const a = ring(i, 0.8), b = ring(i + 1, 0.8), c = ring(i, 1.06), d = ring(i + 1, 1.06); v(C, 1); v(b, 0.92); v(a, 0.92); v(a, 0.92); v(b, 0.92); v(d, 0); v(a, 0.92); v(d, 0); v(c, 0); }
  }
  /** Instanced prop. kind: cyl (unit Ø1 × h1, y from base) | cone | blob | box | bike. */
  inst(kind, x, y, z, sx, sy, sz, color = '#888888', ry = 0, rx = 0, rz = 0) { if (!this.w._ghost) this.in[kind].push([x, y, z, sx, sy, sz, color, rx, ry, rz]); if (kind === 'cyl' && !rx && !rz && sx >= 0.1 && sx < 1.2 && sy >= 0.3) this.w.note([x, y, z], [x, y + sy, z], sx / 2); }
  /** Sagging wire between two points. */
  wire(ax, ay, az, bx, by, bz, sag = 0.5) {
    if (this.w._ghost) return; if (this.cables) { this.cables.add([ax, ay, az], [bx, by, bz], sag, 0.014, '#17181a'); return; }
    const n = 6; let px = ax, py = ay, pz = az;
    for (let i = 1; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = ay + (by - ay) * t - sag * 4 * t * (1 - t); this.wr.push(px, py, pz, x, y, z); px = x; py = y; pz = z; }
  }

  _tri(a, b, c, col, uva, uvb, uvc, R = this.rf) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    R.p.push(...a, ...b, ...c); R.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz); R.u.push(...uva, ...uvb, ...uvc); R.c.push(...col, ...col, ...col);
  }
  _quad(a, b, c, d, col, uw, uh, R = this.rf) { this._tri(a, b, c, col, [0, 0], [uw, 0], [uw, uh], R); this._tri(a, c, d, col, [0, 0], [uw, uh], [0, uh], R); }
  /** Free concrete quad (ramps, rubble slopes): corners counter-clockwise seen from the visible side. Visual only. */
  slope(a, b, c, d, color = '#8a8880') {
    _c.set(color); const col = [_c.r, _c.g, _c.b];
    const uw = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 3, uh = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]) / 3;
    this._quad(a, b, c, d, col, uw, uh, this.sp);
  }
  /** Gable end a → b with its top at t: weatherboards, a barge board along each slope. o: which way is out. */
  _end(a, b, t, o) {
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]), h = t[1] - a[1], k = 0.34 + 0.10 * this.w.hash(a[0], a[2], 6), col = [k, k * 0.86, k * 0.70], R = this.ge;
    this._tri(a, b, t, col, [0, 0], [L * 0.5, 0], [L * 0.25, h * 0.5], R);
    const m = (p, e, d = 0) => [p[0] + o[0] * e, p[1] + d, p[2] + o[2] * e], dk = [0.17, 0.145, 0.12];
    for (const [p, q] of [[a, t], [t, b]]) { this._quad(m(p, 1, -0.22), m(q, 1, -0.22), m(q, 1, 0.03), m(p, 1, 0.03), dk, 2, 0.12, R); this._quad(m(p, 0, -0.22), m(q, 0, -0.22), m(q, 1, -0.22), m(p, 1, -0.22), dk, 2, 0.02, R); }
  }
  /** Tiled gable roof over a footprint (already including the overhang). axis = direction of the ridge. Visual only. */
  gable(x0, z0, x1, z1, y, rise, axis = 'x', color = '#8a8f92', endColor = '#3a342c') {
    _c.set(color); const col = [_c.r, _c.g, _c.b]; _c.set(endColor); const ec = [_c.r, _c.g, _c.b];
    const T = 1.3;
    if (axis === 'x') {
      const zm = (z0 + z1) / 2, sl = Math.hypot(zm - z0, rise), L = x1 - x0;
      this._quad([x0, y, z1], [x1, y, z1], [x1, y + rise, zm], [x0, y + rise, zm], col, L / T, sl / T);
      this._quad([x1, y, z0], [x0, y, z0], [x0, y + rise, zm], [x1, y + rise, zm], col, L / T, sl / T);
      this._end([x0, y, z0], [x0, y, z1], [x0, y + rise, zm], [-0.03, 0, 0]); this._end([x1, y, z1], [x1, y, z0], [x1, y + rise, zm], [0.03, 0, 0]);
      this._quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], ec, 0.01, 0.01);   // soffit
      this.w.B(x0 - 0.05, y + rise - 0.1, zm - 0.18, x1 + 0.05, y + rise + 0.16, zm + 0.18, 'concreteDark', { noNav: true, color: '#5a5f62' });   // ridge
    } else {
      const xm = (x0 + x1) / 2, sl = Math.hypot(xm - x0, rise), L = z1 - z0;
      this._quad([x0, y, z0], [x0, y, z1], [xm, y + rise, z1], [xm, y + rise, z0], col, L / T, sl / T);
      this._quad([x1, y, z1], [x1, y, z0], [xm, y + rise, z0], [xm, y + rise, z1], col, L / T, sl / T);
      this._end([x1, y, z0], [x0, y, z0], [xm, y + rise, z0], [0, 0, -0.03]); this._end([x0, y, z1], [x1, y, z1], [xm, y + rise, z1], [0, 0, 0.03]);
      this._quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], ec, 0.01, 0.01);
      this.w.B(xm - 0.18, y + rise - 0.1, z0 - 0.05, xm + 0.18, y + rise + 0.16, z1 + 0.05, 'concreteDark', { noNav: true, color: '#5a5f62' });
    }
  }
  /** Single tiled slope (lean-to / pent roof): low edge at `side` of the footprint. Visual only. */
  pent(x0, z0, x1, z1, yLow, yHigh, side = 's', color = '#8a8f92') {
    _c.set(color); const col = [_c.r, _c.g, _c.b], T = 1.3;
    const a = { s: [[x0, yLow, z1], [x1, yLow, z1], [x1, yHigh, z0], [x0, yHigh, z0]], n: [[x1, yLow, z0], [x0, yLow, z0], [x0, yHigh, z1], [x1, yHigh, z1]], e: [[x1, yLow, z0], [x1, yLow, z1], [x0, yHigh, z1], [x0, yHigh, z0]], w: [[x0, yLow, z1], [x0, yLow, z0], [x1, yHigh, z0], [x1, yHigh, z1]] }[side];
    const L = side === 's' || side === 'n' ? x1 - x0 : z1 - z0, D = side === 's' || side === 'n' ? z1 - z0 : x1 - x0;
    this._quad(a[0], a[1], a[2], a[3], col, L / T, Math.hypot(D, yHigh - yLow) / T);
    this._quad(a[1], a[0], a[3], a[2], [col[0] * 0.5, col[1] * 0.5, col[2] * 0.5], 0.01, 0.01);
  }

  finish() {
    this.cables?.build(3);
    const w = this.w, add = (m, shadow = false) => { m.castShadow = shadow; m.receiveShadow = true; w.objects.add(m); return m; };
    // decals
    for (const [layer, mat] of [['o', this.A.cut], ['b', this.A.blend], ['g', this.A.glow]]) {
      const Q = this.q[layer];
      if (!Q.length) continue;
      const p = new Float32Array(Q.length * 12), u = new Float32Array(Q.length * 8), n = new Float32Array(Q.length * 12), c = new Float32Array(Q.length * 12), ix = new Uint32Array(Q.length * 6);
      Q.forEach((q, i) => {
        for (let k = 0; k < 4; k++) { p.set(q.p[k], i * 12 + k * 3); n.set(q.n, i * 12 + k * 3); c.set(q.c, i * 12 + k * 3); }
        const d = q.uv; u.set([d.u0, d.v0, d.u1, d.v0, d.u1, d.v1, d.u0, d.v1], i * 8);
        ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
      g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      g.setIndex(new THREE.BufferAttribute(ix, 1));
      const m = add(new THREE.Mesh(g, mat)); m.receiveShadow = layer !== 'g'; if (layer === 'b') m.renderOrder = 2;
      this['mesh_' + layer] = m;
    }
    // glass boxes
    if (this.gl.length) {
      const gs = this.gl.map(([x0, y0, z0, x1, y1, z1]) => { const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return g; });
      const m = add(new THREE.Mesh(mergeGeometries(gs), this.M.glass)); m.renderOrder = 3; m.receiveShadow = false;
      gs.forEach((g) => g.dispose());
    }
    if (this.pd.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pd, 3));
      const nn = new Float32Array(this.pd.length); for (let i = 1; i < nn.length; i += 3) nn[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.pa, 4));
      const m = add(new THREE.Mesh(g, this.M.puddle)); m.renderOrder = 1;
    }
    if (this.rf.p.length) {
      const g = new THREE.BufferGeometry(), R = this.rf;
      g.setAttribute('position', new THREE.Float32BufferAttribute(R.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(R.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(R.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(R.c, 3));
      add(new THREE.Mesh(g, this.M.kawara), true);
    }
    if (this.ge.p.length) {
      const g = new THREE.BufferGeometry(), R = this.ge;
      g.setAttribute('position', new THREE.Float32BufferAttribute(R.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(R.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(R.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(R.c, 3));
      add(new THREE.Mesh(g, this.M.siding), true);
    }
    if (this.sp.p.length) {
      const g = new THREE.BufferGeometry(), R = this.sp;
      g.setAttribute('position', new THREE.Float32BufferAttribute(R.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(R.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(R.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(R.c, 3));
      add(new THREE.Mesh(g, this.M.slope), true);
    }
    if (this.wr.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.wr, 3));
      const l = new THREE.LineSegments(g, this.M.wire); w.objects.add(l);
    }
    // instanced props
    const geos = {
      cyl: () => { const g = new THREE.CylinderGeometry(0.5, 0.5, 1, 8); g.translate(0, 0.5, 0); return g; },
      cone: () => { const g = new THREE.CylinderGeometry(0.08, 0.5, 1, 8); g.translate(0, 0.5, 0); return g; },
      blob: () => new THREE.IcosahedronGeometry(0.5, 1),
      box: () => new THREE.BoxGeometry(1, 1, 1),
      bike: bikeGeometry,
    };
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), v = new THREE.Vector3();
    for (const kind of Object.keys(this.in)) {
      const L = this.in[kind];
      if (!L.length) continue;
      const im = new THREE.InstancedMesh(geos[kind](), this.M[kind], L.length);
      L.forEach(([x, y, z, sx, sy, sz, color, rx, ry, rz], i) => {
        e.set(rx, ry, rz, 'YXZ'); q.setFromEuler(e); s.set(sx, sy, sz); v.set(x, y, z);
        m4.compose(v, q, s); im.setMatrixAt(i, m4); im.setColorAt(i, _c.set(color));
      });
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere?.();
      add(im, kind !== 'bike');   // thin bike frames: no shadow pass
    }
  }
}
