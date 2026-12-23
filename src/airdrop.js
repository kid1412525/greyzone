// ============================================================
// GREYZONE — airdrop event (空中補給の投下).
// Once per raid (chance-based) somewhere between 25% and 70% of the raid time:
//   1. a red smoke column + flare marks an open landing zone (HUD toast, [M] map marker),
//   2. a transport aircraft drones over and releases a crate,
//   3. the crate descends under a parachute and lands on the ground (thud, loud noise),
//   4. the player pries it open (5 s, noisy) → a loot container with the 'airdrop' table.
// Some nearby bots abandon their patrol and head for the drop zone; a mercenary pair is sent
// in when it lands, so the crate is usually contested.
// Debug: game.airdrop.force({ fast: true, near: true }) — starts the event immediately.
// ============================================================
import * as THREE from 'three';
import { ITEMS, LOOT_TABLES } from './items.js';
import { generateLoot, newItem } from './inventory.js';
import { rarityOf } from './rarity.js';
import { ATTACH_LOOT } from './attach-extra.js';   // new premium attachments
import { BARREL_LOOT } from './barrels.js';
import { raidTier, setRaidTier } from './high-rate.js';
import { bossRaidState } from './boss-raid.js';   // ボスレイド: 2 sure drops, loot rolled at the boss raid's own 難度
import { ensureCollectDrops } from './collectibles.js';   // コレクション品 in the airdrop table
import { terrainH, WATER_Y } from './terrain.js';
import { canvasTexture, glowTexture, clamp, lerp, rand } from './utils.js';
import { registerSfx } from './audio.js';
import { litSmoke } from './effects.js';
import { mapMeta } from './maps/index.js';

const CHANCE = 0.6;          // chance that a raid has an airdrop
const PRY_TIME = 5;          // seconds to pry the crate open
const DROP_H = 95;           // release height above the landing zone
const FALL_SPEED = 3.6;      // m/s under canopy
const PLANE_LEAD = 18;       // seconds from smoke to the aircraft passing overhead
const PLANE_SPEED = 62;

// high-value loot table: rare weapons, armour, ammo, meds, valuables
LOOT_TABLES.airdrop = LOOT_TABLES.airdrop || {
  name: '空中補給コンテナ', gw: 6, gh: 5, rolls: [5, 8],
  items: [
    ['w_lr84', 2], ['w_br762', 2.5], ['w_m7', 0.35], ['ar_samurai', 0.8], ['ar_asura', 0.2], ['hm_maska', 0.5], ['hm_fast', 1], ['rk_armor', 2], ['rk_helmet', 2], ['w_hk416', 0.3], ['w_mpx', 0.3], ['w_usas', 0.3], ['w_mk20', 0.25], ['w_raitei', 0.3], ['w_mrad', 0.2], ['w_kb', 0.25], ['w_fal', 2], ['w_trg42', 1.5], ['w_vector', 1.5], ['w_m1014', 1.5], ['w_lm556', 2], ['w_mr762', 2.5], ['w_sa12', 2],
    ['ar_elite', 1.2], ['ar_fortress', 0.6], ['ar_bastion', 0.8], ['ar_assault', 2], ['hm_heavy', 1.5], ['hm_nv2', 1],
    ['bp_frame', 0.6], ['bp_carbon', 0.8], ['bp_raid', 1.2],
    ['a_84ap', 3, [10, 30]], ['a_84tr', 1.5, [6, 16]], ['a_762m', 2, [10, 30]], ['a_68fmj', 1.5, [10, 30]], ['a_68hyb', 0.4, [6, 16]], ['a_84hyb', 0.3, [5, 12]], ['a_47fmj', 1.5, [20, 50]], ['a_47ap', 1, [15, 40]], ['a_47hyb', 0.35, [10, 25]], ['a_556m', 2.5, [20, 50]], ['a_762ap', 3, [20, 40]], ['a_556ap', 3, [30, 60]], ['a_12sabot', 2, [8, 16]], ['a_11sc', 1.5, [10, 24]],
    ['l_goldbar', 1], ['l_thermal', 0.8], ['l_vaccine', 0.5], ['l_chip', 0.8],
    ['m_surg', 3], ['m_surg2', 1], ['m_surg3', 1.2], ['m_kit3', 0.5], ['m_band3', 0.6], ['m_pain3', 0.6], ['m_stim3', 1], ['m_stim2', 1.5], ['m_clear2', 1], ['m_kit', 3],
    ['md_12x', 1], ['md_16x', 0.6], ['md_lpvo6', 1.5], ['md_m7_supp', 0.04], ['md_m7_optic', 0.04], ['md_m7_grip', 0.04], ['md_m7_pg', 0.04], ['md_m7_stock', 0.04], ['md_mrad_supp', 0.04], ['md_mrad_optic', 0.04], ['md_mrad_grip', 0.04], ['md_mrad_pg', 0.04], ['md_mrad_stock', 0.04], ['md_kb_supp', 0.04], ['md_kb_optic', 0.04], ['md_kb_tac', 0.04], ['md_kb_stock', 0.04], ['md_kb_mag', 0.04], ['md_supp762', 1.5], ['md_supp84', 1.2], ['md_drum556', 1.5],
    ['l_gpu', 0.75], ['l_paint', 0.3], ['l_statue', 0.2], ['l_diamond', 0.08], ['l_optic', 1], ['l_cmdkey', 0.6], ['l_scanner', 1.5], ['l_docs', 2], ['l_radio', 2],
    ['t_frag', 2], ['cash', 2, [20000, 80000]],
  ],
};
LOOT_TABLES.airdrop.items.push(...ATTACH_LOOT.airdrop.filter(([id]) => !LOOT_TABLES.airdrop.items.some((e) => e[0] === id)), ...BARREL_LOOT.airdrop);   // new red barrels / premium suppressors
ensureCollectDrops();

// ------------------------------------------------------------ sounds
registerSfx('airdrop_plane', {   // distant turboprop drone, swells and fades (~16 s)
  prio: 4, reverb: 0.3, gain: 0.9, vary: 0.02,
  fn(v, t, p) {
    const dur = 16, lp = v.filter('lowpass', 520, 0.9), eg = v.gain(0);
    eg.gain.setValueAtTime(0, t); eg.gain.linearRampToValueAtTime(0.55, t + dur * 0.55); eg.gain.linearRampToValueAtTime(0, t + dur);
    lp.frequency.setValueAtTime(260, t); lp.frequency.linearRampToValueAtTime(900, t + dur * 0.5); lp.frequency.linearRampToValueAtTime(220, t + dur);
    for (const [f, g] of [[58, 0.5], [87, 0.3], [116.5, 0.22]]) {
      const o = v.osc('sawtooth', f * p, t, t + dur);
      o.frequency.setValueAtTime(f * p * 1.04, t); o.frequency.linearRampToValueAtTime(f * p * 0.95, t + dur);   // doppler
      const og = v.gain(g); o.connect(og); og.connect(lp);
    }
    const n = v.noise(t, t + dur), nb = v.filter('bandpass', 380, 0.7), ng = v.gain(0.45);
    n.connect(nb); nb.connect(ng); ng.connect(lp);
    lp.connect(eg); eg.connect(v.out);
  },
});
registerSfx('airdrop_flare', {   // igniter pop + fizz
  prio: 3, reverb: 0.15, gain: 0.8, vary: 0.05, ref: 6,
  fn(v, t, p) {
    v.click(t, 1300 * p, 0.4, 0.03);
    v.nb(t + 0.02, { f: 3200 * p, q: 0.7, a: 0.2, hold: 2.5, d: 1.5, g: 0.35 });
    v.grains(t + 0.2, 3.5, { f: 1800 * p, q: 1, g: 0.08, dmin: 0.01, dmax: 0.04, gap: 0.03, fvar: 0.5 });
  },
});
registerSfx('airdrop_land', {    // heavy crate hits the ground
  prio: 5, reverb: 0.2, gain: 1, vary: 0.04, ref: 10,
  fn(v, t, p) {
    v.tone(t, { f: 70 * p, f2: 34, a: 0.003, d: 0.45, g: 0.9 });
    v.nb(t, { type: 'lowpass', f: 600, f2: 120, a: 0.002, d: 0.35, g: 0.7 });
    v.grains(t + 0.03, 0.4, { f: 1400, q: 0.8, g: 0.12, dmin: 0.004, dmax: 0.015, gap: 0.01 });
    v.ring(t + 0.01, 310 * p, [1, 2.3, 3.9], 0.08, 0.5);
  },
});
registerSfx('airdrop_pry', {     // crowbar on steel latch
  prio: 3, reverb: 0.1, gain: 0.8, vary: 0.1, ref: 5,
  fn(v, t, p) {
    v.nb(t, { f: 1800 * p, f2: 900 * p, q: 6, a: 0.05, d: 0.35, g: 0.25 });
    v.ring(t + 0.3, 620 * p, [1, 2.76, 5.4], 0.12, 0.35);
    v.click(t + 0.32, 2200, 0.25, 0.02);
  },
});

// ------------------------------------------------------------ models
const M = {};
function mats() {
  if (M.crate) return M;
  const side = canvasTexture(128, (c, W, H) => {
    c.fillStyle = '#4b5638'; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 6; c.strokeRect(5, 5, W - 10, H - 10);
    c.fillStyle = '#e8dfb8'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'bold 30px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif'; c.fillText('補給', W / 2, H * 0.4);
    c.font = 'bold 18px monospace'; c.fillText('SUPPLY', W / 2, H * 0.68);
    c.fillStyle = '#c8402e'; c.fillRect(0, H * 0.86, W, 6);
  });
  M.crate = new THREE.MeshStandardMaterial({ map: side, roughness: 0.75, metalness: 0.2 });
  M.strap = new THREE.MeshStandardMaterial({ color: '#2a2a26', roughness: 0.9 });
  M.chute = new THREE.MeshStandardMaterial({ color: '#d8783a', roughness: 0.95, side: THREE.DoubleSide });
  M.chute2 = new THREE.MeshStandardMaterial({ color: '#e8e2d2', roughness: 0.95, side: THREE.DoubleSide });
  M.line = new THREE.LineBasicMaterial({ color: '#cfc8b0' });
  M.plane = new THREE.MeshStandardMaterial({ color: '#4e5450', roughness: 0.7, metalness: 0.3 });
  M.puff = new THREE.SpriteMaterial({ map: puffTexture(), color: '#c4523e', transparent: true, depthWrite: false, opacity: 0.6 });
  return M;
}
function puffTexture() {
  return canvasTexture(64, (c, W, H) => {
    const g = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.5, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  });
}

function crateModel() {
  const m = mats(), G = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.0, 1.3), m.crate); body.position.y = 0.5; body.castShadow = true; body.receiveShadow = true; G.add(body);
  for (const r of [0, Math.PI / 2]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(1.34, 1.04, 0.12), m.strap); s.position.y = 0.5; s.rotation.y = r; G.add(s);
  }
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.08, 1.36), m.strap); lid.position.y = 1.02; G.add(lid);
  const beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color('#ff4020').multiplyScalar(3), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  beacon.position.y = 1.2; beacon.scale.setScalar(0.7); G.add(beacon);
  G.userData = { lid, beacon };
  return G;
}

function chuteModel() {
  const m = mats(), G = new THREE.Group();
  const canopy = new THREE.Group();
  for (let i = 0; i < 8; i++) {   // alternating gores
    const seg = new THREE.Mesh(new THREE.SphereGeometry(3.4, 6, 6, (i / 8) * Math.PI * 2, Math.PI / 4, 0, Math.PI * 0.42), i % 2 ? m.chute2 : m.chute);
    canopy.add(seg);
  }
  canopy.position.y = 6.2; canopy.scale.y = 0.75; G.add(canopy);
  const pts = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, r = 3.4 * Math.sin(Math.PI * 0.42);
    pts.push(Math.cos(a) * r, 6.2 + 3.4 * Math.cos(Math.PI * 0.42) * 0.75, Math.sin(a) * r, Math.cos(a) * 0.5, 1.05, Math.sin(a) * 0.5);
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  G.add(new THREE.LineSegments(lg, m.line));
  G.userData = { canopy };
  return G;
}

/** 宇宙基地: no air, so no parachute — an orbital tug overhead and a rocket sled that lowers the crate and flies off (sky crane). */
const lunar = (g) => g.world?.mapId === 'space';
function skyCrane() {
  const m = mats(), G = new THREE.Group(), body = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: '#d4d8da', roughness: 0.5, metalness: 0.1 }), gold = new THREE.MeshStandardMaterial({ color: '#c8902e', roughness: 0.3, metalness: 0.9 }), dark = new THREE.MeshStandardMaterial({ color: '#26292c', roughness: 0.6, metalness: 0.4 });
  const add = (geo, mt, x, y, z, rx = 0, rz = 0) => { const me = new THREE.Mesh(geo, mt); me.position.set(x, y, z); me.rotation.set(rx, 0, rz); me.castShadow = true; body.add(me); return me; };
  add(new THREE.CylinderGeometry(1.25, 1.25, 0.34, 8), white, 0, 0, 0); add(new THREE.CylinderGeometry(0.7, 0.9, 0.4, 8), gold, 0, 0.36, 0); add(new THREE.BoxGeometry(0.5, 0.3, 0.5), dark, 0, 0.7, 0); G.userData.flames = [];
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a); add(new THREE.SphereGeometry(0.34, 14, 10), gold, c * 0.95, 0.3, s * 0.95); add(new THREE.CylinderGeometry(0.11, 0.24, 0.42, 12), dark, c * 1.45, -0.28, s * 1.45, s * 0.35, -c * 0.35); add(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 6), dark, c * 1.2, 0, s * 1.2, 0, Math.PI / 2); const f = new THREE.Mesh(new THREE.ConeGeometry(0.2, 2.6, 10, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.25, 0.8), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); f.position.set(c * 1.45 + c * 0.55, -1.75, s * 1.45 + s * 0.55); f.rotation.set(Math.PI + s * 0.35, 0, c * 0.35); body.add(f); G.userData.flames.push(f); }
  body.position.y = 6.2; G.add(body); const pts = []; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pts.push(a * 0.7, 6.1, b * 0.7, a * 0.6, 1.05, b * 0.6); const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); G.userData.lines = new THREE.LineSegments(lg, m.line); G.add(G.userData.lines); G.userData.canopy = body; G.userData.sky = true; return G;
}
function tugModel() {
  const G = new THREE.Group(), w = new THREE.MeshStandardMaterial({ color: '#e4e7e8', roughness: 0.5, metalness: 0.2 }), s = new THREE.MeshStandardMaterial({ color: '#16263f', roughness: 0.25, metalness: 0.5 }); const add = (geo, m, x, y, z) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); G.add(me); };
  add(new THREE.CylinderGeometry(1.7, 1.7, 8, 18).rotateX(Math.PI / 2), w, 0, 0, 0); add(new THREE.ConeGeometry(1.7, 2, 18).rotateX(-Math.PI / 2), w, 0, 0, -5); add(new THREE.CylinderGeometry(0.6, 1.3, 1.8, 16).rotateX(Math.PI / 2), w, 0, 0, 5); for (const x of [-7, 7]) add(new THREE.BoxGeometry(9, 0.12, 3), s, x, 0, 0.6); const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color(2.4, 2.0, 1.5), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); gl.position.z = 7; gl.scale.setScalar(6); G.add(gl); return G;
}

function planeModel() {
  const m = mats(), G = new THREE.Group();
  const add = (geo, x, y, z) => { const me = new THREE.Mesh(geo, m.plane); me.position.set(x, y, z); G.add(me); return me; };
  add(new THREE.CylinderGeometry(1.4, 1.1, 22, 8).rotateX(Math.PI / 2), 0, 0, 0);
  add(new THREE.BoxGeometry(30, 0.35, 3.4), 0, 1.0, -1);
  add(new THREE.BoxGeometry(10, 0.3, 2.2), 0, 1.2, 9.6);
  add(new THREE.BoxGeometry(0.3, 4, 2.6), 0, 3, 9.6);
  for (const x of [-6, 6]) add(new THREE.CylinderGeometry(0.7, 0.7, 3.2, 8).rotateX(Math.PI / 2), x, 0.4, -2.6);
  return G;
}

class AirdropOne {
  constructor(game) {
    this.game = game;
    this.state = 'none';
    this.group = null;
    this.drawn = [];
  }

  /** Raid start: roll whether (and when) this raid gets a drop. o = { at: [s0, s1] } fixes the time window (boss raid). */
  start(o = null) {
    this.end();
    if (o) { this.state = o.at ? 'scheduled' : 'none'; this.at = o.at ? rand(o.at[0], o.at[1]) : 0; this.fast = 1; return; }
    const total = mapMeta(this.game.world.mapId).time || 1200;
    const w = this.window || [0.25, 0.7];
    this.state = Math.random() < (this.chance ?? CHANCE) ? 'scheduled' : 'none';
    this.at = total * rand(w[0], w[1]);
    this.fast = 1;
  }

  /** Debug / test hook: start the event now. opts.fast speeds up the plane & fall, opts.near drops close to the player. */
  force(opts = {}) {
    if (this.game.state !== 'raid') return 'not in raid';
    this.end();
    this.fast = typeof opts.fast === 'number' ? opts.fast : opts.fast ? 6 : 1;
    return this.begin(opts) ? `airdrop at ${this.lz.x.toFixed(1)},${this.lz.z.toFixed(1)}` : 'no landing zone';
  }

  end() {
    const g = this.game;
    if (this.group) { g.scene.remove(this.group); this.group.traverse((o) => o.geometry?.dispose?.()); this.group = null; }
    if (this.box) { this.box.y0 = this.box.y1 = -99; this.box = null; }
    if (this.container) { const L = g.containers?.list; const i = L ? L.indexOf(this.container) : -1; if (i >= 0) L.splice(i, 1); this.container = null; }
    if (this.light) { this.light.intensity = 0; if (this.pool?.owner === this) this.pool.owner = null; this.light = null; }
    this.state = 'none'; this.drawn = [];
  }

  /** Find an open landing zone: walkable, flat, dry, nothing overhead, not too close to the player. */
  pickZone(near) {
    const g = this.game, nav = g.nav, phys = g.phys, P = g.player.pos;
    const H = (g.world.half || 165) - 18;
    const ok = (x, z) => {
      if (Math.abs(x) > H || Math.abs(z) > H) return false;
      const h = terrainH(x, z);
      if (h < WATER_Y + 0.5) return false;
      for (const [dx, dz] of [[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5], [1.8, 1.8], [-1.8, 1.8], [1.8, -1.8], [-1.8, -1.8]]) {
        const px = x + dx, pz = z + dz;
        if (!nav.walkable(px, pz)) return false;
        const ph = terrainH(px, pz);
        if (Math.abs(ph - h) > 0.45) return false;
        if (phys.raycast(px, ph + 0.4, pz, 0, 1, 0, 160)) return false;          // roof / overhang
        if (phys.groundAt(px, pz, 0.6, ph + 50) > ph + 0.2) return false;         // something standing there
      }
      return true;
    };
    let best = null, bs = -Infinity;
    for (let i = 0; i < 500; i++) {
      const p = near ? nav.randomWalkable(Math.random, P.x, P.z, 40) : nav.randomWalkable(Math.random, 0, 0, H);
      if (!p || !ok(p.x, p.z)) continue;
      const d = Math.hypot(p.x - P.x, p.z - P.z);
      const ex = Math.min(...(g.extracts || []).map((e) => Math.hypot(e.x - p.x, e.z - p.z)), 999);
      const s = near ? -Math.abs(d - 22) : -Math.abs(d - 110) * 0.5 + Math.min(ex, 40) + rand(0, 25) - (d < 45 ? 200 : 0);
      if (s > bs) { bs = s; best = p; }
      if (i > 120 && best) break;
    }
    return best;
  }

  begin(opts = {}) {
    const g = this.game;
    const p = this.pickZone(opts.near);
    if (!p) { this.state = 'none'; return false; }
    const y = terrainH(p.x, p.z);
    this.lz = new THREE.Vector3(p.x, y, p.z);
    this.group = new THREE.Group(); g.scene.add(this.group);
    // smoke column + flare at the landing zone
    const m = mats();
    this.puffs = [];
    for (let i = 0; i < 26; i++) {
      const s = new THREE.Sprite(m.puff.clone());
      s.userData.t = i / 26; this.puffs.push(s); this.group.add(s);
    }
    this.flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color('#ff3a1a').multiplyScalar(4), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    this.flare.position.set(p.x, y + 0.25, p.z); this.flare.scale.setScalar(1.6); this.group.add(this.flare);
    // the flare light is shared and never leaves the scene: adding a light mid-raid changes the light count and
    // forces every material to recompile (a ~0.2s freeze). The newest flare borrows it.
    const L = this.pool?.light;
    if (L) { if (this.pool.owner && this.pool.owner !== this) this.pool.owner.light = null; this.pool.owner = this; this.light = L; L.intensity = 8; L.position.set(p.x, y + 0.8, p.z); }
    g.audio.sfx('airdrop_flare', { pos: this.lz });
    // aircraft path: straight line through the LZ from a random heading
    const a = Math.random() * Math.PI * 2;
    this.dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    this.lunar = lunar(g); if (this.lunar) { for (const s of this.puffs) s.visible = false; const b = this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.05, 60, 12, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.35, 0.18), transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); b.position.set(p.x, y + 30, p.z); this.group.add(b); }
    this.plane = this.lunar ? tugModel() : planeModel(); this.plane.rotation.y = Math.atan2(-this.dir.x, -this.dir.z); this.plane.visible = false; this.group.add(this.plane);
    this.state = 'inbound'; this.t = 0; this.planeSnd = false; this.crate = this.chute = null; this.chuteT = null;
    this.lead = PLANE_LEAD / this.fast;
    this.drawBots();
    g.hud.toast(this.lunar ? '軌道補給の投下予告 — 赤い光の柱が投下地点の目印 [M] 地図に表示' : '空中補給の投下予告 — 赤い発煙が投下地点の目印 [M] 地図に表示', 'warn');
    return true;
  }

  /** Some patrolling bots abandon their route and head for the drop zone. */
  drawBots() {
    const g = this.game, lz = this.lz;
    const cand = g.bots.bots.filter((b) => b.alive && b.faction !== 'player' && !b.ctl && !b.home?.camp && !b.ally && !b.isAlly && !b.squad && !b.friendly && !b.K?.boss
      && (b.state === 'patrol' || b.state === 'idle') && Math.hypot(b.pos.x - lz.x, b.pos.z - lz.z) < 230)
      .sort((p, q) => Math.hypot(p.pos.x - lz.x, p.pos.z - lz.z) - Math.hypot(q.pos.x - lz.x, q.pos.z - lz.z));
    for (const b of cand) {
      if (this.drawn.length >= 4) break;
      if (Math.random() < 0.65) this.drawn.push(b);
    }
  }

  /** A mercenary pair is sent in from far away when the crate lands. */
  sendMercs() {
    const g = this.game, lz = this.lz, P = g.player.pos;
    if (g.bots.alive.length >= 16) return;
    const sp = (g.world.playerSpawns || []).filter((s) => Math.hypot(s.x - lz.x, s.z - lz.z) > 90 && Math.hypot(s.x - P.x, s.z - P.z) > 70);
    const s = sp[Math.floor(Math.random() * sp.length)];
    if (!s) return;
    for (let i = 0; i < 2; i++) { const b = g.bots.spawn('mercenary', s.x + i * 2, s.z + i * 1.5); if (b) this.drawn.push(b); }
  }

  steerBots(dt) {
    this.steerT = (this.steerT || 0) - dt;
    if (this.steerT > 0) return;
    this.steerT = 1;
    const lz = this.lz;
    this.drawn = this.drawn.filter((b) => b.alive);
    for (const b of this.drawn) {
      if (b.state !== 'patrol' && b.state !== 'idle') continue;   // combat / alert / search: let the AI fight
      const d = Math.hypot(b.pos.x - lz.x, b.pos.z - lz.z);
      b.home = { x: lz.x, z: lz.z };                              // keeps later patrols near the drop
      if (d < 7) { if (b.state === 'patrol' && Math.random() < 0.5) { b.idleT = rand(3, 8); b.lookAt = { x: lz.x + rand(-20, 20), z: lz.z + rand(-20, 20) }; b.setState('idle'); } continue; }
      if (b.state === 'idle') b.setState('patrol');
      const gl = b.goal;
      if (!b.path || !gl || Math.hypot(gl.x - lz.x, gl.z - lz.z) > 8) b.goTo(lz.x + rand(-5, 5), lz.z + rand(-5, 5));
    }
  }

  update(dt) {
    const g = this.game;
    if (this.state === 'none') return;
    if (this.state === 'scheduled') { if (g.raidT >= this.at && g.timeLeft > 150) this.begin(); return; }
    this.t += dt;
    const lz = this.lz;
    this.animSmoke(dt);
    if (this.state !== 'opened' || this.t < 90) this.steerBots(dt);
    if (this.state === 'inbound') {
      // aircraft: overhead at t = lead
      const tt = (this.t - this.lead) * PLANE_SPEED * this.fast;
      this.plane.visible = Math.abs(tt) < 900;
      this.plane.position.set(lz.x + this.dir.x * tt, lz.y + DROP_H + 25, lz.z + this.dir.z * tt);
      if (!this.planeSnd && this.t > this.lead - 9 / this.fast) { this.planeSnd = true; if (!this.lunar) g.audio.sfx('airdrop_plane'); }
      if (this.t >= this.lead) {
        this.state = 'falling'; this.fallY = lz.y + DROP_H;
        this.crate = crateModel(); this.chute = this.lunar ? skyCrane() : chuteModel(); this.chute.scale.setScalar(this.lunar ? 1 : 0.15);
        this.crate.position.set(lz.x, this.fallY, lz.z); this.chute.position.copy(this.crate.position);
        this.group.add(this.crate, this.chute);
        g.hud.toast(this.lunar ? '補給コンテナが切り離された — スカイクレーンで降下中' : '補給コンテナが投下された — パラシュートで降下中', 'info');
      }
    }
    if (this.plane?.visible && this.state !== 'inbound') {
      const tt = (this.t - this.lead) * PLANE_SPEED * this.fast;
      this.plane.position.set(lz.x + this.dir.x * tt, lz.y + DROP_H + 25, lz.z + this.dir.z * tt);
      if (tt > 900) this.plane.visible = false;
    }
    if (this.state === 'falling') {
      const C = this.crate, ch = this.chute;
      ch.scale.setScalar(Math.min(1, ch.scale.x + dt * 1.2));
      this.fallY -= dt * FALL_SPEED * this.fast * (ch.scale.x < 0.9 ? 3 : 1);
      const ground = Math.max(lz.y, g.phys.groundAt(lz.x, lz.z, 0.7, this.fallY + 0.2));
      const sway = clamp((this.fallY - ground) / 20, 0, 1);
      C.position.set(lz.x + Math.sin(this.t * 0.7) * 1.2 * sway, Math.max(ground, this.fallY), lz.z + Math.cos(this.t * 0.55) * 1.2 * sway);
      C.rotation.z = Math.sin(this.t * 1.3) * 0.08 * sway; C.rotation.x = Math.cos(this.t * 1.1) * 0.06 * sway;
      ch.position.copy(C.position); ch.rotation.copy(C.rotation); if (ch.userData.flames) for (const f of ch.userData.flames) f.scale.y = 0.75 + Math.random() * 0.4;
      if (this.fallY <= ground) this.land(ground);
    } else if (this.chute?.userData.sky && this.chuteT != null) {   // sled: ropes off, throttle up, away
      this.chuteT += dt; this.chute.userData.lines.visible = this.chuteT < 0.6; const q = Math.max(0, this.chuteT - 0.6); this.chute.position.y = this.crate.position.y + q * q * 3.2; this.chute.position.x = this.crate.position.x + q * q * 1.4; for (const f of this.chute.userData.flames) f.scale.y = 1.3 + Math.random() * 0.5; if (this.chuteT > 9) { this.group.remove(this.chute); this.chute = null; }
    } else if (this.chute && this.chuteT != null) {
      // canopy collapses and drifts down beside the crate
      this.chuteT += dt;
      const k = clamp(this.chuteT / 3, 0, 1), cn = this.chute.userData.canopy;
      cn.scale.y = lerp(0.75, 0.05, k); cn.position.y = lerp(6.2, 0.3, k); this.chute.position.x = this.crate.position.x + k * 3.5;
      cn.rotation.z = k * 0.6;
      if (this.chuteT > 40) { this.group.remove(this.chute); this.chute = null; }
    }
    if (this.state === 'prying') {
      const P = g.player.pos;
      if (Math.hypot(P.x - lz.x, P.z - lz.z) > 3 || g.player.dead) { this.state = 'landed'; g.hud.toast('開封が中断された', 'warn'); }
      else {
        this.pryT += dt; this.prySnd -= dt;
        if (this.prySnd <= 0) { this.prySnd = 1.1; g.audio.sfx('airdrop_pry', { pos: this.cratePos }); }
        if (this.pryT >= PRY_TIME) this.open();
      }
    }
    if (this.crate) {
      const bc = this.crate.userData.beacon;
      bc.visible = this.state !== 'opened' && Math.sin(g.time * 5) > 0;
    }
  }

  animSmoke(dt) {
    const lz = this.lz, g = this.game;
    const life = this.state === 'opened' ? Math.max(0, 1 - (this.t - this.openedT) / 60) : 1; if (this.beam) this.beam.material.opacity = 0.34 * life * (0.8 + 0.2 * Math.sin(g.time * 3));
    this.flare.visible = life > 0; if (this.light) this.light.intensity = life > 0 ? 6 + Math.random() * 5 : 0;
    this.flare.material.opacity = 0.7 + Math.random() * 0.3;
    const wind = 0.6;
    for (const s of this.puffs) {
      s.userData.t += dt / 14;
      if (s.userData.t > 1) { s.userData.t -= 1; s.userData.ox = rand(-0.4, 0.4); s.userData.oz = rand(-0.4, 0.4); }
      const k = s.userData.t, h = k * 38;
      s.position.set(lz.x + (s.userData.ox || 0) + h * wind * 0.5 + Math.sin(k * 9 + g.time * 0.3) * k * 2, lz.y + 0.6 + h, lz.z + (s.userData.oz || 0) + h * wind * 0.2);
      s.scale.setScalar(1 + k * 9);
      s.material.opacity = (k < 0.08 ? k / 0.08 : 1 - k) * 0.55 * life;
      litSmoke(s.material, s.userData.base ||= s.material.color.clone(), g.effects?.light, (1 - k) ** 3 * 0.7);   // the flare lights the foot of the column
    }
  }

  land(ground) {
    const g = this.game, lz = this.lz, C = this.crate;
    C.position.set(lz.x, ground, lz.z); C.rotation.set(0, Math.random() * Math.PI, 0);
    this.cratePos = new THREE.Vector3(lz.x, ground + 0.7, lz.z);
    this.box = g.phys.addBox(lz.x - 0.65, ground, lz.z - 0.65, lz.x + 0.65, ground + 1.05, lz.z + 0.65, 'metal', { noNav: true });
    this.state = 'landed'; this.chuteT = 0;
    g.audio.sfx('airdrop_land', { pos: this.cratePos });
    const pool = g.effects?.norm;   // dust ring
    if (pool) for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; pool.spawn(lz.x + Math.cos(a) * 0.8, ground + 0.15, lz.z + Math.sin(a) * 0.8, Math.cos(a) * rand(2, 4.5), rand(0.2, 1), Math.sin(a) * rand(2, 4.5), 0.42, 0.38, 0.32, 0.55, rand(0.8, 1.6), 0.25, 1.1, 0.5, 2); }
    g.camShake?.(clamp(0.5 - g.player.pos.distanceTo(this.cratePos) / 60, 0, 0.4));
    g.bots.onNoise(this.cratePos, 110, null);
    this.sendMercs();
    g.hud.toast('補給コンテナが着地した — 争奪戦に備えろ', 'warn');
  }

  open() {
    const g = this.game;
    this.state = 'opened'; this.openedT = this.t;
    const lid = this.crate.userData.lid;
    lid.position.set(0.5, 1.1, 0); lid.rotation.z = -1.1;
    this.container = {
      kind: 'container', type: 'airdrop', table: 'airdrop', title: LOOT_TABLES.airdrop.name, name: LOOT_TABLES.airdrop.name,
      pos: this.cratePos.clone().setY(this.cratePos.y + 0.42), grid: null, revealed: null, searchTime: 1.8,
    };
    const tier = dropTier();
    const pick = this.bonus ? bonusPick(tier) : null;   // 機密: 金武器 / 極秘: 赤武器 or M7専用パーツ（確定枠）
    if (pick || tier !== raidTier()) {   // boss raid: roll now at its 難度 (the raid itself runs as ノーマル)
      const grid = atTier(tier, () => generateLoot('airdrop'));
      this.container.grid = pick ? withGuaranteed(grid, pick) : grid; this.container.revealed = new Set();
    }
    g.containers.list.push(this.container);
    g.audio.sfx('door', { pos: this.cratePos, pitch: 0.7 });
    g.bots.onNoise(this.cratePos, 40, g.player);
    g.hud.toast('補給コンテナを開封した — 中身の確認には時間がかかる', 'good');
  }

  /** F-interaction on the closed crate. Returns prompt HTML. */
  interact(press) {
    if (this.state !== 'landed' && this.state !== 'prying') return '';
    const g = this.game, eye = g.player.eye;
    const d = Math.hypot(this.cratePos.x - eye.x, this.cratePos.y - eye.y, this.cratePos.z - eye.z);
    if (d > 2.6) return '';
    if (this.state === 'prying') {
      const k = clamp(this.pryT / PRY_TIME, 0, 1);
      return `<span class="dr-busy">補給コンテナをこじ開け中…</span><span class="xr-bar"><i style="width:${(k * 100).toFixed(0)}%"></i></span><em>（離れると中断）</em>`;
    }
    if (press) { this.state = 'prying'; this.pryT = 0; this.prySnd = 0; g.bots.onNoise(this.cratePos, 35, g.player); }
    return `<kbd>F</kbd> 補給コンテナをこじ開ける<em>（約${PRY_TIME}秒・物音が響く）</em>`;
  }

  /** Tactical map marker. */
  drawMap(c, mv) {
    if (this.state === 'none' || this.state === 'scheduled' || !this.lz) return;
    const x = mv.wx(this.lz.x), y = mv.wz(this.lz.z), g = this.game;
    const r = 11 + Math.sin(g.time * 5) * 3;
    c.strokeStyle = 'rgba(230,90,60,0.85)'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#e0603e'; c.fillRect(x - 5, y - 5, 10, 10);
    c.strokeStyle = '#1a1a1a'; c.lineWidth = 1.2; c.strokeRect(x - 5, y - 5, 10, 10);
    c.beginPath(); c.moveTo(x - 5, y); c.lineTo(x + 5, y); c.stroke();
    const st = { inbound: '投下予告', falling: '降下中', landed: '着地・未開封', prying: '開封中', opened: '開封済' }[this.state] || '';
    const d = Math.round(Math.hypot(this.lz.x - g.player.pos.x, this.lz.z - g.player.pos.z));
    c.font = '600 12px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
    const right = x > mv.size * 0.7;
    c.textAlign = right ? 'right' : 'left';
    mv.label(c, `空中補給（${st}）${d}m`, right ? x - 16 : x + 16, y - 10, '#f09070');
    c.textAlign = 'left';
  }
}

// ---- 作戦難度の確定枠: one of the two guaranteed drops carries a sure-fire prize.
// 機密 → a gold (伝説) gun; 極秘 → a red (至宝) gun or an M7 exclusive attachment. Picked evenly.
const tradeableGun = (d) => d && d.type === 'weapon' && !d.bossOnly && !d.noTrade && !d.retired && d.price > 0;
function bonusPool(tier) {
  if (tier === 'kimitsu') return Object.keys(ITEMS).filter((id) => tradeableGun(ITEMS[id]) && rarityOf(id) === 4);
  if (tier === 'gokuhi') return Object.keys(ITEMS).filter((id) => (tradeableGun(ITEMS[id]) && rarityOf(id) === 5) || /^md_(m7|mrad|kb)_/.test(id));
  return [];
}
/** 難度 the crate is rolled at: a boss raid's own tier (ノーマル / 機密 / 極秘), else the raid's 作戦難度. */
const dropTier = () => bossRaidState()?.tier || raidTier();
/** Run fn with the loot tier temporarily set to `tier` (generateLoot weighs rarities by raidTier()). */
function atTier(tier, fn) { const prev = raidTier(); setRaidTier(tier); try { return fn(); } finally { setRaidTier(prev); } }
function bonusPick(tier) { const L = bonusPool(tier); return L.length ? L[Math.floor(Math.random() * L.length)] : null; }
/** Put `id` into the rolled crate grid, dropping the last rolled items if it does not fit. */
function withGuaranteed(grid, id) {
  const d = ITEMS[id];
  const it = newItem(id, d.type === 'weapon' ? { loaded: d.mag || 0 } : {});
  for (let i = 0; i < 12 && !grid.autoAdd(it); i++) { const last = grid.items[grid.items.length - 1]; if (!last) break; grid.remove(last); }
  return grid;
}

// Several drops per raid: guaranteed early + mid drops, a chance of a late third one.
const WAVES = [{ window: [0.12, 0.3], chance: 1 }, { window: [0.42, 0.6], chance: 1 }, { window: [0.7, 0.85], chance: 0.45 }];
// ボスレイド (15:00): exactly two drops, early enough to reach, loot and still extract (seconds from raid start).
const BR_WAVES = [{ at: [90, 150] }, { at: [300, 390] }];
export class Airdrop {
  constructor(game) {
    this.game = game;
    const light = new THREE.PointLight('#ff4020', 0, 22, 1.6);   // persistent, intensity 0 when idle (see begin())
    game.scene.add(light);
    const pool = { light, owner: null };
    this.list = WAVES.map((w) => Object.assign(new AirdropOne(game), w, { pool }));
  }
  /** Raid start — call after bosses.onRaidStart so a boss raid is known (bossRaidState). */
  start() {
    const br = !!bossRaidState();
    const k = Math.random() < 0.5 ? 0 : 1;   // 確定枠 rides one of the two sure drops
    this.list.forEach((a, i) => { a.bonus = i === k; a.start(br ? BR_WAVES[i] || {} : null); });
  }
  end() { for (const a of this.list) a.end(); }
  update(dt) { for (const a of this.list) a.update(dt); }
  interact(press) { for (const a of this.list) { const r = a.interact(press); if (r) return r; } return ''; }
  drawMap(c, mv) { for (const a of this.list) a.drawMap(c, mv); }
  force(opts) { return this.list[0].force(opts); }
  get state() { return this.list.map((a) => a.state).join(','); }
}

export { bonusPool, withGuaranteed };   // tests
