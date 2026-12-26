// ============================================================
// Killcam & death recap.
//  - recordPlayerHit(): called from Player.hurt — keeps a log of hits taken this raid
//  - killcamStart(): called from Game.onPlayerDeath — builds the death recap
//  - killcamUpdate() / killcamCamera(): cinematic killcam during the 'dying' state
//    (slow motion, desaturated, camera flies from the death spot to the killer)
//  - showDeathRecap(): injects the recap into the post-raid result screen
// ============================================================
import { hpn } from './hp-scale.js';
import * as THREE from 'three';
import { ITEMS } from './items.js';
import { PART_LABEL } from './combat.js';

const LOG_MAX = 10;
const KC_DELAY = 1.0;      // seconds of the normal "fall" before the killcam takes over
const KC_LEN = 5.2;        // killcam length (unscaled game seconds)
const KC_SLOW = 0.3;       // world time scale while the killcam plays
const PHASE_ZOOM = 1.7;    // first part: look at the killer from the death spot

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nm = (id) => (id && ITEMS[id] ? ITEMS[id].name : null);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
const FACTION = { scav: '流民勢力', pmc: '傭兵', none: '' };

function attackerInfo(g, attacker) {
  if (!attacker) return null;
  const K = attacker.K || {};
  const S = attacker.ctl?.squad?.def;   // boss squad (src/bosses.js) if available
  return {
    name: attacker.name || '不明',
    boss: !!K.boss,
    bossTitle: K.boss ? (S?.title || 'ボス') : '',
    faction: attacker.bounty ? '傭兵・賞金首' : FACTION[attacker.faction] && FACTION[attacker.faction] !== attacker.name ? FACTION[attacker.faction] : '',
    self: attacker.faction === 'none' && attacker.alive === false && /自分/.test(attacker.name || ''),
    weapon: nm(attacker.weapon?.id),
  };
}

/** Player.hurt hook: remember who hit us, with what, where. `dmg` = damage actually applied. */
export function recordPlayerHit(P, part, res, from, attacker, dmg) {
  const g = P.game;
  if (!P.hitLog) P.hitLog = [];
  const info = attackerInfo(g, attacker);
  const dist = from && P.pos ? Math.hypot(from.x - P.pos.x, (from.y ?? P.pos.y) - P.pos.y, from.z - P.pos.z) : null;
  let cause = 'shot';
  if (!res.ammo) cause = info?.self ? 'explosive' : dist != null && dist < 3.2 && attacker?.weapon ? 'melee' : 'explosive';
  const e = {
    t: g.raidT || 0, part, dmg: Math.round(dmg ?? res.dmg), raw: Math.round(res.dmg),
    ammo: nm(res.ammo), ammoId: res.ammo || null, pen: res.ammo ? ITEMS[res.ammo]?.pen ?? null : null,
    protectedBy: res.protectedBy || null, penetrated: !!res.penetrated, bleed: !!res.bleed,
    cause, dist: dist != null ? Math.round(dist) : null,
    who: info, ref: attacker || null,
  };
  if (cause === 'melee') e.ammo = '銃床・近接打撃';
  else if (cause === 'explosive' && !e.ammo) e.ammo = info?.self ? '自分の破片手榴弾' : '破片・投擲物';
  P.hitLog.push(e);
  if (P.hitLog.length > 40) P.hitLog.shift();
}

/** Game.onPlayerDeath hook: build g.deathRecap and arm the killcam. */
export function killcamStart(g, attacker, part, bled) {
  const P = g.player;
  const log = (P.hitLog || []).slice(-LOG_MAX).reverse();
  let last = log[0] || null;
  // the hit that killed us (direct) — or for bleed-outs the last attacker that hit us
  if (attacker && last && last.ref !== attacker) last = log.find((e) => e.ref === attacker) || last;
  const killerRef = attacker || (bled ? last?.ref : null) || null;
  const info = attackerInfo(g, killerRef) || last?.who || null;
  const kpos = killerRef?.pos;
  const dist = kpos ? Math.round(Math.hypot(kpos.x - P.pos.x, kpos.z - P.pos.z)) : last?.dist ?? null;
  const totDmg = (P.hitLog || []).reduce((s, e) => s + e.dmg, 0);
  g.deathRecap = {
    bled: !!bled, part: part || null, partLabel: PART_LABEL[part] || '',
    killer: info, dist,
    weapon: info?.weapon || null,
    ammo: last && (!attacker || last.ref === attacker) ? last.ammo : nm(killerRef?.weapon?.ammoType),
    cause: bled ? 'bleed' : last?.cause || 'shot',
    protectedBy: !bled && last ? last.protectedBy : null, penetrated: !bled && last ? last.penetrated : null,
    lastDmg: !bled && last ? last.raw : null,
    hits: (P.hitLog || []).length, totalDmg: Math.round(totDmg),
    log: log.map(({ ref, ...e }) => e),   // no object refs in the recap
  };
  const self = info?.self;
  g.killcam = {
    on: false, armed: !!(kpos && !self && !g.settings?.noKillcam), t: 0,
    target: killerRef, deathEye: new THREE.Vector3(P.pos.x, P.pos.y + 0.55, P.pos.z),
    camPos: new THREE.Vector3(), look: new THREE.Vector3(), orbit0: 0, el: null, ended: false,
  };
}

function overlay(g) {
  const R = g.deathRecap, k = R.killer || {};
  let el = document.getElementById('gz-killcam');
  if (!el) { el = document.createElement('div'); el.id = 'gz-killcam'; document.body.appendChild(el); }
  const prot = R.protectedBy ? `${R.protectedBy === 'helmet' ? 'ヘルメット' : 'ボディアーマー'}${R.penetrated ? '<b class="kc-bad">貫通</b>' : '<b class="kc-ok">非貫通</b>'}` : '<b class="kc-bad">防護なし</b>';
  el.innerHTML = `<div class="kc-bar kc-top"></div><div class="kc-bar kc-bot"></div>
    <div class="kc-tag"><i></i>KILLCAM<em>撃破者視点</em></div>
    <div class="kc-card">
      <div class="kc-by">あなたを倒した相手<em>KILLED BY</em></div>
      <div class="kc-name">${k.boss ? `<span class="kc-boss">BOSS</span>` : ''}${esc(k.name || '不明')}${k.bossTitle ? `<small>${esc(k.bossTitle)}</small>` : k.faction ? `<small>${esc(k.faction)}</small>` : ''}</div>
      <div class="kc-row"><span>武器</span><b>${esc(R.weapon || '—')}</b></div>
      <div class="kc-row"><span>弾薬</span><b>${esc(R.ammo || '—')}</b></div>
      <div class="kc-row"><span>距離</span><b>${R.dist != null ? `${R.dist} m` : '—'}</b></div>
      <div class="kc-row"><span>致命部位</span><b>${esc(R.partLabel || '—')}${R.bled ? '（出血）' : ''}</b></div>
      ${R.bled ? '' : `<div class="kc-row"><span>防護</span><b>${prot}</b></div>`}
    </div>
    <div class="kc-skip"><kbd>Space</kbd> / クリックでスキップ</div>`;
  el.classList.remove('kc-out');
  void el.offsetWidth;
  el.classList.add('kc-show');
  return el;
}

function hideOverlay() {
  const el = document.getElementById('gz-killcam');
  if (el) el.classList.remove('kc-show');
}

/**
 * Per-frame (state 'dying'). dt is the (possibly slowed) frame dt.
 * Returns true when it ended the raid (caller must return).
 */
export function killcamUpdate(g, dt) {
  const K = g.killcam;
  if (!K || !K.armed || K.ended) return false;
  const raw = dt / (g.slowMo || 1);
  if (!K.on) {
    if (g.dyingT < KC_DELAY) return false;
    K.on = true; K.t = 0;
    const tp = K.target.pos;
    K.orbit0 = Math.atan2(K.deathEye.x - tp.x, K.deathEye.z - tp.z);
    K.camPos.copy(K.deathEye);
    K.look.set(tp.x, tp.y + 1.3, tp.z);
    K.el = overlay(g);
    g.slowMo = KC_SLOW;
    g.audio?.setMuffle?.(0.75);
    g.audio?.sfx?.('uiClick', { volume: 0.5 });
    g.hud?.show?.(false);
  }
  K.t += raw;
  const I = g.input;
  const skip = K.t > 0.35 && (I.just.has('Space') || I.just.has('Enter') || I.just.has('Mouse0') || I.just.has('Escape'));
  if (skip || K.t >= KC_LEN) {
    K.ended = true; K.on = false; g.slowMo = 1; hideOverlay();
    g.endRaid('killed');
    return true;
  }
  return false;
}

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _m = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0);

/** After the normal camera code: override the camera while the killcam runs. */
export function killcamCamera(g, cam) {
  const K = g.killcam;
  if (!K || !K.on) return;
  const tp = K.target.pos, t = K.t;
  const chest = _w.set(tp.x, tp.y + 1.3 - (K.target.crouch || 0) * 0.4, tp.z);
  const dist = Math.max(1, K.deathEye.distanceTo(chest));
  let fov;
  if (t < PHASE_ZOOM) {
    // from where we fell: zoom in on the shooter
    K.camPos.copy(K.deathEye);
    const zk = ease(clamp(t / 1.1, 0, 1));
    const tight = clamp(2 * Math.atan(1.6 / dist) * 180 / Math.PI, 7, 60);
    fov = 72 + (tight - 72) * zk;
  } else {
    // fly to the shooter and slowly orbit them
    const k = ease(clamp((t - PHASE_ZOOM) / 1.8, 0, 1));
    const a = K.orbit0 + (t - PHASE_ZOOM) * 0.32;
    _v.set(tp.x + Math.sin(a) * 3.4, tp.y + 1.95, tp.z + Math.cos(a) * 3.4);
    // keep the orbit point out of walls
    const ph = g.phys;
    if (ph?.raycast) {
      const dx = _v.x - chest.x, dy = _v.y - chest.y, dz = _v.z - chest.z, L = Math.hypot(dx, dy, dz);
      const hit = ph.raycast(chest.x, chest.y, chest.z, dx / L, dy / L, dz / L, L);
      if (hit && hit.t < L) _v.set(chest.x + dx / L * Math.max(0.6, hit.t - 0.3), chest.y + dy / L * Math.max(0.6, hit.t - 0.3), chest.z + dz / L * Math.max(0.6, hit.t - 0.3));
    }
    K.camPos.lerpVectors(K.deathEye, _v, k);
    const tight = clamp(2 * Math.atan(1.6 / dist) * 180 / Math.PI, 7, 60);
    fov = tight + (58 - tight) * k;
  }
  K.look.lerp(chest, 0.25);
  cam.position.copy(K.camPos);
  _m.lookAt(K.camPos, K.look, _up);
  cam.quaternion.setFromRotationMatrix(_m);
  if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  const U = g.grade?.uniforms;
  if (U) {
    U.uDesat.value = 0.9;
    U.uHurt.value = 0.15;
    U.uDark.value = t < 0.3 ? 1 - t / 0.3 : t > KC_LEN - 0.5 ? clamp((t - (KC_LEN - 0.5)) / 0.5, 0, 1) : 0;
  }
  if (g.vm?.root) g.vm.root.visible = false;
}

// ---------------------------------------------------------- result screen
function recapHTML(R) {
  const k = R.killer || {};
  const causeTxt = R.bled ? '出血・負傷による死亡' : { shot: '銃撃', melee: '近接打撃', explosive: '爆発・投擲物' }[R.cause] || '負傷';
  const prot = R.bled || R.protectedBy == null ? (R.bled ? '—' : '防護なし（直撃）') : `${R.protectedBy === 'helmet' ? 'ヘルメット' : 'ボディアーマー'} — ${R.penetrated ? '貫通された' : '貫通せず（衝撃）'}`;
  const rows = (R.log || []).map((e) => `<tr class="${e.penetrated && e.protectedBy ? 'kr-pen' : ''}">
      <td>${Math.floor(e.t / 60)}:${String(Math.floor(e.t % 60)).padStart(2, '0')}</td>
      <td>${esc(PART_LABEL[e.part] || e.part)}</td>
      <td class="kr-dmg">${hpn(e.dmg)}${e.raw !== e.dmg ? `<small>/${hpn(e.raw)}</small>` : ''}</td>
      <td>${esc(e.ammo || '—')}</td>
      <td>${e.protectedBy ? (e.penetrated ? '<b class="kc-bad">貫通</b>' : '<b class="kc-ok">防護</b>') : '—'}</td>
      <td>${esc(e.who?.name || '不明')}${e.dist != null ? `<small>${e.dist}m</small>` : ''}</td></tr>`).join('');
  return `<div class="kr-recap">
    <h4>死亡記録<em>DEATH RECAP</em><span>被弾 ${R.hits} 回 · 総ダメージ ${hpn(R.totalDmg)}</span></h4>
    <div class="kr-grid">
      <div class="kr-killer">
        <span>あなたを倒した相手<em>KILLED BY</em></span>
        <b>${k.boss ? '<i class="kc-boss">BOSS</i>' : ''}${esc(k.name || (R.bled ? '出血' : '不明'))}</b>
        <small>${esc(k.bossTitle || k.faction || '')}</small>
      </div>
      <div class="kr-facts">
        <div><span>死因</span><b>${causeTxt}</b></div>
        <div><span>武器</span><b>${esc(R.weapon || '—')}</b></div>
        <div><span>弾薬</span><b>${esc(R.ammo || '—')}</b></div>
        <div><span>距離</span><b>${R.dist != null ? `${R.dist} m` : '—'}</b></div>
        <div><span>致命部位</span><b>${esc(R.partLabel || '—')}${R.lastDmg ? ` · ${hpn(R.lastDmg)} dmg` : ''}</b></div>
        <div><span>防護</span><b>${prot}</b></div>
      </div>
    </div>
    ${rows ? `<table class="kr-log"><thead><tr><th>時刻</th><th>部位</th><th>ダメージ</th><th>弾薬・手段</th><th>防具</th><th>攻撃者</th></tr></thead><tbody>${rows}</tbody></table>` : '<div class="gz-res-none">被弾記録なし</div>'}
  </div>`;
}

export function showDeathRecap(root, R) {
  hideOverlay();
  if (!root || !R) return;
  const host = root.querySelector('.gz-res-stats') || root.querySelector('.gz-res-banner');
  if (host) host.insertAdjacentHTML('afterend', recapHTML(R));
}
