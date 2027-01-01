// ============================================================
// GREYZONE — player preferences beyond the basic game.settings
// (sens / vol / quality live in main.js 'greyzone_settings').
// Stored separately in localStorage 'greyzone_settings_v1':
//   { adsSens, invertY, fov, sfxVol, musicVol, binds: { action: [codes] } }
// Key bindings mutate input.js BIND in place, so every input.down/pressed
// call picks them up immediately. Only overrides (diffs) are persisted.
// ============================================================
import { BIND } from './input.js';

export const SETTINGS_KEY = 'greyzone_settings_v1';
export const PREF_DEFAULTS = { homeV2: false, uiNew: true, uiScale: 1, fxLevel: 'std', homeFx: true, hudOp: {}, hudSz: {}, lootHud: 'flash', tabHide: {}, trackTasks: [],   // 新しい画面 (src/ui/theme.js, hud-new.js, tab-stats.js)
  adsSens: 1, invertY: false, wheelInvert: false, fov: 72, sfxVol: 1, musicVol: 0.5, ambVol: 0.35, gunVol: 1, stepVol: 1, voiceVol: 1, uiVol: 1, mutes: {}, leanToggle: false, soundHud: true, soundHudOpacity: 0.85, mmOn: true, mmSize: 'm', mmRotate: true, mmMarks: true, mmOpacity: 0.85,   // mm*: HUD minimap (src/minimap.js)
  touchMode: 'auto', touchSens: 1, touchLayout: {}, touchOpacity: 1, gfxAO: 'auto', gfxShadow: 'auto', gfxDOF: 'auto', gfxGrain: 'auto', gfxBlood: 'on', audioQ: 'auto', secureMin: 50000, autoFullscreen: true, autoKeys: true, rareFx: true,
  // 感度と射撃の見た目（照準・視点）。見た目の値は弾の飛び方・反動の強さを変えない
  hipSens: 1, fireSens: 1, sensX: 1, sensY: 1, zoomSens2: 1, zoomSens4: 1, zoomSens8: 1, fxShake: 0.5, fxKick: 1, fxSway: 1, fxShot: 'std' };   // autoKeys: 出撃時にカードキーを1枚ずつ鍵ポーチへ (keycards.js)   // autoFullscreen: 出撃時に全画面 (tab-guard.js — keyboard lock so Ctrl+数字 / Ctrl+W stay in the game)   // secureMin: raid F-pickup sends items worth ≥ this to the secure pouch first (0 = off)   // audioQ: 'auto' | 'high' | 'lite' (audio.js setLite)   // leanToggle: stance.js, soundHud*: sound-hud.js, gfx*: postfx.js ('auto' = follow the quality preset)
export const prefs = { ...PREF_DEFAULTS };
let overrides = {};
const DEFAULT_BIND = {};
const FIXED = new Set(['pause']);   // Esc is handled by the browser (pointer lock) — not rebindable

// ---------------- action labels ----------------
// [group, 日本語ラベル, EN]. Unknown actions (added later by other systems) fall back to 'その他'.
const ACTION_INFO = {
  moveF: ['move', '前進', 'FORWARD'], moveB: ['move', '後退', 'BACKWARD'], moveL: ['move', '左移動', 'STRAFE LEFT'], moveR: ['move', '右移動', 'STRAFE RIGHT'],
  sprint: ['move', 'ダッシュ', 'SPRINT'], walk: ['move', '静歩き', 'WALK'], crouch: ['move', 'しゃがみ', 'CROUCH'], prone: ['move', '伏せ（切替）', 'PRONE'], jump: ['move', 'ジャンプ / 乗り越え', 'JUMP / VAULT'],
  leanL: ['move', '左リーン', 'LEAN LEFT'], leanR: ['move', '右リーン', 'LEAN RIGHT'],
  fire: ['combat', '射撃 / 攻撃', 'FIRE'], ads: ['combat', '照準 / 強攻撃', 'AIM / HEAVY'], reload: ['combat', 'リロード（長押しで弾種選択）', 'RELOAD'],
  mode: ['combat', '射撃モード切替', 'FIRE MODE'], inspect: ['combat', '武器を眺める', 'INSPECT'],
  throw: ['combat', '投擲（長押しで構え）', 'THROW'], throwCycle: ['combat', '投擲物の切替', 'CYCLE THROWABLE'],
  grenade: ['combat', '投擲', 'GRENADE'],
  zoomIn: ['combat', 'スコープ倍率を上げる（ホイール↑）', 'SCOPE ZOOM IN'], zoomOut: ['combat', 'スコープ倍率を下げる（ホイール↓が基本）', 'SCOPE ZOOM OUT'],
  primary: ['gear', 'メイン武器', 'PRIMARY'], secondary: ['gear', 'サブ武器', 'SECONDARY'], melee: ['gear', '近接武器', 'MELEE'],
  med1: ['gear', '包帯 / 救急キット', 'BANDAGE / MEDKIT'], med2: ['gear', '自動回復', 'AUTO HEAL'], med3: ['gear', '手術キット', 'SURGICAL KIT'], med4: ['gear', '鎮痛剤', 'PAINKILLER'],
  med5: ['gear', 'スタミナ回復剤', 'STIMULANT'], med6: ['gear', 'デバフ解除薬', 'DEBUFF CLEAR'],
  light: ['gear', 'ライト', 'FLASHLIGHT'], nvg: ['gear', '暗視ゴーグル', 'NIGHT VISION'], tac: ['gear', 'タクティカルスタンス', 'TACTICAL STANCE'],
  interact: ['other', '調べる / 拾う', 'INTERACT'], inventory: ['other', 'インベントリ', 'INVENTORY'], extracts: ['other', '脱出地点の表示', 'EXTRACTS'],
  help: ['other', '操作一覧を表示（長押し）', 'SHOW KEYS'], map: ['other', 'マップ', 'MAP'], pause: ['other', 'メニュー（固定）', 'PAUSE'],
  pick: ['other', 'ピッキング（長押し）', 'LOCKPICK'], wheelInvert: ['other', 'ホイール反転の切替', 'FLIP SCROLL WHEEL'],
  squadFollow: ['other', '部隊：追従', 'SQUAD FOLLOW'], squadHold: ['other', '部隊：その場で待機', 'SQUAD HOLD'], squadMove: ['other', '部隊：照準地点へ移動', 'SQUAD MOVE TO'],
};
export const BIND_GROUPS = [['move', '移動', 'MOVEMENT'], ['combat', '戦闘', 'COMBAT'], ['gear', '装備・回復', 'GEAR & MEDS'], ['other', 'その他', 'OTHER']];
export const actionInfo = (a) => ACTION_INFO[a] || ['other', a.replace(/([A-Z])/g, ' $1').toUpperCase(), a.toUpperCase()];
export const isFixed = (a) => FIXED.has(a);

// ---------------- key names ----------------
const KEY_NAMES = {
  Mouse0: '左クリック', Mouse1: 'ホイールクリック', Mouse2: '右クリック', Mouse3: 'マウス4', Mouse4: 'マウス5',
  ShiftLeft: 'L-Shift', ShiftRight: 'R-Shift', ControlLeft: 'L-Ctrl', ControlRight: 'R-Ctrl', AltLeft: 'L-Alt', AltRight: 'R-Alt',
  MetaLeft: 'L-Cmd', MetaRight: 'R-Cmd', Space: 'Space', Tab: 'Tab', Escape: 'Esc', Enter: 'Enter', Backspace: 'BS', CapsLock: 'Caps',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']',
  Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ', カンマ', Period: '.', Slash: '/', IntlRo: 'ろ', IntlYen: '¥',
};
export function keyName(code) {
  if (!code) return '—';
  if (KEY_NAMES[code]) return KEY_NAMES[code];
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Numpad/.test(code)) return 'Num' + code.slice(6);
  if (/^Mouse\d+$/.test(code)) return 'マウス' + (+code.slice(5) + 1);
  return code;
}
/** Short label of an action's primary key, e.g. bindKey('inventory') → 'Tab'. */
export const bindKey = (a) => keyName((BIND[a] || [])[0]);

// ---------------- persistence ----------------
/** Capture defaults for any actions not seen yet and apply stored overrides (safe to call repeatedly). */
export function syncBinds() {
  for (const [a, codes] of Object.entries(BIND)) {
    if (!(a in DEFAULT_BIND)) {
      DEFAULT_BIND[a] = codes.slice();
      if (Array.isArray(overrides[a]) && !FIXED.has(a)) BIND[a] = overrides[a].slice(0, 2).filter((c) => typeof c === 'string');
    }
  }
}
function load() {
  try {
    const o = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') || {};
    for (const k of Object.keys(PREF_DEFAULTS)) if (o[k] !== undefined && typeof o[k] === typeof PREF_DEFAULTS[k]) prefs[k] = o[k];
    overrides = o.binds && typeof o.binds === 'object' ? o.binds : {};
  } catch (e) { overrides = {}; }
  prefs.fov = Math.min(100, Math.max(55, prefs.fov));
  syncBinds();
}
export function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...prefs, binds: overrides })); } catch (e) { /* storage unavailable */ }
}
load();

// ---------------- bindings API ----------------
const same = (a, b) => a.length === b.length && a.every((c, i) => c === b[i]);
function commit(a, codes) {
  BIND[a] = codes;
  if (same(codes, DEFAULT_BIND[a] || [])) delete overrides[a]; else overrides[a] = codes.slice();
  saveSettings();
}
/** Actions bound to `code` other than `except`. */
export function conflictsOf(code, except) {
  return Object.keys(BIND).filter((a) => a !== except && (BIND[a] || []).includes(code));
}
/** Bind `code` to slot 0/1 of action `a`. Returns the list of other actions that share the key. */
export function setBind(a, slot, code) {
  syncBinds();
  if (FIXED.has(a) || !(a in BIND)) return [];
  const codes = (BIND[a] || []).slice(0, 2);
  const other = codes.indexOf(code), at = Math.min(slot, codes.length);
  if (other >= 0 && other !== at) codes[other] = codes[at];   // already on the other slot → swap
  codes[at] = code;
  commit(a, codes.filter(Boolean).slice(0, 2));
  return conflictsOf(code, a);
}
export function clearBind(a, slot) {
  if (FIXED.has(a) || !(a in BIND)) return;
  const codes = (BIND[a] || []).slice(0, 2);
  codes.splice(slot, 1);
  commit(a, codes);
}
export function resetBinds() {
  syncBinds();
  for (const a of Object.keys(DEFAULT_BIND)) BIND[a] = DEFAULT_BIND[a].slice();
  overrides = {};
  saveSettings();
}
export const isDefaultBind = (a) => same(BIND[a] || [], DEFAULT_BIND[a] || []);

/** Rows for the settings screen, grouped, built from the live BIND (new actions appear automatically). */
export function bindRows() {
  syncBinds();
  const order = Object.keys(ACTION_INFO), rank = (a) => (order.includes(a) ? order.indexOf(a) : 999);
  return Object.keys(BIND).sort((x, y) => rank(x) - rank(y)).map((a) => {
    const [group, jp, en] = actionInfo(a);
    return { action: a, group, jp, en, codes: (BIND[a] || []).slice(0, 2), fixed: FIXED.has(a), def: isDefaultBind(a) };
  });
}

// ---------------- prefs API ----------------
export function setPref(k, v) {
  if (!(k in PREF_DEFAULTS)) return;
  prefs[k] = v;
  saveSettings();
  if (k === 'rareFx') globalThis.document?.documentElement.classList.toggle('gz-norarefx', !v);   // src/ui/diamond-fx.js
}
/** 「照準・視点」の初期化で戻す項目（通常感度は game.settings.sens なので画面側で戻す） */
export const LOOK_KEYS = ['adsSens', 'hipSens', 'fireSens', 'sensX', 'sensY', 'zoomSens2', 'zoomSens4', 'zoomSens8', 'invertY', 'fov', 'fxShake', 'fxKick', 'fxSway', 'fxShot'];
export function resetLook() { for (const k of LOOK_KEYS) prefs[k] = PREF_DEFAULTS[k]; saveSettings(); }
/** 覗いた倍率ごとの感度の項目（2倍未満は ADS 感度だけ） */
export const zoomSensKey = (zoom) => (zoom >= 8 ? 'zoomSens8' : zoom >= 4 ? 'zoomSens4' : zoom >= 2 ? 'zoomSens2' : null);
/** Look multipliers: hip / ADS (+ per magnification) blend with aim progress, firing adds its own, then horizontal / vertical; invert Y flips pitch. */
export function lookMul(adsK = 0, zoom = 1, firing = false) {
  const k = Math.min(1, Math.max(0, adsK)), n = (key) => +prefs[key] || 1, zk = zoomSensKey(zoom);
  const hip = n('hipSens'), m = (hip + (n('adsSens') * (zk ? n(zk) : 1) - hip) * k) * (firing ? n('fireSens') : 1);
  return { x: m * n('sensX'), y: m * n('sensY') * (prefs.invertY ? -1 : 1) };
}
export const fovBase = () => +prefs.fov || 72;
/** Push SFX / music volumes into the audio engine (it stores them until its context exists). */
/** 'auto' → lite on weaker machines (≤4 CPU threads or ≤4 GB memory). */
export function audioLite() {
  if (prefs.audioQ === 'lite') return true;
  if (prefs.audioQ === 'high') return false;
  const cores = navigator.hardwareConcurrency || 8, mem = navigator.deviceMemory || 8;
  return cores <= 4 || mem <= 4;
}
export function applyAudioPrefs(audio) {
  if (!audio) return;
  try { audio.setLite?.(audioLite()); } catch (e) { /* */ }
  try {
    audio.setSfxVolume?.(prefs.sfxVol); audio.setMusicVolume?.(prefs.musicVol); audio.setAmbVolume?.(prefs.ambVol ?? 0.35);
    for (const k of ['gun', 'step', 'voice', 'ui']) audio.setCatVolume?.(k, prefs[k + 'Vol'] ?? 1);
    audio.setMutes?.(prefs.mutes || {});
  } catch (e) { /* */ }
}
/** Mute / unmute one volume (vol = master, sfxVol, musicVol, ambVol, gunVol, stepVol, voiceVol, uiVol); the slider value is kept. */
export function toggleMute(key, audio) {
  const m = { ...(prefs.mutes || {}) };
  if (m[key]) delete m[key]; else m[key] = true;
  setPref('mutes', m);
  applyAudioPrefs(audio);
  return !!m[key];
}

/** In-raid help line using the current bindings. */
export function hintHTML(full = false) {
  const k = (a, txt) => (a in BIND && (BIND[a] || []).length ? `[${bindKey(a)}] ${txt}` : '');
  const more = k('help', '操作一覧');
  if (!full) return [k('inventory', 'インベントリ'), k('interact', '調べる'), k('map', 'マップ'), k('extracts', '脱出地点'), more].filter(Boolean).join('　');
  return [k('inventory', 'インベントリ'), k('extracts', '脱出地点'), k('interact', '調べる'), k('map', 'マップ'), k('melee', '近接武器'),
    k('med2', '自動回復'), (BIND.med1?.length ? `[${[bindKey('med1'), bindKey('med3'), bindKey('med4')].join('/')}] 医薬品` : ''), (BIND.med5?.length && BIND.med6?.length ? `[${bindKey('med5')}/${bindKey('med6')}] 強化・解除薬` : ''),
    k('prone', '伏せ'), k('light', 'ライト'), k('mode', '射撃モード'), k('inspect', '武器を眺める'), k('throw', '投擲'), k('nvg', '暗視'), k('tac', 'タクティカル')].filter(Boolean).join('　');
}
