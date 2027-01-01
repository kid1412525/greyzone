// ============================================================
// GREYZONE — stance extensions (伏せ / リーン).
//   PRONE  [Z] toggles prone. [C] from prone → crouch, [Space]/[Shift] → stand up.
//          ~0.6 s eased transition (camera drops / rises, weapon dips), no ADS / firing
//          while transitioning, very slow crawl, no sprint / jump / vault, steadier aim
//          (less spread + recoil), quieter footsteps. Hitbox (combat.js rayHumanoid with
//          crouch > 1 = prone layout) and the point bots look at (Player.chestPos / headPos)
//          follow the prone height, so low cover hides you completely.
//          Not possible in water / mid-air / while vaulting; standing up checks headroom.
//   LEAN   hold (default) or toggle (設定 → リーン切替式), limited while prone, cancelled by
//          sprinting, clamped against walls with three rays (head / eye / shoulder).
// Player fields: prone (bool target), proneRaw (0..1 linear), proneK (0..1 eased), proneT (transition left).
// ============================================================
import { BIND } from './input.js';
import { prefs } from './settings.js';
import { inWater } from './terrain.js';
import { clamp, lerp } from './utils.js';

export const PRONE_EYE = 0.35;      // eye height (m)
export const PRONE_HEIGHT = 0.62;   // collision capsule height (m)
export const PRONE_TIME = 0.6;      // transition time (s)
const STAND_H = 1.78, CROUCH_H = 1.25;

const ease = (k) => k * k * (3 - 2 * k);
/** Drop this frame's presses of action `a` so later code (crouch toggle / jump / vault) doesn't see them. */
const eat = (input, a) => { for (const k of BIND[a] || []) input.just.delete(k); };

export function resetStance(P) {
  P.prone = false; P.proneRaw = 0; P.proneK = 0; P.proneT = 0; P.proneDir = 0; P.leanLatch = 0; P.leanShift = 0;
}

/** Headroom above the player for a body of height h. */
function headroom(P, h) {
  return P.game.phys.free(P.pos.x, P.pos.z, P.radius * 0.85, P.pos.y + 0.15, P.pos.y + h);
}

export function goProne(P, quiet = false) {
  const g = P.game;
  if (P.prone || P.dead) return false;
  if (P.vault || !P.grounded) { if (!quiet) P.toast('空中では伏せられない'); return false; }
  if (inWater(P.pos.x, P.pos.y, P.pos.z)) { if (!quiet) P.toast('水の中では伏せられない', 'warn'); return false; }
  P.prone = true; P.crouch = true; P.proneDir = 1;
  P.proneT = PRONE_TIME * (1 - (P.proneRaw || 0));   // reversing mid-way takes only the remaining part
  P.leanLatch = 0; P.landedProne = false;
  g.audio.sfx('prone');
  return true;
}

/** to = 'stand' | 'crouch'. Falls back to crouch (or stays down) when there is no headroom. */
export function leaveProne(P, to = 'stand', quiet = false) {
  const g = P.game;
  if (!P.prone) return false;
  if (to === 'stand' && !headroom(P, STAND_H)) to = 'crouch';
  if (to === 'crouch' && !headroom(P, CROUCH_H)) { if (!quiet) P.toast('頭上が低く起き上がれない', 'warn'); return false; }
  P.prone = false; P.crouch = to === 'crouch'; P.proneDir = -1;
  P.proneT = PRONE_TIME * (P.proneRaw || 0) * 0.9;
  g.audio.sfx('prone', { volume: 0.8, pitch: 1.1 });
  return true;
}

/**
 * Per-frame stance logic — call before the crouch toggle in Player.update().
 * Consumes the prone / crouch / jump presses it handles.
 */
export function updateStance(P, dt, input, controls) {
  const g = P.game;
  if (P.proneK === undefined) resetStance(P);
  if (P.proneT > 0) P.proneT = Math.max(0, P.proneT - dt);
  if (controls) {
    if (input.pressed('prone')) {
      eat(input, 'prone');
      if (P.prone) leaveProne(P, 'stand'); else goProne(P);
    }
    if (P.prone && input.pressed('crouch')) { eat(input, 'crouch'); leaveProne(P, 'crouch'); }
    if (P.prone && (input.pressed('jump') || input.pressed('sprint'))) leaveProne(P, 'stand');
    if (P.prone || P.proneT > 0) eat(input, 'jump');   // no jump / vault while down or getting up
  }
  // crawling into the creek pushes you up to a crouch
  if (P.prone && inWater(P.pos.x, P.pos.y, P.pos.z)) { if (leaveProne(P, 'crouch', true)) P.toast('水の中では伏せられない', 'warn'); }
  if (P.prone) P.crouch = true;
  // eased transition
  const target = P.prone ? 1 : 0;
  const step = dt / PRONE_TIME;
  P.proneRaw = target > P.proneRaw ? Math.min(target, P.proneRaw + step) : Math.max(target, P.proneRaw - step);
  P.proneK = ease(P.proneRaw);
  if (P.prone && P.proneRaw >= 1 && !P.landedProne) {   // chest hits the ground
    P.landedProne = true;
    g.audio.sfx('land', { volume: 0.28, pitch: 0.8 });
    g.camShake?.(0.05);
    g.onNoise(P.pos, 4);
  }
  updateStanceHud(P);
}

// ---------------- modifiers used by player.js ----------------
/** True while the stance forbids sprinting. */
export const stanceNoSprint = (P) => !!P.prone || P.proneT > 0;
/** True while going down / getting up (no ADS, no firing). */
export const stanceBusy = (P) => P.proneT > 0;
/** Ground speed multiplier on top of the crouch speed (1.6 m/s). */
export function stanceSpeed(P) {
  if (P.proneT > 0) return 0.18;
  return lerp(1, 0.5, P.proneK || 0);   // crawl ≈ 0.8 m/s
}
/** Aim stability: { spread } multiplier (aim sway / spread cone). */
export function stanceAim(P) {
  return { spread: lerp(1, 0.65, P.proneK || 0) };
}
/** 反動の姿勢補正: しゃがみ 15% 軽減、伏せ 30% 軽減（重ねない）。 */
export function stanceRecoil(P) {
  return lerp(P.crouch ? 0.85 : 1, 0.7, P.proneK || 0);
}
/** Footstep volume / noise radius multiplier. */
export const stanceNoise = (P) => lerp(1, 0.45, P.proneK || 0);
/** Eye height for the current stance (base = standing/crouch eye). */
export const stanceEye = (P, base) => lerp(base, PRONE_EYE, P.proneK || 0);
/** Collision height. */
export const stanceHeight = (P, base) => lerp(base, PRONE_HEIGHT, P.proneK || 0);
/** Extra camera roll while going down / getting up. */
export function stanceRoll(P) {
  if (!(P.proneT > 0)) return 0;
  const k = 1 - P.proneT / PRONE_TIME;
  return Math.sin(k * Math.PI) * 0.06 * (P.proneDir || 1);
}
/** Viewmodel pose inputs: crawl (0..1) and dip (0..1, transition). */
export function stanceVM(P, hs) {
  const crawl = (P.proneK || 0) * clamp(hs / 0.7, 0, 1);
  const dip = P.proneT > 0 ? Math.sin((1 - P.proneT / PRONE_TIME) * Math.PI) : 0;
  return { crawl, dip, prone: P.proneK || 0 };
}

// ---------------- lean ----------------
/** Wanted lean −1..1 (hold or toggle mode), limited while prone, cancelled when sprinting. */
export function leanInput(P, input, controls) {
  if (!controls) { P.leanLatch = 0; return 0; }
  let want;
  if (prefs.leanToggle) {
    if (input.pressed('leanL')) P.leanLatch = P.leanLatch === -1 ? 0 : -1;
    if (input.pressed('leanR')) P.leanLatch = P.leanLatch === 1 ? 0 : 1;
    want = P.leanLatch || 0;
  } else want = (input.down('leanR') ? 1 : 0) - (input.down('leanL') ? 1 : 0);
  if (P.sprintK > 0.5 || P.vault) { want = 0; P.leanLatch = 0; }
  return want * lerp(1, 0.45, P.proneK || 0);
}

/** Lean distance clamped so the camera (and the head bots see) never pokes through a wall. */
export function clampLean(P, eyeBase, side, dist) {
  if (dist <= 0.01) return dist;
  const ph = P.game.phys;
  let d = dist;
  for (const dy of [0.1, 0, -0.28]) {
    const y = eyeBase.y + dy;
    if (y < P.pos.y + 0.08) continue;
    const hit = ph.raycast(eyeBase.x, y, eyeBase.z, side.x, 0, side.z, dist + 0.22);
    if (hit) d = Math.min(d, Math.max(0, hit.t - 0.22));
  }
  return d;
}

// ---------------- HUD stance chip ----------------
let chip = null, chipState = '';
function updateStanceHud(P) {
  const hud = document.getElementById('hud');
  if (!hud) return;
  if (!chip || !chip.isConnected) {
    chip = document.createElement('div');
    chip.className = 'h-stance';
    hud.appendChild(chip);
    chipState = '';
  }
  const s = P.dead ? '' : P.prone || P.proneK > 0.5 ? 'prone' : P.crouch ? 'crouch' : '';
  const lean = Math.abs(P.leanK || 0) > 0.3 ? (P.leanK > 0 ? 'R' : 'L') : '';
  const key = s + lean + (prefs.leanToggle && P.leanLatch ? 't' : '');
  if (key === chipState) return;
  chipState = key;
  const label = { prone: '伏せ<em>PRONE</em>', crouch: 'しゃがみ<em>CROUCH</em>' }[s] || '';
  const leanL = lean ? `<span>${lean === 'L' ? '◀ 左リーン' : '右リーン ▶'}</span>` : '';
  chip.innerHTML = label || leanL ? `${label ? `<b>${label}</b>` : ''}${leanL}` : '';
  chip.style.opacity = label || leanL ? 1 : 0;
  chip.dataset.stance = s;
}
