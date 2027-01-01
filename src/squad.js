// ============================================================
// GREYZONE — hireable AI squadmates (味方AI部隊).
// Up to 2 contractors per raid, hired in the deploy dialog (src/ui/squad-ui.js) and paid at raid start.
// In raid they are regular Bots (src/bots.js) of faction 'player' — so enemies perceive / hear / shoot them,
// they never target the player, and their bullets pass through the player (main.js fireBullet) — steered by
// an AllyCtl through the `bot.ctl` hook (same mechanism as the boss squads in src/bosses.js).
// Orders: follow (追従) / hold (待機) / move to the crosshair point (指定地点). The medic patches you up when
// it is quiet. Allies that are alive near you when you extract bring back a small share of loot.
// 瀕死 (downed): at 0 HP an ally goes down for BLEED_T s instead of dying (max MAX_REVIVES revives per raid). Enemies ignore it,
// further hits only shorten the time left, hold [F] within 1.8 m for REVIVE_T s to get it up (every ally does it for the other, the medic faster).
// Two allies look after each other: while one bandages, gets the other up or lies on the ground, his mate stands between him and the enemy.
// The player is got up in the same way on going down while a mate is alive (src/player-down.js).
// Everybody carries bandages and a kit (aid = HP they can restore on themselves): hurt or bleeding they break contact, get out of sight, crouch and
// patch themselves up. Downed and left in peace for SELF_UP_T s, they get back up by themselves (once a raid).
// Dead allies drop nothing (contract gear) and never count as player kills; their kills don't count for tasks.
// ============================================================
import { sellValue } from './inventory.js';
import { earn, spend } from './econ-funds.js';
import { addShare } from './raid-ledger.js';
import { hpPool } from './hp-scale.js';
import * as THREE from 'three';
import { KINDS } from './bots.js';
import { generateLoot, newItem } from './inventory.js';
import { ITEMS } from './items.js';
import { playerLevel } from './progress.js';
import { bindKey } from './settings.js';
import { clamp, rand, pick } from './utils.js';
import { terrainH } from './terrain.js';
import { getUp } from './player-down.js';

const MAX_HIRE = 2;
const STORE = 'greyzone_squad';
const ALLY_COL = '#6fd3c8';
const BLEED_T = 60, REVIVE_T = 4, MEDIC_REVIVE_T = 3.5, BUDDY_REVIVE_T = 5.5, MAX_REVIVES = 3, REVIVE_R = 1.8, SELF_UP_T = 12, AID_RATE = 24;

// ---------------------------------------------------------------- roster (original contractors)
// K: bot kind definition registered into bots.js KINDS as `ally_<id>`.
export const ROSTER = {
  rookie: {
    callsign: '雛鳥', en: 'FLEDGLING', role: '新兵', aid: 500, roleEn: 'ROOKIE', tier: 1, price: 20000, cut: 6000, lv: 1,
    desc: '安価な見習い。装備は軽く腕も未熟だが、弾除けにはなる。',
    K: { weapons: [['w_vk5', 3], ['w_s12', 2], ['w_px9', 1]], armor: [['ar_soft', 3], ['ar_inner', 1]], helmet: [['hm_bump', 1]], aim: 0.05, react: [0.45, 0.8], view: 40, hp: 1.25, burst: [1, 3], courage: 0.5, color: 0x55584a, pants: 0x3a3c34 },
  },
  assault: {
    callsign: '疾風', en: 'GALE', role: '突撃手', aid: 900, roleEn: 'ASSAULT', tier: 2, price: 70000, cut: 18000, lv: 3,
    desc: '前に出て撃ち合う突撃要員。カービンと板入りベスト。',
    K: { weapons: [['w_kr556', 4], ['w_rx9', 1]], armor: [['ar_plate', 2], ['ar_patrol', 1]], helmet: [['hm_ball', 1]], aim: 0.032, react: [0.3, 0.55], view: 50, hp: 1.5, burst: [3, 6], courage: 0.85, color: 0x3c4436, pants: 0x2c3128 },
  },
  medic: {
    callsign: '白樺', en: 'BIRCH', role: '衛生兵', aid: 900, roleEn: 'MEDIC', tier: 2, price: 90000, cut: 22000, lv: 5,
    desc: '戦闘が止むと駆け寄って治療・止血してくれる（治療量に上限あり）。', medic: 260,
    K: { weapons: [['w_rx9', 2], ['w_vk5', 1]], armor: [['ar_patrol', 2], ['ar_soft', 1]], helmet: [['hm_ball', 1]], aim: 0.038, react: [0.35, 0.6], view: 46, hp: 1.45, burst: [2, 4], courage: 0.6, color: 0x4a4e44, pants: 0x34372f },
  },
  marksman: {
    callsign: '梟', en: 'OWL', role: '狙撃手', aid: 750, roleEn: 'MARKSMAN', tier: 3, price: 180000, cut: 26000, lv: 10,
    desc: '遠距離の精密射撃。視界が広く、敵を先に見つける。',
    K: { weapons: [['w_mr762', 3], ['w_lr84', 1]], glass: true, armor: [['ar_plate', 1]], helmet: [['hm_ball', 1]], aim: 0.012, react: [0.35, 0.6], view: 95, hp: 1.3, burst: [1, 2], courage: 0.7, color: 0x4e5338, pants: 0x3a3e2b },
  },
  gunner: {
    callsign: '岩壁', en: 'BULWARK', role: '機関銃手', aid: 1200, roleEn: 'GUNNER', tier: 4, price: 320000, cut: 37000, lv: 18,
    desc: '軽機関銃と重装甲。制圧射撃で敵を釘付けにする。',
    K: { weapons: [['w_lm556', 1]], armor: [['ar_heavy', 2], ['ar_assault', 1]], helmet: [['hm_heavy', 1]], ammo: 'a_556ap', aim: 0.026, react: [0.25, 0.45], view: 55, hp: 1.8, burst: [6, 12], courage: 1, color: 0x33372f, pants: 0x262922 },
  },
  elite: {
    callsign: '黒鷲', en: 'BLACK EAGLE', role: '上級護衛', aid: 1500, roleEn: 'ELITE GUARD', tier: 4, price: 1000000, cut: 0, lv: 1, noShare: true,
    desc: '少し丈夫な精鋭の護衛。黒と金の装備と専用の掛け声。戦利品は持ち帰らない。',
    lines: { join: '黒鷲、護衛に就く。背中は預かった。', follow: ['影のように付く。', '鷲の目で見ている。'], hold: ['ここは一歩も通さない。', '持ち場は守り切る。'], move: ['先行する、道は開ける。', '鷲が飛ぶ、続け。'] },
    K: { weapons: [['w_lm556', 1]], armor: [['ar_heavy', 1]], helmet: [['hm_heavy', 1]], ammo: 'a_556ap', aim: 0.02, react: [0.22, 0.4], view: 60, hp: 2.1, burst: [4, 10], courage: 1, color: 0x17181a, pants: 0x101112 },
  },
};
export const ROSTER_ORDER = ['rookie', 'assault', 'medic', 'marksman', 'gunner', 'elite'];
export const TIER_LABEL = ['', 'Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ'];
for (const [id, r] of Object.entries(ROSTER)) {
  KINDS['ally_' + id] = { name: `「${r.callsign}」`, faction: 'player', head: 0x8a6c55, hat: 'helmet', ...r.K };
}

// ---------------------------------------------------------------- hire list (persisted, per raid)
export function hiredList() {
  try { const v = JSON.parse(localStorage.getItem(STORE) || '[]'); return Array.isArray(v) ? v.filter((id) => ROSTER[id]).slice(0, MAX_HIRE) : []; } catch (e) { return []; }
}
export function setHired(list) { try { localStorage.setItem(STORE, JSON.stringify(list.filter((id) => ROSTER[id]).slice(0, MAX_HIRE))); } catch (e) { /* */ } }
export const hireCost = (list = hiredList()) => list.reduce((s, id) => s + (ROSTER[id]?.price || 0), 0);
export { MAX_HIRE };

// ---------------------------------------------------------------- look
const MAT = new Map();
const mat = (c, e = 0) => { const k = c + ':' + e; if (!MAT.has(k)) MAT.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, emissive: e ? c : 0, emissiveIntensity: e })); return MAT.get(k); };
const BOX = new THREE.BoxGeometry(1, 1, 1);
function decorate(b, elite) {
  const { torso, head } = b.m;
  const band = (parent, x, y, z, sx, sy, sz, e = 0) => { const o = new THREE.Mesh(BOX, mat(elite ? 0xc9a24a : 0x4fb8ac, e)); o.scale.set(sx, sy, sz); o.position.set(x, y, z); parent.add(o); return o; };
  band(torso, 0.2, 0.46, 0.0, 0.05, 0.07, 0.16);      // left shoulder IFF patch
  band(torso, -0.2, 0.46, 0.0, 0.05, 0.07, 0.16);
  band(head, 0, 0.2, -0.1, 0.06, 0.04, 0.06, 1.6);   // helmet IR strobe (glows)
}

// ---------------------------------------------------------------- movement helper (own path, independent of bot.path)
function steer(b, st, x, z, speed, dt) {
  const nav = b.mgr.nav;
  const dx = x - b.pos.x, dz = z - b.pos.z, d = Math.hypot(dx, dz);
  if (d < 0.5) { st.path = null; return true; }
  if (nav.lineWalkable(b.pos.x, b.pos.z, x, z)) { st.path = null; b.moveDir = { x: dx / d, z: dz / d, speed }; return false; }
  st.repath = (st.repath || 0) - dt;
  if (!st.path || st.repath <= 0 || Math.hypot((st.goal?.x ?? 1e9) - x, (st.goal?.z ?? 1e9) - z) > 3) {
    st.path = nav.findPath(b.pos.x, b.pos.z, x, z, 4000); st.pathI = 1; st.repath = 1.0; st.goal = { x, z };
  }
  if (!st.path) { b.moveDir = null; return false; }
  while (st.pathI < st.path.length) {
    const p = st.path[st.pathI];
    const px = p.x - b.pos.x, pz = p.z - b.pos.z, pd = Math.hypot(px, pz);
    if (pd < 0.6) { st.pathI++; continue; }
    b.moveDir = { x: px / pd, z: pz / pd, speed };
    return false;
  }
  st.path = null; b.moveDir = null;
  return true;
}

const CALM = new Set(['patrol', 'idle', 'alert', 'search']);
const FIGHT = new Set(['combat', 'cover']);
// formation slots behind the player: side (+ = right), back
const SLOTS = [{ s: -2.3, b: 2.4 }, { s: 2.3, b: 2.4 }];
const STATE_LABEL = { follow: '追従', hold: '待機', move: '移動', fight: '交戦', heal: '治療中', down: '瀕死', dead: '戦死', out: '脱出' };

// ---------------------------------------------------------------- per-ally controller
class AllyCtl {
  constructor(dir, member, slot) { this.dir = dir; this.mem = member; this.slot = slot; this.st = {}; this.heardT = -99; this.holdPt = null; this.arrived = false; }

  anchor(b) {
    const D = this.dir, P = D.game.player, nav = b.mgr.nav;
    let x, z;
    if (D.order === 'hold' && this.holdPt) { x = this.holdPt.x; z = this.holdPt.z; }
    else if (D.order === 'move' && D.movePt) { x = D.movePt.x + (this.slot.s > 0 ? 1.6 : -1.6); z = D.movePt.z + (this.slot.s > 0 ? 0.8 : -0.8); }
    else {
      const h = D.heading, fx = -Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
      x = P.pos.x + rx * this.slot.s - fx * this.slot.b; z = P.pos.z + rz * this.slot.s - fz * this.slot.b;
      if (!nav.walkable(x, z) || !nav.lineWalkable(P.pos.x, P.pos.z, x, z)) { x = P.pos.x - fx * 1.8; z = P.pos.z - fz * 1.8; }
    }
    const C = D.order === 'move' ? null : this.ward(b);      // a mate who cannot defend himself: stand on the enemy's side of him
    if (C) { const E = b.lastSeen || { x: C.x - Math.sin(D.heading) * 10, z: C.z - Math.cos(D.heading) * 10 }, a = Math.atan2(E.x - C.x, E.z - C.z); for (const o of [0, 0.7, -0.7, 1.4, -1.4]) { const px = C.x + Math.sin(a + o) * 2.4, pz = C.z + Math.cos(a + o) * 2.4; if (nav.walkable(px, pz) && nav.lineWalkable(C.x, C.z, px, pz)) { x = px; z = pz; break; } } }
    if (!nav.walkable(x, z)) { const k = nav.nearestWalkable(x, z, 8); if (k >= 0) { const c = nav.center(k); x = c.x; z = c.z; } }
    return { x, z };
  }

  /** The mate to be covered right now: downed, bandaging, or bent over somebody (within 25 m). */
  ward(b) {
    const P = this.dir.game.player; if (P.downed && Math.hypot(P.pos.x - b.pos.x, P.pos.z - b.pos.z) < 30) return P.pos;
    for (const m of this.dir.members) { const o = m.bot; if (!o || o === b || !o.alive || Math.hypot(o.pos.x - b.pos.x, o.pos.z - b.pos.z) > 25) continue; if (m.downed || (o.ctl.care && !o.ctl.care.pt) || o.ctl.reviving) return o.pos; }
    return null;
  }

  update(b, dt, tgt) {
    const D = this.dir, g = D.game, P = g.player;
    if (g.state !== 'raid' && g.state !== 'dying') return undefined;
    if (CALM.has(b.state)) b.setState('squad');
    const A = this.anchor(b);
    const dA = Math.hypot(A.x - b.pos.x, A.z - b.pos.z);
    this.mem.status = D.order;
    if (this.reviveDuty(b, dt)) return this.healFace;
    if (this.selfCare(b, dt)) return this.care.pt ? null : (b.lastSeen && g.time - b.lastSeenT < 12 ? b.lastSeen : undefined);
    if (FIGHT.has(b.state)) {
      this.mem.status = 'fight';
      const since = g.time - b.lastSeenT;
      if (!b.visible && since > 2.5) {
        // lost contact: don't chase across the map — hold, then regroup
        b.path = null;
        if (since > 7 || dA > (D.order === 'hold' ? 4 : 16)) { b.setState('squad'); b.awareness = 0.5; return undefined; }
        b.moveDir = null;
        return b.lastSeen || undefined;
      }
      // leash: keep near the anchor while fighting
      if (D.order === 'hold') {
        if (dA > 2.5) steer(b, this.st, A.x, A.z, 2.6, dt); else b.moveDir = null;
        b.wantCrouch = true;
      } else if (dA > (D.order === 'move' ? 12 : this.ward(b) ? 3 : 22)) steer(b, this.st, A.x, A.z, 3.8, dt);
      return undefined;
    }
    if (b.state !== 'squad') return undefined;
    // ---- calm: medic duty, formation, watch sounds
    if (this.medic(b, dt)) return this.healFace;
    if (b.lastSeen && b.lastSeenT !== this.heardT && g.time - b.lastSeenT < 6) { this.heardT = b.lastSeenT; this.lookT = 3; this.look = { ...b.lastSeen }; }
    this.lookT = (this.lookT || 0) - dt;
    let face = this.lookT > 0 ? this.look : null;
    if (D.order === 'follow' && dA > 70 && D.teleport(b, A)) return null;
    if (dA > 1.0) {
      const sp = D.order === 'follow' ? clamp(dA * 0.9, 1.3, dA > 6 ? 5.0 : 3.4) : clamp(dA, 1.3, 4.2);
      steer(b, this.st, A.x, A.z, sp, dt);
      this.arrived = false;
      if (b.moveDir && !face) return null;
    } else {
      b.moveDir = null;
      if (D.order === 'move' && !this.arrived) { this.arrived = true; D.onArrive(this); }
      if (!face) {
        // watch our sector: outward from the player's heading
        const la = D.heading + Math.PI + (this.slot.s > 0 ? -1.0 : 1.0) * (D.order === 'follow' ? 0.5 : 1.3);
        face = { x: b.pos.x - Math.sin(la) * 6, z: b.pos.z - Math.cos(la) * 6 };
      }
    }
    return face;
  }

  /** How badly off: 1 = unhurt. Head and chest count for themselves, they are what one dies of. */
  shape(b) { const H = b.health, p = H.parts, f = (q) => (q ? q.hp / q.max : 1); return Math.min(H.total / H.max, (f(p.head) + 1) / 2, (f(p.thorax) + 0.35) / 1.35); }

  /** Out of the enemy's sight, a few metres away: the nearest such place that can be walked to (null: none). */
  hideout(b) {
    const g = this.dir.game, nav = b.mgr.nav, E = b.lastSeen; if (!E) return null;
    const hid = (x, z) => !g.phys.los(E.x, E.y, E.z, x, b.pos.y + 0.9, z), t0 = Math.random() * 6.28; if (hid(b.pos.x, b.pos.z)) return { x: b.pos.x, z: b.pos.z };
    for (const d of [2.5, 4, 6, 8.5, 11]) for (let i = 0; i < 12; i++) { const a = t0 + i * Math.PI / 6, x = b.pos.x + Math.sin(a) * d, z = b.pos.z + Math.cos(a) * d; if (nav.walkable(x, z) && nav.lineWalkable(b.pos.x, b.pos.z, x, z) && hid(x, z)) return { x, z }; }
    return null;
  }

  /** Patch oneself up: break contact when it gets bad, crouch out of sight, bandage, go on. True while at it. */
  selfCare(b, dt) {
    const D = this.dir, g = D.game, mem = this.mem, H = b.health; let C = this.care; this.careCd = (this.careCd || 0) - dt;
    const stop = (cd) => { this.care = null; this.careCd = cd; if (this.healing === b) this.healing = null; b.wantCrouch = false; return false; };
    if (!C) {
      if (mem.aid <= 0 || this.careCd > 0 || this.reviving) return false;
      const k = this.shape(b), fight = FIGHT.has(b.state), away = g.time - b.lastSeenT > 0.8;
      if (!(H.bleeding || k < (fight ? (b.visible ? 0.5 : 0.75) : 0.93))) return false;
      if (fight && b.visible && k > 0.5) return false;      // only a scratch: finish the fight first
      const pt = fight && !(away && !b.visible) ? this.hideout(b) : null; if (fight && b.visible && !pt) { this.careCd = 1.5; return false; }      // nowhere to hide: shoot back
      C = this.care = { pt, t: 0, acc: 0, snd: 0 }; this.healing = b; if (fight || k < 0.6) D.radio(mem, pick(['被弾した、手当てする！', '包帯を巻く、援護を頼む！', '下がって止血する！']));
    }
    C.t += dt; mem.status = 'heal';
    if (C.pt) {      // running for it
      if (steer(b, this.st, C.pt.x, C.pt.z, 5.2, dt) || C.t > 4) { C.pt = null; C.t = 0; b.moveDir = null; } else return true;
    }
    if (b.visible && C.t > 0.4) { if (this.shape(b) > 0.45) return stop(3); C.pt = this.hideout(b); C.t = 0; if (!C.pt) return stop(3); return true; }      // found: up and shooting again, or further back
    b.moveDir = null; b.wantCrouch = true; b.fireCd = Math.max(b.fireCd || 0, 0.25); C.acc += dt;      // both hands are busy
    if ((C.snd -= dt) <= 0) { C.snd = 2.6; g.audio.sfx('bandage', { pos: b.pos, volume: 0.7 }); }
    if (H.bleeding && C.acc > 1) { H.bleeding = false; mem.aid -= 8; }
    if (C.acc > 0.8) { const used = H.heal(Math.min(mem.aid, AID_RATE * dt)); mem.aid -= used; if (C.acc > 2.5 && !C.fix) { C.fix = true; if (H.restoreOne()) mem.aid -= 15; } if (!(used > 0) && C.acc > 3 && !H.bleeding) return stop(2); }
    if (mem.aid <= 0) { D.radio(mem, '手当ての道具が尽きた！'); return stop(9); }
    if (!H.bleeding && H.total >= H.max - 2) return stop(2);
    return true;
  }

  /** Medic: walk to the most hurt squad member (player first) when it's quiet and heal them. */
  medic(b, dt) {
    const D = this.dir, g = D.game, P = g.player, mem = this.mem;
    const key = mem.medic > 0 ? 'medic' : 'aid'; if (this.care) return false;
    if (!(mem[key] > 0) || D.hotT > 0 || D.order === 'move') { this.healing = null; return false; }
    const need = (h) => h.bleeding || h.total < h.max - 6;
    let who = null;
    if (key === 'medic' && P.alive && !P.downed && need(P.health) && Math.hypot(P.pos.x - b.pos.x, P.pos.z - b.pos.z) < 30) who = P;
    else for (const m of D.members) if (m.bot && m.bot.alive && m.bot !== b && !m.downed && need(m.bot.health) && (key === 'medic' || this.shape(m.bot) < 0.85 || !(m.aid > 0)) && m.bot.pos.distanceTo(b.pos) < 30) { who = m.bot; break; }
    if (!who) { if (this.healing) { this.healing = null; D.radio(mem, '処置完了。'); } return false; }
    if (this.healing !== who) { this.healing = who; this.healAcc = 0; D.radio(mem, who === P ? '治療する、動くな。' : `${who.name}の手当てをする。`); }
    const d = Math.hypot(who.pos.x - b.pos.x, who.pos.z - b.pos.z);
    this.healFace = { x: who.pos.x, z: who.pos.z, y: who.pos.y + 0.9 };
    if (d > 1.7) { steer(b, this.st, who.pos.x, who.pos.z, clamp(d, 1.5, 4.6), dt); return true; }
    b.moveDir = null;
    mem.status = 'heal';
    const H = who.health, amt = Math.min(mem[key], (key === 'medic' ? 20 : 14) * dt);
    const used = H.heal(amt);
    mem[key] -= Math.max(used, amt * 0.25);
    this.healAcc += dt;
    if (H.bleeding && this.healAcc > 1.0) { H.bleeding = false; mem[key] -= 10; }
    if (this.healAcc > 0.9 && !this.sndT) { this.sndT = 1; g.audio.sfx('bandage', { pos: who.pos, volume: 0.7 }); }
    if (this.healAcc > 4) { this.healAcc = 0.6; this.sndT = 0; }
    if (!(mem[key] > 0)) D.radio(mem, key === 'medic' ? '医療品が尽きた！' : '手当ての道具が尽きた！');
    return true;
  }

  /** Can the enemy last seen fire at this spot (or at b now)? */
  exposed(b, p) { const g = this.dir.game, E = b.lastSeen; return b.visible || (!!E && g.time - b.lastSeenT < 10 && g.phys.los(E.x, E.y, E.z, p.x, p.y + 0.6, p.z)); }

  /** Walk to a downed teammate and get them up: when it is quiet, or in a fight while the spot is out of the enemy's sight. */
  reviveDuty(b, dt) {
    const D = this.dir, mem = this.mem;
    let who = null;
    const P = D.game.player, you = P.downed ? (D.you = Object.assign(D.you || { isPlayer: true, bot: P }, { downed: true, downT: P.downed.t })) : null;      // the player comes first, and from further away
    if (you && Math.hypot(P.pos.x - b.pos.x, P.pos.z - b.pos.z) < 120 && (D.hotT <= 0 || you.downT < 26 || !this.exposed(b, P.pos)) && !D.members.some((o) => o !== mem && !o.downed && o.bot?.alive && o.bot.ctl?.reviving === you)) who = you;
    else if (!(b.health.bleeding && this.shape(b) < 0.5)) for (const m of D.members) if (m.downed && m.bot !== b && (D.hotT <= 0 || m.downT < 14 || !this.exposed(b, m.bot.pos)) && !D.members.some((o) => o !== mem && o.bot?.ctl?.reviving === m) && m.bot.pos.distanceTo(b.pos) < 40 && (!who || m.bot.pos.distanceTo(b.pos) < who.bot.pos.distanceTo(b.pos))) who = m;
    if (!who) { this.reviving = null; return false; }
    if (this.reviving !== who) { this.reviving = who; this.reviveAcc = 0; D.radio(mem, who.isPlayer ? pick(['待ってろ、今起こす！', 'しっかりしろ、すぐ行く！']) : `${who.bot.name}、今行く！ 持ちこたえろ。`); }
    const d = Math.hypot(who.bot.pos.x - b.pos.x, who.bot.pos.z - b.pos.z);
    this.healFace = { x: who.bot.pos.x, z: who.bot.pos.z, y: who.bot.pos.y + 0.3 };
    if (d > 1.4) { steer(b, this.st, who.bot.pos.x, who.bot.pos.z, clamp(d, 1.5, 4.8), dt); return true; }
    b.moveDir = null; mem.status = 'heal';
    this.reviveAcc += dt;
    if (this.sndR === undefined || (this.sndR -= dt) <= 0) { this.sndR = 2.4; D.game.audio.sfx('bandage', { pos: who.bot.pos, volume: 0.7 }); }
    if (D.hotT > 0) b.wantCrouch = true; b.fireCd = Math.max(b.fireCd || 0, 0.25);
    if (this.reviveAcc >= this.reviveT()) { this.reviving = null; if (who.isPlayer) { getUp(P, b); D.radio(mem, pick(['立てるか？ まだ終わってないぞ。', 'よし、動けるな。離れるなよ。'])); } else D.revive(who, b); }
    return true;
  }
  reviveT() { return this.mem.medic != null ? MEDIC_REVIVE_T : BUDDY_REVIVE_T; }

  /** Called by bots.js update() while `downed`: lie there, bleed out, then die for real. */
  updateDowned(b, dt) {
    const D = this.dir, mem = this.mem;
    b.updateDead(dt);                       // reuse the fall pose (deathT stops at 1.2)
    b.hurtT -= dt; b.moveDir = null; b.visible = false;
    // while somebody's hands are on him the bleeding clock stands still (else he dies half way through being got up)
    const tended = (D.rv?.mem === mem && D.game.time - D.rv.heldAt < 0.2) || D.members.some((o) => { const h = o.bot; return o !== mem && !o.downed && h?.alive && h.ctl?.reviving === mem && h.ctl.reviveAcc > 0 && Math.hypot(h.pos.x - b.pos.x, h.pos.z - b.pos.z) < 1.6; });
    if (!tended) mem.downT -= dt;
    if (!mem.selfUp) { mem.selfT = (mem.selfT || 0) + dt * (D.hotT > 0 ? 0.4 : 1); if (mem.selfT >= SELF_UP_T) { mem.selfUp = true; D.revive(mem, b); return; } }      // ties it off and gets up, once per raid (slower under fire)
    if (mem.downT <= 0) D.realDie(mem, null, 'thorax', true);
  }

  onDeath(b, attacker, part, bled) {
    const D = this.dir, g = D.game, P = g.player, mem = this.mem;
    mem.status = 'dead'; mem.dead = true;
    if (bled) g.hud.toast(`味方が失血死した — ${mem.r.role}${b.name}`, 'warn');
    else if (attacker === P) { g.hud.toast(`味方を殺害した — ${mem.r.role}${b.name}（契約料は返金されない）`, 'bad'); }
    else g.hud.toast(`味方が倒れた — ${mem.r.role}${b.name}${attacker?.name ? `（${attacker.name}）` : ''}`, 'warn');
    g.hud.killFeed(`✚ ${b.name} 戦死`);
  }
}

// ---------------------------------------------------------------- director (game.squad)
export class SquadDirector {
  constructor(game) {
    this.game = game;
    this.members = [];
    this.order = 'follow';
    this.heading = 0;
    this.movePt = null;
    this.hotT = 0;
    this.el = null;
    this.radioT = 0;
    this.ffT = 0;
    // allies' kills show in the kill feed (they never count as player kills: main.js only counts attacker === player)
    const orig = game.onBotKilled.bind(game);
    game.onBotKilled = (bot, attacker, part) => {
      orig(bot, attacker, part);
      if (attacker?.ally && bot && !bot.ally) {
        const m = this.members.find((x) => x.bot === attacker);
        if (m) m.kills++;
        game.hud?.killFeed?.(`${attacker.name} が ${bot.name} を倒した`);
      }
    };
  }

  get alive() { return this.members.filter((m) => m.bot?.alive && !m.downed); }   // standing allies only (downed ones can't fight / follow / take orders)

  /** startRaid hook (after the map population): charge the contracts and spawn allies next to the player. */
  onRaidStart() {
    const g = this.game, P = g.profile, pl = g.player;
    this.clearFx();
    this.members = []; this.order = 'follow'; this.movePt = null; this.hotT = 0; this.result = null;
    this.heading = pl.yaw;
    if (g.scavRun || g.ticketRun) { this.ensureEl(); this.renderPanel(); return; }   // scavenger runs (src/scav.js) go solo
    const lv = playerLevel(P);
    let i = 0;
    for (const id of hiredList()) {
      const r = ROSTER[id];
      if (lv < r.lv) { g.hud.toast(`${r.role}「${r.callsign}」は Lv.${r.lv} から雇用可能`, 'warn'); continue; }
      if (P.money < r.price) { g.hud.toast(`資金不足：${r.role}「${r.callsign}」を雇えなかった`, 'warn'); continue; }
      const slot = SLOTS[i % SLOTS.length];
      const h = pl.yaw, fx = -Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
      const b = g.bots.spawn('ally_' + id, pl.pos.x + rx * slot.s - fx * slot.b, pl.pos.z + rz * slot.s - fz * slot.b, { x: pl.pos.x, z: pl.pos.z });
      if (!b) continue;
      spend(P, r.price, 'escort');
      i++;
      const mem = { id, r, bot: b, status: 'follow', dead: false, downed: false, downT: 0, revives: 0, kills: 0, medic: r.medic ?? null, aid: r.aid || 0 };
      this.setupBot(b, mem, slot);
      this.members.push(mem);
    }
    if (this.members.length) {
      P.save();
      setTimeout(() => this.radio(this.members[0], this.members[0].r.lines?.join || `${this.members.length > 1 ? '部隊' : '単独'}合流、指示を待つ。`), 1800);
    }
    this.ensureEl();
    this.renderPanel(true);
  }

  setupBot(b, mem, slot) {
    const g = this.game;
    b.ally = true;
    b.callsign = mem.r.callsign;
    b.yaw = g.player.yaw + Math.PI;
    b.twNades = 0;                           // contractors never throw grenades (src/throwables.js)
    b.rig = null;
    b.awareness = 0;
    b.ctl = new AllyCtl(this, mem, slot);
    b.setState('squad');
    decorate(b, mem.id === 'elite');
    // friendly fire from the player: damage applies, warning instead of retaliation (hostileTo(player) is false)
    const hurt = b.hurt.bind(b);
    b.hurt = (part, res, from, attacker) => {
      if (attacker === g.player && b.alive && g.time - this.ffT > 2.5) {
        this.ffT = g.time;
        g.hud.toast(`味方に命中！ 撃つな — ${mem.r.role}${b.name}`, 'warn');
        this.radio(mem, pick(['撃つな、味方だ！', 'おい、こっちを撃つな！', '誤射だ！ 気をつけろ！']));
      }
      if (mem.downed && b.alive) {   // a stray round does not finish a mate on the ground: it costs him time to be saved in
        if (BLEED_T - mem.downT < 1.5 && attacker !== g.player) return;   // rest of the burst that brought him down
        const cost = clamp((res?.dmg || 30) * 0.12, 3, 18); b.hurtT = 0.2;
        if (attacker === g.player) mem.downT -= cost; else mem.downT = Math.min(mem.downT, Math.max(12, mem.downT - cost / 2));   // the enemy's stray rounds always leave time to get him up; the bleeding goes on
        if (mem.downT <= 0) this.realDie(mem, attacker, part);
        return;
      }
      hurt(part, res, from, attacker);
    };
    // death: contract gear is not lootable and never reaches the kill/task hooks (main.js onBotKilled)
    b.die = (attacker, part) => {
      if (!b.alive) return;
      if (!mem.downed && (mem.revives || 0) < MAX_REVIVES && g.state === 'raid') { this.goDown(mem, attacker); return; }   // 瀕死 instead of dying
      this.realDie(mem, attacker, part);
    };
  }

  /** The real death (also bleed-out, which hits while downed bring closer). Contract gear is not lootable and never reaches the kill/task hooks. */
  realDie(mem, attacker, part, bled = false) {
    const b = mem.bot, g = this.game;
    if (!b.alive) return;
    const was = mem.downed;
    mem.downed = false; b.downed = false;
    b.alive = false; b.deathT = was ? 1.3 : 0; b.vel.set(0, 0, 0);   // already lying → no second fall
    if (!was) b.fallDir = Math.random() < 0.5 ? 1 : -1;
    g.audio.sfx('death', { pos: b.eyePos(new THREE.Vector3()) });
    b.loot = null;
    b.ctl.onDeath(b, attacker, part, bled);
  }

  /** 0 HP → 瀕死: lie down, bleed out for BLEED_T s. Enemies drop the target (bots.js perceive skips `downed`). */
  goDown(mem, attacker) {
    const b = mem.bot, g = this.game, H = b.health;
    H.dead = false; H.killedPart = null; H.bleeding = false; H.bleedAcc = 0;
    for (const p of Object.values(H.parts)) if (p.hp <= 0) p.hp = 1;   // no part stays at zero while lying there
    mem.downed = true; mem.selfT = 0; mem.downT = BLEED_T; mem.status = 'down'; mem.revives = mem.revives || 0;
    b.downed = true; b.deathT = 0; b.vel.set(0, 0, 0); b.moveDir = null; b.path = null; b.visible = false; b.target = null; b.wantCrouch = false;
    b.fallDir = Math.random() < 0.5 ? 1 : -1;
    b.ctl.healing = null; b.ctl.reviving = null; b.ctl.care = null;
    if (this.rv?.mem === mem) this.rv = null;
    const left = MAX_REVIVES - mem.revives;
    g.hud.toast(`味方が瀕死 — ${mem.r.role}「${mem.r.callsign}」（${BLEED_T}秒以内に蘇生を${left <= 1 ? '・最後の蘇生' : ''}）`, 'warn');
    this.radio(mem, pick(['やられた…！ 動けない…', 'くそ、足が…誰か…！', '被弾、ダウン…助けてくれ…']));
    this.renderPanel(true);
  }

  /** Get a downed ally back on its feet with ~35% HP on every part, bleeding stopped, previous order resumed. */
  revive(mem, by) {
    const b = mem.bot, g = this.game, H = b.health;
    if (!mem.downed || !b.alive) return;
    mem.downed = false; b.downed = false; mem.revives = (mem.revives || 0) + 1;
    H.dead = false; H.killedPart = null; H.bleeding = false; H.bleedAcc = 0;
    for (const p of Object.values(H.parts)) p.hp = Math.max(Math.round(p.max * 0.35), 3);
    b.m.body.rotation.x = 0; b.m.body.rotation.z = 0;   // undo the fall pose (animate() rebuilds the rest)
    b.deathT = 0; b.hurtT = 0; b.awareness = 0; b.target = null; b.visible = false; b.reactT = 0.5;
    b.path = null; b.ctl.st.path = null; b.ctl.arrived = false;
    if (b.ctl.holdPt) b.ctl.holdPt = { x: b.pos.x, z: b.pos.z };
    b.setState('squad');
    mem.status = this.order;
    const callsign = `「${mem.r.callsign}」`;
    g.hud.toast(by === g.player ? `${callsign}を蘇生した` : by === b ? `${callsign}が自力で立ち上がった` : `${callsign}が${by?.name || '仲間'}に蘇生された`, 'good');
    g.audio.sfx('bandage', { pos: b.pos, volume: 0.8 });
    this.radio(mem, pick(['助かった、まだやれる。', '感謝する。戦線に復帰する。', '立てる…行こう。']));
    this.renderPanel(true);
  }

  /** The player went down (player-down.js). */
  onPlayerDown() { const m = this.alive[0]; if (m) this.radio(m, pick(['やられたか！ 援護する！', '味方が倒れた！ 持ちこたえろ！'])); }

  /** main.js prompt hook: hold [F] near a downed ally for REVIVE_T s. Returns prompt html ('' if nothing to revive). */
  revivePrompt(dt, controls) {
    const g = this.game, P = g.player, I = g.input;
    let best = null, bd = REVIVE_R;
    if (P.alive !== false && !P.dead && g.state === 'raid') for (const m of this.members) {
      if (!m.downed || !m.bot.alive) continue;
      const d = Math.hypot(m.bot.pos.x - P.pos.x, m.bot.pos.z - P.pos.z);
      if (d < bd && Math.abs(m.bot.pos.y - P.pos.y) < 1.6) { bd = d; best = m; }
    }
    if (!best) { this.rv = null; return ''; }
    const hp = P.health.total;
    if (!this.rv || this.rv.mem !== best) this.rv = { mem: best, t: 0, hp };
    const R = this.rv;
    if (hp < R.hp - 0.01) R.t = 0;   // got hurt → progress lost
    R.hp = hp;
    if (controls && I.down('interact')) { R.t += dt; R.heldAt = g.time; }
    else R.t = Math.max(0, R.t - dt * 2);   // released → drains
    if (R.t >= REVIVE_T) { this.rv = null; this.revive(best, P); return ''; }
    const k = Math.round(R.t / REVIVE_T * 100), last = (best.revives || 0) >= MAX_REVIVES - 1;
    const bar = R.t > 0 ? ` <span style="display:inline-block;vertical-align:middle;width:90px;height:6px;background:rgba(0,0,0,.6);border:1px solid #6fd3c8"><i style="display:block;height:100%;width:${k}%;background:#6fd3c8"></i></span>` : '';
    return `<kbd>F</kbd> 長押しで「${best.r.callsign}」を蘇生（残り ${Math.max(0, Math.ceil(best.downT))}秒）${last ? ' <em style="color:#ff8a70">※最後の蘇生</em>' : ''}${bar}`;
  }

  teleport(b, A) {
    const g = this.game, P = g.player, cam = g.camera;
    // only when the player isn't looking at the spot
    const v = new THREE.Vector3(A.x - cam.position.x, 0, A.z - cam.position.z).normalize();
    if (v.x * P.forward.x + v.z * P.forward.z > 0.2) return false;
    b.pos.set(A.x, b.pos.y, A.z); b.vel.set(0, 0, 0);
    b.ctl.st.path = null;
    return true;
  }

  /** Per-frame (main.js updateRaid): commands, squad awareness, HUD. */
  update(dt, controls) {
    const g = this.game, P = g.player, I = g.input;
    if (!this.members.length) return;
    // heading follows the player's movement (not the view, so allies don't swing round while you look about)
    const sp = Math.hypot(P.vel.x, P.vel.z);
    if (sp > 0.6) { const t = Math.atan2(-P.vel.x, -P.vel.z); this.heading += Math.atan2(Math.sin(t - this.heading), Math.cos(t - this.heading)) * (1 - Math.exp(-3 * dt)); }
    if (controls && g.state === 'raid' && this.alive.length) {
      if (I.pressed('squadFollow')) this.command('follow');
      else if (I.pressed('squadHold')) this.command('hold');
      else if (I.pressed('squadMove')) this.command('move');
    }
    // combat nearby? (medic waits; allies share contacts)
    let hot = false;
    for (const b of g.bots.bots) {
      if (!b.alive || b.ally || !(b.state === 'combat' || b.state === 'cover')) continue;
      if (g.time - b.lastSeenT < 6 && (b.target === P || b.target?.ally)) { hot = true; break; }
    }
    for (const m of this.alive) if (m.bot.state === 'combat' && m.bot.visible) hot = true;
    this.hotT = hot ? 5 : Math.max(0, this.hotT - dt);
    this.shareT = (this.shareT || 0) - dt;
    if (this.shareT <= 0) { this.shareT = 0.3; this.share(); }
    this.radioT -= dt;
    this.updateHUD(dt);
    if (this.marker) { this.marker.t -= dt; this.marker.mesh.visible = this.order === 'move' && this.marker.t > 0; this.marker.mesh.rotation.z += dt; }
  }

  /** One ally sees an enemy → the others in formation join (except while holding far away). */
  share() {
    const g = this.game, al = this.alive;
    const src = al.find((m) => m.bot.state === 'combat' && m.bot.visible && m.bot.target?.alive);
    if (!src) return;
    for (const m of al) {
      const b = m.bot;
      if (b === src.bot || b.state !== 'squad' || b.ctl.healing) continue;
      if (b.pos.distanceTo(src.bot.pos) > 45) continue;
      b.target = src.bot.target; b.lastSeen = { ...src.bot.lastSeen }; b.lastSeenT = src.bot.lastSeenT;
      b.awareness = Math.max(b.awareness, 0.8);
      b.setState('combat'); b.reactT = rand(0.3, 0.7);
    }
  }

  command(kind) {
    const g = this.game, P = g.player, al = this.alive;
    if (!al.length) return;
    if (kind === 'move') {
      const pt = this.aimPoint();
      if (!pt) { g.hud.toast('移動先を指定できない', 'warn'); return; }
      this.movePt = pt;
      this.showMarker(pt);
      for (const m of al) m.bot.ctl.arrived = false;
    } else if (kind === 'hold') {
      for (const m of al) m.bot.ctl.holdPt = { x: m.bot.pos.x, z: m.bot.pos.z };
    }
    this.order = kind;
    for (const m of al) { m.bot.ctl.st.path = null; if (m.bot.state === 'squad') m.bot.moveDir = null; }
    g.audio.sfx('firemode', { volume: 0.7 });
    const lines = { follow: ['了解、ついて行く。', '追従する。', '後ろは任せろ。'], hold: ['了解、ここで待機する。', 'この位置を守る。', '待機、周囲警戒。'], move: ['了解、指定地点へ向かう。', '移動する、援護頼む。', '前進する。'] }[kind];
    const who = al.find((m) => m.r.lines) || pick(al);
    this.radio(who, pick(who.r.lines?.[kind] || lines));
    this.renderPanel(true);
  }

  onArrive(ctl) {
    // everyone at the point → hold there
    if (this.alive.every((m) => m.bot.ctl.arrived)) {
      for (const m of this.alive) m.bot.ctl.holdPt = { x: m.bot.pos.x, z: m.bot.pos.z };
      this.order = 'hold';
      this.radio(ctl.mem, '指定地点に到着、待機する。');
      this.renderPanel(true);
    }
  }

  /** Ground point under the crosshair (walls / floors / terrain), snapped to the nav grid. */
  aimPoint() {
    const g = this.game, cam = g.camera, nav = g.bots.nav;
    const o = cam.position, v = new THREE.Vector3(); cam.getWorldDirection(v);
    let t = 90;
    const hit = g.phys.raycast(o.x, o.y, o.z, v.x, v.y, v.z, t);
    if (hit) t = Math.min(t, hit.t - 0.4);
    if (v.y < -1e-4) t = Math.min(t, -o.y / v.y);
    const x = o.x + v.x * t, z = o.z + v.z * t;
    const k = nav.nearestWalkable(x, z, 8);
    if (k < 0) return null;
    return nav.center(k);
  }

  showMarker(pt) {
    const g = this.game;
    if (!this.marker) {
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.95, 4), new THREE.MeshBasicMaterial({ color: ALLY_COL, transparent: true, opacity: 0.85, depthTest: false, side: THREE.DoubleSide, fog: false }));
      mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = 5;
      g.scene.add(mesh);
      this.marker = { mesh, t: 0 };
    }
    this.marker.mesh.position.set(pt.x, terrainH(pt.x, pt.z) + 0.08, pt.z);
    this.marker.t = 12;
    this.marker.mesh.visible = true;
  }

  clearFx() { if (this.marker) this.marker.mesh.visible = false; for (const t of this.tags || []) t.remove(); this.tags = []; }

  radio(mem, text) {
    const g = this.game;
    if (!mem || !this.el) return;
    const line = this.el.querySelector('.h-sq-radio');
    line.innerHTML = `<b>${mem.r.callsign}</b>「${text}」`;
    line.classList.remove('show'); void line.offsetWidth; line.classList.add('show');
    clearTimeout(this.radioTO);
    this.radioTO = setTimeout(() => line.classList.remove('show'), 3400);
  }

  // ------------------------------------------------ extraction / end of raid
  /** endRaid hook (before bots are cleared). Allies alive near you at the extract bring back a loot share. */
  onRaidEnd(status, extra = {}) {
    const g = this.game, P = g.profile, pl = g.player;
    if (!this.members.length) { this.clearFx(); return null; }
    const ex = g.extracts?.find((e) => e.name === extra.extractName);
    const rows = [];
    for (const m of this.members) {
      const b = m.bot;
      let fate = m.dead ? 'dead' : 'left';
      const share = [];
      if (status === 'survived' && b.alive && !m.downed) {   // downed at extraction = left behind
        const near = Math.hypot(b.pos.x - pl.pos.x, b.pos.z - pl.pos.z) < 18 || (ex && Math.hypot(b.pos.x - ex.x, b.pos.z - ex.z) < ex.r + 8);
        if (near) fate = 'out';
        if (near && !m.r.noShare) {
          const n = m.r.tier >= 3 ? 2 : 1;
          let picked = generateLoot('jacket', Math.random, n).items.filter((it) => it.id !== 'cash').slice(0, n);
          if (!picked.length) picked = [newItem(pick(['m_band', 'm_pain', 'l_bolts'].filter((id) => ITEMS[id])) || 'm_band')];
          for (const it of picked) {
            if (P.stash.autoAdd(it)) { addShare(P, sellValue(it)); share.push(ITEMS[it.id]?.name || it.id); }
            else { const v = sellValue(it); earn(P, v, 'escort-share'); share.push(`₵${v.toLocaleString()}（倉庫満杯のため換金）`); }
          }
          const cash = Math.round((m.r.cut || m.r.price) * 0.1 * (1 + m.kills * 0.5) / 100) * 100;   // small cut of what they found
          if (cash > 0) { earn(P, cash, 'escort-share'); share.push(`₵${cash.toLocaleString()}`); }
        }
      }
      rows.push({ m, fate, share });
    }
    this.result = rows;
    P.save();
    this.clearFx();
    this.members = [];
    queueMicrotask(() => this.showResult(g.hideout?.root, rows));
    return rows;
  }

  showResult(root, rows) {
    const host = root?.querySelector('.gz-res-found');
    if (!host || !rows?.length) return;
    const F = { out: ['帰還', 'EXTRACTED', 'ok'], dead: ['戦死', 'KIA', 'ng'], left: ['未帰還', 'LEFT BEHIND', 'wait'] };
    const html = rows.map(({ m, fate, share }) => `<div class="sq-res-row sq-${F[fate][2]}"><span>${m.r.role}<b>「${m.r.callsign}」</b></span><i>${F[fate][0]}<em>${F[fate][1]}</em></i><small>撃破 ${m.kills}</small><p>${share.length ? '持ち帰り：' + share.join('、') : fate === 'dead' ? '契約装備は回収不能（返金なし）' : fate === 'left' ? '脱出地点に同行しなかった' : '—'}</p></div>`).join('');
    host.insertAdjacentHTML('afterend', `<div class="sq-res"><h4>部隊<em>SQUAD</em><span>脱出時に近くにいた味方は戦利品の一部を持ち帰る</span></h4>${html}</div>`);
  }

  // ------------------------------------------------ HUD: squad panel + name tags
  ensureEl() {
    const root = document.getElementById('hud');
    if (!root) return;
    if (!this.el || !root.contains(this.el)) {
      const el = document.createElement('div');
      el.className = 'h-squad';
      el.innerHTML = '<div class="h-sq-list"></div><div class="h-sq-keys"></div><div class="h-sq-radio"></div>';
      root.appendChild(el);
      this.el = el;
    }
    if (!this.tagRoot || !root.contains(this.tagRoot)) {
      this.tagRoot = document.createElement('div');
      this.tagRoot.className = 'h-sq-tags';
      root.appendChild(this.tagRoot);
    }
  }

  renderPanel() {
    if (!this.el || !this.tagRoot) return;
    this.el.style.display = this.members.length ? '' : 'none';
    this.tagRoot.innerHTML = '';
    this.tags = this.members.map((m) => {
      const t = document.createElement('div');
      t.className = 'h-sq-tag';
      t.innerHTML = `<b>◆ ${m.r.callsign}</b><i><s></s></i>`;
      this.tagRoot.appendChild(t);
      return t;
    });
    if (!this.members.length) return;
    this.el.querySelector('.h-sq-list').innerHTML = this.members.map((m) => `<div class="h-sq-m" data-id="${m.id}">
      <div class="h-sq-n"><b>${m.r.callsign}</b><em>${m.r.role}</em><span class="h-sq-st"></span></div>
      <div class="h-sq-hp"><i></i></div><div class="h-sq-sub"></div></div>`).join('');
    const ord = { follow: '追従', hold: '待機', move: '指定地点へ' }[this.order];
    this.el.querySelector('.h-sq-keys').innerHTML = `<span class="on">${ord}</span> [${bindKey('squadFollow')}]追従 [${bindKey('squadHold')}]待機 [${bindKey('squadMove')}]指定地点`;
  }

  updateHUD(dt) {
    if (!this.el) return;
    const g = this.game, P = g.player, cam = g.camera;
    const W = window.innerWidth, H = window.innerHeight;
    this.members.forEach((m, i) => {
      const b = m.bot, row = this.el.children[0].children[i];
      if (!row) return;
      const k = b.alive ? clamp(b.health.total / b.health.max, 0, 1) : 0;
      const st = m.downed ? 'down' : b.alive ? (m.status === 'fight' && !(b.state === 'combat' || b.state === 'cover') ? this.order : m.status) : 'dead';
      const d = Math.round(Math.hypot(b.pos.x - P.pos.x, b.pos.z - P.pos.z));
      const sub = b.alive ? `${d}m${m.downed ? ` ・ 蘇生 ${MAX_REVIVES - m.revives}回残` : ''}${m.medic != null ? ` ・ 医療品 ${hpPool(m.medic)}` : ''}${b.health.bleeding ? ' ・ 出血' : ''}` : '';
      const key = `${st}${m.downed ? Math.ceil(m.downT) : ''}|${Math.round(k * 50)}|${sub}`;
      if (row._k !== key) {
        row._k = key;
        row.className = `h-sq-m sq-${st}${k < 0.35 ? ' crit' : ''}`;
        row.querySelector('.h-sq-st').textContent = st === 'down' ? `瀕死 ${Math.ceil(m.downT)}秒` : STATE_LABEL[st] || st;
        row.querySelector('.h-sq-hp i').style.width = `${k * 100}%`;
        row.querySelector('.h-sq-sub').textContent = sub;
      }
      // name tag over the head
      const t = this.tags[i];
      if (!t) return;
      const v = _v.set(b.pos.x, b.pos.y + (m.downed ? 0.9 : 2.05 - b.crouch * 0.5), b.pos.z);
      const dist = v.distanceTo(cam.position);
      v.project(cam);
      if (!b.alive && b.deathT > 6) { t.style.display = 'none'; return; }
      if (v.z > 1 || dist > 90 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) { t.style.display = 'none'; return; }
      t.style.display = '';
      t.style.transform = `translate(${((v.x + 1) / 2 * W).toFixed(1)}px, ${((1 - v.y) / 2 * H).toFixed(1)}px) translate(-50%, -100%) scale(${clamp(14 / dist, 0.7, 1.1).toFixed(2)})`;
      t.style.opacity = clamp(1.25 - dist / 80, 0.35, 1);
      t.classList.toggle('dead', !b.alive); t.classList.toggle('down', !!m.downed);
      const s = t.lastChild.firstChild; s.style.width = `${k * 100}%`;
    });
  }

  // ------------------------------------------------ tactical map (M)
  drawMap(c, mv) {
    const g = this.game;
    if (this.order === 'move' && this.movePt) {
      const x = mv.wx(this.movePt.x), y = mv.wz(this.movePt.z);
      c.strokeStyle = ALLY_COL; c.lineWidth = 1.5; c.setLineDash([3, 2]);
      c.beginPath(); c.moveTo(x, y - 7); c.lineTo(x + 7, y); c.lineTo(x, y + 7); c.lineTo(x - 7, y); c.closePath(); c.stroke(); c.setLineDash([]);
    }
    for (const m of this.members) {
      const b = m.bot, x = mv.wx(b.pos.x), y = mv.wz(b.pos.z);
      if (b.alive) {
        const dn = m.downed;
        c.fillStyle = dn ? '#e0452f' : ALLY_COL; c.strokeStyle = '#000'; c.lineWidth = 1.5;
        c.beginPath(); c.arc(x, y, 5, 0, Math.PI * 2); c.fill(); c.stroke();
        mv.label(c, dn ? `${m.r.callsign}（瀕死）` : m.r.callsign, x + 8, y + 4, dn ? '#e0452f' : ALLY_COL);
      } else {
        c.strokeStyle = 'rgba(160,160,150,.8)'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(x - 4, y - 4); c.lineTo(x + 4, y + 4); c.moveTo(x + 4, y - 4); c.lineTo(x - 4, y + 4); c.stroke();
        mv.label(c, `${m.r.callsign}（戦死）`, x + 8, y + 4, '#9a9890');
      }
    }
  }
}

const _v = new THREE.Vector3();
