// ============================================================
// GREYZONE — brought down, not dead (自分が瀕死になる).
// With a hired mate still standing or able to get up again, the player does not die at 0 HP but goes down: flat on the floor, no weapon, no steps, only
// looking round. The enemy lets go of somebody lying there (bots.js: `downed`), stray hits only shorten the time left. The mates go on fighting and one of
// them comes over as soon as he can (squad.js reviveDuty) and gets the player up. DOWN_T s are left for it, MAX_DOWNS times a raid; nobody left alive
// or the time over = the real death with whoever brought the player down as the killer. Holding [F] gives up.
// ============================================================
import { bindKey } from './settings.js';
import { clamp } from './utils.js';
import { BR } from './boss-rules.js';

export const DOWN_T = 45, MAX_DOWNS = 3;
const GIVE_T = 1.6, FLOOR_T = 12, BURST_T = 1.5;

/** Hired mates who may still come: alive, on their feet or lying but not lost yet. */
const mates = (g) => (g.squad?.members || []).filter((m) => m.bot?.alive);
const standing = (g) => mates(g).filter((m) => !m.downed);

/** Player.hurt / Player.update at 0 HP. True: the player is down instead of dead. */
export function goDown(P, attacker, part, bled) {
  const g = P.game;
  if (P.downed || BR.noDown || g.state !== 'raid' || g.rangeMode || (P.downs || 0) >= MAX_DOWNS || !standing(g).length) return false;
  P.downs = (P.downs || 0) + 1; calmBody(P);
  P.downed = { t: DOWN_T, age: 0, attacker, part, bled, give: 0, mate: null, k: 0 };
  P.med = null; P.reload = null; P.swing = null; P.vault = null; P.prone = true; P.crouch = false; P.vel.x = P.vel.z = 0;
  P.closeAmmoMenu?.(); P.closeMedMenu?.(); g.extracting = null; g.inv.close(); g.map.toggle(false); g.throwables?.cancel?.(); g.vm.setWeapon(null, null);
  g.audio.sfx('land', { volume: 0.7, pitch: 0.75 }); g.squad.onPlayerDown?.();
  return true;
}
/** No part stays at zero while lying there, nothing bleeds: the time left stands for all of it. */
function calmBody(P) { const H = P.health; H.dead = false; H.killedPart = null; H.bleeding = false; H.bleedAcc = 0; H.broken = {}; for (const p of Object.values(H.parts)) p.hp = Math.max(1, p.hp); }

/** A hit on somebody lying there costs time; the enemy's stray rounds always leave enough to be fetched. */
export function hurtDown(P, dmg) { const D = P.downed; if (D.age < BURST_T) return; D.t = Math.min(D.t, Math.max(FLOOR_T, D.t - clamp(dmg * 0.06, 1.5, 9))); }

/** A mate got the player up (squad.js). */
export function getUp(P, by) {
  const g = P.game; if (!P.downed) return; P.downed = null; calmBody(P);
  for (const p of Object.values(P.health.parts)) p.hp = Math.max(p.hp, Math.round(p.max * 0.4));
  P.prone = false; P.crouch = true; P.guardUntil = (g.time || 0) + 1.2; P.flinch = 0; clearDown(g); P.equipCurrent();
  const left = MAX_DOWNS - P.downs; g.hud.toast(`${by?.name || '味方'}に起こしてもらった${left > 0 ? `（この出撃であと${left}回）` : '（次に倒れたら終わり）'}`, 'good'); g.audio.sfx('bandage', { volume: 0.8 });
}

function die(P) { const D = P.downed, g = P.game; P.downed = null; clearDown(g); P.health.die(D.part || 'thorax'); P.dead = true; g.onPlayerDeath(D.attacker, D.part || 'thorax', D.bled); }

let el = null, last = '';
export function clearDown(g) { if (el) { el.remove(); el = null; last = ''; } if (g?.grade) { g.grade.uniforms.uDark.value = 0; } if (g?.player) g.player.downed = null; }

/** Every frame of the raid (main.js). use: the player has the controls (no menu open). */
export function downTick(g, dt, use) {
  const P = g.player, D = P.downed; if (!D) return; if (g.state !== 'raid') { clearDown(g); return; }
  if (P.health.dead) { calmBody(P); D.t -= 1; }                                 // no air, a fall
  D.age += dt; const all = mates(g); D.give = use && g.input.down('interact') ? D.give + dt : 0;
  const tended = all.some((q) => { const c = q.bot.ctl; return c?.reviving?.isPlayer && c.reviveAcc > 0 && Math.hypot(q.bot.pos.x - P.pos.x, q.bot.pos.z - P.pos.z) < 1.6; });
  if (!tended) D.t -= dt;      // the clock stands still while a mate is at work on one
  if (D.t <= 0 || !all.length || D.give >= GIVE_T) { die(P); return; }
  g.grade.uniforms.uDark.value = clamp(D.age / 0.6, 0, 1) * (0.26 + 0.10 * Math.sin(D.age * 3.2) + 0.22 * clamp(1 - D.t / 15, 0, 1));
  const m = all.find((q) => q.bot.ctl?.reviving?.isPlayer), d = m ? Math.hypot(m.bot.pos.x - P.pos.x, m.bot.pos.z - P.pos.z) : 0, k = m && d < 1.6 ? clamp(m.bot.ctl.reviveAcc / m.bot.ctl.reviveT(), 0, 1) : 0;
  const say = m ? (k > 0 ? `${m.bot.name}が手当てしている` : `${m.bot.name}が向かっている — ${Math.round(d)}m`) : standing(g).length ? '味方が交戦中 — 隙を見て起こしに来る' : '味方も倒れている — 立ち上がるのを待て';
  if (!el) { css(); el = document.createElement('div'); el.id = 'gz-down'; document.body.appendChild(el); }
  const s = `${Math.ceil(D.t)}|${say}|${Math.round(k * 40)}|${Math.round(D.give * 20)}`; if (s === last) return; last = s;
  el.innerHTML = `<b>瀕死</b><small>DOWNED</small><div class="gd-t"><i style="width:${(D.t / DOWN_T * 100).toFixed(1)}%"></i><em>${Math.ceil(D.t)}</em></div><p>${esc(say)}</p>${k > 0 ? `<div class="gd-k"><i style="width:${(k * 100).toFixed(0)}%"></i></div>` : ''}<span class="gd-g"><kbd>${esc(bindKey('interact'))}</kbd> 長押しで諦める<u style="width:${(D.give / GIVE_T * 100).toFixed(0)}%"></u></span>`;
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function css() {
  if (document.getElementById('gz-down-css')) return; const s = document.createElement('style'); s.id = 'gz-down-css';
  s.textContent = `#gz-down{position:fixed;left:50%;top:62%;transform:translateX(-50%);z-index:40;width:320px;text-align:center;color:#f1ece2;pointer-events:none;text-shadow:0 1px 6px #000}
#gz-down>b{font-size:30px;letter-spacing:.35em;margin-right:-.35em;color:#ff7a63}#gz-down>small{display:block;font-size:11px;letter-spacing:.3em;opacity:.65}
#gz-down .gd-t{position:relative;height:8px;margin:10px 0 6px;background:rgba(0,0,0,.6);border:1px solid rgba(255,122,99,.6)}#gz-down .gd-t i{display:block;height:100%;background:#ff7a63}#gz-down .gd-t em{position:absolute;right:-34px;top:-8px;font:600 18px/24px inherit;font-style:normal}
#gz-down p{margin:0;font-size:15px}#gz-down .gd-k{height:6px;margin:8px 40px 0;background:rgba(0,0,0,.6);border:1px solid #6fd3c8}#gz-down .gd-k i{display:block;height:100%;background:#6fd3c8}
#gz-down .gd-g{position:relative;display:inline-block;margin-top:14px;padding:2px 8px 4px;font-size:12px;opacity:.75}#gz-down .gd-g u{position:absolute;left:0;bottom:0;height:2px;background:#ff7a63}`;
  document.head.appendChild(s);
}
