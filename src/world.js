import { around } from './around.js';
import * as THREE from 'three';
import { IndoorLights } from './indoor-lights.js';
import { createNoise2D, mulberry32 } from './noise.js';
import { modelBoxes } from './model-boxes.js';
import { terrainH, onTerrain, HILLS, RAVINE, WATER_Y, setTerrainProfile } from './terrain.js';
import { buildFacility, facilityHeight } from './maps/facility.js';   // second map (src/maps/facility.js)
import { buildMetro, metroHeight } from './maps/metro.js';   // third map (src/maps/metro.js)
import { buildHarbor, harborHeight } from './maps/harbor.js';   // fourth map (src/maps/harbor.js)
import { buildDam, damHeight } from './maps/dam.js';   // fifth map (src/maps/dam.js)
import { IndoorLights as DamLights } from './maps/dam-lights.js';
import { buildLaunch, launchHeight } from './maps/launch.js';   // 天ノ岬射場 (src/maps/launch.js)
import { buildSpace, spaceHeight } from './maps/space.js';   // 宇宙基地 (src/maps/space.js)
import { buildRange, rangeHeight } from './range.js';   // hideout shooting range (src/range.js)
import { buildOutskirts, groundTint } from './maps/outskirts.js';   // first map (src/maps/outskirts.js)
const MAP_BUILDERS = { facility: [buildFacility, facilityHeight], metro: [buildMetro, metroHeight], harbor: [buildHarbor, harborHeight], dam: [buildDam, damHeight], space: [buildSpace, spaceHeight], launch: [buildLaunch, launchHeight], range: [buildRange, rangeHeight] };
import { canvasTexture, clamp, glowTexture } from './utils.js';
import { styleOf } from './maps/interior.js';
import { addCover } from './cover.js';   // cover props pass (遮蔽物)
import { notices } from './maps/notices.js';
import { toWall } from './maps/to-wall.js';
import { hangJackets } from './maps/hang.js';
import { addTrims } from './maps/trim.js';   // window sashes, jambs, plinths, coping, interior finish
import { floorOf } from './maps/interior.js';   // room styles
import { Traces } from './maps/traces.js';   // photo decals
import { buildAsh } from './ash.js';
import { blanketH } from './maps/blanket.js';
import { driftH } from './maps/drifts.js';
import { Damp } from './maps/damp.js';
import { FX as SFX } from './surface-fx.js';
import { yardMarks } from './maps/yardwork.js';
import { addContact } from './maps/contact.js';   // soft shadows where things touch the floor
import { PropBatch, propGen, propBox } from './prop-models.js';   // Blender props: World.model()
import { GrassField, grassWanted } from './grass-field.js';
import { weatherSurface } from './surface-fx.js';   // tone, streaks, foot dirt, puddles
import { registerSurface, setSurfaceQuality, setSurfaceRepeat, initSurfaces, composeSandbag } from './surfaces.js';   // PBR texture sets (public/textures)

export const HALF = 165;
const noise = createNoise2D(71);
/** Height of the hills round 旧第七物流区画, outside the wall (the ground mesh ends 230 m out). */
export const hillH = (x, z) => Math.max(0, (Math.max(Math.abs(x), Math.abs(z)) - HALF - 2) * 0.25 + noise(x * 0.03, z * 0.03) * 3);

// ---------------- procedural textures ----------------
function noiseTex(seed, base, opts = {}) {
  const vn = (x, y, p, o) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), h = (a, b) => { const s = Math.sin(((a % p) + p) % p * 127.1 + ((b % p) + p) % p * 311.7 + seed * 74.7 + o * 19.3) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; }; return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };      // on a lattice that closes at the edges (a plane folded into the picture gave every wall the same mirrored swirl)
  const { size = 256, contrast = 0.35, speck = 20, lines = null, repeat = 1 } = opts;
  return canvasTexture(size, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0, amp = 0.5, p = 3;
      for (let o = 0; o < 5; o++) { s += amp * vn(x / w * p, y / h * p, p, o); p *= 2; amp *= 0.56; }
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
  M.brick = new THREE.MeshStandardMaterial({ map: noiseTex(3, [124, 84, 68], { size: 512, contrast: 0.22, lines: (x, y, w, h) => { const n = 48, m = 16, row = Math.floor(y / h * n), q = x / w * m + (row % 2) * 0.5, col = Math.floor(q) % m, s = Math.sin(row * 41.3 + col * 17.7) * 4375.5; return (y / h * n) % 1 < 0.16 || q % 1 < 0.045 ? 1.18 : 0.72 + 0.44 * (s - Math.floor(s)); } }), roughness: 0.9 });      // 4 m of wall: 48 courses of 16 bricks
  M.metal = new THREE.MeshStandardMaterial({ map: noiseTex(4, [120, 126, 128], { contrast: 0.18, lines: (x, y, w) => 0.82 + 0.18 * Math.abs(Math.sin((x / w) * Math.PI * 12)), post: (c, w, h) => { for (let i = 0; i < 14; i++) { c.fillStyle = `rgba(110,60,30,${Math.random() * 0.25})`; c.fillRect(Math.random() * w, Math.random() * h, 4 + Math.random() * 30, 4 + Math.random() * 60); } } }), roughness: 0.65, metalness: 0.45 });
  M.container = new THREE.MeshStandardMaterial({ vertexColors: true, map: noiseTex(5, [220, 220, 220], { contrast: 0.12, lines: (x, y, w) => 0.78 + 0.22 * Math.abs(Math.sin((x / w) * Math.PI * 10)), post: (c, w, h) => { for (let i = 0; i < 18; i++) { c.fillStyle = `rgba(90,50,20,${Math.random() * 0.35})`; c.fillRect(Math.random() * w, Math.random() * h, 3 + Math.random() * 18, 3 + Math.random() * 40); } } }), roughness: 0.7, metalness: 0.3 });
  M.paint = new THREE.MeshStandardMaterial({ vertexColors: true, map: noiseTex(6, [230, 230, 230], { contrast: 0.1 }), roughness: 0.6, metalness: 0.25 });
  M.wood = new THREE.MeshStandardMaterial({ map: noiseTex(7, [138, 106, 70], { contrast: 0.2, lines: (x, y, w, h) => (y % (h / 4) < 3 ? 0.55 : 1) * (0.9 + 0.1 * Math.sin(x * 0.2 + y * 0.03)) }), roughness: 0.9 });
  M.asphalt = new THREE.MeshStandardMaterial({ map: noiseTex(8, [70, 70, 72], { contrast: 0.3, speck: 50 }), roughness: 0.95 });
  M.sandbag = new THREE.MeshStandardMaterial({ map: noiseTex(9, [140, 126, 96], { contrast: 0.25, lines: (x, y, w, h) => (y % (h / 6) < 4 ? 0.65 : 1) }), roughness: 1 });
  M.tarp = new THREE.MeshStandardMaterial({ map: noiseTex(10, [84, 92, 64], { contrast: 0.2 }), roughness: 1, side: THREE.DoubleSide });
  M.slab = new THREE.MeshStandardMaterial({ map: noiseTex(13, [112, 112, 110], { contrast: 0.14 }), roughness: 0.8 });   // power-floated concrete of the warehouses
  M.floor = new THREE.MeshStandardMaterial({ map: noiseTex(11, [118, 112, 104], { contrast: 0.2, lines: (x, y, w, h) => ((x % (w / 4) < 2 || y % (h / 4) < 2) ? 0.7 : 1) }), roughness: 0.85 });
  M.rust = new THREE.MeshStandardMaterial({ map: noiseTex(12, [110, 70, 46], { contrast: 0.35 }), roughness: 0.8, metalness: 0.4 });
  M.ground = new THREE.MeshStandardMaterial({ vertexColors: true, map: noiseTex(13, [200, 200, 200], { contrast: 0.35, speck: 60, size: 512 }), roughness: 1 });
  // room finishes (src/maps/trim.js, room styles of the maps)
  const fin = (k, seed, base, o) => { M[k] = new THREE.MeshStandardMaterial({ vertexColors: true, map: noiseTex(seed, base, { contrast: 0.12 }), roughness: 0.8, ...o }); };
  fin('vinyl', 14, [214, 212, 206], { roughness: 0.62 }); fin('vinylcheck', 15, [214, 212, 206], { roughness: 0.55 }); fin('carpet', 16, [190, 190, 190], { roughness: 1 }); fin('ceil', 17, [226, 226, 222], { roughness: 1 }); fin('webs', 21, [214, 212, 206], { roughness: 0.5 });
  fin('board', 18, [150, 118, 84]); fin('wbrick', 19, [206, 204, 196]); fin('wtile', 20, [220, 222, 220], { roughness: 0.45 });
  fin('quarry', 22, [214, 212, 206], { roughness: 0.42 });      // 15 cm clay tiles of kitchens and taverns
  registerWorldSurfaces(M);
  for (const [k, n] of [['vinyl', 'vinyl'], ['vinylcheck', 'check'], ['webs', 'webs'], ['carpet', 'carpet'], ['ceil', 'ceil'], ['quarry', 'quarry'], ['board', 'board'], ['wbrick', 'wbrick'], ['wtile', 'wtile'], ['concrete', 'conc'], ['concreteDark', 'concd'], ['brick', 'brick'], ['metal', 'siding'], ['container', 'sheet'], ['rust', 'sheet'], ['paint', 'paint'], ['asphalt', 'asphalt'], ['floor', 'floor'], ['slab', 'slab'], ['ground', 'ground']]) weatherSurface(M[k], n);
  return M;
}

/** Medium/high quality: swap the canvas textures above for real PBR sets (src/surfaces.js). Low keeps them. */
function registerWorldSurfaces(M) {
  const R = registerSurface;
  R(M.concrete, 'concrete', { tint: 1.3 });
  R(M.concreteDark, 'concrete_dark', { tint: [1.3, 1.4, 1.65] });   // neutralise the brown stain a little
  R(M.brick, 'brick', { tint: [1.52, 2.20, 2.75] });   // weathered: less orange than the photo
  R(M.metal, 'metal', { tint: 2.0, metal: 0.3 });
  R(M.container, 'container', { tint: 1.0 });
  R(M.paint, 'paint', { tint: 1.0, normal: 0.6 });
  R(M.wood, 'wood', { tint: 1.6 });
  R(M.asphalt, 'asphalt', { uvm: 6, tint: 0.75 });            // roads use uvs 0.12, metro ground x/6
  R(M.sandbag, 'sandbag', { compose: composeSandbag, detail: 6, tint: 0.7 });   // courses use uvs 0.6 (1.67 m per tile)
  R(M.tarp, 'tarp', { tint: [1.25, 1.6, 1.0] });
  R(M.floor, 'floor', { tint: 2.6 });
  R(M.slab, 'slab', { tint: [1.16, 1.12, 1.06] });
  R(M.vinyl, 'paint', { normal: 0.35 }); R(M.quarry, 'paint', { normal: 0.5 }); R(M.vinylcheck, 'paint', { normal: 0.35 }); R(M.webs, 'paint', { normal: 0.2 }); R(M.carpet, 'tarp', { tint: 1.0 }); R(M.ceil, 'ceiling', { tint: 0.95 });
  R(M.board, 'wood', { tint: 1.0, normal: 0.6 }); R(M.wbrick, 'brick', { tint: 1.0 }); R(M.wtile, 'wall_tile', { tint: 1.0 });
  R(M.rust, 'rust', { tint: 1.2 });
  R(M.ground, 'ground', { uvm: 8 });                         // base repeat = 8 m per tile (see buildEnvironment)
}

const MAT_SURFACE = { concrete: 'concrete', concreteDark: 'concrete', brick: 'concrete', metal: 'metal', container: 'metal', paint: 'metal', wood: 'wood', asphalt: 'concrete', sandbag: 'dirt', tarp: 'wood', floor: 'concrete', slab: 'concrete', vinyl: 'concrete', vinylcheck: 'concrete', webs: 'concrete', carpet: 'concrete', rust: 'metal', ln_hull: 'metal', ln_deck: 'metal', ln_corr: 'metal', dm_steel: 'metal', dm_siding: 'wood', dm_cedar: 'wood', dm_plank: 'wood', dm_tatami: 'wood' };

// ---------------- geometry batching ----------------
class Batch {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  // axis aligned box with world-scale UVs
  box(x0, y0, z0, x1, y1, z1, col, uvs = 0.25, grain = false) {   // grain: timber — on narrow faces the boards of the photo run along the piece, not across it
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
      const idx = [0, 1, 2, 0, 2, 3], a = uvf(q[0]), b = uvf(q[2]), du = Math.abs(b[0] - a[0]), turn = grain && du < 0.6 && Math.abs(b[1] - a[1]) > 2.2 * du;
      for (const k of idx) {
        const v = q[k];
        P.push(v[0], v[1], v[2]); N.push(nx, ny, nz);
        const uv = uvf(v); U.push(uv[turn ? 1 : 0] * uvs, uv[turn ? 0 : 1] * uvs);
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
const HULL = { genset: 7, spool: 8 };   // models whose boxes are measured layer by layer (look → hull)
const MAP_PICS = new WeakSet();   // pictures that belong to a map: some maps keep their materials for the next visit, those are sent to the GPU again then (World.freePictures)
export class World {
  constructor(scene, physics, quality, seed = 1, mapId = 'outskirts', mats = null) {
    this.texFrom = new THREE.Texture().id;   // pictures made from here to the end of the constructor are this world's own (dispose)
    const before = new Set(scene.children);   // everything this world adds to the scene is removed again by dispose()
    this.mapId = MAP_BUILDERS[mapId] ? mapId : 'outskirts';
    this.ownLight = this.mapId === 'dam';      // brings its own light, lamps, weathering and models: the shared ones stay off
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
    this.props = new PropBatch(quality); this.props.w = this; if (this.ownLight) this.props.on = false; this.propBatches = [this.props]; this.propGen = propGen();   // Blender props (src/prop-models.js)
    this.traces = new Traces(this); if (this.ownLight) this.traces.on = false;

    this.buildEnvironment();
    if (MAP_BUILDERS[this.mapId]) MAP_BUILDERS[this.mapId][0](this);
    else this.buildLayout();
    addTrims(this);   // before the cover pass: it only looks at walls
    addCover(this);   // jersey barriers, sandbags, wrecks... (src/cover.js)
    this.dressing?.();   // map: small things without colliders (src/maps/outskirts-story.js)
    this.furnish?.();   // wall pieces, desk tops, goods on shelves (src/maps/interior.js)
    toWall(this);   // lockers, shelves, vending machines: back against the wall (src/maps/to-wall.js)
    try { hangJackets(this); } catch (e) { console.error('[hang]', e); }   // jackets that can be searched hang on the walls (src/maps/hang.js)
    try { notices(this); } catch (e) { console.error('[notices]', e); }   // sheets pinned to the walls (src/maps/notices.js)
    if (!this.ownLight) yardMarks(this);   // wheel tracks, boot prints, painted bays (src/maps/yardwork.js)
    this._ghost = false; this.settle?.(); buildAsh(this); if (!this.ownLight) addContact(this, this.objects); this.traces.build(this.objects);
    if (globalThis.__gzDiag) globalThis.__gzDoorDiag = this.doorBlockers().map(({ r, d }) => ({ box: [r.x0, r.y0, r.z0, r.x1, r.y1, r.z1].map((v) => +v.toFixed(2)), vis: !!r.bt || !!r.loot, col: !!r.pb || !!r.loot, door: [d.axis, +d.fixed.toFixed(2), +d.a.toFixed(2), +d.b.toFixed(2), +d.y0.toFixed(2)], stk: r.stk }));
    this.seal();
    this.flush();
    this.indoorLights = new (this.ownLight ? DamLights : IndoorLights)(this);   // ceiling lamps in roofed rooms + a light pool near the camera (before the props are built: it hangs bay lamps)
    this.props.build(this.objects);
    if (grassWanted(quality) && (this.grassAt || this.tufts)) this.grass = new GrassField(this, { at: this.grassAt, tufts: this.tufts });   // src/grass-field.js
    SFX.uPudK.value = 1; this.dampRt = this.damp && this.props.on ? new Damp(this, this.damp) : null;   // water on the ground, mirrors, damp air (src/maps/damp.js)
    this.sceneObjs = scene.children.filter((o) => !before.has(o)); this.texTo = new THREE.Texture().id;
  }

  /** Renderer hook (anisotropy, texture pre-upload, shader pre-warm) for the PBR surfaces. */
  initSurfaces(renderer) { initSurfaces(renderer, this.scene); }
  /** Graphics quality changed in the settings: low = canvas textures, medium/high = PBR. */
  applyQuality(q) { this.quality = q; setSurfaceQuality(q); }

  /** Remove this world's meshes/lights from the scene (map switch). Physics is cleared by the caller. */
  dispose() {
    this.disposed = true; this.wx?.dispose?.(globalThis.game); this.rt?.dispose?.();   // map with its own light model (src/maps/space-env.js) · map runtime (src/maps/dam.js)
    const mats = new Set();
    for (const o of this.sceneObjs || []) {
      this.scene.remove(o);
      o.traverse?.((m) => { m.geometry?.dispose(); if (m.isInstancedMesh) m.dispose(); for (const x of Array.isArray(m.material) ? m.material : [m.material]) if (x) mats.add(x); });
    }
    this.freePictures(mats);
    this.probes?.dispose(); this.probes = null;      // mirrors of the rooms (src/maps/damp.js); space-env.js has dropped its own already
    this.sun?.shadow?.map?.dispose();
    this.sceneObjs = [];
    for (const b of this.propBatches) b.dispose();
  }

  /** 看板・掲示・刷り文字など、この区域を組み立てた時に作った絵を GPU から外す（外さないと区域を替えるたびに増え続ける）。
   *  共有の材質 (M) の絵と、組み立ての前からある絵（銃・装備・共有の面）には触らない。消すのは GPU 側の写しだけで、元の絵は残る: どこかでまだ使われていれば次に描く時に送り直される。描画先の絵 (render target) は中身が戻らないので外さない。 */
  freePictures(mats) {
    const keep = new Set(), own = new Set();
    const each = (m, f) => { for (const k in m) if (m[k]?.isTexture) f(m[k]); for (const k in m.uniforms) if (m.uniforms[k]?.value?.isTexture) f(m.uniforms[k].value); };
    for (const k in this.M) if (this.M[k]?.isMaterial) each(this.M[k], (t) => keep.add(t));
    for (const m of mats) each(m, (t) => { if (((t.id > this.texFrom && t.id < this.texTo) || MAP_PICS.has(t)) && !t.isRenderTargetTexture && !keep.has(t)) own.add(t); });
    for (const t of own) { MAP_PICS.add(t); t.dispose(); }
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
    if (o.visible !== false && !this._ghost) { bt = this.batch(mat, (x0 + x1) / 2, (z0 + z1) / 2); start = bt.p.length; bt.box(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), col, o.uvs ?? 0.25, mat === 'wood'); }
    if (mat === 'asphalt' || (mat === 'concrete' && o.collide === false && y1 - y0 < 0.12)) (this.slabs ||= []).push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), y1, mat]);   // no grass here (src/grass-field.js); see surfaceKind
    const pb = o.collide !== false ? this.phys.addBox(x0, y0, z0, x1, y1, z1, o.surface || MAT_SURFACE[mat] || 'concrete', o) : null;
    // every box is remembered (until flush) so clearDoorways() can take a prop back out of a doorway
    this.recs.push({ bt, start, pb, x0: Math.min(x0, x1), y0: Math.min(y0, y1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1: Math.max(y0, y1), z1: Math.max(z0, z1), tag: this._tag || (o.keep ? 'keep' : null), stk: globalThis.__gzDiag ? new Error().stack.split('\n').slice(2, 5).join(' | ') : null });
    return pb;
  }
  /** Height one sees at (x, z) where one walks at height y: roads, gravel and paint are thin sheets without collision lying on the ground. */
  skin(x, z, y) {
    if (!this.sheets) return this.mounds || this.blankets || this.driftH ? this.mound(x, z, y) ?? y : y; if (!this._skin || this._skinN !== this.sheets.length) { this._skin = new Map(); this._skinN = this.sheets.length; for (const s of this.sheets) for (let i = Math.floor(s[0] / 8); i <= Math.floor(s[2] / 8); i++) for (let j = Math.floor(s[1] / 8); j <= Math.floor(s[3] / 8); j++) { const k = i * 4096 + j; if (!this._skin.has(k)) this._skin.set(k, []); this._skin.get(k).push(s); } }
    let r = y; for (const s of this._skin.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8)) || []) if (x > s[0] && x < s[2] && z > s[1] && z < s[3] && s[4] < y + 0.05 && s[5] > r && s[5] < y + 0.12) r = s[5]; const m = this.mounds || this.blankets || this.driftH ? this.mound(x, z, y) : null; return m != null && m > r ? m : r;
  }
  /** What stops a round and a foot in a gable roof that is drawn as two slopes: flat layers about 15 cm high, each as wide as the roof is halfway up the layer (never more than a hand beyond the slope). */
  slope(x0, z0, x1, z1, y, rise, axis, surface = 'concrete', end = 0) {   // end: how far the tiles stick out over the gables (nothing solid there)
    if (axis === 'x') { x0 += end; x1 -= end; } else { z0 += end; z1 -= end; }
    const n = Math.max(2, Math.round(rise / 0.15)), X = axis === 'x', half = (X ? z1 - z0 : x1 - x0) / 2, m = X ? (z0 + z1) / 2 : (x0 + x1) / 2;
    for (let i = 0; i < n; i++) { const r = half * (1 - (i + 0.5) / n), a = y + rise * i / n, b = y + rise * (i + 1) / n; if (X) this.B(x0, a, m - r, x1, b, m + r, 'concrete', { visible: false, surface }); else this.B(m - r, a, z0, m + r, b, z1, 'concrete', { visible: false, surface }); }
  }
  /** Colliders finer than those the layout was made with: added when everything stands, so that nothing else moves. */
  late(f) { (this.later ||= []).push(f); }
  /** Boxes measured from the model that stands at (x, z), in place of L: n layers, each as wide as the shape there (rocks, heaps). */
  hull(name, x, z, L, n = 4, k = 0.84) {
    this.late(() => {
      const Q = new THREE.Box3(), it = this.props.items.find((i) => { if (i.model !== name) return false; const g = i.q.lods[0]; if (!g.boundingBox) g.computeBoundingBox(); Q.copy(g.boundingBox).applyMatrix4(i.m); return x > Q.min.x && x < Q.max.x && z > Q.min.z && z < Q.max.z && L[0].y0 < Q.max.y && L[0].y1 > Q.min.y; }); if (!it) return;
      const g = it.q.lods[0], A = g.attributes.position, I = g.index, P = [], v = new THREE.Vector3(); for (let i = 0; i < A.count; i++) { v.fromBufferAttribute(A, i).applyMatrix4(it.m); P.push([v.x, v.y, v.z]); }
      const N = I ? I.count : A.count, id = (i) => P[I ? I.getX(i) : i], y0 = Math.max(Math.min(...P.map((p) => p[1])), terrainH(x, z) - 0.3), y1 = Math.max(...P.map((p) => p[1])), h = (y1 - y0) / n, B = Array.from({ length: n }, () => [1e9, 1e9, -1e9, -1e9]);
      for (let i = 0; i < N; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const p = id(i + a), q = id(i + b); for (let l = 0; l < n; l++) { const y = y0 + (l + 0.5) * h; if ((p[1] - y) * (q[1] - y) > 0 || p[1] === q[1]) continue; const t = (y - p[1]) / (q[1] - p[1]), X = p[0] + (q[0] - p[0]) * t, Z = p[2] + (q[2] - p[2]) * t, e = B[l]; e[0] = Math.min(e[0], X); e[1] = Math.min(e[1], Z); e[2] = Math.max(e[2], X); e[3] = Math.max(e[3], Z); } }
      const o = { noNav: L[0].noNav, surface: L[0].surface }, mat = L[0].mat; this.phys.drop(L);
      B.forEach((e, l) => { if (e[2] < e[0]) return; const cx = (e[0] + e[2]) / 2, cz = (e[1] + e[3]) / 2, a = (e[2] - e[0]) / 2 * k, b = (e[3] - e[1]) / 2 * k; this.phys.addBox(cx - a, l ? y0 + l * h : y0 - 0.3, cz - b, cx + a, y0 + (l + 1) * h, cz + b, mat, o); });
    });
  }
  /** Collider of an upright cylinder (tanks, silos, chimneys): boxes with their corners a hand outside the shell. */
  disc(cx, cz, r, y0, h, surface = 'metal', o = {}) {
    const R = r + 0.06, k = Math.max(2, Math.min(16, Math.round(Math.sqrt(r) * 6.5)));
    for (let i = 0; i < k; i++) { const a = ((i + 0.5) / k) * Math.PI / 2; this.C(cx, y0, cz, 2 * R * Math.cos(a), h, 2 * R * Math.sin(a), 'concrete', { visible: false, surface, ...o }); }
  }
  /** The kits note every bar, post and pipe they draw (from a to b, half thickness r). seal(), when everything stands, gives those that no collider covers one of their own, so what looks solid is solid. */
  note(a, b, r, surface = 'metal') { if (!this._ghost && !this._free) (this.bars ||= []).push([a, b, r, surface]); }
  /** An open shelf: a body meets one block, a round only the boards and the goods (seal() measures the models standing in it). */
  shelfBlock(x0, y0, z0, x1, y1, z1, o = {}) { (this.shelves ||= []).push([x0, y0, z0, x1, y1, z1]); return this.B(x0, y0, z0, x1, y1, z1, 'wood', { ...o, visible: false, noBullet: true }); }
  /** Boards of a shelf model: [y0, y1] of every level that spans it. */
  boards(geo) {
    if (geo.userData.boards) return geo.userData.boards; const A = geo.attributes.position, I = geo.index, B = geo.boundingBox || (geo.computeBoundingBox(), geo.boundingBox), L = new Map(), out = [], N = I ? I.count : A.count, id = (i) => (I ? I.getX(i) : i);
    for (let i = 0; i < N; i += 3) { const [a, b, c] = [id(i), id(i + 1), id(i + 2)], y = A.getY(a); if (Math.abs(A.getY(b) - y) > 0.01 || Math.abs(A.getY(c) - y) > 0.01) continue; const k = Math.round(y * 50); L.set(k, (L.get(k) || 0) + Math.abs((A.getX(b) - A.getX(a)) * (A.getZ(c) - A.getZ(a)) - (A.getX(c) - A.getX(a)) * (A.getZ(b) - A.getZ(a))) / 2); }
    const F = (B.max.x - B.min.x) * (B.max.z - B.min.z);   // a level counts when its flat faces cover the footprint, not only the rims
    for (const k of [...L.keys()].sort((a, b) => a - b)) { if (L.get(k) < 0.5 * F) continue; const y = k / 50, q = out[out.length - 1]; if (q && y - q[1] < 0.07) q[1] = y; else out.push([y, y + 0.02]); }
    return (geo.userData.boards = out);
  }
  seal() {
    for (const f of this.later || []) f(); this.later = null;
    if (this.shelves && this.props.items.length) {
      const c = new THREE.Vector3(), Q = new THREE.Box3();
      for (const it of this.props.items) { const geo = it.q.lods[0], b = geo.boundingBox || (geo.computeBoundingBox(), geo.boundingBox); Q.copy(b).applyMatrix4(it.m); Q.getCenter(c);
        if (!this.shelves.some((s) => c.x > s[0] - 0.1 && c.x < s[3] + 0.1 && c.y > s[1] && c.y < s[4] + 0.6 && c.z > s[2] - 0.1 && c.z < s[5] + 0.1)) continue;
        if (/shelf|rack/.test(it.model)) { const sy = it.m.elements[5], ty = it.m.elements[13]; for (const [a, e] of this.boards(geo)) this.phys.addBox(Q.min.x, ty + a * sy, Q.min.z, Q.max.x, ty + e * sy, Q.max.z, 'metal', { noNav: true }); }
        else if (Q.max.y - Q.min.y > 0.1) this.phys.addBox(Q.min.x + 0.02, Q.min.y, Q.min.z + 0.02, Q.max.x - 0.02, Q.max.y - 0.02, Q.max.z - 0.02, 'wood', { noNav: true }); }
    }
    for (const [L, F] of this.refit || []) { this.phys.drop(L); const noNav = L.every((b) => b.noNav); for (const b of F) this.phys.addBox(...b, L[0].mat, { noNav }); } this.refit = null;
    const ph = this.phys, L = this.bars || [], tmp = [], has = (x, y, z) => { for (const b of ph.near(x, z, 0.02, tmp)) if (!b.noBullet && x > b.x0 - 0.03 && x < b.x1 + 0.03 && z > b.z0 - 0.03 && z < b.z1 + 0.03 && y > b.y0 - 0.03 && y < b.y1 + 0.03) return true; return false; }, add = [];
    for (const [a, b, r, surface] of L) {
      const D = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], A = D.map(Math.abs), len = Math.hypot(...D); if (len < 0.25 || Math.max(a[1], b[1]) + r < terrainH(a[0], a[2]) + 0.3) continue;
      const k = A[1] >= A[0] && A[1] >= A[2] ? 1 : A[0] >= A[2] ? 0 : 2, side = Math.max(...A.filter((_, i) => i !== k)), lat = Math.max(0.12, Math.min(0.35, r * 2)), n = Math.max(1, Math.ceil(side / lat), Math.ceil(len / 0.6)), e = Math.max(0.03, r * 0.9 - side / n / 4), at = (t) => a.map((v, i) => v + D[i] * t);
      let run = null; const put = () => { if (!run) return; const p = at(run[0] / n), q = at(run[1] / n); add.push([0, 1, 2].map((i) => Math.min(p[i], q[i]) - (i === k ? 0 : e)), [0, 1, 2].map((i) => Math.max(p[i], q[i]) + (i === k ? 0 : e)), surface); run = null; };
      for (let i = 0; i < n; i++) { if (has(...at((i + 0.5) / n))) { put(); continue; } if (run && side / n < 0.02) run[1] = i + 1; else { put(); run = [i, i + 1]; } }
      put();
    }
    for (let i = 0; i < add.length; i += 3) this.phys.addBox(...add[i], ...add[i + 1], add[i + 2], { noNav: true });
    if (globalThis.__gzDiag) console.log('[seal]', this.mapId, L.length, 'bars', add.length / 3, 'boxes');
    this.bars = null;
  }
  C(cx, y0, cz, w, h, d, mat, o) { return this.B(cx - w / 2, y0, cz - d / 2, cx + w / 2, y0 + h, cz + d / 2, mat, o); }
  /** Top of the snow mound at (x, z), or null: mounds are soft heaps without collision ([x, y, z, half width, height, half depth, cos, sin] in this.mounds). */
  mound(x, z, y) {
    const lies = this.blankets && y < 0.7 ? blanketH(this.blankets, x, z) : 0; if (lies) return y + lies; if (this.driftH && y < 0.7) { const d = driftH(this, x, z); if (d) return y + d * 0.8; }      // src/maps/blanket.js
    const M = this.mounds; if (!M) return null; if (!this._mnd || this._mndN !== M.length) { this._mnd = new Map(); this._mndN = M.length; for (const m of M) { const r = Math.max(m[3], m[5]); for (let i = Math.floor((m[0] - r) / 8); i <= Math.floor((m[0] + r) / 8); i++) for (let j = Math.floor((m[2] - r) / 8); j <= Math.floor((m[2] + r) / 8); j++) { const k = i * 4096 + j; if (!this._mnd.has(k)) this._mnd.set(k, []); this._mnd.get(k).push(m); } } }
    let r = null; for (const m of this._mnd.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8)) || []) { const a = x - m[0], b = z - m[2], u = (a * m[6] - b * m[7]) / m[3], v = (a * m[7] + b * m[6]) / m[5], q = u * u + v * v; if (q < 0.92 && Math.abs(m[1] - y) < 0.6) { const h = m[1] + m[4] * Math.sqrt(1 - q); if (h > y - 0.01 && (r == null || h > r)) r = h; } } return r;
  }

  /** Wall along an axis with rectangular openings. axis 'x': runs along x at z in [fixed-t/2, fixed+t/2]. */
  wall(axis, fixed, a0, a1, y0, h, t, mat, openings = [], o = {}) {
    const ops = openings.map((p) => ({ a: p.at - p.w / 2, b: p.at + p.w / 2, y0: y0 + (p.y0 ?? 0), y1: y0 + (p.y1 ?? 2.2), ...(p.door ? { door: true } : {}) })).sort((p, q) => p.a - q.a);
    for (const p of ops) if (p.y0 - y0 > 0.3 && !p.door && o.visible !== false) (this.windows ||= []).push({ axis, fixed, a: p.a, b: p.b, y0: p.y0, y1: p.y1 });   // lit windows at night (src/weather.js)
    for (const p of ops) if (p.y0 - y0 <= 0.3 && p.y1 - p.y0 >= 1.7 && p.b - p.a >= 0.7 && p.b - p.a <= 5 && o.collide !== false) (this.doorways ||= []).push({ axis, fixed, a: p.a, b: p.b, y0: p.y0, y1: p.y1, t });   // walk-through openings (clearDoorways)
    if (o.visible !== false && !this._ghost) (this.walls ||= []).push({ axis, fixed, a0, a1, y0, h, t, mat, ops });   // trim pass (src/maps/trim.js)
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
  /** Blender models in place of a code-built look (src/prop-models.js). legacy() — the old builder code — always runs, so colliders, loot and
   *  random numbers stay the same, but it draws nothing when every named model is there; then add(place) puts the models:
   *  place(name, x, y, z, yaw, { tint, snow, s, rx, rz, far }). */
  look(names, legacy, add) {
    const g = this._ghost, on = (typeof names === 'string' ? [names] : names).every((n) => this.props.has(n));
    if (on) this._ghost = true;
    const n0 = this.phys.boxes.length, fit = on && !g && !this.ownLight && this.mapId !== 'space' ? [] : null;
    let r; try { r = legacy?.(); } finally { this._ghost = g; }
    if (on && !g) add((name, x, y, z, yaw, o) => { if (fit) fit.push(modelBoxes(name, x, y, z, yaw, o)); return this.props.add(name, x, y, z, yaw, o && this.snow && o.snow == null ? { ...o, snow: this.snow } : o); });
    if (fit?.length && fit.every(Boolean) && this.phys.boxes.length > n0) (this.refit ||= []).push([this.phys.boxes.slice(n0), fit.flat()]);   // vehicles, boats: seal() puts the boxes measured from the model in place of those of the old look
    else if (fit?.length === 1 && HULL[names] && this.phys.boxes.length > n0) { const L = this.phys.boxes.slice(n0), b = L[0]; this.hull(names, (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, L, HULL[names], 0.98); }
    return r;
  }
  /** A model with a collider measured from it (quarter turns), 画質 中・高 only: the tools of a trade that the old look never had. low: does not block the paths of the bots. Returns whether it stands there. */
  solid(name, x, y, z, yaw = 0, o = {}, low = false) {
    if (!this.props.has(name)) return false; const B = propBox(name), c = Math.round(Math.cos(yaw)), s = Math.round(Math.sin(yaw)), P = [[B.min.x, B.min.z], [B.max.x, B.max.z]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]);
    this.props.add(name, x, y, z, yaw, o); const M = modelBoxes(name, x, y, z, yaw, o);
    if (M) this.late(() => { for (const b of M) this.phys.addBox(...b, 'metal', { noNav: low }); });      // vehicles: piece by piece, or a forklift stops rounds above its forks
    else this.late(() => this.phys.addBox(Math.min(P[0][0], P[1][0]), y, Math.min(P[0][1], P[1][1]), Math.max(P[0][0], P[1][0]), y + B.max.y, Math.max(P[0][1], P[1][1]), 'metal', { noNav: low })); return true;
  }
  /** One model for one old look. */
  model(name, x, y, z, yaw, legacy, o = {}) { return this.look(name, legacy, (place) => place(name, x, y, z, yaw, o)); }
  /** The box C(…) — collider and old look — shown as a Blender model stretched to exactly that box when it exists.
   *  q = quarter turns (model front = +z → q 1: +x, 2: -z, 3: -x). m: { rep: repeat along its width instead of stretching, keepH: natural height, …look } */
  fit(name, q, x, y, z, wd, h, d, mat, o, m = {}) {
    if (!this.props.has(name)) return this.C(x, y, z, wd, h, d, mat, o);
    return this.look(name, () => this.C(x, y, z, wd, h, d, mat, o), (place) => {
      const B = propBox(name), S = [B.max.x - B.min.x, B.max.y - B.min.y, B.max.z - B.min.z], lw = q & 1 ? d : wd, ld = q & 1 ? wd : d, n = m.rep ? Math.max(1, Math.round(lw / S[0])) : 1, a = q * Math.PI / 2;
      const pre = [-(B.min.x + B.max.x) / 2, -B.min.y, -(B.min.z + B.max.z) / 2], s = [lw / n / S[0], m.keepH ? 1 : h / S[1], ld / S[2]];
      for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n - 0.5) * lw; place(name, x + Math.cos(a) * t, y, z - Math.sin(a) * t, a, { ...m, s, pre }); }
    });
  }
  /** fit() with the corners of B(…). */
  fitB(name, q, x0, y0, z0, x1, y1, z1, mat, o, m) { return this.fit(name, q, (x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, mat, o, m); }
  /** Repeatable pseudo random 0…1 from a position (never touches this.rnd, so layouts don't shift). */
  hash(x, z, k = 0) { const v = Math.sin(x * 127.1 + z * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); }
  /** What a point on a floor or wall is made of where one sees something else than the collider under it: 'wood' (boards, panelling), 'brick', 'concrete', 'asphalt' — or null: the collider knows. (x, y, z) on the surface, n = its normal. */
  surfaceKind(x, y, z, nx = 0, ny = 1, nz = 0) {
    const up = ny > 0.6, px = x + nx * 0.2, pz = z + nz * 0.2; let R = null, S = null;
    for (const r of this.rooms || []) {                       // rooms lie inside halls: the one with a style of its own counts, then the smallest
      if (r.tent || px < r.x0 || px > r.x1 || pz < r.z0 || pz > r.z1 || (up ? Math.abs(y - r.y0 - (r.base || 0)) > 0.16 : y < r.y0 || y > r.y0 + r.h)) continue;
      const q = this.props.on ? styleOf(r) : null; if (!R || (q && !S) || (!!q === !!S && (r.x1 - r.x0) * (r.z1 - r.z0) < (R.x1 - R.x0) * (R.z1 - R.z0))) { R = r; S = q; }
    }
    if (R && up) return S?.floor?.[0] === 'board' ? 'wood' : S?.floor?.[0] === 'carpet' ? 'dirt' : 'concrete';   // (carpet: a dark hole and a dull step, no chips)
    if (R) return ny > -0.3 && S?.wall ? (S.wall[0] === 'board' && y < R.y0 + 1.22 ? 'wood' : S.wall[0] === 'wbrick' ? 'brick' : S.wall[0] === 'raw' ? null : 'concrete') : null;
    if (up) for (const s of this.slabs || []) if (x > s[0] && x < s[2] && z > s[1] && z < s[3] && y < s[4] + 0.05 && y > s[4] - 0.25) return s[5];
    return null;
  }

  /** Rectangular room/building shell. ops: {n,s,e,w}: arrays of {at (world coord along wall), w, y0, y1} */
  shell(x0, z0, x1, z1, y0, h, { t = 0.3, mat = 'concrete', ops = {}, roof = true, floor = true, roofMat, floorMat = 'floor', roofT = 0.3, style = null, rooms = null, hole = null } = {}) {   // style: src/maps/interior.js · rooms: the parts a partitioned storey consists of
    this.wall('x', z0, x0 - t / 2, x1 + t / 2, y0, h, t, mat, ops.n || []);   // span the corners (no see-through slits)
    this.wall('x', z1, x0 - t / 2, x1 + t / 2, y0, h, t, mat, ops.s || []);
    this.wall('z', x0, z0 + t / 2, z1 - t / 2, y0, h, t, mat, ops.w || []);
    this.wall('z', x1, z0 + t / 2, z1 - t / 2, y0, h, t, mat, ops.e || []);
    const fl = style && floorOf(this, style); if (floor) this.B(x0, y0 - 0.02, z0, x1, y0 + 0.04, z1, fl ? fl[0] : floorMat, { collide: y0 > 0.1, ...(fl ? fl[1] : {}) });
    if (roof) for (const r of hole ? around([x0 - 0.3, z0 - 0.3, x1 + 0.3, z1 + 0.3], hole) : [[x0 - 0.3, z0 - 0.3, x1 + 0.3, z1 + 0.3]]) this.B(r[0], y0 + h, r[1], r[2], y0 + h + roofT, r[3], roofMat || mat);
    if (roof && mat !== 'tarp') { if (rooms) this.rooms = [...(this.rooms || []), ...rooms.map((r) => ({ y0, h, ...r }))]; (this.rooms ||= []).push({ x0, z0, x1, z1, y0, h, over: 0.3, roofT, style, ...(rooms ? { shell: true } : {}) }); }   // ceiling lamps (indoor-lights.js)
  }

  /** Stairs climbing in +dir. dir: 'n','s','e','w'. Starts at (x,z) bottom, width w, total rise. */
  stairs(x, z, dir, w, rise, y0 = 0, mat = 'concrete', run = 0.32, o = {}) {      // o.nose: colour of a board along the edge of each step (looks only)
    const steps = Math.ceil(rise / 0.24), sr = rise / steps;
    const prevTag = this._tag; this._tag = 'stairs';
    for (let i = 0; i < steps; i++) {
      const top = y0 + (i + 1) * sr;
      const d0 = i * run, d1 = (i + 1) * run;
      if (dir === 'n') this.B(x - w / 2, y0, z - d1, x + w / 2, top, z - d0, mat, o);
      if (dir === 's') this.B(x - w / 2, y0, z + d0, x + w / 2, top, z + d1, mat, o);
      if (dir === 'e') this.B(x + d0, y0, z - w / 2, x + d1, top, z + w / 2, mat, o);
      if (dir === 'w') this.B(x - d1, y0, z - w / 2, x - d0, top, z + w / 2, mat, o);
    }
    if (o.nose && (dir === 'n' || dir === 's')) for (let i = 0; i < steps; i++) { const s = dir === 'n' ? -1 : 1, t = y0 + (i + 1) * sr, a = z + s * (i * run - 0.022), b = z + s * ((i + 1) * run); this.B(x - w / 2, t - 0.034, a, x + w / 2 + 0.022, t + 0.003, b, mat, { ...o, color: o.nose, collide: false }); }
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
    const plainSky = `uniform vec3 uTop, uHorizon, uSun; uniform float uTime; varying vec3 vD;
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
        }`;   // a map with its own light model builds on this one (src/maps/dam-ground.js patchSky)
    const skyGeo = new THREE.SphereGeometry(900, 32, 16);
    const sky = new THREE.Mesh(skyGeo, new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uTop: { value: new THREE.Color('#5f6b75') }, uHorizon: { value: new THREE.Color('#9aa3a8') }, uSun: { value: new THREE.Vector3(0.5, 0.25, -0.8).normalize() }, uTime: { value: 0 }, uCover: { value: 1 } },   // uCover: 0 = fair-weather clouds … 1 = overcast (src/weather.js)
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: this.ownLight ? plainSky : `uniform vec3 uTop, uHorizon, uSun; uniform float uTime, uCover; varying vec3 vD;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        float fbm(vec2 p, int o){ float s=0.0,a=0.5; for(int i=0;i<o;i++){ s+=a*n(p); p=mat2(0.8,0.6,-0.6,0.8)*p*2.07+3.1; a*=0.5;} return s; }
        void main(){
          float y = max(vD.y, 0.0), s = max(dot(vD, uSun), 0.0), hz = smoothstep(0.015, 0.16, y), th = 0.0;
          vec3 col = mix(uHorizon, uTop, pow(y, 0.6));
          if (hz > 0.0) {
          vec2 dr = vec2(uTime*0.004, uTime*0.002), uv = vD.xz / (vD.y + 0.09);                      // the deck in perspective: finer and flatter towards the horizon
          // overcast: low stratus, soft folds of very little contrast in two sizes, a paler band where it thins out, everything a breath of ash brown lower down
          vec3 over = col, fair = col;
          if (uCover > 0.0) {
          float a = fbm(uv*0.62 + dr, 4), b = fbm(uv*1.9 + vec2(a*0.7) + dr*1.6 + 5.3, 4), c = a*0.62 + b*0.38; th = smoothstep(0.30, 0.66, c);
          float az = dot(normalize(vD.xz + 1e-5), normalize(uSun.xz + 1e-5)) * 0.5 + 0.5;            // the side of the sun is brighter as a whole
          over = col * mix(1.17, 0.82, th) * mix(0.94, 1.36, az*az) + uHorizon * clamp((a - fbm(uv*0.62 + dr + normalize(uSun.xz + 1e-5)*0.22, 3)) * 0.95, -0.08, 0.13);   // edges turned to the sun are a little lighter
          over = mix(over, over * vec3(1.05, 0.99, 0.91), (1.0 - y) * 0.7);
          over += uHorizon * vec3(1.10, 1.0, 0.84) * (0.42 * az*az*az * smoothstep(0.30, 0.05, y + (a - 0.45) * 0.22)); }      // on the side of the sun the deck thins out above the hills
          // fair weather: single clouds, lit on the side of the sun
          if (uCover < 1.0) { vec2 uf = vD.xz / (vD.y + 0.15) * 1.25 + dr; uf += (vec2(n(uf*0.7 + 9.1), n(uf*0.7 + 4.7)) - 0.5) * 0.9;
          float cf = fbm(uf, 5), lf = clamp((cf - fbm(uf + normalize(uSun.xz + 1e-4) * 0.30, 3) - 0.045) * 3.4, -1.0, 1.0);
          fair = mix(col, uHorizon * (1.12 + 0.30 * lf) * mix(1.0, 0.80, smoothstep(0.62, 0.80, cf)), smoothstep(0.46, 0.66, cf) * 0.85); }
          col = mix(col, mix(fair, over, uCover), hz); }
          col += vec3(1.0,0.89,0.72) * (pow(s, 26.0) * mix(0.42, 0.17, uCover) + pow(s, 4.0) * mix(0.13, 0.15, uCover)) * mix(1.0, 1.15 - 0.35 * th, uCover);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    sky.renderOrder = this.ownLight ? -10 : 5;      // last of the opaque things: only the sky one sees is worked out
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
      if (outside) pos.setY(i, hillH(x, z));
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
    const long = len > 8, turn = !open && this.hash(x, z, y0) < 0.5 ? Math.PI : 0;   // closed boxes: doors at either end
    return this.model((long ? 'container40' : 'container20') + (open ? '_open' : ''), x, y0, z, (along === 'x' ? Math.PI / 2 : 0) + turn, () => this.containerBox(x, z, along, len, color, y0, open), { tint: color === '#7a2f5a' ? '#5c2426' : color, s: [1, 1.003, len / (long ? 12.116 : 6.058)] });
  }
  containerBox(x, z, along, len, color, y0 = 0, open = false) {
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
      this.B(x + len / 2, y0, z - W / 2 - 1.2, x + len / 2 + 0.05, y0 + H, z - W / 2, 'container', { color: col });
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
    const name = { car: 'car', van: 'van', truck: 'miltruck', apc: 'apc', forklift: 'forklift' }[kind];
    if (!this._ghost && name && this.props.has(name)) return this.model(name, x, 0, z, -q * Math.PI / 2, () => { const r0 = this.rnd; this.rnd = () => 0; try { this.vehicle(x, z, rot, kind); } finally { this.rnd = r0; } }, { tint: kind === 'car' ? col : kind === 'van' ? '#c8c8c0' : null });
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
    const cam = globalThis.game?.camera;
    const zoom = cam ? Math.tan(0.628) / Math.tan(cam.fov * Math.PI / 360) : 1;
    for (const b of this.propBatches) b.update(focus, zoom);
    this.grass?.update(focus);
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
