// ============================================================
// GREYZONE — in-raid map events (マップ内イベント).
// 0-2 events per raid, each at a random time after the 3 minute mark, never the same kind twice:
//   convoy   輸送車襲撃  an armoured truck broke down on a road; elite guards + a high-value cargo case
//   blackout 停電        indoor lighting dies for 2-4 min; some guards leave their posts
//   blizzard 吹雪        weather turns into a whiteout: snow particles, dense fog, wind, low visibility
// Same shape as src/airdrop.js. Nothing here adds / removes lights or builds materials mid-raid:
//   everything is built and shader-compiled at raid start (start()), events only toggle visibility / uniforms.
// Hooks: main.js (construct, start after airdrop.start, update, end), map.js (drawMap), indoor-lights.js (setPower),
//        weather.js (blackK ambient dimming).
// Debug: game.mapEvents.force('convoy' | 'blackout' | 'blizzard'), game.mapEvents.endAll()
// Public data (mini-map / tactical map): game.mapEvents.markers() → [{ kind, x, z, label, state }]
// ============================================================
import * as THREE from 'three';
import { LOOT_TABLES } from './items.js';
import { ITEMS } from './items.js';
import { generateLoot, newItem } from './inventory.js';
import { raidTier } from './high-rate.js';
import { bossRaidState } from './boss-raid.js';
import { terrainH, WATER_Y } from './terrain.js';
import { canvasTexture, haloTexture, clamp, lerp, rand, shuffle } from './utils.js';
import { registerSfx } from './audio.js';
import { mapMeta } from './maps/index.js';
import './airdrop.js';   // defines LOOT_TABLES.airdrop (the convoy cargo table is derived from it)

const MIN_AT = 180;             // no event before 3:00
const OUTSKIRTS_ROADS = [[-5, -165, 5, 165], [-165, 56, 165, 64], [-165, -48, -5, -40], [5, -64, 165, -56]];   // map.js ROADS (maps without mapView data)
const KIND_JP = { convoy: '輸送車襲撃', blackout: '停電', blizzard: '吹雪' };

// ------------------------------------------------------------ loot: derived from the airdrop table
function ensureConvoyTable() {
  if (LOOT_TABLES.convoy || !LOOT_TABLES.airdrop) return;
  const a = LOOT_TABLES.airdrop;
  LOOT_TABLES.convoy = { ...a, name: '輸送車の積荷', gw: 6, gh: 5, rolls: [5, 7], items: a.items.map((e) => e.slice()) };
}
ensureConvoyTable();

// ------------------------------------------------------------ sounds
registerSfx('mapevent_radio', {   // short radio squelch + two beeps
  prio: 4, reverb: 0.1, gain: 0.6, vary: 0.02,
  fn(v, t, p) {
    v.click(t, 2400 * p, 0.25, 0.03);
    v.nb(t + 0.02, { f: 2800 * p, q: 1.1, a: 0.01, hold: 0.12, d: 0.12, g: 0.1 });
    v.tone(t + 0.22, { f: 1180 * p, f2: 1180 * p, a: 0.004, d: 0.09, g: 0.22 });
    v.tone(t + 0.36, { f: 880 * p, f2: 880 * p, a: 0.004, d: 0.12, g: 0.22 });
  },
});
registerSfx('mapevent_power', {   // transformer thunk + descending hum (power down) / reverse feel is fine for power up
  prio: 5, reverb: 0.3, gain: 0.9, vary: 0.03, ref: 12,
  fn(v, t, p) {
    v.tone(t, { f: 120 * p, f2: 40, a: 0.004, d: 0.9, g: 0.7 });
    v.nb(t, { type: 'lowpass', f: 900, f2: 90, a: 0.002, d: 0.7, g: 0.6 });
    v.click(t + 0.02, 1200, 0.4, 0.03);
  },
});

// ------------------------------------------------------------ shared materials / textures (created once, kept across raids)
const M = {};
function mats() {
  if (M.body) return M;
  const std = (o) => new THREE.MeshStandardMaterial(o);
  M.body = std({ color: '#3d4535', roughness: 0.72, metalness: 0.35 });
  M.armor = std({ color: '#2d332b', roughness: 0.6, metalness: 0.5 });
  M.dark = std({ color: '#17191a', roughness: 0.85, metalness: 0.2 });
  M.tire = std({ color: '#0e0f10', roughness: 0.95 });
  M.glass = std({ color: '#101a22', roughness: 0.15, metalness: 0.7 });
  M.olive = std({ color: '#4b5638', roughness: 0.8, metalness: 0.2 });
  M.hazard = std({ color: '#c8a020', roughness: 0.6, metalness: 0.2 });
  M.crate = new THREE.MeshStandardMaterial({
    map: canvasTexture(128, (c, W, H) => {
      c.fillStyle = '#23272a'; c.fillRect(0, 0, W, H);
      c.strokeStyle = '#d6a420'; c.lineWidth = 7; c.strokeRect(6, 6, W - 12, H - 12);
      c.fillStyle = '#d6a420'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = 'bold 28px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif'; c.fillText('機密貨物', W / 2, H * 0.4);
      c.font = 'bold 15px monospace'; c.fillText('HIGH VALUE', W / 2, H * 0.68);
    }), roughness: 0.55, metalness: 0.5,
  });
  M.ampA = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff9a1a').multiplyScalar(3), toneMapped: false });
  M.ampB = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff9a1a').multiplyScalar(3), toneMapped: false });
  M.cone = new THREE.MeshStandardMaterial({ color: '#c42a1e', emissive: '#a01810', emissiveIntensity: 0.8, roughness: 0.6 });
  M.glowA = new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color('#ff9a1a').multiplyScalar(2.5), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false });
  M.glowB = M.glowA.clone();
  return M;
}

// ------------------------------------------------------------ helpers
function bump(g, key) { const st = g.profile?.stats; if (st) st[key] = (st[key] || 0) + 1; }
const totalTime = (g) => g.timeLeft + g.raidT || mapMeta(g.world.mapId).time || 1200;

/** "<nearest extract> near (C4)" — grid label in the same A-G / 1-7 form as the tactical map. */
function placeName(g, x, z) {
  const GR = g.world.mapView?.grid || { start: -175, step: 50, count: 7 };
  const ci = Math.floor((x - GR.start) / GR.step), ri = Math.floor((z - GR.start) / GR.step);
  const grid = ci >= 0 && ci < GR.count && ri >= 0 && ri < GR.count ? `${'ABCDEFG'[ci]}${ri + 1}` : '';
  let best = null, bd = 70;
  for (const e of g.extracts || []) { const d = Math.hypot(e.x - x, e.z - z); if (d < bd && e.name) { bd = d; best = e.name; } }
  return best ? `「${best}」付近${grid ? `（${grid}）` : ''}` : grid ? `${grid} 区画` : 'マップ上';
}

// ============================================================ 1. convoy
// local axes: +z = front of the truck, x = width. Footprint z -4.4..4.7, x ±1.3.
const COLLIDERS = [   // [x0,y0,z0,x1,y1,z1] (local, relative to the ground)
  [-1.1, 0.45, -4.3, 1.1, 1.35, 4.7],       // chassis
  [-1.31, 1.2, -4.2, -1.19, 2.35, 0.95], [1.19, 1.2, -4.2, 1.31, 2.35, 0.95],   // bed side walls
  [-1.25, 1.2, 0.9, 1.25, 3.0, 3.1],        // front wall + cab
  [-1.2, 1.2, 3.1, 1.2, 2.0, 4.7],          // engine
  [-0.75, 1.32, -3.5, 0.75, 2.3, -2.3],     // cargo case
];
const CASE_LOCAL = [0, 1.85, -3.85];        // interaction point, just behind the cargo case

function buildTruck() {
  const m = mats(), G = new THREE.Group();
  const add = (geo, mat, x, y, z, o = {}) => {
    const me = new THREE.Mesh(geo, mat); me.position.set(x, y, z);
    me.castShadow = o.cast !== false; me.receiveShadow = true; G.add(me); return me;
  };
  const B = (w, h, d, mat, x, y, z, o) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, o);
  B(2.2, 0.45, 9.0, m.dark, 0, 0.95, 0.2);                       // chassis
  for (const z of [2.9, -0.9, -2.6]) for (const sx of [-1, 1]) {   // wheels
    add(new THREE.CylinderGeometry(0.55, 0.55, 0.42, 14).rotateZ(Math.PI / 2), m.tire, sx * 1.15, 0.55, z);
  }
  B(2.5, 0.12, 5.2, m.armor, 0, 1.26, -1.6);                      // bed floor
  for (const sx of [-1, 1]) {
    B(0.12, 0.95, 5.2, m.body, sx * 1.25, 1.8, -1.6);              // side walls
    B(0.2, 0.1, 5.2, m.hazard, sx * 1.25, 2.3, -1.6, { cast: false });
    B(0.08, 1.1, 1.6, m.armor, sx * 1.29, 1.95, 2.1);              // door armour
    B(0.06, 0.7, 1.2, m.glass, sx * 1.27, 2.5, 2.1, { cast: false });
  }
  B(2.5, 1.3, 0.15, m.body, 0, 1.95, 0.95);                       // bed front wall
  B(2.5, 1.7, 2.0, m.body, 0, 2.05, 2.1);                          // cab
  B(2.2, 0.75, 0.06, m.glass, 0, 2.45, 3.12, { cast: false });    // windshield
  B(2.2, 0.7, 1.4, m.dark, 0, 1.55, 3.85);                        // engine block
  const hood = B(2.3, 0.08, 1.5, m.body, 0, 0, 0.75); hood.removeFromParent();   // popped hood, hinged at the cab
  const hp = new THREE.Group(); hp.position.set(0, 2.0, 3.1); hp.rotation.x = -1.05; hp.add(hood); G.add(hp);
  B(2.5, 0.3, 0.3, m.armor, 0, 1.0, 4.7);                         // bumper
  B(1.2, 0.12, 0.25, m.dark, 0, 2.97, 2.4);                       // light bar
  const la = B(0.4, 0.14, 0.22, m.ampA, -0.4, 3.1, 2.4, { cast: false }), lb = B(0.4, 0.14, 0.22, m.ampB, 0.4, 3.1, 2.4, { cast: false });
  const ga = new THREE.Sprite(m.glowA); ga.position.set(-0.4, 3.2, 2.4); ga.scale.setScalar(3.4); G.add(ga);
  const gb = new THREE.Sprite(m.glowB); gb.position.set(0.4, 3.2, 2.4); gb.scale.setScalar(3.4); G.add(gb);
  // roof gun mount
  add(new THREE.CylinderGeometry(0.28, 0.34, 0.3, 8), m.dark, 0, 2.95, 1.4);
  B(0.12, 0.14, 1.1, m.dark, 0, 3.25, 1.75); B(0.3, 0.3, 0.5, m.armor, 0, 3.2, 1.3);
  // cargo
  B(1.0, 0.7, 0.9, m.olive, -0.65, 1.7, -0.9); B(0.9, 0.6, 1.0, m.olive, 0.65, 1.65, -0.9);
  const crate = B(1.5, 0.95, 1.2, m.crate, 0, 1.8, -2.9);
  const lid = B(1.52, 0.1, 1.22, m.dark, 0, 2.32, -2.9);
  // warning triangles on the road behind
  for (const sx of [-1, 1]) add(new THREE.ConeGeometry(0.4, 0.7, 3), m.cone, sx * 1.1, 0.35, -7.0, { cast: false });
  G.userData = { lid, crate, la, lb, ga, gb, hood: hp };
  G.visible = false;
  return G;
}

class Convoy {
  constructor(game) { this.game = game; this.state = 'none'; this.group = null; this.guards = []; }

  /** Raid start: build the truck hidden and pre-compile it. */
  prepare() {
    const g = this.game;
    this.dispose();
    this.group = buildTruck();
    g.scene.add(this.group);
    // warm-up: draw it (culling off, far below the ground) for a few real frames so the shader programs are built
    // in the real render pipeline; renderer.compile() alone does not match the post-processing render target.
    this.group.position.set(0, -300, 0); this.group.visible = true;
    this.group.traverse((o) => { o.frustumCulled = false; });
    this.warm = 4;
    this.state = 'ready';
  }

  endSmoke() { for (const c of this.smoke || []) c.on = false; this.smoke = null; }

  dispose() {
    const g = this.game; this.endSmoke();
    if (this.group) { g.scene.remove(this.group); this.group.traverse((o) => { o.geometry?.dispose?.(); if (o.isSprite && o.material && !Object.values(M).includes(o.material)) o.material.dispose?.(); }); this.group = null; }
    for (const b of this.boxes || []) { b.y0 = b.y1 = -99; }
    this.boxes = [];
    if (this.container) { const L = g.containers?.list; const i = L ? L.indexOf(this.container) : -1; if (i >= 0) L.splice(i, 1); this.container = null; }
    this.guards = []; this.state = 'none'; this.pos = null;
  }

  /** Footprint check for a truck centred at (x,z) with yaw (multiple of PI/2). Returns ground height or null. */
  fits(x, z, yaw) {
    const g = this.game, nav = g.nav, phys = g.phys;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    let hs = 0, n = 0, hmin = 1e9, hmax = -1e9;
    for (let lz = -5; lz <= 5.01; lz += 2.5) for (let lx = -2; lx <= 2.01; lx += 2) {
      const px = x + lx * c + lz * s, pz = z - lx * s + lz * c;
      if (!nav.walkable(px, pz)) return null;
      const ph = terrainH(px, pz);
      if (ph < WATER_Y + 0.4) return null;
      if (phys.groundAt(px, pz, 0.5, ph + 50) > ph + 0.5) return null;      // prop / wall in the way
      if (phys.raycast(px, ph + 0.5, pz, 0, 1, 0, 12)) return null;          // roof / overpass
      const gy = Math.max(ph, phys.groundAt(px, pz, 0.3, ph + 0.6));
      hs += gy; n++; hmin = Math.min(hmin, gy); hmax = Math.max(hmax, gy);
    }
    if (hmax - hmin > 0.55) return null;
    return hs / n;
  }

  /** Pick a stranded-truck spot: roads first, any wide open walkable area as fallback. */
  pickSpot() {
    const g = this.game, P = g.player.pos, nav = g.nav;
    const H = (g.world.half || 165) - 14;
    const roads = (g.world.mapView?.roads?.length ? g.world.mapView.roads : (g.world.mapId === 'outskirts' ? OUTSKIRTS_ROADS : [])).filter((r) => Math.max(r[2] - r[0], r[3] - r[1]) > 22);
    let best = null, bs = -Infinity;
    const consider = (x, z, yaw, bonus) => {
      if (Math.abs(x) > H || Math.abs(z) > H) return;
      const d = Math.hypot(x - P.x, z - P.z);
      if (d < 45) return;
      const y = this.fits(x, z, yaw);
      if (y == null) return;
      const s = bonus - Math.abs(d - 110) * 0.45 + rand(0, 30);
      if (s > bs) { bs = s; best = { x, z, y, yaw }; }
    };
    if (roads.length) {
      const wt = roads.map((r) => Math.max(r[2] - r[0], r[3] - r[1]));
      const tot = wt.reduce((a, b) => a + b, 0);
      for (let i = 0; i < 90; i++) {
        let q = Math.random() * tot, k = 0; while (k < roads.length - 1 && (q -= wt[k]) > 0) k++;
        const [x0, z0, x1, z1] = roads[k], alongX = x1 - x0 >= z1 - z0;
        const len = alongX ? x1 - x0 : z1 - z0;
        const u = rand(7, len - 7), cx = alongX ? x0 + u : (x0 + x1) / 2 + rand(-0.4, 0.4), cz = alongX ? (z0 + z1) / 2 + rand(-0.4, 0.4) : z0 + u;
        const yaw = (alongX ? Math.PI / 2 : 0) + (Math.random() < 0.5 ? Math.PI : 0);
        consider(cx, cz, yaw, 25);
      }
    }
    if (!best) {
      for (let i = 0; i < 260; i++) {
        const p = nav.randomWalkable(Math.random, 0, 0, H);
        if (p) consider(p.x, p.z, Math.floor(Math.random() * 4) * Math.PI / 2, 0);
      }
    }
    return best;
  }

  begin() {
    const g = this.game;
    if (!this.group) this.prepare();
    const spot = this.pickSpot();
    if (!spot) return false;
    const { x, z, y, yaw } = spot;
    const G = this.group;
    this.pos = new THREE.Vector3(x, y, z); this.yaw = yaw;
    G.position.set(x, y, z); G.rotation.set(0, yaw, 0); G.visible = true; this.warm = 0;
    G.traverse((o) => { o.frustumCulled = true; });
    // colliders (AABBs of the rotated local boxes; yaw is a multiple of PI/2)
    const c = Math.round(Math.cos(yaw)), s = Math.round(Math.sin(yaw));
    this.boxes = COLLIDERS.map(([x0, y0, z0, x1, y1, z1]) => {
      const ax = x + x0 * c + z0 * s, bx = x + x1 * c + z1 * s, az = z - x0 * s + z0 * c, bz = z - x1 * s + z1 * c;
      return g.phys.addBox(Math.min(ax, bx), y + y0, Math.min(az, bz), Math.max(ax, bx), y + y1, Math.max(az, bz), 'metal', { noNav: true });
    });
    // cargo case: no key, a few seconds to open
    const lx = CASE_LOCAL[0], lz = CASE_LOCAL[2];
    const cp = new THREE.Vector3(x + lx * c + lz * s, y + CASE_LOCAL[1], z - lx * s + lz * c);
    const tier = raidTier(), bonus = tier === 'zetsumitsu' ? 5 : tier === 'gokuhi' ? 4 : tier === 'kimitsu' ? 2 : 0;
    ensureConvoyTable();
    this.container = {
      kind: 'container', type: 'convoy', table: 'convoy', title: '輸送車の積荷', name: '輸送車の積荷',
      pos: cp, grid: generateLoot('convoy', Math.random, bonus), revealed: new Set(), searchTime: 3.5,
    };
    g.containers.list.push(this.container);
    this.spawnGuards(tier);
    this.t = 0; this.state = 'stranded';
    return true;
  }

  spawnGuards(tier) {
    const g = this.game, p = this.pos;
    const n = 3 + Math.floor(Math.random() * 3) + (tier === 'gokuhi' ? 0 : 0);
    const gear = tier === 'gokuhi' || tier === 'zetsumitsu' ? [['ar_fortress', 'hm_heavy'], ['ar_elite', 'hm_fast']] : tier === 'kimitsu' ? [['ar_elite', 'hm_fast'], ['ar_assault', 'hm_heavy']] : [['ar_assault', 'hm_fast'], ['ar_plate', 'hm_ball']];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rand(-0.4, 0.4), r = rand(5, 8.5);
      const kind = i % 3 === 2 || (tier !== 'normal' && i % 2 === 1) ? 'mercenary' : 'guard';
      const b = g.bots.spawn(kind, p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, { x: p.x, z: p.z, camp: true });
      if (!b) continue;
      const [ar, hm] = gear[i % gear.length];
      if (ITEMS[ar]) b.armor = newItem(ar, { dur: ITEMS[ar].maxDur });
      if (ITEMS[hm]) b.helmet = newItem(hm, { dur: ITEMS[hm].maxDur });
      try { b.refreshLook(); } catch (e) { /* look only */ }
      b.name = '輸送車の護衛'; b.convoy = true;
      this.guards.push(b);
    }
  }

  update(dt) {
    if (this.warm > 0 && this.group && --this.warm === 0 && this.state === 'ready') {
      this.group.visible = false; this.group.traverse((o) => { o.frustumCulled = true; });
    }
    if (this.state === 'none' || this.state === 'ready' || !this.group || !this.group.visible) return;
    const g = this.game, U = this.group.userData;
    this.t += dt;
    // cargo case opened by the player
    if (this.container && this.container.opened && this.state === 'stranded') {
      this.state = 'looted';
      U.lid.position.set(0.55, 2.38, -2.9); U.lid.rotation.z = -1.0;
      bump(g, 'convoyLoot');
      g.hud.toast('輸送車の積荷を奪った', 'good');
    }
    const d2 = (g.player.pos.x - this.pos.x) ** 2 + (g.player.pos.z - this.pos.z) ** 2;
    if (d2 > 260 * 260) { this.endSmoke(); return; }   // far away: nothing to animate
    // warning lights alternate
    const ph = Math.sin(g.time * 7) > 0;
    M.ampA.color.setRGB(ph ? 3 : 0.15, ph ? 1.6 : 0.08, ph ? 0.1 : 0.0); M.ampB.color.setRGB(ph ? 0.15 : 3, ph ? 0.08 : 1.6, ph ? 0 : 0.1);
    U.ga.visible = ph; U.gb.visible = !ph;
    // smoke: steam from the engine + the red flare on the road (src/effects.js)
    if (!this.smoke && !g.effects.vac(this.pos)) {
      const c = Math.cos(this.yaw), s = Math.sin(this.yaw), at = (lx, y, lz) => ({ x: this.pos.x + lx * c + lz * s, y: this.pos.y + y, z: this.pos.z - lx * s + lz * c });
      this.smoke = [g.effects.column({ ...at(0, 2.05, 3.7), col: [0.40, 0.41, 0.42], rate: 7, s0: 0.5, s1: 3.2, life: 5, rise: 1.25, a: 0.36, wind: 0.5, spread: 0.45 }), g.effects.column({ ...at(-1.9, 0.12, -6.2), col: [0.58, 0.10, 0.055], rate: 5, s0: 0.3, s1: 5.6, life: 9, rise: 2.6, a: 0.6, wind: 0.5, glow: [1.4, 0.2, 0.07], spread: 0.08, jet: 1, flare: [2.6, 0.42, 0.17] })];
    }
  }

  markerState() { return { stranded: '立ち往生', looted: '積荷回収済' }[this.state] || ''; }
}

// ============================================================ 2. blackout
class Blackout {
  constructor(game) { this.game = game; this.state = 'none'; this.left = []; this.removed = 0; }
  eligible() {
    const w = this.game.world, il = w.indoorLights;
    if (!il?.lamps?.length) return false;
    if (w.mapId === 'facility' && w.rt?.powered) return false;   // 非常電源が復旧済み: the grid is already back up
    return true;
  }
  begin() {
    const g = this.game;
    if (!this.eligible()) return false;
    this.state = 'out'; this.t = 0; this.dur = rand(120, 240); this.k = 1; this.fl = 0;
    this.homes = [];
    // some sentries leave their posts: wandering guards roam, a third of the fixed posts are simply gone
    const P = g.player.pos;
    for (const b of g.bots.bots.slice()) {
      if (!b.alive || b.K.boss || b.ctl?.info) continue;
      if (b.ctl && b.post && Math.hypot(b.pos.x - P.x, b.pos.z - P.z) > 30 && Math.random() < 0.35) {   // post sentry (guard-posts.js): thin out
        g.bots.bots.splice(g.bots.bots.indexOf(b), 1); b.alive = false; b.dispose(); this.removed++;
      } else if (!b.ctl && b.kind === 'guard' && b.home?.camp && !b.convoy && Math.random() < 0.6) {
        this.homes.push([b, b.home]); b.home = { x: b.home.x, z: b.home.z, camp: false };   // base AI then roams the POIs near its home
        if (b.state === 'idle' || b.state === 'patrol') { b.path = null; b.setState('patrol'); }
      }
    }
    g.audio.sfx('mapevent_power');
    return true;
  }
  /** power level 0..1 with flicker on the way down / up */
  level() {
    const t = this.t, T = this.dur;
    const flick = (u) => (Math.sin(u * 41) * Math.sin(u * 13.7) > 0.05 ? 1 : 0);
    if (t < 2.2) return flick(t) * (1 - t / 2.2);
    if (t > T - 3) { const u = (t - (T - 3)) / 3; return u > 0.85 ? 1 : flick(t) * u; }
    return 0;
  }
  update(dt) {
    if (this.state !== 'out') return;
    const g = this.game, il = g.world.indoorLights;
    this.t += dt;
    if (g.world.mapId === 'facility' && g.world.rt?.powered && this.t < this.dur - 3) this.dur = this.t + 3;   // emergency power restored: end early
    const k = this.t >= this.dur ? 1 : this.level();
    if (Math.abs(k - this.k) > 0.01 || k === 1 || k === 0) { this.k = k; il?.setPower?.(k); if (g.weather) g.weather.blackK = 1 - k; }
    if (this.t >= this.dur) this.finish(true);
  }
  finish(announce) {
    const g = this.game;
    g.world?.indoorLights?.setPower?.(1);
    if (g.weather) g.weather.blackK = 0;
    for (const [b, h] of this.homes || []) if (b.alive) b.home = h;
    this.homes = []; this.state = 'none';
    if (announce) { g.audio.sfx('mapevent_power', { pitch: 1.3 }); g.hud.toast('電力が復旧した — 屋内の照明が戻った', 'info'); }
  }
  end() { if (this.state === 'out') this.finish(false); this.state = 'none'; }
}

// ============================================================ 3. blizzard
const SNOW_VS = `
uniform float uTime; uniform vec3 uCam; uniform vec3 uBox; uniform vec3 uVel; uniform float uScale; uniform float uSize; uniform sampler2D uRoof;
attribute vec3 aSeed; varying float vA;
void main() {
  vec3 p = aSeed * uBox + uVel * uTime;
  p += vec3(sin(uTime * 0.8 + aSeed.y * 40.0) * 0.9, 0.0, cos(uTime * 0.7 + aSeed.x * 31.0) * 0.9);
  vec3 rel = mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5;
  vec3 w = uCam + rel; ivec2 rc = ivec2(mod(floor(w.xz), 48.0));
  if (w.y < texelFetch(uRoof, rc, 0).r) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; vA = 0.0; return; }   // under a roof: no snow there, but it still falls outside the door
  vec4 mv = viewMatrix * vec4(w, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = max(-mv.z, 0.4);
  gl_PointSize = clamp(uSize * uScale / d, 2.0, 22.0);
  vA = smoothstep(uBox.x * 0.5, uBox.x * 0.3, length(rel.xz)) * (0.45 + 0.55 * aSeed.z);
}`;
const SNOW_FS = `
uniform float uOpacity; uniform vec3 uColor; varying float vA;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  if (r > 1.0) discard;
  gl_FragColor = vec4(uColor, (1.0 - r * r) * vA * uOpacity);
}`;

const ROOF_N = 48;   // cells of 1 m, more than the box the snow falls in is wide

class Blizzard {
  /** Height of the highest thing over every metre around the camera, looked up a few cells at a time as one moves. The map repeats every ROOF_N m. */
  roofs(all) {
    const g = this.game, ph = g.phys, c = g.camera.position, R = this.roof, D = R.image.data, H = ROOF_N / 2, bx = Math.floor(c.x), bz = Math.floor(c.z);
    if (!all && !this.left && bx === this.bx && bz === this.bz) return;
    this.bx = bx; this.bz = bz; this.left = false; let n = 0;
    for (let z = bz - H; z < bz + H; z++) for (let x = bx - H; x < bx + H; x++) {
      const i = ((z % ROOF_N + ROOF_N) % ROOF_N) * ROOF_N + (x % ROOF_N + ROOF_N) % ROOF_N, key = x * 8192 + z; if (this.cell[i] === key) continue;
      if (!all && n >= 160) { this.left = true; break; }
      this.cell[i] = key; D[i] = ph.groundAt(x + 0.5, z + 0.5, 0.05, 400, 0) - 0.05; n++;
    }
    if (n) R.needsUpdate = true;
  }
  constructor(game) {
    this.game = game; this.state = 'none'; this.k = 0;
    this.roof = new THREE.DataTexture(new Float32Array(ROOF_N * ROOF_N).fill(-1e3), ROOF_N, ROOF_N, THREE.RedFormat, THREE.FloatType); this.roof.needsUpdate = true; this.cell = new Float64Array(ROOF_N * ROOF_N).fill(NaN);
    const N = game.world?.quality?.pbr === false ? 5000 : 12000;
    const seed = new Float32Array(N * 3);
    for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { uRoof: { value: this.roof }, uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(38, 24, 38) }, uVel: { value: new THREE.Vector3(7, -4.2, 3.5) }, uScale: { value: 620 }, uSize: { value: 0.085 }, uOpacity: { value: 0 }, uColor: { value: new THREE.Color('#eef3f8') } },
      vertexShader: SNOW_VS, fragmentShader: SNOW_FS,
    });
    this.snow = new THREE.Points(geo, this.mat);
    this.snow.frustumCulled = false; this.snow.visible = false;
    game.scene.add(this.snow);
    this.fogC = new THREE.Color(); this.tgt = new THREE.Color();
  }
  eligible() { const wt = this.game.weather; return !!wt?.cur && wt.opts.weather !== 'rain'; }
  /** Raid start: compile the snow shader once (visible, opacity 0), then hide. */
  prepare() {
    const g = this.game;
    this.mat.uniforms.uOpacity.value = 0; this.snow.visible = true; this.warm = 4;   // real frames at opacity 0 build the program in the real pipeline
  }
  begin() {
    const g = this.game, wt = g.weather, sc = g.scene;
    if (!this.eligible()) return false;
    this.state = 'in'; this.t = 0; this.dur = rand(150, 240); this.k = 0; this.fade = 25;
    this.base = {
      fog: sc.fog ? sc.fog.color.clone() : null, dens: sc.fog ? sc.fog.density : 0.007,
      bg: sc.background?.isColor ? sc.background.clone() : null,
      top: g.world.sky?.material.uniforms.uTop.value.clone(), hor: g.world.sky?.material.uniforms.uHorizon.value.clone(),
      vis: wt.cur.vis, cur: wt.cur,
    };
    const L = wt.cur.light ?? 1;
    this.tgt.set('#cfd6dc').multiplyScalar(0.12 + 0.88 * L * L);
    this.dTarget = Math.max(this.base.dens * 3.2, 0.021);
    this.mat.uniforms.uTime.value = 0; this.warm = 0;
    this.snow.visible = true; this.cell.fill(NaN); this.roofs(true);
    this.windOn();
    g.hud.toast('吹雪が近づいている — 視界が急速に悪化する', 'warn');
    g.audio.sfx('mapevent_radio');
    return true;
  }
  apply(k) {
    const g = this.game, sc = g.scene, B = this.base;
    if (sc.fog) { sc.fog.density = lerp(B.dens, this.dTarget, k); if (B.fog) sc.fog.color.copy(B.fog).lerp(this.tgt, k); }
    if (B.bg && sc.background?.isColor) sc.background.copy(B.bg).lerp(this.tgt, k);
    const su = g.world.sky?.material.uniforms;
    if (su && B.top) { su.uTop.value.copy(B.top).lerp(this.tgt, k * 0.85); su.uHorizon.value.copy(B.hor).lerp(this.tgt, k); }
    if (g.weather.cur === B.cur) B.cur.vis = B.vis * lerp(1, 0.55, k);
    const U = this.mat.uniforms;
    U.uOpacity.value = 1.0 * k; U.uVel.value.x = 6 + k * 8; U.uVel.value.z = 3 + k * 3;
    this.snow.visible = k > 0.01;
  }
  update(dt) {
    if (this.warm > 0 && --this.warm === 0 && this.state === 'none') this.snow.visible = false;
    if (this.state === 'none') return;
    const g = this.game, U = this.mat.uniforms;
    this.t += dt;
    if (this.state === 'in' && this.t >= this.fade) this.state = 'hold';
    if (this.state === 'hold' && this.t >= this.dur - this.fade) { this.state = 'out'; g.hud.toast('吹雪が弱まってきた', 'info'); }
    const k = clamp(Math.min(this.t / this.fade, (this.dur - this.t) / this.fade), 0, 1);
    this.k = damp1(this.k, k, dt);
    U.uTime.value = this.t; U.uCam.value.copy(g.camera.position); this.roofs(false);
    this.apply(this.k);
    this.windLevel(this.k);
    if (this.t >= this.dur) this.finish(true);
  }
  finish(announce) {
    const g = this.game, B = this.base;
    if (B) {
      const sc = g.scene;
      if (sc.fog) { sc.fog.density = B.dens; if (B.fog) sc.fog.color.copy(B.fog); }
      if (B.bg && sc.background?.isColor) sc.background.copy(B.bg);
      const su = g.world.sky?.material.uniforms;
      if (su && B.top) { su.uTop.value.copy(B.top); su.uHorizon.value.copy(B.hor); }
      if (g.weather?.cur === B.cur) B.cur.vis = B.vis;
    }
    this.snow.visible = false; this.mat.uniforms.uOpacity.value = 0; this.windOff();
    this.base = null; this.state = 'none'; this.k = 0;
    if (announce) g.hud.toast('吹雪が収まった', 'info');
  }
  end() { if (this.state !== 'none') this.finish(false); this.windOff(true); }

  // wind: filtered noise through the ambience bus, gusting
  windOn() {
    const A = this.game.audio;
    if (this._w || !A?.ctx || !A.ambBus || !A.noiseBuf) return;
    const bed = A.rec?.bed('blizzard');
    if (bed) { this._w = { bed }; return; }   // recorded storm (audio-real.js)
    try {
      const c = A.ctx, t = c.currentTime;
      const out = c.createGain(); out.gain.value = 0;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; lp.connect(out); out.connect(A.ambBus);
      const srcs = [];
      const layer = (rate, type, f, q, gain, offs) => {
        const s = c.createBufferSource(); s.buffer = A.noiseBuf; s.loop = true; s.playbackRate.value = rate; s.start(t, offs);
        const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
        const gn = c.createGain(); gn.gain.value = gain; s.connect(fl); fl.connect(gn); gn.connect(lp); srcs.push(s); return gn;
      };
      layer(0.55, 'bandpass', 380, 0.8, 0.5, 0.2);
      const hi = layer(0.8, 'bandpass', 1500, 0.9, 0.2, 1.3);
      const lfo = c.createOscillator(); lfo.frequency.value = 0.18; const lg = c.createGain(); lg.gain.value = 0.15; lfo.connect(lg); lg.connect(hi.gain); lfo.start(); srcs.push(lfo);
      this._w = { out, lp, srcs }; this._wk = -1;
    } catch (e) { console.warn('wind', e); }
  }
  windLevel(k) {
    const w = this._w; if (!w) return;
    const g = this.game, now = g.audio.ctx.currentTime;
    if (now - (this._wt || 0) < 0.25) return;
    this._wt = now;
    const ind = g.weather?.indoorK || 0;
    if (!w.bed) { const bed = g.audio.rec?.bed('blizzard'); if (bed) { this.windOff(); this._w = { bed }; bed.set(k, ind); return; } }      // the recording has arrived: swap
    if (w.bed) { w.bed.set(k, ind); return; }
    try { w.out.gain.setTargetAtTime(k * 0.9 * (1 - ind * 0.65), now, 0.4); w.lp.frequency.setTargetAtTime(lerp(1800, 520, ind), now, 0.3); } catch (e) { /* */ }
  }
  windOff(hard) {
    const w = this._w; if (!w) return;
    this._w = null;
    if (w.bed) { w.bed.stop(hard ? 0.3 : 3); return; }
    const c = this.game.audio.ctx;
    try { w.out.gain.setTargetAtTime(0, c.currentTime, hard ? 0.05 : 0.8); } catch (e) { /* */ }
    setTimeout(() => { try { w.srcs.forEach((s) => s.stop()); w.out.disconnect(); } catch (e) { /* */ } }, hard ? 400 : 4000);
  }
}
const damp1 = (a, b, dt) => a + (b - a) * (1 - Math.exp(-2.5 * dt));

// ============================================================ director
export class MapEvents {
  constructor(game) {
    this.game = game;
    this.convoy = new Convoy(game);
    this.blackout = new Blackout(game);
    this.blizzard = new Blizzard(game);
    this.sched = []; this.active = false; this.done = [];
  }

  eligibleKinds() {
    const g = this.game, out = [];
    if (bossRaidState() || g.rangeMode || g.world?.rt?.ownEvents) return out;   // boss raid / shooting range: no events; 宇宙基地 has its own (src/maps/space-events.js)
    out.push('convoy');
    if (this.blackout.eligible()) out.push('blackout');
    if (this.blizzard.eligible()) out.push('blizzard');
    return out;
  }

  /** Raid start (after airdrop.start): build / pre-compile the visuals and roll the schedule. */
  start() {
    this.end();
    const g = this.game;
    this.active = true; this.done = []; this.sched = [];
    const kinds = this.eligibleKinds();
    if (!kinds.length) return;
    this.convoy.prepare();
    this.blizzard.prepare();
    if (g.tutorial?.raid?.s) return;   // first-raid tutorial: keep it calm (visuals stay pre-built for force())
    const r = Math.random(), n = r < 0.22 ? 0 : r < 0.62 ? 1 : 2;
    const total = totalTime(g);
    const pool = shuffle(kinds.slice());
    let at = rand(MIN_AT, Math.max(MIN_AT + 30, total * 0.45));
    for (let i = 0; i < n && i < pool.length; i++) {
      if (at > total - 240) break;
      this.sched.push({ kind: pool[i], at });
      at += rand(150, Math.max(160, total * 0.25));
    }
  }

  end() {
    this.active = false; this.sched = [];
    this.convoy.dispose(); this.blackout.end(); this.blizzard.end();
  }
  endAll() { this.end(); }

  update(dt) {
    if (!this.active) return;
    const g = this.game;
    if (g.state !== 'raid') return;
    for (const e of this.sched) {
      if (e.fired || g.raidT < e.at || g.timeLeft < 150) continue;
      e.fired = true;
      if (!this.trigger(e.kind)) e.fired = false, e.at = g.raidT + 30;   // no spot / not possible right now: retry later
    }
    this.convoy.update(dt); this.blackout.update(dt); this.blizzard.update(dt);
  }

  trigger(kind) {
    const g = this.game;
    let ok = false;
    if (kind === 'convoy') {
      ok = this.convoy.begin();
      if (ok) {
        const p = this.convoy.pos;
        g.hud.toast(`輸送車が${placeName(g, p.x, p.z)}で立ち往生している — 護衛が周囲を固めている [M] 地図に表示`, 'warn');
        g.audio.sfx('mapevent_radio');
      }
    } else if (kind === 'blackout') {
      ok = this.blackout.begin();
      if (ok) g.hud.toast('停電 — 施設の電力系統が落ちた。屋内は暗闇になる（ライト・暗視装置が有効）', 'warn');
    } else if (kind === 'blizzard') ok = this.blizzard.begin();
    if (ok) { bump(g, 'mapEvents'); this.done.push(kind); }
    return ok;
  }

  /** Debug / test hook: start an event now. Returns a short status string. */
  force(kind = 'convoy') {
    const g = this.game;
    if (g.state !== 'raid') return 'not in raid';
    if (!KIND_JP[kind]) return `unknown kind (convoy | blackout | blizzard)`;
    if (!this.active) this.active = true;
    if (kind === 'convoy') { this.convoy.dispose(); this.convoy.prepare(); }
    if (kind === 'blackout') this.blackout.end();
    if (kind === 'blizzard') { this.blizzard.end(); this.blizzard.prepare(); }
    const ok = this.trigger(kind);
    if (!ok) return `${kind}: not possible here`;
    return kind === 'convoy' ? `convoy at ${this.convoy.pos.x.toFixed(1)},${this.convoy.pos.z.toFixed(1)} yaw ${this.convoy.yaw.toFixed(2)} guards ${this.convoy.guards.length}` : `${kind} started`;
  }

  /** Data for the mini-map / tactical map (same idea as the airdrop's lz + state). */
  markers() {
    const out = [], C = this.convoy;
    if ((C.state === 'stranded' || C.state === 'looted') && C.pos) out.push({ kind: 'convoy', x: C.pos.x, z: C.pos.z, label: '輸送車', state: C.state });
    return out;
  }
  get state() { return `convoy:${this.convoy.state} blackout:${this.blackout.state} blizzard:${this.blizzard.state}`; }
  /** Active global events (HUD chips etc.): [{ kind, label }] */
  activeEvents() {
    const out = [];
    if (this.blackout.state === 'out') out.push({ kind: 'blackout', label: '停電中' });
    if (this.blizzard.state !== 'none') out.push({ kind: 'blizzard', label: '吹雪' });
    return out;
  }

  /** Tactical map marker (M). */
  drawMap(c, mv) {
    const g = this.game;
    for (const m of this.markers()) {
      const x = mv.wx(m.x), y = mv.wz(m.z), looted = m.state === 'looted';
      const r = 11 + Math.sin(g.time * 4) * 2.5;
      c.strokeStyle = looted ? 'rgba(160,160,150,0.6)' : 'rgba(235,170,40,0.9)'; c.lineWidth = 2;
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
      c.fillStyle = looted ? '#8d8d84' : '#e8a820';
      c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x + 6, y + 5); c.lineTo(x - 6, y + 5); c.closePath(); c.fill();
      c.strokeStyle = '#1a1a1a'; c.lineWidth = 1.2; c.stroke();
      const d = Math.round(Math.hypot(m.x - g.player.pos.x, m.z - g.player.pos.z));
      c.font = '600 12px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
      const right = x > mv.size * 0.7;
      c.textAlign = right ? 'right' : 'left';
      mv.label(c, `輸送車（${looted ? '積荷回収済' : '立ち往生'}）${d}m`, right ? x - 16 : x + 16, y - 10, looted ? '#a8a89c' : '#f0c060');
      c.textAlign = 'left';
    }
  }
}
