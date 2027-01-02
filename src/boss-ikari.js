// ============================================================
// GREYZONE — 荷役頭「大錨」 (灰浦港・臨港の空き地): every load that left this harbour went over his head. The harbour is closed; the loads still swing.
// Fighting style: what hangs on his cranes.
//  • 旋回クレーン — up to three slewing cranes stand up round his post (they stand on ballast, run out their own mast and sling a bin of old
//    chain). Until it is used a bin hangs a hand above the ground: it stops rounds and bodies, his and yours.
//  • 振り — he takes the controls in both hands. The bin goes up and round, a band on the ground shows the whole way it will take and which way;
//    when the band is full the bin comes through, close over the ground. Out of the band – towards the mast or away from it – nothing happens.
//    Whoever is hit is thrown along (wearDown: it never kills). It makes no difference between you and his own men.
//  • フック — the yellow block above the bin can be shot: the slings let go, the bin falls where it is, on whoever stands there, and stays
//    as cover until the hook comes down for it again. He staggers if he had it in his hands.
//  • Badly hurt he lets it come back the same way once more.
// Everything that hangs, hangs on a rope from a trolley on a jib on a mast on the ground. Where the jib, the ropes or the bin would touch something he has no crane / no swing.
// Debug: game.bosses.spawnSquad('ikr') on 灰浦港.
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { KINDS } from './bots.js';
import { BOSSES, AI, LOOT, BOSS_BAG, COMBAT } from './bosses.js';
import { BOSS_KINDS } from './goals.js';
import { registerSfx } from './audio.js';
import { rand, pick, clamp, damp, lerp, canvasTexture } from './utils.js';
import { kitAdd, BONE as B, S3, piece, halo, wearProp, slow, ail, wearDown, hdist, mark, unmark } from './boss-kit.js';
import { PUFF, WISPY, RAGGED } from './fx/puffs.js';

Object.assign(KINDS, {
  b_ikari: {
    name: '荷役頭「大錨」', faction: 'scav', hp: 2.5, aim: 0.025, react: [0.24, 0.44], view: 58, color: 0x4c2a1c, pants: 0x25221f, head: 0x8a6044,
    weapons: [['w_usas', 1]], armor: [['ar_elite', 1]], helmet: [['hm_heavy', 1]], ammo: 'a_12slug',
    hat: 'helmet', burst: [2, 4], courage: 1, boss: true,
  },
  e_ikari: {
    name: '大錨の玉掛け員', faction: 'scav', hp: 1.25, aim: 0.030, react: [0.25, 0.5], view: 56, color: 0x46525a, pants: 0x2c3134, head: 0x8a6c55,
    weapons: [['w_kr556', 3], ['w_vk5', 2], ['w_m1014', 1]], armor: [['ar_plate', 2], ['ar_heavy', 1]], helmet: [['hm_ball', 2], ['hm_bump', 1]],
    hat: 'helmet', burst: [3, 6], courage: 0.92,
  },
});
BOSS_KINDS.b_ikari = '大錨';
BOSS_BAG.ikr = 'bp_ikari';

// Recordings of these names: audio-defs.js. What is here sounds only until they are loaded. One sound for one event; no hammering, no rattling on.
registerSfx('ik_lever', { prio: 4, reverb: 0.15, gain: 0.4, vary: 0.03, ref: 10, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 700 * p, q: 1.4, a: 0.002, d: 0.09, g: 0.3 }); } });
registerSfx('ik_hoist', { prio: 3, reverb: 0.2, gain: 0.35, vary: 0.03, ref: 12, fn(v, t, p) { v.tone(t, { type: 'sine', f: 92 * p, f2: 128 * p, a: 0.25, hold: 0.7, d: 0.5, g: 0.16 }); v.nb(t, { type: 'lowpass', f: 420, a: 0.25, hold: 0.7, d: 0.5, g: 0.06 }); } });
registerSfx('ik_swing', { prio: 5, reverb: 0.2, gain: 0.55, vary: 0.03, ref: 13, fn(v, t, p) { v.nb(t, { type: 'lowpass', f: 240 * p, f2: 760, sweep: 0.6, a: 0.45, d: 0.7, g: 0.42 }); } });
registerSfx('ik_hit', { prio: 6, reverb: 0.2, gain: 0.6, vary: 0.04, ref: 10, fn(v, t, p) { v.tone(t, { type: 'sine', f: 110 * p, f2: 48, a: 0.002, d: 0.3, g: 0.45 }); v.nb(t, { type: 'lowpass', f: 900, a: 0.002, d: 0.16, g: 0.3 }); } });
registerSfx('ik_drop', { prio: 6, reverb: 0.3, gain: 0.7, vary: 0.03, ref: 15, fn(v, t, p) { v.tone(t, { type: 'sine', f: 78 * p, f2: 32, a: 0.002, d: 0.5, g: 0.5 }); v.nb(t, { type: 'lowpass', f: 700, f2: 180, sweep: 0.4, a: 0.002, d: 0.45, g: 0.4 }); } });
registerSfx('ik_slip', { prio: 5, reverb: 0.2, gain: 0.45, vary: 0.04, ref: 11, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 1300 * p, f2: 600, sweep: 0.2, q: 0.9, a: 0.002, d: 0.24, g: 0.3 }); } });

const V3 = THREE.Vector3, _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), UP = new V3(0, 1, 0), ONE = new V3(1, 1, 1);
const LW = 1.70, LH = 1.25;                            // the bin: across, high
const JIB = 9.7, RMIN = 3.4, RMAX = 8.7, TALLS = [8.6, 10.0, 11.4];      // the jibs stand at different heights and pass over each other
const HALF_W = 1.20, HALF_L = 1.15;                    // half of the band the bin sweeps · half of what it hits along its way
const IDLE = 0.35, LOW = 0.30, LIFT = 0.85, CARRY = 2.95;     // bottom of the bin above the ground: waiting, in the middle of a swing, more at both ends of it, on the way round
const HOOK_HP = 5, DOWN = 16, WARN = 2.4, HOLD = 1.25;        // rounds the block takes · seconds a bin lies · least warning · pause before it comes back
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (k) => k * k * (3 - 2 * k);
let CR = [], told = {};
const say = (g, k, s, kind) => { if (told[k]) return; told[k] = true; g.hud.toast?.(s, kind); };

// ---------------------------------------------------------------- what it is made of: paint that has stood by the sea, rust in the corners
const OCH = 0xa67c22, DRK = 0x2b2e2f, CON = 0x77746a, RED = 0x7c2a1b, IRN = 0x3a3a38, BIN = 0x5c2c1e, PALE = 0xb4ad98;
let MT = null;
function mats() {
  if (MT) return MT; const mk = (rough, metal, rust) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal }); m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vOP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vOP; float ikH(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); } float ikN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(ikH(i), ikH(i + vec3(1, 0, 0)), f.x), mix(ikH(i + vec3(0, 1, 0)), ikH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(ikH(i + vec3(0, 0, 1)), ikH(i + vec3(1, 0, 1)), f.x), mix(ikH(i + vec3(0, 1, 1)), ikH(i + vec3(1, 1, 1)), f.x), f.y), f.z); } float ikR;`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n  { float big = ikN(vOP * 2.3) * 0.6 + ikN(vOP * 6.1 + 4.0) * 0.4, run = ikN(vec3(vOP.x * 9.0, vOP.y * 0.9, vOP.z * 9.0)), fine = ikN(vOP * 31.0); ikR = smoothstep(${(0.66 - 0.16 * rust).toFixed(2)}, ${(0.80 - 0.12 * rust).toFixed(2)}, big * 0.62 + run * 0.28 + fine * 0.16); vec3 ru = mix(vec3(0.075, 0.026, 0.010), vec3(0.20, 0.075, 0.022), fine); diffuseColor.rgb = mix(diffuseColor.rgb * (0.74 + 0.34 * big + 0.12 * fine) * (0.86 + 0.22 * run), ru, ikR); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.94, ikR);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor *= 1.0 - ikR;'); }; m.customProgramCacheKey = () => 'ikari' + rust; return m; };
  return (MT = { s: mk(0.62, 0.10, 0.55), m: mk(0.45, 0.65, 0.35), g: new THREE.MeshBasicMaterial({ vertexColors: true }) });
}
function make(L) { const G = new THREE.Group(); for (const k of ['s', 'm', 'g']) { const l = L.filter((q) => q.userData.kind === k); if (!l.length) continue; const m = new THREE.Mesh(mergeGeometries(l), mats()[k]); for (const q of l) q.dispose(); m.castShadow = m.receiveShadow = k !== 'g'; G.add(m); } return G; }
const off = (G) => { if (!G) return; G.parent?.remove(G); G.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); };
/** A round bar from p to q. */
function bar(p, q, r, c, k = 's', n = 6) { _a.set(...p); _b.set(...q); const l = _a.distanceTo(_b), g = new THREE.CylinderGeometry(r, r, l, n); _d.subVectors(_b, _a).divideScalar(l); g.applyMatrix4(_m.compose(_c.addVectors(_a, _b).multiplyScalar(0.5), _q.setFromUnitVectors(UP, _d), ONE)); return piece(g, c, k); }
const box = (w, h, d, c, k, ...p) => piece(new THREE.BoxGeometry(w, h, d), c, k, ...p);
/** Four posts and their bracing, w wide, from y0 to y1. */
function lattice(w, y0, y1, c, step = 0.9) {
  const L = [], h = w / 2, n = Math.max(1, Math.round((y1 - y0) / step)), P = [[-h, -h], [h, -h], [h, h], [-h, h]]; for (const [x, z] of P) L.push(box(0.085, y1 - y0, 0.085, c, 's', x, (y0 + y1) / 2, z));
  for (let i = 0; i < n; i++) { const a = lerp(y0, y1, i / n), b = lerp(y0, y1, (i + 1) / n); for (let j = 0; j < 4; j++) { const p = P[j], q = P[(j + 1) % 4], s = (i + j) % 2; L.push(bar([p[0], s ? a : b, p[1]], [q[0], s ? b : a, q[1]], 0.022, c)); if (i) L.push(bar([p[0], a, p[1]], [q[0], a, q[1]], 0.022, c)); } } return L;
}
function baseGeo() {      // a cross of beams on feet, ballast on it, the lower mast, the switch box
  const L = []; for (const a of [0, Math.PI / 2]) L.push(box(0.26, 0.22, 3.5, DRK, 's', 0, 0.20, 0, 0, a + Math.PI / 4, 0)); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, x = Math.sin(a), z = Math.cos(a); L.push(piece(S3.cyl(0.24, 0.26, 0.07, 14), DRK, 's', x * 1.68, 0.035, z * 1.68), piece(S3.cyl(0.055, 0.055, 0.34, 10), 0x8d9292, 'm', x * 1.68, 0.20, z * 1.68)); }
  for (let i = 0; i < 4; i++) { const x = i % 2 ? 0.80 : -0.80, z = i > 1 ? 0.80 : -0.80; for (let k = 0; k < 2; k++) L.push(piece(S3.box(0.66, 0.37, 0.66, 0.035), k ? 0x827e72 : CON, 's', x, 0.50 + k * 0.385, z, 0, (i * 7 + k * 3) % 5 * 0.012, 0)); L.push(box(0.10, 0.05, 0.10, DRK, 's', x, 1.09, z)); }
  L.push(...lattice(0.94, 0.30, 4.5, OCH), box(1.06, 0.10, 1.06, DRK, 's', 0, 4.48, 0), box(1.06, 0.12, 1.06, DRK, 's', 0, 0.36, 0)); for (let y = 0.7; y < 4.4; y += 0.32) L.push(bar([-0.20, y, 0.50], [0.20, y, 0.50], 0.014, DRK)); for (const x of [-0.20, 0.20]) L.push(bar([x, 0.5, 0.50], [x, 4.45, 0.50], 0.017, DRK));
  L.push(box(0.42, 0.62, 0.20, 0x5f6a64, 's', 0, 1.45, -0.60), box(0.34, 0.50, 0.02, 0x6f7a72, 's', 0, 1.45, -0.71), box(0.05, 0.05, 0.03, 0xd8a038, 'g', 0.10, 1.62, -0.725)); return L;
}
const innerGeo = (l) => [...lattice(0.70, 0, l, OCH), box(0.80, 0.10, 0.80, DRK, 's', 0, l - 0.03, 0)];
function jibGeo() {      // +z is the way it points; y 0 = the rails the trolley runs on
  const L = [], n = 13, z0 = 0.35, T = 0.62; for (const x of [-0.30, 0.30]) L.push(box(0.085, 0.10, JIB - z0, OCH, 's', x, 0.02, (JIB + z0) / 2)); L.push(bar([0, T, z0], [0, T, JIB - 0.5], 0.042, OCH, 's', 8));
  for (let i = 0; i < n; i++) { const a = lerp(z0, JIB - 0.5, i / n), b = lerp(z0, JIB - 0.5, (i + 1) / n), m = (a + b) / 2; for (const x of [-0.30, 0.30]) L.push(bar([x, 0.05, a], [0, T, m], 0.020, OCH), bar([0, T, m], [x, 0.05, b], 0.020, OCH)); L.push(bar([-0.30, 0.02, a], [0.30, 0.02, b], 0.018, OCH)); }
  for (const x of [-0.30, 0.30]) L.push(box(0.10, 0.14, 1.3, RED, 's', x, 0.02, JIB - 0.66)); L.push(box(0.72, 0.16, 0.10, RED, 's', 0, 0.02, JIB), bar([0, T, JIB - 0.5], [0, 0.05, JIB], 0.035, RED));
  // ring, post, tie bars, the short arm with its weight, the winch
  L.push(piece(S3.cyl(0.55, 0.60, 0.20, 26), DRK, 's', 0, -0.13, 0), ...lattice(0.56, -0.02, 2.1, OCH, 0.7), box(0.40, 0.14, 0.40, DRK, 's', 0, 2.14, 0), bar([0, 2.14, 0], [0, T, 6.6], 0.020, IRN, 'm'), bar([0, 2.14, 0], [0, T, 3.4], 0.020, IRN, 'm'));
  for (const x of [-0.34, 0.34]) L.push(box(0.085, 0.12, 3.5, OCH, 's', x, 0.02, -1.95), bar([0, 2.14, 0], [x, 0.08, -3.3], 0.020, IRN, 'm')); for (let z = -0.8; z > -3.6; z -= 0.55) L.push(box(0.68, 0.05, 0.05, OCH, 's', 0, 0.02, z));
  for (let i = 0; i < 3; i++) L.push(piece(S3.box(0.92, 1.05, 0.27, 0.03), i % 2 ? CON : 0x827e72, 's', 0, -0.25, -3.02 - i * 0.29)); L.push(box(0.96, 0.10, 0.94, DRK, 's', 0, 0.32, -3.31));
  L.push(piece(S3.cyl(0.19, 0.19, 0.44, 18), IRN, 'm', 0, 0.30, -1.55, 0, 0, Math.PI / 2), piece(S3.cyl(0.25, 0.25, 0.05, 18), DRK, 's', 0.24, 0.30, -1.55, 0, 0, Math.PI / 2), piece(S3.cyl(0.25, 0.25, 0.05, 18), DRK, 's', -0.24, 0.30, -1.55, 0, 0, Math.PI / 2), piece(S3.box(0.30, 0.32, 0.42, 0.03), 0x5f6a64, 's', 0, 0.26, -2.05), piece(S3.sph(0.055), 0xff4a28, 'g', 0, 2.27, 0)); return L;
}
const trolleyGeo = () => { const L = [box(0.50, 0.12, 0.62, DRK, 's', 0, -0.13, 0)]; for (const x of [-0.30, 0.30]) for (const z of [-0.22, 0.22]) L.push(piece(S3.cyl(0.075, 0.075, 0.05, 14), IRN, 'm', x * 1.18, -0.02, z, 0, 0, Math.PI / 2), box(0.03, 0.16, 0.10, DRK, 's', x * 1.05, -0.08, z)); for (const x of [-0.11, 0.11]) L.push(piece(S3.cyl(0.09, 0.09, 0.035, 16), IRN, 'm', x, -0.19, 0, 0, 0, Math.PI / 2)); return L; };
/** The hook and its block. Its middle is y 0. */
function hookGeo() {
  const L = []; for (const x of [-0.10, 0.10]) L.push(piece(S3.box(0.045, 0.50, 0.36, 0.02), OCH, 's', x, 0.02, 0), box(0.05, 0.10, 0.365, 0x1e2021, 's', x, 0.10, 0), box(0.05, 0.10, 0.365, 0x1e2021, 's', x, -0.10, 0)); L.push(piece(S3.cyl(0.155, 0.155, 0.11, 22), IRN, 'm', 0, 0.06, 0, 0, 0, Math.PI / 2), piece(S3.cyl(0.035, 0.035, 0.27, 12), 0x8d9292, 'm', 0, 0.06, 0, 0, 0, Math.PI / 2), piece(S3.cyl(0.05, 0.06, 0.12, 12), 0x8d9292, 'm', 0, -0.28, 0));
  L.push(piece(S3.tube([[0, -0.32, 0], [0, -0.40, 0.01], [0, -0.46, 0.09], [0, -0.55, 0.10], [0, -0.61, 0.02], [0, -0.58, -0.08], [0, -0.50, -0.11]], 0.030, 22), 0x6c4a1c, 'm')); return L;
}
/** The bin: ribbed plates, a rim, four lugs, old anchor chain up to the edge. */
function binGeo() {
  const h = LW / 2, L = [box(LW, 0.10, LW, 0x3f2016, 's', 0, 0.09, 0)]; for (const s of [-1, 1]) { L.push(box(LW, LH - 0.14, 0.05, BIN, 's', 0, LH / 2 + 0.05, s * (h - 0.045)), box(0.05, LH - 0.14, LW, BIN, 's', s * (h - 0.045), LH / 2 + 0.05, 0), box(LW + 0.04, 0.10, 0.10, 0x6c3a26, 's', 0, LH - 0.05, s * (h - 0.03)), box(0.10, 0.10, LW + 0.04, 0x6c3a26, 's', s * (h - 0.03), LH - 0.05, 0)); for (const q of [-0.80, 0.80]) L.push(box(0.09, LH - 0.06, 0.09, 0x4a2418, 's', q, LH / 2 + 0.03, s * (h - 0.02)), box(0.09, LH - 0.06, 0.09, 0x4a2418, 's', s * (h - 0.02), LH / 2 + 0.03, q)); for (const q of [-0.55, 0.55]) L.push(box(0.16, 0.06, LW - 0.05, 0x2a1710, 's', q, 0.03, 0)); }
  L.push(box(LW - 0.14, 0.06, LW - 0.14, 0x1d1714, 's', 0, LH - 0.30, 0)); for (let i = 0; i < 46; i++) { const a = i * 2.39996, r = Math.sqrt((i + 0.5) / 46) * 0.70, y = LH - 0.20 + 0.13 * (1 - (r / 0.72) ** 2) + (i * 7 % 5) * 0.012; L.push(piece(new THREE.TorusGeometry(0.105, 0.030, 6, 14).scale(1, 1.45, 1), i % 3 ? 0x4a3a30 : 0x39332e, 'm', Math.sin(a) * r, y, Math.cos(a) * r, 1.15 + (i % 4) * 0.18, 0, a * 1.7)); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) L.push(piece(new THREE.TorusGeometry(0.065, 0.022, 7, 16), 0x8d9292, 'm', x * (h - 0.10), LH + 0.045, z * (h - 0.10), 0, Math.PI / 4 * (x * z), 0)); return L;
}
let SIGN = null;
const signMat = () => (SIGN ||= new THREE.MeshStandardMaterial({ roughness: 0.72, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, map: canvasTexture(512, (c, w, h) => {
  c.clearRect(0, 0, w, h); c.save(); c.beginPath(); c.rect(0, 300, w, 76); c.clip(); c.fillStyle = '#b98a22'; c.fillRect(0, 300, w, 76); c.fillStyle = '#1c1b19'; for (let x = -80; x < w; x += 84) { c.beginPath(); c.moveTo(x, 376); c.lineTo(x + 42, 376); c.lineTo(x + 118, 300); c.lineTo(x + 76, 300); c.fill(); } c.restore();
  c.fillStyle = '#c9c1a8'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 92px "Hiragino Sans","Noto Sans JP",sans-serif'; c.fillText('吊り荷注意', w / 2, 96); c.font = '700 46px "Hiragino Sans","Noto Sans JP",sans-serif'; c.fillText('下に入るな  1.8 t', w / 2, 196);
  c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { c.globalAlpha = 0.25 + (i % 7) * 0.1; const x = (i * 197.3) % w, y = (i * 89.7) % h, r = 1 + (i % 5) * 1.3; c.beginPath(); c.ellipse(x, y, r * 2.2, r, i, 0, 7); c.fill(); } }, { w: 512, h: 384 }) }));
const signGeo = () => mergeGeometries([0, 1, 2, 3].map((i) => new THREE.PlaneGeometry(1.44, 1.08).translate(0, 0.62, LW / 2 - 0.016).rotateY(i * Math.PI / 2)));

// ---------------------------------------------------------------- a crane
const shut = (nav, x, z, h) => { const L = []; for (let i = -h; i <= h + 0.01; i += nav.res / 2) for (let j = -h; j <= h + 0.01; j += nav.res / 2) { const k = nav.idx(x + i, z + j); if (k >= 0 && nav.walk[k]) { nav.walk[k] = 0; L.push(k); } } return L; };
const open = (C) => { if (C.cells) for (const k of C.cells) C.nav.walk[k] = 1; C.cells = null; };
const rig = (o, C) => { o.x = C.x + Math.sin(C.la) * C.lR; o.y = C.y + C.h; o.z = C.z + Math.cos(C.la) * C.lR; return o; };
function crane(g, b, s, i) {
  const H1 = TALLS[i], inner = H1 - 4.25, nav = b.mgr.nav, G = new THREE.Group(), base = make(baseGeo()), mast = make(innerGeo(inner)), top = make(jibGeo()), cart = make(trolleyGeo()), hook = make(hookGeo()), bin = make(binGeo()); top.add(cart); bin.add(new THREE.Mesh(signGeo(), signMat())); base.rotation.y = s.a; mast.rotation.y = s.a;
  const ropes = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), mats().m, 6); ropes.frustumCulled = false; ropes.castShadow = true; for (let k = 0; k < 6; k++) ropes.setColorAt(k, new THREE.Color(0x4a4d4d)); const col = new Float32Array(ropes.geometry.attributes.position.count * 3).fill(1); ropes.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  G.add(base, mast, top, hook, bin, ropes); base.position.set(s.x, s.y, s.z); g.scene.add(G); const lamp = halo(0xff9a2e, 0.8, 0); g.scene.add(lamp); bin.rotation.y = 0;
  const C = { g, b, i, x: s.x, y: s.y, z: s.z, H0: Math.max(4.95, inner + 0.5), H1, H: 0, G, mast, top, cart, hook, bin, ropes, lamp, inner, nav, st: 'rise', k: 0, t: 0, a: s.a, R: s.R, la: s.a, lR: s.R, h: 0, hookY: 0, on: false, hp: HOOK_HP, arc: null, vy: 0, kick: 0, tilt: new V3(0, 1, 0), box: null, boxes: [], cells: null, foot: null };
  const A = (...q) => C.boxes.push(g.phys.addBox(...q, 'metal', { noNav: true })); A(s.x - 1.16, s.y, s.z - 1.16, s.x + 1.16, s.y + 1.08, s.z + 1.16); A(s.x - 0.52, s.y + 1.08, s.z - 0.52, s.x + 0.52, s.y + 4.5, s.z + 0.52); A(s.x - 0.38, s.y + 4.5, s.z - 0.38, s.x + 0.38, s.y + H1, s.z + 0.38); C.phys = g.phys; C.foot = shut(nav, s.x, s.z, 1.55);
  C.tag = mark({ x: s.x, y: -99, z: s.z, r: 0.30, hit: (am, by) => { if (by === g.player) struck(g, C, by); } }); rig(_a, C); C.box = g.phys.addBox(_a.x - LW / 2, _a.y, _a.z - LW / 2, _a.x + LW / 2, _a.y + LH, _a.z + LW / 2, 'metal', { noNav: true }); C.cells = shut(nav, _a.x, _a.z, LW / 2 + 0.3); CR.push(C); return C;
}
function endCrane(C) { off(C.G); C.ropes.dispose(); C.lamp.parent?.remove(C.lamp); C.lamp.material.dispose(); unmark(C.tag); endArc(C); open(C); for (const k of C.foot) C.nav.walk[k] = 1; C.phys.drop([...C.boxes, C.box]); const i = CR.indexOf(C); if (i >= 0) CR.splice(i, 1); }
/** The box that stops rounds and bodies goes where the bin is; while the bin flies it is out of the way (strike() does the rest). */
function follow(C) { const b = C.box, fly = C.st === 'swing'; rig(_a, C); const y = fly ? -60 : _a.y; C.phys.shift(b, _a.x - (b.x0 + b.x1) / 2, _a.z - (b.z0 + b.z1) / 2); b.y0 = y; b.y1 = y + LH; }

// ---------------------------------------------------------------- where a crane can stand, where a bin can go
const spotOf = (C, a, R, o = {}) => { o.x = C.x + Math.sin(a) * R; o.z = C.z + Math.cos(a) * R; return o; };
/** Nothing in the way of the bin close over the ground, nor of its ropes above. */
function clear(g, C, a, R) { for (const d of [-0.85, 0, 0.85]) { const p = spotOf(C, a, R + d, _a); if (!g.phys.free(p.x, p.z, 0.42, C.y + 0.22, C.y + 3.2) || Math.abs(g.phys.groundAt(p.x, p.z, 0.2, C.y + 0.6) - C.y) > 0.22) return false; if (!d && !g.phys.free(p.x, p.z, 0.35, C.y + 3.2, C.y + C.H1 - 0.3)) return false; } return true; }
const carry = (g, C, a, R) => { const p = spotOf(C, a, R, _a); return g.phys.free(p.x, p.z, 1.15, C.y + CARRY - 0.4, C.y + CARRY + 2.2) && g.phys.free(p.x, p.z, 0.35, C.y + CARRY + 2, C.y + C.H1 - 0.3); };
/** Would this crane, its jib at angle a and its ropes at R, touch another one? */
function tangled(C, a, R) { const p = spotOf(C, a, R, _b); for (const o of CR) { if (o === C) continue; const q = rig(_c, o), cross = (K, ang, x, z) => { const dx = x - K.x, dz = z - K.z, along = dx * Math.sin(ang) + dz * Math.cos(ang); return along > -3.8 && along < JIB + 0.4 && Math.abs(dx * Math.cos(ang) - dz * Math.sin(ang)) < 0.9; }; if (o.H1 > C.H1 && cross(C, a, q.x, q.z)) return true; if (C.H1 > o.H1 && cross(o, o.a, p.x, p.z)) return true; if (Math.hypot(p.x - q.x, p.z - q.z) < 2.7) return true; } return false; }
/** Up to n places: level ground for the feet, the whole circle of the jib free, much of the ground below it free, apart from each other. */
function yards(g, b, n) {
  const nav = b.mgr.nav, H = b.home || b.pos, L = [], F = g.phys; for (let t = 0; t < 420 && L.length < 14; t++) {
    const a = rand(0, 6.28), r = rand(4.5, 17), k = nav.nearestWalkable(H.x + Math.sin(a) * r, H.z + Math.cos(a) * r, 2); if (k < 0) continue; const c = nav.center(k), y = F.groundAt(c.x, c.z, 0.2, b.pos.y + 1); if (Math.abs(y - b.pos.y) > 0.5 || (g.player && hdist(g.player.pos, c) < 6) || L.some((q) => hdist(q, c) < 3)) continue;
    let ok = F.free(c.x, c.z, 1.9, y + 0.15, y + 12); for (let i = 0; i < 8 && ok; i++) if (Math.abs(F.groundAt(c.x + Math.sin(i * 0.785) * 1.7, c.z + Math.cos(i * 0.785) * 1.7, 0.1, y + 0.5) - y) > 0.06) ok = false; if (!ok) continue;
    const h1 = y + TALLS[0] - 0.3; for (let i = 0; i < 40 && ok; i++) { const d = i * 0.157; if (TALLS.some((h) => F.raycast(c.x, y + h - 0.2, c.z, Math.sin(d), 0, Math.cos(d), JIB + 0.4)) || !F.free(c.x + Math.sin(d) * JIB * 0.7, c.z + Math.cos(d) * JIB * 0.7, 0.5, h1 - 0.5, y + 14)) ok = false; } if (!ok) continue;
    const C = { x: c.x, y, z: c.z, H1: TALLS[0] }; let f = 0, best = null; for (let i = 0; i < 24; i++) for (const R of [4.2, 6.2, 8.2]) if (clear(g, C, i * 0.2618, R)) { f++; if (R === 6.2 && (!best || Math.random() < 0.15)) best = { a: i * 0.2618, R }; } if (f < 34 || !best) continue; L.push({ x: c.x, y, z: c.z, f, ...best });
  }
  L.sort((p, q) => q.f - p.f); const out = []; for (const q of L) if (out.length < n && !out.some((w) => hdist(w, q) < 11.5)) out.push(q); return out;
}
/** Is that point in the band of a swing? (A: { x, y, z of the crane, R, c the middle, h half the angle }) pad: wider by so much. */
export const inBand = (A, P, pad = 0) => { const dx = P.x - A.x, dz = P.z - A.z, r = Math.hypot(dx, dz); return Math.abs(r - A.R) < HALF_W + pad && Math.abs(wrap(Math.atan2(dx, dz) - A.c)) < A.h + (HALF_L + pad) / A.R && Math.abs((P.y ?? A.y) - A.y) < 2.2; };
/** A swing of this crane through T, or null. */
function plan(g, C, T, b) {
  if (C.st !== 'hang' || !C.on || Math.abs(wrap(C.la - C.a)) > 0.06) return null; const dx = T.x - C.x, dz = T.z - C.z, r = Math.hypot(dx, dz); if (r < RMIN - 0.9 || r > RMAX + 1 || Math.abs(T.y - C.y) > 1.3) return null; const R = clamp(r, RMIN, RMAX), c0 = Math.atan2(dx, dz), most = clamp(6.2 / R, 0.7, 1.35), e = [0, 0], y = C.box.y0; C.box.y0 = C.box.y1 = -60;
  try {
    for (const s of [0, 1]) for (let d = 0; d <= most; d += 0.35 / R) { const a = c0 + (s ? d : -d); if (!clear(g, C, a, R) || tangled(C, a, R)) break; e[s] = d; } if ((e[0] + e[1]) * R < 5 || Math.min(e[0], e[1]) * R < 1) return null;
    const A = { C, x: C.x, y: C.y, z: C.z, R, c: c0 + (e[1] - e[0]) / 2, h: (e[0] + e[1]) / 2 }; if (inBand(A, b.pos, 0.7) || b.ctl.squad.escorts.some((q) => q.alive && inBand(A, q.pos, 0.3))) return null; let best = null;
    for (const dir of [1, -1]) { const from = A.c - dir * A.h, w = wrap(from - C.a); for (const d of [w, w - Math.sign(w || 1) * 2 * Math.PI]) { const n = Math.ceil(Math.abs(d) * 9 / 1.2) + 1; let ok = true; for (let i = 0; i <= n && ok; i++) { const a = C.a + d * i / n, q = lerp(C.R, R, i / n); ok = carry(g, C, a, q) && !tangled(C, a, q); } const t = Math.max(0.55, Math.abs(d) / 1.7); if (ok && t < 3 && (!best || t < best.slew)) best = { dir, d, slew: t }; } } if (!best) return null;
    return { ...A, ...best, a0: C.a, R0: C.R, t: 0, T: Math.max(WARN, 0.6 + best.slew + 0.5), pass: 0, n: 1, hit: new Set() };
  } finally { C.box.y0 = y; C.box.y1 = y + LH; }
}

// ---------------------------------------------------------------- the band on the ground
/** Dark, with a bright edge, arrows that run the way the bin will come, and a front that fills it: when it is full the bin comes. */
const bandMat = () => new THREE.ShaderMaterial({ uniforms: { uK: { value: 0 }, uF: { value: 0 }, uP: { value: -1 }, uL: { value: 1 }, uT: { value: 0 }, uHot: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float uK, uF, uP, uL, uT, uHot; varying vec2 vU; void main() {
    float s = vU.x * uL, v = vU.y * ${HALF_W.toFixed(2)}, d = min(${HALF_W.toFixed(2)} - abs(v), min(s, uL - s)), edge = smoothstep(0.11, 0.07, d), rim = smoothstep(0.30, 0.26, d) * smoothstep(0.20, 0.24, d) * 0.5;
    float q = fract((s + abs(v) * 0.75) / 1.7 - uT * 0.75), chev = smoothstep(0.02, 0.05, q) * smoothstep(0.30, 0.27, q) * step(abs(v), 0.78) * step(0.34, d), full = step(vU.x, uF), front = smoothstep(0.14, 0.05, abs(s - uF * uL)) * step(0.001, uF);
    vec3 cA = vec3(1.0, 0.66, 0.16), cB = vec3(1.0, 0.26, 0.07), c = mix(cA, cB, uHot); float k = clamp(max(max(edge, rim), max(chev * (0.45 + 0.45 * full), max(full * 0.24, front))), 0.0, 1.0), a = max(k, 0.46), gone = uP < 0.0 ? 1.0 : smoothstep(-0.02, 0.10, vU.x - uP);
    gl_FragColor = vec4(mix(vec3(0.014, 0.011, 0.008), c * 1.15, k / a), a * uK * gone);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });
function band(g, A) {
  const e = HALF_L / A.R, a0 = A.c - A.h - e, a1 = A.c + A.h + e, n = Math.ceil((a1 - a0) * A.R / 0.35), P = [], U = [], I = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= 4; j++) { const a = lerp(a0, a1, i / n), v = j / 2 - 1, r = A.R + v * HALF_W, x = A.x + Math.sin(a) * r, z = A.z + Math.cos(a) * r; P.push(x, g.phys.groundAt(x, z, 0.05, A.y + 0.5, 0) + 0.045, z); U.push(i / n, v); }
  for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const k = i * 5 + j; if (Math.max(P[k * 3 + 1], P[k * 3 + 4], P[k * 3 + 16], P[k * 3 + 19]) - Math.min(P[k * 3 + 1], P[k * 3 + 4], P[k * 3 + 16], P[k * 3 + 19]) > 0.4) continue; I.push(k, k + 1, k + 5, k + 1, k + 6, k + 5); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); A.uv = new THREE.Float32BufferAttribute(U, 2); G.setAttribute('uv', A.uv); G.setIndex(I); const m = new THREE.Mesh(G, bandMat()); m.frustumCulled = false; m.renderOrder = 4; m.material.uniforms.uL.value = (a1 - a0) * A.R; g.scene.add(m); return m;
}
/** uv.x has to run with the bin. */
const turn = (A) => { const u = A.uv; if ((A.dir < 0) !== !!A.flip) { for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); u.needsUpdate = true; A.flip = A.dir < 0; } };
function endArc(C) { const A = C.arc; if (!A) return; A.m.parent?.remove(A.m); A.m.geometry.dispose(); A.m.material.dispose(); C.arc = null; }
function begin(g, C, A, b, c) { A.n = c.angry ? 2 : 1; A.m = band(g, A); turn(A); C.arc = A; C.st = 'hoist'; C.h0 = C.h; C.t = 0; open(C); const at = new V3(C.hook.position.x, C.hook.position.y, C.hook.position.z); g.audio.sfx('ik_hoist', { pos: at, volume: 1 }); g.audio.sfx('ik_lever', { pos: b.pos.clone().setY(b.pos.y + 1), volume: 1 }); }

// ---------------------------------------------------------------- what a bin does to people
const people = (g) => [g.player, ...g.bots.bots].filter((e) => e && !e.dead && e.alive !== false);
function strike(g, C, A) {
  const b = C.b, P = g.player; if (!b.alive) return; for (const e of people(g)) {
    if (e === b || A.hit.has(e)) continue; const dx = e.pos.x - C.x, dz = e.pos.z - C.z, r = Math.hypot(dx, dz), tall = e === P ? ((P.proneK || 0) > 0.5 ? 0.5 : (P.crouchK || 0) > 0.5 ? 1.15 : 1.75) : e.crouch ? 1.2 : 1.75; if (Math.abs(r - A.R) > HALF_W || Math.abs(wrap(Math.atan2(dx, dz) - C.la)) * A.R > HALF_L || e.pos.y > C.y + C.h + LH || e.pos.y + tall < C.y + C.h) continue; if (e === P && (!b.hostileTo(P) || P.vault)) continue;
    A.hit.add(e); const tx = Math.cos(C.la) * A.dir, tz = -Math.sin(C.la) * A.dir, out = r > A.R ? 1 : -1, ox = Math.sin(C.la) * out, oz = Math.cos(C.la) * out; e.vel.x += tx * 9 + ox * 3; e.vel.z += tz * 9 + oz * 3; g.audio.sfx('ik_hit', { pos: new V3(e.pos.x, e.pos.y + 1, e.pos.z), volume: 1 });
    if (e === P) { P.vel.y = Math.max(P.vel.y, 2.6); wearDown(P, 'thorax', 24); wearDown(P, 'stomach', 14); wearDown(P, 'armL', 12); wearDown(P, 'armR', 12); wearDown(P, 'legL', 10); wearDown(P, 'legR', 10); slow(0.5, 1.4); ail('打撲', 1.6); g.camShake?.(0.75); g.audio.sfx('hit_player', { volume: 0.5 }); C.b.ctl?.squad.bark('hit', true); }
    else e.hurt('thorax', { dmg: e.hostileTo(b) ? 44 : 30 }, spotOf(C, C.la - A.dir * 0.3, A.R, new V3(0, C.y + 1, 0)), b);
  }
}
/** The block is hit. Enough of it and the slings let go. */
function struck(g, C, by) {
  if (!C.on || C.st === 'fall') return; const p = C.hook.position.clone(); C.hp--; C.kick = 1; g.audio.sfx('impact_metal', { pos: p, volume: 0.7 }); for (let i = 0; i < 6; i++) g.effects.spark(p, { x: rand(-1, 1), y: rand(-0.3, 1), z: rand(-1, 1) }, rand(2, 5), { k: 0.8 }); g.hud.hitMarker?.(C.hp <= 0, null); if (C.hp > 0) return;
  const c = C.b.ctl, mine = C.arc; C.on = false; C.by = by; C.top0 = C.h; C.st = 'fall'; C.vy = 0; C.slipT = 1; C.hookY = C.hook.position.y; g.audio.sfx('ik_slip', { pos: p, volume: 1 }); endArc(C); follow(C);
  if (c && C.b.alive) { if (mine && c.op === C) { c.op = null; c.stun = 1.5; } c.squad.bark('drop', true); } say(g, 'drop', mine ? 'フックが外れた — 大錨は体勢を崩している。荷は遮蔽に使える' : 'フックが外れた — 荷はしばらく地面に残る。遮蔽に使える', 'good');
}
function landed(g, C) {
  const p = rig(new V3(), C), hard = C.top0 > 0.6, by = C.by; C.h = 0; C.st = 'down'; C.t = 0; C.cells = shut(C.nav, p.x, p.z, LW / 2 + 0.3); g.audio.sfx('ik_drop', { pos: p, volume: hard ? 1 : 0.45 }); const P = g.player, E = g.effects.puffs;
  for (let i = 0; i < (hard ? 26 : 12) && E; i++) { const a = rand(0, 6.28), v = rand(1.5, hard ? 5 : 2.5), x = clamp(Math.sin(a) * 1.5, -0.9, 0.9), z = clamp(Math.cos(a) * 1.5, -0.9, 0.9); E.emit({ kind: PUFF, f0: pick([WISPY, RAGGED]), f1: rand(0, 16), rot: rand(0, 6.28), x: p.x + x, y: p.y + 0.12, z: p.z + z, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: rand(0.1, 0.9), drag: 3, life: rand(0.8, 1.7), s0: 0.2, s1: rand(0.7, 1.4), a: 0.4, r: 0.44, g: 0.42, b: 0.38, soft: 0.3, near: 0.6 }); }
  if (hdist(P.pos, p) < 12) g.camShake?.(hard ? 0.3 : 0.1); if (!hard) return; for (const e of people(g)) {
    if (Math.abs(e.pos.x - p.x) > LW / 2 + 0.4 || Math.abs(e.pos.z - p.z) > LW / 2 + 0.4 || Math.abs(e.pos.y - p.y) > 1.6) continue; if (e === P) { wearDown(P, 'thorax', 24); wearDown(P, 'armL', 14); wearDown(P, 'armR', 14); slow(0.5, 1.2); ail('打撲', 1.4); g.camShake?.(0.6); continue; }
    if (e === C.b) { C.b.ctl.stun = Math.max(C.b.ctl.stun || 0, 1.8); } if (by) e.hurt('thorax', { dmg: 70 }, new V3(p.x, p.y + 2, p.z), by);
  }
}

// ---------------------------------------------------------------- every frame
function rope(C, i, p, q, r) { const M = C.ropes; if (!r) { M.setMatrixAt(i, _m.makeScale(0, 0, 0)); return; } _d.subVectors(q, p); const l = _d.length() || 0.01; _d.divideScalar(l); _q2.setFromUnitVectors(UP, _d); M.setMatrixAt(i, _m.compose(_c.addVectors(p, q).multiplyScalar(0.5), _q2, _b.set(r, l, r))); }
const P1 = new V3(), P2 = new V3(), P3 = new V3(), HK = new V3(), TR = new V3();
function stepCrane(g, C, dt) {
  const b = C.b, c = b.ctl, live = b.alive, A = C.arc; C.t += dt; C.kick = Math.max(0, C.kick - dt * 3); let want = C.y + C.H1 - 1.5;
  if (C.st === 'rise') { C.k = Math.min(1, C.k + dt / 3.4); C.hookY = C.y + lerp(C.H0, C.H1, ease(C.k)) - 1.1; if (C.k >= 1) { C.st = 'rig'; C.t = 0; } }
  else if (C.st === 'rig') { const d = wrap(C.la - C.a); C.a += clamp(d, -dt * 0.9, dt * 0.9); C.R += clamp(C.lR - C.R, -dt * 2.5, dt * 2.5); want = C.y + LH + 1.0; if (Math.abs(d) < 0.02) C.hookY += clamp(want - C.hookY, -dt * 3.6, dt * 3.6); if (!live) { C.st = 'rest'; } else if (Math.abs(C.hookY - want) < 0.02) { C.on = true; C.hp = HOOK_HP; C.a = C.la; C.R = C.lR; C.st = 'hang'; C.t = 0; } }
  else if (C.st === 'hang') { C.a += wrap(C.la - C.a) * (1 - Math.exp(-2.6 * dt)); C.h = damp(C.h, IDLE, 2, dt); if (!C.cells && C.h < 0.8) { rig(_a, C); C.cells = shut(C.nav, _a.x, _a.z, LW / 2 + 0.3); } if (!live) { C.st = 'set'; C.t = 0; } }
  else if (C.st === 'hoist' || C.st === 'slew' || C.st === 'lower') {
    A.t += dt; const left = A.T - A.t, spare = A.T - 0.6 - A.slew - 0.5; if (A.t < 0.6) { C.h = lerp(C.h0, CARRY, ease(A.t / 0.6)); } else if (A.t < 0.6 + A.slew) { C.st = 'slew'; C.h = CARRY; const k = ease((A.t - 0.6) / A.slew); C.a = A.a0 + A.d * k; C.R = lerp(A.R0, A.R, k); } else { C.st = 'lower'; const k = ease(clamp(1 - left / 0.4, 0, 1)); C.a = A.a0 + A.d + A.dir * A.h * 0.24 * k; C.la = A.a0 + A.d; C.R = A.R; C.h = lerp(CARRY, LOW + LIFT, ease(clamp((A.t - 0.6 - A.slew) / (0.5 + Math.min(0.3, spare)), 0, 1))); }
    if (C.st !== 'lower') C.la += wrap(C.a - C.la) * (1 - Math.exp(-11 * dt)); C.lR = C.R; if (!live) { endArc(C); C.st = 'set'; C.t = 0; } else if (left <= 0) fly(g, C, A);
  } else if (C.st === 'swing') {
    const n = Math.max(1, Math.ceil(dt / 0.012)); for (let i = 0; i < n && C.st === 'swing'; i++) { A.u = Math.min(1, A.u + dt / n / A.D); const s = -Math.cos(Math.PI * A.u); C.la = A.c + A.dir * A.h * s; C.a = A.c + A.dir * A.h * s * 0.76; C.h = LOW + LIFT * s * s; strike(g, C, A); }
    if (A.u >= 1) { C.a0 = C.a; A.pass++; if (live && A.pass < A.n && c) { A.dir *= -1; turn(A); A.hit.clear(); A.t = 0; A.T = HOLD; C.st = 'hold'; c.squad.bark('back', true); g.audio.sfx('ik_lever', { pos: C.hook.position.clone(), volume: 0.8 }); say(g, 'back', '同じ帯を戻ってくる', 'warn'); } else { A.over = true; C.st = 'hang'; C.t = 0; if (c?.op === C) c.op = null; } }
  } else if (C.st === 'hold') { A.t += dt; { const q = A.t / A.T, k = q < 0.62 ? ease(q / 0.62) : 1 - ease((q - 0.62) / 0.38); C.a = lerp(C.a0, C.la, k); } C.h = LOW + LIFT; if (!live) { endArc(C); C.st = 'set'; } else if (A.t >= A.T) fly(g, C, A); }
  else if (C.st === 'fall') { C.vy += 11 * dt; C.h -= C.vy * dt; if (C.h <= 0) landed(g, C); }
  else if (C.st === 'down') { if (live && C.t > DOWN) { C.st = 'rig'; C.t = 0; C.by = null; c?.squad.bark('mend'); } }
  else if (C.st === 'set') { C.a = damp(C.a, C.la, 2, dt); C.h = Math.max(0, C.h - 0.8 * dt); if (C.h <= 0) { C.st = 'rest'; if (!C.cells) { rig(_a, C); C.cells = shut(C.nav, _a.x, _a.z, LW / 2 + 0.3); } } }
  C.H = lerp(C.H0, C.H1, ease(C.k));
  if (!C.on && C.st !== 'rise' && C.st !== 'rig') C.hookY = Math.min(want, C.hookY + dt * 1.6);
  // where everything is
  C.mast.position.set(C.x, C.y + C.H - C.inner - 0.2, C.z); C.top.position.set(C.x, C.y + C.H, C.z); C.top.rotation.y = C.a; C.cart.position.z = C.R; TR.set(C.x + Math.sin(C.a) * C.R, C.y + C.H - 0.19, C.z + Math.cos(C.a) * C.R); rig(P1, C); 
  if (C.on) { P2.copy(P1); P2.y += LH; _d.subVectors(TR, P2).normalize(); C.tilt.lerp(_d, 1 - Math.exp(-14 * dt)).normalize(); HK.copy(P2).addScaledVector(C.tilt, 1.0); if (C.st === 'hang') { const s = 0.022 * Math.sin(C.t * 1.15); C.tilt.x += s * 0.3; HK.x += s; } } else { HK.set(TR.x, C.hookY, TR.z); C.tilt.lerp(UP, 1 - Math.exp(-18 * dt)).normalize(); if (C.slipT > 0) { C.slipT -= dt * 0.6; HK.x += 0.16 * Math.sin(C.t * 7) * C.slipT; } }
  C.hook.position.copy(HK); C.hook.rotation.set(0, C.a, C.kick * 0.25 * Math.sin(C.t * 30)); C.bin.position.copy(P1); C.bin.quaternion.setFromUnitVectors(UP, C.on ? C.tilt : UP);
  for (const [i, s] of [[0, -0.11], [1, 0.11]]) { P2.set(TR.x + Math.cos(C.a) * s, TR.y, TR.z - Math.sin(C.a) * s); P3.set(HK.x + Math.cos(C.a) * s * 0.9, HK.y + 0.18, HK.z - Math.sin(C.a) * s * 0.9); rope(C, i, P2, P3, 0.0125); }
  let i = 2; for (const x of [-1, 1]) for (const z of [-1, 1]) { if (C.on) { P2.set(x * (LW / 2 - 0.10), LH + 0.09, z * (LW / 2 - 0.10)).applyQuaternion(C.bin.quaternion).add(P1); P3.set(HK.x, HK.y - 0.57, HK.z); } rope(C, i++, P2, P3, C.on ? 0.016 : 0); } C.ropes.instanceMatrix.needsUpdate = true;
  follow(C); const hit = C.on && live; C.tag.x = HK.x; C.tag.y = hit ? HK.y - 0.05 : -99; C.tag.z = HK.z; C.lamp.position.copy(HK).setY(HK.y + 0.02); const warn = !!A && !A.over && hit; C.lamp.material.opacity = warn ? (Math.sin(g.time * 15) > -0.2 ? 0.95 : 0.25) : hit ? 0.16 : 0; C.lamp.visible = C.lamp.material.opacity > 0; C.lamp.scale.setScalar(warn ? 1.5 : 0.7);
  if (A) { const u = A.m.material.uniforms; u.uT.value += dt; if (A.over) { A.fade = (A.fade || 0) + dt * 4; u.uK.value = 0; if (A.fade > 1) endArc(C); } else { const e = HALF_L / A.R / (2 * (A.h + HALF_L / A.R)); u.uK.value = Math.min(1, (u.uK.value || 0) + dt * 6); if (C.st === 'swing') { u.uF.value = 1; u.uP.value = lerp(e, 1 - e, (1 - Math.cos(Math.PI * A.u)) / 2) - 0.04; u.uHot.value = 1; } else { u.uF.value = clamp(A.t / A.T, 0, 1); u.uP.value = -1; u.uHot.value = clamp((A.t / A.T - 0.55) * 2.5, 0, 1); } } }
}
function fly(g, C, A) { C.st = 'swing'; A.u = 0; A.D = clamp(0.85 + A.h * A.R * 0.075, 1.05, 1.4); g.audio.sfx('ik_swing', { pos: new V3(A.x + Math.sin(A.c) * A.R, A.y + 1, A.z + Math.cos(A.c) * A.R), volume: 1, pitch: 0.5 }); }

// ---------------------------------------------------------------- how he fights
AI.cargo = function aiCargo(c, b, dt) {
  const Q = c.squad, g = b.game; if (!c.laid) { c.layT = (c.layT ?? 0.7) - dt; if (c.layT <= 0) { c.laid = true; c.cranes = yards(g, b, 3).map((s, i) => crane(g, b, s, i)); } }
  if (!c.angry && b.health.total < b.health.max * 0.45) { c.angry = true; c.cd = Math.min(c.cd ?? 1, 1); Q.bark('angry', true); }
  if (c.stun > 0) { c.stun -= dt; b.moveDir = null; b.reactT = Math.max(b.reactT, 0.3); return b.lastSeen || undefined; }
  if (c.op) { const C = c.op, A = C.arc; if (!A || A.over || !C.on) c.op = null; else { b.moveDir = null; b.reactT = Math.max(b.reactT, 0.4); return C.hook.position; } }      // both hands on the levers, his eyes on the block
  c.cd = (c.cd ?? rand(1.4, 2.4)) - dt; if (c.cd > 0 || !COMBAT.has(b.state) || !b.lastSeen || !b.target || b.target.alive === false || g.time - b.lastSeenT > 4) return undefined; const T = b.target.pos, v = b.target.vel || { x: 0, z: 0 }, at = { x: T.x + clamp(v.x * 0.35, -1.5, 1.5), y: T.y, z: T.z + clamp(v.z * 0.35, -1.5, 1.5) }; let best = null, bd = 99;
  for (const C of CR) if (C.b === b) { const A = plan(g, C, at, b), d = A ? A.T : 99; if (A && d < bd) { bd = d; best = [C, A]; } }
  if (!best) { c.cd = 0.8; c.out = (c.out || 0) + 1; if (c.out >= 6) { c.out = 0; if (Q.orderFlank(b.lastSeen, 2)) Q.bark('chase', true); } return undefined; }
  c.out = 0; c.op = best[0]; c.cd = c.angry ? rand(4, 5.5) : rand(6, 8); begin(g, best[0], best[1], b, c); Q.bark('swing', true); say(g, 'rule', '吊り荷が振れる — 地面の帯から出ろ。黄色いフックを撃てば荷が落ちる', 'warn'); return b.lastSeen;
};

// ---------------------------------------------------------------- what is going on, in words
let el = null; const ICON = (d) => `<svg width="30" height="26" viewBox="0 0 30 26"><g fill="none" stroke="${d ? '#9aa09a' : '#ffd27a'}" stroke-width="1.8"><path d="M4 25 V3 M1 3 H28 M4 9 L11 3"/><path d="M${d ? '21 3 V9' : '21 3 L17 13'}"/><path d="${d ? 'M14 18 h11 v7 h-11z' : 'M11.5 13 h10 v7 h-10z'}" fill="rgba(244,200,120,.28)"/>${d ? '' : '<path d="M8 23 Q16 27 25 21 M25 21 l-4 -.4 M25 21 l-1.6 3.6"/>'}</g></svg>`;
function panel(g, dir) {
  const P = g.player, Q = dir.squads.find((q) => q.def.id === 'ikr' && q.boss.alive && P && !P.dead && q.boss.hostileTo(P) && q.boss.ctl?.op?.arc && hdist(q.boss.pos, P.pos) < 62), A = Q?.boss.ctl.op.arc; if (!A || A.over || g.state !== 'raid') { el?.remove(); el = null; return; }
  if (!el) { el = document.createElement('div'); el.className = 'h-ikari'; el.style.cssText = 'position:absolute;left:50%;top:27%;transform:translateX(-50%);display:flex;flex-direction:column;gap:4px;align-items:center;font:800 15px/1 "Helvetica Neue","Hiragino Sans","Noto Sans JP",sans-serif;color:#f2efe6;text-shadow:0 1px 3px #000;pointer-events:none;white-space:nowrap'; (document.getElementById('hud') || document.body).appendChild(el); }
  const C = A.C, In = inBand(A, P.pos), flying = C.st === 'swing', t = Math.max(0, A.T - A.t).toFixed(1), word = flying ? '吊り荷が来る' : `${C.st === 'hold' ? '吊り荷が戻ってくる' : '吊り荷が振れる'}  ${t}`, near = Math.hypot(P.pos.x - C.x, P.pos.z - C.z) < A.R ? 'クレーン側' : '外側', act = In ? `帯の中 — ${near}へ出ろ` : hdist(P.pos, C) < JIB + 4 ? '帯に入るな — 黄色いフックを撃てば落ちる' : '', hit = In;
  const h = `<div style="display:flex;gap:9px;align-items:center;padding:4px 11px;background:rgba(10,11,13,.62);border:1px solid #d9a24a">${ICON(false)}<span style="color:#ffdf9a">${word}</span></div>${act ? `<div style="padding:6px 12px;font-size:16px;background:${hit ? 'rgba(150,26,12,.78)' : 'rgba(10,11,13,.66)'};border:${hit ? 2 : 1}px solid ${hit ? '#ff7a50' : '#c9b26a'}">${act}</div>` : ''}`; if (el._v !== h) { el.innerHTML = h; el._v = h; }
}

// ---------------------------------------------------------------- what he carries: an anchor on his back, its chain round him, a welder's mask, the controls in front of his belly
const BLK = 0x26272a, WORN = 0x595b58;
/** Arms and palms below, ring and stock above the shoulders: nobody else in the harbour looks like that from any side. */
function anchor() {
  const z = -0.335, y0 = 0.93, L = [piece(S3.box(0.074, 0.94, 0.062, 0.016), BLK, 's', 0, y0 + 0.47, z), piece(S3.box(0.056, 0.90, 0.068, 0.012), 0x2a2b2b, 's', 0, y0 + 0.47, z), piece(S3.tor(0.072, 0.0155), WORN, 'm', 0, 1.965, z, 0, 0.5, 0), piece(S3.cyl(0.020, 0.020, 0.11, 12), WORN, 'm', 0, 1.875, z, Math.PI / 2)];
  L.push(piece(S3.cyl(0.021, 0.028, 0.43, 14), BLK, 's', 0.235, 1.775, z, 0, 0, -Math.PI / 2), piece(S3.cyl(0.021, 0.028, 0.43, 14), BLK, 's', -0.235, 1.775, z, 0, 0, Math.PI / 2), piece(S3.cyl(0.044, 0.044, 0.075, 16), WORN, 'm', 0, 1.775, z, 0, 0, Math.PI / 2)); for (const s of [-1, 1]) L.push(piece(S3.sph(0.047), BLK, 's', s * 0.462, 1.775, z));
  const n = 18, P = [], I = [], K = (i) => { const t = i / n * 2 - 1, a = t * 1.12; return [Math.sin(a) * 0.43, y0 + 0.335 - Math.cos(a) * 0.36, (1 - Math.abs(t)) * 0.022 + 0.022]; }; for (let i = 0; i <= n; i++) { const [x, y, r] = K(i), a = (i / n * 2 - 1) * 1.12, nx = -Math.sin(a), ny = Math.cos(a); for (const [u, w] of [[1, 1], [1, -1], [-1.25, -1], [-1.25, 1]]) P.push(x + nx * r * u, y + ny * r * u, z + w * 0.033); } for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + (j + 1) % 4; I.push(a, a + 4, b, b, a + 4, b + 4); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const f = g.toNonIndexed(); f.computeVertexNormals(); L.push(piece(f, BLK));
  for (const s of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(0, 0.145); sh.quadraticCurveTo(0.088, 0.055, 0.074, -0.075); sh.quadraticCurveTo(0, -0.050, -0.074, -0.075); sh.quadraticCurveTo(-0.088, 0.055, 0, 0.145); const q = new THREE.ExtrudeGeometry(sh, { depth: 0.018, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 2, curveSegments: 10 }); q.rotateY(s * Math.PI / 2); L.push(piece(q, 0x4a2519, 's', s * 0.372, y0 + 0.215, z, 0, 0, -s * 0.50)); }
  L.push(piece(S3.box(0.30, 0.44, 0.045, 0.016), 0x2a1f18, 's', 0, 1.285, -0.205), piece(S3.box(0.12, 0.085, 0.115, 0.012), 0x3b2c20, 's', 0, 1.42, -0.275), piece(S3.box(0.12, 0.085, 0.115, 0.012), 0x3b2c20, 's', 0, 1.15, -0.275)); return L;
}
/** Chain from the left shoulder across the chest to the right hip and up the back again. Every second link stands on edge. */
function chain() {
  const L = [], C = new THREE.CatmullRomCurve3([[0.165, 1.525, -0.07], [0.160, 1.520, 0.055], [0.110, 1.430, 0.165], [0.030, 1.310, 0.215], [-0.070, 1.190, 0.215], [-0.160, 1.085, 0.155], [-0.215, 1.040, 0.020], [-0.190, 1.075, -0.130], [-0.100, 1.190, -0.215], [0.020, 1.350, -0.220], [0.115, 1.470, -0.165]].map((q) => new V3(...q)), true), n = 42, M = new THREE.Matrix4(), x = new V3(), y = new V3(), z = new V3();
  for (let i = 0; i < n; i++) { const t = i / n, p = C.getPointAt(t), o = new V3(p.x, 0, p.z).normalize(); y.copy(C.getTangentAt(t)); z.copy(o).addScaledVector(y, -o.dot(y)).normalize(); x.crossVectors(y, z); if (i % 2) { const w = x.clone(); x.copy(z); z.copy(w).negate(); } const g = new THREE.TorusGeometry(0.0265, 0.0098, 7, 14).scale(1, 1.42, 1); g.applyMatrix4(M.makeBasis(x, y, z).setPosition(p)); L.push(piece(g, i % 5 === 0 ? 0x6a5340 : WORN, 'm')); }
  const e = [0.235, 1.50, 0.0]; for (let k = 0; k < 3; k++) { const g = new THREE.TorusGeometry(0.060 - k * 0.002, 0.0125, 7, 20).scale(1, 1.22, 1); L.push(piece(g, k % 2 ? 0x6a5340 : WORN, 'm', e[0] - 0.035 + k * 0.032, e[1] + 0.005, e[2] - 0.01, Math.PI / 2 - 0.25, 0.55 - k * 0.5, 0)); } return L;
}
/** A welder's mask of riveted plate, the window dark green, hinged at the temples; leather behind it. */
function mask() {
  const na = 30, nv = 12, P = [], I = []; for (const s of [0, 1]) for (let i = 0; i <= na; i++) for (let j = 0; j <= nv; j++) { const a = (i / na * 2 - 1) * 1.62, v = j / nv, y = 1.800 - v * 0.300, low = clamp((v - 0.55) / 0.45, 0, 1), c = Math.cos(a), r = s * 0.006, f = Math.sign(c) * Math.abs(c) ** 0.62, w = 0.124 - 0.022 * low + 0.006 * Math.sin(v * 3.1), d = 0.140 + 0.022 * low - 0.030 * Math.max(0, 0.16 - v) / 0.16; P.push(Math.sin(a) * (w - r), y + 0.030 * low * (1 - c) * 1.4, f * (d - r) + 0.018); }
  const n = (na + 1) * (nv + 1); for (const s of [0, 1]) for (let i = 0; i < na; i++) for (let j = 0; j < nv; j++) { const a = s * n + i * (nv + 1) + j, b = a + nv + 1; s ? I.push(a, b, a + 1, b, b + 1, a + 1) : I.push(a, a + 1, b, b, a + 1, b + 1); } for (let i = 0; i < na; i++) for (const j of [0, nv]) { const a = i * (nv + 1) + j, b = a + nv + 1; j ? I.push(a, a + n, b, b, a + n, b + n) : I.push(a, b, a + n, b, b + n, a + n); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const z = 0.158, L = [piece(g, 0x4b4740), piece(S3.box(0.150, 0.088, 0.022, 0.006), 0x2a2927, 's', 0, 1.690, z), piece(S3.box(0.122, 0.060, 0.012, 0.004), 0x1d3a26, 'g', 0, 1.690, z + 0.008), piece(S3.box(0.178, 0.020, 0.010, 0.003), OCH, 's', 0, 1.765, z - 0.012)]; for (const x of [-0.066, 0.066]) for (const y of [1.655, 1.725]) L.push(piece(S3.cyl(0.0055, 0.0055, 0.010, 10), 0x9a9a92, 'm', x, y, z + 0.011, Math.PI / 2));
  for (const s of [-1, 1]) { L.push(piece(S3.cyl(0.024, 0.024, 0.022, 18), BLK, 's', s * 0.132, 1.735, 0.020, 0, 0, Math.PI / 2), piece(S3.cyl(0.012, 0.012, 0.030, 12), OCH, 's', s * 0.134, 1.735, 0.020, 0, 0, Math.PI / 2)); for (let i = 0; i < 5; i++) L.push(piece(S3.sph(0.0055), 0x8d8a80, 'm', s * (0.040 + 0.0035 * i), 1.535 + i * 0.020, z + 0.010 - i * 0.003)); } for (let i = 0; i < 3; i++) L.push(piece(S3.box(0.056, 0.0065, 0.008, 0.002), BLK, 's', 0, 1.560 + i * 0.020, z + 0.010));
  const band = new THREE.TorusGeometry(0.122, 0.011, 8, 30, Math.PI * 1.1); band.scale(0.97, 0.90, 1.7); band.rotateX(Math.PI / 2); L.push(piece(band, 0x2c2018, 's', 0, 1.735, 0.012, 0, Math.PI * 1.05, 0)); return L;
}
/** The box of levers on his belt, left side: yellow, two sticks, a red button, an aerial. Modelled flat, then hung on the hip. */
function controls() {
  const L = [piece(S3.box(0.240, 0.085, 0.135, 0.018), OCH, 's'), piece(S3.box(0.220, 0.016, 0.118, 0.006), 0x1e2021, 's', 0, 0.045, 0), piece(S3.box(0.250, 0.022, 0.014, 0.005), 0x1e2021, 's', 0, 0.068, 0.070)]; for (const x of [-0.065, 0.065]) L.push(piece(S3.cyl(0.018, 0.024, 0.016, 16), 0x2c2f30, 's', x, 0.058, 0), piece(S3.cyl(0.006, 0.006, 0.055, 10), 0x8d9292, 'm', x, 0.086, 0, 0.16, 0, 0), piece(S3.sph(0.0155), 0x1a1a1a, 's', x, 0.116, 0.005));
  L.push(piece(S3.cyl(0.016, 0.018, 0.020, 16), 0xa02318, 's', 0, 0.060, 0.022), piece(S3.sph(0.006), 0x8fd060, 'g', 0, 0.055, -0.028), piece(S3.cyl(0.004, 0.005, 0.12, 8), 0x1a1a1a, 's', 0.102, 0.100, -0.048)); const M = new THREE.Matrix4().compose(new V3(0.262, 0.985, 0.045), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.10, Math.PI / 2 - 0.18, 0)), ONE); for (const q of L) q.applyMatrix4(M);
  L.push(piece(S3.box(0.030, 0.13, 0.075, 0.010), 0x2c2018, 's', 0.205, 1.00, 0.030)); return L;
}
kitAdd({
  update(g, dt, dir) { for (const Q of dir.squads) if (Q.def.id === 'ikr' && !Q.boss._gear && Q.boss.v?.rig) { const b = Q.boss; b._gear = true; wearProp(b, B.spine2, [...anchor(), ...chain()], { pack: { x: 0.085, y0: 0.98, y1: 1.80, z: -0.37 } }); wearProp(b, B.head, mask()); wearProp(b, B.pelvis, controls()); } for (const C of [...CR]) stepCrane(g, C, dt); panel(g, dir); },
  reset() { el?.remove(); el = null; for (const C of [...CR]) endCrane(C); CR = []; told = {}; },
});
/** For tests: the cranes that stand. */
export const cranes = () => CR;

// ---------------------------------------------------------------- the squad
BOSSES.ikr = {
  id: 'ikr', map: 'harbor', kind: 'b_ikari', escortKind: 'e_ikari', escorts: [2, 3], chance: 0.3, ai: 'cargo', look: 'stevedore', voice: 0.78,
  title: '港の荷をすべて吊った男', en: 'THE CARGO MASTER', area: '臨港の荷さばき場', music: 0.92, leash: 28,
  spots: [{ x: 36, z: -27 }, { x: 57, z: -49 }, { x: 80, z: 4 }],      // 荷さばき場の中央 · コンテナターミナルの前 · 港湾事務所前の岸壁
  onDeath(c) { c.op = null; c.stun = 0; },
  lines: {
    engage: ['荷の下に入ったな。……そこは、死ぬ場所だ。', 'この港で、俺の頭を越えなかった荷はない。', '玉掛けよし。……お前もだ。'],
    swing: ['回すぞ！　下を空けろ！', '振るぞ、頭を下げとけ！', '二トン弱だ。受けてみろ。'],
    back: ['戻りだ！', '荷はな、必ず戻ってくる。'],
    hit: ['当たり、だ。', '荷は避けるもんだ。止めるもんじゃない。'],
    drop: ['フックが……！　離れろ、落ちるぞ！', '誰が降ろせと言った！'],
    mend: ['掛け直すぞ。吊れ。', '荷は、落ちても荷だ。'],
    chase: ['腕の届く所へ追い込め。', '回り込め。荷の下へ寄せろ。'],
    angry: ['往きと帰り、二度だ。……数えておけ。', '定格なんぞ、とうに越えてる。'],
    hurt: ['鎖の方が、よほど重い。', '……錆が落ちただけだ。'],
    loss: ['一人、荷の下になったか。', '合図の者が減った。……構わん、回す。'],
  },
};
LOOT.ikr = ({ put }) => {
  put('l_ikari'); put('a_12slug', { count: Math.round(rand(30, 50)) }); put('cash', { count: Math.round(rand(50000, 100000)) }); put('m_surg'); put(pick(['l_watch', 'l_chain', 'l_whiskey'])); if (Math.random() < 0.3) put('kc_hb_bond'); if (Math.random() < 0.07) put('kc_hb_capt');
};
