// ============================================================
// GREYZONE — 3D hideout room ("拠点の部屋"): an underground
// shelter rendered behind the hideout UI. Facilities appear and
// grow with their base.js level, the weapon rack shows the
// equipped guns (with skins / attachments), a trophy wall shows
// unlocked melee weapons, boss trophies and achievement plaques.
// The camera drifts slowly and eases to a spot per hideout tab.
// A doorway in the east wall leads to the コレクションルーム (src/collection3d.js):
// roomCollection(true) flies the camera through the door into the hall ("collection mode").
// Lifecycle: roomEnter() when the hideout shell is shown,
// roomLeave() when it hides (raid / range / scav) — the whole
// scene is disposed so raids pay nothing for it.
// ============================================================
import * as THREE from 'three';
import { dofRender } from './postfx.js';   // menu depth of field
import { drawAll, kindOf } from './warm.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FAC, FACILITIES, ensureBase } from './base.js';
import { ITEMS } from './items.js';
import { buildWeaponModel } from './weapons.js';
import { weaponModelsGen } from './weapon-models.js';   // rebuild the rack once baked GLB guns land
import { meleeItem } from './inventory.js';
import { ACHIEVEMENTS, TIER, achUnlocked, currentTitle } from './achievements.js';
import { BOSSES } from './bosses.js';
import { applyRoomSurfaces } from './surfaces.js';   // PBR concrete / floor (medium/high quality)
import { playerLevel } from './progress.js';
import { CollectionHall, HALL } from './collection3d.js';   // コレクションルーム (gallery hall behind the east wall)
import { shelfState, shelfDeposit, shelfSource } from './collection.js';
import { shelfListHTML, shelfNowCount, setShelfOnly, shelfOnly } from './ui/shelf-list.js';
import { uiConfirm, toast } from './ui/inventory-ui.js';
import { TRADERS } from './traders.js';
import { openTrader } from './ui/traders-ui.js';   // trader characters open the 商人 tab with themselves selected
import { addDiamondExhibit, diamondSignature } from './diamond-exhibit.js';
import { addMasterExhibit, masterSignature } from './master-exhibit.js';
import { RoomNPCs } from './hideout-npcs.js';       // the five traders standing at their stations
import { RoomDecor } from './hideout-decor3d.js';   // 模様替え: decor bought in the 拠点 tab
import { DECOR_SLOTS, DECOR_BY_ID } from './hideout-decor.js';
import { HomeActor } from './ui/home-actor.js';   // ホームに立つ自分
import { uiNew } from './ui/theme.js';
import { prefs } from './settings.js';

const H = 3.6, X0 = -10, X1 = 10, Z0 = -6, Z1 = 6;
const PI = Math.PI;
const WALK_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const FONT = '"Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Yu Gothic", "Meiryo", sans-serif';

/** Facility anchors: wall position, facing (local +z points into the room), click box [w, h, d] (local). */
const ANCH = {
  gen: { p: [X0, 0, -2.4], ry: PI / 2, hit: [3.4, 2.8, 2.4], label: [0, 2.0, 0.9] },
  med: { p: [X0, 0, 2.9], ry: PI / 2, hit: [4.8, 2.2, 2.4], label: [0, 1.6, 1.2] },
  stash: { p: [-6.9, 0, Z0], ry: 0, hit: [5.0, 2.8, 1.4], label: [0, 2.7, 0.4] },
  fund: { p: [-3.15, 0, Z0], ry: 0, hit: [2.1, 2.2, 1.6], label: [0, 1.9, 0.6] },
  rack: { p: [0, 0, Z0], ry: 0, hit: [3.0, 2.6, 1.2], label: [0, 2.75, 0.3] },
  trophy: { p: [5.75, 0, Z0], ry: 0, hit: [7.2, 3.1, 1.4], label: [-1.9, 3.25, 0.3] },
  bench: { p: [X1, 0, -3.2], ry: -PI / 2, hit: [3.6, 2.4, 2.8], label: [0, 2.3, 0.6] },
  intel: { p: [X1, 0, 2.6], ry: -PI / 2, hit: [4.6, 2.6, 2.2], label: [0, 2.5, 0.6] },
  collection: { p: [X1, 0, HALL.zc], ry: -PI / 2, hit: [1.5, 2.5, 1.0], label: [0, 3.05, 0.3] },   // doorway → コレクションルーム
};
const RANGE_X = -5.2;   // shooting-range door on the south wall
const EYE = 1.65, WALK_R = 0.26, WALK_SPD = 2.5, WALK_FAST = 5.2, REACH = 2.2;   // m/s (Shift = run)
/** Walk mode: facility → [prompt name, sub line, hideout tab]; obstacle depth / interaction depth (m from the wall). */
const WALK_IX = {
  rack: ['武器ラック', '装備・倉庫を開く', 'loadout', 0.9], stash: ['倉庫', '装備・倉庫を開く', 'loadout', 1.1],
  fund: ['資金端末・商人', '商人を開く', 'trader', 1.2], intel: ['通信室・依頼ボード', '依頼を開く', 'tasks', 1.5],
  trophy: ['戦利品棚', '記録を開く', 'record', 1.1], gen: [null, '拠点を開く', 'base', 2.2], med: [null, '拠点を開く', 'base', 2.0], bench: [null, '拠点を開く', 'base', 2.0],
};
const HOT_NAME = { rack: ['武器ラック', 'WEAPON RACK'], trophy: ['戦利品棚', 'TROPHY WALL'], collection: ['コレクションルーム', 'COLLECTION ROOM'] };
for (const t of TRADERS) HOT_NAME[`tr_${t.id}`] = [t.name, `${t.en} ・ クリックで話す`];   // trader characters (src/hideout-npcs.js)

/** Camera spots per hideout tab: position, look target, fov. */
const SPOTS = {
  overview: { p: [0, 2.15, 4.7], t: [0, 1.25, -4], fov: 62 },
  base: { p: [0, 2.95, 5.2], t: [0, 0.85, -2.4], fov: 68 },
  loadout: { p: [0.55, 1.7, -2.5], t: [-0.15, 1.5, -6], fov: 56 },
  trader: { p: [-3.4, 1.85, -1.6], t: [-5.4, 1.15, -6], fov: 58 },
  tasks: { p: [5.0, 1.8, 0.8], t: [10, 1.35, 2.9], fov: 58 },
  record: { p: [5.0, 1.85, -2.2], t: [5.9, 1.75, -6], fov: 60 },
  settings: { p: [-5.4, 1.75, -0.2], t: [-10, 1.1, -2.6], fov: 58 },
  result: { p: [0, 1.9, 4.4], t: [0, 1.35, -6], fov: 56 },
  view: { p: [0, 2.4, 4.6], t: [0, 1.1, -3.4], fov: 68 },
  home: { p: [-0.95, 1.1, 0.9], t: [-0.95, 0.98, -2.5], fov: 40 }, gear: { p: [-0.15, 1.1, 1.0], t: [-0.15, 0.98, -2.5], fov: 40 }, chara: { p: [-0.95, 1.1, 0.9], t: [-0.95, 0.98, -2.5], fov: 40 },   // 自分の3D人物 (src/ui/home-actor.js)
  collection: { p: [8.2, 1.74, HALL.zc], t: [13.5, 1.5, HALL.zc], fov: 62 },   // in front of the doorway (the fly path into the hall passes here)
};

// ------------------------------------------------------------ helpers
function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function cvs(w, h, draw, repeat = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
/** Scale box UVs by face size so tiled textures keep a world scale (uvs = metres per repeat). */
function boxUV(g, w, h, d, s) {
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i;
    uv.setXY(k, uv.getX(k) * dims[f][0] / s, uv.getY(k) * dims[f][1] / s);
  }
}
const _up = new THREE.Vector3(0, 1, 0);
const _d0 = new THREE.Vector3(), _d1 = new THREE.Vector3();
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(1, 1, 1), _m = new THREE.Matrix4();

/** Geometry batcher: transformed primitives grouped by material, merged into one mesh per material. */
class Kit {
  constructor() { this.b = new Map(); this.stack = [new THREE.Matrix4()]; }
  get top() { return this.stack[this.stack.length - 1]; }
  push(x, y, z, ry = 0) {
    const m = new THREE.Matrix4().compose(_v.set(x, y, z), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(1, 1, 1));
    this.stack.push(this.top.clone().multiply(m)); return this;
  }
  pop() { if (this.stack.length > 1) this.stack.pop(); return this; }
  put(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
    _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(1, 1, 1));
    geo.applyMatrix4(this.top.clone().multiply(_m));
    return this.raw(geo, mat);
  }
  /** Add an already world-placed geometry (bucketed by material + attribute layout so merges never mismatch). */
  raw(geo, mat) {
    const key = `${mat.uuid}|${geo.index ? 'i' : 'n'}|${Object.keys(geo.attributes).sort().map((n) => { const t = geo.attributes[n]; return `${n}:${t.array.constructor.name}${t.itemSize}${t.normalized ? 'n' : ''}`; }).join(',')}`;   // number format too: compressed models next to built shapes
    let e = this.b.get(key); if (!e) this.b.set(key, (e = { mat, list: [] }));
    e.list.push(geo); return geo;
  }
  box(mat, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    boxUV(g, w, h, d, mat.userData.uvs || 1);
    return this.put(g, mat, x, y, z, rx, ry, rz);
  }
  /** Cylinder along Y (axis 'x' / 'z' rotates it). */
  cyl(mat, r, h, x, y, z, { rt = r, seg = 10, axis = 'y', rx = 0, ry = 0, rz = 0 } = {}) {
    const g = new THREE.CylinderGeometry(rt, r, h, seg);
    if (axis === 'x') rz += PI / 2; else if (axis === 'z') rx += PI / 2;
    return this.put(g, mat, x, y, z, rx, ry, rz);
  }
  sphere(mat, r, x, y, z, seg = 8, half = false) {
    return this.put(new THREE.SphereGeometry(r, seg, Math.max(4, seg * 0.75 | 0), 0, PI * 2, 0, half ? PI / 2 : PI), mat, x, y, z);
  }
  torus(mat, r, t, x, y, z, rx = 0, ry = 0) { return this.put(new THREE.TorusGeometry(r, t, 6, 18), mat, x, y, z, rx, ry); }
  plane(mat, w, h, x, y, z, ry = 0, rx = 0) { return this.put(new THREE.PlaneGeometry(w, h), mat, x, y, z, rx, ry); }
  bake(parent, { shadow = false } = {}) {
    for (const { mat, list } of this.b.values()) {
      for (const x of list) if (x.groups.length) x.clearGroups();
      const g = list.length === 1 ? list[0] : mergeGeometries(list, false);
      if (list.length > 1) for (const x of list) x.dispose();
      if (!g) continue;
      const mesh = new THREE.Mesh(g, mat);
      mesh.matrixAutoUpdate = false; mesh.updateMatrix();
      mesh.receiveShadow = shadow; mesh.castShadow = shadow && !mat.transparent && !mat.isMeshBasicMaterial;
      parent.add(mesh);
    }
    this.b.clear();
    return parent;
  }
}

function disposeTree(o) {
  o.traverse((c) => { if (c.geometry) c.geometry.dispose(); });
}

// The card's programs for the room stay: a program lives as long as one material that uses it, so the first material of every kind is never
// disposed. Without this the whole room was built anew at every way home and the game stood still right after getting out of a raid.
const KEPT = new Set();
function keepPrograms(scene) {
  scene.traverse((o) => {
    if (!o.isMesh && !o.isPoints && !o.isLine && !o.isSprite) return;
    for (const m of [].concat(o.material || [])) { const k = o.geometry ? kindOf(o, m) : m.type; if (!KEPT.has(k)) { KEPT.add(k); m.dispose = () => {}; } }
  });
}

// ------------------------------------------------------------ the room
class Room {
  constructor(game) {
    this.game = game;
    this.R = game.renderer;
    const ql = game.settings?.quality || 'medium';
    this.ql = ql;
    this.lo = ql === 'low';
    this.hi = ql === 'high';
    this.fps = this.lo ? 20 : this.hi ? 45 : 30;
    this.mats = []; this.texs = [];
    this.dynMats = []; this.dynTexs = [];
    this.anims = [];
    this.t = 0; this.acc = 0; this.lastR = 0;
    this.renders = 0; this.builds = 0;
    this.sig = ''; this.sigT = 0;
    this.genLv = 0; this.flT = 0; this.flV = 1;
    this.tab = 'overview'; this.view = false; this.hover = null;
    this.coll = false; this.collStop = 0; this.collHover = null; this.panelId = null; this.fly = null;   // collection mode (コレクションルーム)
    this.walking = false; this.locked = false; this.fakeLock = false; this.wpose = null; this.keys = new Set(); this.wObs = []; this.wIx = []; this.wSig = null; this.walkTarget = null; this.collFromWalk = false; this.lockT = 0; this.lockLostT = 0; this.promptKey = '';
    this.lib = { Kit, cvs, rng, FONT };   // shared with src/collection3d.js
    this.yaw = 0; this.yawWant = 0; this.drag = null;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050605);
    this.scene.fog = new THREE.Fog(0x060706, 10, 26);
    this.scene.environment = game.scene?.environment || null;   // shared IBL (never disposed here)
    this.scene.environmentIntensity = 0.22;
    this.cam = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.05, 60);
    const s0 = SPOTS.overview;
    this.cur = { p: new THREE.Vector3(...s0.p).add(new THREE.Vector3(0, 0.4, 1.2)), t: new THREE.Vector3(...s0.t), fov: s0.fov };
    this.want = { p: new THREE.Vector3(...s0.p), t: new THREE.Vector3(...s0.t), fov: s0.fov };
    this.ray = new THREE.Raycaster();
    this.initMats();
    this.staticG = new THREE.Group(); this.scene.add(this.staticG);
    this.dynG = new THREE.Group(); this.scene.add(this.dynG);
    this.buildShell();
    this.buildLights();
    this.buildHotspots();
    this.npcs = new RoomNPCs(this);   // trader characters (static stations, idle animation)
    try { this.npcs.build(); this.hot.push(...this.npcs.hot); } catch (e) { console.error('[hideout3d] traders', e); }
    this.rebuild();
    this.decor = new RoomDecor(this);   // 模様替え (its lamp light exists from the start so shaders never recompile)
    try { this.decor.build(); } catch (e) { console.error('[hideout3d] decor', e); }
    this.decorCam = null;
    this.actor = null; if (uiNew()) try { this.actor = new HomeActor(this); } catch (e) { console.error('[hideout3d] 人物', e); }
    this.hall = new CollectionHall(this);   // gallery hall behind the east wall (src/collection3d.js)
    try { this.hall.build(); } catch (e) { console.error('[hideout3d] collection hall', e); }
  }

  /** Compile the hall's shader variants in the background (parallel compile) so entering it doesn't stall. */
  async precompile() {
    const R = this.R;
    if (!R?.compileAsync || !R.extensions?.has?.('KHR_parallel_shader_compile')) return;
    const prev = R.getRenderTarget();
    try {
      if (!this.pcRT) this.pcRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });   // same variant as the DOF colour pass
      R.setRenderTarget(this.pcRT);
      const p = R.compileAsync(this.scene, this.cam); R.setRenderTarget(prev); await p;      // one kind after the other: three.js waits only for the kind it was asked for last
      if (this.dead) return; const now = R.getRenderTarget(); R.setRenderTarget(null); const q = R.compileAsync(this.scene, this.cam); R.setRenderTarget(now); await q;
    } catch (e) { /* best effort */ } finally { if (R.getRenderTarget() === this.pcRT) R.setRenderTarget(prev); }
  }

  get profile() { return this.game.profile; }

  // ---------------------------------------------------------- materials / textures
  tex(t) { this.texs.push(t); return t; }
  initMats() {
    const r = rng(7);
    const noise = (c, w, h, base, n, a) => {
      c.fillStyle = base; c.fillRect(0, 0, w, h);
      for (let i = 0; i < n; i++) { const l = r() * 255 | 0; c.fillStyle = `rgba(${l},${l},${l * 0.96 | 0},${a * r()})`; c.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); }
      for (let i = 0; i < 7; i++) {
        const x = r() * w, y = r() * h, rad = 20 + r() * 60;
        const g = c.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, `rgba(20,18,14,${0.1 + r() * 0.18})`); g.addColorStop(1, 'rgba(20,18,14,0)');
        c.fillStyle = g; c.fillRect(0, 0, w, h);
      }
      c.strokeStyle = 'rgba(30,28,24,0.35)'; c.lineWidth = 1;
      for (let i = 0; i < 4; i++) { c.beginPath(); let x = r() * w, y = r() * h; c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 40; y += r() * 30; c.lineTo(x, y); } c.stroke(); }
    };
    const T = {
      conc: this.tex(cvs(256, 256, (c, w, h) => noise(c, w, h, '#8d8b83', 2600, 0.22), true)),
      floor: this.tex(cvs(256, 256, (c, w, h) => { noise(c, w, h, '#77756e', 3000, 0.25); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2; c.strokeRect(0, 0, w, h); }, true)),
      hazard: this.tex(cvs(128, 128, (c, w, h) => { c.fillStyle = '#1a1a18'; c.fillRect(0, 0, w, h); c.fillStyle = '#d0a326'; for (let i = -2; i < 4; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64 + 32, 0); c.lineTo(i * 64 + 32 + 128, h); c.lineTo(i * 64 + 128, h); c.fill(); } }, true)),
      peg: this.tex(cvs(128, 128, (c, w, h) => { c.fillStyle = '#4b5140'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d1f19'; for (let y = 8; y < h; y += 16) for (let x = 8; x < w; x += 16) { c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fill(); } }, true)),
      crate: this.tex(cvs(128, 128, (c, w, h) => { c.fillStyle = '#6e5634'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) { c.fillStyle = `rgba(0,0,0,${0.12 + r() * 0.12})`; c.fillRect(0, y, w, 2); for (let i = 0; i < 30; i++) { c.fillStyle = `rgba(40,25,10,${r() * 0.25})`; c.fillRect(r() * w, y + r() * 30, 10 + r() * 30, 1); } } c.strokeStyle = '#3a2c18'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6); }, true)),
      cork: this.tex(cvs(128, 128, (c, w, h) => noise(c, w, h, '#8a6a45', 1800, 0.3), true)),
      map: this.tex(cvs(512, 384, (c, w, h) => {
        c.fillStyle = '#cfc6a6'; c.fillRect(0, 0, w, h);
        c.strokeStyle = 'rgba(90,110,70,.55)'; c.lineWidth = 1.2;
        for (let i = 0; i < 16; i++) { c.beginPath(); const cx = r() * w, cy = r() * h; for (let k = 0; k < 4; k++) { c.ellipse(cx, cy, 20 + k * 16 + r() * 8, 12 + k * 11, r(), 0, 7); } c.stroke(); }
        c.strokeStyle = 'rgba(60,60,60,.6)'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, h * 0.6); c.bezierCurveTo(w * 0.3, h * 0.4, w * 0.6, h * 0.8, w, h * 0.5); c.stroke();
        c.strokeStyle = 'rgba(70,110,150,.6)'; c.lineWidth = 6; c.beginPath(); c.moveTo(w * 0.1, 0); c.bezierCurveTo(w * 0.2, h * 0.4, w * 0.05, h * 0.7, w * 0.25, h); c.stroke();
        c.fillStyle = 'rgba(60,60,60,.65)'; for (let i = 0; i < 18; i++) c.fillRect(r() * w, r() * h, 8 + r() * 16, 6 + r() * 12);
        c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 1; for (let x = 0; x < w; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y < h; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
        c.strokeStyle = '#a3241c'; c.lineWidth = 3; c.beginPath(); c.arc(w * 0.62, h * 0.42, 30, 0, 7); c.stroke(); c.beginPath(); c.moveTo(w * 0.3, h * 0.7); c.lineTo(w * 0.55, h * 0.47); c.stroke();
        c.fillStyle = '#2a2a2a'; c.font = `bold 22px ${FONT}`; c.fillText('灰域 作戦区域図', 14, 30);
      })),
      scrMap: this.tex(cvs(256, 160, (c, w, h) => {
        c.fillStyle = '#031208'; c.fillRect(0, 0, w, h);
        c.strokeStyle = 'rgba(70,220,120,.25)'; for (let x = 0; x < w; x += 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y < h; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
        c.strokeStyle = 'rgba(90,255,140,.8)'; c.lineWidth = 1.5;
        for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(r() * w, r() * h, 10 + r() * 30, 8 + r() * 20, r(), 0, 7); c.stroke(); }
        c.fillStyle = '#ffcf5a'; for (let i = 0; i < 5; i++) c.fillRect(r() * w, r() * h, 4, 4);
        c.fillStyle = '#ff5040'; c.fillRect(w * 0.7, h * 0.3, 5, 5);
      })),
      scrData: this.tex(cvs(256, 160, (c, w, h) => {
        c.fillStyle = '#04100a'; c.fillRect(0, 0, w, h);
        c.font = '11px monospace';
        for (let y = 14; y < h; y += 13) { c.fillStyle = r() < 0.15 ? '#ffc65a' : '#5be38c'; let s = ''; for (let i = 0; i < 26; i++) s += r() < 0.2 ? ' ' : '0123456789ABCDEF'[r() * 16 | 0]; c.fillText(s, 6, y); }
      })),
      scrChart: this.tex(cvs(256, 160, (c, w, h) => {
        c.fillStyle = '#071009'; c.fillRect(0, 0, w, h);
        c.strokeStyle = 'rgba(217,164,65,.25)'; for (let y = 20; y < h; y += 28) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
        c.strokeStyle = '#f0bf5c'; c.lineWidth = 2; c.beginPath(); let y = h * 0.8; c.moveTo(0, y); for (let x = 0; x <= w; x += 8) { y = clamp(y - 2.4 + (r() - 0.42) * 14, 12, h - 10); c.lineTo(x, y); } c.stroke();
        c.fillStyle = '#f0bf5c'; c.font = 'bold 15px monospace'; c.fillText('FUND ▲', 8, 18);
      })),
      scrEcg: this.tex(cvs(256, 128, (c, w, h) => {
        c.fillStyle = '#020a05'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#4dff8a'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, h * 0.6);
        for (let x = 0; x < w; x += 4) { const k = x % 64; c.lineTo(x, h * 0.6 - (k === 24 ? 40 : k === 28 ? -18 : k === 20 ? 8 : 0)); } c.stroke();
        c.fillStyle = '#4dff8a'; c.font = 'bold 16px monospace'; c.fillText('HR 72  SpO2 98', 8, 20);
      })),
      cross: this.tex(cvs(64, 64, (c, w, h) => { c.fillStyle = '#d9d6cb'; c.fillRect(0, 0, w, h); c.fillStyle = '#1f7a4d'; c.fillRect(24, 10, 16, 44); c.fillRect(10, 24, 44, 16); })),
      sign: this.tex(cvs(1024, 160, (c, w, h) => {
        c.clearRect(0, 0, w, h);
        c.fillStyle = 'rgba(214,206,180,.82)'; c.font = `900 92px ${FONT}`; c.textBaseline = 'middle';
        c.fillText('第七避難壕', 10, h / 2 + 4);
        c.font = '700 54px monospace'; c.fillText('SHELTER B-07', 520, h / 2 + 8);
        c.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(0,0,0,${r() * 0.8})`; c.fillRect(r() * w, r() * h, 2 + r() * 4, 2 + r() * 3); }
      })),
      collSign: this.tex(cvs(512, 128, (c, w, h) => {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1b1813'); g.addColorStop(1, '#0c0b09');
        c.fillStyle = g; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#c8a050'; c.lineWidth = 4; c.strokeRect(5, 5, w - 10, h - 10);
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = '#f2e6c4'; c.font = `900 50px ${FONT}`; c.fillText('コレクションルーム', w / 2, 52);
        c.fillStyle = '#d9a441'; c.font = '700 20px monospace'; c.fillText('COLLECTION ROOM  ▶', w / 2, 100);
      })),
      exit: this.tex(cvs(256, 96, (c, w, h) => { c.fillStyle = '#0d3a1c'; c.fillRect(0, 0, w, h); c.fillStyle = '#7dffa4'; c.font = `bold 44px ${FONT}`; c.textBaseline = 'middle'; c.fillText('出口', 18, h / 2); c.font = 'bold 34px monospace'; c.fillText('EXIT', 140, h / 2 + 2); })),
      rangeSign: this.tex(cvs(256, 80, (c, w, h) => { c.fillStyle = '#3a1a10'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e0a040'; c.lineWidth = 3; c.strokeRect(3, 3, w - 6, h - 6); c.fillStyle = '#ffd890'; c.font = `bold 36px ${FONT}`; c.textBaseline = 'middle'; c.fillText('射撃場', 14, h / 2 + 1); c.font = 'bold 22px monospace'; c.fillText('RANGE', 140, h / 2 + 3); })),
    };
    this.T = T;
    const std = (o, uvs) => { const m = new THREE.MeshStandardMaterial(o); if (uvs) m.userData.uvs = uvs; this.mats.push(m); return m; };
    const basic = (o) => { const m = new THREE.MeshBasicMaterial(o); this.mats.push(m); return m; };
    this.M = {
      conc: std({ color: 0x9a978d, map: T.conc, roughness: 0.95 }, 2.2),
      concD: std({ color: 0x5f5d57, map: T.conc, roughness: 0.95 }, 2.5),
      floor: std({ color: 0x78766f, map: T.floor, roughness: 0.88, metalness: 0.02 }, 2),
      paint: std({ color: 0x3e4636, map: T.conc, roughness: 0.8 }, 2.2),
      paint2: std({ color: 0x5b6266, roughness: 0.7 }),
      yellow: std({ color: 0xc89d26, roughness: 0.6 }),
      hazard: std({ color: 0xffffff, map: T.hazard, roughness: 0.6 }, 0.5),
      steel: std({ color: 0x6c7073, metalness: 0.65, roughness: 0.45 }),
      steelD: std({ color: 0x32363a, metalness: 0.6, roughness: 0.55 }),
      alu: std({ color: 0xa6abaf, metalness: 0.8, roughness: 0.35 }),
      rust: std({ color: 0x6d4a33, metalness: 0.35, roughness: 0.85 }),
      wood: std({ color: 0x6a4b2d, roughness: 0.8 }),
      crate: std({ color: 0xffffff, map: T.crate, roughness: 0.85 }, 0.7),
      olive: std({ color: 0x4a5236, metalness: 0.3, roughness: 0.6 }),
      olive2: std({ color: 0x5c5f3f, roughness: 0.85 }),
      tarp: std({ color: 0x3d4a3a, roughness: 0.95 }),
      black: std({ color: 0x141516, metalness: 0.3, roughness: 0.6 }),
      rubber: std({ color: 0x1b1b1b, roughness: 0.95 }),
      white: std({ color: 0xc8c6bb, roughness: 0.9 }),
      matt: std({ color: 0x51606a, roughness: 0.9 }),
      red: std({ color: 0x8e2a20, roughness: 0.6 }),
      redCross: std({ color: 0xffffff, map: T.cross, roughness: 0.7 }),
      cash: std({ color: 0x6b8a56, roughness: 0.8 }),
      band: std({ color: 0xd8c690, roughness: 0.7 }),
      gold: std({ color: 0xd8aa45, metalness: 1, roughness: 0.25 }),
      brass: std({ color: 0xb08a40, metalness: 0.9, roughness: 0.35 }),
      glass: std({ color: 0x9fb8c0, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false }),
      cork: std({ color: 0xffffff, map: T.cork, roughness: 0.95 }, 0.8),
      peg: std({ color: 0xffffff, map: T.peg, roughness: 0.8 }, 0.5),
      mapPaper: std({ color: 0xffffff, map: T.map, roughness: 0.9, emissive: 0xffffff, emissiveMap: T.map, emissiveIntensity: 0.06 }),
      velvet: std({ color: 0x4a1414, roughness: 1 }),
      fuel: std({ color: 0x7a2318, metalness: 0.4, roughness: 0.5 }),
      blue: std({ color: 0x2d4a6a, metalness: 0.4, roughness: 0.5 }),
      sign: std({ color: 0xffffff, map: T.sign, transparent: true, roughness: 1, depthWrite: false }),
      // unlit
      bulb: basic({ color: new THREE.Color(0xffd9a0).multiplyScalar(2.2) }),
      strip: basic({ color: new THREE.Color(0xe8f2ff).multiplyScalar(1.8) }),
      ledG: basic({ color: new THREE.Color(0x40ff70).multiplyScalar(2) }),
      ledR: basic({ color: new THREE.Color(0xff3020).multiplyScalar(2) }),
      ledA: basic({ color: new THREE.Color(0xffb030).multiplyScalar(2) }),
      beacon: basic({ color: new THREE.Color(0xffa020).multiplyScalar(2.4) }),
      emerg: basic({ color: new THREE.Color(0xff2a10).multiplyScalar(2.4) }),
      weld: basic({ color: new THREE.Color(0x9fd8ff).multiplyScalar(3) }),
      scrMap: basic({ map: T.scrMap }),
      scrData: basic({ map: T.scrData }),
      scrChart: basic({ map: T.scrChart }),
      scrEcg: basic({ map: T.scrEcg }),
      sweep: basic({ color: new THREE.Color(0x60ff9a).multiplyScalar(1.6), transparent: true, opacity: 0.8, depthWrite: false }),
      exit: basic({ map: T.exit }),
      rangeSign: basic({ map: T.rangeSign, color: new THREE.Color(0xffffff).multiplyScalar(1.1) }),
      collSign: basic({ map: T.collSign, color: new THREE.Color(0xffffff).multiplyScalar(0.9) }),
    };
    this.screens = [this.M.scrMap, this.M.scrData, this.M.scrChart, this.M.scrEcg, this.M.sweep];
    applyRoomSurfaces(this.M, this.game.quality);   // src/surfaces.js (low keeps the canvas look)
  }

  // ---------------------------------------------------------- static shell
  buildShell() {
    const K = new Kit(), M = this.M;
    const W = X1 - X0, D = Z1 - Z0;
    K.box(M.floor, W, 0.1, D, 0, -0.05, 0);
    K.box(M.concD, W, 0.2, D, 0, H + 0.1, 0);
    K.box(M.conc, W, H, 0.3, 0, H / 2, Z0 - 0.15);
    K.box(M.conc, W, H, 0.3, 0, H / 2, Z1 + 0.15);
    K.box(M.conc, 0.3, H, D, X0 - 0.15, H / 2, 0);
    const [dz0, dz1] = HALL.door, dh = HALL.doorH, dzc = (dz0 + dz1) / 2;   // east wall: doorway into the collection room
    K.box(M.conc, 0.3, H, dz0 - Z0, X1 + 0.15, H / 2, (Z0 + dz0) / 2);
    K.box(M.conc, 0.3, H, Z1 - dz1, X1 + 0.15, H / 2, (dz1 + Z1) / 2);
    K.box(M.conc, 0.3, H - dh, dz1 - dz0, X1 + 0.15, (dh + H) / 2, dzc);
    // painted lower band + amber pin-stripe
    K.box(M.paint, W, 1.15, 0.02, 0, 0.575, Z0 + 0.01); K.box(M.yellow, W, 0.04, 0.025, 0, 1.17, Z0 + 0.012);
    K.box(M.paint, W, 1.15, 0.02, 0, 0.575, Z1 - 0.01); K.box(M.yellow, W, 0.04, 0.025, 0, 1.17, Z1 - 0.012);
    K.box(M.paint, 0.02, 1.15, D, X0 + 0.01, 0.575, 0); K.box(M.yellow, 0.025, 0.04, D, X0 + 0.012, 1.17, 0);
    for (const [a, b] of [[Z0, dz0], [dz1, Z1]]) { K.box(M.paint, 0.02, 1.15, b - a, X1 - 0.01, 0.575, (a + b) / 2); K.box(M.yellow, 0.025, 0.04, b - a, X1 - 0.012, 1.17, (a + b) / 2); }
    // pilasters between zones
    for (const x of [-4.3, 1.85]) K.box(M.concD, 0.36, H, 0.24, x, H / 2, Z0 + 0.12);
    for (const z of [-0.25]) K.box(M.concD, 0.24, H, 0.36, X0 + 0.12, H / 2, z);
    // collection-room doorway: deep concrete jambs + lintel, brass trim, lit name plate
    for (const z of [dz0 - 0.05, dz1 + 0.05]) K.box(M.concD, 0.22, H, 0.1, X1 - 0.11, H / 2, z);
    K.box(M.concD, 0.22, H - dh, dz1 - dz0, X1 - 0.11, (dh + H) / 2, dzc);
    for (const z of [dz0, dz1]) K.box(M.brass, 0.03, dh, 0.03, X1 - 0.225, dh / 2, z);
    K.box(M.brass, 0.03, 0.03, dz1 - dz0 + 0.03, X1 - 0.225, dh, dzc);
    K.box(M.black, 0.03, 0.34, 1.22, X1 - 0.235, dh + 0.33, dzc);
    K.plane(M.collSign, 1.16, 0.29, X1 - 0.252, dh + 0.33, dzc, -PI / 2);
    // ceiling beams + pipes + duct
    for (const z of [-4.6, -1.6, 1.4, 4.4]) { K.box(M.steelD, W, 0.26, 0.2, 0, H - 0.13, z); K.box(M.steelD, W, 0.03, 0.34, 0, H - 0.27, z); }
    K.cyl(M.steel, 0.07, D, X0 + 1.1, H - 0.35, 0, { axis: 'z' });
    K.cyl(M.rust, 0.1, D, X0 + 1.45, H - 0.42, 0, { axis: 'z' });
    K.cyl(M.paint2, 0.06, W, 0, H - 0.5, Z0 + 0.25, { axis: 'x' });
    K.box(M.alu, 0.6, 0.42, D, X1 - 2.2, H - 0.5, 0);
    for (let z = Z0 + 1; z < Z1; z += 2) K.box(M.steelD, 0.64, 0.46, 0.05, X1 - 2.2, H - 0.5, z);
    // floor markings, drain, walkway lines
    for (const x of [-2.6, 2.6]) K.box(M.yellow, 0.07, 0.006, 8.6, x, 0.003, 0.6);
    K.box(M.steelD, 0.7, 0.008, 0.7, 0, 0.004, 1.2);
    for (let i = -3; i <= 3; i++) K.box(M.black, 0.04, 0.01, 0.66, i * 0.09, 0.006, 1.2);
    K.box(M.hazard, 3.6, 0.006, 0.3, 0, 0.003, Z1 - 0.9);
    // blast door (front wall)
    K.box(M.steelD, 2.4, 2.7, 0.2, 0, 1.35, Z1 - 0.1);
    K.cyl(M.steel, 1.0, 0.2, 0, 1.25, Z1 - 0.2, { axis: 'z', seg: 24 });
    K.torus(M.yellow, 0.42, 0.035, 0, 1.25, Z1 - 0.34);
    for (let i = 0; i < 4; i++) K.box(M.yellow, 0.06, 0.84, 0.05, 0, 1.25, Z1 - 0.34, 0, 0, i * PI / 4);
    K.cyl(M.steelD, 0.07, 0.2, 0, 1.25, Z1 - 0.38, { axis: 'z' });
    K.plane(M.exit, 0.7, 0.26, 0, 2.95, Z1 - 0.02, PI);
    // shooting-range door (south wall, west of the blast door) — F opens the 射撃場 entry while walking
    K.box(M.steelD, 1.5, 2.45, 0.1, RANGE_X, 1.225, Z1 - 0.05);
    K.box(M.paint2, 1.2, 2.2, 0.06, RANGE_X, 1.1, Z1 - 0.13);
    K.box(M.yellow, 1.5, 0.06, 0.12, RANGE_X, 2.46, Z1 - 0.06);
    K.box(M.steel, 0.05, 0.32, 0.06, RANGE_X + 0.45, 1.1, Z1 - 0.19);
    K.box(M.black, 1.1, 0.34, 0.04, RANGE_X, 2.78, Z1 - 0.03);
    K.plane(M.rangeSign, 1.0, 0.31, RANGE_X, 2.78, Z1 - 0.055, PI);
    // briefing table in the middle of the room: map, lantern, mugs, folding chairs
    K.push(0, 0, 1.7, 0.08);
    for (const x of [-0.75, 0.75]) for (const z of [-0.4, 0.4]) K.box(M.steelD, 0.05, 0.76, 0.05, x, 0.38, z);
    K.box(M.wood, 1.7, 0.05, 1.0, 0, 0.785, 0);
    K.plane(M.mapPaper, 1.1, 0.72, -0.1, 0.812, 0.02, 0.12, -PI / 2);
    K.box(M.olive, 0.16, 0.22, 0.16, 0.62, 0.92, -0.28); K.sphere(M.bulb, 0.045, 0.62, 1.06, -0.28, 6); K.torus(M.steelD, 0.07, 0.008, 0.62, 1.12, -0.28, 0, PI / 2);
    K.cyl(M.paint2, 0.04, 0.09, 0.55, 0.855, 0.3); K.cyl(M.white, 0.04, 0.09, -0.62, 0.855, -0.3);
    K.box(M.black, 0.03, 0.02, 0.18, 0.1, 0.82, 0.1, 0.6);
    for (const [x, z, r] of [[-1.15, 0.2, 1.4], [1.1, -0.15, -1.7]]) { K.push(x, 0, z, r); K.box(M.steelD, 0.42, 0.04, 0.4, 0, 0.46, 0); for (const dx of [-0.18, 0.18]) for (const dz of [-0.17, 0.17]) K.box(M.steelD, 0.025, 0.46, 0.025, dx, 0.23, dz); K.box(M.steelD, 0.42, 0.4, 0.03, 0, 0.68, -0.2); K.pop(); }
    K.pop();
    // stencil sign
    K.plane(M.sign, 3.6, 0.56, -6.8, 3.12, Z0 + 0.02);
    // ceiling lamps (cage + bulb); point lights are added in buildLights
    this.lampPos = [[-5, -3.0], [5, -3.0], [-5, 2.6], [5, 2.6], [0, -0.2]];
    for (const [x, z] of this.lampPos) {
      K.cyl(M.steelD, 0.012, 0.32, x, H - 0.16, z);
      K.cyl(M.steelD, 0.3, 0.16, x, H - 0.4, z, { rt: 0.07, seg: 12 });
      K.sphere(M.bulb, 0.075, x, H - 0.5, z, 8);
      for (let i = 0; i < 4; i++) K.box(M.steelD, 0.012, 0.16, 0.012, x + Math.cos(i * PI / 2) * 0.09, H - 0.56, z + Math.sin(i * PI / 2) * 0.09);
    }
    // emergency beacon over the door (rotor animated separately)
    K.cyl(M.steelD, 0.09, 0.06, 1.6, 2.9, Z1 - 0.12, { axis: 'z' });
    K.bake(this.staticG, { shadow: this.hi });
    // rotating emergency beacon
    const rot = new THREE.Group(); rot.position.set(1.6, 2.9, Z1 - 0.28);
    const rk = new Kit(); rk.box(M.emerg, 0.04, 0.1, 0.05, 0.05, 0, 0); rk.box(M.emerg, 0.04, 0.1, 0.05, -0.05, 0, 0); rk.bake(rot);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), M.glass); rot.add(dome);
    this.staticG.add(rot);
    this.emergRot = rot;
  }

  buildLights() {
    const S = this.scene;
    this.hemi = new THREE.HemisphereLight(0x8c949a, 0x2a2620, 0.28); S.add(this.hemi);
    this.lamps = [];
    const n = this.lo ? 2 : 5;
    const pos = this.lo ? [[-4, -1.2], [4, -1.2]] : this.lampPos;
    for (let i = 0; i < n; i++) {
      const [x, z] = pos[i];
      const L = new THREE.PointLight(0xffd2a0, 0, 13, 1.6);
      L.position.set(x, H - 0.62, z); S.add(L);
      L.userData.base = this.lo ? 16 : (i === 4 ? 7 : 11);
      this.lamps.push(L);
    }
    const sp = new THREE.SpotLight(0xfff0d8, 0, 9, 0.55, 0.65, 1.4);
    sp.position.set(0, H - 0.3, -3.2); sp.target.position.set(0, 1.45, Z0); S.add(sp); S.add(sp.target);
    if (this.hi) { sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -0.0005; sp.shadow.camera.near = 0.5; sp.shadow.camera.far = 9; }
    this.spot = sp;
    this.emerg = new THREE.PointLight(0xff3018, 0, 16, 1.5); this.emerg.position.set(1.6, 2.7, Z1 - 0.6); S.add(this.emerg);
    this.accent = new THREE.PointLight(0x58ffa0, 0, 6, 1.8); this.accent.position.set(X1 - 1.2, 1.5, 2.6); S.add(this.accent);
  }

  buildHotspots() {
    this.hot = [];
    const mat = new THREE.MeshBasicMaterial({ visible: false }); this.mats.push(mat);
    this.hotMat = mat;
    for (const [id, a] of Object.entries(ANCH)) {
      const [w, h, d] = a.hit;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      const g = new THREE.Group(); g.position.set(...a.p); g.rotation.y = a.ry;
      m.position.set(0, h / 2, d / 2); g.add(m); m.userData.hot = id;
      this.staticG.add(g);
      this.hot.push(m);
      const lp = new THREE.Vector3(...a.label); lp.applyAxisAngle(new THREE.Vector3(0, 1, 0), a.ry).add(new THREE.Vector3(...a.p));
      m.userData.labelPos = lp;
    }
  }

  // ---------------------------------------------------------- dynamic content
  signature() {
    const p = this.profile; if (!p) return '';
    const b = ensureBase(p);
    const w = (it) => (it ? `${it.id}:${it.skin || ''}:${Object.entries(it.mods || {}).map(([k, v]) => k + (v?.id || v || '')).join(',')}` : '-');
    const s = p.stats || {};
    let ach = 0; try { ach = ACHIEVEMENTS.filter((a) => achUnlocked(p, a.id)).length; } catch (e) { /* goals not ready */ }
    let title = ''; try { title = currentTitle(p)?.id || ''; } catch (e) { /* */ }
    let lvl = 1; try { lvl = playerLevel(p); } catch (e) { /* */ }
    return [JSON.stringify(b.lv), b.build?.id || '', Math.round(Math.log2(1 + p.stash.value() / 5000) * 2), Math.round(Math.log2(1 + p.money / 4000) * 2),
      (p.melee?.owned || []).join(','), JSON.stringify(p.melee?.skins || {}), p.melee?.sel, w(p.equip?.primary), w(p.equip?.secondary),
      ach, title, lvl, JSON.stringify(s.bossKillsBy || {}), s.raids || 0, s.kills || 0, s.survived || 0, weaponModelsGen(), diamondSignature(p), masterSignature(p)].join('|');
  }

  clearDyn() {
    for (const c of [...this.dynG.children]) { this.dynG.remove(c); disposeTree(c); }
    for (const m of this.dynMats) m.dispose();
    for (const t of this.dynTexs) t.dispose();
    this.dynMats = []; this.dynTexs = []; this.anims = [];
  }

  rebuild() {
    const p = this.profile; if (!p) return;
    this.clearDyn();
    this.sig = this.signature();
    this.builds++;
    const b = ensureBase(p);
    const lv = (id) => Math.min(3, b.lv[id] || 0);   // the 3D props top out at Lv3 (facilities go to Lv5)
    this.genLv = lv('gen');
    this.lv = { ...b.lv };
    const K = new Kit();
    this.K = K;
    this.buildGen(K, lv('gen'));
    this.buildStash(K, lv('stash'), p.stash.value());
    this.buildFund(K, lv('fund'), p.money);
    this.buildMed(K, lv('med'));
    this.buildBench(K, lv('bench'));
    this.buildIntel(K, lv('intel'));
    this.buildRack(K, p);
    this.buildTrophies(K, p);
    this.diaBox = addDiamondExhibit(this, p);   // 持ち帰ったダイヤの専用展示 (src/diamond-exhibit.js)
    this.mcBox = addMasterExhibit(this, p);   // MASTER CUSTOM の専用台座 (src/master-exhibit.js)
    if (b.build && ANCH[b.build.id]) this.buildScaffold(K, b.build.id);
    // power cabling from the generator along the ceiling
    if (lv('gen')) {
      K.cyl(this.M.rubber, 0.035, H - 2.3, X0 + 0.5, 2.3 + (H - 2.3) / 2, -2.4);
      K.cyl(this.M.rubber, 0.035, X1 - X0 - 1, 0, H - 0.3, -2.95, { axis: 'x' });
      K.cyl(this.M.rubber, 0.03, Z1 - Z0 - 2, X1 - 0.6, H - 0.28, 0, { axis: 'z' });
      if (lv('gen') >= 3) for (const z of [-4.6, -1.6, 1.4, 4.4]) for (const x of [-7, 7]) K.box(this.M.strip, 1.4, 0.04, 0.08, x, H - 0.3, z);
    }
    K.bake(this.dynG, { shadow: this.hi });
    this.K = null;
    this.labelText();
  }

  /** Group placed at a facility anchor (for animated / non-merged parts in local coords). */
  local(id, x = 0, y = 0, z = 0) {
    const a = ANCH[id];
    const g = new THREE.Group(); g.position.set(...a.p); g.rotation.y = a.ry;
    const inner = new THREE.Group(); inner.position.set(x, y, z); g.add(inner);
    this.dynG.add(g);
    return inner;
  }
  at(K, id) { const a = ANCH[id]; return K.push(a.p[0], a.p[1], a.p[2], a.ry); }

  // generator — dead hulk → small genset → industrial unit with control cabinet
  buildGen(K, lv) {
    const M = this.M;
    this.at(K, 'gen');
    // concrete plinth + hazard floor marking
    K.box(M.hazard, 3.2, 0.006, 2.2, 0, 0.004, 1.15);
    K.box(M.concD, 2.6, 0.12, 1.5, 0, 0.06, 0.95);
    // jerrycans
    for (let i = 0; i < (lv ? 2 + lv : 1); i++) { K.box(M.fuel, 0.17, 0.34, 0.26, -1.45 + i * 0.2, 0.17, 0.3); K.box(M.fuel, 0.05, 0.04, 0.12, -1.45 + i * 0.2, 0.36, 0.25); }
    const sc = [0.75, 0.8, 1.05, 1.35][lv];
    const body = this.local('gen', 0, 0.12, 0.95);
    const G = new Kit();
    const m1 = lv === 0 ? M.rust : lv === 3 ? M.olive : M.olive2;
    const w = 1.5 * sc, h = 0.95 * sc, d = 0.9 * sc;
    G.box(M.steelD, w + 0.1, 0.1, d + 0.1, 0, 0.05, 0);                      // skid
    G.box(m1, w * 0.62, h * 0.82, d, -w * 0.18, 0.1 + h * 0.41, 0);            // engine block
    G.box(M.steelD, w * 0.32, h * 0.95, d * 0.92, w * 0.33, 0.1 + h * 0.475, 0); // alternator housing
    for (let i = 0; i < 5; i++) G.box(M.black, 0.02, h * 0.7, d * 0.85, w * 0.2 + i * 0.05 * sc, 0.1 + h * 0.47, 0); // cooling fins
    G.cyl(M.steel, 0.07 * sc, w * 0.5, -w * 0.18, 0.12 + h * 0.86, 0, { axis: 'x' });   // manifold
    G.box(M.black, 0.36 * sc, 0.26 * sc, 0.04, w * 0.33, 0.1 + h * 0.66, d * 0.47);      // gauge panel
    G.cyl(M.alu, 0.04 * sc, 0.02, w * 0.27, 0.1 + h * 0.68, d * 0.47 + 0.015, { axis: 'z', seg: 12 });
    G.cyl(M.alu, 0.04 * sc, 0.02, w * 0.39, 0.1 + h * 0.68, d * 0.47 + 0.015, { axis: 'z', seg: 12 });
    if (lv >= 2) { G.cyl(M.fuel, 0.22 * sc, w * 0.7, -w * 0.05, 0.25, -d * 0.62, { axis: 'x', seg: 12 }); }
    G.box(lv ? M.ledG : M.ledR, 0.04, 0.04, 0.02, w * 0.33, 0.1 + h * 0.56, d * 0.47 + 0.02);
    G.bake(body);
    // exhaust stack to the ceiling (static)
    const ex = -w * 0.18;
    K.cyl(M.rust, 0.06 * sc + 0.02, H - (0.12 + h), ex, 0.12 + h + (H - 0.12 - h) / 2, 0.95 - d * 0.2, { seg: 10 });
    if (lv >= 1) {
      // vibration while running; heavier unit hums slower and smoother
      const amp = [0, 0.006, 0.004, 0.0025][lv];
      this.anims.push((t) => { body.position.x = Math.sin(t * 61) * amp; body.position.y = 0.12 + Math.abs(Math.sin(t * 47)) * amp * 0.6; });
      // radiator fan
      const fan = new THREE.Group(); fan.position.set(-w * 0.49 - 0.01, 0.1 + h * 0.45, 0); body.add(fan);
      const fk = new Kit(); fk.cyl(M.black, h * 0.32, 0.02, 0, 0, 0, { axis: 'x', seg: 16 }); for (let i = 0; i < 4; i++) fk.box(M.steel, 0.01, h * 0.55, 0.06, -0.015, 0, 0, 0, i * PI / 4); fk.bake(fan);
      this.anims.push((t, dt) => { fan.rotation.x += dt * (6 + lv * 4); });
    }
    if (lv >= 3) {
      // control cabinet + safety cage
      K.box(M.paint2, 0.7, 1.7, 0.45, 1.45, 0.85, 0.3);
      K.box(M.black, 0.5, 0.5, 0.02, 1.45, 1.3, 0.53);
      for (let i = 0; i < 6; i++) K.box(i % 3 ? M.ledG : M.ledA, 0.035, 0.035, 0.02, 1.27 + (i % 3) * 0.09, 0.9 + (i / 3 | 0) * 0.1, 0.54);
      for (const x of [-1.6, -0.55, 0.55, 1.6]) K.box(M.yellow, 0.05, 1.9, 0.05, x, 0.95, 2.05);
      K.box(M.yellow, 3.25, 0.05, 0.05, 0, 1.9, 2.05); K.box(M.yellow, 3.25, 0.05, 0.05, 0, 0.5, 2.05);
      for (let i = 0; i < 22; i++) K.box(M.steelD, 0.008, 1.38, 0.008, -1.6 + i * 0.155, 1.2, 2.05);
    } else if (lv >= 1) {
      K.box(M.paint2, 0.45, 0.7, 0.3, 1.3, 1.5, 0.15);   // wall breaker box
      K.box(M.ledG, 0.04, 0.04, 0.02, 1.3, 1.7, 0.31);
    }
    K.pop();
  }

  // stash — shelving units filling up with crates as the stash value grows
  buildStash(K, lv, value) {
    const M = this.M, r = rng(11);
    this.at(K, 'stash');
    const units = lv + 1, tiers = lv >= 2 ? 5 : 4, sh = lv >= 2 ? 2.7 : 2.3;
    const xs = [-1.9, -0.63, 0.63, 1.9];
    const fill = clamp(Math.log10(1 + value / 20000) / 3.1, 0.05, 1);
    const slots = [];
    for (let u = 0; u < units; u++) {
      const x = xs[u];
      for (const dx of [-0.58, 0.58]) for (const dz of [0.08, 0.52]) K.box(M.steelD, 0.04, sh, 0.04, x + dx, sh / 2, dz);
      for (let t = 0; t < tiers; t++) {
        const y = 0.12 + t * (sh - 0.2) / (tiers - 1);
        K.box(lv >= 2 ? M.steel : M.wood, 1.2, 0.03, 0.5, x, y, 0.3);
        if (t < tiers - 1) for (let s = 0; s < 3; s++) slots.push([x - 0.38 + s * 0.38, y + 0.015, 0.3]);
      }
    }
    // fill order is deterministic so the shelves "grow" rather than reshuffle
    const order = slots.map((s, i) => [s, r()]).sort((a, b) => a[1] - b[1]).map((a) => a[0]);
    const n = Math.round(order.length * fill);
    const kinds = [M.crate, M.olive, M.crate, M.olive2, M.white, M.tarp, M.crate];
    for (let i = 0; i < n; i++) {
      const [x, y, z] = order[i];
      const k = (r() * kinds.length) | 0, m = kinds[k];
      const w = 0.3 + r() * 0.04, h = 0.2 + r() * 0.16, d = 0.34 + r() * 0.08;
      K.box(m, w, h, d, x, y + h / 2, z, (r() - 0.5) * 0.12);
      if (m === M.white) K.box(M.red, 0.08, 0.08, 0.005, x, y + h / 2, z + d / 2 + 0.003);
      if (m === M.olive && r() < 0.6) K.box(M.olive, 0.22, 0.14, 0.18, x + (r() - 0.5) * 0.04, y + h + 0.07, z, r() * 0.3);
    }
    // floor overflow when the stash is rich
    if (fill > 0.55) for (let i = 0; i < Math.round((fill - 0.55) * 14); i++) K.box(i % 2 ? M.crate : M.olive, 0.5, 0.36, 0.42, -2.2 + i * 0.55, 0.18, 1.0 + (i % 3) * 0.12, (r() - 0.5) * 0.3);
    if (lv === 0) { K.box(M.crate, 0.6, 0.45, 0.5, 0.3, 0.225, 0.4); K.box(M.crate, 0.5, 0.4, 0.45, 0.35, 0.65, 0.4, 0.2); K.box(M.tarp, 1.3, 0.04, 0.9, 0.9, 0.02, 0.6, 0.1); }
    K.pop();
    if (lv >= 2) {   // lockers along the left wall (back corner)
      K.push(X0, 0, -5.15, PI / 2);
      for (let i = 0; i < lv; i++) {
        const x = -0.55 + i * 0.5;
        K.box(M.paint2, 0.48, 1.9, 0.5, x, 0.95, 0.25);
        K.box(M.steelD, 0.005, 1.86, 0.48, x - 0.24, 0.95, 0.27);
        for (let s = 0; s < 4; s++) K.box(M.black, 0.3, 0.012, 0.005, x, 1.6 + s * 0.04, 0.505);
        K.box(M.alu, 0.03, 0.12, 0.03, x + 0.17, 1.0, 0.51);
      }
      K.pop();
    }
  }

  // fund terminal — cash box → safe + laptop → vault + server cabinet; cash stack ∝ money
  buildFund(K, lv, money) {
    const M = this.M, r = rng(23);
    this.at(K, 'fund');
    K.box(M.wood, 1.2, 0.12, 1.0, 0.25, 0.06, 0.6);   // pallet
    for (const x of [-0.25, 0.25, 0.75]) K.box(M.wood, 0.1, 0.1, 1.0, x, 0.13, 0.6);
    K.box(M.wood, 1.2, 0.03, 1.0, 0.25, 0.195, 0.6);
    let topY = 0.21, topX = 0.25, topZ = 0.6;
    if (lv === 0) { K.box(M.steelD, 0.34, 0.16, 0.24, 0.25, 0.29, 0.6); topY = 0.37; }
    if (lv >= 1) {
      const s = lv === 1 ? 0.6 : lv === 2 ? 0.85 : 1.1;
      const sx = -0.55;
      K.box(M.steelD, s * 0.85, s, s * 0.8, sx, s / 2, s * 0.4 + 0.05);
      K.box(M.black, s * 0.7, s * 0.85, 0.01, sx, s / 2, s * 0.8 + 0.055);
      K.cyl(M.alu, s * 0.12, 0.03, sx, s * 0.55, s * 0.8 + 0.07, { axis: 'z', seg: 16 });
      K.torus(M.alu, s * 0.17, 0.012, sx, s * 0.55, s * 0.8 + 0.08);
      K.box(M.alu, 0.02, s * 0.3, 0.04, sx + s * 0.32, s * 0.5, s * 0.8 + 0.07);
      // laptop / terminal on the crate
      K.box(M.crate, 0.5, 0.5, 0.45, 0.35, 0.45, 0.55);
      K.box(M.black, 0.36, 0.02, 0.24, 0.35, 0.71, 0.58);
      K.box(M.black, 0.36, 0.24, 0.015, 0.35, 0.83, 0.46, 0, -0.25);
      K.plane(M.scrChart, 0.32, 0.2, 0.35, 0.83, 0.47, 0, -0.25);
      topX = 0.75; topY = 0.21; topZ = 0.7;
    }
    if (lv >= 3) {
      // server cabinet with blinking LEDs
      K.box(M.black, 0.6, 2.0, 0.7, 0.75, 1.0, 0.35);
      for (let i = 0; i < 8; i++) K.box(M.steelD, 0.54, 0.16, 0.01, 0.75, 0.35 + i * 0.2, 0.705);
      const led = this.local('fund', 0.75, 0, 0.71);
      const lk = new Kit(); const lk2 = new Kit();
      for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) (r() < 0.5 ? lk : lk2).box(r() < 0.8 ? M.ledG : M.ledA, 0.02, 0.012, 0.01, -0.2 + j * 0.035, 0.35 + i * 0.2, 0);
      const a = new THREE.Group(), b2 = new THREE.Group(); lk.bake(a); lk2.bake(b2); led.add(a, b2);
      this.anims.push((t) => { a.visible = Math.sin(t * 7.3) > -0.2; b2.visible = Math.sin(t * 11.1 + 1) > 0; });
      // gold bars on the safe
      for (let i = 0; i < 5; i++) K.box(M.gold, 0.16, 0.05, 0.08, -0.62 + (i % 3) * 0.17, 1.13 + (i / 3 | 0) * 0.05, 0.5);
      topX = 0.25; topY = 0.21; topZ = 0.9;
    }
    // cash bundles — the pile grows with money (log scale)
    const n = clamp(Math.round(Math.log10(1 + money / 5000) * 5), 0, 26);
    for (let i = 0; i < n; i++) {
      const col = i % 4, row = (i / 4 | 0) % 3, lay = (i / 12) | 0;
      K.box(M.cash, 0.16, 0.05, 0.075, topX - 0.24 + col * 0.165 + (r() - 0.5) * 0.02, topY + 0.025 + lay * 0.05, topZ - 0.1 + row * 0.085, (r() - 0.5) * 0.1);
      K.box(M.band, 0.03, 0.052, 0.077, topX - 0.24 + col * 0.165, topY + 0.025 + lay * 0.05, topZ - 0.1 + row * 0.085);
    }
    if (lv >= 2) { K.box(M.olive, 0.55, 0.35, 0.4, 0.3, 0.175, 1.35, 0.15); K.box(M.cash, 0.4, 0.02, 0.3, 0.3, 0.36, 1.35, 0.15); }
    K.pop();
  }

  bed(K, x, z0, lv) {
    const M = this.M;
    const L = 1.95, Wd = 0.88;
    for (const dx of [-Wd / 2 + 0.03, Wd / 2 - 0.03]) for (const dz of [0.05, L - 0.05]) K.box(M.steel, 0.035, 0.45, 0.035, x + dx, 0.225, z0 + dz);
    K.box(M.steel, Wd, 0.04, L, x, 0.45, z0 + L / 2);
    K.box(lv >= 3 ? M.white : M.matt, Wd - 0.06, 0.12, L - 0.08, x, 0.53, z0 + L / 2);
    K.box(M.white, 0.55, 0.08, 0.32, x, 0.63, z0 + 0.25);
    K.box(M.olive2, Wd - 0.04, 0.05, 1.0, x, 0.61, z0 + 1.35);
    K.box(M.steel, Wd, 0.3, 0.03, x, 0.75, z0 + 0.02);
  }

  // medbay — stretcher → cot → ward with IV stands → surgical lamp, fridge, ECG
  buildMed(K, lv) {
    const M = this.M;
    this.at(K, 'med');
    if (lv === 0) {
      K.box(M.olive2, 0.6, 1.9, 0.05, 0.2, 0.95, 0.15, 0, -0.12);
      K.box(M.crate, 0.5, 0.35, 0.4, -0.8, 0.175, 0.35); K.box(M.redCross, 0.2, 0.2, 0.005, -0.8, 0.2, 0.555);
    }
    const beds = lv === 0 ? [] : lv === 1 ? [0] : lv === 2 ? [-1.0, 1.0] : [-1.65, 0, 1.65];
    for (const x of beds) this.bed(K, x, 0.05, lv);
    if (lv >= 1) {   // wall cabinet
      K.box(M.white, 0.7, 0.6, 0.25, lv >= 3 ? 0.82 : -1.9, 1.75, 0.13); K.box(M.redCross, 0.24, 0.24, 0.005, lv >= 3 ? 0.82 : -1.9, 1.75, 0.258);
    }
    if (lv >= 2) {
      for (const x of beds) { const ix = x + 0.6; K.cyl(M.alu, 0.015, 1.8, ix, 0.9, 0.5); K.cyl(M.steelD, 0.2, 0.03, ix, 0.02, 0.5, { seg: 5 }); K.box(M.glass, 0.1, 0.18, 0.05, ix, 1.7, 0.5); K.box(M.alu, 0.22, 0.015, 0.015, ix, 1.8, 0.5); }
      K.cyl(M.alu, 0.015, 4.6, 0, 2.3, 2.15, { axis: 'x' });   // curtain rail
      K.box(M.tarp, 1.0, 1.6, 0.02, -2.1, 1.48, 2.15);
    }
    if (lv >= 3) {
      // surgical lamp above the middle bed
      K.cyl(M.steelD, 0.02, 0.9, 0, H - 0.45, 1.1);
      K.cyl(M.white, 0.32, 0.12, 0, H - 0.95, 1.1, { rt: 0.18, seg: 16 });
      K.cyl(M.strip, 0.28, 0.01, 0, H - 1.015, 1.1, { seg: 16 });
      // medical fridge + ECG monitor
      K.box(M.white, 0.7, 1.7, 0.6, 2.35, 0.85, 0.35); K.box(M.glass, 0.6, 1.4, 0.01, 2.35, 0.95, 0.66);
      for (let i = 0; i < 4; i++) K.box(i % 2 ? M.red : M.blue, 0.5, 0.18, 0.4, 2.35, 0.4 + i * 0.35, 0.35);
      K.box(M.black, 0.42, 0.3, 0.06, -0.82, 1.28, 0.2); K.plane(M.scrEcg, 0.38, 0.24, -0.82, 1.28, 0.232);
      K.cyl(M.alu, 0.015, 0.9, -0.82, 0.68, 0.2);
    }
    K.pop();
  }

  // workbench — crates & plank → steel bench + pegboard → vise / drill press → lathe + welder
  buildBench(K, lv) {
    const M = this.M;
    this.at(K, 'bench');
    if (lv === 0) {
      K.box(M.crate, 0.5, 0.6, 0.5, -0.8, 0.3, 0.4); K.box(M.crate, 0.5, 0.6, 0.5, 0.8, 0.3, 0.4);
      K.box(M.wood, 2.2, 0.05, 0.6, 0, 0.625, 0.42, 0.02);
      K.box(M.rust, 0.3, 0.1, 0.12, 0.2, 0.7, 0.4); K.box(M.steel, 0.04, 0.04, 0.3, -0.3, 0.67, 0.45, 0.4);
      K.pop(); return;
    }
    const L = lv >= 2 ? 3.0 : 2.4;
    for (const x of [-L / 2 + 0.06, L / 2 - 0.06]) for (const z of [0.12, 0.78]) K.box(M.steelD, 0.06, 0.9, 0.06, x, 0.45, z);
    K.box(M.wood, L, 0.06, 0.9, 0, 0.93, 0.45);
    K.box(M.steelD, L - 0.1, 0.03, 0.8, 0, 0.25, 0.45);
    K.box(M.paint2, 0.5, 0.36, 0.7, -L / 2 + 0.4, 0.75, 0.45);   // drawer unit
    for (let i = 0; i < 3; i++) K.box(M.alu, 0.2, 0.02, 0.02, -L / 2 + 0.4, 0.65 + i * 0.1, 0.81);
    // pegboard + tools
    K.box(M.peg, L, 1.15, 0.03, 0, 1.65, 0.02);
    const r = rng(31);
    for (let i = 0; i < 9 + lv * 3; i++) {
      const x = -L / 2 + 0.2 + (i / (8 + lv * 3)) * (L - 0.4), y = 1.3 + (i % 3) * 0.3;
      const k = i % 4;
      if (k === 0) { K.box(M.steel, 0.03, 0.24, 0.015, x, y, 0.05, 0, 0, 0.2); K.box(M.steel, 0.07, 0.04, 0.015, x - 0.02, y + 0.12, 0.05); }
      else if (k === 1) { K.box(M.wood, 0.035, 0.22, 0.03, x, y - 0.04, 0.05); K.box(M.steelD, 0.12, 0.05, 0.05, x, y + 0.08, 0.05); }
      else if (k === 2) { K.box(M.red, 0.04, 0.12, 0.03, x, y - 0.06, 0.05); K.box(M.alu, 0.015, 0.14, 0.015, x, y + 0.06, 0.05); }
      else K.box(M.yellow, 0.1, 0.16, 0.05, x, y, 0.05, 0, 0, (r() - 0.5) * 0.3);
    }
    K.box(M.red, 0.5, 0.22, 0.25, 0.6, 1.07, 0.4);   // toolbox
    K.box(M.black, 0.36, 0.03, 0.03, 0.6, 1.2, 0.4);
    if (lv >= 2) {
      // vise on the bench end
      K.box(M.blue, 0.24, 0.1, 0.18, L / 2 - 0.25, 1.01, 0.7); K.box(M.blue, 0.06, 0.12, 0.18, L / 2 - 0.33, 1.11, 0.7); K.box(M.blue, 0.06, 0.12, 0.18, L / 2 - 0.17, 1.11, 0.7);
      K.cyl(M.alu, 0.012, 0.3, L / 2 - 0.25, 1.07, 0.84, { axis: 'x' });
      // drill press
      K.box(M.steelD, 0.4, 0.05, 0.4, L / 2 + 0.45, 0.025, 0.5); K.cyl(M.steel, 0.04, 1.55, L / 2 + 0.45, 0.8, 0.4);
      K.box(M.paint2, 0.22, 0.32, 0.42, L / 2 + 0.45, 1.5, 0.55); K.box(M.steelD, 0.26, 0.04, 0.26, L / 2 + 0.45, 0.85, 0.6);
      // task lamp
      K.cyl(M.steelD, 0.015, 0.5, -0.4, 1.2, 0.2, { rz: 0.3 }); K.cyl(M.steelD, 0.09, 0.1, -0.48, 1.43, 0.25, { rt: 0.03 }); K.sphere(M.bulb, 0.03, -0.48, 1.38, 0.25, 6);
    }
    if (lv >= 3) {
      // lathe on the floor in front of the bench (spinning chuck)
      K.push(0.6, 0, 1.95, 0);
      K.box(M.steelD, 1.7, 0.8, 0.45, 0, 0.4, 0); K.box(M.olive, 1.8, 0.12, 0.55, 0, 0.86, 0);
      K.box(M.olive, 0.42, 0.42, 0.5, -0.7, 1.13, 0); K.box(M.olive, 0.25, 0.25, 0.3, 0.72, 1.05, 0);
      K.cyl(M.steel, 0.025, 1.0, 0.05, 1.03, 0, { axis: 'x' });
      K.pop();
      const ch = this.local('bench', 0.6 - 0.44, 1.07, 1.95);
      const ck = new Kit(); ck.cyl(M.steel, 0.1, 0.1, 0, 0, 0, { axis: 'x', seg: 12 }); for (let i = 0; i < 3; i++) ck.box(M.steelD, 0.06, 0.04, 0.03, 0.04, Math.cos(i * 2.1) * 0.09, Math.sin(i * 2.1) * 0.09, 0, i * 2.1); ck.bake(ch);
      this.anims.push((t, dt) => { ch.rotation.x += dt * 14; });
      // welding cart with a flickering arc
      K.box(M.red, 0.45, 0.6, 0.4, -1.45, 0.35, 1.45); K.cyl(M.steel, 0.12, 0.9, -1.45, 0.8, 1.67); K.cyl(M.rubber, 0.08, 0.05, -1.25, 0.08, 1.6, { axis: 'z' });
      const arc = this.local('bench', -1.0, 0.97, 0.55);
      const am = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), M.weld); arc.add(am);
      this.anims.push((t) => { am.visible = Math.sin(t * 23) + Math.sin(t * 37) > 0.3 && (t % 6) < 2.4; });
    }
    K.pop();
  }

  // comms room — old radio & paper map → desk with monitors → monitor wall, server rack, radar
  buildIntel(K, lv) {
    const M = this.M;
    this.at(K, 'intel');
    // map board on the wall (all levels; better lit later)
    const mw = lv >= 2 ? 1.9 : 1.3, mx = lv >= 2 ? -1.15 : -1.3;
    K.box(M.cork, mw + 0.1, mw * 0.7 + 0.1, 0.03, mx, 1.75, 0.02);
    K.plane(M.mapPaper, mw, mw * 0.7, mx, 1.75, 0.04);
    const r = rng(41);
    for (let i = 0; i < 5 + lv * 5; i++) K.sphere(i % 3 ? M.red : M.yellow, 0.014, mx + (r() - 0.5) * mw * 0.9, 1.75 + (r() - 0.5) * mw * 0.6, 0.05, 6);
    if (lv >= 2) for (let i = 0; i < 4; i++) K.box(M.red, 0.3 + r() * 0.3, 0.004, 0.004, mx + (r() - 0.5) * mw * 0.6, 1.75 + (r() - 0.5) * mw * 0.4, 0.052, 0, 0, (r() - 0.5) * 2);
    if (lv === 0) {
      K.box(M.crate, 0.55, 0.55, 0.45, 0.6, 0.275, 0.35);
      K.box(M.olive, 0.4, 0.22, 0.25, 0.6, 0.66, 0.35); K.cyl(M.steelD, 0.006, 0.7, 0.75, 1.1, 0.3);
      K.cyl(M.alu, 0.025, 0.015, 0.5, 0.66, 0.48, { axis: 'z' }); K.cyl(M.alu, 0.025, 0.015, 0.62, 0.66, 0.48, { axis: 'z' });
      K.pop(); return;
    }
    // desk
    K.box(M.steelD, 2.0, 0.05, 0.8, 0.95, 0.76, 0.45);
    for (const x of [0.0, 1.9]) K.box(M.steelD, 0.05, 0.74, 0.7, x, 0.37, 0.45);
    K.box(M.black, 0.5, 0.02, 0.18, 0.95, 0.795, 0.7);   // keyboard
    K.box(M.olive, 0.5, 0.25, 0.3, 1.6, 0.92, 0.3);       // radio set
    for (let i = 0; i < 4; i++) K.cyl(M.alu, 0.02, 0.02, 1.45 + i * 0.09, 0.95, 0.46, { axis: 'z' });
    K.box(M.ledA, 0.12, 0.03, 0.01, 1.6, 1.0, 0.455);
    // chair
    K.cyl(M.steelD, 0.25, 0.04, 0.95, 0.04, 1.35, { seg: 5 }); K.cyl(M.steel, 0.03, 0.45, 0.95, 0.27, 1.35);
    K.box(M.black, 0.5, 0.08, 0.48, 0.95, 0.5, 1.35); K.box(M.black, 0.48, 0.55, 0.06, 0.95, 0.85, 1.6);
    // monitors
    const scr = [M.scrMap, M.scrData, M.scrChart];
    const mons = lv >= 2 ? [[0.45, 1.3], [0.95, 1.3], [1.45, 1.3], [0.45, 1.75], [0.95, 1.75], [1.45, 1.75]] : [[0.65, 1.1], [1.25, 1.1]];
    mons.forEach(([x, y], i) => {
      K.box(M.black, 0.48, 0.34, 0.05, x, y, lv >= 2 ? 0.12 : 0.35);
      K.plane(scr[i % 3], 0.44, 0.29, x, y, (lv >= 2 ? 0.12 : 0.35) + 0.026);
      if (lv < 2) { K.box(M.black, 0.04, 0.2, 0.04, x, 0.88, 0.35); K.box(M.black, 0.2, 0.015, 0.14, x, 0.79, 0.35); }
    });
    if (lv >= 2) {
      K.box(M.steelD, 1.6, 0.06, 0.1, 0.95, 1.08, 0.08);   // monitor mount
      // server rack + antenna mast cable
      K.box(M.black, 0.6, 2.0, 0.6, 2.45, 1.0, 0.35);
      for (let i = 0; i < 7; i++) { K.box(M.steelD, 0.54, 0.2, 0.01, 2.45, 0.3 + i * 0.24, 0.655); K.box(i % 2 ? M.ledG : M.ledA, 0.03, 0.015, 0.01, 2.25, 0.3 + i * 0.24, 0.662); }
      K.cyl(M.rubber, 0.025, H - 2.0, 2.6, 2.0 + (H - 2.0) / 2, 0.15);
      // radar sweep on the centre-top monitor
      const sw = this.local('intel', 0.95, 1.75, 0.15);
      const sk = new Kit(); sk.box(M.sweep, 0.13, 0.006, 0.002, 0.065, 0, 0); sk.bake(sw);
      this.anims.push((t) => { sw.rotation.z = -t * 2.2; });
    }
    K.pop();
  }

  /** Weapon model, centred, scaled to fit `fit` metres, barrel/blade toward local +x of the anchor. */
  /** rest: [[x0, x1], …] (parent space) → hold.userData.rest = [{ x, y }, …], the highest underside in each range: where a hook carries the gun. */
  showWeapon(parent, item, x, y, z, fit, maxS = 2.4, rest = null) {
    if (!item || !ITEMS[item.id]) return null;
    let m;
    try { m = buildWeaponModel(item); } catch (e) { console.warn('[hideout3d] weapon model', item.id, e); return null; }
    const g = m.group;
    g.rotation.set(0, 0, 0); g.position.set(0, 0, 0);
    g.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(g);
    const size = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
    const len = Math.max(size.x, size.y, size.z, 0.05);
    g.position.copy(c).multiplyScalar(-1);
    const hold = new THREE.Group(); hold.add(g);
    hold.scale.setScalar(clamp(fit / len, 0.5, maxS));
    hold.rotation.y = -PI / 2;
    hold.position.set(x, y, z);
    parent.add(hold);
    if (rest) hold.userData.rest = rest.map(([a, b]) => undersideOf(hold, parent, a, b));
    // fold single-material, opaque parts into the batched kit (one draw per material instead of ~30 per gun)
    if (this.K) {
      hold.updateWorldMatrix(true, true);
      const seen = new Set(), move = [];
      hold.traverseVisible((o) => { if (o.isMesh && !Array.isArray(o.material) && !o.material.transparent && o.geometry.attributes.normal) move.push(o); });
      for (const o of move) {
        let geo = o.geometry;
        if (seen.has(geo)) geo = geo.clone(); else seen.add(geo);
        geo.applyMatrix4(o.matrixWorld);
        this.K.raw(geo, o.material);
        o.removeFromParent();
      }
    }
    return hold;
  }

  // weapon rack — equipped primary / secondary (with skins + attachments) and the carried melee weapon
  buildRack(K, p) {
    const M = this.M;
    this.at(K, 'rack');
    K.box(M.steelD, 3.0, 2.0, 0.05, 0, 1.65, 0.03);
    K.box(M.peg, 2.85, 1.85, 0.02, 0, 1.65, 0.065);
    for (const y of [0.64, 2.66]) K.box(M.yellow, 3.0, 0.04, 0.06, 0, y, 0.06);
    // ammo cans & a bench below
    K.box(M.steelD, 2.6, 0.05, 0.55, 0, 0.5, 0.35);
    for (const x of [-1.2, 1.2]) K.box(M.steelD, 0.05, 0.5, 0.5, x, 0.25, 0.35);
    for (let i = 0; i < 4; i++) { K.box(M.olive, 0.28, 0.18, 0.14, -0.9 + i * 0.32, 0.615, 0.35); K.box(M.steelD, 0.12, 0.02, 0.04, -0.9 + i * 0.32, 0.715, 0.35); }
    K.box(M.crate, 0.9, 0.38, 0.45, 0.6, 0.19, 0.35);
    const slots = [[p.equip?.primary, 2.15, 1.3], [p.equip?.secondary, 1.6, 0.85], [p.melee ? meleeItem(p) : null, 1.08, 0.7]];
    const holder = this.local('rack', 0, 0, 0);
    for (const [it, y, fit] of slots) {
      const w = fit + (it && it === p.equip?.secondary && ITEMS[it.id]?.model === 'pistol' ? 0.1 : 0), m = it && this.showWeapon(holder, it, 0, y, 0.17, w, 2.4, [[-0.43 * w, -0.2 * w], [0.2 * w, 0.43 * w]]);
      // hooks (always there, even when the slot is empty): a padded arm right under the gun, a lip in front of it, a plate on the pegboard
      for (const i of [0, 1]) {
        const at = m?.userData.rest[i] || { x: (i ? 0.3 : -0.3) * fit, y: y - 0.05 }, hy = at.y - 0.0135;
        K.box(M.steelD, 0.05, 0.075, 0.006, at.x, hy - 0.012, 0.078); K.box(M.steelD, 0.018, 0.018, 0.145, at.x, hy - 0.003, 0.148);
        K.box(M.black, 0.024, 0.009, 0.10, at.x, hy + 0.009, 0.165); K.box(M.steelD, 0.018, 0.042, 0.010, at.x, hy + 0.009, 0.2255);
      }
    }
    K.pop();
  }

  // trophy wall — honor board (achievement plaques), owned melee weapons, boss cases, title banner
  buildTrophies(K, p) {
    const M = this.M;
    this.at(K, 'trophy');
    // honor board (canvas)
    const hb = this.honorTexture(p);
    const hm = new THREE.MeshStandardMaterial({ map: hb, roughness: 0.75, metalness: 0.1, emissive: 0xffffff, emissiveMap: hb, emissiveIntensity: 0.32 });
    this.dynMats.push(hm); this.dynTexs.push(hb);
    K.box(M.wood, 2.6, 1.3, 0.06, -1.9, 2.45, 0.03);
    K.plane(hm, 2.48, 1.18, -1.9, 2.45, 0.065);
    // melee display board
    K.box(M.steelD, 2.6, 1.15, 0.05, -1.9, 1.15, 0.03);
    K.box(M.velvet, 2.5, 1.05, 0.02, -1.9, 1.15, 0.06);
    const owned = (p.melee?.owned || []).filter((id) => ITEMS[id]?.type === 'melee');
    const regular = owned.filter((id) => !ITEMS[id].bossOnly), boss = owned.filter((id) => ITEMS[id].bossOnly);
    const wall = this.local('trophy', 0, 0, 0);
    regular.slice(0, 12).forEach((id, i) => {
      const col = i % 4, row = (i / 4) | 0;
      const x = -1.9 - 0.93 + col * 0.62, y = 1.5 - row * 0.34;
      this.showWeapon(wall, { id, skin: p.melee?.skins?.[id] || undefined }, x, y, 0.1, 0.5, 2.6);
      K.box(M.brass, 0.16, 0.03, 0.005, x, y - 0.14, 0.072);
    });
    // boss cases
    const bosses = Object.values(BOSSES || {});
    const kills = p.stats?.bossKillsBy || {};
    const n = Math.max(1, Math.min(5, bosses.length));
    const span = 3.3, x0 = 0.45, step = span / n;
    const plates = this.bossTexture(bosses.slice(0, n), kills);
    const pm = new THREE.MeshStandardMaterial({ map: plates, roughness: 0.6, emissive: 0xffffff, emissiveMap: plates, emissiveIntensity: 0.35 });
    this.dynMats.push(pm); this.dynTexs.push(plates);
    K.box(M.black, span, 0.9, 0.62, x0 + span / 2 - step / 2, 0.45, 0.34);
    K.plane(pm, span - 0.06, 0.2, x0 + span / 2 - step / 2, 0.7, 0.652);
    const helmCols = [0x2b2e30, 0x4a5236, 0x4f3a2c, 0x3a3f4a, 0x3d2a2a];
    bosses.slice(0, n).forEach((b, i) => {
      const x = x0 + i * step;
      const k = kills[b.id] || 0;
      K.box(M.steelD, step - 0.1, 0.04, 0.5, x, 0.92, 0.34);
      K.box(M.glass, step - 0.12, 0.62, 0.48, x, 1.25, 0.34);
      if (k > 0) {
        // trophy: battered helmet with visor on a stand
        const hcol = new THREE.MeshStandardMaterial({ color: helmCols[i % helmCols.length], metalness: 0.55, roughness: 0.5 }); this.dynMats.push(hcol);
        K.cyl(M.steel, 0.015, 0.16, x, 1.02, 0.34);
        K.sphere(hcol, 0.15, x, 1.12, 0.34, 12, true);
        K.box(hcol, 0.3, 0.05, 0.3, x, 1.13, 0.34);
        K.box(M.black, 0.22, 0.07, 0.02, x, 1.18, 0.49, 0, 0.2);
        K.box(M.red, 0.05, 0.02, 0.01, x - 0.08, 1.23, 0.47);
        for (let s = 0; s < Math.min(k, 5); s++) K.box(M.gold, 0.04, 0.04, 0.01, x - 0.1 + s * 0.05, 0.98, 0.6);
      } else {
        K.box(M.steelD, 0.16, 0.02, 0.16, x, 0.95, 0.34);
      }
    });
    // boss-only melee (e.g. the breaching sledge) mounted above the cases, lit
    boss.slice(0, 2).forEach((id, i) => {
      const bx = x0 + span / 2 - step / 2, by = 2.05 + i * 0.5;
      this.showWeapon(wall, { id, skin: p.melee?.skins?.[id] || undefined }, bx, by, 0.12, 1.05, 2);
      K.box(M.velvet, 1.3, 0.42, 0.02, bx, by, 0.03);
      K.box(M.alu, 0.04, 0.04, 0.1, bx - 0.4, by - 0.1, 0.07); K.box(M.alu, 0.04, 0.04, 0.1, bx + 0.4, by - 0.1, 0.07);
    });
    K.box(M.strip, span, 0.03, 0.05, x0 + span / 2 - step / 2, 1.6, 0.5);
    K.pop();
    // title banner above the weapon rack
    const bt = this.bannerTexture(p);
    const bm = new THREE.MeshStandardMaterial({ map: bt, roughness: 1, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: bt, emissiveIntensity: 0.18 });
    this.dynMats.push(bm); this.dynTexs.push(bt);
    const ban = this.local('rack', 0, 3.0, 0.12);
    const geo = new THREE.PlaneGeometry(2.2, 0.62, 12, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin((pos.getX(i) + 1.1) * 2.6) * 0.03);
    geo.computeVertexNormals();
    ban.add(new THREE.Mesh(geo, bm));
    K.push(0, 0, Z0, 0); K.cyl(M.steelD, 0.015, 2.4, 0, 3.33, 0.12, { axis: 'x' }); K.pop();
  }

  honorTexture(p) {
    const s = p.stats || {};
    let lvl = 1; try { lvl = playerLevel(p); } catch (e) { /* */ }
    const unlocked = ACHIEVEMENTS.filter((a) => { try { return achUnlocked(p, a.id); } catch (e) { return false; } }).sort((a, b) => b.tier - a.tier);
    return cvs(1024, 488, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#20231e'); g.addColorStop(1, '#121411');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#d9a441'; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16);
      c.fillStyle = '#ecead9'; c.font = `800 46px ${FONT}`; c.textBaseline = 'top'; c.fillText('戦歴', 34, 26);
      c.fillStyle = '#d9a441'; c.font = '700 22px monospace'; c.fillText('SERVICE RECORD', 150, 44);
      c.textAlign = 'right'; c.fillStyle = '#f0bf5c'; c.font = `800 40px ${FONT}`; c.fillText(`Lv ${lvl}`, w - 34, 28); c.textAlign = 'left';
      c.fillStyle = '#b9b7a8'; c.font = `600 24px ${FONT}`;
      c.fillText(`出撃 ${s.raids || 0}　生還 ${s.survived || 0}　撃破 ${s.kills || 0}　ボス撃破 ${s.bossKills || 0}`, 34, 92);
      c.fillStyle = 'rgba(217,164,65,.5)'; c.fillRect(34, 130, w - 68, 2);
      const cols = 6, cw = (w - 68 - (cols - 1) * 10) / cols, ch = 52;
      unlocked.slice(0, 24).forEach((a, i) => {
        const x = 34 + (i % cols) * (cw + 10), y = 146 + ((i / cols) | 0) * (ch + 10);
        const col = TIER[a.tier]?.[2] || '#b0784a';
        const gg = c.createLinearGradient(x, y, x, y + ch); gg.addColorStop(0, col); gg.addColorStop(1, '#3a3428');
        c.fillStyle = gg; c.fillRect(x, y, cw, ch);
        c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 2; c.strokeRect(x + 3, y + 3, cw - 6, ch - 6);
        c.fillStyle = '#16130c'; c.font = `800 21px ${FONT}`; c.textBaseline = 'middle';
        let name = a.name; while (c.measureText(name).width > cw - 16 && name.length > 2) name = name.slice(0, -1);
        c.fillText(name, x + 9, y + ch / 2 + 1);
      });
      if (!unlocked.length) { c.fillStyle = '#6d6b60'; c.font = `600 26px ${FONT}`; c.textBaseline = 'top'; c.fillText('まだ実績はない — 出撃して戦果を挙げろ', 34, 200); }
      c.textBaseline = 'alphabetic'; c.fillStyle = '#8f8d80'; c.font = '600 20px monospace';
      c.fillText(`ACHIEVEMENTS ${unlocked.length} / ${ACHIEVEMENTS.length}`, 34, h - 22);
    });
  }

  bannerTexture(p) {
    let t = null; try { t = currentTitle(p); } catch (e) { /* */ }
    return cvs(1024, 288, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5a1a16'); g.addColorStop(1, '#3a0f0c');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = '#d9a441'; c.fillRect(0, 14, w, 6); c.fillRect(0, h - 20, w, 6);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = '#f1e6c8'; c.font = `900 ${t ? 110 : 96}px ${FONT}`;
      c.fillText(t ? t.jp : '称号なし', w / 2, h / 2 - 22);
      c.fillStyle = '#e0b860'; c.font = '700 40px monospace';
      c.fillText(t ? t.en : 'NO TITLE', w / 2, h / 2 + 72);
    });
  }

  bossTexture(list, kills) {
    const n = Math.max(1, list.length);
    return cvs(256 * n, 64, (c, w, h) => {
      c.fillStyle = '#16140f'; c.fillRect(0, 0, w, h);
      list.forEach((b, i) => {
        const x = i * 256, k = kills[b.id] || 0;
        c.strokeStyle = k ? '#d9a441' : '#3c3a32'; c.lineWidth = 3; c.strokeRect(x + 4, 4, 248, h - 8);
        c.fillStyle = k ? '#ecd9a6' : '#6a675c'; c.font = `700 20px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'center';
        let name = b.title || b.id; while (c.measureText(name).width > 230 && name.length > 2) name = name.slice(0, -1);
        c.fillText(name, x + 128, 22);
        c.font = '700 15px monospace'; c.fillStyle = k ? '#f0bf5c' : '#55534a';
        c.fillText(k ? `KILLED ×${k}` : '未撃破 — UNKNOWN', x + 128, 46);
      });
    });
  }

  // construction in progress — hazard barriers, scaffold and a spinning amber beacon
  buildScaffold(K, id) {
    const M = this.M;
    this.at(K, id);
    const w = Math.min(ANCH[id].hit[0], 3.2), d = Math.min(ANCH[id].hit[2], 2.2);
    for (const x of [-w / 2, w / 2]) { K.box(M.alu, 0.05, 2.4, 0.05, x, 1.2, 0.2); K.box(M.alu, 0.05, 2.4, 0.05, x, 1.2, d); }
    for (const y of [0.9, 1.8, 2.4]) { K.box(M.alu, w, 0.04, 0.04, 0, y, d); K.box(M.alu, 0.04, 0.04, d, -w / 2, y, d / 2 + 0.1); K.box(M.alu, 0.04, 0.04, d, w / 2, y, d / 2 + 0.1); }
    K.box(M.hazard, w * 0.8, 0.22, 0.04, 0, 0.6, d + 0.12);
    for (const x of [-w * 0.38, w * 0.38]) { K.box(M.steelD, 0.05, 0.6, 0.05, x, 0.3, d + 0.12); K.box(M.steelD, 0.3, 0.04, 0.3, x, 0.02, d + 0.12); }
    K.pop();
    const bc = this.local(id, w / 2, 2.5, d);
    const k = new Kit(); k.box(M.beacon, 0.1, 0.06, 0.03, 0.05, 0, 0); k.bake(bc);
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.1, 10), M.glass); bc.add(dome);
    this.anims.push((t) => { bc.rotation.y = t * 6; });
  }

  // ---------------------------------------------------------- per frame
  focus(tab) {
    this.tab = tab;
    if (tab !== 'base' && (this.decorCam || this.decor?.preview)) { this.decorCam = null; this.setDecorPreview(null); }   // left the 模様替え shop
    if (this.coll) { this.setColl(false); return; }   // a hideout tab was picked while in the collection room
    const s = (!this.view && tab === 'base' && this.decorCam) || SPOTS[this.view ? 'view' : tab] || SPOTS.overview;
    this.want.p.set(...s.p); this.want.t.set(...s.t); this.want.fov = s.fov;
  }

  updateLights(dt) {
    const lv = this.genLv;
    let k = [0, 0.6, 0.85, 1][lv] || 0;
    if (lv === 1) {   // unstable genset: lights stutter
      this.flT -= dt;
      if (this.flT <= 0) { this.flT = 0.04 + Math.random() * 0.45; this.flV = Math.random() < 0.22 ? 0.12 + Math.random() * 0.45 : 0.85 + Math.random() * 0.2; }
      k *= this.flV;
    } else if (lv === 2) {   // occasional dip
      this.flT -= dt;
      if (this.flT <= 0) { this.flT = Math.random() < 0.08 ? 0.08 : 0.6 + Math.random() * 2; this.flV = this.flT < 0.1 ? 0.55 : 1; }
      k *= this.flV;
    }
    for (const L of this.lamps) L.intensity = L.userData.base * k;
    this.M.bulb.color.setRGB(1, 0.85, 0.63).multiplyScalar(0.08 + 2.2 * k);
    this.M.strip.color.setRGB(0.9, 0.95, 1).multiplyScalar(0.1 + 1.7 * k);
    this.spot.intensity = (lv ? 15 : 0) * k;
    this.hemi.intensity = 0.16 + 0.22 * k;
    this.emerg.intensity = lv ? 0 : 9 * (0.55 + 0.45 * Math.sin(this.t * 4));
    this.M.emerg.color.setRGB(1, 0.16, 0.06).multiplyScalar(lv ? 0.25 : 2.4);
    this.emergRot.visible = true;
    const pw = lv ? 0.7 + 0.3 * Math.min(1, k + 0.3) : 0.03;
    for (const m of this.screens) m.color.setScalar(pw);
    this.accent.intensity = (this.lv?.intel || 0) && lv ? 2.2 + Math.sin(this.t * 3) * 0.3 : 0;
    this.hall?.setPower(k);
    this.decor?.setPower(k); this.npcs?.setPower(k);
  }

  updateCamera(dt) {
    const c = this.cur, w = this.want;
    if (this.walking && this.wpose) {   // first-person walking: the camera is the walker's head (cur follows so leaving eases out)
      const p = this.wpose, cam = this.cam, eye = p.eye || EYE, cp = Math.cos(p.pitch);
      cam.position.set(p.x, eye, p.z);
      cam.rotation.order = 'YXZ'; cam.rotation.set(p.pitch, p.yaw, 0);
      c.p.copy(cam.position); c.t.set(p.x - Math.sin(p.yaw) * cp * 5, eye + Math.sin(p.pitch) * 5, p.z - Math.cos(p.yaw) * cp * 5);
      c.fov = w.fov = 72;
      const asp = innerWidth / Math.max(1, innerHeight);
      if (Math.abs(cam.fov - 72) > 0.01 || Math.abs(cam.aspect - asp) > 1e-3) { cam.fov = 72; cam.aspect = asp; cam.updateProjectionMatrix(); }
      return;
    }
    if (this.fly) {   // scripted path (through the collection-room doorway)
      const f = this.fly;
      f.u = Math.min(1, f.u + dt / f.dur);
      const e = f.u < 0.5 ? 4 * f.u * f.u * f.u : 1 - Math.pow(-2 * f.u + 2, 3) / 2;
      f.pc.getPoint(e, c.p); f.tc.getPoint(e, c.t); c.fov = f.f0 + (f.f1 - f.f0) * e;
      if (f.u >= 1) this.fly = null;
    } else if (this.coll) {
      // ease the position, and the view direction by angle (collection stops can face opposite walls)
      const a = 1 - Math.exp(-dt * 2.4);
      _d0.subVectors(c.t, c.p); _d1.subVectors(w.t, w.p);
      const y0 = Math.atan2(_d0.x, -_d0.z), y1 = Math.atan2(_d1.x, -_d1.z);
      const p0 = Math.atan2(_d0.y, Math.hypot(_d0.x, _d0.z)), p1 = Math.atan2(_d1.y, Math.hypot(_d1.x, _d1.z));
      const l0 = _d0.length(), l1 = _d1.length();
      const dy = (((y1 - y0 + PI) % (2 * PI)) + 2 * PI) % (2 * PI) - PI;
      const yaw = y0 + dy * a, pit = p0 + (p1 - p0) * a, len = l0 + (l1 - l0) * a;
      c.p.lerp(w.p, a);
      c.t.set(c.p.x + Math.sin(yaw) * Math.cos(pit) * len, c.p.y + Math.sin(pit) * len, c.p.z - Math.cos(yaw) * Math.cos(pit) * len);
      c.fov += (w.fov - c.fov) * a;
    } else {
      const a = 1 - Math.exp(-dt * (this.actor?.on ? (prefs.fxLevel === 'off' ? 60 : 4.5) : 1.5));
      c.p.lerp(w.p, a); c.t.lerp(w.t, a); c.fov += (w.fov - c.fov) * a;
    }
    const t = this.t;
    const cam = this.cam;
    const dk = this.actor?.on ? (this.actor.still ? 0 : 0.06) : this.coll || this.fly ? 0.18 : 1;   // calmer drift inside the collection room / doorway
    cam.position.set(c.p.x + Math.sin(t * 0.13) * 0.32 * dk, c.p.y + Math.sin(t * 0.09 + 1) * 0.1 * dk, c.p.z + Math.cos(t * 0.11) * 0.22 * dk);
    // view mode: drag to look around (yaw about the camera)
    this.yaw += (this.yawWant - this.yaw) * (1 - Math.exp(-dt * 6));
    _v.set(c.t.x + Math.sin(t * 0.07) * 0.25 * dk - c.p.x, c.t.y + Math.sin(t * 0.05) * 0.08 * dk, c.t.z - c.p.z).applyAxisAngle(_up, this.yaw);
    cam.lookAt(c.p.x + _v.x, _v.y, c.p.z + _v.z);
    const asp = innerWidth / Math.max(1, innerHeight);
    if (Math.abs(cam.fov - c.fov) > 0.01 || Math.abs(cam.aspect - asp) > 1e-3) { cam.fov = c.fov; cam.aspect = asp; cam.updateProjectionMatrix(); }
  }

  /**
   * The first picture of a new room (coming home from a raid, 2026-12-26: the screen stood still for it). Its programs are built beside the game and its
   * pictures sent a few at a time; nothing of it is drawn before that, the shell stands on black meanwhile. 8 s at most.
   */
  async warm() {
    const R = this.R, end = performance.now() + 8000, late = () => this.dead || performance.now() > end, wait = (ms) => new Promise((r) => setTimeout(r, ms));
    R.setRenderTarget(null); R.clear(); await wait(120); if (this.dead) return;      // the result sheet comes first
    this.updateLights(0.001); await Promise.race([this.precompile(), wait(8000)]); if (late()) return;
    const like = this.pcRT || new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); await drawAll(R, this.scene, this.cam, like, late, 10); if (like !== this.pcRT) like.dispose();
  }

  frame(dt) {
    if (!this.open) { if (!this.opening) { this.opening = true; this.warm().catch((e) => console.warn('[hideout3d] warm', e)).finally(() => { this.open = true; }); } return false; }
    const now = performance.now();
    this.acc += dt;
    this.sigT -= dt;
    if (this.sigT <= 0) {
      this.sigT = 0.7;
      const s = this.signature();
      if (s !== this.sig) this.rebuild();
      this.decorRefresh();
      if (this.hall && this.hall.signature() !== this.hall.sig) {   // deposits / new knives / new items
        try { this.hall.build(); this.precompile(); } catch (e) { console.error('[hideout3d] collection hall', e); }
        if (this.coll) { this.renderPanel(); this.collUI(); }
      }
    }
    if (!this.walking && now - this.lastR < 1000 / (this.actor?.moving ? 60 : this.fps) - 2) return false;   // walking renders every frame
    this.lastR = now;
    const step = Math.min(this.acc, 0.25); this.acc = 0;
    this.t += step;
    for (const f of this.anims) f(this.t, step);
    this.hall?.frame(this.t, step);
    if (this.walking) this.walkTick(step);
    // longer fog inside the collection hall (its far wall is ~10 m away)
    const inHall = this.coll || (this.fly && this.cur.p.x > 8) || (this.walking && this.cur.p.x > 9.5);
    const fg = this.scene.fog, fk = Math.min(1, step * 2.5);
    fg.near += ((inHall ? 14 : 10) - fg.near) * fk; fg.far += ((inHall ? 36 : 26) - fg.far) * fk;
    this.emergRot.rotation.y = this.t * 5;
    this.updateLights(step);
    this.npcs?.frame(this.t, step);
    this.decor?.frame(this.t, step);
    this.actor?.step(step);
    this.updateCamera(step);
    const R = this.R;
    const ex = R.toneMappingExposure;
    R.toneMappingExposure = 1.0;
    R.setRenderTarget(null);
    // shallow depth of field on the spot the camera looks at (src/postfx.js; plain render when DOF is off)
    const fz = this.cam.position.distanceTo(this.cur.t);
    if (this.walking || !dofRender(R, this.scene, this.cam, { focus: fz, range: this.actor?.on ? 1.15 : Math.max(1.2, fz * 0.55), nearK: 0.35, blur: 3.6 })) R.render(this.scene, this.cam);
    R.toneMappingExposure = ex;
    this.renders++;
    this.calls = R.info.render.calls;
    if ((this.view && !this.walking) || this.hover) this.updateLabels();
    this.npcs?.updateUI(this.walkTarget?.kind === 'trader' ? this.walkTarget.tid : null);
    return true;
  }

  // ---------------------------------------------------------- UI glue
  mount(hideout) {
    this.hideout = hideout;
    const root = hideout.root;
    if (!this.ac) {
      this.ac = new AbortController();
      const sig = { signal: this.ac.signal };
      root.addEventListener('click', (e) => this.onClick(e), sig);
      root.addEventListener('pointermove', (e) => this.onMove(e), sig);
      root.addEventListener('pointerdown', (e) => { if ((this.view || this.coll) && !this.walking && e.button === 0 && this.overRoom(e)) this.drag = { x: e.clientX, y0: this.yawWant, moved: 0 }; }, sig);
      window.addEventListener('pointerup', () => { if (this.drag) setTimeout(() => { this.drag = null; }, 0); }, sig);
      window.addEventListener('keydown', (e) => this.onKey(e), { ...sig, capture: true });
      window.addEventListener('keyup', (e) => { this.keys.delete(e.code); }, sig);
      window.addEventListener('blur', () => this.keys.clear(), sig);
      window.addEventListener('mousemove', (e) => this.walkLook(e), sig);
      document.addEventListener('pointerlockchange', () => this.onLockChange(), sig);
    }
    if (this.coll) this.setColl(false);   // shell re-rendered while in the collection room
    document.body.classList.add('h3d-on');
    document.body.classList.toggle('h3d-lo', this.lo);
    const hd = root.querySelector('.gz-hideout');
    if (!hd) return;
    const foot = hd.querySelector('.gz-hd-foot');
    if (foot && !foot.querySelector('[data-h3d-view]')) {
      const b = document.createElement('button');
      b.className = 'h3d-viewbtn'; b.dataset.h3dView = '1'; b.type = 'button';
      b.innerHTML = '<b>部屋を見る</b><em>VIEW ROOM</em>';
      foot.insertBefore(b, foot.lastElementChild);
      const wb = document.createElement('button');
      wb.className = 'h3d-viewbtn h3d-walkbtn'; wb.dataset.h3dWalk = '1'; wb.type = 'button';
      wb.innerHTML = '<b>部屋に戻る</b><em>BACK TO ROOM</em>';
      foot.insertBefore(wb, b.nextSibling);
    }
    let L = hd.querySelector('.h3d-labels');
    if (!L) {
      L = document.createElement('div'); L.className = 'h3d-labels';
      L.innerHTML = this.hot.map((m) => `<div class="h3d-lab" data-h3d-lab="${m.userData.hot}"><b></b><em></em></div>`).join('')
        + '<div class="h3d-hint">ドラッグで見回す · 施設をクリックで詳細 · <kbd>Esc</kbd> で戻る<em>DRAG TO LOOK · CLICK A FACILITY · ESC TO RETURN</em></div>';
      hd.appendChild(L);
    }
    if (!L.querySelector('.h3d-walk-ui')) {   // first-person walking overlay: crosshair, interaction prompt, hint bar, paused notice
      L.insertAdjacentHTML('beforeend', `<div class="h3d-walk-ui"><div class="h3d-xhair"></div>
        <div class="h3d-prompt" data-h3d-prompt><span class="k">F</span><div><b></b><em></em></div></div>
        <div class="h3d-walk-bar"><kbd>WASD</kbd> 移動 ・ <kbd>Shift</kbd> 速く ・ <kbd>F</kbd> 調べる ・ <kbd>Esc</kbd> 戻る</div>
        <div class="h3d-walk-paused"><b>クリックで操作を再開</b><em>CLICK TO RESUME ・ Esc でパネルに戻る</em></div></div>`);
    }
    let U = L.querySelector('.h3d-coll-ui');
    if (!U) {   // collection-mode overlay (header, section nav, hover tooltip, deposit panel)
      U = document.createElement('div'); U.className = 'h3d-coll-ui';
      U.innerHTML = `<div class="h3d-coll-bar">
          <button class="h3d-coll-back" type="button" data-h3d-coll="back"><b>◀ 戻る</b><em>BACK · ESC</em></button>
          <div class="h3d-coll-title"><b>コレクションルーム</b><em>COLLECTION ROOM</em></div>
          <div class="h3d-coll-sum" data-h3d-coll-sum></div>
          <button class="h3d-coll-listbtn" type="button" data-h3d-coll="list" title="展示一覧 (L)"><b>一覧</b><em>LIST · L</em><i data-h3d-coll-nowc hidden></i></button>
        </div>
        <div class="h3d-coll-list" data-h3d-coll-list></div>
        <div class="h3d-coll-nav"><button type="button" data-h3d-coll="prev" title="前へ (A / ←)">◀</button><div class="h3d-coll-sec" data-h3d-coll-sec></div><button type="button" data-h3d-coll="next" title="次へ (D / →)">▶</button></div>
        <div class="h3d-coll-tip" data-h3d-coll-tip></div>
        <div data-h3d-coll-panel></div>`;
      L.appendChild(U);
    }
    this.collEl = U;
    this.labels = L;
    this.npcs?.mountUI(L);
    this.labelText();
    document.body.classList.toggle('h3d-walkpose', !!this.wpose);
    this.setView(false);
    this.focus(hideout.mode === 'result' ? 'result' : hideout.tab);
  }

  labelText() {
    if (!this.labels) return;
    const lv = this.lv || {};
    for (const el of this.labels.querySelectorAll('[data-h3d-lab]')) {
      const id = el.dataset.h3dLab, f = FAC[id];
      const [jp, en] = f ? [f.name, f.en] : HOT_NAME[id] || [id, ''];
      el.querySelector('b').textContent = f ? `${jp}  Lv${lv[id] || 0}/${f.levels.length}` : jp;
      el.querySelector('em').textContent = en;
      el.classList.toggle('h3d-lab-off', !!f && !lv[id]);
    }
  }

  updateLabels() {
    if (!this.labels) return;
    const w = innerWidth, h = innerHeight;
    for (const m of this.hot) {
      const id = m.userData.hot;
      const el = this.labels.querySelector(`[data-h3d-lab="${id}"]`); if (!el) continue;
      _v.copy(m.userData.labelPos).project(this.cam);
      const vis = _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1;
      // the collection-room doorway stays reachable in view mode: when off screen its label sits on the screen edge (clickable)
      const pin = !vis && this.view && id === 'collection';
      el.classList.toggle('h3d-lab-pin', pin);
      el.style.display = vis || pin ? '' : 'none';
      if (vis) el.style.transform = `translate(${((_v.x + 1) / 2 * w).toFixed(0)}px, ${((1 - _v.y) / 2 * h).toFixed(0)}px) translate(-50%, -100%)`;
      else if (pin) {
        const sx = _v.z > 1 ? -_v.x : _v.x, right = sx >= 0;
        el.dataset.pin = right ? 'r' : 'l';
        el.style.transform = `translate(${right ? w - 24 : 24}px, ${(h * 0.5).toFixed(0)}px) translate(${right ? '-100%' : '0'}, -50%)`;
      }
      el.classList.toggle('h3d-lab-hot', this.hover === id);
    }
  }

  setView(on) {
    if (on && this.coll) this.setColl(false);
    this.view = !!on;
    if (!this.view) this.yawWant = 0;
    document.body.classList.toggle('h3d-view', this.view);
    const b = this.hideout?.root.querySelector('[data-h3d-view]');
    if (b) b.innerHTML = this.view ? '<b>パネルに戻る</b><em>BACK TO PANELS</em>' : '<b>部屋を見る</b><em>VIEW ROOM</em>';
    if (this.view) { this.labelText(); this.updateLabels(); }
    if (this.view) this.walkStart(); else this.walkStop();
    this.focus(this.tab);
  }


  // ---------------------------------------------------------- first-person walking (部屋を見る)
  walkStart() {
    if (this.walking) return;
    if (!this.wpose) this.wpose = { x: 0, z: 4.3, yaw: 0, pitch: -0.04 };
    this.walking = true; this.keys.clear(); this.wSig = null;
    this.walkRefresh();
    this.walkUnstick();
    document.body.classList.add('h3d-walk', 'h3d-walkpose');
    this.walkLock();
    this.walkClasses();
  }
  /** Leave walking (pose is kept for the next resume). keepLock: the caller takes over the pointer lock (range / raid). */
  walkStop(keepLock = false) {
    if (!this.walking) return;
    this.walking = false; this.keys.clear(); this.walkTarget = null; this.promptKey = '';
    this.fakeLock = false;
    document.body.classList.remove('h3d-walk', 'h3d-walk-lock', 'h3d-walk-pause');
    this.labels?.querySelector('[data-h3d-prompt]')?.classList.remove('on');
    if (!(keepLock || this.keepLock) && document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) { /* */ } }
  }
  walkLock() {
    if (this.fakeLock || this.locked) return;
    try { this.game.input?.requestLock?.(); } catch (e) { /* headless / denied: stays in the paused state */ }
  }
  onLockChange() {
    const cv = this.game.input?.canvas || this.R.domElement;
    const lk = document.pointerLockElement === cv;
    if (lk === this.locked) return;
    this.locked = lk;
    if (lk) this.lockT = performance.now(); else this.lockLostT = performance.now();
    this.walkClasses();
  }
  walkClasses() {
    const on = this.walking, lk = this.locked || this.fakeLock;
    document.body.classList.toggle('h3d-walk-lock', on && lk);
    document.body.classList.toggle('h3d-walk-pause', on && !lk);
  }
  walkLook(e) {
    if (!this.walking || !this.locked || !this.wpose) return;
    const x = e.movementX, y = e.movementY;
    if (Math.abs(x) > 300 || Math.abs(y) > 300 || performance.now() - this.lockT < 80) return;
    const k = (this.game.settings?.sens ?? 1) * 0.0021;
    this.wpose.yaw -= x * k; this.wpose.pitch = clamp(this.wpose.pitch - y * k, -1.45, 1.45);
  }

  /** Collision boxes ([x0, z0, x1, z1]) + interactables for the current room / hall. */
  walkSigNow() { return `${this.hall?.sig || ''}|${this.decor?.sig || ''}|${!!this.diaBox}|${!!this.mcBox}`; }
  walkRefresh() {
    this.wSig = this.walkSigNow();
    const obs = [], ix = [];
    const B = (a, w, dc, y1) => {   // facility footprint in world space (local x ∈ ±w/2, z ∈ 0..dc)
      const c = Math.cos(a.ry), s = Math.sin(a.ry), xs = [], zs = [];
      for (const [lx, lz] of [[-w / 2, 0], [w / 2, 0], [-w / 2, dc], [w / 2, dc]]) { xs.push(a.p[0] + lx * c + lz * s); zs.push(a.p[2] - lx * s + lz * c); }
      return new THREE.Box3(new THREE.Vector3(Math.min(...xs), 0, Math.min(...zs)), new THREE.Vector3(Math.max(...xs), y1, Math.max(...zs)));
    };
    for (const [id, [nm, sub, tab, od]] of Object.entries(WALK_IX)) {
      const a = ANCH[id], [w, h, d] = a.hit;
      const ob = B(a, Math.min(w, 7), Math.min(od, d), h); obs.push([ob.min.x, ob.min.z, ob.max.x, ob.max.z]);
      const f = FAC[id], name = nm || f?.name || id;
      ix.push({ id, kind: 'hot', box: B(a, Math.min(w, 7), Math.min(od + 0.85, d), h), name, sub: f ? `${f.en} ・ ${sub}` : sub, tab });
    }
    obs.push([-1.4, 1.1, 1.4, 2.3]);                                   // briefing table + chairs
    if (this.diaBox) obs.push(this.diaBox);
    if (this.mcBox) obs.push(this.mcBox);
    for (const x of [-4.3, 1.85]) obs.push([x - 0.2, Z0, x + 0.2, Z0 + 0.3]);   // pilasters
    obs.push([X0, -0.45, X0 + 0.3, -0.05]);
    for (const c of this.npcs?.colliders || []) obs.push(c);   // traders + their station props
    ix.push(...(this.npcs?.ix || []));
    for (const c of this.decor?.colliders || []) obs.push(c);   // big decor furniture
    ix.push({ id: 'deploy', kind: 'deploy', box: new THREE.Box3(new THREE.Vector3(-1.3, 0, Z1 - 1.5), new THREE.Vector3(1.3, 2.9, Z1)), name: '出撃ゲート', sub: 'DEPLOY ・ 出撃する' });
    ix.push({ id: 'range', kind: 'range', box: new THREE.Box3(new THREE.Vector3(RANGE_X - 0.8, 0, Z1 - 1.5), new THREE.Vector3(RANGE_X + 0.8, 2.9, Z1)), name: '射撃場', sub: 'RANGE ・ 射撃場へ' });
    for (const m of this.hall?.picks || []) {
      const u = m.userData; m.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(m);
      if (u.kind === 'slot') {
        obs.push([box.min.x, box.min.z, box.max.x, box.max.z]);
        const st = this.profile ? shelfState(this.profile, u.id) : null;
        ix.push({ id: u.id, kind: 'slot', box, name: st?.d?.name || ITEMS[u.id]?.name || u.id, sub: `展示台 ・ ${st?.lv ? `Lv${st.lv}` : '未展示'} ・ 飾る`, pick: m });
      } else if (u.kind === 'knife') {
        ix.push({ id: u.id, kind: 'knife', box, name: ITEMS[u.id]?.name || u.id, sub: '近接武器 ・ 詳細', pick: m });
      }
    }
    this.wObs = obs; this.wIx = ix;
  }

  walkOK(x, z) {
    const r = WALK_R, L = this.hall?.L || 0, d = HALL.door, xE = HALL.x0 + L;
    const inR = (a, b, c, e) => x >= a + r && x <= c - r && z >= b + r && z <= e - r;
    const zn = HALL.zc - HALL.half, zs = HALL.zc + HALL.half;
    const ok = inR(X0, Z0, X1, Z1)
      || (x >= X1 - 0.6 && x <= HALL.x0 + 0.3 && z >= d[0] + r && z <= d[1] - r)
      || (L > 0 && inR(HALL.x0, zn, xE, zs));
    if (!ok) return false;
    for (const o of this.wObs) {
      const nx = clamp(x, o[0], o[2]), nz = clamp(z, o[1], o[3]);
      if ((x - nx) * (x - nx) + (z - nz) * (z - nz) < r * r) return false;
    }
    return true;
  }
  /** Move the walker by (dx, dz) with axis-wise sliding; returns the new [x, z]. */
  walkMove(dx, dz) {
    const p = this.wpose; if (!p) return null;
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12));
    for (let i = 0; i < n; i++) {
      const sx = dx / n, sz = dz / n;
      if (this.walkOK(p.x + sx, p.z + sz)) { p.x += sx; p.z += sz; }
      else if (this.walkOK(p.x + sx, p.z)) p.x += sx;
      else if (this.walkOK(p.x, p.z + sz)) p.z += sz;
    }
    return [p.x, p.z];
  }

  walkTick(dt) {
    const p = this.wpose; if (!p) return;
    dt = Math.min(dt, 0.05);
    if (this.walkSigNow() !== this.wSig) { this.walkRefresh(); this.walkUnstick(); }
    const k = this.keys;
    p.yaw += ((k.has('ArrowLeft') ? 1 : 0) - (k.has('ArrowRight') ? 1 : 0)) * 1.8 * dt;
    p.pitch = clamp(p.pitch + ((k.has('ArrowUp') ? 1 : 0) - (k.has('ArrowDown') ? 1 : 0)) * 1.4 * dt, -1.45, 1.45);
    let f = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0), r = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
    if (f || r) {
      const n = Math.hypot(f, r), sp = (k.has('ShiftLeft') || k.has('ShiftRight') ? WALK_FAST : WALK_SPD) * dt, sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
      f /= n; r /= n;
      this.walkMove((-sy * f + cy * r) * sp, (-cy * f - sy * r) * sp);
    }
    // interaction target: eye ray against the interactable boxes
    const cp = Math.cos(p.pitch), eye = p.eye || EYE;
    const o = _v.set(p.x, eye, p.z), dir = _d0.set(-Math.sin(p.yaw) * cp, Math.sin(p.pitch), -Math.cos(p.yaw) * cp);
    this.ray.set(o, dir);
    let best = null, bt = REACH + 1e-3;
    const hit = _d1;
    const hz = Math.hypot(dir.x, dir.z) || 1;
    for (const it of this.wIx) {
      let t;
      if (it.box.containsPoint(o)) {   // standing inside the (generous) interaction volume: must be facing it
        const c = it.box.getCenter(_up.clone()), cx = c.x - o.x, cz = c.z - o.z, cl = Math.hypot(cx, cz) || 1;
        if ((dir.x * cx + dir.z * cz) / (hz * cl) < 0.5) continue;
        t = 0.9;
      } else {
        if (!this.ray.ray.intersectBox(it.box, hit)) continue;
        t = hit.distanceTo(o);
        if (it.kind === 'trader') t -= 0.6;   // a trader under the crosshair wins over the facility volume you stand in
      }
      if (t < bt) { bt = t; best = it; }
    }
    if (this.hideout?.mode !== 'menu') best = null;
    this.walkTarget = best;
    const key = best ? best.kind + best.id : '';
    if (key !== this.promptKey) {
      this.promptKey = key;
      const el = this.labels?.querySelector('[data-h3d-prompt]');
      if (el) {
        el.classList.toggle('on', !!best);
        if (best) { el.querySelector('b').textContent = best.name; el.querySelector('em').textContent = best.sub; }
      }
    }
  }

  /** F: open whatever the crosshair is on. Walking pauses (UI shown); the pose is kept for 「部屋に戻る」. */
  walkInteract() {
    const t = this.walkTarget, H0 = this.hideout;
    if (!this.walking || !t || !H0 || H0.mode !== 'menu') return false;
    if (t.kind === 'slot' || t.kind === 'knife') { this.walkToColl(t); return true; }
    H0.sfx?.('uiClick');
    if (t.kind === 'range') { this.keepLock = true; this.setView(false); this.keepLock = false; H0.root.querySelector('[data-range]')?.click(); return true; }
    this.setView(false);
    if (t.kind === 'deploy') { H0.deploy?.(); return true; }
    if (t.kind === 'trader') { openTrader(H0, t.tid); return true; }
    if (t.tab === 'base') H0.baseSub = 'fac';   // facility cards (not the 模様替え shop)
    H0.setTab(t.tab);
    if (t.tab === 'base') {
      const card = H0.root.querySelector(`[data-fac="${t.id}"]`);
      if (card) { card.scrollIntoView?.({ block: 'center', behavior: 'smooth' }); card.classList.remove('h3d-flash'); void card.offsetWidth; card.classList.add('h3d-flash'); }
    }
    return true;
  }

  /** Display slot / knife: open the deposit panel / info without leaving the hall (collection UI on top of the current pose). */
  walkToColl(t) {
    const H0 = this.hideout; if (!H0 || !this.hall) return;
    H0.sfx?.('uiClick');
    this.walkStop();
    this.view = false; this.yawWant = 0;
    document.body.classList.remove('h3d-view');
    const b = H0.root.querySelector('[data-h3d-view]'); if (b) b.innerHTML = '<b>部屋を見る</b><em>VIEW ROOM</em>';
    this.coll = true; this.collFromWalk = true; this.fly = null; this.panelId = null; this.collDirty = false;
    document.body.classList.add('h3d-coll');
    this.collPick(null);
    if (t.kind === 'slot') this.openPanel(t.id);
    else {
      this.collStop = 0; this.renderPanel();
      this.camTo(this.hall.closeup('knife', t.id));
      const pk = t.pick; this.collPick(pk, { clientX: innerWidth * 0.5 + 30, clientY: innerHeight * 0.5 });
    }
    this.collUI();
  }
  /** Back from a walk-initiated collection panel: same pose, walking again. */
  endCollWalk() {
    const H0 = this.hideout;
    this.collFromWalk = false; this.coll = false; this.panelId = null; this.fly = null;
    document.body.classList.remove('h3d-coll');
    this.renderPanel(); this.collPick(null);
    H0?.root.querySelector('.gz-hideout')?.classList.remove('h3d-pointer');
    if (this.collDirty && H0?.mode === 'menu' && H0.tab === 'record') { this.collDirty = false; try { H0.setTab('record', true); } catch (e) { console.error(e); } }
    this.setView(true);
  }

  /** New furniture appeared where the walker stands: step to the nearest free spot. */
  walkUnstick() {
    const p = this.wpose; if (!p || this.walkOK(p.x, p.z)) return;
    for (let r = 0.15; r < 4; r += 0.15) for (let i = 0; i < 16; i++) {
      const a = (i / 16) * PI * 2, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
      if (this.walkOK(x, z)) { p.x = x; p.z = z; return; }
    }
  }

  // ---------------------------------------------------------- 模様替え (decor shop hooks, src/ui/decor-ui.js)
  /** Rebuild the decor if what should be on display changed (purchase / equip / preview). */
  decorRefresh() {
    if (!this.decor || this.decor.signature() === this.decor.sig) return;
    try { this.decor.build(); } catch (e) { console.error('[hideout3d] decor', e); }
  }
  /** Shop selection: show `id` in its slot without saving (null → the equipped set). */
  setDecorPreview(id) {
    if (!this.decor) return;
    this.decor.preview = id && DECOR_BY_ID[id] ? id : null;
    this.decorRefresh();
  }
  /** Ease the camera to a decor slot; the item sits right of centre (ndcX) so the shop panel on the left doesn't hide it. null → the tab's spot. */
  decorFocus(slot, ndcX = 0.42) {
    const S = slot && DECOR_SLOTS[slot];
    if (!S) { if (this.decorCam) { this.decorCam = null; this.focus(this.tab); } return; }
    const fov = 58, asp = innerWidth / Math.max(1, innerHeight);
    const P = new THREE.Vector3(...S.cam), F = new THREE.Vector3(...S.f);
    const a = Math.atan(ndcX * Math.tan(Math.atan(Math.tan((fov * PI) / 360) * asp)));
    const d = F.sub(P).applyAxisAngle(_up, a);
    this.decorCam = { p: S.cam, t: P.clone().add(d).toArray(), fov };
    if (this.view) this.setView(false);
    this.focus(this.tab);
  }

  /** Test hook: teleport / look / fake the pointer lock. walkDebug({ pos: [x, z], yaw, pitch, lock, eye }) */
  walkDebug(o = {}) {
    if (!this.view) this.setView(true);
    const p = this.wpose;
    if (o.pos) { p.x = o.pos[0]; p.z = o.pos[1]; }
    if (o.yaw != null) p.yaw = o.yaw;
    if (o.pitch != null) p.pitch = o.pitch;
    if (o.eye != null) p.eye = o.eye;
    if (o.lock != null || !this.fakeLock) { this.fakeLock = o.lock !== false; this.walkClasses(); }
    return { x: p.x, z: p.z, yaw: p.yaw, pitch: p.pitch, ok: this.walkOK(p.x, p.z), target: this.walkTarget?.id || null };
  }
  walkKey(code, down = true) { if (down) this.keys.add(code); else this.keys.delete(code); }
  walkF() { return this.walkInteract(); }

  /** Pointer is over the room (view mode, or an empty gap of the hideout layout). */
  overRoom(e) {
    if (this.coll) return !e.target.closest?.('.gz-hd-header, .gz-hd-foot, .u-nav, .gz-modal-wrap, .h3d-cp, .h3d-coll-bar, .h3d-coll-nav, .h3d-lab');
    if (this.view) return !e.target.closest?.('.gz-hd-header, .gz-hd-foot, .u-nav, .gz-modal-wrap, .h3d-lab');
    const t = e.target;
    return t?.classList && (t.classList.contains('gz-hd-body') || t.classList.contains('gz-hideout'));
  }

  pick(e) {
    const v = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    this.ray.setFromCamera(v, this.cam);
    const hit = this.ray.intersectObjects(this.hot, false)[0];
    return hit ? hit.object.userData.hot : null;
  }

  onMove(e) {
    if (this.walking) return;
    if (this.drag && (e.buttons & 1)) {
      const dx = e.clientX - this.drag.x;
      this.drag.moved = Math.max(this.drag.moved, Math.abs(dx));
      this.yawWant = clamp(this.drag.y0 + dx * 0.0035, -1.15, 1.15);
      if (this.drag.moved > 4) { if (this.coll) this.collPick(null, e); return; }
    }
    if (this.coll) { this.collPick(this.overRoom(e) && !this.fly ? this.pickColl(e) : null, e); return; }
    const hd = this.hideout?.root.querySelector('.gz-hideout');
    const id = this.overRoom(e) ? this.pick(e) : null;
    if (id !== this.hover) {
      this.hover = id;
      if (hd) hd.classList.toggle('h3d-pointer', !!id);
      if (id && !this.view) this.labelText();
      this.labels?.classList.toggle('h3d-labels-hover', !!id && !this.view);
      if (!id) this.updateLabels();
    }
  }

  onClick(e) {
    if (e.target.closest?.('[data-h3d-view]')) { this.hideout?.sfx?.('uiClick'); this.setView(!this.view); return; }
    if (e.target.closest?.('[data-h3d-walk]')) { this.hideout?.sfx?.('uiClick'); this.setView(true); return; }
    if (this.walking) {   // clicking the room while walking re-captures the mouse
      if (!e.target.closest?.('.gz-hd-header, .gz-hd-foot, .u-nav, .gz-modal-wrap') && !this.locked && !this.fakeLock) this.walkLock();
      return;
    }
    const act = e.target.closest?.('[data-h3d-coll]')?.dataset.h3dColl;
    if (act) {
      if (act !== 'deposit') this.hideout?.sfx?.('uiClick');
      if (act === 'back') this.setColl(false);
      else if (act === 'prev' || act === 'next') this.collGo(this.collStop + (act === 'next' ? 1 : -1));
      else if (act === 'close') this.closePanel();
      else if (act === 'deposit') this.deposit();
      else if (act === 'list') this.toggleList();
      return;
    }
    if (this.coll && e.target.closest?.('[data-sl-only]')) { this.hideout?.sfx?.('uiClick'); setShelfOnly(!shelfOnly()); this.collUI(); return; }
    if (this.coll && e.target.closest?.('[data-h3d-coll-list]')) {   // 展示一覧: 飾る button / row
      const dep = e.target.closest('[data-sl-dep]')?.dataset.slDep, op = e.target.closest('[data-sl-open]')?.dataset.slOpen;
      if (dep) this.deposit(dep);
      else if (op) { this.hideout?.sfx?.('uiClick'); this.openPanel(op); }
      return;
    }
    if (e.target.closest?.('.h3d-lab-pin[data-h3d-lab="collection"]')) { this.openHot('collection'); return; }
    if (this.coll) {
      if (!this.overRoom(e) || (this.drag && this.drag.moved > 4) || this.fly) return;
      const pk = this.pickColl(e), u = pk?.userData;
      if (u?.kind === 'slot') { this.hideout?.sfx?.('uiClick'); this.openPanel(u.id); }
      else if (u?.kind === 'knife') { this.hideout?.sfx?.('uiClick'); this.closePanel(true); this.camTo(this.hall.closeup('knife', u.id)); }
      else if (this.panelId) this.closePanel();
      return;
    }
    if (!this.overRoom(e) || (this.drag && this.drag.moved > 4)) return;
    const id = this.pick(e);
    if (!id) return;
    this.openHot(id);
  }

  openHot(id) {
    const H0 = this.hideout; if (!H0 || H0.mode !== 'menu') return;
    H0.sfx?.('uiClick');
    this.hover = null;
    this.hideout.root.querySelector('.gz-hideout')?.classList.remove('h3d-pointer');
    this.labels?.classList.remove('h3d-labels-hover');
    if (this.view) this.setView(false);
    if (id === 'collection') { H0.setTab('record'); this.setColl(true); return; }   // コレクションルーム lives under the 記録 tab
    if (id.startsWith('tr_')) { openTrader(H0, id.slice(3)); return; }   // trader character → 商人 tab with them selected
    const tab = id === 'rack' || id === 'stash' ? 'loadout' : id === 'trophy' ? 'record' : 'base';   // 倉庫 opens the stash itself (its upgrades stay under 拠点)
    if (tab === 'base') H0.baseSub = 'fac';
    H0.setTab(tab);
    if (tab === 'base') {
      const card = H0.root.querySelector(`[data-fac="${id}"]`);
      if (card) { card.scrollIntoView?.({ block: 'center', behavior: 'smooth' }); card.classList.remove('h3d-flash'); void card.offsetWidth; card.classList.add('h3d-flash'); }
    }
  }

  // ---------------------------------------------------------- collection mode (コレクションルーム)
  onKey(e) {
    if (document.querySelector('.gz-modal-wrap')) return;   // a confirm dialog handles its own keys
    if (this.walking && !this.coll) {
      if (e.code === 'Escape') {
        if (performance.now() - this.lockLostT < 150) { e.preventDefault(); e.stopPropagation(); return; }   // the Esc that just released the mouse
        this.setView(false); e.stopPropagation(); return;
      }
      if (e.target?.closest?.('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (WALK_KEYS.has(e.code)) { e.preventDefault(); this.keys.add(e.code); return; }
      if (e.code === 'KeyF') { e.preventDefault(); if (!e.repeat) this.walkInteract(); return; }
      return;
    }
    if (this.coll) {
      if (e.code === 'Escape' && this.collFromWalk) { e.preventDefault(); e.stopPropagation(); this.setColl(false); return; }
      if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); if (this.panelId) this.closePanel(); else this.setColl(false); return; }
      if (e.target?.closest?.('input, textarea, select') || e.repeat) return;
      if (e.code === 'KeyL' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); this.hideout?.sfx?.('uiClick'); this.toggleList(); return; }
      const d = e.code === 'KeyA' || e.code === 'ArrowLeft' ? -1 : e.code === 'KeyD' || e.code === 'ArrowRight' ? 1 : 0;
      if (d) { e.preventDefault(); e.stopPropagation(); this.hideout?.sfx?.('uiHover'); this.collGo(this.collStop + d); }
      return;
    }
    if (e.code === 'Escape' && this.view) { this.setView(false); e.stopPropagation(); }
  }

  /** Fly the camera along waypoints (Catmull-Rom through the doorway so it never cuts through a wall). */
  flyPath(pts, tgts, fov) {
    const c = this.cur, V = (a) => new THREE.Vector3(...a);
    const P = [c.p.clone(), ...pts.map(V)], T = [c.t.clone(), ...tgts.map(V)];
    const pc = new THREE.CatmullRomCurve3(P, false, 'centripetal'), tc = new THREE.CatmullRomCurve3(T, false, 'centripetal');
    this.fly = { pc, tc, u: 0, dur: clamp(pc.getLength() / 4.6, 0.9, 2.8), f0: c.fov, f1: fov };
    this.want.p.copy(P[P.length - 1]); this.want.t.copy(T[T.length - 1]); this.want.fov = fov;
    this.yawWant = 0;
  }
  camTo(s) {
    if (!s) return;
    this.want.p.set(...s.p); this.want.t.set(...s.t); this.want.fov = s.fov; this.yawWant = 0;
    if (this.collHover) this.collPick(null);   // the view moves away from the hovered display: drop its tooltip
  }

  /** Enter / leave the collection room. on: camera flies through the doorway, the hideout panels fade out. */
  setColl(on) {
    on = !!on;
    const H0 = this.hideout;
    if (!on && this.coll && this.collFromWalk) { this.endCollWalk(); return; }
    if (on === this.coll) { if (on) this.collUI(); return; }
    if (on && (!H0 || H0.mode !== 'menu' || !this.hall)) return;
    if (on && this.view) { this.walkStop(); this.view = false; document.body.classList.remove('h3d-view'); this.yawWant = 0; }
    this.coll = on;
    document.body.classList.toggle('h3d-coll', on);
    this.panelId = null; this.renderPanel(); this.collPick(null);
    this.hover = null; this.labels?.classList.remove('h3d-labels-hover'); H0?.root.querySelector('.gz-hideout')?.classList.remove('h3d-pointer');
    if (on) {
      if (this.hall.signature() !== this.hall.sig) { try { this.hall.build(); } catch (e) { console.error('[hideout3d] collection hall', e); } }
      this.collStop = 0; this.collDirty = false;
      const s = this.hall.stops[0], O = SPOTS.collection, zc = HALL.zc;
      if (this.cur.p.x > X1 - 0.3) this.flyPath([s.p], [s.t], s.fov);
      else this.flyPath([O.p, [X1 - 0.3, 1.76, zc], s.p], [O.t, [HALL.x0 + 5, 1.45, zc], s.t], s.fov);
      this.collUI();
    } else {
      const s = SPOTS[this.tab] || SPOTS.overview, zc = HALL.zc;
      if (this.cur.p.x > X1 - 0.8) this.flyPath([[HALL.x0 + 0.5, 1.74, zc], [X1 - 1.6, 1.76, zc], s.p], [[HALL.x0 - 5, 1.5, zc], [2.5, 1.45, zc - 0.5], s.t], s.fov);
      else { this.fly = null; this.focus(this.tab); }
      if (this.collDirty && H0?.mode === 'menu' && H0.tab === 'record') { this.collDirty = false; try { H0.setTab('record', true); } catch (e) { console.error(e); } }   // refresh compendium numbers under the panels
    }
  }

  /** Overlay: totals + current section. */
  collUI() {
    const U = this.collEl; if (!U || !this.hall) return;
    const s = this.hall.summary(), st = this.hall.stops, n = st.length;
    const sum = U.querySelector('[data-h3d-coll-sum]');
    if (sum) {
      const bar = Array.from({ length: Math.min(30, s.maxLevels) }, (_, i) => `<i class="${i < Math.round(s.levels / Math.max(1, s.maxLevels) * Math.min(30, s.maxLevels)) ? 'on' : ''}"></i>`).join('');
      sum.innerHTML = `<div><span>展示 DISPLAYED</span><b>${s.shown}<small>/${s.total}</small></b></div>
        <div><span>合計Lv LEVELS</span><b>${s.levels}<small>/${s.maxLevels}</small></b><div class="h3d-coll-lvbar">${bar}</div></div>
        <div><span>近接武器 KNIVES</span><b>${s.knives}<small>/${s.knivesTotal}</small></b></div>`;
    }
    this.renderList();
    const sec = U.querySelector('[data-h3d-coll-sec]'), cur = st[this.collStop];
    if (sec && cur) sec.innerHTML = `<b>${cur.jp}</b><em>${this.collStop + 1} / ${n} · <kbd>A</kbd> <kbd>D</kbd> で移動 · <kbd>Esc</kbd> 戻る</em>`;
  }

  /** 展示一覧 side panel (L): every displayable item, 今すぐ飾れる ones first. Re-rendered with collUI. */
  toggleList() { this.listOpen = !this.listOpen; this.renderList(); }
  renderList() {
    const U = this.collEl, host = U?.querySelector('[data-h3d-coll-list]'); if (!host) return;
    if (this.listOpen == null) this.listOpen = true;
    host.classList.toggle('on', !!this.listOpen);
    U.querySelector('[data-h3d-coll="list"]')?.classList.toggle('on', !!this.listOpen);
    const n = this.profile ? shelfNowCount(this.profile) : 0, b = U.querySelector('[data-h3d-coll-nowc]');
    if (b) { b.hidden = !n; b.textContent = n; }
    if (!this.listOpen || !this.profile) return;
    const old = host.querySelector('.gz-sl-rows')?.scrollTop || 0;
    host.innerHTML = shelfListHTML(this.profile, { deposit: true });
    const rows = host.querySelector('.gz-sl-rows'); if (rows) rows.scrollTop = old;
  }

  /** Go to camera stop i (wraps around the hall). */
  collGo(i) {
    const n = this.hall?.stops.length || 0; if (!n || !this.coll) return;
    this.collStop = ((i % n) + n) % n;
    this.panelId = null; this.renderPanel();
    this.camTo(this.hall.stops[this.collStop]);
    this.collUI();
  }

  /** Deposit panel for a display slot (click a slot; phase 2 can call this from an interaction key too). */
  openPanel(id) {
    if (!this.coll || !this.hall?.slots.has(id)) return;
    this.panelId = id;
    this.collStop = this.hall.stopOf(id);
    this.collPick(null);   // the panel replaces the hover tooltip
    this.camTo(this.hall.closeup('slot', id, true));
    this.renderPanel(); this.collUI();
  }
  renderPanel() {
    const host = this.collEl?.querySelector('[data-h3d-coll-panel]'); if (!host) return;
    host.innerHTML = this.panelId && this.hall ? this.hall.panelHTML(this.panelId) : '';
  }
  closePanel(keepCam = false) {
    if (!this.panelId) return;
    this.panelId = null; this.renderPanel();
    if (!keepCam) this.collGo(this.collStop);
  }

  /** 飾る: confirm (irreversible), consume from the stash via collection.js, save, rebuild the hall, celebrate. */
  async deposit(fromList) {
    const id = fromList || this.panelId, P = this.profile, H0 = this.hideout;
    if (!id || !P || this.busy || !this.hall) return;
    const st = shelfState(P, id), plan = this.hall.depositPlan(st);
    if (!plan.n) { toast(plan.why || '飾れない', 'warn'); return; }
    this.busy = true;
    let ok = false;
    try { ok = await uiConfirm(`${shelfSource(P, id, plan.n)}を使います。元に戻せません。`, { title: '展示する', titleEn: 'PUT ON DISPLAY', ok: `飾る（${plan.n}個使う）`, sub: `${st.d?.name || id}　${st.lv ? `Lv${st.lv}` : '未展示'} → ${plan.n >= st.toNext ? `Lv${st.lv + 1}` : `あと ${st.toNext - plan.n}個で Lv${st.lv + 1}`}` }); } finally { this.busy = false; }
    if (!ok || this.dead || !this.coll || (!fromList && this.panelId !== id)) return;
    const r = shelfDeposit(P, id);
    if (!r.ok) { toast(r.reason || '飾れなかった', 'warn'); this.renderPanel(); return; }
    this.collDirty = true;
    try { H0?.onInvChange?.(); } catch (e) { console.error(e); }       // saves the profile + header numbers
    try { H0?.refreshInventories?.(); } catch (e) { console.error(e); }
    try { this.hall.build(); } catch (e) { console.error('[hideout3d] collection hall', e); }
    this.hall.levelUpFx(id);
    const name = ITEMS[id]?.name || id;
    if (r.lvUp) {
      H0?.audio?.sfx?.('achievement', { volume: 0.8 });
      const fl = document.createElement('div'); fl.className = 'h3d-coll-flash'; this.collEl?.appendChild(fl); setTimeout(() => fl.remove(), 1100);
      const b = document.createElement('div'); b.className = 'h3d-coll-lvup';
      b.innerHTML = `${'★'.repeat(r.lv)} 展示 Lv${r.lv}<em>${r.lv >= 3 ? '豪華展示 — MAX' : 'DISPLAY LEVEL UP'}</em>`;
      this.collEl?.appendChild(b); setTimeout(() => b.remove(), 2300);
    } else H0?.sfx?.('buy');
    if (!r.lvUp) toast(`「${name}」を ${r.added}個 飾った（Lvアップまで残り ${shelfState(P, id).toNext}個）`, 'good');   // level-ups get the banner instead
    if (fromList) { this.openPanel(id); return; }   // from the list: fly to the slot and show its panel
    this.camTo(this.hall.closeup('slot', id, true));   // the item sits higher on a better plinth
    this.renderPanel(); this.collUI();
  }

  pickColl(e) {
    if (!this.hall?.picks.length) return null;
    const v = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    this.ray.setFromCamera(v, this.cam);
    return this.ray.intersectObjects(this.hall.picks, false)[0]?.object || null;
  }
  /** Hover: highlight box + tooltip at the cursor. */
  collPick(pk, e) {
    const tip = this.collEl?.querySelector('[data-h3d-coll-tip]');
    if (pk !== this.collHover) {
      this.collHover = pk;
      this.hall?.highlight(pk);
      this.hideout?.root.querySelector('.gz-hideout')?.classList.toggle('h3d-pointer', !!pk);
      if (tip) { tip.innerHTML = pk ? this.hall.tipHTML(pk) : ''; tip.classList.toggle('on', !!pk); }
    }
    if (pk && tip && e) {
      const w = tip.offsetWidth || 240, h = tip.offsetHeight || 90;
      const x = e.clientX + 18 + w > innerWidth - 8 ? e.clientX - 18 - w : e.clientX + 18;
      const y = clamp(e.clientY + 16, 8, innerHeight - h - 8);
      tip.style.transform = `translate(${x}px, ${y}px)`;
    }
  }

  stats() {
    let tris = 0, meshes = 0, geos = new Set();
    this.scene.traverse((o) => { if (o.isMesh && o.visible) { meshes++; geos.add(o.geometry); const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
    // meshes inside the current view frustum ≈ draw calls of the colour pass (R.info only sees the last DOF pass)
    const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse));
    let drawn = 0;
    this.scene.traverseVisible((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.material?.visible !== false && (!o.frustumCulled || fr.intersectsObject(o))) drawn++; });
    return { renders: this.renders, calls: this.calls, drawn, builds: this.builds, meshes, geometries: geos.size, tris: Math.round(tris), lights: this.lamps.length + 4 + (this.hall?.lights.length || 0) + (this.decor?.light ? 1 : 0), tab: this.tab, view: this.view, walking: this.walking, wpose: this.wpose ? { x: +this.wpose.x.toFixed(2), z: +this.wpose.z.toFixed(2), yaw: +this.wpose.yaw.toFixed(2), pitch: +this.wpose.pitch.toFixed(2) } : null, walkTarget: this.walkTarget?.id || null, coll: this.coll, collStop: this.collStop, gen: this.genLv, fps: this.fps, fly: !!this.fly, cam: this.cur.p.toArray().map((v) => +v.toFixed(2)), ...(this.hall ? this.hall.stats() : {}), ...(this.npcs ? this.npcs.stats() : {}), ...(this.decor ? this.decor.stats() : {}) };
  }

  dispose() {
    this.walkStop();
    this.ac?.abort(); this.ac = null;
    this.dead = true;
    keepPrograms(this.scene);
    try { this.hall?.dispose(); } catch (e) { console.error('[hideout3d] collection hall', e); }
    this.hall = null;
    try { this.actor?.dispose(); } catch (e) { console.error('[hideout3d] 人物', e); }
    this.actor = null;
    try { this.npcs?.dispose(); } catch (e) { console.error('[hideout3d] traders', e); }
    try { this.decor?.dispose(); } catch (e) { console.error('[hideout3d] decor', e); }
    this.npcs = null; this.decor = null;
    this.clearDyn();
    disposeTree(this.scene);
    for (const m of this.mats) m.dispose();
    for (const t of this.texs) t.dispose();
    this.spot.shadow?.map?.dispose();
    this.pcRT?.dispose(); this.pcRT = null;
    this.scene.clear();
    this.mats = []; this.texs = [];
    document.body.classList.remove('h3d-on', 'h3d-view', 'h3d-lo', 'h3d-coll', 'h3d-walk', 'h3d-walk-lock', 'h3d-walk-pause', 'h3d-walkpose');
    this.labels?.remove(); this.labels = null;
    this.hideout?.root.querySelector('[data-h3d-view]')?.remove();
    this.hideout?.root.querySelector('[data-h3d-walk]')?.remove();
    this.hideout = null;
  }
}

// ------------------------------------------------------------ public API (hooks)
const _rv = new THREE.Vector3(), _rm = new THREE.Matrix4();
/** Highest underside of a model between x = a and b (space of `parent`): columns of 1 cm, the lowest vertex of each, the best run of three. */
function undersideOf(obj, parent, a, b) {
  const n = Math.max(3, Math.ceil((b - a) / 0.01)), low = new Float32Array(n).fill(1e3);
  parent.updateWorldMatrix(true, false); obj.updateWorldMatrix(true, true); const inv = new THREE.Matrix4().copy(parent.matrixWorld).invert();
  obj.traverseVisible((o) => {
    const P = o.isMesh && o.geometry.attributes.position; if (!P) return;
    _rm.multiplyMatrices(inv, o.matrixWorld); const I = o.geometry.index, N = I ? I.count : P.count;
    const X = [0, 0, 0], Y = [0, 0, 0], w = (b - a) / n;
    for (let k = 0; k + 2 < N; k += 3) {
      for (let j = 0; j < 3; j++) { _rv.fromBufferAttribute(P, I ? I.getX(k + j) : k + j).applyMatrix4(_rm); X[j] = _rv.x; Y[j] = _rv.y; }
      // each edge, cut at the borders of the columns it crosses
      for (let j = 0; j < 3; j++) {
        const q = (j + 1) % 3, l = X[j] <= X[q] ? j : q, h = l === j ? q : j, x0 = X[l], x1 = X[h], m = x1 - x0 > 1e-6 ? (Y[h] - Y[l]) / (x1 - x0) : 0;
        for (let c = Math.max(0, Math.floor((x0 - a) / w)), e = Math.min(n - 1, Math.floor((x1 - a) / w)); c <= e; c++) {
          const y = m ? Math.min(Y[l] + m * (Math.max(x0, a + c * w) - x0), Y[l] + m * (Math.min(x1, a + (c + 1) * w) - x0)) : Math.min(Y[l], Y[h]);
          if (y < low[c]) low[c] = y;
        }
      }
    }
  });
  let best = -1, by = -1e3;
  for (let c = 1; c < n - 1; c++) { const y = Math.min(low[c - 1], low[c], low[c + 1]), far = Math.max(low[c - 1], low[c], low[c + 1]); if (far < 900 && y > by + 0.002) { by = y; best = c; } }
  return best < 0 ? null : { x: a + (best + 0.5) / n * (b - a), y: by };
}

let room = null;
const counters = { created: 0, disposed: 0 };

/** Hideout shell shown (menu or post-raid result): build the room if needed and attach its UI bits. */
export function roomEnter(hideout) {
  const g = hideout?.game;
  if (!g?.renderer || !g.scene || g.settings?.room3d === false) return null;
  try {
    if (room && room.ql !== (g.settings?.quality || 'medium')) roomLeave();
    g.roomInfo = roomInfo;   // debug / headless checks
    if (!room) { room = new Room(g); counters.created++; g.room3d = room; }
    room.mount(hideout);
  } catch (e) { console.error('[hideout3d]', e); try { room?.dispose(); } catch (e2) { /* */ } room = null; }
  return room;
}

/** Hideout hidden (raid / range / scav run): stop rendering and free every GPU resource of the room. */
export function roomLeave() {
  if (!room) return;
  try { room.dispose(); } catch (e) { console.error('[hideout3d]', e); }
  if (room.game.room3d === room) room.game.room3d = null;
  room = null; counters.disposed++;
}

/** Hideout tab changed: ease the camera to the matching spot. */
export function roomFocus(tab) { room?.focus(tab); }

/** Called from the main loop while state === 'menu'. Returns true when a frame was rendered. */
export function roomFrame(game, dt) {
  if (!room || room.game !== game || game.state !== 'menu') return false;
  if (room.ql !== (game.settings?.quality || 'medium')) {   // graphics quality changed in the settings tab → rebuild with new budget
    const h = room.hideout; roomLeave(); if (h) roomEnter(h);
    if (!room) return false;
  }
  try { return room.frame(dt); } catch (e) { console.error('[hideout3d]', e); roomLeave(); return false; }
}

/** コレクションルーム: true → the camera flies through the east-wall doorway into the gallery hall (hideout panels fade out);
 *  false → back to the current tab's spot. Called by the 記録 tab button and the room's doorway hotspot. Returns the new state. */
export function roomCollection(on = true) {
  if (!room) return false;
  try { room.setColl(on); } catch (e) { console.error('[hideout3d]', e); }
  return room.coll;
}
/** コレクションルームを開いて、その展示台のパネルを開く (記録タブの一覧から). */
export function roomCollectionOpen(id) {
  if (!room) return false;
  try { room.setColl(true); if (room.coll) room.openPanel(id); } catch (e) { console.error('[hideout3d]', e); }
  return room.coll;
}
/** Is the collection room open? */
export function roomCollectionOn() { return !!room?.coll; }

/** Debug / test info. */
export function roomInfo() { return { active: !!room, ...counters, ...(room ? room.stats() : {}) }; }
