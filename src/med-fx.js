// ============================================================
// GREYZONE — timed status effects (buffs / debuffs) for the player
// and the stimulant / debuff-clearing drugs that drive them.
//
// Item data lives in items.js (type 'med' with an `fx` block):
//   fx.stamina  instant stamina restore
//   fx.stim     { t, regen, drain, crash? } timed stamina boost; crash = side effect when it wears off
//   fx.cleanse  'sensory' (flash / tinnitus / tremor / fatigue / flinch) | 'all' (+ bleeding, limb penalty)
//   fx.immune   seconds of immunity to new debuffs (scope follows fx.cleanse)
//   fx.numb     seconds of limb-penalty suppression (uses Health.painkiller)
//
// Hooks (player.js): updateFX(p, dt) each frame, fxCanUse / applyMedFX for meds,
// fxMul(p,'regen'|'drain') for stamina, fxOnHit after damage, fxBlocks(p,'bleed').
// Also renders the compact in-raid status icon strip (#hud .h-fx).
// ============================================================
import { clamp } from './utils.js';
import { findMed } from './inventory.js';
import { findSupplyMed, noMedMsg } from './rig-supply.js';   // raid: meds only from the rig
import { ITEMS } from './items.js';

// timed effects owned by this module
export const FX_INFO = {
  stim: { glyph: '疾', jp: '持久強化', en: 'STAMINA+', kind: 'buff' },
  immune: { glyph: '護', jp: '状態異常耐性', en: 'IMMUNE', kind: 'buff' },
  tremor: { glyph: '震', jp: '手の震え', en: 'TREMOR', kind: 'debuff' },
  fatigue: { glyph: '怠', jp: '倦怠', en: 'FATIGUE', kind: 'debuff' },
  unburden: { glyph: '軽', jp: '装備負荷なし', en: 'UNBURDENED', kind: 'buff' },
};
// statuses read from existing game state (for the HUD strip)
const STATE_INFO = {
  bleed: { glyph: '血', jp: '出血', en: 'BLEEDING', kind: 'debuff' },
  pk: { glyph: '鎮', jp: '鎮痛', en: 'PAINKILLER', kind: 'buff' },
  leg: { glyph: '脚', jp: '脚部損傷', en: 'LEG', kind: 'debuff' },
  arm: { glyph: '腕', jp: '腕部損傷', en: 'ARM', kind: 'debuff' },
  blind: { glyph: '眩', jp: '閃光', en: 'BLINDED', kind: 'debuff' },
  deaf: { glyph: '耳', jp: '耳鳴り', en: 'TINNITUS', kind: 'debuff' },
  winded: { glyph: '息', jp: '息切れ', en: 'WINDED', kind: 'warn' },
};

/** Per-raid state; recreated whenever the player's Health object changes (new spawn). */
function S(p) {
  if (!p.fx || p.fx.health !== p.health) p.fx = { health: p.health, list: {}, t: 0, yawOff: 0, pitchOff: 0, pkDur: 0, renderT: 0 };
  return p.fx;
}
const active = (p, k) => { const e = S(p).list[k]; return e && e.t > 0 ? e : null; };

/** Is the player immune to a debuff kind ('bleed' | 'sensory' | 'tremor' | 'fatigue' | 'flinch')? */
export function fxBlocks(p, kind) {
  const im = active(p, 'immune');
  if (!im) return false;
  if (im.all) return true;
  return kind === 'sensory' || kind === 'tremor';
}

function addFx(p, key, o) {
  if ((key === 'tremor' || key === 'fatigue') && fxBlocks(p, key)) return false;
  const L = S(p).list, cur = L[key];
  // refresh: keep the stronger/longer one
  if (cur && cur.t > 0 && cur.t > o.dur) { Object.assign(cur, { ...o, dur: cur.dur, t: cur.t }); return true; }
  L[key] = { ...o, t: o.dur };
  return true;
}

/** Stamina multiplier from active effects: 'regen' (recovery) or 'drain' (sprint cost). */
export function fxMul(p, what) {
  if (!p.fx) return 1;
  let m = 1;
  const st = active(p, 'stim'), fa = active(p, 'fatigue');
  if (st) m *= st[what] ?? 1;
  if (fa) m *= fa[what] ?? 1;
  return m;
}

function sensoryDebuffs(p) {
  const tw = p.game.throwables;
  return (tw?.blind > 0.05) || (tw?.deaf > 0.3) || !!active(p, 'tremor') || !!active(p, 'fatigue') || p.flinch > 0.25;
}

/** Movement penalty from worn gear (armor / armored rig / backpack), as a negative fraction. */
export function gearPenalty(p) {
  const eq = p.game.profile.equip;
  let v = 0;
  for (const it of [p.armor, eq.backpack]) { const sp = it ? (ITEMS[it.id]?.speed || 0) : 0; if (sp < 0) v += sp; }
  return v;
}
/** True while gear movement penalties are suppressed (fx.unburden drugs). */
export const fxUnburdened = (p) => !!(p.fx && active(p, 'unburden'));

/** Validate before starting the use animation. Returns false (and toasts) if pointless. */
export function fxCanUse(p, d) {
  const f = d.fx;
  if (!f) return true;
  if (f.unburden && !f.stamina && gearPenalty(p) >= 0) { p.toast('装備による移動低下がない'); return false; }
  if (f.cleanse === 'sensory' && !f.stamina && !sensoryDebuffs(p)) { p.toast('解除できる感覚異常（閃光・耳鳴り・震え・倦怠）がない'); return false; }
  if (d.sfx === 'injector') return true;   // auto-injectors can always be used (even at full stamina)
  if (f.stamina && !f.cleanse && p.stamina >= 99 && !((f.stim?.t || 0) >= 30)) { p.toast('スタミナは十分ある'); return false; }
  return true;
}

function clearSensory(p) {
  const g = p.game, tw = g.throwables;
  if (tw) {
    if (tw.blind > 0) { tw.blind = 0; tw.blindDur = 0; }
    tw.deaf = 0;
  }
  if (g.grade?.uniforms?.uDesat) g.grade.uniforms.uDesat.value = 0;
  const L = S(p).list;
  delete L.tremor; delete L.fatigue;
  p.flinch = 0;
}

/** Apply a finished drug. Returns a toast message. */
export function applyMedFX(p, d) {
  const f = d.fx, out = [];
  if (f.stamina) { p.stamina = Math.min(100, p.stamina + f.stamina); p.staminaDelay = 0; out.push(f.stamina >= 100 ? 'スタミナ全快' : `スタミナ +${f.stamina}`); }
  if (f.stim) { addFx(p, 'stim', { dur: f.stim.t, regen: f.stim.regen, drain: f.stim.drain, crash: f.stim.crash || null, src: d.short || d.name }); out.push(`持久強化 ${f.stim.t}秒`); }
  if (f.cleanse) {
    clearSensory(p);
    if (f.cleanse === 'all') {
      const H = p.health;
      if (H.bleeding) out.push('止血');
      H.bleeding = false;
      const st = S(p).list.stim;
      if (st) st.crash = null;   // also cancels a pending stimulant crash
    }
    out.push(f.cleanse === 'all' ? '全状態異常を解除' : '感覚異常を解除');
  }
  if (f.numb) { p.health.painkiller = Math.max(p.health.painkiller, f.numb); out.push(`部位不全を抑制 ${f.numb}秒`); }
  if (f.unburden) { addFx(p, 'unburden', { dur: f.unburden, src: d.short || d.name }); out.push(`装備の移動低下を無効 ${f.unburden}秒`); }
  if (f.immune) { addFx(p, 'immune', { dur: f.immune, all: f.cleanse === 'all' }); out.push(`耐性 ${f.immune}秒`); }
  return out.join(' · ');
}

/** Called right after the player takes a hit. */
export function fxOnHit(p, part, res) {
  // a round stopped by the helmet rattles you: short concussion tremor
  if (part === 'head' && res.protectedBy === 'helmet' && !res.penetrated) {
    const had = active(p, 'tremor');
    if (addFx(p, 'tremor', { dur: 7, amp: 0.006, src: '脳震盪' }) && !had) p.toast('脳震盪 — 手が震える', 'warn');
  }
  if (fxBlocks(p, 'flinch')) p.flinch = 0;
}

/** Per-frame update: timers, side effects, immunity, tremor sway, HUD strip. */
export function updateFX(p, dt) {
  const F = S(p), L = F.list, g = p.game;
  F.t += dt;
  for (const k of Object.keys(L)) {
    const e = L[k];
    e.t -= dt;
    if (e.t > 0) continue;
    delete L[k];
    if (k === 'stim') {
      if (e.crash) {
        const a = addFx(p, 'fatigue', { dur: e.crash.fatigue, regen: 0.4, drain: 1.35 });
        const b = addFx(p, 'tremor', { dur: e.crash.tremor, amp: 0.0045, src: e.src });
        p.toast(a || b ? `「${e.src}」の反動 — 倦怠感と手の震え` : `「${e.src}」の反動を耐性で防いだ`, a || b ? 'warn' : 'good');
      } else p.toast('持久強化の効果が切れた');
    } else if (k === 'immune') p.toast('状態異常耐性が切れた');
    else if (k === 'unburden') p.toast('装備負荷なしの効果が切れた');
  }
  // immunity keeps debuffs off
  const im = active(p, 'immune');
  if (im) {
    const tw = g.throwables;
    if (tw?.blind > 0 || tw?.deaf > 0) clearSensory(p);
    if (im.all) { p.health.bleeding = false; p.flinch = 0; }
  }
  // tremor: smooth involuntary aim sway (the player can fight it)
  const tr = active(p, 'tremor');
  const amp = tr ? tr.amp * clamp(tr.t / 2, 0, 1) * (1 + p.adsK * 0.6) : 0;
  const yo = amp * (Math.sin(F.t * 5.3) * 0.6 + Math.sin(F.t * 8.7 + 1.3) * 0.4);
  const po = amp * 0.8 * (Math.sin(F.t * 6.1 + 0.4) * 0.6 + Math.sin(F.t * 10.3 + 2.1) * 0.4);
  p.yaw += yo - F.yawOff; p.pitch += po - F.pitchOff;
  F.yawOff = yo; F.pitchOff = po;
  // painkiller bar length (max seen while active)
  const pk = p.health.painkiller;
  F.pkDur = pk > 0 ? Math.max(F.pkDur, pk) : 0;
  F.renderT -= dt;
  if (F.renderT <= 0) { F.renderT = 0.2; renderHUD(p); }
}

/** Snapshot of every status for UI: [{key, glyph, jp, en, kind, t?, dur?}] */
export function statusList(p) {
  const F = S(p), H = p.health, tw = p.game.throwables, out = [];
  const push = (key, info, t, dur) => out.push({ key, ...info, t, dur });
  if (H.bleeding) push('bleed', STATE_INFO.bleed);
  if (H.legPenalty > 0) push('leg', STATE_INFO.leg);
  if (H.armPenalty > 0) push('arm', STATE_INFO.arm);
  if (tw?.blind > 0.05) push('blind', STATE_INFO.blind, tw.blind, Math.max(tw.blindDur || tw.blind, tw.blind));
  F.deafDur = tw?.deaf > 0.3 ? Math.max(F.deafDur || 0, tw.deaf) : 0;
  if (F.deafDur) push('deaf', STATE_INFO.deaf, tw.deaf, F.deafDur);
  for (const k of ['tremor', 'fatigue']) { const e = active(p, k); if (e) push(k, { ...FX_INFO[k], jp: k === 'tremor' && e.src === '脳震盪' ? '脳震盪' : FX_INFO[k].jp }, e.t, e.dur); }
  if (p.stamina < 8) push('winded', STATE_INFO.winded);
  if (H.painkiller > 0) push('pk', STATE_INFO.pk, H.painkiller, F.pkDur || H.painkiller);
  for (const k of ['stim', 'immune', 'unburden']) { const e = active(p, k); if (e) push(k, { ...FX_INFO[k], jp: k === 'immune' ? (e.all ? '全耐性' : '感覚耐性') : FX_INFO[k].jp }, e.t, e.dur); }
  return out;
}

function renderHUD(p) {
  const root = p.game.hud?.root;
  if (!root) return;
  let el = root.querySelector('.h-fx');
  if (!el) {
    const host = root.querySelector('.h-health') || root;
    el = document.createElement('div'); el.className = 'h-fx';
    host.appendChild(el);
  }
  const html = statusList(p).map((s) => {
    const k = s.dur ? clamp(s.t / s.dur, 0, 1) : 1;
    const time = s.t != null ? (s.t >= 60 ? `${Math.floor(s.t / 60)}:${String(Math.floor(s.t % 60)).padStart(2, '0')}` : `${Math.ceil(s.t)}s`) : '';
    return `<div class="h-fx-i h-fx-${s.kind}${s.t != null && s.t < 5 ? ' h-fx-end' : ''}" data-fx="${s.key}"><b>${s.glyph}</b><span>${s.jp}</span>${time ? `<em>${time}</em>` : ''}<i style="width:${(k * 100).toFixed(0)}%"></i></div>`;
  }).join('');
  if (el._v !== html) { el.innerHTML = html; el._v = html; }
}

/** Hotkey helper: use the first carried drug in `ids` priority order that is usable now. */
function quickFirst(p, ids, none) {
  const prof = p.game.profile;
  let found = false;
  for (const id of ids) {
    const f = findSupplyMed(prof, (d, it) => it.id === id, p.game);
    if (!f) continue;
    found = true;
    if (p.useMed(f.item, f.grid)) return true;
  }
  if (!found) p.toast(noMedMsg(prof, (d, it) => ids.includes(it.id), p.game) || none, 'warn');
  return false;
}

/** [8] stamina drug: weakest sensible first so the military stim is kept for emergencies. */
export function quickStim(p) {
  if (p.dead || p.med) return;
  quickFirst(p, ['m_stim', 'm_gel', 'm_stim3', 'm_stim2'], 'スタミナ回復剤を持っていない');
}

/** [9] debuff clearing drug: the broad one when bleeding / limb penalties are present. */
export function quickCleanse(p) {
  if (p.dead || p.med) return;
  const H = p.health;
  const heavy = H.bleeding || H.legPenalty > 0 || H.armPenalty > 0;
  if (!heavy && !sensoryDebuffs(p)) { p.toast('解除する状態異常がない'); return; }
  quickFirst(p, heavy ? ['m_clear2', 'm_clear3', 'm_clear'] : ['m_clear', 'm_clear3', 'm_clear2'], 'デバフ解除薬を持っていない');
}

/** [5] auto-heal additions: cheap sensory cleanse, broad cleanse as a last resort for bleeding. */
export function fxAutoPlan(p) {
  const plan = [];
  const tw = p.game.throwables;
  if (tw?.blind > 0.05 || tw?.deaf > 0.3 || active(p, 'tremor') || active(p, 'fatigue')) plan.push('m_clear', 'm_clear3');
  if (p.health.bleeding) plan.push('m_clear2');
  return plan;
}
