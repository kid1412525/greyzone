// The page behind tools/gear/wear.mjs: the gear models on a soldier of the game, in the poses of the game.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { studio, BOXES, LAMPS } from '/src/ui/studio.js';
import { CharView, charAtlas } from '/src/chars/view.js';
import { heroOutfit, outfit } from '/src/chars/wardrobe.js';
import { loadChars, loadMore, missing, mergeParts, place as placeOn } from '/src/chars/assets.js';
import { B } from '/src/chars/rig.js';
import { place, off, refine, slim, nape, tuck, HIGH, NAPE } from '/src/chars/gear/fit.js';
import { GearBones } from '/src/chars/gear/bones.js';
import { weigh } from '/src/chars/gear/weigh.js';

const W = 620, H = 900, R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.setPixelRatio(1); R.setSize(W, H, false); R.setClearColor(0x23282b, 1);
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.25; R.shadowMap.enabled = true; document.body.append(R.domElement);
const scene = new THREE.Scene(); studio(R, scene, { boxes: BOXES, lamps: LAMPS }); scene.environmentIntensity = 0.55;
{ const s = new THREE.SpotLight(0xfff2e2, 46, 12, 0.5, 0.9, 1.5); s.position.set(1.8, 3.6, 3.4); s.target.position.set(0, 0.9, 0); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.0005; s.shadow.normalBias = 0.01; const b = new THREE.SpotLight(0xbfd2ff, 40, 12, 0.5, 0.9, 1.5); b.position.set(-2, 3.2, -3.2); b.target.position.set(0, 1, 0); scene.add(s, s.target, b, b.target); window.lights = [s, b]; }
const floor = new THREE.Mesh(new THREE.CircleGeometry(1.1, 64), new THREE.MeshStandardMaterial({ color: 0x3a3f41, roughness: 0.95 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const cam = new THREE.PerspectiveCamera(26, W / H, 0.05, 40), ld = new GLTFLoader(), root = new THREE.Group(); scene.add(root);
const TYPE = { ar: 'armor', hm: 'helmet', rig: 'rig', bp: 'backpack' };
const files = new Map(), glb = async (id, dir = '/art/gear') => { const key = dir + id; if (!files.has(key)) files.set(key, await new Promise((ok, no) => ld.load(`${dir}/${id}.glb?${Date.now()}`, (g) => { let m; g.scene.traverse((o) => { if (o.isMesh) m = o; }); ok(m); }, undefined, no))); return files.get(key); };
let V = null, GB = null, worn = [], bare = null, O = null;

/** Clothes of the lobby figure without the old equipment; gear = ids of the new models. old: keeps what the game draws today. */
window.wear = async ({ gear = [], old = false, gun = 'w_hk416', who = '', dir = undefined }) => {
  V?.dispose(); for (const m of worn) { m.removeFromParent(); m.geometry.dispose(); } worn = []; await loadChars(); const eq = {}; for (const id of gear) eq[TYPE[id.split('_')[0]]] = { id };
  const o = O = who ? outfit({ id: 7, K: { look: who === 'guard' ? '' : who }, kind: who === 'guard' ? 'guard' : '' }) : heroOutfit(old ? eq : {}); if (!old && gear.some((g) => g.startsWith('hm_'))) { o.list = o.list.filter((q) => !/^(headset|hs_)/.test(q.part)); for (const q of o.list) if (q.part.startsWith('h_face')) q.tuck = 1; }
  for (let i = 0, f; i < 8 && (f = missing(o.list)); i++) await loadMore(f); const at = charAtlas(R, false); await loadMore('guns0'); placeOn('');
  V = new CharView({ root, list: o.list, bind: o.bind, gun: gun ? { id: gun } : null, shape: o.shape, style: o.style }); V.mesh.frustumCulled = false; V.wear.level(0); V.wear.soon(0); V.level(0); V.detail = () => {}; root.scale.setScalar(o.scale);
  const bg = mergeParts(at, o.list, 1), g = bg.attributes; bare = { I: bg.index.array, p: g.position.array, n: g.normal, si: g.skinIndex.array, sw: g.skinWeight.array };
  const below = [{ P: bare.p, I: bare.I, si: bare.si, sw: bare.sw }], caps = []; let backZ = -0.15; GB = new GearBones(V.rig, { pack: gear.find((g) => g.startsWith('bp_')) || '' }); if (!old) for (const id of gear) {
    const src = await glb(id, dir), G = id.startsWith('hm_') ? (NAPE[id] ? finer(src.geometry, 0.014, -9) : src.geometry.clone()) : finer(src.geometry), P = Float32Array.from(G.attributes.position.array); const before = P.slice(); const part = place(id, P, G.index.array, below, gear); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); let bad = 0; for (const v of P) if (!Number.isFinite(v)) bad++; if (bad) console.warn(id, 'NaN', bad); { const I = G.index.array; G.setIndex(new THREE.BufferAttribute(I.filter((_, i) => !off(id, part[I[i - i % 3]], gear)), 1)); }
    if (!same(before, P)) { const keep = G.attributes.normal.array.slice(); bend(G, before, P, keep); }
    caps.push({ P, part }); if (id.startsWith('bp_')) { let z = -9; for (let i = 0; i < part.length; i++) if (part[i] === 'sack' && Math.abs(P[i * 3]) < 0.1 && P[i * 3 + 1] > 1.05 && P[i * 3 + 1] < 1.35) z = Math.max(z, P[i * 3 + 2]); if (z > -0.3) GB.back = z; } const w = weigh(id, P, G.index.array, bare, part); if (!id.startsWith('hm_')) below.push({ P, I: G.index.array, ...w, only: (v) => part[v] !== 'cap' && part[v] !== 'collar' && part[v] !== 'eave' }); G.setAttribute('skinIndex', new THREE.BufferAttribute(w.si, 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(w.sw, 4, true));
    const m = new THREE.SkinnedMesh(G, src.material); m.name = id; m.bindMode = THREE.DetachedBindMode; m.bind(GB.skeleton, new THREE.Matrix4()); m.frustumCulled = false; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 2); m.castShadow = m.receiveShadow = true; root.add(m); worn.push(m);
  }
  // the game moves the stock, the free hand and the pack by the thickness of what is worn (CharView.fit): the same with the new models
  if (!old) { const a = [], b = [], c = []; for (const { P } of below) for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; if (x < -0.085 && x > -0.14 && y > 1.34 && y < 1.41 && z > 0.03) a.push(z); if (Math.abs(x) < 0.12 && y > 1.15 && y < 1.36 && z > 0) b.push(z); } const c2 = []; for (const { P } of below) for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i]) < 0.15 && P[i + 1] > 0.98 && P[i + 1] <= 1.15 && P[i + 2] > 0) c2.push(P[i + 2]); const q = (v, k) => v.sort((x, y) => x - y)[Math.floor(v.length * k)]; const d0 = V.wear.depth(2); V.pose.pocket.z = Math.max(V.pose.pocket.z, q(a, 0.85) * 1.01); V.pose.press = Math.max(V.pose.press, q(b, 0.97) - 0.145, Math.min(0.075, (q(c2, 0.97) || 0) - 0.160));   /* full pouches lower down keep the forearms away too */ window.depth = [d0.pocket, V.pose.pocket.z, V.pose.press]; }
  if (!old) { const g = V.mesh.geometry = V.mesh.geometry.clone(), q = Float32Array.from(g.attributes.position.array), I = g.attributes.skinIndex.array; slim(q, I, g.attributes.skinWeight.array, V.rig.b, {}, caps.filter((c) => c.part.tier)); if (gear.some((g) => g.startsWith('hm_'))) nape(q, I); else if (gear.some((g) => HIGH.has(g))) tuck(q, I); g.setAttribute('position', new THREE.BufferAttribute(q, 3)); }
  for (let i = 0; i < 40; i++) { at.step?.(); await new Promise((q) => setTimeout(q, 50)); } return o.list.map((q) => q.part);
};
/** The model with its long triangles cut (refine in fit.js). */
function finer(g, ...o) { const { pairs, I } = refine(g.attributes.position.array, g.index.array, ...o), G = new THREE.BufferGeometry(), n0 = g.attributes.position.count, n = n0 + pairs.length / 2; for (const k of ['position', 'normal', 'uv']) { const a = g.attributes[k], s = a.itemSize, A = new Float32Array(n * s); for (let i = 0; i < n0; i++) for (let e = 0; e < s; e++) A[i * s + e] = a.getComponent(i, e); for (let i = n0; i < n; i++) { const p = pairs[(i - n0) * 2], q = pairs[(i - n0) * 2 + 1]; for (let e = 0; e < s; e++) A[i * s + e] = (A[p * s + e] + A[q * s + e]) / 2; } G.setAttribute(k, new THREE.BufferAttribute(A, s)); } G.setIndex(new THREE.BufferAttribute(I, 1)); return G; }
const same = (a, b) => { const d = b[1] - a[1]; for (let i = 0; i < a.length; i++) if (Math.abs(b[i] - a[i] - (i % 3 === 1 ? d : 0)) > 1e-6) return false; return true; };
/** Normals of the drawn shape: turned by as much as the face around the corner turned. */
function bend(G, A, C, keep) {
  const I = G.index.array, n = A.length / 3, fa = new Float32Array(n * 3), fc = new Float32Array(n * 3), key = new Map(), id = new Uint32Array(n); for (let i = 0; i < n; i++) { const k = `${Math.round(A[i * 3] * 1e5)},${Math.round(A[i * 3 + 1] * 1e5)},${Math.round(A[i * 3 + 2] * 1e5)},${Math.round(keep[i * 3] * 20)},${Math.round(keep[i * 3 + 1] * 20)},${Math.round(keep[i * 3 + 2] * 20)}`; let q = key.get(k); if (q === undefined) key.set(k, q = i); id[i] = q; }
  const face = (P, F, a, b, c) => { const x1 = P[b * 3] - P[a * 3], y1 = P[b * 3 + 1] - P[a * 3 + 1], z1 = P[b * 3 + 2] - P[a * 3 + 2], x2 = P[c * 3] - P[a * 3], y2 = P[c * 3 + 1] - P[a * 3 + 1], z2 = P[c * 3 + 2] - P[a * 3 + 2], x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2; for (const v of [id[a], id[b], id[c]]) { F[v * 3] += x; F[v * 3 + 1] += y; F[v * 3 + 2] += z; } };
  for (let t = 0; t < I.length; t += 3) { face(A, fa, I[t], I[t + 1], I[t + 2]); face(C, fc, I[t], I[t + 1], I[t + 2]); }
  const u = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), N = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const k = id[i]; u.fromArray(fa, k * 3).normalize(); v.fromArray(fc, k * 3).normalize(); w.fromArray(keep, i * 3); if (u.lengthSq() > 0.5 && v.lengthSq() > 0.5) w.applyQuaternion(q.setFromUnitVectors(u, v)); w.toArray(N, i * 3); } G.setAttribute('normal', new THREE.BufferAttribute(N, 3));
}

const POSES = { 立ち: {}, 構え: { aim: 1 }, しゃがみ: { crouch: 1 }, しゃがみ構え: { crouch: 1, aim: 1 }, 走り: { vz: 5.2 }, 上向き: { aim: 1, pitch: 0.6 }, 下向き: { aim: 1, pitch: -0.6 } };
window.pose = (name, t = 2.5) => { const s = { x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, scale: O.scale, aim: 0, crouch: 0, pitch: 0, ...POSES[name] }; V.pose.fresh = true; V.pose.ph = 0; V.pose.idleT = 1; for (let i = 0; i < t * 60; i++) { s.z += s.vz / 60; V.step(1 / 60, s, 2, false, 0); } V.rig.skeleton.update(); GB.update(); if (window.talk) console.warn('lean', name, GB.lean.toFixed(3)); };
const VIEW = { 正面: 0, 左側: 90, 背面: 180, 右側: -90, 斜め前: 35, 斜め後ろ: 145 };
window.look = (v, { close = 0, y = 0, el = 4 } = {}) => { const a = (VIEW[v] ?? v) * Math.PI / 180, e = el * Math.PI / 180, r = close ? 4.6 / close : 4.6, c = new THREE.Vector3(0, y || 0.93, 0); cam.position.set(Math.sin(a) * Math.cos(e) * r, c.y + Math.sin(e) * r, Math.cos(a) * Math.cos(e) * r); cam.lookAt(c); cam.updateMatrixWorld(); for (const [i, L] of window.lights.entries()) { const b = a + (i ? Math.PI + 0.5 : 0.5); L.position.x = Math.sin(b) * 3.8; L.position.z = Math.cos(b) * 3.8; } };
window.shot = (v, o) => { window.look(v, o); R.render(scene, cam); return R.domElement.toDataURL('image/jpeg', 0.93); };

// ---- measured: colours instead of pictures. 1 trunk, 2 arms, 3 head, 4 legs, 5 weapon, 10.. gear
const IDM = new THREE.ShaderMaterial({ uniforms: { g: { value: 0 } }, side: THREE.DoubleSide, vertexShader: `#include <skinning_pars_vertex>
  uniform float g; varying float k; varying float d; void main() {
  #include <skinbase_vertex>
  vec3 transformed = position;
  #include <skinning_vertex>
  vec4 mv = modelViewMatrix * vec4(transformed, 1.); d = -mv.z; gl_Position = projectionMatrix * mv; float b = skinIndex.x; k = g > 0. ? g : b < 4.5 ? 1. : b < 5.5 ? 3. : b < 13.5 ? (b == 6. || b == 10. ? 1. : 2.) : b < 21.5 ? 4. : b < 25.5 ? 2. : b < 27.5 ? 5. : b > 66. ? 5. : b > 36.5 ? 2. : 1.; }`, fragmentShader: `varying float k; varying float d; void main() { gl_FragColor = vec4(floor(k + .5), d, gl_FrontFacing ? 1. : 0., 1.); }` });
const RT = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), BG = new THREE.Color(0);
const ids = (show) => { const old = [V.mesh, ...worn].map((m) => [m, m.material, m.visible]), sc = new THREE.Scene(), buf = new Float32Array(W * H * 4); const at = root.parent; sc.add(root); R.setRenderTarget(RT); R.setClearColor(0, 0); R.autoClear = false; R.clear(); for (const [m] of old) { m.visible = false; m.userData.s = m.castShadow; } for (const m of show) { m.visible = true; m.material = IDM.clone(); m.material.uniforms.g.value = m === V.mesh ? 0 : 10 + worn.indexOf(m); } R.render(sc, cam); R.readRenderTargetPixels(RT, 0, 0, W, H, buf); R.setRenderTarget(null); R.autoClear = true; R.setClearColor(0x23282b, 1); for (const [m, a, v] of old) { if (m.material !== a) { Array.isArray(m.material) || m.material.dispose(); m.material = a; } m.visible = v; } at.add(root); return buf; };
/** Share (per mille) of each piece's outer face where something of the person or of another piece comes through (less than `deep` in front of it). */
window.poke = (v, deep = 0.045) => {
  window.look(v); const body = ids([V.mesh]), one = worn.map((m) => ids([m])), out = {}; const NAME = { 1: '胴', 2: '腕', 3: '頭', 4: '脚' };
  worn.forEach((m, i) => { const A = one[i], r = {}; let n = 0; for (let k = 0; k < A.length; k += 4) { if (!A[k] || !A[k + 2]) continue; n++; const b = body[k], d = A[k + 1] - body[k + 1]; if (b && b < 5 && d > 0.0005 && d < deep) r[NAME[b]] = (r[NAME[b]] || 0) + 1; worn.forEach((w, j) => { if (j !== i && one[j][k]) { const e = A[k + 1] - one[j][k + 1]; if (e > 0.0005 && e < deep) r[w.name] = (r[w.name] || 0) + 1; } }); } for (const q in r) r[q] = +(r[q] / n * 1000).toFixed(1); out[m.name] = r; }); return out;
};
/** Slices through the rest pose: clothes white, gear coloured. rows of { y } or { x }. */
/** The corners of a mesh in the pose of now (slices with posed: 1). */
const posed = (m) => { const g = m.geometry.attributes, P = g.position.array, I = g.skinIndex, W = g.skinWeight, M = m.skeleton.boneMatrices, O = new Float32Array(P.length); for (let i = 0; i < P.length / 3; i++) { let s = 0; for (let e = 0; e < 4; e++) { const w = W.getComponent(i, e), b = I.getComponent(i, e) * 16; if (!w) continue; s += w; for (let k = 0; k < 3; k++) O[i * 3 + k] += w * (M[b + k] * P[i * 3] + M[b + 4 + k] * P[i * 3 + 1] + M[b + 8 + k] * P[i * 3 + 2] + M[b + 12 + k]); } for (let k = 0; k < 3; k++) O[i * 3 + k] /= s || 1; } return O; };
window.slices = (L, half = 0.36) => {
  const c = document.createElement('canvas'), n = L.length, S = 460, col = Math.min(4, n); c.width = S * col; c.height = S * Math.ceil(n / col); const g = c.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, c.width, c.height); const C = { ar: '#ff8a5c', hm: '#ffd166', rig: '#6ee7a0', bp: '#6cb4ff' };
  L.forEach((s, i) => { const ox = (i % col) * S, oy = Math.floor(i / col) * S, ax = s.y !== undefined ? 1 : 0, at = s.y ?? s.x, cy = s.y !== undefined ? 0 : s.c ?? 1.25; g.save(); g.beginPath(); g.rect(ox, oy, S - 2, S - 2); g.clip(); g.fillStyle = '#1a1d1f'; g.fillRect(ox, oy, S, S); g.strokeStyle = '#333'; for (let q = -0.3; q < 0.31; q += 0.1) { const u = ox + S / 2 + q / half * S / 2; g.beginPath(); g.moveTo(u, oy); g.lineTo(u, oy + S); g.moveTo(ox, oy + S / 2 + q / half * S / 2); g.lineTo(ox + S, oy + S / 2 + q / half * S / 2); g.stroke(); }
    const cut = (P, I, colr) => { g.strokeStyle = colr; g.lineWidth = 1.3; g.beginPath(); for (let t = 0; t < I.length; t += 3) { const q = []; for (let e = 0; e < 3; e++) { const a = I[t + e] * 3, b = I[t + (e + 1) % 3] * 3, u = P[a + ax] - at, v = P[b + ax] - at; if (u < 0 === v < 0) continue; const f = u / (u - v), m = (k) => P[a + k] + (P[b + k] - P[a + k]) * f; q.push(ax ? [m(0), m(2)] : [m(2), -(m(1) - cy)]); } if (q.length === 2) { g.moveTo(ox + S / 2 + q[0][0] / half * S / 2, oy + S / 2 + q[0][1] / half * S / 2); g.lineTo(ox + S / 2 + q[1][0] / half * S / 2, oy + S / 2 + q[1][1] / half * S / 2); } } g.stroke(); };
    const at_ = (m) => (s.posed ? posed(m) : m.geometry.attributes.position.array); cut(at_(V.mesh), V.mesh.geometry.index.array, '#dddddd'); for (const m of worn) cut(at_(m), m.geometry.index.array, C[m.name.split('_')[0]]); g.fillStyle = '#fff'; g.font = '16px sans-serif'; g.fillText(JSON.stringify(s), ox + 6, oy + 18); g.restore(); });
  return c.toDataURL('image/jpeg', 0.9);
};
/** The clothes at rest, to try fit.js without a page. */
window.dump = () => JSON.stringify({ p: [...bare.p].map((v) => +v.toFixed(5)), I: [...bare.I], si: [...bare.si], sw: [...bare.sw], b: V.rig.b.map((v) => v.toArray()) });
document.title = 'ready';
