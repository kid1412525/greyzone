import { rarityOf } from './rarity.js';
import { tally } from './raid-track.js';
// Enemy AI: humanoid models, perception, state machine, shooting, corpses.
import { rateWeight, raidTier, highRate } from './high-rate.js';
import { makeCorpse } from './corpse-loot.js';
import { SUPPLY } from './supply.js';
import { corpseCrate } from './corpse-crate.js';
import { dressBot } from './bot-gear-look.js';   // enemy looks follow their gear
import * as THREE from 'three';
import { ITEMS, def, AMMO_ALIAS } from './items.js';
import { PART_LABEL, ammoLv, foeHealth, armorLv } from './combat.js';
import { newItem, Grid, generateLoot } from './inventory.js';
import { clamp, damp, wrapAngle, rand, pick, lerp } from './utils.js';
import { smokeBlocksLOS } from './throwables.js';
import { bulletSpeed } from './weapon-stats.js';
import { coverCandidates } from './cover.js';
import { bountyOnPopulate } from './bounty.js';   // 傭兵の賞金首 (named bounty target)
import { RaiderDirector, debugRaiders } from './bot-raider.js';   // 漁り屋の傭兵 (state 'raid')
import { DATA, loadChars, loadMore, missing } from './chars/assets.js';   // people: models, clothes, motion (src/chars)
import { CharView, charAtlas, makeOutfit, warmPeople } from './chars/view.js';
import { flatten, followBones } from './chars/hitbox.js';
import { Contact } from './chars/contact.js';
import { turn } from './chars/turn.js';
import { newCast, suitParts, suitKind } from './chars/wardrobe.js';
import { LIGHT, place } from './chars/assets.js';
import { fewLights, lightVolumeShader } from './light-volume.js';
import { scavNeutral, scavProvoke } from './scav.js';   // scavenger raid mode: neutral drifters
LIGHT.patch = (sh) => { lightVolumeShader(sh); fewLights(sh, -0.3); const lamp = 'RE_Direct( lvI, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );'; sh.fragmentShader = sh.fragmentShader.replace(lamp, `\n#ifdef GZ_FAR\nreflectedLight.directDiffuse += lvI.color * material.diffuseContribution * RECIPROCAL_PI * saturate( dot( geometryNormal, lvI.direction ) );   // no glints to be seen from there\n#else\n${lamp}\n#endif\n`); };   // -0.3: cloth lets light creep a little around the edge

// faction: scav = drifters + boss + guards ; pmc = mercenaries
export const KINDS = {
  drifter: {
    name: '流民', faction: 'scav', hp: 1, aim: 0.055, react: [0.5, 1.0], view: 38, color: 0x5d5448, pants: 0x3b3a36, head: 0x8a6c55,
    weapons: [['w_px9', 6], ['w_vk5', 4], ['w_s12', 6], ['w_kr556', 1], ['w_rv11', 3.5], ['w_rx9', 3], ['w_g36c', 2], ['w_deagle', 1.2], ['w_m1a', 1], ['w_t5000', 0.5]], armor: [[null, 6], ['ar_soft', 3], ['ar_inner', 2], ['ar_patrol', 1], ['ar_plate', 1], ['ar_police', 0.5]], helmet: [[null, 6], ['hm_bump', 3], ['hm_cap', 2]],
    hat: 'beanie', burst: [1, 3], courage: 0.4, look: 'drifter',   // look: faction look (src/bot-faction-look.js)
  },
  mercenary: {
    name: '傭兵', faction: 'pmc', hp: 1, aim: 0.032, react: [0.3, 0.6], view: 50, color: 0x3a4232, pants: 0x2e332a, head: 0x9a7a62,
    weapons: [['w_kr556', 5], ['w_vk5', 2], ['w_mr762', 0.29], ['w_br762', 0.58], ['w_sa12', 1], ['w_lr84', 0.29], ['w_rx9', 1], ['w_g36c', 2], ['w_m1a', 1], ['w_fal', 1.5], ['w_trg42', 0.6], ['w_t5000', 0.6], ['w_vector', 0.17], ['w_m1014', 0.17], ['w_44carb', 0.14], ['w_hk416', 0.06], ['w_mpx', 0.06], ['w_mk20', 0.04], ['w_ssg08', 0.04]], armor: [['ar_plate', 4], ['ar_soft', 2], ['ar_heavy', 0.37], ['ar_patrol', 2], ['ar_assault', 0.55], ['ar_elite', 0.3], ['ar_police', 2], ['ar_scout', 0.15], ['ar_samurai', 0.1]], helmet: [['hm_ball', 4], ['hm_bump', 1], ['hm_heavy', 0.43], ['hm_fast', 0.25], ['hm_cap', 0.5]],
    hat: 'helmet', burst: [2, 5], courage: 0.75, look: 'pmc',
  },
  boss: {
    name: '隊長「鉄壁」', faction: 'scav', hp: 1.7, aim: 0.024, react: [0.25, 0.45], view: 55, color: 0x2a2d2a, pants: 0x222420, head: 0x8a6650,
    weapons: [['w_hk416', 1]], armor: [['ar_heavy', 1]], helmet: [['hm_heavy', 1]], ammo: 'a_556ap',
    hat: 'helmet', burst: [3, 7], courage: 1, boss: true,
  },
  guard: {
    name: '護衛', faction: 'scav', hp: 1.2, aim: 0.03, react: [0.3, 0.55], view: 50, color: 0x3d3a2c, pants: 0x2c2a22, head: 0x8a6c55,
    weapons: [['w_kr556', 0.4], ['w_mr762', 0.2], ['w_s12', 1], ['w_lm556', 0.2], ['w_br762', 0.2], ['w_sa12', 1], ['w_fal', 1], ['w_g36c', 3.6], ['w_m1014', 0.1], ['w_vector', 0.08]], armor: [['ar_plate', 2], ['ar_patrol', 1], ['ar_assault', 0.33], ['ar_police', 1], ['ar_samurai', 0.08]], helmet: [['hm_ball', 1], ['hm_fast', 0.1]],
    hat: 'helmet', burst: [2, 5], courage: 0.9,
  },
};

const wpick = (list) => {
  const W = (e) => rateWeight(e[0], e[1]);   // ハイレートマッチ: rarer gear (high-rate.js)
  const tot = list.reduce((s, e) => s + W(e), 0);
  let r = Math.random() * tot;
  for (const e of list) { r -= W(e); if (r <= 0) return e[0]; }
  return list[0][0];
};
// non-default ammo for bots: weighted by def.botW (older AP/slug defs default 1.5); drifters never carry premium (minLv >= 15) rounds
const altAmmo = (cal, base, pmc) => {
  const pool = Object.keys(ITEMS).filter((k) => ITEMS[k].type === 'ammo' && ITEMS[k].caliber === cal && k !== base && ammoLv(k) <= 4 && !AMMO_ALIAS[k] && (pmc || (ITEMS[k].minLv || 0) < 15))
    .map((k) => [k, ITEMS[k].botW ?? 1.5]);
  return pool.length ? wpick(pool) : null;
};

/** 機密 / 極秘: enemies load ammo one level higher within the same caliber; 絶密: gold. Idempotent.
 *  Gold (Lv5) is for the bosses, their guards and the mercenaries; everyone else stops at purple and only now and then carries it. Never red. */
const GOLD_SOMETIMES = 0.1;
const isElite = (b) => b.K?.boss || b.faction !== 'scav' || b.kind === 'guard' || !!b.kind?.startsWith('e_');   // bosses, their guards, mercenaries (and the player's own squad)
export function upgradeBotAmmo(bot, tier = raidTier()) {
  if (tier !== 'kimitsu' && tier !== 'gokuhi' && tier !== 'zetsumitsu') return;
  const w = bot.weapon; if (!w?.ammoType || bot._ammoUp) return;
  bot._ammoUp = true;
  const cur = w.ammoType, lv = ammoLv(cur), cal = ITEMS[cur].caliber;
  const cap = isElite(bot) || Math.random() < GOLD_SOMETIMES ? 5 : 4;
  const pool = Object.keys(ITEMS).filter((k) => ITEMS[k].type === 'ammo' && ITEMS[k].caliber === cal && !AMMO_ALIAS[k] && ammoLv(k) > lv && ammoLv(k) <= cap);
  if (!pool.length) return;
  const want = (tier === 'zetsumitsu' ? Math.max : Math.min)(...pool.map(ammoLv));
  w.ammoType = pick(pool.filter((k) => ammoLv(k) === want));
}

// ---------------------------------------------------------------- model
const MAT_CACHE = new Map();
function mat(color, rough = 0.85, metal = 0) {
  const k = color + ':' + rough + ':' + metal;
  if (!MAT_CACHE.has(k)) MAT_CACHE.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
  return MAT_CACHE.get(k);
}
const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cap: new THREE.CapsuleGeometry(0.5, 1, 4, 8),
  sph: new THREE.SphereGeometry(0.5, 12, 10),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
};
function part(geo, m, sx, sy, sz, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(GEO[geo], m);
  mesh.scale.set(sx, sy, sz); mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
}

function gunMesh(model) {
  const g = new THREE.Group();
  const dark = mat(0x1e1f22, 0.5, 0.6), body = mat(0x2c2e31, 0.6, 0.4), wood = mat(0x5a3d26, 0.7);
  const L = { pistol: 0.22, revolver: 0.26, smg: 0.5, pdw: 0.38, rifle: 0.82, battle: 0.98, lmg: 1.0, shotgun: 0.95, autoshot: 0.9, dmr: 1.05, sniper: 1.15 }[model] || 0.8;
  g.add(part('box', body, 0.06, 0.09, L * 0.55, 0, 0, L * 0.18));
  g.add(part('box', dark, 0.035, 0.035, L * 0.5, 0, 0.02, L * 0.6));
  if (model !== 'pistol' && model !== 'revolver') {
    g.add(part('box', model === 'shotgun' ? wood : body, 0.05, 0.1, 0.25, 0, -0.02, -L * 0.2));
    g.add(part('box', dark, 0.04, 0.14, 0.06, 0, -0.1, L * 0.22));
  }
  if (model === 'lmg') g.add(part('box', mat(0x3e4238), 0.08, 0.1, 0.12, 0.03, -0.08, L * 0.25));
  if (model === 'dmr' || model === 'sniper') g.add(part('cyl', dark, 0.05, 0.22, 0.05, 0, 0.08, L * 0.2)).rotation.x = Math.PI / 2;
  g.userData.muzzle = L * 0.85;
  return g;
}

function buildHumanoid(K, weaponModel) {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);              // pivot at feet (for death fall)
  const hips = new THREE.Group(); hips.position.y = 0.92; body.add(hips);
  const cloth = mat(K.color), pants = mat(K.pants), skin = mat(K.head, 0.7), boots = mat(0x1d1b18), gear = mat(0x262823, 0.8);
  // legs
  const legs = [], pantsM = [];   // pantsM / cloth / skin: recoloured by the faction look (src/bot-faction-look.js)
  for (const s of [1, -1]) {
    const thigh = new THREE.Group(); thigh.position.set(0.12 * s, 0, 0); hips.add(thigh);
    const thighM = part('cap', pants, 0.16, 0.26, 0.16, 0, -0.22, 0); thigh.add(thighM);
    const shin = new THREE.Group(); shin.position.y = -0.45; thigh.add(shin);
    const shinM = part('cap', pants, 0.14, 0.26, 0.14, 0, -0.2, 0); shin.add(shinM);
    pantsM.push(thighM, shinM);
    shin.add(part('box', boots, 0.13, 0.1, 0.26, 0, -0.42, 0.05));
    legs.push({ thigh, shin });
  }
  // torso
  const torso = new THREE.Group(); hips.add(torso);
  const chest = part('cap', cloth, 0.36, 0.3, 0.24, 0, 0.32, 0); torso.add(chest);
  const vest = part('box', gear, 0.38, 0.34, 0.27, 0, 0.36, 0.01); torso.add(vest); // generic vest (replaced by bot-gear-look.js)
  const head = new THREE.Group(); head.position.y = 0.72; torso.add(head);
  const face = part('sph', skin, 0.22, 0.26, 0.24, 0, 0, 0); head.add(face);
  const hat = K.hat === 'helmet' ? part('sph', mat(0x2f3329, 0.7), 0.27, 0.2, 0.28, 0, 0.07, -0.01) : part('sph', mat(0x3a2f2a), 0.24, 0.16, 0.25, 0, 0.07, -0.01);
  head.add(hat);
  if (K.boss) head.add(part('box', mat(0x111111, 0.4, 0.5), 0.24, 0.1, 0.05, 0, 0.01, 0.12));
  // arms holding the gun
  const arms = new THREE.Group(); arms.position.set(0, 0.5, 0); torso.add(arms);
  const armR = part('cap', cloth, 0.11, 0.3, 0.11, -0.22, -0.05, 0.16); armR.rotation.x = 1.25; arms.add(armR);
  const armL = part('cap', cloth, 0.11, 0.34, 0.11, 0.12, -0.04, 0.3); armL.rotation.set(1.35, 0, -0.6); arms.add(armL);
  const gun = gunMesh(weaponModel); gun.position.set(-0.1, -0.02, 0.28); arms.add(gun);
  // root: what stands on the map · px: these simple shapes — the hit test (bot-hit.js), and the picture until the models have loaded
  const top = new THREE.Group(); top.add(root); armR.userData.arm = 'armR'; armL.userData.arm = 'armL';
  return { root: top, px: root, body, hips, torso, head, arms, legs, gun, vest, hat, skin: face, cloth: [chest, armR, armL], pantsM, armR, armL };
}

// ---------------------------------------------------------------- Bot
let BOT_ID = 1;
export class Bot {
  constructor(mgr, kind, x, z, home) {
    this.mgr = mgr; this.game = mgr.game;
    this.id = BOT_ID++;
    this.kind = kind; this.K = KINDS[kind];
    this.faction = this.K.faction;
    this.name = this.K.name;
    this.pos = new THREE.Vector3(x, 0, z); this.vel = new THREE.Vector3();
    this.yaw = rand(-Math.PI, Math.PI); this.aimPitch = 0; this.spin = { v: 0, wait: 0 }; this.yawGoal = null;
    this.health = foeHealth(this.K.hp * (this.game.wopsHpMul || 1) * (raidTier() === 'zetsumitsu' && this.faction !== 'player' && !this.K.boss ? 1.3 : 1), this.K.boss);   // 特殊作戦「敵が重装」(src/weekly-ops.js)
    this.home = home || { x, z };
    // equipment
    let guns = this.K.weapons;
    if (raidTier() === 'zetsumitsu' && this.faction !== 'player') {   // 絶密: no cheap gun under gold rounds — 紫 or better (流民: 青 or better)
      const floor = isElite(this) ? 3 : 2, good = guns.filter(([w]) => rarityOf(w) >= floor);
      guns = good.length ? good : [['w_br762', 1], ['w_vector', 1], ['w_m1014', 1]];
    }
    const wid = wpick(guns);
    const wd = ITEMS[wid];
    this.weapon = newItem(wid, { loaded: wd.mag });
    if (wd.optic && (this.K.glass || Math.random() < 0.5)) this.weapon.mods = { sight: newItem(wd.optic) };      // rifles come with iron sights; those who live by them carry a scope
    if (this.K.ammo && ITEMS[this.K.ammo].caliber === wd.caliber) this.weapon.ammoType = this.K.ammo;
    else if (Math.random() < (this.faction === 'pmc' ? 0.4 : 0.1)) {
      const alt = altAmmo(wd.caliber, this.weapon.ammoType, this.faction === 'pmc');
      if (alt) this.weapon.ammoType = alt;
    }
    upgradeBotAmmo(this);   // 機密 / 極秘: +1 ammo level
    this.wdef = wd;
    let aid = wpick(this.K.armor), hid = wpick(this.K.helmet);
    if (raidTier() === 'zetsumitsu' && this.faction !== 'player') {   // 絶密: bosses, guards and mercenaries in gold; the rest in purple, now and then gold
      if (isElite(this) || Math.random() < GOLD_SOMETIMES) {
        if (!(aid && armorLv(aid) >= 5)) aid = wpick([['ar_elite', 1], ['ar_fortress', 1], ['ar_asura', 1]]);
        if (!(hid && armorLv(hid) >= 5)) hid = 'hm_maska';
      } else { aid = wpick([['ar_heavy', 1], ['ar_samurai', 1], ['ar_assault', 1]]); hid = wpick([['hm_heavy', 1], ['hm_fast', 1]]); }
    }
    if (raidTier() === 'zetsumitsu' && this.K.boss && Math.random() < (highRate() ? 0.25 : 0.15)) { aid = 'ar_crimson'; hid = 'hm_crimson'; }   // 絶密: now and then a boss is in red (ハイレート more often)
    this.armor = aid ? newItem(aid, { dur: Math.round(ITEMS[aid].maxDur * rand(0.6, 1)) }) : null;
    this.helmet = hid ? newItem(hid, { dur: Math.round(ITEMS[hid].maxDur * rand(0.6, 1)) }) : null;
    // chest rig with spare ammo (lootable)
    const rigChance = 1;   // every enemy wears a rig (its contents show as 「リグの中身」 on the corpse)
    this.rig = null;
    if (Math.random() < rigChance) {
      const rid = this.kind === 'drifter' ? wpick([['rig_belt', 3], ['rig_chest', 1], ['rig_harness', 1.5], ['rig_panel', 0.7]]) : wpick([['rig_chest', 3], ['rig_tac', 2], ['rig_assault', 1.2], ['rig_panel', 0.6]]);
      this.rig = newItem(rid, { dur: ITEMS[rid].maxDur ? Math.round(ITEMS[rid].maxDur * rand(0.5, 1)) : undefined });
      const am = this.weapon.ammoType;
      this.rig.grid.autoAdd(newItem(am, { count: Math.round(ITEMS[am].stack * rand(0.3, 0.7)) }));
      if (Math.random() < 0.4) this.rig.grid.autoAdd(newItem(pick(['m_band', 'm_pain'])));
    }
    // a bag on the back: PMC / bosses always, others sometimes (shown on the model, searched on the corpse)
    const bagChance = this.K.boss || this.faction === 'pmc' ? 1 : 0.5;
    this.bag = Math.random() < bagChance ? newItem(wpick((this.K.boss ? ['bp_carbon', 'bp_raid', 'bp_assault', 'bp_tac'] : this.faction === 'pmc' ? ['bp_tac', 'bp_assault', 'bp_roll', 'bp_raid', 'bp_carbon'] : ['bp_sling', 'bp_waist', 'bp_roll', 'bp_tac']).map((id, i) => [id, i < 3 ? 1 : 0.12]))) : null;   // 機密/極秘 shift this toward the bigger bags (high-rate.js)
    // model
    this.m = buildHumanoid(this.K, wd.model);
    if (!this.K.boss) dressBot(this.m, { armor: this.armor, helmet: this.helmet, rig: this.rig, bag: this.bag }, this.K, this.id);   // looks follow the real gear (src/bot-gear-look.js)
    this.m.root.position.copy(this.pos);
    mgr.group.add(this.m.root);
    // AI state
    this.state = 'patrol'; this.stateT = 0;
    this.path = null; this.pathI = 0; this.goal = null; this.repathT = 0;
    this.target = null; this.lastSeen = null; this.lastSeenT = -99; this.seeT = 0; this.visible = false;
    this.awareness = 0; this.reactT = 0; this.focus = 0;
    this.burstLeft = 0; this.fireCd = rand(0.5, 1.5); this.reloadT = 0;
    this.crouch = 0; this.wantCrouch = false;
    this.strafe = 0; this.strafeT = 0;
    this.thinkT = Math.random() * 0.3;
    this.stuckT = 0; this.lastPos = this.pos.clone();
    this.walkPhase = 0;
    this.alive = true; this.deathT = 0;
    this.shoutCd = 0;
    this.loot = null;
    this.radius = 0.32;
    this.idleT = rand(1, 4);
    this.hurtT = 0;
  }

  get facing() { return this.yaw; }
  get crouchAmount() { return this.crouch; }
  eyePos(out = new THREE.Vector3()) { return out.set(this.pos.x, this.pos.y + 1.6 - this.crouch * 0.5, this.pos.z); }
  chestPos(out = new THREE.Vector3()) { return out.set(this.pos.x, this.pos.y + 1.3 - this.crouch * 0.4, this.pos.z); }

  setState(s) { if (this.state !== s) { this.state = s; this.stateT = 0; this.path = null; this.scanYaw = this.yaw; } }

  // ------------------------------------------------ navigation
  goTo(x, z) {
    const nav = this.mgr.nav;
    if (this.leash) { const q = this.inZone(x, z); x = q.x; z = q.z; }   // tied to a place: as far as it reaches that way
    this.goal = { x, z };
    if (this.post) { this.path = [this.pos, { x, z }]; this.pathI = 1; return true; }   // sentries on upper floors never leave their place (guard-posts.js): no way to look for
    this.path = nav.findPath(this.pos.x, this.pos.z, x, z, 6000);
    this.pathI = 1;
    this.repathT = 0;
    return !!this.path;
  }

  noWay() { this.noWayT = this.mgr.game.time; this.noWayP = this.lastSeen && { x: this.lastSeen.x, z: this.lastSeen.z }; }

  /** The same point, or the nearest one the leash allows (a little inside: at the very edge every step would be cut off). */
  inZone(x, z) {
    const L = this.leash; if (!L) return { x, z };
    const dx = x - L.x, dz = z - L.z, d = Math.hypot(dx, dz), r = Math.max(2, L.r - 3.4);
    return d > r ? { x: L.x + (dx / d) * r, z: L.z + (dz / d) * r } : { x, z };
  }

  /** The enemy is out of sight and outside our ground: another place of it, looking that way. False = none found. */
  watchPost(T) {
    const L = this.leash, nav = this.mgr.nav, phys = this.mgr.game.phys, a0 = Math.atan2(T.x - L.x, T.z - L.z); let best = null, bs = -Infinity;
    for (let i = 0; i < 10; i++) {
      const a = a0 + rand(-1.1, 1.1), r = (L.r - 3.4) * rand(0.45, 1), x = L.x + Math.sin(a) * r, z = L.z + Math.cos(a) * r, d = Math.hypot(x - this.pos.x, z - this.pos.z);
      if (d < 2.5 || !nav.walkable(x, z)) continue;
      const s = (phys.los(x, this.pos.y + 1.55, z, T.x, T.y, T.z) ? 6 : 0) - d * 0.25 - (this.mgr.bots.some((o) => o !== this && o.alive && o.goal && Math.hypot(o.goal.x - x, o.goal.z - z) < 2.5) ? 4 : 0);
      if (s > bs) { bs = s; best = { x, z }; }
    }
    if (best && this.goTo(best.x, best.z)) return true;
    const p = nav.randomWalkable(Math.random, this.pos.x, this.pos.z, 8), q = p && this.inZone(p.x, p.z);   // shut in, or all of it walled up: at least not rooted to the spot
    return !!q && this.goTo(q.x, q.z);
  }

  followPath(dt, speed) {
    if (!this.path || this.pathI >= this.path.length) return true;
    const p = this.path[this.pathI];
    const dx = p.x - this.pos.x, dz = p.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.6) { this.pathI++; return this.pathI >= this.path.length; }
    this.moveDir = { x: dx / d, z: dz / d, speed };
    return false;
  }

  // ------------------------------------------------ perception
  hostileTo(e) { if (e.faction === 'player' && scavNeutral(this.mgr.game, this)) return false; return e.faction !== this.faction; }

  perceive() {
    if (this.blindT > 0) return null;   // flashbanged (src/throwables.js)
    const mgr = this.mgr;
    const eye = this.eyePos(_v1);
    let best = null, bestScore = Infinity;
    for (const e of mgr.targets()) {
      if (e === this || !e.alive || e.downed || !this.hostileTo(e)) continue;   // downed squadmates (src/squad.js) aren't targets
      if (e.faction === 'player' && this.target !== e && mgr.calm()) continue;      // just dropped in: nobody has noticed the squad yet
      const tp = e.chestPos(_v2);
      const dx = tp.x - eye.x, dy = tp.y - eye.y, dz = tp.z - eye.z;
      const dist = Math.hypot(dx, dy, dz);
      let range = this.K.view * (this.K.boss ? 1 : 0.65) * (raidTier() === 'zetsumitsu' && this.faction !== 'player' ? 1.2 : 1);   // regular enemies spot you from a shorter distance
      if (e.crouchAmount > 0.5) range *= 0.7;
      if (e.proneK > 0.5) range *= 0.6;   // prone: much harder to spot (stance.js)
      range *= mgr.game.weather ? mgr.game.weather.visionFactor(e, this) : (mgr.game.night ? 0.6 : 1);   // light & fog (src/weather.js)
      const known = this.target === e && mgr.game.time - this.lastSeenT < 4;
      if (dist > range && !(known && dist < range * 1.4)) continue;
      // view cone (wide when already engaged)
      const ang = Math.abs(wrapAngle(Math.atan2(dx, dz) - this.yaw));
      const fov = known || this.state === 'combat' ? Math.PI : 0.9;
      let rear = false;
      if (ang > fov) {
        // outside the view cone: only sense someone right behind, and only if they aren't sneaking
        if (dist > 1.6 || e.crouchAmount > 0.5) continue;
        rear = true;
      }
      let aim = tp;
      if (!mgr.game.phys.los(eye.x, eye.y, eye.z, tp.x, tp.y, tp.z)) {
        // try head too (peeking over cover / leaning out: the player reports its real head point, stance.js)
        const hd = e.headPos ? e.headPos(this._hp || (this._hp = new THREE.Vector3())) : { x: tp.x, y: tp.y + 0.35, z: tp.z };
        if (!mgr.game.phys.los(eye.x, eye.y, eye.z, hd.x, hd.y, hd.z)) continue;
        if (e.headPos) aim = { x: hd.x, y: hd.y - 0.08, z: hd.z };   // only the head shows: aim at it
      }
      // window glass (src/glass.js): nobody is spotted through an intact pane
      const G = mgr.game.glass;
      if (G?.panes.length && G.blocks(eye.x, eye.y, eye.z, tp.x, tp.y, tp.z)) {
        const hd = e.headPos ? e.headPos(this._hp || (this._hp = new THREE.Vector3())) : { x: tp.x, y: tp.y + 0.35, z: tp.z };
        if (G.blocks(eye.x, eye.y, eye.z, hd.x, hd.y, hd.z)) continue;
      }
      // smoke screens (src/throwables.js) hide chest and head alike
      if (smokeBlocksLOS(eye.x, eye.y, eye.z, tp.x, tp.y, tp.z) && smokeBlocksLOS(eye.x, eye.y, eye.z, tp.x, tp.y + 0.35, tp.z)) continue;
      const score = dist * (e === this.target ? 0.7 : 1);
      if (score < bestScore) { bestScore = score; best = { e, dist, rear, x: aim.x, y: aim.y, z: aim.z }; }
    }
    return best;
  }

  /** Called for sounds (gunshots, footsteps, impacts) */
  hear(pos, radius, src) {
    if (!this.alive) return;
    const d = Math.hypot(pos.x - this.pos.x, pos.z - this.pos.z);
    if (d > radius) return;
    if (src && !this.hostileTo(src) && src !== this) return;
    if (src === this) return;
    if (this.state === 'combat' && this.visible) return;
    const y = pos.y ?? 0;
    this.lastSeen = { x: pos.x, y: src?.pos && Math.abs(y - src.pos.y) < 0.4 ? y + 1.3 : y, z: pos.z };   // a noise comes from somebody's feet: look (and shoot) at the body, not at the ground
    this.lastSeenT = this.mgr.game.time - 3;
    if (src && src.alive) this.target = src;
    this.awareness = Math.max(this.awareness, 0.6);
    if (this.state === 'patrol' || this.state === 'idle' || this.state === 'raid') {
      this.setState('alert');
      this.shout();
    } else if (this.state === 'search' && !(this.mgr.game.time - (this.noWayT ?? -99) < 12 && this.noWayP && Math.hypot(pos.x - this.noWayP.x, pos.z - this.noWayP.z) < 10)) this.setState('alert');   // (from where he cannot get to: he goes on looking round here)
  }

  shout() {
    if (this.shoutCd > 0) return;
    this.shoutCd = rand(6, 12);
    this.mgr.game.audio.sfx('shout', { pos: this.eyePos(new THREE.Vector3()), volume: 0.8, pitch: this.K.boss ? 0.8 : rand(0.9, 1.15) });
    // alert nearby friends
    for (const b of this.mgr.bots) if (b !== this && b.alive && b.faction === this.faction && b.pos.distanceTo(this.pos) < 30 && this.lastSeen) {
      if (b.state === 'patrol' || b.state === 'idle' || b.state === 'raid') { b.lastSeen = { ...this.lastSeen }; b.lastSeenT = this.lastSeenT; b.target = this.target; b.setState('alert'); }
    }
  }

  // ------------------------------------------------ damage
  hurt(part, res, from, attacker) {
    if (!this.alive) return;
    if (from && !(this.hitAt && this.mgr.game.time - this.hitAt.t < 0.05)) { const dx = this.pos.x - from.x, dz = this.pos.z - from.z, l = Math.hypot(dx, dz) || 1; this.hitAt = { t: this.mgr.game.time, dx: dx / l, dz: dz / l, k: 3.4 }; }   // blast, blade: away from it
    if (this.v && this.hitAt) {   // the body answers: part, direction, which side of the middle, how hard, stopped by the armour or not
      const H = this.hitAt, t = this.mgr.game.time, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), sc = this.m.root.scale.x, side = H.p ? ((H.p.x - this.pos.x) * cy - (H.p.z - this.pos.z) * sy) / sc : 0, k = (H.k > 3 ? 1.35 : clamp(0.62 + (res.dmg || 0) / 75, 0.65, 1.4)) * (t - (this.shaken ?? -9) < 0.03 ? 0.3 : 1) / (sc * sc); this.shaken = t;   // pellets of one shot are one blow
      this.v.pose.hit(H.dx * cy - H.dz * sy, H.dx * sy + H.dz * cy, k, part, !!res.blocked, side); if (H.p && !res.blocked) this.v.wound(H.p, part === 'head' ? 0.07 : 0.09);
    }
    if (attacker?.faction === 'player') scavProvoke(this.mgr.game, this, 'hit');   // scav run: shooting a drifter ends neutrality
    if (attacker && attacker === this.mgr.game.player) tally(this.mgr.game.raidStats, 'dealt', part, Math.min(res.dmg, this.health.total));   // 相手の残り体力まで
    this.health.damage(part, res.dmg);
    this.hurtT = 0.25;
    if (attacker && attacker.alive !== false && this.hostileTo(attacker)) {
      this.target = attacker;
      const p = attacker.pos;
      this.lastSeen = { x: p.x, y: p.y + 1.3, z: p.z };
      this.lastSeenT = this.mgr.game.time - 0.5;
      this.awareness = 1;
      if (this.state !== 'combat' && this.state !== 'cover') { this.setState('combat'); this.reactT = rand(0.15, 0.4); this.shout(); }   // hit before he saw anybody: those next to him have to know
      // turn towards shooter
      this.spin.wait = Math.max(this.spin.wait, rand(0.09, 0.15));   // first the blow, then eyes, chest and feet (chars/turn.js)
    }
    if (this.health.dead) this.die(attacker, part);
    else if (this.state === 'combat' && !(this.coverCd > 0) && (this.health.total < this.health.max * (1 - this.K.courage * 0.5) ? Math.random() < 0.6 : Math.random() < (this.K.boss ? 0.22 : 0.35))) this.seekCover();   // hit → break line of sight
  }

  die(attacker, part) {
    this.alive = false; this.deathT = 0;
    this.fall(part); this.vel.set(0, 0, 0);
    this.fallDir = Math.random() < 0.5 ? 1 : -1;
    this.mgr.game.audio.sfx('death', { pos: this.eyePos(new THREE.Vector3()), pitch: this.K.boss ? 0.8 : 1 });
    this.buildLoot();
    this.ctl?.onDeath?.(this, attacker);   // boss squads: extra loot, kill banner, escorts react (src/bosses.js)
    this.mgr.game.onBotKilled(this, attacker, part);
  }

  /** Rebuild the model so it matches the current armor / helmet / rig / bag (e.g. after gear was swapped). */
  refreshLook() {
    const old = this.m.root, parent = old.parent;
    parent?.remove(old);
    this.m = buildHumanoid(this.K, this.wdef.model);
    if (!this.K.boss) dressBot(this.m, { armor: this.armor, helmet: this.helmet, rig: this.rig, bag: this.bag }, this.K, this.id);
    this.bountyDress?.(this);   // 賞金首 extras (src/bounty.js)
    this.m.root.position.copy(this.pos);
    (parent || this.mgr.group).add(this.m.root);
    if (this.v) { const v = this.v; this.v = null; v.dispose(); this.body(); }
  }

  /** The visible person (src/chars), once the models are there. */
  body() {
    if (this.v || !DATA.ready || this.suitWait) return; const g = this.mgr.game, o = makeOutfit(this), late = missing(o.list); if (late) { loadMore(late); return; } charAtlas(g.renderer, g.quality?.pbr === false);
    try { this.v = new CharView({ root: this.m.root, list: o.list, gear: o.gear, bind: o.bind, gun: this.weapon, shape: o.shape, style: o.style, soft: true }); if (o.scale) this.m.root.scale.setScalar(o.scale); } catch (e) { console.warn('[chars]', this.kind, e); DATA.ready = false; return; }
    this.marks = [[this.glint, 26, 0, this.v.gun?.sight?.y ?? 0.114, -0.30], [this.laserEmitter, 26, 0, 0.06, -0.55]].filter((e) => e[0]); for (const e of this.marks) this.m.root.add(e[0]); this.laserEmitter?.scale.setScalar(0.011);   // light points of the marksmen ride on the rifle (front lens of the scope, laser)
    flatten(this.m); if (!this.alive || this.downed) this.fall('thorax');
  }
  /** Distance to the camera, corrected for the zoom, and whether the picture quality is low. */
  sight() { const g = this.mgr.game, c = g.camera; return { dist: c.position.distanceTo(this.pos) * Math.tan(c.fov * Math.PI / 360) / 0.7265, low: g.quality?.pbr === false }; }
  /** Pose of the visible person for this frame. */
  pose(dt) {
    const g = this.mgr.game, { dist, low } = this.sight(), st = this.state, calm = CALM_POSE.has(st), since = g.time - (this.shotT ?? -9), near = dist < 18;
    const aim = this.reloadT > 0 ? 0.75 : since < 1.6 || (this.visible && !calm) ? 1 : calm ? 0 : st === 'cover' ? (this.cov?.phase === 'move' ? 0 : 0.9) : st === 'combat' ? 1 : 0.55;
    if (this.reloadT > 0) { if (!(this._rd >= this.reloadT)) this._rd = this.reloadT; } else this._rd = 0;
    const work = this.ctl?.healing || this.ctl?.reviving || (st === 'raid' && this.ctl?.phase === 'search'); if (work && !this.v.act) this.v.play('work', 0.6); else if (work && this.v.act?.type === 'work') this.v.act.t = 0;
    const t = g.time * 0.31 + this.id * 7.7, look = calm && !work ? Math.max(0, Math.sin(t * 0.7) - 0.1) * Math.sin(t * 2.3) * 1.1 : 0;
    this.v.step(dt, { x: this.pos.x, y: this.pos.y, z: this.pos.z, yaw: this.yaw, goal: this.yawGoal ?? this.yaw, vx: this.vel.x, vz: this.vel.z, scale: this.m.root.scale.x, crouch: this.crouch, aim, pitch: this.aimPitch, alert: calm ? 0 : 1, vy: this.vel.y, g: g.world?.gravityAt?.(this.pos) ?? 13, lookYaw: look, lookPitch: work ? -0.6 : 0, reload: this._rd ? 1 - this.reloadT / this._rd : -1, ground: near ? (x, z) => g.phys.groundAt(x, z, 0.04, this.pos.y) : null }, dist, low, this.rank);
    followBones(this.m, this.v.rig); for (const [o, b, x, y, z] of this.marks) o.position.set(x, y, z).applyQuaternion(this.v.rig.D[b]).add(this.v.rig.P[b]);
  }
  /** Knocked down: direction from the last hit. */
  fall(part) {
    if (!this.v || this.v.rag) return; const g = this.mgr.game, ph = g.phys, h = this.hitAt && g.time - this.hitAt.t < 0.25 ? this.hitAt : null, p = this.pos, sc = this.m.root.scale.x; let d = { x: -Math.sin(this.yaw) * 0.6, y: 0, z: -Math.cos(this.yaw) * 0.6 };
    if (h) d = { x: h.dx * h.k, y: 0.25, z: h.dz * h.k }; this.fell = { x: p.x, y: p.y, z: p.z, yaw: this.yaw, scale: sc, gravity: g.world?.gravityAt?.(p) ?? 9.8 };
    const w = this.fell, cy = Math.cos(w.yaw), sy = Math.sin(w.yaw), W = (v) => [w.x + sc * (v.x * cy + v.z * sy), w.y + sc * v.y, w.z + sc * (-v.x * sy + v.z * cy)];
    w.ground = (x, z, y) => ph.groundAt(x, z, 0.03, y, 0.12); w.wall = (a, b, r) => { const A = W(a), B2 = W(b), dx = B2[0] - A[0], dz = B2[2] - A[2], l = Math.hypot(dx, dz); if (l < 1e-4) return null; const q = ph.raycast(A[0], A[1], A[2], dx / l, 0, dz / l, l + r * sc); if (!q) return null; const k = Math.max(0, q.t - r * sc) / l; return { x: a.x + (b.x - a.x) * k, y: b.y, z: a.z + (b.z - a.z) * k }; };
    this.v.fall(w, d, part, { x: this.vel.x || 0, y: 0, z: this.vel.z || 0 });
  }

  buildLoot() {
    const w = this.weapon;
    w.mode = undefined;
    const ammoId = w.ammoType;
    const items = [newItem(ammoId, { count: Math.round(ITEMS[ammoId].stack * rand(0.3, 0.8)) })];
    const extra = generateLoot('jacket', Math.random, this.K.boss ? 2 : this.faction === 'pmc' ? 1 : 0);
    items.push(...extra.items);
    if (this.K.boss) { items.push(newItem('l_docs')); items.push(newItem('cash', { count: Math.round(rand(40000, 90000)) })); }
    if (this.faction === 'pmc' && Math.random() < 0.5) items.push(newItem(pick(['m_kit', 'm_band', 'm_pain'])));
    if (Math.random() < (this.faction === 'pmc' ? 0.3 : 0.1)) items.push(newItem(pick(this.faction === 'pmc' ? ['m_gel', 'm_clear', 'm_gel', 'm_gel', 'm_stim2', 'm_clear', 'm_gel', 'm_clear', 'm_gel', 'm_gel', 'm_gel', 'm_clear'] : ['m_gel', 'm_gel', 'm_gel', 'm_gel', 'm_gel', 'm_gel'])));   // stimulants (med-fx.js)
    // what comes off an enemy is battered: it was whole while worn, on the body it turns out to have 35–70 % left (a boss raid's ノーマル / 機密 lower it further: bosses.js brWear)
    if (this.faction !== 'player') for (const o of [this.armor, this.helmet, this.rig]) if (o?.dur !== undefined && ITEMS[o.id].maxDur) o.dur = Math.min(o.dur, Math.round(ITEMS[o.id].maxDur * rand(0.35, 0.7)));
    const drop = this.K.boss ? 0 : SUPPLY[raidTier()]?.corpseDrop || 0, keep = (o) => !o || !drop || rarityOf(o.id) >= 5 || ITEMS[o.id].type === 'key' || ITEMS[o.id].bounty || ITEMS[o.id].bossOnly || Math.random() >= drop;
    if (drop) for (let i = items.length - 1; i >= 0; i--) if (!keep(items[i])) items.splice(i, 1);
    this.loot = makeCorpse({ name: this.name + 'の死体', pos: this.pos, bot: this, gear: [w, keep(this.armor) ? this.armor : null, keep(this.helmet) ? this.helmet : null, keep(this.rig) ? this.rig : null, keep(this.bag) ? this.bag : null], items });   // bag chosen at spawn (visible on the model)
  }

  seekCover() {
    const t = this.lastSeen; if (!t) return false;
    const nav = this.mgr.nav, phys = this.mgr.game.phys;
    let best = null, bestD = Infinity;
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2, r = rand(2, 10);
      const x = this.pos.x + Math.cos(a) * r, z = this.pos.z + Math.sin(a) * r;
      if (!nav.walkable(x, z)) continue;
      if (phys.los(t.x, t.y, t.z, x, 1.0, z) || phys.los(t.x, t.y, t.z, x, 0.75, z)) continue; // still exposed when crouched
      const d = r + Math.hypot(x - t.x, z - t.z) * -0.15 - (phys.los(t.x, t.y, t.z, x, 1.55, z) ? 2 : 0);   // peekable when standing = real cover to fight from
      if (d < bestD) { bestD = d; best = { x, z }; }
    }
    // spots right behind placed cover props (src/cover.js), slightly preferred
    for (const c of coverCandidates(this.mgr.game.world, this.pos.x, this.pos.z, t.x, t.z, 14, this._cc || (this._cc = []))) {
      const r = Math.hypot(c.x - this.pos.x, c.z - this.pos.z);
      if (r > 14 || !nav.walkable(c.x, c.z) || phys.los(t.x, t.y, t.z, c.x, 1.0, c.z) || phys.los(t.x, t.y, t.z, c.x, 0.75, c.z)) continue;
      const d = r * 0.8 + Math.hypot(c.x - t.x, c.z - t.z) * -0.15 - 1 - (phys.los(t.x, t.y, t.z, c.x, 1.55, c.z) ? 2 : 0);
      if (d < bestD) { bestD = d; best = { x: c.x, z: c.z }; }
    }
    if (best) {
      this.setState('cover'); this.stateT = 0;
      if (this.goTo(best.x, best.z)) { this.cov = { spot: best, phase: 'move', t: 0, until: rand(9, 15) }; this.coverCd = rand(5, 9); return true; }
      this.setState('combat');
    }
    this.coverCd = 2;   // nothing found: don't search every frame
    return false;
  }

  // ------------------------------------------------ shooting
  /** Would a round from here get most of the way to p? (Rounds into the cover of the other side are fine, rounds into the wall in front of one's own nose are not.) */
  lane(p, y = this.pos.y + 1.48 - this.crouch * 0.5) {
    const dx = p.x - this.pos.x, dy = p.y - y, dz = p.z - this.pos.z, D = Math.hypot(dx, dy, dz) || 1, far = Math.max(0.5, Math.min(D * 0.6, D - 1));
    return !this.mgr.game.phys.raycast(this.pos.x, y, this.pos.z, dx / D, dy / D, dz / D, far);
  }
  /** Own cover or a mate in the line of fire: a step aside instead of a burst into it, then the rifle up to the eye. */
  clearShot(muzzle, eye, tgt) {
    const t = this.mgr.game.time; if (this.blindT > 0) return true;   // flashbanged: he shoots at whatever
    if (!this.lane(tgt, muzzle.y)) {
      if (!(t - (this.lipT ?? -9) < 2)) this.lipT = t;
      if (t - this.lipT < 0.8 || !this.lane(tgt, eye.y)) { this.fireCd = 0.12; this.aside(0); return false; }
      muzzle.y = eye.y;
    }
    const dx = tgt.x - eye.x, dz = tgt.z - eye.z, D = Math.hypot(dx, dz) || 1, ux = dx / D, uz = dz / D;
    for (const o of this.mgr.bots) {
      if (o === this || !o.alive || o.downed || o.faction !== this.faction) continue;
      const x = o.pos.x - eye.x, z = o.pos.z - eye.z, l = x * ux + z * uz; if (l < 0.4 || l > D - 0.5) continue;
      const side = x * uz - z * ux; if (Math.abs(side) > 0.42) continue;
      const h = eye.y + (tgt.y - eye.y) * (l / D) - o.pos.y; if (h < 0 || h > 1.85 - o.crouch * 0.5) continue;
      if (!(t - (this.mateT ?? -9) < 1.6)) this.mateT = t;
      if (t - this.mateT < 0.7) { this.fireCd = 0.1; this.aside(side > 0 ? -1 : 1); return false; }   // he does not wait for ever
      break;
    }
    return true;
  }
  /** Strafe for a moment (1 / -1 = which way, 0 = the way that is free). */
  aside(way) { if (this.state !== 'combat' || this.asideT > 0) return; this.asideT = 0.6; this.strafe = way || this.strafe || (Math.random() < 0.5 ? 1 : -1); this.strafeT = 0.6; this.wantCrouch = false; }

  tryShoot(dt, tgt) {
    const g = this.mgr.game, wd = this.wdef, w = this.weapon;
    this.fireCd -= dt;
    if (this.reloadT > 0) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) { w.loaded = wd.mag; }
      return;
    }
    if (w.loaded <= 0) {
      this.reloadT = wd.reloadTime ? wd.reloadTime * 1.15 : { pistol: 2.2, smg: 2.6, rifle: 3.0, shotgun: 4.5, dmr: 3.2 }[wd.cls] || 3;
      g.audio.sfx('mag_out', { pos: this.chestPos(new THREE.Vector3()), volume: 0.6 });
      if (Math.random() < 0.5) this.seekCover();
      return;
    }
    if (this.fireCd > 0 || this.reactT > 0) return;
    // must be roughly facing
    const eye = this.eyePos(_v3);
    const dx = tgt.x - eye.x, dz = tgt.z - eye.z;
    if (Math.abs(wrapAngle(Math.atan2(dx, dz) - this.yaw)) > 0.25) return;
    const muzzle = eye.clone(); muzzle.y -= 0.12;
    if (!this.clearShot(muzzle, eye, tgt)) return;
    if (this.burstLeft <= 0) this.burstLeft = Math.round(rand(this.K.burst[0], this.K.burst[1])) * (wd.modes.includes('auto') ? 1 : 0.5) | 0 || 1;
    // fire
    const dist = Math.hypot(dx, tgt.y - eye.y, dz);
    const mv = this.target?.vel ? Math.hypot(this.target.vel.x, this.target.vel.z) : 0;
    let err = this.K.aim * (this.aimMul || 1) * (raidTier() === 'zetsumitsu' && this.faction !== 'player' ? 0.6 : 1) * (1 + dist / 45) * (1 + mv * 0.12) * lerp(2.2, 1, this.focus) * (this.hurtT > 0 ? 1.8 : 1) * (this.moveDir ? 1.4 : 1);
    if (g.difficulty) err *= g.difficulty;
    if (this.blindT > 0) err *= 7;   // flashbanged: spraying blind
    const dir = new THREE.Vector3(dx, tgt.y - eye.y, dz).normalize();
    const pellets = ITEMS[w.ammoType].pellets || 1;
    const up = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3().crossVectors(dir, up).normalize();
    up.crossVectors(right, dir);
    if (this.target?.vel) {   // 弾が届くまでに動く分を、だいたい先読みする
      const t = dist / bulletSpeed(wd, w.ammoType) * 0.7;
      dir.set(dx + this.target.vel.x * t, tgt.y - eye.y, dz + this.target.vel.z * t).normalize();
    }
    const base = dir.clone().addScaledVector(right, rand(-1, 1) * err).addScaledVector(up, rand(-1, 1) * err * 0.8).normalize();
    for (let i = 0; i < pellets; i++) {
      const d = base.clone();
      if (pellets > 1) d.addScaledVector(right, rand(-0.045, 0.045)).addScaledVector(up, rand(-0.045, 0.045)).normalize();
      g.fireBullet(muzzle.clone(), d, w.ammoType, this, wd, i === 0);
    }
    w.loaded--;
    this.burstLeft--;
    const rate = 60 / wd.rpm;
    this.fireCd = this.burstLeft > 0 ? Math.max(rate, wd.modes.includes('auto') ? rate : rand(0.25, 0.5)) : rand(0.35, 1.0) + (wd.cls === 'dmr' ? 0.8 : 0) + (wd.cls === 'shotgun' ? 0.5 : 0) + (wd.modes.includes('bolt') ? 1.0 : 0);
    if (wd.cls === 'shotgun') this.fireCd = Math.max(this.fireCd, wd.magFed ? 0.45 : 0.9);
    if (wd.modes.includes('bolt')) this.fireCd = Math.max(this.fireCd, (wd.cycle || 1) + 0.4);
    this.focus = Math.max(0, this.focus - 0.05);
    this.recoilK = 1; this.shotT = g.time; this.v?.pose.shot(wd.modes.includes('bolt') ? 2.7 : KICK[wd.cls] || 1, this.v.gun);
    // muzzle fx
    const G = this.m.gun, mp = this.v?.gunPoint('muzzle') || (G?.userData.muzzle ? G.localToWorld(new THREE.Vector3(0, 0.02, G.userData.muzzle)) : muzzle.clone().addScaledVector(dir, 0.6));   // on the barrel that is drawn
    g.effects.muzzleWorld(mp, dir, wd);
    if (this.v?.gun && this.rank < 6 && !this.v.gun.pump && !this.v.gun.bolt && wd.model !== 'revolver') { const c = this.v.gunPoint('eject'); if (c && c.distanceToSquared(g.camera.position) < 400) g.effects.casing(c, right.multiplyScalar(rand(1.5, 2.6)).addScaledVector(dir, -rand(0.4, 1.3)).add(up.set(0, rand(1.0, 1.9), 0)), wd.caliber); }   // out of the port: to the right and back
    g.audio.gunshot(wd.sound || wd.cls, { pos: mp });
    g.onNoise(this.pos, 80, this);
  }

  // ------------------------------------------------ update
  /** Nobody starts a raid inside a locked room: a spawn that landed in one stands outside its door instead. */
  keepOutOfRooms() {
    this.roomChecked = true;
    const D = this.mgr.game.doors, r = D?.shutIn?.(this.pos);
    if (!r) return;
    const nav = this.mgr.nav, k = nav.nearestWalkable(r.center.x + r.outward[0] * 2, r.center.z + r.outward[1] * 2, 6);
    if (k < 0) return;
    const c = nav.center(k);
    this.pos.x = c.x; this.pos.z = c.z; this.home = c; this.path = null; this.m.root.position.copy(this.pos);
  }

  update(dt) {
    if (!this.roomChecked) this.keepOutOfRooms();
    const g = this.mgr.game;
    if (!this.alive) { this.updateDead(dt); return; }
    if (this.downed) { this.ctl?.updateDowned?.(this, dt); return; }   // 瀕死の味方: 倒れたまま出血 (src/squad.js)
    this.health.update(dt);
    if (this.health.dead) { this.die(null, this.health.killedPart); return; }
    this.stateT += dt;
    this.shoutCd -= dt; this.hurtT -= dt; this.reactT -= dt; this.coverCd = (this.coverCd || 0) - dt;
    this.wayT = (this.wayT || 0) - dt; this.asideT = (this.asideT || 0) - dt;
    if (this.lookAt && (this.lookT = (this.lookT || 0) - dt) <= 0) this.lookAt = null;   // nothing more to see there
    this.moveDir = null;

    // perception (throttled)
    this.thinkT -= dt;
    if (this.thinkT <= 0) {
      this.thinkT = this.state === 'combat' ? 0.15 : 0.3;
      const seen = this.perceive();
      if (seen) {
        if (!this.visible) {
          // spotting: awareness rises faster when close
          this.awareness += seen.rear ? 0.2 : (this.state === 'combat' ? 1 : clamp(18 / seen.dist, 0.12, 2)) * 0.5;
        }
        if (this.awareness >= 1 || (seen.dist < 6 && !seen.rear)) {
          if (!this.visible) { this.reactT = this.state === 'combat' ? rand(0.1, 0.25) : rand(this.K.react[0], this.K.react[1]); if (raidTier() === 'zetsumitsu' && this.faction !== 'player') this.reactT *= 0.6; }
          this.visible = true;
          this.target = seen.e;
          this.lastSeen = { x: seen.x, y: seen.y, z: seen.z };
          this.lastSeenT = g.time;
          if (this.state !== 'combat' && this.state !== 'cover') { this.setState('combat'); this.shout(); }
        } else if (this.state === 'patrol' || this.state === 'idle') {
          // suspicious: turn towards
          this.lookAt = { x: seen.x, z: seen.z }; this.lookT = 2.5;
        }
      } else {
        this.visible = false;
        this.awareness = Math.max(0, this.awareness - 0.05);
      }
    }
    if (this.visible) this.focus = Math.min(1, this.focus + dt * 0.7); else this.focus = Math.max(0, this.focus - dt * 0.5);

    // state machine
    if (this.ctl?.raider && !this.ctl.retired && (this.state === 'patrol' || this.state === 'idle')) this.setState('raid');   // 漁り屋: rummage instead of patrolling (src/bot-raider.js)
    let speed = 0, faceTarget = null;
    const tgt = this.visible && this.lastSeen ? this.lastSeen : null;
    switch (this.state) {
      case 'idle': {
        this.idleT -= dt;
        if (this.lookAt) faceTarget = this.lookAt;
        if (this.idleT <= 0) { this.lookAt = null; this.setState('patrol'); }
        break;
      }
      case 'patrol': {
        if (!this.path) {
          if (this.wayT > 0) break;
          this.wayT = 0.8;
          const pois = this.mgr.patrolPoints(this);
          const p = pick(pois);
          if (!p || !this.goTo(p.x + rand(-3, 3), p.z + rand(-3, 3))) { this.idleT = rand(1, 3); this.setState('idle'); break; }
        }
        if (this.lookAt) faceTarget = this.lookAt;   // was that somebody? he stops and looks
        else if (this.followPath(dt, this.K.boss ? 1.2 : 1.5)) { this.idleT = rand(2, 7); this.setState('idle'); }
        break;
      }
      case 'alert': {
        // investigate last known position carefully
        if (!this.lastSeen) { this.setState('patrol'); break; }
        if (this.repathT > 4 || (!this.path && this.wayT <= 0)) { this.wayT = 0.7; this.goTo(this.lastSeen.x, this.lastSeen.z); if (!this.path) { this.noWay(); this.setState('search'); break; } }
        if (!this.path) { if (this.stateT > 25) this.setState('search'); break; }
        this.repathT += dt;
        if (this.followPath(dt, 2.2) || this.stateT > 25) { this.setState('search'); }
        this.wantCrouch = false;
        break;
      }
      case 'combat': {
        if (tgt) {
          faceTarget = tgt;
          const dist = Math.hypot(tgt.x - this.pos.x, tgt.z - this.pos.z);
          // strafe / hold
          this.strafeT -= dt;
          if (this.strafeT <= 0) {
            this.strafeT = rand(0.8, 2.2);
            const r = Math.random();
            this.strafe = r < 0.35 ? 0 : r < 0.67 ? 1 : -1;
            this.wantCrouch = dist > 18 && Math.random() < 0.45;
            if (this.K.boss) this.wantCrouch = false;
          }
          if (this.strafe) {
            const a = Math.atan2(tgt.x - this.pos.x, tgt.z - this.pos.z) + this.strafe * Math.PI / 2;
            const sx = Math.sin(a), sz = Math.cos(a);
            if (this.mgr.nav.walkable(this.pos.x + sx * 1.2, this.pos.z + sz * 1.2)) this.moveDir = { x: sx, z: sz, speed: this.wantCrouch ? 1.2 : 2.4 };
            else this.strafe = -this.strafe;
          }
          // push forward with short-range weapons
          if (dist > (this.wdef.cls === 'shotgun' ? 8 : this.wdef.cls === 'pistol' || this.wdef.cls === 'smg' ? 22 : 60) && !this.moveDir) {
            const a = Math.atan2(tgt.x - this.pos.x, tgt.z - this.pos.z);
            if (this.mgr.nav.lineWalkable(this.pos.x, this.pos.z, this.pos.x + Math.sin(a) * 2, this.pos.z + Math.cos(a) * 2)) this.moveDir = { x: Math.sin(a), z: Math.cos(a), speed: 2.6 };
          }
          this.tryShoot(dt, tgt);
          if (!(this.coverCd > 0) && dist > 10 && Math.random() < dt * (this.K.boss ? 0.08 : 0.12)) this.seekCover();   // mid-range firefight: use cover now and then
        } else {
          // lost sight
          this.fireCd -= dt;
          const since = g.time - this.lastSeenT;
          if (this.lastSeen) faceTarget = this.lastSeen; else { this.setState('search'); break; }   // nobody known to fight: look around instead
          if (since > 0.6) this.wantCrouch = false;   // down behind something he would never see him again
          if (since > 1.5) {
            if (this.weapon.loaded < this.wdef.mag * 0.5 && this.reloadT <= 0) { this.reloadT = 2.6; this.weapon.loaded = 0; this.tryShoot(0, this.lastSeen); }
            if (this.reloadT > 0) this.tryShoot(dt, this.lastSeen);
            else if (since > 3) {
              // flank / push to last seen
              const L = this.lastSeen, Z = this.leash, out = Z && Math.hypot(L.x - Z.x, L.z - Z.z) > Z.r - 3;   // he may not follow: from one place to the next along his side, watching
              if (!this.path && this.wayT <= 0) {
                this.wayT = rand(0.7, 1);
                if (!(out ? this.watchPost(L) : this.goTo(L.x, L.z)) && !out) { this.noWay(); this.setState('search'); break; }
              }
              if (this.path) { faceTarget = out ? L : null; if (this.followPath(dt, out ? 2.6 : this.K.courage > 0.7 ? 3.6 : 2.4)) { if (!out) this.setState('search'); else { this.path = null; this.wayT = rand(1.8, 3.8); } } }
            }
          }
          if (since > 20) this.setState('search');
        }
        break;
      }
      case 'cover': {   // run to the spot, then hide (crouched, reload) ⇄ peek (stand up and shoot) until the timer ends
        const C = this.cov || (this.cov = { spot: { x: this.pos.x, z: this.pos.z }, phase: 'move', t: 0, until: 10 });
        C.t += dt;
        if (this.lastSeen) faceTarget = this.lastSeen;
        if (C.phase === 'move') {
          if (this.followPath(dt, 4.2) || this.stateT > 6) { C.phase = 'hide'; C.t = 0; C.dur = rand(1.0, 2.2); }
          else if (tgt && this.stateT > 0.6) this.tryShoot(dt, tgt);   // suppressive fire on the way
          break;
        }
        const L = this.lastSeen, phys = g.phys;
        // flanked: the enemy can see us even crouched → find another spot (or fight)
        if (L && this.stateT > 1 && phys.los(L.x, L.y, L.z, this.pos.x, 0.8, this.pos.z) && Math.hypot(L.x - this.pos.x, L.z - this.pos.z) > 4) {
          this.cov = null; this.coverCd = 0;
          if (!this.seekCover()) this.setState('combat');
          break;
        }
        if (L && Math.hypot(L.x - this.pos.x, L.z - this.pos.z) < 4) { this.cov = null; this.setState('combat'); break; }   // enemy on top of us
        if (C.phase === 'hide') {
          this.wantCrouch = true;
          if (this.reloadT > 0) this.tryShoot(dt, L || this.pos);
          else if (this.weapon.loaded < this.wdef.mag * 0.6) { this.weapon.loaded = 0; this.tryShoot(0, L || this.pos); }   // top up while hidden
          if (C.t > C.dur && this.reloadT <= 0) { C.phase = 'peek'; C.t = 0; C.dur = rand(1.1, 2.4); }
        } else {   // peek: stand up over / beside the cover and shoot
          this.wantCrouch = false;
          if (tgt) this.tryShoot(dt, tgt);
          if (C.t > C.dur || this.weapon.loaded <= 0) { C.phase = 'hide'; C.t = 0; C.dur = rand(0.9, 2.2); }
        }
        if (this.stateT > C.until) { this.wantCrouch = false; this.cov = null; this.setState('combat'); }
        break;
      }
      case 'search': {
        if (this.wayT > 0 && !this.path) { const a = this.scanYaw + Math.sin(this.wayT * 2.6) * 1.1; faceTarget = { x: this.pos.x + Math.sin(a) * 5, z: this.pos.z + Math.cos(a) * 5 }; }   // stops, looks left and right
        else {
          if (!this.path) {
            const near = !this.lastSeen || g.time - (this.noWayT ?? -99) < 25, c = near ? this.pos : this.inZone(this.lastSeen.x, this.lastSeen.z);   // no way to that place (another floor, a locked room): he looks round where he is
            const p = this.mgr.nav.randomWalkable(Math.random, c.x, c.z, near ? 9 : 14);
            if (!p || !this.goTo(p.x, p.z)) { if (!near) { this.noWay(); this.wayT = 0.4; break; } this.idleT = 2; this.setState('idle'); break; }
          }
          if (this.followPath(dt, 1.9)) { this.path = null; this.wayT = rand(0.8, 1.9); this.scanYaw = this.yaw; }
        }
        if (this.stateT > 30) { this.target = null; this.lastSeen = null; this.awareness = 0; this.setState('patrol'); }
        break;
      }
    }
    // boss / escort squad controller (src/bosses.js): may override movement & facing, adds custom states
    if (this.ctl) { const o = this.ctl.update(this, dt, tgt, faceTarget); if (o !== undefined) faceTarget = o; }
    // territory leash (bosses + escorts, src/bosses.js): never wander outside the zone; fight from its edge
    if (this.leash) {
      const L = this.leash, dx = L.x - this.pos.x, dz = L.z - this.pos.z, d = Math.hypot(dx, dz);
      if (d > L.r) {
        const sp = d > L.r + 6 ? 3.6 : 2.4, k = Math.min(4, d), nv = this.mgr.nav;
        if (nv.lineWalkable(this.pos.x, this.pos.z, this.pos.x + (dx / d) * k, this.pos.z + (dz / d) * k)) { this.path = null; this.moveDir = { x: dx / d, z: dz / d, speed: sp }; }
        else {   // a house in between: by the way round, not against its wall
          if (!(this.homeT > g.time)) { this.homeT = g.time + 3; this.goTo(this.pos.x, this.pos.z); }   // (goTo brings every place into the zone)
          this.moveDir = null; this.followPath(dt, sp);
        }
      } else if (this.moveDir && d > L.r - 2.5) {
        const outward = -(this.moveDir.x * dx + this.moveDir.z * dz) / (d || 1);
        if (outward > 0) { this.moveDir = null; this.path = null; this.wayT = Math.max(this.wayT, 0.5); }   // stop at the edge instead of stepping out
      }
    }
    // throwables (src/throwables.js): flee a live grenade / stagger while flashbanged
    const tw = g.throwables?.botOverride(this, dt);
    if (tw) { this.moveDir = tw.move; faceTarget = tw.face; }

    // stuck detection
    if (this.moveDir) {
      this.stuckT += dt;
      if (this.stuckT > 2) {
        if (this.pos.distanceTo(this.lastPos) < 0.6) {
          // walking into something: step off to the side (or back) for a moment, then look for the way again
          const nav = this.mgr.nav, a = Math.atan2(this.moveDir.x, this.moveDir.z), s = Math.random() < 0.5 ? 1 : -1;
          const off = [s * Math.PI / 2, -s * Math.PI / 2, Math.PI].map((d) => a + d).find((d) => nav.lineWalkable(this.pos.x, this.pos.z, this.pos.x + Math.sin(d) * 1.6, this.pos.z + Math.cos(d) * 1.6) && !this.mgr.game.phys.walled(this.pos.x, this.pos.y, this.pos.z, this.pos.x + Math.sin(d) * 1.2, this.pos.z + Math.cos(d) * 1.2, 1.75, 0.55));   // (small things are not on the map of ways)
          const again = this.mgr.game.time - (this.stuckAt ?? -99) < 9; this.stuckAt = this.mgr.game.time; this.stuckN = again ? Math.min(3, (this.stuckN || 1) + 1) : 1;   // the same thing again: further round it
          if (off !== undefined && !this.post) { this.side = { x: Math.sin(off), z: Math.cos(off), speed: 2.2 }; this.sideT = 0.5 + 0.5 * this.stuckN; }
          this.path = null; if (this.state === 'patrol') this.setState('idle');
        }
        this.stuckT = 0; this.lastPos.copy(this.pos);
      }
    }
    // small things (a crate, a planter, a lamp post) are not on the map of ways: held up by one, he goes round it at once
    if (this.moveDir && !(this.sideT > 0) && !this.post && (this.bumpT = (this.bumpT || 0) - dt) <= 0) {
      this.bumpT = 0.2; const D = this.moveDir, v = this.vel.x * D.x + this.vel.z * D.z, ph = g.phys, y = this.pos.y, free = (x, z, r) => ph.free(this.pos.x + x * r, this.pos.z + z * r, 0.3, y + 0.58, y + 1.6);
      if (v < D.speed * 0.3 && !free(D.x, D.z, 0.45)) {
        const a = Math.atan2(D.x, D.z), s = g.time - (this.bumpAt ?? -9) < 3 ? this.bumpS : Math.random() < 0.5 ? 1 : -1;
        for (const o of [0.8, 1.3, 1.8]) { const k = [s, -s].find((q) => { const x = Math.sin(a + q * o), z = Math.cos(a + q * o); return free(x, z, 0.5) && free(x, z, 1) && (Math.abs(y) > 1.2 || this.mgr.nav.walkable(this.pos.x + x, this.pos.z + z)); }); if (k) { this.bumpS = k; this.bumpAt = g.time; this.side = { x: Math.sin(a + k * o), z: Math.cos(a + k * o), speed: D.speed }; this.sideT = 0.35; break; } }
      }
    }
    if (this.sideT > 0) { this.sideT -= dt; this.moveDir = this.side; }

    // locomotion
    let tvx = 0, tvz = 0;
    if (this.moveDir) {
      speed = this.moveDir.speed * (1 - this.health.legPenalty * 0.4) * (this.crouch > 0.5 ? 0.6 : 1);
      tvx = this.moveDir.x * speed; tvz = this.moveDir.z * speed;
      if (!faceTarget) faceTarget = { x: this.pos.x + this.moveDir.x, z: this.pos.z + this.moveDir.z };
    }
    // elbow room: two bodies never share a place for long
    for (const o of this.mgr.bots) {
      if (o === this || !o.alive || o.downed || o.net) continue;
      const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z; if (dx > 0.8 || dx < -0.8 || dz > 0.8 || dz < -0.8 || Math.abs(this.pos.y - o.pos.y) > 1.2) continue;
      const d = Math.hypot(dx, dz); if (d > 0.8) continue;
      const a = d > 0.02 ? Math.atan2(dx, dz) : this.id * 2.4, k = (0.8 - d) * 2.2, x = Math.sin(a), z = Math.cos(a);
      if (Math.abs(this.pos.y) > 1.2 || this.mgr.nav.walkable(this.pos.x + x * 0.4, this.pos.z + z * 0.4)) { tvx += x * k; tvz += z * k; }   // (roofs and cellars are not on the map of ways)
    }
    this.vel.x = damp(this.vel.x, tvx, 8, dt);
    this.vel.z = damp(this.vel.z, tvz, 8, dt);
    this.vel.y -= (g.world.gravityAt?.(this.pos) ?? 13) * dt;   // maps with low gravity (宇宙基地)
    const res = g.phys.moveCharacter(this.pos, this.vel, dt, this.radius, 1.75 - this.crouch * 0.5);
    if (res.grounded) this.vel.y = 0;
    this.crouch = damp(this.crouch, (this.wantCrouch && (this.state === 'combat' || this.state === 'cover' || this.state === 'raid')) || (this.kneel && this.state === 'escort') ? 1 : 0, 6, dt);
    if (faceTarget) {
      const a = Math.atan2(faceTarget.x - this.pos.x, faceTarget.z - this.pos.z);
      this.yawGoal = a; this.yaw = turn(this.spin, this.yaw, a, this.state === 'combat', dt);
      if (faceTarget.y !== undefined) {
        const e = this.eyePos(_v3);
        const tp = Math.atan2(faceTarget.y - e.y, Math.hypot(faceTarget.x - e.x, faceTarget.z - e.z));
        this.aimPitch = damp(this.aimPitch, tp, 8, dt);
      }
    } else { this.yawGoal = null; this.aimPitch = damp(this.aimPitch, 0, 4, dt); }

    // footsteps (audible to player)
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (hs > 0.5) {
      this.walkPhase += hs * dt * 3.2;
      this.stepAcc = (this.stepAcc || 0) + hs * dt;
      if (this.stepAcc > 2) {
        this.stepAcc = 0;
        const pd = this.game.player.pos.distanceTo(this.pos);
        if (pd < 40) g.audio.sfx('footstep_' + g.audio.surfaceAt(this.pos), { pos: this.pos, volume: (hs > 3 ? 0.9 : 0.5) * (this.crouch > 0.5 ? 0.5 : 1) });   // crouch-walking is quieter (also feeds sound-hud.js)
      }
    } else this.walkPhase = damp(this.walkPhase, Math.round(this.walkPhase / Math.PI) * Math.PI, 6, dt);

    this.animate(dt, hs);
  }

  animate(dt, hs) {
    const m = this.m;
    if (!this.v) this.body();
    if (this.v?.rag) { const p = this.pos; this.v.getUp(this.fell, { x: p.x, y: p.y, z: p.z, yaw: this.yaw }); }   // revived
    m.root.position.copy(this.pos);
    m.root.rotation.y = this.yaw;
    this.recoilK = damp(this.recoilK || 0, 0, 14, dt);
    if (this.v) { this.pose(dt); return; }
    const sw = Math.sin(this.walkPhase) * clamp(hs / 2.5, 0, 1) * 0.65;
    const cr = this.crouch;
    m.hips.position.y = 0.92 - cr * 0.38 + Math.abs(Math.cos(this.walkPhase)) * 0.03 * clamp(hs / 3, 0, 1);
    m.legs[0].thigh.rotation.x = -sw - cr * 1.0;
    m.legs[1].thigh.rotation.x = sw - cr * 0.4;
    m.legs[0].shin.rotation.x = Math.max(0, sw) * 0.9 + cr * 1.7;
    m.legs[1].shin.rotation.x = Math.max(0, -sw) * 0.9 + cr * 0.9;
    m.torso.rotation.x = cr * 0.25;
    m.arms.rotation.x = -this.aimPitch - this.recoilK * 0.12 - cr * 0.25 + (this.state === 'patrol' || this.state === 'idle' || this.state === 'raid' ? 0.5 : 0);
    m.head.rotation.x = -this.aimPitch * 0.6;
    if (this.hurtT > 0) m.torso.rotation.z = Math.sin(this.hurtT * 30) * 0.06; else m.torso.rotation.z = 0;
  }

  /** The player has been through this body: a case takes its place, holding what was left. */
  toCrate() {
    if (this.alive || this.crate || !this.loot) return;
    const c = corpseCrate(), phys = this.mgr.game.phys;
    c.position.set(this.pos.x, phys.groundAt(this.pos.x, this.pos.z, 0.1, this.pos.y + 0.4), this.pos.z); c.rotation.y = this.yaw || 0;
    this.mgr.group.add(c); this.crate = c; this.m.root.visible = false;
  }

  updateDead(dt) {
    if (this.crate) return;
    if (!this.v) this.body();
    if (this.v) { if (!this.v.rag) this.fall('thorax'); const R = this.v.rag, { dist, low } = this.sight(); if (R.done) { this.v.detail(dist, low, this.rank); if (!this.alive && !this.pooled) { this.pooled = true; if (!this.suit) { const c = this.v.world(3); this.mgr.game.effects.bloodPool?.(c.x, this.mgr.game.phys.groundAt(c.x, c.z, 0.1, c.y + 0.2), c.z); } } if (this.suit && !this.alive && !this.lampOff) { this.lampOff = true; this.v.dress(suitParts(suitKind(this), false), this.weapon); } return; } this.v.step(dt, null, dist, low, this.rank); followBones(this.m, this.v.rig); const P = this.v.rig.P[0], w = this.fell, cy = Math.cos(w.yaw), sy = Math.sin(w.yaw); this.pos.x = w.x + w.scale * (P.x * cy + P.z * sy); this.pos.z = w.z + w.scale * (-P.x * sy + P.z * cy); this.pos.y = this.mgr.game.phys.groundAt(this.pos.x, this.pos.z, 0.1, w.y + Math.max(0, P.y)); return; }
    if (this.deathT > 1.2) { if (!this.pooled) { this.pooled = true; const c = this.m.torso.getWorldPosition(new THREE.Vector3()); this.mgr.game.effects.bloodPool?.(c.x, this.pos.y, c.z); } return; }
    this.deathT += dt;
    const k = clamp(this.deathT / 0.7, 0, 1);
    const e = 1 - (1 - k) * (1 - k);
    const m = this.m;
    m.body.rotation.x = -e * Math.PI / 2 * 0.98;
    m.body.rotation.z = e * 0.2 * this.fallDir;
    m.legs.forEach((l) => { l.thigh.rotation.x = damp(l.thigh.rotation.x, 0.1, 6, dt); l.shin.rotation.x = damp(l.shin.rotation.x, 0.2, 6, dt); });
    m.hips.position.y = damp(m.hips.position.y, 0.75, 4, dt);
    m.arms.rotation.x = damp(m.arms.rotation.x, 1.2, 4, dt);
    m.root.position.y = this.pos.y + 0.12 * e;
    // settle on ground
    this.vel.y -= (this.mgr.game.world.gravityAt?.(this.pos) ?? 13) * dt;
    this.mgr.game.phys.moveCharacter(this.pos, this.vel, dt, 0.2, 0.5);
  }

  dispose() { this.v?.dispose(); this.v = null; this.mgr.group.remove(this.m.root); if (this.crate) this.mgr.group.remove(this.crate); }
}

const KICK = { pistol: 0.85, smg: 0.7, rifle: 1, dmr: 1.6, shotgun: 2.4 };   // how hard a shot goes through the body (1 = assault rifle)
const CALM_POSE = new Set(['patrol', 'idle', 'raid', 'escort', 'squad']);
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();

// ---------------------------------------------------------------- manager
export class Bots {
  constructor(game, nav) {
    this.game = game;
    this.nav = nav;
    this.group = new THREE.Group();
    game.scene.add(this.group);
    this.bots = [];
    this.waveT = 0;
    this.raiders = new RaiderDirector(this); loadChars();
  }

  debugRaiders() { return debugRaiders(this); }

  /** Before a raid is seen: programs and pictures for people (src/chars/view.js). */
  warm() { const g = this.game; if (DATA.ready && g.renderer) { charAtlas(g.renderer, g.quality?.pbr === false); warmPeople(g); } }
  clear() { for (const b of this.bots) b.dispose(); newCast(); this.bots = []; this.waveT = 0; }

  targets() { return [this.game.player, ...this.bots]; }
  get alive() { return this.bots.filter((b) => b.alive); }

  spawn(kind, x, z, home) {
    const k = this.nav.nearestWalkable(x, z, 10);
    if (k < 0) return null;
    const c = this.nav.center(k);
    const b = new Bot(this, kind, c.x, c.z, home || c);
    this.bots.push(b);
    return b;
  }

  /** Initial population for a raid. */
  populate(world, playerSpawn) {
    this.loud = false;
    const far = (p, d) => Math.hypot(p.x - playerSpawn.x, p.z - playerSpawn.z) > d;
    // boss camp
    // (on 旧第七物流区画 the camp's old fixed 'boss' is superseded by the rolled boss squads in src/bosses.js; its guards stay)
    const rolledBosses = (world.mapId || 'outskirts') === 'outskirts';
    // a post one would look straight at when dropping in is left empty this time: its people stand at another one
    const P = this.game.phys, up = (p, h) => P.groundAt(p.x, p.z, 0.3, 40) + h, stare = (s) => !far(s, 75) && (!far(s, 30) || P.los(playerSpawn.x, up(playerSpawn, 1.6), playerSpawn.z, s.x, up(s, 1.5), s.z)), posts = world.botSpawns.filter((s) => !stare(s));
    for (const s of world.botSpawns) if (s.kind !== 'boss' || !rolledBosses) { let q = s; if (stare(s) && posts.length) { const o = pick(posts); q = { x: o.x + rand(-4, 4), z: o.z + rand(-4, 4) }; } this.spawn(s.kind, q.x, q.z, { x: q.x, z: q.z, camp: true }); }
    // drifters at POIs
    const pois = world.pois.filter((p) => far(p, 55));
    const nDrift = this.game.settings?.botCount ?? 9;
    for (let i = 0; i < nDrift && pois.length; i++) {
      const p = pois.splice(Math.floor(Math.random() * pois.length), 1)[0];
      this.spawn('drifter', p.x + rand(-3, 3), p.z + rand(-3, 3));
    }
    // a mercenary pair, far from the player
    const mp = world.playerSpawns.filter((p) => far(p, 120));
    const m = pick(mp.length ? mp : world.pois.filter((p) => far(p, 90)));
    if (m) { this.spawn('mercenary', m.x, m.z); this.spawn('mercenary', m.x + 2, m.z + 1.5); }
    this.raiders.onPopulate(this.bots);   // one of the pair rummages; 2 more drop in later (src/bot-raider.js)
  }

  /** 賞金首 (src/bounty.js): main.js calls this after the boss squads are placed, so the bounty camps away from them. */
  populateBounty(world, playerSpawn) {
    try { bountyOnPopulate(this, world, playerSpawn, upgradeBotAmmo); } catch (e) { console.warn('[bounty]', e); }
  }

  patrolPoints(bot) {
    const pois = this.game.world.pois;
    if (bot.home.camp) return [bot.home, { x: bot.home.x + 8, z: bot.home.z + 6 }, { x: bot.home.x - 8, z: bot.home.z - 5 }, { x: bot.home.x + 4, z: bot.home.z - 10 }];
    if (bot.faction === 'pmc') return pois;
    return pois.filter((p) => Math.hypot(p.x - bot.home.x, p.z - bot.home.z) < 70);
  }

  /** The first seconds of a sortie: enemies do not spot the player's side until somebody of it opens fire (or hits one of them). */
  calm() { const g = this.game; return !this.loud && !g.storyRun && !g.rangeMode && g.state === 'raid' && g.raidT < 10; }
  onNoise(pos, radius, src) { if (radius >= 60 && src?.faction === 'player') this.loud = true; for (const b of this.bots) b.hear(pos, radius, src); }

  /** Ray vs all bots (alive only). Returns {t, part, bot} */
  update(dt) {
    const now = performance.now(); if (now > (this.rankAt || 0)) { this.rankAt = now + 250; place(this.game.world?.mapId || 'outskirts', !!this.game.weather?.cur?.rain); const c = this.game.camera.position; this.bots.slice().sort((a, b) => a.pos.distanceToSquared(c) - b.pos.distanceToSquared(c)).forEach((b, i) => { b.rank = i; }); }   // who gets the detailed models (src/chars/view.js); real time, so the slow motion of a death does not keep the coarse ones
    for (const b of this.bots) b.update(dt);
    (this.contact ||= new Contact(this.group)).frame(this.bots, this.game.camera, this.game.quality?.pbr === false);
    this.raiders.update(dt);
    // scav waves: occasional new drifters spawn far from the player
    this.waveT += dt;
    if (this.waveT > 150 && !this.game.duel && this.alive.length < 14) {
      this.waveT = 0;
      const pp = this.game.player.pos;
      const cand = this.game.world.pois.filter((p) => Math.hypot(p.x - pp.x, p.z - pp.z) > 70);
      const n = 1 + Math.floor(Math.random() * 2);
      const p = pick(cand);
      if (p) for (let i = 0; i < n; i++) this.spawn('drifter', p.x + rand(-4, 4), p.z + rand(-4, 4));
    }
  }

  lootTargets() { return this.bots.filter((b) => !b.alive && b.loot).map((b) => b.loot); }
}

export { PART_LABEL };
