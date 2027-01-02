// ============================================================
// GREYZONE — PBR surface textures (wave 5: realistic surfaces)
//
// Real CC0 texture sets (Poly Haven / ambientCG, see public/textures/CREDITS.txt)
// layered on top of the procedural canvas materials of world.js / maps / cover.js.
//
// Each set lives in public/textures/<set>/ as 1K JPGs:
//   color.jpg  — albedo (sRGB)
//   normal.jpg — tangent-space normal, OpenGL convention (+Y up)
//   arm.jpg    — R = ambient occlusion, G = roughness, B = metalness (unused)
//
// How it works
//   registerSurface(mat, set, opts) binds a MeshStandardMaterial whose `map` is a
//   procedural canvas texture to a PBR set. With quality.pbr on (medium/high) the
//   set is loaded lazily; when ready the canvas texture's *source* is swapped for
//   the photo albedo (so every material / mesh that borrowed `M.x.map` follows),
//   its repeat is rescaled to the set's real-world size and the material gets
//   normalMap + roughnessMap + aoMap. Low quality (or a failed load) keeps the
//   original canvas look untouched. Nothing is cloned per mesh: one colour
//   texture + one normal + one ARM texture per binding, shared by all batches.
// ============================================================
import * as THREE from 'three';

const ROOT = ((import.meta.env && import.meta.env.BASE_URL) || '/') + 'textures/';

/** tile: metres covered by one texture tile in the real world. */
export const SURFACE_SETS = {
  concrete: { tile: 2.0 },
  concrete_dark: { tile: 2.0 },
  brick: { tile: 2.5 },
  metal: { tile: 2.7 },
  rust: { tile: 2.2 },
  container: { tile: 2.4 },
  paint: { tile: 2.0 },
  wood: { tile: 1.8 },
  asphalt: { tile: 3.0 },
  sandbag: { tile: 0.55 },   // hessian weave (27 cm) shown at 2× so the weave still reads at range
  tarp: { tile: 0.8 },
  floor: { tile: 2.0 },
  slab: { tile: 3.0 },
  ceiling: { tile: 3.6 },       // 6 x 6 panels of 60 cm
  tile_light: { tile: 3.0 },
  tile_station: { tile: 1.5 },
  wall_tile: { tile: 2.2 },     // real 1.27 m; enlarged so the small glazed tiles don't shimmer
  ground: { tile: 2.2 },
  gravel: { tile: 2.6 },
  // 灰沢ダム (src/maps/dam-kit.js)
  dam_concrete: { tile: 3.0 }, mossy_wall: { tile: 2.6 }, sugi_bark: { tile: 1.1 }, steel_paint: { tile: 2.2 }, stone_wall: { tile: 2.4 }, plank_siding: { tile: 1.9 }, cedar_wall: { tile: 1.7 }, plank_floor: { tile: 2.0 }, tatami: { tile: 1.8 }, slate_roof: { tile: 2.0 }, kawara: { tile: 2.6 }, plaster: { tile: 2.6 },
};

let renderer = null, maxAniso = 8, scene = null;
let pbrOn = false;
const sets = new Map();       // name → { color, normal, arm, ready, failed, promise }
const bindings = new Map();   // colour texture → binding
const pending = new Set();
let warmTimer = 0;

/** Medium/high quality use PBR, low keeps the canvas textures. `quality.pbr` wins when present. */
export function wantsPBR(q) {
  if (!q) return true;
  if (typeof q.pbr === 'boolean') return q.pbr;
  return (q.shadow ?? 2048) >= 2048;
}

/** Give the module the renderer (anisotropy, texture pre-upload) and the scene (shader pre-warm). */
export function initSurfaces(r, sc = null) {
  renderer = r || renderer;
  scene = sc || scene;
  try { maxAniso = Math.min(16, renderer?.capabilities?.getMaxAnisotropy?.() || 8); } catch (e) { maxAniso = 8; }
  for (const s of sets.values()) if (s.ready) for (const t of [s.color, s.normal, s.arm]) t.anisotropy = maxAniso;
  for (const b of bindings.values()) if (b.on) refreshBinding(b);
}

/** Switch every registered material between canvas (low) and PBR (medium/high). */
export function setSurfaceQuality(q) {
  const on = wantsPBR(q);
  if (on === pbrOn && bindings.size) return;
  pbrOn = on;
  for (const b of bindings.values()) {
    if (on) loadSet(b.set);
    applyBinding(b);
  }
}
export const surfacesPBR = () => pbrOn;
/** Sets still on their way (their materials show the simple look until then). */
export const surfacesWaiting = () => pending.size;

function loadTex(url, srgb) {
  return new Promise((resolve, reject) => {
    new THREE.TextureLoader().load(url, (t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = maxAniso;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      resolve(t);
    }, undefined, () => reject(new Error('texture load failed: ' + url)));
  });
}

/** 取れなかった面の画像を取り直す（読み込み画面の「もう一度読み込む」）。 */
export function retrySurfaces() {
  const names = [...sets].filter(([, s]) => s.failed).map(([n]) => n);
  for (const n of names) sets.delete(n);
  return Promise.all(names.map(loadSet));
}

function loadSet(name) {
  let s = sets.get(name);
  if (s) return s.promise;
  s = { ready: false, failed: false };
  sets.set(name, s);
  pending.add(name);
  const base = ROOT + name + '/';
  s.promise = Promise.all([loadTex(base + 'color.jpg', true), loadTex(base + 'normal.jpg', false), loadTex(base + 'arm.jpg', false)])
    .then(([color, normal, arm]) => {
      Object.assign(s, { color, normal, arm, ready: true });
      pending.delete(name);
      for (const b of bindings.values()) if (b.set === name) applyBinding(b);
      if (renderer?.initTexture) for (const t of [color, normal, arm]) { try { renderer.initTexture(t); } catch (e) { /* */ } }
      scheduleWarm();
    })
    .catch((e) => { s.failed = true; pending.delete(name); console.warn('[surfaces] ' + e.message + ' — keeping procedural texture'); });
  return s.promise;
}

/** Once all pending sets arrived, compile the new shader variants while the menu is up (no hitch at raid start). */
function scheduleWarm() {
  clearTimeout(warmTimer);
  if (pending.size || !renderer || !scene) return;
  warmTimer = setTimeout(() => {
    try {
      const cam = new THREE.PerspectiveCamera(70, 1.6, 0.1, 1000);
      const par = renderer.extensions?.has?.('KHR_parallel_shader_compile');
      const p = par && renderer.compileAsync ? renderer.compileAsync(scene, cam) : renderer.compile(scene, cam);
      p?.catch?.(() => {});
    } catch (e) { /* pre-warm is best effort */ }
  }, 50);
}

/**
 * Bind a material (its current `map` = procedural canvas texture) to a PBR set.
 * opts:
 *   uvm     metres per UV unit of the geometry using it (World.B default uvs 0.25 → 4)
 *   rough   roughness multiplier on the ARM roughness channel (default 1)
 *   normal  normalScale (default 1)
 *   ao      aoMapIntensity (default 1, 0 = no AO map)
 *   tint    colour multiplier (number or [r,g,b], linear) applied on top of the original colour
 *   metal   metalness override in PBR mode
 *   compose (img) → canvas: build the albedo from the photo (e.g. HESCO wire grid over hessian)
 *   detail  extra repeat of normal/ARM relative to the albedo (with compose)
 */
export function registerSurface(mat, set, opts = {}) {
  if (!mat || !SURFACE_SETS[set]) return;
  let tex = mat.map;
  if (!tex) return;
  let b = bindings.get(tex);
  if (!b) {
    const uvm = opts.uvm ?? 4;
    b = {
      tex, set, opts, on: false, mats: new Map(),
      lowSource: tex.source, lowAniso: tex.anisotropy, base: tex.repeat.clone(),
      scale: opts.compose ? 1 : uvm / SURFACE_SETS[set].tile,
      normal: null, arm: null, pbrSource: null,
    };
    bindings.set(tex, b);
  }
  if (!b.mats.has(mat)) {
    b.mats.set(mat, {
      opts,
      low: { roughness: mat.roughness, metalness: mat.metalness, color: mat.color.clone(), normalMap: mat.normalMap, roughnessMap: mat.roughnessMap, aoMap: mat.aoMap },
      on: false,
    });
  }
  if (pbrOn) loadSet(set);
  applyBinding(b);
}

/** Set the *base* (canvas) repeat of a registered texture; PBR scale is applied on top. */
export function setSurfaceRepeat(tex, x, y = x) {
  const b = bindings.get(tex);
  if (!b) { tex.repeat.set(x, y); return; }
  b.base.set(x, y);
  const k = b.on ? b.scale : 1;
  tex.repeat.set(x * k, y * k);
  syncDetail(b);
}

function syncDetail(b) {
  const d = b.opts.detail || 1;
  if (d !== 1 && b.normal) { b.normal.repeat.copy(b.tex.repeat).multiplyScalar(d); b.arm.repeat.copy(b.normal.repeat); }
}

function applyBinding(b) {
  const s = sets.get(b.set);
  const want = pbrOn && !!s?.ready;
  if (want && !b.normal) {
    // per-binding views of the shared images (same Source → same GPU texture)
    b.normal = s.normal.clone(); b.arm = s.arm.clone();
    if ((b.opts.detail || 1) === 1) { b.normal.repeat = b.tex.repeat; b.arm.repeat = b.tex.repeat; }   // share the Vector2: one repeat drives all three maps
    b.normal.offset = b.tex.offset; b.arm.offset = b.tex.offset;
    if (b.opts.compose) {
      try {
        const c = b.opts.compose(s.color.image);
        b.pbrSource = new (THREE.TextureSource || THREE.Source)(c);
      } catch (e) { b.pbrSource = s.color.source; }
    } else b.pbrSource = s.color.source;
  }
  if (want !== b.on) {
    const t = b.tex;
    t.dispose();                                   // free the GL texture of the old image (sizes differ)
    t.source = want ? b.pbrSource : b.lowSource;
    t.anisotropy = want ? maxAniso : b.lowAniso;
    t.repeat.set(b.base.x * (want ? b.scale : 1), b.base.y * (want ? b.scale : 1));
    t.needsUpdate = true;
    b.on = want;
    syncDetail(b);
  }
  for (const [mat, e] of b.mats) applyMat(b, mat, e, want);
}

function refreshBinding(b) {
  b.tex.anisotropy = b.on ? maxAniso : b.lowAniso;
  if (b.normal) { b.normal.anisotropy = maxAniso; b.arm.anisotropy = maxAniso; }
}

function applyMat(b, mat, e, on) {
  if (e.on === on) return;
  const o = e.opts, L = e.low;
  if (on) {
    mat.normalMap = b.normal;
    const n = o.normal ?? 1; mat.normalScale.set(n, n);
    mat.roughnessMap = b.arm;
    mat.roughness = o.rough ?? 1;
    mat.aoMap = (o.ao ?? 1) > 0 ? b.arm : null;     // three r15x+: aoMap samples `uv` (texture.channel 0) — no uv2 needed
    mat.aoMapIntensity = o.ao ?? 1;
    mat.color.copy(L.color);
    if (o.tint != null) { if (Array.isArray(o.tint)) mat.color.multiply(new THREE.Color(o.tint[0], o.tint[1], o.tint[2])); else mat.color.multiplyScalar(o.tint); }
    if (o.metal != null) mat.metalness = o.metal;
  } else {
    mat.normalMap = L.normalMap; mat.roughnessMap = L.roughnessMap; mat.aoMap = L.aoMap;
    mat.roughness = L.roughness; mat.metalness = L.metalness; mat.color.copy(L.color);
  }
  mat.needsUpdate = true;
  e.on = on;
}

// ------------------------------------------------------------ compose helpers
/** HESCO basket face: hessian photo tiled 4×4 (≈25 cm weave per cell), tan geotextile tint, damp streaks, welded wire grid. */
export function composeHesco(img) {
  const S = 1024, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.filter = 'grayscale(0.75) brightness(1.1)';   // geotextile: duller and greener than raw hessian
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) g.drawImage(img, x * S / 4, y * S / 4, S / 4, S / 4);
  g.filter = 'none';
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = '#b3a98a'; g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = 'source-over';
  let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(70,58,40,${0.08 + r() * 0.14})`; g.fillRect(r() * S, 0, 12 + r() * 40, S); }
  g.strokeStyle = 'rgba(40,43,40,0.9)'; g.lineWidth = 9;
  for (let i = 0; i <= 4; i++) { const p = (i * S) / 4; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, S); g.stroke(); g.beginPath(); g.moveTo(0, p); g.lineTo(S, p); g.stroke(); }
  g.strokeStyle = 'rgba(150,155,150,0.55)'; g.lineWidth = 3;
  for (let i = 0; i <= 4; i++) { const p = (i * S) / 4 - 2; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, S); g.stroke(); g.beginPath(); g.moveTo(0, p); g.lineTo(S, p); g.stroke(); }
  return c;
}

/** Sandbag courses: hessian photo tiled 6×6 (≈28 cm per bag course at uvs 0.6), dark seams between courses and staggered bag ends. */
export function composeSandbag(img) {
  const S = 1024, N = 6, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d'), u = S / N;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) g.drawImage(img, x * u, y * u, u, u);
  let seed = 11; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < N; y++) {
    const gr = g.createLinearGradient(0, y * u, 0, (y + 1) * u);   // each course bulges: lit middle, shaded top/bottom
    gr.addColorStop(0, 'rgba(30,24,16,0.55)'); gr.addColorStop(0.18, 'rgba(30,24,16,0)'); gr.addColorStop(0.75, 'rgba(30,24,16,0)'); gr.addColorStop(1, 'rgba(30,24,16,0.6)');
    g.fillStyle = gr; g.fillRect(0, y * u, S, u);
    const off = (y % 2) * u * 1.2;
    for (let x = off; x < S + u; x += u * 2.4) { g.fillStyle = 'rgba(30,24,16,0.45)'; g.fillRect((x % S) - 3, y * u + 4, 6 + r() * 4, u - 8); }
  }
  return c;
}

// ------------------------------------------------------------ room materials (hideout3d)
const _roomTex = new Map();
/**
 * PBR maps for a material whose geometry UVs are already world-scaled (uvsMetres per UV unit),
 * e.g. the 3D hideout room. No-op with PBR off; if the set is still loading it is applied on arrival.
 * mult: sRGB brightness ratio applied to the material colour (photo albedo vs. the old canvas).
 */
export function applyRoomSurface(mat, set, uvsMetres, q, opts = {}) {
  if (!mat || !SURFACE_SETS[set] || !wantsPBR(q)) return false;
  const s = sets.get(set);
  if (!s?.ready) { loadSet(set).then(() => sets.get(set)?.ready && applyRoomSurface(mat, set, uvsMetres, q, opts)); return false; }
  if (mat.userData.gzSurface === set) return true;
  const k = uvsMetres / SURFACE_SETS[set].tile, key = set + ':' + k.toFixed(3);
  let T = _roomTex.get(key);
  if (!T) {
    T = { color: s.color.clone(), normal: s.normal.clone(), arm: s.arm.clone() };
    for (const t of Object.values(T)) t.repeat.set(k, k);
    _roomTex.set(key, T);
  }
  mat.map = T.color; mat.normalMap = T.normal; mat.roughnessMap = T.arm; mat.aoMap = T.arm;
  mat.roughness = opts.rough ?? 1;
  const n = opts.normal ?? 1; mat.normalScale.set(n, n);
  if (opts.mult) mat.color.multiplyScalar(Math.pow(opts.mult, 2.2));
  mat.userData.gzSurface = set;
  mat.needsUpdate = true;
  return true;
}

/** 3D hideout room (src/hideout3d.js): concrete shell, dark concrete, floor and painted walls. */
export function applyRoomSurfaces(M, q) {
  if (!M || !wantsPBR(q)) return;
  applyRoomSurface(M.conc, 'concrete', M.conc?.userData.uvs || 2.2, q, { mult: 1.15 });
  applyRoomSurface(M.concD, 'concrete_dark', M.concD?.userData.uvs || 2.5, q, { mult: 1.5 });
  applyRoomSurface(M.floor, 'floor', M.floor?.userData.uvs || 2, q, { mult: 1.5 });
  applyRoomSurface(M.paint, 'paint', M.paint?.userData.uvs || 2.2, q, { mult: 0.66, normal: 0.6 });
}
