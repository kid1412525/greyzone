import * as THREE from 'three';
import { IndoorLights } from './indoor-lights.js';
import { createNoise2D, mulberry32 } from './noise.js';
import { terrainH, onTerrain, HILLS, RAVINE, WATER_Y, setTerrainProfile } from './terrain.js';
import { buildFacility, facilityHeight } from './maps/facility.js';   // second map (src/maps/facility.js)
import { buildMetro, metroHeight } from './maps/metro.js';   // third map (src/maps/metro.js)
import { buildHarbor, harborHeight } from './maps/harbor.js';   // fourth map (src/maps/harbor.js)
import { buildDam, damHeight } from './maps/dam.js';   // fifth map (src/maps/dam.js)
import { buildSpace, spaceHeight } from './maps/space.js';   // 宇宙基地 (src/maps/space.js)
import { buildRange, rangeHeight } from './range.js';   // hideout shooting range (src/range.js)
import { buildOutskirts, groundTint } from './maps/outskirts.js';   // first map (src/maps/outskirts.js)
const MAP_BUILDERS = { facility: [buildFacility, facilityHeight], metro: [buildMetro, metroHeight], harbor: [buildHarbor, harborHeight], dam: [buildDam, damHeight], space: [buildSpace, spaceHeight], range: [buildRange, rangeHeight] };
import { canvasTexture, clamp, glowTexture } from './utils.js';
import { addCover } from './cover.js';   // cover props pass (遮蔽物)
import { registerSurface, setSurfaceQuality, setSurfaceRepeat, initSurfaces, composeSandbag } from './surfaces.js';   // PBR texture sets (public/textures)

export const HALF = 165;
const noise = createNoise2D(71);

// ---------------- procedural textures ----------------
function noiseTex(seed, base, opts = {}) {
  const nz = createNoise2D(seed);
  const { size = 256, contrast = 0.35, speck = 20, lines = null, repeat = 1 } = opts;
  return canvasTexture(size, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const a = (x / w) * Math.PI * 2, b = (y / h) * Math.PI * 2;
      let s = 0, amp = 0.5, f = 1.2;
      for (let o = 0; o < 4; o++) { s += amp * nz(Math.cos(a) * f + Math.sin(b) * f * 0.7, Math.sin(a) * f + Math.cos(b) * f * 0.7); f *= 2.1; amp *= 0.5; }
      let k = 1 + s * contrast + (Math.random() - 0.5) * speck / 255;
      if (lines) k *= lines(x, y, w, h);
      const i = (y * w + x) * 4;
      img.data[i] = clamp(base[0] * k, 0, 255); img.data[i + 1] = clamp(base[1] * k, 0, 255); img.data[i + 2] = clamp(base[2] * k, 0, 255); img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    if (opts.post) opts.post(ctx, w, h);
  }, { repeat });
}

function makeMaterials() {
  const M = {};
  M.concrete = new THREE.MeshStandardMaterial({ map: noiseTex(1, [150, 148, 140], { contrast: 0.25, post: (c, w, h) => { c.strokeStyle = 'rgba(40,40,40,0.25)'; c.lineWidth = 2; c.strokeRect(0, 0, w, h); for (let i = 0; i < 6; i++) { c.fillStyle = `rgba(60,55,45,${Math.random() * 0.12})`; c.fillRect(Math.random() * w, Math.random() * h * 0.3, 6 + Math.random() * 20, h); } } }), roughness: 0.92 });
  M.concreteDark = new THREE.MeshStandardMaterial({ map: noiseTex(2, [98, 98, 96], { contrast: 0.3 }), roughness: 0.95 });
  M.brick = new THREE.MeshStandardMaterial({ map: noiseTex(3, [128, 70, 52], { contrast: 0.2, lines: (x, y, w, h) => { const row = Math.floor(y / (h / 8)); const off = row % 2 ? w / 8 : 0; return ((y % (h / 8)) < 2 || ((x + off) % (w / 4)) < 2) ? 0.6 : 1; } }), roughness: 0.9 });
  M.metal = new THREE.MeshStandardMaterial({ map: noiseTex(4, [120, 126, 128], { contrast: 0.18, lines: (x, y, w) => 0.82 + 0.18 * Math.abs(Math.sin((x / w) * Math.PI * 12)), post: (c, w, h) => { for (let i = 0; i < 14; i++) { c.fillStyle = `rgba(110,60,30,${Math.random() * 0.25})`; c.fillRect(Math.random() * w, Math.random() * h, 4 + Math.random() * 30, 4 + Math.random() * 60); } } }), roughness: 0.65, metalness: 0.45 });
  M.container = new THREE.MeshStandardMaterial({ vertexColors: true, map: noiseTex(5, [220, 220, 220], { contrast: 0.12, lines: (x, y, w) => 0.78 + 0.22 * Math.abs(Math.sin((x / w) * Math.PI * 10)), post: (c, w, h) => { for (let i = 0; i < 18; i++) { c.fillStyle = `rgba(90,50,20,${Math.random() * 0.35})`; c.fillRect(Math.random() * w, Math.random() * h, 3 + Math.random() * 18, 3 + Math.random() * 40); } } }), roughness: 0.7, metalness: 0.3 });
  M.paint = new THREE.MeshStandardMaterial({ vertexColors: true, map: noiseTex(6, [230, 230, 230], { contrast: 0.1 }), roughness: 0.6, metalness: 0.25 });
  M.wood = new THREE.MeshStandardMaterial({ map: noiseTex(7, [138, 106, 70], { contrast: 0.2, lines: (x, y, w, h) => (y % (h / 4) < 3 ? 0.55 : 1) * (0.9 + 0.1 * Math.sin(x * 0.2 + y * 0.03)) }), roughness: 0.9 });
  M.asphalt = new THREE.MeshStandardMaterial({ map: noiseTex(8, [70, 70, 72], { contrast: 0.3, speck: 50 }), roughness: 0.95 });
  M.sandbag = new THREE.MeshStandardMaterial({ map: noiseTex(9, [140, 126, 96], { contrast: 0.25, lines: (x, y, w, h) => (y % (h / 6) < 4 ? 0.65 : 1) }), roughness: 1 });
  M.tarp = new THREE.MeshStandardMaterial({ map: noiseTex(10, [84, 92, 64], { contrast: 0.2 }), roughness: 1, side: THREE.DoubleSide });
  M.floor = new THREE.MeshStandardMaterial({ map: noiseTex(11, [118, 112, 104], { contrast: 0.2, lines: (x, y, w, h) => ((x % (w / 4) < 2 || y % (h / 4) < 2) ? 0.7 : 1) }), roughness: 0.85 });
  M.rust = new THREE.MeshStandardMaterial({ map: noiseTex(12, [110, 70, 46], { contrast: 0.35 }), roughness: 0.8, metalness: 0.4 });
  M.ground = new THREE.MeshStandardMaterial({ vertexColors: true, map: noiseTex(13, [200, 200, 200], { contrast: 0.35, speck: 60, size: 512 }), roughness: 1 });
  registerWorldSurfaces(M);
  return M;
}

/** Medium/high quality: swap the canvas textures above for real PBR sets (src/surfaces.js). Low keeps them. */
function registerWorldSurfaces(M) {
  const R = registerSurface;
  R(M.concrete, 'concrete', { tint: 1.3 });
  R(M.concreteDark, 'concrete_dark', { tint: [1.3, 1.4, 1.65] });   // neutralise the brown stain a little
  R(M.brick, 'brick', { tint: 1.7 });
  R(M.metal, 'metal', { tint: 2.0, metal: 0.3 });
  R(M.container, 'container', { tint: 1.0 });
  R(M.paint, 'paint', { tint: 1.0, normal: 0.6 });
  R(M.wood, 'wood', { tint: 1.6 });
  R(M.asphalt, 'asphalt', { uvm: 6, tint: 0.75 });            // roads use uvs 0.12, metro ground x/6
  R(M.sandbag, 'sandbag', { compose: composeSandbag, detail: 6, tint: 0.7 });   // courses use uvs 0.6 (1.67 m per tile)
  R(M.tarp, 'tarp', { tint: [1.25, 1.6, 1.0] });
  R(M.floor, 'floor', { tint: 2.6 });
  R(M.rust, 'rust', { tint: 1.2 });
  R(M.ground, 'ground', { uvm: 8 });                         // base repeat = 8 m per tile (see buildEnvironment)
}

const MAT_SURFACE = { concrete: 'concrete', concreteDark: 'concrete', brick: 'concrete', metal: 'metal', container: 'metal', paint: 'metal', wood: 'wood', asphalt: 'concrete', sandbag: 'dirt', tarp: 'wood', floor: 'concrete', rust: 'metal', dm_steel: 'metal', dm_siding: 'wood', dm_cedar: 'wood', dm_plank: 'wood', dm_tatami: 'wood' };

// ---------------- geometry batching ----------------
class Batch {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  // axis aligned box with world-scale UVs
  box(x0, y0, z0, x1, y1, z1, col, uvs = 0.25) {
    const P = this.p, N = this.n, U = this.u, C = this.c;
    const faces = [
      // nx, ny, nz, corners (as functions)
      [1, 0, 0, [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], (v) => [-v[2], v[1]]],
      [-1, 0, 0, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], (v) => [v[2], v[1]]],
      [0, 1, 0, [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], (v) => [v[0], -v[2]]],
      [0, -1, 0, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], (v) => [v[0], v[2]]],
      [0, 0, 1, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], (v) => [v[0], v[1]]],
      [0, 0, -1, [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], (v) => [-v[0], v[1]]],
    ];
    for (const [nx, ny, nz, q, uvf] of faces) {
      const idx = [0, 1, 2, 0, 2, 3];
      for (const k of idx) {
        const v = q[k];
        P.push(v[0], v[1], v[2]); N.push(nx, ny, nz);
        const uv = uvf(v); U.push(uv[0] * uvs, uv[1] * uvs);
        C.push(col[0], col[1], col[2]);
      }
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
}

const WHITE = [1, 1, 1];
const hexc = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

// ---------------- World ----------------
export class World {
  constructor(scene, physics, quality, seed = 1, mapId = 'outskirts', mats = null) {
    const before = new Set(scene.children);   // everything this world adds to the scene is removed again by dispose()
    this.mapId = MAP_BUILDERS[mapId] ? mapId : 'outskirts';
    this.half = HALF;                         // zone half-extent (maps may override)
    setTerrainProfile(this.mapId, MAP_BUILDERS[this.mapId]?.[1] || null);
    this.scene = scene;
    this.phys = physics;
    this.quality = quality;
    setSurfaceQuality(quality);   // canvas (low) vs PBR (medium/high) surfaces — src/surfaces.js
    this.M = mats || makeMaterials();
    this.batches = new Map();
    this.recs = [];          // World.B boxes (until flush)
    this.doorways = [];      // walk-through wall openings (World.wall)
    this.loot = [];          // { type, x, y, z, rot, model? }
    this.extracts = [];      // { name, x, z, r }
    this.playerSpawns = [];  // { x, z, yaw }
    this.botSpawns = [];     // { x, z, kind }
    this.pois = [];          // patrol points {x,z}
    this.objects = new THREE.Group();
    scene.add(this.objects);
    this.rnd = mulberry32(seed);

    this.buildEnvironment();
    if (MAP_BUILDERS[this.mapId]) MAP_BUILDERS[this.mapId][0](this);
    else this.buildLayout();
    addCover(this);   // jersey barriers, sandbags, wrecks... (src/cover.js)
    if (globalThis.__gzDiag) globalThis.__gzDoorDiag = this.doorBlockers().map(({ r, d }) => ({ box: [r.x0, r.y0, r.z0, r.x1, r.y1, r.z1].map((v) => +v.toFixed(2)), vis: !!r.bt || !!r.loot, col: !!r.pb || !!r.loot, door: [d.axis, +d.fixed.toFixed(2), +d.a.toFixed(2), +d.b.toFixed(2), +d.y0.toFixed(2)], stk: r.stk }));
    this.flush();
    this.indoorLights = new IndoorLights(this);   // ceiling lamps in roofed rooms + a light pool near the camera
    this.sceneObjs = scene.children.filter((o) => !before.has(o));
  }

  /** Renderer hook (anisotropy, texture pre-upload, shader pre-warm) for the PBR surfaces. */
  initSurfaces(renderer) { initSurfaces(renderer, this.scene); }
  /** Graphics quality changed in the settings: low = canvas textures, medium/high = PBR. */
  applyQuality(q) { this.quality = q; setSurfaceQuality(q); }

  /** Remove this world's meshes/lights from the scene (map switch). Physics is cleared by the caller. */
  dispose() {
    this.disposed = true; this.wx?.dispose?.(globalThis.game);   // map with its own light model (src/maps/space-env.js)
    for (const o of this.sceneObjs || []) {
      this.scene.remove(o);
      o.traverse?.((m) => m.geometry?.dispose());
    }
    this.sun?.shadow?.map?.dispose();
    this.sceneObjs = [];
  }

  // --- low level ---
  batch(mat, x, z) {
    const key = mat + ':' + Math.floor((x + 200) / 64) + ':' + Math.floor((z + 200) / 64);
    let b = this.batches.get(key);
    if (!b) { b = { mat, batch: new Batch() }; this.batches.set(key, b); }
    return b.batch;
  }

  B(x0, y0, z0, x1, y1, z1, mat = 'concrete', o = {}) {
    if (mat === 'asphalt' && o.collide === false && y1 - y0 < 0.2) (this.paved ||= []).push([x0, z0, x1, z1]);   // what a round digs out of the ground there (src/effects.js)
    if (o.collide === false && o.visible !== false && Math.abs(y1 - y0) < 0.1 && Math.abs(x1 - x0) > 0.3 && Math.abs(z1 - z0) > 0.3) (this.sheets ||= []).push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), Math.min(y0, y1), Math.max(y0, y1)]);
    const col = o.color ? (Array.isArray(o.color) ? o.color : hexc(o.color)) : WHITE;
    let bt = null, start = 0;
    if (o.visible !== false) { bt = this.batch(mat, (x0 + x1) / 2, (z0 + z1) / 2); start = bt.p.length; bt.box(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), col, o.uvs ?? 0.25); }
    const pb = o.collide !== false ? this.phys.addBox(x0, y0, z0, x1, y1, z1, o.surface || MAT_SURFACE[mat] || 'concrete', o) : null;
    // every box is remembered (until flush) so clearDoorways() can take a prop back out of a doorway
    this.recs.push({ bt, start, pb, x0: Math.min(x0, x1), y0: Math.min(y0, y1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1: Math.max(y0, y1), z1: Math.max(z0, z1), tag: this._tag || (o.keep ? 'keep' : null), stk: globalThis.__gzDiag ? new Error().stack.split('\n').slice(2, 5).join(' | ') : null });
    return pb;
  }
  /** Height one sees at (x, z) where one walks at height y: roads, gravel and paint are thin sheets without collision lying on the ground. */
  skin(x, z, y) {
    if (!this.sheets) return this.mounds ? this.mound(x, z, y) ?? y : y; if (!this._skin || this._skinN !== this.sheets.length) { this._skin = new Map(); this._skinN = this.sheets.length; for (const s of this.sheets) for (let i = Math.floor(s[0] / 8); i <= Math.floor(s[2] / 8); i++) for (let j = Math.floor(s[1] / 8); j <= Math.floor(s[3] / 8); j++) { const k = i * 4096 + j; if (!this._skin.has(k)) this._skin.set(k, []); this._skin.get(k).push(s); } }
    let r = y; for (const s of this._skin.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8)) || []) if (x > s[0] && x < s[2] && z > s[1] && z < s[3] && s[4] < y + 0.05 && s[5] > r && s[5] < y + 0.12) r = s[5]; const m = this.mounds ? this.mound(x, z, y) : null; return m != null && m > r ? m : r;
  }
  C(cx, y0, cz, w, h, d, mat, o) { return this.B(cx - w / 2, y0, cz - d / 2, cx + w / 2, y0 + h, cz + d / 2, mat, o); }
  /** Top of the snow mound at (x, z), or null: mounds are soft heaps without collision ([x, y, z, half width, height, half depth, cos, sin] in this.mounds). */
  mound(x, z, y) {
    const M = this.mounds; if (!M) return null; if (!this._mnd || this._mndN !== M.length) { this._mnd = new Map(); this._mndN = M.length; for (const m of M) { const r = Math.max(m[3], m[5]); for (let i = Math.floor((m[0] - r) / 8); i <= Math.floor((m[0] + r) / 8); i++) for (let j = Math.floor((m[2] - r) / 8); j <= Math.floor((m[2] + r) / 8); j++) { const k = i * 4096 + j; if (!this._mnd.has(k)) this._mnd.set(k, []); this._mnd.get(k).push(m); } } }
    let r = null; for (const m of this._mnd.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8)) || []) { const a = x - m[0], b = z - m[2], u = (a * m[6] - b * m[7]) / m[3], v = (a * m[7] + b * m[6]) / m[5], q = u * u + v * v; if (q < 0.92 && Math.abs(m[1] - y) < 0.6) { const h = m[1] + m[4] * Math.sqrt(1 - q); if (h > y - 0.01 && (r == null || h > r)) r = h; } } return r;
  }

  /** Wall along an axis with rectangular openings. axis 'x': runs along x at z in [fixed-t/2, fixed+t/2]. */
  wall(axis, fixed, a0, a1, y0, h, t, mat, openings = [], o = {}) {
    const ops = openings.map((p) => ({ a: p.at - p.w / 2, b: p.at + p.w / 2, y0: y0 + (p.y0 ?? 0), y1: y0 + (p.y1 ?? 2.2) })).sort((p, q) => p.a - q.a);
    for (const p of ops) if (p.y0 - y0 > 0.3 && o.visible !== false) (this.windows ||= []).push({ axis, fixed, a: p.a, b: p.b, y0: p.y0, y1: p.y1 });   // lit windows at night (src/weather.js)
    for (const p of ops) if (p.y0 - y0 <= 0.3 && p.y1 - p.y0 >= 1.7 && p.b - p.a >= 0.7 && p.b - p.a <= 5 && o.collide !== false) (this.doorways ||= []).push({ axis, fixed, a: p.a, b: p.b, y0: p.y0, y1: p.y1, t });   // walk-through openings (clearDoorways)
    const prevTag = this._tag; this._tag = 'wall';
    const seg = (s0, s1, sy0, sy1) => {
      if (s1 - s0 < 0.01 || sy1 - sy0 < 0.01) return;
      if (axis === 'x') this.B(s0, sy0, fixed - t / 2, s1, sy1, fixed + t / 2, mat, o);
      else this.B(fixed - t / 2, sy0, s0, fixed + t / 2, sy1, s1, mat, o);
    };
    let cur = a0;
    for (const p of ops) {
      seg(cur, p.a, y0, y0 + h);
      seg(p.a, p.b, y0, p.y0);          // below opening (window sill)
      seg(p.a, p.b, p.y1, y0 + h);      // above (lintel)
      cur = p.b;
    }
    seg(cur, a1, y0, y0 + h);
    this._tag = prevTag;
  }

  /** Rectangular room/building shell. ops: {n,s,e,w}: arrays of {at (world coord along wall), w, y0, y1} */
  shell(x0, z0, x1, z1, y0, h, { t = 0.3, mat = 'concrete', ops = {}, roof = true, floor = true, roofMat, floorMat = 'floor', roofT = 0.3 } = {}) {
    this.wall('x', z0, x0 - t / 2, x1 + t / 2, y0, h, t, mat, ops.n || []);   // span the corners (no see-through slits)
    this.wall('x', z1, x0 - t / 2, x1 + t / 2, y0, h, t, mat, ops.s || []);
    this.wall('z', x0, z0 + t / 2, z1 - t / 2, y0, h, t, mat, ops.w || []);
    this.wall('z', x1, z0 + t / 2, z1 - t / 2, y0, h, t, mat, ops.e || []);
    if (floor) this.B(x0, y0 - 0.02, z0, x1, y0 + 0.04, z1, floorMat, { collide: y0 > 0.1 });
    if (roof) this.B(x0 - 0.3, y0 + h, z0 - 0.3, x1 + 0.3, y0 + h + roofT, z1 + 0.3, roofMat || mat);
    if (roof && mat !== 'tarp') (this.rooms ||= []).push({ x0, z0, x1, z1, y0, h });   // ceiling lamps (indoor-lights.js)
  }

  /** Stairs climbing in +dir. dir: 'n','s','e','w'. Starts at (x,z) bottom, width w, total rise. */
  stairs(x, z, dir, w, rise, y0 = 0, mat = 'concrete') {
    const steps = Math.ceil(rise / 0.24), sr = rise / steps, run = 0.32;
    const prevTag = this._tag; this._tag = 'stairs';
    for (let i = 0; i < steps; i++) {
      const top = y0 + (i + 1) * sr;
      const d0 = i * run, d1 = (i + 1) * run;
      if (dir === 'n') this.B(x - w / 2, y0, z - d1, x + w / 2, top, z - d0, mat);
      if (dir === 's') this.B(x - w / 2, y0, z + d0, x + w / 2, top, z + d1, mat);
      if (dir === 'e') this.B(x + d0, y0, z - w / 2, x + d1, top, z + w / 2, mat);
      if (dir === 'w') this.B(x - d1, y0, z - w / 2, x - d0, top, z + w / 2, mat);
    }
    this._tag = prevTag;
    return steps * run;
  }

  lootAt(type, x, y, z, rot = 0) { this.loot.push({ type, x, y, z, rot, stk: globalThis.__gzDiag ? new Error().stack.split('\n').slice(2, 4).join(' | ') : undefined }); }

  // ---------------- environment ----------------
  buildEnvironment() {
    const scene = this.scene;
    scene.background = new THREE.Color('#8d969c');
    scene.fog = new THREE.FogExp2('#8a9399', 0.0072);
    // sky dome
    const skyGeo = new THREE.SphereGeometry(900, 32, 16);
    const sky = new THREE.Mesh(skyGeo, new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uTop: { value: new THREE.Color('#5f6b75') }, uHorizon: { value: new THREE.Color('#9aa3a8') }, uSun: { value: new THREE.Vector3(0.5, 0.25, -0.8).normalize() }, uTime: { value: 0 } },
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uTop, uHorizon, uSun; uniform float uTime; varying vec3 vD;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        float fbm(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<5;i++){ s+=a*n(p); p*=2.1; a*=0.5;} return s; }
        void main(){
          float y = max(vD.y, 0.0);
          vec3 col = mix(uHorizon, uTop, pow(y, 0.6));
          vec2 uv = vD.xz / (vD.y + 0.15) * 1.6 + vec2(uTime*0.004, uTime*0.002);
          float c = fbm(uv);
          col = mix(col, col*0.78, smoothstep(0.45, 0.8, c) * smoothstep(0.0, 0.2, y));
          float s = max(dot(vD, uSun), 0.0);
          col += vec3(1.0,0.85,0.6) * (pow(s, 24.0)*0.35 + pow(s, 4.0)*0.08);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    sky.renderOrder = -10;
    this.sky = sky;
    scene.add(sky);

    // lights
    const hemi = new THREE.HemisphereLight('#b9c4cc', '#4a4640', 1.25);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight('#ffe4c4', 1.9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(this.quality.shadow, this.quality.shadow);
    const s = 45;
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 220 });
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
    scene.add(sun, sun.target);
    this.sun = sun;
    this.sunDir = new THREE.Vector3(0.5, 0.55, -0.7).normalize();
    if (this.mapId !== 'outskirts') return;   // other maps build their own ground (src/maps/*.js)

    // ground
    const G = 460, seg = 230;
    const geo = new THREE.PlaneGeometry(G, G, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const col = new Float32Array(pos.count * 3);
    const cA = new THREE.Color('#6d6a58'), cB = new THREE.Color('#5a6141'), cC = new THREE.Color('#7a7466');
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const outside = Math.max(Math.abs(x), Math.abs(z)) > HALF + 2;
      if (outside) pos.setY(i, Math.max(0, (Math.max(Math.abs(x), Math.abs(z)) - HALF - 2) * 0.25 + noise(x * 0.03, z * 0.03) * 3));
      else pos.setY(i, terrainH(x, z));
      const n1 = noise(x * 0.02, z * 0.02) * 0.5 + 0.5, n2 = noise(x * 0.11 + 30, z * 0.11) * 0.5 + 0.5;
      c.copy(cA).lerp(cB, n1 * (outside ? 1 : 0.7)).lerp(cC, n2 * 0.3);
      if (!outside) {
        const th = terrainH(x, z);
        if (th > 0.3) c.lerp(cB, Math.min(0.6, th * 0.15));                       // grassier hills
        else if (th < -0.3) c.lerp(new THREE.Color('#4a4436'), Math.min(0.8, -th * 0.4)); // muddy creek bed
        groundTint(x, z, c);   // worn yards, gravel, dirt tracks (src/maps/outskirts.js)
        const n3 = noise(x * 0.055 + 9, z * 0.055) * 0.5 + 0.5; c.multiplyScalar(0.9 + n3 * 0.2);   // broad patches (must stay well below the vertex spacing's Nyquist limit)
      }
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    setSurfaceRepeat(this.M.ground.map, G / 8, G / 8);
    const ground = new THREE.Mesh(geo, this.M.ground);
    ground.receiveShadow = true;
    scene.add(ground);
  }

  // ---------------- layout ----------------
  /** 旧第七物流区画: the whole layout lives in src/maps/outskirts.js. */
  buildLayout() { buildOutskirts(this); }

  container(x, z, along, len, color, y0 = 0, open = false) {
    const W = 2.44, H = 2.6;
    const col = hexc(color);
    if (!open) {
      if (along === 'x') this.B(x - len / 2, y0, z - W / 2, x + len / 2, y0 + H, z + W / 2, 'container', { color: col, uvs: 0.4 });
      else this.B(x - W / 2, y0, z - len / 2, x + W / 2, y0 + H, z + len / 2, 'container', { color: col, uvs: 0.4 });
      return;
    }
    // open container (door end at +along)
    const t = 0.06;
    if (along === 'x') {
      this.B(x - len / 2, y0, z - W / 2, x + len / 2, y0 + t, z + W / 2, 'container', { color: col });
      this.B(x - len / 2, y0 + H - t, z - W / 2, x + len / 2, y0 + H, z + W / 2, 'container', { color: col });
      this.B(x - len / 2, y0, z - W / 2, x + len / 2, y0 + H, z - W / 2 + t, 'container', { color: col });
      this.B(x - len / 2, y0, z + W / 2 - t, x + len / 2, y0 + H, z + W / 2, 'container', { color: col });
      this.B(x - len / 2, y0, z - W / 2, x - len / 2 + t, y0 + H, z + W / 2, 'container', { color: col });
      // open door leaf
      this.B(x + len / 2, y0, z + W / 2, x + len / 2 + 0.05, y0 + H, z + W / 2 + 1.2, 'container', { color: col });
    } else {
      this.B(x - W / 2, y0, z - len / 2, x + W / 2, y0 + t, z + len / 2, 'container', { color: col });
      this.B(x - W / 2, y0 + H - t, z - len / 2, x + W / 2, y0 + H, z + len / 2, 'container', { color: col });
      this.B(x - W / 2, y0, z - len / 2, x - W / 2 + t, y0 + H, z + len / 2, 'container', { color: col });
      this.B(x + W / 2 - t, y0, z - len / 2, x + W / 2, y0 + H, z + len / 2, 'container', { color: col });
      this.B(x - W / 2, y0, z - len / 2, x + W / 2, y0 + H, z - len / 2 + t, 'container', { color: col });
      this.B(x + W / 2, y0, z + len / 2, x + W / 2 + 1.2, y0 + H, z + len / 2 + 0.05, 'container', { color: col });
    }
  }

  vehicle(x, z, rot, kind) {
    // vehicles are built from axis-aligned boxes in a local frame rotated by 90° steps (rot snapped for collision)
    const R = this.rnd;
    const q = Math.round(rot / (Math.PI / 2)) & 3;
    const tr = (lx, lz) => { const c = [[lx, lz], [-lz, lx], [-lx, -lz], [lz, -lx]][q]; return [x + c[0], z + c[1]]; };
    const part = (lx0, y0, lz0, lx1, y1, lz1, mat, o) => {
      const [ax, az] = tr(lx0, lz0), [bx, bz] = tr(lx1, lz1);
      this.B(ax, y0, az, bx, y1, bz, mat, o);
    };
    const colors = ['#5a6a5a', '#6a5a4a', '#3a4a5a', '#7a7a72', '#5a2a2a', '#2f3a2f'];
    const col = colors[Math.floor(R() * colors.length)];
    if (kind === 'car') {
      part(-0.9, 0.3, -2.2, 0.9, 1.0, 2.2, 'paint', { color: col });
      part(-0.85, 1.0, -1.0, 0.85, 1.5, 1.1, 'paint', { color: '#2a2e30' });
      for (const [wx, wz] of [[-0.95, -1.4], [0.95, -1.4], [-0.95, 1.4], [0.95, 1.4]]) part(wx - 0.12, 0, wz - 0.33, wx + 0.12, 0.66, wz + 0.33, 'paint', { color: '#1a1a1a', collide: false });
    } else if (kind === 'van') {
      part(-1.0, 0.35, -2.6, 1.0, 2.3, 2.6, 'paint', { color: '#c8c8c0' });
      part(-0.95, 1.5, 2.6, 0.95, 2.1, 2.62, 'paint', { color: '#2a2e30', collide: false });
    } else if (kind === 'truck') {
      part(-1.2, 0.5, 1.5, 1.2, 3.0, 4.2, 'paint', { color: '#4a5a3a' });
      part(-1.25, 1.0, -4.5, 1.25, 1.3, 1.4, 'rust');
      part(-1.25, 1.3, -4.5, 1.25, 3.4, 1.4, 'tarp');
      for (const wz of [-3.5, -1.5, 2.8]) for (const wx of [-1.2, 1.2]) part(wx - 0.18, 0, wz - 0.5, wx + 0.18, 1.0, wz + 0.5, 'paint', { color: '#1a1a1a', collide: false });
    } else if (kind === 'apc') {
      part(-1.4, 0.4, -3.5, 1.4, 2.2, 3.5, 'paint', { color: '#3e4a34' });
      part(-0.8, 2.2, -1.0, 0.8, 2.8, 0.8, 'paint', { color: '#3e4a34' });
      part(-0.08, 2.4, 0.8, 0.08, 2.55, 3.2, 'paint', { color: '#222', collide: false });
    } else if (kind === 'forklift') {
      part(-0.6, 0.2, -1.2, 0.6, 1.2, 1.0, 'paint', { color: '#d0a020' });
      part(-0.5, 1.2, -1.0, 0.5, 2.2, 0.2, 'paint', { color: '#222', collide: false });
      part(-0.5, 0, 1.0, 0.5, 2.6, 1.1, 'paint', { color: '#333' });
    }
  }

  /** World.B boxes standing in the walking lane right in front of / behind a doorway (props, not walls/stairs/floors). */
  doorBlockers(D = 2.0) {
    const out = [];
    for (const d of this.doorways) {
      const h = d.t / 2 + D, a0 = d.a + 0.15, a1 = d.b - 0.15, y0 = d.y0 + 0.3, y1 = d.y0 + 1.8;
      const Z = d.axis === 'x' ? [a0, d.fixed - h, a1, d.fixed + h] : [d.fixed - h, a0, d.fixed + h, a1];
      for (const r of this.recs) {
        if (r.dead || r.tag || r.y1 <= y0 || r.y0 >= y1) continue;
        if (r.x1 <= Z[0] || r.x0 >= Z[2] || r.z1 <= Z[1] || r.z0 >= Z[3]) continue;
        out.push({ r, d });
      }
      for (const l of this.loot) {
        const y = l.y ?? 0;
        if (y + 0.5 <= y0 || y >= y1) continue;
        if (l.x + 0.4 <= Z[0] || l.x - 0.4 >= Z[2] || l.z + 0.4 <= Z[1] || l.z - 0.4 >= Z[3]) continue;
        out.push({ r: { loot: l, x0: l.x, y0: y, z0: l.z, x1: l.x, y1: y, z1: l.z, stk: 'LOOT ' + l.type + ' ' + l.stk }, d });
      }
    }
    return out;
  }

  flush() {
    for (const { mat, batch } of this.batches.values()) {
      if (!batch.p.length) continue;
      const mesh = new THREE.Mesh(batch.build(), this.M[mat]);
      mesh.castShadow = mat !== 'asphalt' && mat !== 'paint' ? true : true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }
    this.batches.clear();
    this.recs = [];
  }

  update(dt, t, focus) {
    this.sky.material.uniforms.uTime.value = t;
    this.sky.position.copy(focus);
    const sl = this.sun;
    sl.target.position.copy(focus);
    sl.position.copy(focus).addScaledVector(this.sunDir, 100);
    if (this.beacon) this.beacon.material.opacity = (Math.sin(t * 3) > 0.3) ? 1 : 0.15;
    this.rt?.update(dt);   // map runtime (facility: power, shutter, heli)
    this.indoorLights?.update(dt, focus);
  }
}
