// ============================================================
// GREYZONE — 教官（通信の肖像・字幕・操作キー・進行数）と訓練の達成記録。
// 肖像と声は INSTRUCTOR だけで差し替えられる。今は汎用の印と字幕だけ（女性モデルは承認前、収録した声はない）。
//   portrait: null なら汎用の印。画像を使う時は 'public' からの URL を入れる。
//   voices:   { 台詞の id: 音声の URL }。利用許諾のある収録音声だけを入れる。空の間は字幕のみ。
// ============================================================
import { bindKey, prefs } from './settings.js';
import { touchMode } from './touch-mode.js';
import { saveKey } from './econ-save.js';
import './instructor.css';

export const INSTRUCTOR = { id: 'generic', name: '教官', call: '通信', portrait: null, voices: {} };

const ICON = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 9c-7 0-11 5-11 12 0 6 3 10 7 12v3c-8 2-13 5-14 10h36c-1-5-6-8-14-10v-3c4-2 7-6 7-12 0-7-4-12-11-12z" fill="currentColor" opacity=".55"/><path d="M10 25v-3C10 12 16 6 24 6s14 6 14 16v3" fill="none" stroke="currentColor" stroke-width="3"/><rect x="7" y="21" width="6" height="11" rx="2" fill="currentColor"/><rect x="35" y="21" width="6" height="11" rx="2" fill="currentColor"/><path d="M38 32c0 5-5 6-10 6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="26" cy="38" r="2.4" fill="currentColor"/></svg>';
export const portraitHTML = (who = INSTRUCTOR) => `<div class="npc-face">${who.portrait ? `<img src="${who.portrait}" alt="">` : ICON}</div>`;

/** 訓練の手順（順番どおり。中身は src/training.js） */
export const TRAIN_STEP_IDS = ['move', 'look', 'shoot', 'reload', 'loot', 'take', 'rig', 'secure', 'heal', 'map', 'exfil', 'sell'];

// ---------------- 操作の呼び名（キー変更とタッチに追従）
const TOUCH = { move: '左の移動スティック', look: '画面の右側をなぞる', fire: '「射撃」', ads: '「照準」', reload: '「リロード」', interact: '「調べる」', inventory: '「持ち物」', med2: '「回復」', map: '「地図」', extracts: '「脱出口」', sprint: 'スティックを大きく倒す', crouch: '「しゃがみ」' };
export function key(action) {
  if (touchMode) return `<kbd>${TOUCH[action] || bindKey(action) || action}</kbd>`;
  if (action === 'move') return ['moveF', 'moveL', 'moveB', 'moveR'].map((a) => `<kbd>${bindKey(a)}</kbd>`).join('');
  if (action === 'look') return '<kbd>マウス</kbd>';
  return `<kbd>${bindKey(action) || action}</kbd>`;
}

// ---------------- 保存（表示の切り替えと達成）
const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
const K_HIDE = saveKey('greyzone_npc_hidden'), K_REC = saveKey('greyzone_training_v1');
export const npcHidden = () => get(K_HIDE) === '1';
export const setNpcHidden = (v) => set(K_HIDE, v ? '1' : '0');
export function trainingRecord() {
  let r = null; try { r = JSON.parse(get(K_REC)); } catch (e) { /* broken → empty */ }
  return { runs: 0, clears: 0, firstClear: null, lastClear: null, bestSec: null, ...(r && typeof r === 'object' ? r : {}), steps: { ...(r?.steps || {}) } };
}
export function saveRecord(fn) { const r = trainingRecord(); fn(r); set(K_REC, JSON.stringify(r)); return r; }

// ---------------- 声（収録がある時だけ鳴る）
let playing = null;
export const hasVoice = (who = INSTRUCTOR) => Object.keys(who.voices || {}).length > 0;
export function stopVoice() { try { playing?.pause(); } catch (e) { /* */ } playing = null; }
export function say(id, who = INSTRUCTOR) {
  stopVoice();
  const url = who.voices?.[id], vol = prefs.mutes?.vol || prefs.mutes?.voiceVol ? 0 : Math.min(1, +prefs.voiceVol || 0);
  if (!url || !vol) return false;
  try { playing = new Audio(url); playing.volume = vol * 0.8; playing.play().catch(() => {}); } catch (e) { return false; }
  return true;
}

// ---------------- 通信の枠
/** 画面端の通信枠。show() は中身が変わった時だけ書き直す。 */
export class RadioPanel {
  constructor(cls = '') { this.cls = cls; this.el = null; this.sig = ''; }
  mount() {
    if (this.el) return this.el;
    this.el = document.createElement('div');
    this.el.className = `npc-radio ${this.cls}`;
    this.el.setAttribute('role', 'status');
    document.body.appendChild(this.el);
    return this.el;
  }
  /** { line, goal, n, total, foot, buttons: [[id, label]] } */
  show({ line = '', goal = '', n = 0, total = 0, foot = '', buttons = [] }) {
    const el = this.mount(), hide = npcHidden();
    const note = hasVoice() ? '' : '<span class="npc-novoice">字幕のみ（音声は未収録）</span>';
    const html = `${hide ? '' : portraitHTML()}<div class="npc-body">
      <div class="npc-head">${hide ? '<b>目標</b>' : `<b>${INSTRUCTOR.name}</b><i>${INSTRUCTOR.call}</i>`}<em>${n} / ${total}</em></div>
      ${hide || !line ? '' : `<p class="npc-line">${line}</p>`}
      ${goal ? `<div class="npc-goal">${goal}</div>` : ''}
      <div class="npc-foot">${hide ? '' : note}${foot}</div>
      ${buttons.length ? `<div class="npc-btns">${buttons.map(([id, l]) => `<button type="button" data-npc="${id}">${l}</button>`).join('')}</div>` : ''}</div>`;
    el.classList.toggle('plain', hide);
    if (html !== this.sig) { this.sig = html; el.innerHTML = html; }
  }
  remove() { this.el?.remove(); this.el = null; this.sig = ''; stopVoice(); }
}
