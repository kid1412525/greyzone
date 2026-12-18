import * as THREE from 'three';
import { IndoorLights } from './indoor-lights.js';
import { createNoise2D, mulberry32 } from './noise.js';
import { terrainH, onTerrain, HILLS, RAVINE, WATER_Y, setTerrainProfile } from './terrain.js';
import { buildFacility, facilityHeight } from './maps/facility.js';   // second map (src/maps/facility.js)
import { buildMetro, metroHeight } from './maps/metro.js';   // third map (src/maps/metro.js)
import { buildRange, rangeHeight } from './range.js';   // hideout shooting range (src/range.js)
const MAP_BUILDERS = { facility: [buildFacility, facilityHeight], metro: [buildMetro, metroHeight], range: [buildRange, rangeHeight] };
import { canvasTexture, clamp, glowTexture } from './utils.js';
import { addLockedRoom, ZONE7_LOCKED_ROOMS } from './doors.js';
import { addCover } from './cover.js';   // cover props pass (遮蔽物)
import { registerSurface, setSurfaceQuality, setSurfaceRepeat, initSurfaces, composeSandbag } from './surfaces.js';   // PBR texture sets (public/textures)

export const HALF = 165;
const SPAWN_NAMES = ['南東の林道', '北西の廃線', '東の外周道路', '南の駐車帯', '北の検問手前', '西の貨物ヤード裏', '東フェンス沿い', '東の給油所裏', '南の資材置場', '西の外周道路', '北西の排水路', '北東の砂利道'];      // perimeter wall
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

const MAT_SURFACE = { concrete: 'concrete', concreteDark: 'concrete', brick: 'concrete', metal: 'metal', container: 'metal', paint: 'metal', wood: 'wood', asphalt: 'concrete', sandbag: 'dirt', tarp: 'wood', floor: 'concrete', rust: 'metal' };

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
    const col = o.color ? (Array.isArray(o.color) ? o.color : hexc(o.color)) : WHITE;
    if (o.visible !== false) this.batch(mat, (x0 + x1) / 2, (z0 + z1) / 2).box(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), col, o.uvs ?? 0.25);
    if (o.collide !== false) return this.phys.addBox(x0, y0, z0, x1, y1, z1, o.surface || MAT_SURFACE[mat] || 'concrete', o);
    return null;
  }
  C(cx, y0, cz, w, h, d, mat, o) { return this.B(cx - w / 2, y0, cz - d / 2, cx + w / 2, y0 + h, cz + d / 2, mat, o); }

  /** Wall along an axis with rectangular openings. axis 'x': runs along x at z in [fixed-t/2, fixed+t/2]. */
  wall(axis, fixed, a0, a1, y0, h, t, mat, openings = [], o = {}) {
    const ops = openings.map((p) => ({ a: p.at - p.w / 2, b: p.at + p.w / 2, y0: y0 + (p.y0 ?? 0), y1: y0 + (p.y1 ?? 2.2) })).sort((p, q) => p.a - q.a);
    for (const p of ops) if (p.y0 - y0 > 0.3 && o.visible !== false) (this.windows ||= []).push({ axis, fixed, a: p.a, b: p.b, y0: p.y0, y1: p.y1 });   // lit windows at night (src/weather.js)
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
    for (let i = 0; i < steps; i++) {
      const top = y0 + (i + 1) * sr;
      const d0 = i * run, d1 = (i + 1) * run;
      if (dir === 'n') this.B(x - w / 2, y0, z - d1, x + w / 2, top, z - d0, mat);
      if (dir === 's') this.B(x - w / 2, y0, z + d0, x + w / 2, top, z + d1, mat);
      if (dir === 'e') this.B(x + d0, y0, z - w / 2, x + d1, top, z + w / 2, mat);
      if (dir === 'w') this.B(x - d1, y0, z - w / 2, x - d0, top, z + w / 2, mat);
    }
    return steps * run;
  }

  lootAt(type, x, y, z, rot = 0) { this.loot.push({ type, x, y, z, rot }); }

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
  buildLayout() {
    const R = this.rnd;
    this.roads();
    this.perimeter();
    this.warehouse(-2, 6);
    this.office(92, -88);
    this.containerYard(-104, 22);
    this.militaryCamp(-112, -112);
    this.checkpoint(0, -158);
    this.garages(108, 22);
    this.gasStation(104, 104);
    this.railYard(-96, 116);
    this.fuelTanks(22, 118);
    this.radioTower(128, 142);
    for (const r of ZONE7_LOCKED_ROOMS) addLockedRoom(this, r);   // keys & locked rooms (doors.js)
    this.terrainProps();
    this.scatter();
    this.trees();

    this.extracts = [
      { name: '北検問所', x: 0, z: -162, r: 4.5 },
      { name: '西フェンスの破れ目', x: -163, z: -42, r: 3.5 },
      { name: '貨物線路の踏切', x: -163, z: 116, r: 4.5 },
      { name: '無線塔下の抜け道', x: 162, z: 160, r: 3.5 },
    ];
    this.playerSpawns = [
      { x: 150, z: -150, yaw: Math.PI * 0.75 }, { x: -150, z: 150, yaw: -Math.PI * 0.25 }, { x: 155, z: 40, yaw: Math.PI / 2 },
      { x: -40, z: 158, yaw: 0 }, { x: 60, z: -155, yaw: Math.PI }, { x: -158, z: 70, yaw: -Math.PI / 2 },
      // added spawns (edge of the zone, facing inward)
      { x: 158, z: -85, yaw: Math.PI / 2 }, { x: 158, z: 95, yaw: Math.PI / 2 }, { x: 85, z: 158, yaw: 0 },
      { x: -158, z: 5, yaw: -Math.PI / 2 }, { x: -50, z: -158, yaw: Math.PI }, { x: 115, z: -158, yaw: Math.PI },
    ];
    for (const [i, s] of this.playerSpawns.entries()) s.name = SPAWN_NAMES[i] || `地点${i + 1}`;
    this.pois.push(
      { x: -2, z: 6 }, { x: -20, z: 30 }, { x: 20, z: -14 }, { x: 92, z: -70 }, { x: 80, z: -105 }, { x: -104, z: 22 }, { x: -90, z: 0 }, { x: -120, z: 45 },
      { x: -112, z: -112 }, { x: -95, z: -125 }, { x: 0, z: -140 }, { x: 108, z: 35 }, { x: 104, z: 90 }, { x: 115, z: 115 }, { x: -96, z: 116 }, { x: -60, z: 100 },
      { x: 22, z: 100 }, { x: 40, z: 135 }, { x: 128, z: 130 }, { x: 50, z: 50 }, { x: -40, z: -60 }, { x: 40, z: -60 }, { x: 0, z: 70 }, { x: 140, z: -20 },
    );
  }

  roads() {
    // asphalt (visual, no collision)
    const r = (x0, z0, x1, z1) => this.B(x0, 0, z0, x1, 0.03, z1, 'asphalt', { collide: false, uvs: 0.12 });
    r(-5, -HALF, 5, HALF);
    r(-HALF, 56, HALF, 64);
    r(-HALF, -48, -5, -40);
    r(5, -64, HALF, -56);
    // painted lines
    for (let z = -HALF + 4; z < HALF; z += 9) this.B(-0.12, 0.03, z, 0.12, 0.035, z + 4, 'paint', { collide: false, color: '#c8c090' });
    for (let x = -HALF + 4; x < HALF; x += 9) this.B(x, 0.03, 59.88, x + 4, 0.035, 60.12, 'paint', { collide: false, color: '#c8c090' });
  }

  perimeter() {
    const h = 3.4, t = 0.35;
    const panelGap = (axis, fixed, a0, a1, gaps) => {
      // concrete panel wall with posts
      const ops = gaps.map((g) => ({ at: g.at, w: g.w, y0: 0, y1: 99 }));
      this.wall(axis, fixed, a0, a1, 0, h, t, 'concreteDark', ops);
      for (let a = a0; a < a1; a += 6) {
        if (gaps.some((g) => Math.abs(a - g.at) < g.w / 2 + 0.3)) continue;
        if (axis === 'x') this.C(a, 0, fixed, 0.5, h + 0.3, 0.5, 'concrete'); else this.C(fixed, 0, a, 0.5, h + 0.3, 0.5, 'concrete');
      }
    };
    panelGap('x', -HALF, -HALF, HALF, [{ at: 0, w: 10 }]);      // north (checkpoint)
    panelGap('x', HALF, -HALF, HALF, []);
    panelGap('z', -HALF, -HALF, HALF, [{ at: -42, w: 2.4 }, { at: 116, w: 8 }]); // west (breach + rail)
    panelGap('z', HALF, -HALF, HALF, [{ at: 160, w: 2.4 }]);
    // block the gaps beyond (outside walls so player cannot leave)
    this.B(-6, 0, -HALF - 14, 6, 4, -HALF - 13, 'concreteDark');
    this.B(-HALF - 14, 0, -48, -HALF - 13, 4, -36, 'concreteDark');
    this.B(-HALF - 14, 0, 108, -HALF - 13, 4, 124, 'concreteDark');
    this.B(HALF + 13, 0, 152, HALF + 14, 4, 168, 'concreteDark');
    // side blockers for gaps corridors
    for (const [x0, z0, x1, z1] of [[-6, -HALF - 14, -5, -HALF], [5, -HALF - 14, 6, -HALF], [-HALF - 14, -44, -HALF, -43], [-HALF - 14, -41, -HALF, -40], [-HALF - 14, 111, -HALF, 112], [-HALF - 14, 120, -HALF, 121], [HALF, 158, HALF + 14, 159], [HALF, 161, HALF + 14, 162]]) {
      this.B(x0, 0, z0, x1, 4, z1, 'concreteDark');
    }
  }

  warehouse(cx, cz) {
    const w = 62, d = 32, h = 9.5;
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    const big = (at) => ({ at, w: 8, y0: 0, y1: 6.5 });
    const door = (at) => ({ at, w: 1.4, y0: 0, y1: 2.3 });
    const win = (at) => ({ at, w: 3, y0: 6.6, y1: 8.4 });
    this.shell(x0, z0, x1, z1, 0, h, {
      mat: 'metal', roofMat: 'metal', t: 0.3,
      ops: {
        n: [big(cx - 14), big(cx + 14), door(cx), win(cx - 24), win(cx + 24), win(cx - 6), win(cx + 6)],
        s: [big(cx), door(cx - 20), door(cx + 22), win(cx - 10), win(cx + 10)],
        w: [door(cz - 6), win(cz + 6)], e: [big(cz), win(cz - 10)],
      },
    });
    // concrete base strip along the north wall (broken at the doors, so it no longer blocks them visually)
    this.wall('x', z0, x0 - 0.35, x1 + 0.35, 0, 1.0, 0.42, 'concrete', [big(cx - 14), big(cx + 14), door(cx)], { collide: false });
    // shelving racks
    const rack = (rx, rz, len) => {
      for (let i = 0; i <= len; i += 2.7) { this.C(rx + i, 0, rz - 0.55, 0.1, 4.4, 0.1, 'paint', { color: '#2f5a8a' }); this.C(rx + i, 0, rz + 0.55, 0.1, 4.4, 0.1, 'paint', { color: '#2f5a8a' }); }
      for (const y of [0.15, 1.6, 3.0, 4.3]) this.B(rx, y, rz - 0.6, rx + len, y + 0.08, rz + 0.6, 'paint', { color: y < 0.5 ? '#c07020' : '#d08a2a', collide: true });
      // block underneath (bots can't path through racks)
      this.B(rx, 0, rz - 0.6, rx + len, 1.6, rz + 0.6, 'wood', { visible: false, noBullet: true });
      // goods on shelves
      for (let i = 0.4; i < len - 0.8; i += 1.4) {
        for (const y of [1.68, 3.08]) {
          if (this.rnd() < 0.55) this.C(rx + i + 0.5, y, rz, 1.0 + this.rnd() * 0.3, 0.6 + this.rnd() * 0.6, 0.9, 'wood', { collide: false });
        }
      }
    };
    for (const rz of [cz - 8, cz - 2, cz + 4]) {
      rack(x0 + 6, rz, 16);
      rack(x0 + 30, rz, 16);
    }
    this.lootAt('crate', x0 + 10, 1.68, cz - 8); this.lootAt('crate', x0 + 34, 1.68, cz - 2); this.lootAt('toolbox', x0 + 20, 1.68, cz + 4);
    this.lootAt('crate', x0 + 42, 0.25, cz - 8 + 1.2); this.lootAt('weaponbox', x0 + 14, 0.25, cz + 4 + 1.3, Math.PI / 2);
    // mezzanine office (east end)
    const mx0 = x1 - 12, mz0 = z0 + 1, mx1 = x1 - 0.3, mz1 = z0 + 10, my = 3.6;
    for (const [px, pz] of [[mx0, mz1], [mx0 + 5.5, mz1], [mx0, mz0 + 4]]) this.C(px, 0, pz, 0.3, my, 0.3, 'paint', { color: '#555' });
    this.B(mx0, my - 0.25, mz0, mx1, my, mz1, 'concrete');
    this.shell(mx0 + 0.2, mz0 + 0.2, mx1, mz1 - 3, my, 2.7, { mat: 'concrete', t: 0.15, floor: false, ops: { s: [{ at: mx0 + 2.5, w: 1.1, y0: 0, y1: 2.1 }, { at: mx0 + 7, w: 2.5, y0: 1.0, y1: 2.0 }], w: [{ at: mz0 + 3, w: 2, y0: 1, y1: 2 }] } });
    // railing (gap for stairs)
    this.B(mx0, my, mz1 - 0.05, mx0 + 8.6, my + 1.05, mz1, 'paint', { color: '#c8a020' });
    // stairs to mezzanine (climb north, top lands on the platform edge)
    const sLen = Math.ceil(my / 0.24) * 0.32;
    this.stairs(mx0 + 9.6, mz1 + sLen, 'n', 1.6, my);
    this.lootAt('filing', mx0 + 2.0, my, mz0 + 0.7); this.lootAt('computer', mx0 + 6.2, my + 0.75, mz0 + 0.9);
    this.C(mx0 + 6.2, my, mz0 + 1.0, 1.8, 0.75, 0.8, 'wood'); // desk
    this.lootAt('safe', mx1 - 1.0, my, mz0 + 4.5);
    // forklift + pallets
    this.vehicle(cx - 4, cz + 11, 0, 'forklift');
    for (let i = 0; i < 6; i++) this.C(cx + 8 + (i % 3) * 1.4, 0, cz + 11 + Math.floor(i / 3) * 1.4, 1.2, 0.14 + (i % 2) * 0.6, 1.2, 'wood');
    this.lootAt('crate', cx + 10, 0.9, cz + 12.4);
    this.pois.push({ x: cx - 10, z: cz }, { x: cx + 18, z: cz + 10 });
  }

  office(cx, cz) {
    const w = 26, d = 16, h1 = 3.4;
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    const door = (at) => ({ at, w: 1.4, y0: 0, y1: 2.3 });
    const win = (at) => ({ at, w: 1.8, y0: 1.0, y1: 2.3 });
    // ground floor
    this.shell(x0, z0, x1, z1, 0, h1 + 0.3, {
      mat: 'brick', roof: false, t: 0.35,
      ops: { s: [door(cx), win(cx - 8), win(cx - 4), win(cx + 4), win(cx + 8)], n: [door(cx + 9), win(cx - 9), win(cx - 3), win(cx + 3)], w: [win(cz)], e: [door(cz + 3), win(cz - 3)] },
    });
    // interior walls GF: corridor along z, rooms both sides
    this.wall('z', cx - 5, z0, z1 - 4.5, 0, h1, 0.15, 'concrete', [{ at: cz - 2, w: 1.1, y1: 2.2 }]);
    this.wall('z', cx + 5, z0, z1 - 4.5, 0, h1, 0.15, 'concrete', [{ at: cz + 1, w: 1.1, y1: 2.2 }]);
    this.wall('x', z1 - 4.5, x0, cx - 2, 0, h1, 0.15, 'concrete', [{ at: cx - 8, w: 1.1, y1: 2.2 }]);
    // slab with stairwell hole (stairs at west part of corridor)
    const sy = h1, st = 0.3;
    const hx0 = cx - 4.5, hx1 = cx - 2.2, hz1 = z0 + 8.4, hz0 = hz1 - Math.ceil((sy + st) / 0.24) * 0.32 - 0.05;
    this.B(x0, sy, z0, hx0, sy + st, z1, 'concrete');
    this.B(hx1, sy, z0, x1, sy + st, z1, 'concrete');
    this.B(hx0, sy, z0, hx1, sy + st, hz0, 'concrete');
    this.B(hx0, sy, hz1, hx1, sy + st, z1, 'concrete');
    this.stairs((hx0 + hx1) / 2, hz1 + 0.05, 'n', hx1 - hx0, sy + st);
    // second floor
    const y2 = sy + st;
    this.shell(x0, z0, x1, z1, y2, 3.2, {
      mat: 'brick', floor: false, t: 0.35, roofMat: 'concreteDark',
      ops: { s: [win(cx - 8), win(cx - 4), win(cx + 4), win(cx + 8)], n: [win(cx - 9), win(cx - 3), win(cx + 3), win(cx + 9)], w: [win(cz - 3), win(cz + 3)], e: [win(cz)] },
    });
    this.wall('z', cx + 3, z0, z1, y2, 3.2, 0.15, 'concrete', [{ at: cz - 4, w: 1.1, y1: 2.2 }, { at: cz + 4, w: 1.1, y1: 2.2 }]);
    this.wall('x', cz, cx + 3, x1, y2, 3.2, 0.15, 'concrete', []);
    // furniture + loot
    const desk = (x, y, z) => this.C(x, y, z, 1.6, 0.75, 0.8, 'wood');
    desk(cx - 9, 0, cz - 4); this.lootAt('computer', cx - 9.4, 0.75, cz - 4.1);
    desk(cx + 8, 0, cz - 4); this.lootAt('jacket', cx + 9, 0.75, cz - 4);
    this.lootAt('filing', x0 + 0.7, 0, cz + 2, Math.PI / 2);
    this.lootAt('medcase', cx + 10.5, 0, z1 - 1.2);
    desk(cx + 7, y2, cz - 5); this.lootAt('computer', cx + 6.6, y2 + 0.75, cz - 5);
    this.lootAt('safe', x1 - 1, y2, z0 + 1, 0);
    this.lootAt('filing', cx + 4, y2, z1 - 0.7);
    desk(cx - 9, y2, cz + 4); this.lootAt('computer', cx - 9.2, y2 + 0.75, cz + 4);
    this.lootAt('jacket', cx - 2, y2, cz - 6.8);
    // parking lot cars
    this.vehicle(cx - 6, cz + 15, 0, 'car'); this.vehicle(cx + 4, cz + 15.5, 0.1, 'car'); this.vehicle(cx + 14, cz + 14, -0.2, 'van');
    // external fire-escape stairs to the roof + rooftop units (sniper boss perch, src/bosses.js)
    const fe = z0 + this.stairs(x1 + 1.1, z0, 's', 1.6, y2 + 3.5, 0, 'metal');
    this.B(x1 + 0.3, y2 + 3.2, fe, x1 + 1.9, y2 + 3.5, fe + 2, 'metal');                                   // top landing
    this.B(x1 + 1.85, y2 + 3.5, fe, x1 + 1.95, y2 + 4.5, fe + 2, 'paint', { color: '#7a2a1a' });          // railing (outer side)
    this.B(x1 + 0.3, y2 + 3.5, fe + 1.95, x1 + 1.95, y2 + 4.5, fe + 2.05, 'paint', { color: '#7a2a1a' }); // railing (end)
    this.C(cx - 4, y2 + 3.5, cz + 2, 2.4, 1.1, 1.6, 'metal'); this.C(cx + 6, y2 + 3.5, cz - 3, 1.6, 0.9, 1.6, 'metal');
    this.C(cx - 9, y2 + 3.5, cz - 4.5, 1.2, 0.7, 1.2, 'concreteDark');
    this.pois.push({ x: cx, z: cz + 12 }, { x: cx - 16, z: cz });
  }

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

  containerYard(cx, cz) {
    const colors = ['#8a2d22', '#22508a', '#2f6b3a', '#b0641e', '#6b6b6b', '#7a2f5a', '#3a6b7a', '#9a8a3a'];
    const R = this.rnd;
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 4; col++) {
        const x = cx - 24 + col * 15 + (R() - 0.5) * 1.5;
        const z = cz - 28 + row * 13;
        if (R() < 0.15) continue;
        const len = R() < 0.5 ? 12.2 : 6.1;
        const open = R() < 0.3;
        this.container(x, z, 'x', len, colors[Math.floor(R() * colors.length)], 0, open);
        if (open) this.lootAt(R() < 0.25 ? 'weaponbox' : 'crate', x - len / 2 + 1.0, 0.06, z, R() * 0.4);
        if (!open && R() < 0.55) this.container(x + (R() - 0.5) * 0.6, z, 'x', len > 7 && R() < 0.5 ? 6.1 : len, colors[Math.floor(R() * colors.length)], 2.6);
        if (!open && R() < 0.15) this.container(x, z, 'x', 6.1, colors[Math.floor(R() * colors.length)], 5.2);
      }
    }
    // crane frame
    for (const [x, z] of [[cx - 32, cz - 34], [cx - 32, cz + 34], [cx + 34, cz - 34], [cx + 34, cz + 34]]) this.C(x, 0, z, 1.2, 14, 1.2, 'paint', { color: '#c8a020' });
    this.B(cx - 33, 13, cz - 35, cx + 35, 14.5, cz - 33, 'paint', { color: '#c8a020' });
    this.B(cx - 33, 13, cz + 33, cx + 35, 14.5, cz + 35, 'paint', { color: '#c8a020' });
    this.pois.push({ x: cx - 10, z: cz - 15 }, { x: cx + 12, z: cz + 20 }, { x: cx - 30, z: cz + 5 });
  }

  militaryCamp(cx, cz) {
    // sandbag ring
    const bag = (x0, z0, x1, z1) => this.B(x0, 0, z0, x1, 1.15, z1, 'sandbag', { uvs: 0.5 });
    bag(cx - 22, cz - 22, cx + 22, cz - 21); bag(cx - 22, cz + 21, cx - 3, cz + 22); bag(cx + 3, cz + 21, cx + 22, cz + 22);
    bag(cx - 22, cz - 22, cx - 21, cz + 22); bag(cx + 21, cz - 22, cx + 22, cz - 3); bag(cx + 21, cz + 3, cx + 22, cz + 22);
    // tents
    const tent = (x, z, w, d, rot) => {
      const ops = { s: [{ at: x, w: 1.6, y0: 0, y1: 2.0 }] };
      this.shell(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 0, 2.5, { mat: 'tarp', roofMat: 'tarp', t: 0.06, ops, floor: false, roofT: 0.08 });
      this.B(x - w / 2 - 0.2, 2.58, z - 0.2, x + w / 2 + 0.2, 3.1, z + 0.2, 'tarp');
    };
    tent(cx - 10, cz - 10, 7, 5); tent(cx + 9, cz - 10, 7, 5); tent(cx - 10, cz + 8, 7, 5);
    this.lootAt('military', cx - 11.5, 0, cz - 11.2); this.lootAt('medcase', cx - 8, 0, cz - 11.5);
    this.lootAt('military', cx + 9, 0, cz - 11.3); this.lootAt('weaponbox', cx - 10, 0, cz + 7, 0);
    this.lootAt('military', cx + 6, 0, cz + 8, 0.3);
    // command bunker
    this.shell(cx + 3, cz + 3, cx + 14, cz + 13, 0, 2.8, { mat: 'concreteDark', t: 0.4, ops: { w: [{ at: cz + 8, w: 1.3, y0: 0, y1: 2.2 }], n: [{ at: cx + 10, w: 2, y0: 1.2, y1: 1.7 }] } });
    this.lootAt('safe', cx + 13, 0, cz + 12); this.lootAt('computer', cx + 5, 0.75, cz + 12.2); this.C(cx + 5.5, 0, cz + 12.2, 2, 0.75, 0.9, 'wood');
    this.lootAt('weaponbox', cx + 12.4, 0, cz + 5, Math.PI / 2);
    // watchtower (visual + legs)
    for (const [x, z] of [[cx + 17, cz - 17], [cx + 19.5, cz - 17], [cx + 17, cz - 19.5], [cx + 19.5, cz - 19.5]]) this.C(x, 0, z, 0.3, 6, 0.3, 'wood');
    this.B(cx + 16.5, 6, cz - 20, cx + 20, 6.3, cz - 16.5, 'wood');
    this.B(cx + 16.5, 6.3, cz - 20, cx + 20, 7.3, cz - 19.9, 'wood'); this.B(cx + 16.5, 9, cz - 20.2, cx + 20, 9.3, cz - 16.3, 'tarp');
    // vehicles
    this.vehicle(cx - 2, cz - 2, 0.4, 'truck'); this.vehicle(cx + 30, cz + 8, 1.4, 'apc');
    this.botSpawns.push({ x: cx, z: cz, kind: 'boss' }, { x: cx + 4, z: cz - 3, kind: 'guard' }, { x: cx - 5, z: cz + 2, kind: 'guard' });
    this.pois.push({ x: cx, z: cz - 15 }, { x: cx - 15, z: cz });
  }

  checkpoint(cx, cz) {
    // booth
    this.shell(cx + 7, cz + 1, cx + 11, cz + 5, 0, 2.7, { mat: 'concrete', t: 0.2, ops: { w: [{ at: cz + 3, w: 1, y0: 0, y1: 2.1 }], s: [{ at: cx + 9, w: 2.4, y0: 1, y1: 2 }], n: [{ at: cx + 9, w: 2.4, y0: 1, y1: 2 }] } });
    this.lootAt('jacket', cx + 10, 0, cz + 4.4); this.lootAt('weaponbox', cx + 8.3, 0, cz + 1.7);
    // barrier arm & jersey barriers
    this.B(cx - 5, 1.0, cz + 6, cx + 5, 1.12, cz + 6.12, 'paint', { color: '#c03030', collide: false });
    for (const x of [-11, -8, 8]) this.C(cx + x, 0, cz + 14, 2.2, 0.9, 0.7, 'concrete');
    this.C(cx - 3, 0, cz + 18, 2.2, 0.9, 0.7, 'concrete'); this.C(cx + 3, 0, cz + 22, 2.2, 0.9, 0.7, 'concrete');
    this.vehicle(cx - 10, cz + 9, 1.3, 'car');
  }

  garages(cx, cz) {
    for (let i = 0; i < 4; i++) {
      const x0 = cx - 13 + i * 6.6, z0 = cz - 4;
      this.shell(x0, z0, x0 + 6.3, z0 + 8.5, 0, 3.4, { mat: 'brick', t: 0.3, roofMat: 'concreteDark', ops: { s: [{ at: x0 + 3.15, w: 5.0, y0: 0, y1: 2.9 }] } });
      this.C(x0 + 1.0, 0, z0 + 1.0, 1.6, 0.9, 0.6, 'wood');
      if (i % 2 === 0) this.lootAt('toolbox', x0 + 1.0, 0.9, z0 + 1.0); else this.lootAt('crate', x0 + 5, 0, z0 + 1.2);
      if (i === 1) this.vehicle(x0 + 3.2, z0 + 4.5, Math.PI / 2, 'car');
      if (i === 3) this.lootAt('filing', x0 + 5.6, 0, z0 + 6);
    }
    this.pois.push({ x: cx, z: cz + 10 });
  }

  gasStation(cx, cz) {
    // canopy
    for (const [x, z] of [[cx - 8, cz - 4], [cx + 8, cz - 4], [cx - 8, cz + 4], [cx + 8, cz + 4]]) this.C(x, 0, z, 0.5, 5, 0.5, 'concrete');
    this.B(cx - 11, 5, cz - 6, cx + 11, 5.7, cz + 6, 'paint', { color: '#e0e0d8' });
    this.B(cx - 11.05, 5.1, cz - 6.05, cx + 11.05, 5.6, cz - 5.95, 'paint', { color: '#b02a2a', collide: false });
    for (const x of [-4, 4]) { this.C(cx + x, 0, cz, 0.8, 1.8, 0.6, 'paint', { color: '#c8c8c0' }); this.C(cx + x, 0, cz, 1.4, 0.2, 3.6, 'concrete'); }
    // shop
    const sx0 = cx - 7, sz0 = cz + 10, sx1 = cx + 7, sz1 = cz + 19;
    this.shell(sx0, sz0, sx1, sz1, 0, 3.4, { mat: 'concrete', t: 0.25, ops: { n: [{ at: cx, w: 1.8, y0: 0, y1: 2.3 }, { at: cx - 4, w: 3, y0: 0.8, y1: 2.4 }, { at: cx + 4, w: 3, y0: 0.8, y1: 2.4 }], e: [{ at: sz0 + 6, w: 1, y0: 0, y1: 2.2 }] } });
    this.C(cx, 0, sz0 + 4, 5, 1.0, 0.8, 'paint', { color: '#7a6a4a' });
    for (const x of [-4.5, 4.5]) this.C(cx + x, 0, sz1 - 1.2, 3.5, 1.8, 0.6, 'paint', { color: '#5a5a55' });
    this.lootAt('jacket', cx + 1.5, 1.0, sz0 + 4); this.lootAt('medcase', cx - 5.5, 0, sz1 - 2.4); this.lootAt('filing', sx1 - 0.6, 0, sz1 - 2.5, Math.PI / 2);
    this.vehicle(cx - 4, cz - 1, 0, 'car');
    this.pois.push({ x: cx, z: cz }, { x: cx, z: cz + 14 });
  }

  railYard(cx, cz) {
    // tracks (visual) along x through west gap
    for (const dz of [-3, 3]) {
      this.B(-HALF - 14, 0.03, cz + dz - 0.9, cx + 70, 0.18, cz + dz + 0.9, 'wood', { collide: false, uvs: 0.6 });
      for (const r of [-0.72, 0.72]) this.B(-HALF - 14, 0.18, cz + dz + r - 0.04, cx + 70, 0.3, cz + dz + r + 0.04, 'rust', { collide: false });
    }
    // wagons
    const wagon = (x, z, len, color, open) => {
      const y0 = 0.9;
      this.C(x, 0, z, len - 1, 0.9, 2.2, 'rust');
      if (open) {
        this.B(x - len / 2, y0, z - 1.5, x + len / 2, y0 + 0.1, z + 1.5, 'container', { color });
        this.B(x - len / 2, y0, z - 1.5, x + len / 2, y0 + 1.4, z - 1.4, 'container', { color });
        this.B(x - len / 2, y0, z + 1.4, x + len / 2, y0 + 1.4, z + 1.5, 'container', { color });
      } else this.B(x - len / 2, y0, z - 1.5, x + len / 2, y0 + 3.0, z + 1.5, 'container', { color, uvs: 0.4 });
    };
    wagon(cx - 30, cz - 3, 14, '#5a3a2a', false); wagon(cx - 15, cz - 3, 14, '#3a4a5a', true); wagon(cx + 12, cz - 3, 14, '#5a3a2a', false);
    wagon(cx - 2, cz + 3, 14, '#4a5a3a', false); wagon(cx + 26, cz + 3, 14, '#5a3a2a', true);
    this.lootAt('crate', cx - 17, 1.0, cz - 3); this.lootAt('military', cx + 25, 1.0, cz + 3, 0.2);
    // loading platform
    this.B(cx - 20, 0, cz + 7, cx + 20, 1.1, cz + 12, 'concrete');
    this.B(cx - 6, 0, cz + 12, cx + 6, 1.1, cz + 20, 'concrete');
    this.stairs(cx - 21.6, cz + 9.5, 'e', 3, 1.1, 0);
    this.shell(cx - 6, cz + 12, cx + 6, cz + 20, 1.1, 3.2, { mat: 'brick', t: 0.3, ops: { n: [{ at: cx - 2, w: 1.4, y0: 0, y1: 2.2 }, { at: cx + 3, w: 2, y0: 1, y1: 2 }] } });
    this.lootAt('toolbox', cx + 4.5, 1.1, cz + 18.8); this.lootAt('filing', cx - 5.3, 1.1, cz + 16, Math.PI / 2);
    this.pois.push({ x: cx - 10, z: cz - 8 }, { x: cx + 10, z: cz + 25 });
  }

  fuelTanks(cx, cz) {
    const mat = this.M._tank || (this.M._tank = new THREE.MeshStandardMaterial({ color: '#b8b8ae', roughness: 0.6, metalness: 0.4, map: this.M.metal.map }));   // shared across rebuilds
    registerSurface(mat, 'metal', { tint: 1.4 });
    for (const [x, z, r, h] of [[cx - 10, cz, 6, 9], [cx + 6, cz - 4, 5, 8], [cx + 6, cz + 10, 4, 7]]) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 28), mat);
      m.position.set(x, h / 2, z); m.castShadow = m.receiveShadow = true; this.objects.add(m);
      const top = new THREE.Mesh(new THREE.ConeGeometry(r * 1.02, 1.2, 28), mat); top.position.set(x, h + 0.6, z); top.castShadow = true; this.objects.add(top);
      const s = r * 0.86;
      this.B(x - s, 0, z - s * 0.5, x + s, h, z + s * 0.5, 'metal', { visible: false });
      this.B(x - s * 0.5, 0, z - s, x + s * 0.5, h, z + s, 'metal', { visible: false });
    }
    // pipes
    this.B(cx - 18, 1.2, cz - 0.2, cx + 14, 1.6, cz + 0.2, 'rust');
    this.B(cx - 18, 0, cz - 9, cx + 14, 1.0, cz - 8.6, 'concrete');
    this.lootAt('toolbox', cx - 2, 0, cz + 8);
  }

  radioTower(cx, cz) {
    const mat = new THREE.MeshStandardMaterial({ color: '#9a3a2a', roughness: 0.7, metalness: 0.4 });
    const H = 42;
    for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, H, 6), mat);
      leg.position.set(cx + dx * 0.6, H / 2, cz + dz * 0.6); leg.rotation.set(-dz * 0.03, 0, dx * 0.03);
      leg.castShadow = true; this.objects.add(leg);
      this.C(cx + dx, 0, cz + dz, 0.6, 0.5, 0.6, 'concrete');
    }
    for (let y = 4; y < H; y += 4) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6 * (1 - y / H * 0.6), 0.06, 4, 4), mat);
      ring.rotation.x = Math.PI / 2; ring.rotation.z = Math.PI / 4; ring.position.set(cx, y, cz); this.objects.add(ring);
    }
    this.beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ff3020', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    this.beacon.position.set(cx, H + 0.5, cz); this.beacon.scale.setScalar(3); this.objects.add(this.beacon);
    // hut
    this.shell(cx - 12, cz - 4, cx - 5, cz + 3, 0, 3, { mat: 'concrete', t: 0.25, ops: { e: [{ at: cz, w: 1.2, y0: 0, y1: 2.2 }], n: [{ at: cx - 8.5, w: 2, y0: 1, y1: 2 }] } });
    this.lootAt('computer', cx - 11.2, 0.75, cz + 2.2); this.C(cx - 10.5, 0, cz + 2.3, 2.4, 0.75, 0.8, 'wood');
    this.lootAt('filing', cx - 11.4, 0, cz - 3.3);
    this.pois.push({ x: cx - 4, z: cz - 8 });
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

  /** Rocks on the hills (cover) and water in the creek. */
  terrainProps() {
    const R = mulberry32(777);
    const rockMat = this.M._rock || (this.M._rock = new THREE.MeshStandardMaterial({ color: '#77746a', roughness: 0.95, flatShading: true, map: this.M.concrete?.map || null }));   // shared across rebuilds
    registerSurface(rockMat, 'concrete', { tint: 1.3 });
    const rock = (x, z, s) => {
      const y = terrainH(x, z);
      const geo = new THREE.DodecahedronGeometry(1, 0);
      const m = new THREE.Mesh(geo, rockMat);
      const sx = s * (0.8 + R() * 0.6), sy = s * (0.5 + R() * 0.5), sz = s * (0.8 + R() * 0.6);
      m.scale.set(sx, sy, sz); m.rotation.y = R() * 6;
      m.position.set(x, y + sy * 0.35, z);
      m.castShadow = m.receiveShadow = true; this.objects.add(m);
      const hx = Math.min(sx, sz) * 0.72;
      this.B(x - hx, y - 0.6, z - hx, x + hx, y + sy * 1.15, z + hx, 'concrete', { visible: false });
    };
    for (const [hx, hz, hr] of HILLS) {
      const n = 3 + Math.floor(R() * 3);
      for (let i = 0; i < n; i++) {
        const a = R() * Math.PI * 2, r = (0.15 + R() * 0.6) * hr;
        rock(hx + Math.cos(a) * r, hz + Math.sin(a) * r, 0.7 + R() * 1.1);
      }
    }
    // creek: boulders on the banks + a shallow water surface
    const P = RAVINE.pts;
    for (let i = 1; i < P.length; i++) {
      const [ax, az] = P[i - 1], [bx, bz] = P[i];
      for (let k = 0; k < 2; k++) {
        const t = R(), side = R() < 0.5 ? -1 : 1;
        const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
        rock(ax + dx * t + (-dz / l) * side * RAVINE.w * 0.75, az + dz * t + (dx / l) * side * RAVINE.w * 0.75, 0.6 + R() * 0.7);
      }
    }
    const waterMat = new THREE.MeshStandardMaterial({ color: '#2f3d3a', roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.82 });
    for (let i = 1; i < P.length; i++) {
      const [ax, az] = P[i - 1], [bx, bz] = P[i];
      const l = Math.hypot(bx - ax, bz - az);
      const geo = new THREE.PlaneGeometry(RAVINE.w * 1.4, l + RAVINE.w * 1.2);
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, waterMat);
      m.position.set((ax + bx) / 2, WATER_Y, (az + bz) / 2);
      m.rotation.y = Math.atan2(bx - ax, bz - az);
      m.receiveShadow = true;
      this.objects.add(m);
    }
  }

  scatter() {
    const R = this.rnd;
    const barrier = (x, z, along) => along ? this.C(x, 0, z, 2.2, 0.85, 0.65, 'concrete') : this.C(x, 0, z, 0.65, 0.85, 2.2, 'concrete');
    // roadside barriers & barrels
    const free = (x, z, r) => {
      for (const b of this.phys.near(x, z, r)) if (b.y1 > 0.1) return false;
      return true;
    };
    let placed = 0;
    for (let i = 0; i < 400 && placed < 110; i++) {
      const x = (R() * 2 - 1) * (HALF - 8), z = (R() * 2 - 1) * (HALF - 8);
      if (!free(x, z, 3) || onTerrain(x, z, 3)) continue;
      const k = R();
      if (k < 0.35) barrier(x, z, R() < 0.5);
      else if (k < 0.55) {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 12), new THREE.MeshStandardMaterial({ color: ['#2a4a6a', '#6a2a2a', '#3a4a2a', '#555'][Math.floor(R() * 4)], roughness: 0.6, metalness: 0.4 }));
        m.position.set(x, 0.45, z); m.castShadow = m.receiveShadow = true; this.objects.add(m);
        this.B(x - 0.3, 0, z - 0.3, x + 0.3, 0.9, z + 0.3, 'metal', { visible: false });
      } else if (k < 0.72) {
        const n = 1 + Math.floor(R() * 4);
        for (let j = 0; j < n; j++) this.C(x, j * 0.15, z, 1.2, 0.14, 1.0, 'wood', { collide: j === n - 1 });
        if (n > 1) this.B(x - 0.6, 0, z - 0.5, x + 0.6, n * 0.15, z + 0.5, 'wood', { visible: false });
      } else if (k < 0.82) this.vehicle(x, z, R() * 6, R() < 0.8 ? 'car' : 'van');
      else if (k < 0.9) { this.C(x, 0, z, 1.2, 1.2, 1.2, 'wood'); if (R() < 0.5) this.lootAt('crate', x + 0.9, 0, z); }
      else { this.C(x, 0, z, 0.25, 7, 0.25, 'concreteDark'); this.C(x + 0.8, 6.8, z, 1.8, 0.15, 0.3, 'concreteDark', { collide: false }); }
      placed++;
    }
  }

  trees() {
    const R = mulberry32(99);
    const pts = [];
    for (let i = 0; i < 900; i++) {
      const a = R() * Math.PI * 2, r = HALF + 6 + R() * 60;
      const x = Math.cos(a) * r * 1.2, z = Math.sin(a) * r * 1.2;
      if (Math.max(Math.abs(x), Math.abs(z)) < HALF + 5) continue;
      pts.push([x, z, 0.8 + R() * 0.8]);
    }
    // copses on the hills
    for (const [hx, hz, hr] of HILLS) {
      for (let i = 0; i < 7; i++) {
        const a = R() * Math.PI * 2, r = Math.sqrt(R()) * hr * 0.8;
        const x = hx + Math.cos(a) * r, z = hz + Math.sin(a) * r;
        if (this.phys.near(x, z, 2.5).length) continue;
        pts.push([x, z, 0.6 + R() * 0.5, true]);
      }
    }
    // a few inside
    for (let i = 0; i < 60; i++) {
      const x = (R() * 2 - 1) * (HALF - 6), z = (R() * 2 - 1) * (HALF - 6);
      if (this.phys.near(x, z, 4).length) continue;
      pts.push([x, z, 0.7 + R() * 0.5, true]);
    }
    const trunk = new THREE.CylinderGeometry(0.15, 0.3, 4, 6); trunk.translate(0, 2, 0);
    const crown = new THREE.ConeGeometry(2.2, 7, 7); crown.translate(0, 6.5, 0);
    const tI = new THREE.InstancedMesh(trunk, new THREE.MeshStandardMaterial({ color: '#3a2e24', roughness: 1 }), pts.length);
    const cI = new THREE.InstancedMesh(crown, new THREE.MeshStandardMaterial({ color: '#2f3a2a', roughness: 1, flatShading: true }), pts.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3();
    pts.forEach(([x, z, sc, inside], i) => {
      const gy = inside ? terrainH(x, z) : Math.max(0, (Math.max(Math.abs(x), Math.abs(z)) - HALF - 2) * 0.25);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6);
      s.set(sc, sc * (0.9 + R() * 0.4), sc); v.set(x, gy - 0.2, z);
      m.compose(v, q, s); tI.setMatrixAt(i, m); cI.setMatrixAt(i, m);
      cI.setColorAt(i, new THREE.Color().setHSL(0.25 + R() * 0.06, 0.2 + R() * 0.1, 0.16 + R() * 0.08));
      if (inside) this.B(x - 0.3, gy - 0.5, z - 0.3, x + 0.3, gy + 4, z + 0.3, 'wood', { visible: false });
    });
    tI.castShadow = cI.castShadow = true; cI.receiveShadow = true;
    this.scene.add(tI, cI);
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
