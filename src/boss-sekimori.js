// ============================================================
// GREYZONE — 水門番「堰守」 (灰沢ダム・谷底の導水路): the last keeper of the gates, who still opens them by the old rule: siren first, then water.
// Fighting style: he sends water through the place where one stands.
//  • 放水 — water monitors stand round his post. One wakes up: red lamp, siren, its head follows somebody and then stops; wet
//    ground shows the way of the water. Then a wall of water runs along that line.
//    Caught by it one is carried along and slowed; it bruises, it never kills. A step to the side is enough, or a place that is higher.
//  • The lamp of a monitor can be shot: it stays shut for a while.
//  • Badly hurt he opens two at once, from two sides.
// Debug: game.bosses.spawnSquad('skm') on 灰沢ダム.
// ============================================================
import * as THREE from 'three';
import { KINDS } from './bots.js';
import { BOSSES, AI, LOOT, COMBAT } from './bosses.js';
import { BOSS_KINDS } from './goals.js';
import { registerSfx } from './audio.js';
import { rand, pick, clamp } from './utils.js';
import { kitAdd, BONE as B, S3, piece, build, free, halo, wearProp, slow, ail, wearDown, hdist, mark, unmark } from './boss-kit.js';
import { WU } from './maps/dam-water.js';
import { patchAir } from './maps/dam-ground.js';
import { PUFF, DOT, STREAK, CLOUD, WISPY, RAGGED, BURST } from './fx/puffs.js';

Object.assign(KINDS, {
  b_sekimori: {
    name: '水門番「堰守」', faction: 'scav', hp: 2.3, aim: 0.021, react: [0.2, 0.38], view: 62, color: 0x4a5148, pants: 0x32373a, head: 0x8a6650,
    weapons: [['w_br762', 1]], armor: [['ar_elite', 1]], helmet: [['hm_heavy', 1]], ammo: 'a_762ap',
    hat: 'helmet', burst: [3, 5], courage: 0.95, boss: true,
  },
  e_sekimori: {
    name: '堰守の水番', faction: 'scav', hp: 1.2, aim: 0.03, react: [0.25, 0.5], view: 56, color: 0x3a5560, pants: 0x2c3438, head: 0x8a6c55,
    weapons: [['w_kr556', 3], ['w_vk5', 2], ['w_g36c', 2], ['w_m1014', 1]], armor: [['ar_plate', 2], ['ar_assault', 1]], helmet: [['hm_bump', 1], [null, 2]],
    hat: 'hood', burst: [2, 5], courage: 0.9,
  },
});
BOSS_KINDS.b_sekimori = '堰守';

registerSfx('sk_siren', { prio: 5, reverb: 0.35, gain: 0.5, vary: 0, ref: 16, fn(v, t) { for (const [f, g] of [[392, 0.26], [588, 0.09]]) { v.tone(t, { type: 'triangle', f: f * 0.6, f2: f, a: 0.25, hold: 0.75, d: 0.5, g }); } v.nb(t, { type: 'bandpass', f: 900, q: 2, a: 0.3, hold: 0.7, d: 0.4, g: 0.03 }); } });      // the hand siren of the dam: one slow swell
registerSfx('sk_valve', { prio: 3, reverb: 0.2, gain: 0.5, vary: 0.05, ref: 8, fn(v, t, p) { v.tone(t, { type: 'triangle', f: 210 * p, f2: 260 * p, a: 0.08, d: 0.35, g: 0.12 }); v.nb(t + 0.1, { type: 'bandpass', f: 700, f2: 1500, sweep: 0.8, q: 1.2, a: 0.3, hold: 0.4, d: 0.5, g: 0.14 }); } });
registerSfx('sk_wave', { prio: 5, reverb: 0.25, gain: 0.75, vary: 0.04, ref: 14, fn(v, t, p) { v.nb(t, { type: 'lowpass', f: 900 * p, f2: 420, sweep: 1.4, a: 0.12, hold: 0.9, d: 0.9, g: 0.42 }); v.nb(t + 0.05, { type: 'highpass', f: 2400, a: 0.2, hold: 0.7, d: 0.8, g: 0.09 }); } });
registerSfx('sk_shut', { prio: 3, reverb: 0.2, gain: 0.5, vary: 0.05, ref: 7, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 2600 * p, q: 3, a: 0.001, d: 0.06, g: 0.3 }); v.nb(t + 0.05, { type: 'highpass', f: 3000, f2: 1200, sweep: 0.7, a: 0.02, d: 0.7, g: 0.12 }); } });

// ---------------------------------------------------------------- the monitors
const HALF = 1.45, LEN = 27, SPEED = 14.5, WARN = 2.5, LOCK = 0.85; let GATE = [], WAVES = [], told = false, toldShot = false;
const CLK = { value: 0 };
/** Paving with water on it. warn: a thin run of water with foam that hurries along and two bright lips; else the sheet the wave leaves behind. */
function wetMat(warn) {
  const m = new THREE.MeshStandardMaterial({ color: 0x1a2221, roughness: 0.10, metalness: 0, transparent: true, opacity: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -30, side: THREE.DoubleSide }); m.userData.k = { value: 0 }; m.userData.h = { value: 0 };
  m.onBeforeCompile = (S) => { Object.assign(S.uniforms, { tFoam: WU.tFoam, uClk: CLK, uKs: m.userData.k, uHot: m.userData.h }); S.vertexShader = 'attribute vec2 aS; varying vec2 vS; varying vec2 vP;\n' + S.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vS = aS; vP = position.xz;');
    S.fragmentShader = 'uniform sampler2D tFoam; uniform float uClk, uKs, uHot; varying vec2 vS; varying vec2 vP;\n' + S.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 q1 = texture2D(tFoam, vec2(vS.x * 0.42, vS.y * 0.16 - uClk * ${warn ? '0.95' : '0.10'})).rgb, q2 = texture2D(tFoam, vec2(vS.x * 0.9 + 0.3, vS.y * 0.31 - uClk * ${warn ? '1.5' : '0.17'})).rgb; float n = q1.r * 0.6 + q2.g * 0.4, w = abs(vS.x) + (texture2D(tFoam, vP * 0.35).r - 0.5) * 0.30, body = 1.0 - smoothstep(0.80, 1.0, w), e = smoothstep(0.6, 1.3, vS.y);
      ${warn ? `float run = smoothstep(0.35, 0.95, fract(vS.y * 0.22 - uClk * 1.5)), foam = smoothstep(0.42, 0.72, n) * (0.35 + 0.65 * run) * body, lip = smoothstep(0.10, 0.02, abs(w - 0.84)) * (0.45 + 0.55 * run);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.60, 0.68, 0.69), clamp(foam * 0.85 + lip, 0.0, 1.0)); diffuseColor.a = uKs * clamp(body * 0.55 + foam * 0.35 + lip * (0.55 + 0.4 * uHot), 0.0, 0.95) * e;` : `float foam = smoothstep(0.52, 0.80, n) * uHot * body; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.60, 0.60), foam * 0.8); diffuseColor.a = uKs * body * (0.62 + 0.3 * foam);`}`); }; m.customProgramCacheKey = () => 'skWet' + warn; return patchAir(m);
}
/** White water: the turning body of the wave, torn at the crest. */
let WM = null; const water = () => {
  if (WM) return WM; WM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0, transparent: true, side: THREE.DoubleSide, depthWrite: true });
  WM.onBeforeCompile = (S) => { Object.assign(S.uniforms, { tFoam: WU.tFoam, uClk: CLK }); S.vertexShader = 'attribute vec2 aS; varying vec2 vS;\n' + S.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vS = aS;'); S.fragmentShader = 'uniform sampler2D tFoam; uniform float uClk; varying vec2 vS;\n' + S.fragmentShader.replace('#include <color_fragment>', `
      float n1 = texture2D(tFoam, vec2(vS.x * 0.36, vS.y * 0.42 - uClk * 1.7)).r, n2 = texture2D(tFoam, vec2(vS.x * 0.95 + 0.37, vS.y * 0.9 - uClk * 2.6)).g, n3 = texture2D(tFoam, vec2(vS.x * 2.3, vS.y * 2.1 - uClk * 3.4)).r, n = n1 * 0.45 + n2 * 0.35 + n3 * 0.2, up = vColor.r; float foam = smoothstep(0.62 - 0.52 * up, 0.86 - 0.36 * up, n);
      diffuseColor.rgb = mix(vec3(0.050, 0.075, 0.070), vec3(0.62, 0.67, 0.67) * (0.72 + 0.4 * n3), foam); float tear = smoothstep(0.0, 0.22, n + vColor.g - 0.55); diffuseColor.a = clamp(tear * (0.80 + 0.2 * foam), 0.0, 1.0) * vColor.b; if (diffuseColor.a < 0.03) discard;`).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + 0.9 * vec3(texture2D(tFoam, vS * vec2(0.9, 0.8) - vec2(0.0, uClk * 2.4)).r - 0.5, texture2D(tFoam, vS * vec2(1.1, 0.7) + vec2(0.4, -uClk * 2.4)).g - 0.5, 0.0));'); }; WM.customProgramCacheKey = () => 'skWave'; return patchAir(WM);
};
const YEL = 0xa8892c, PIPE = 0x4c6a70, RED = 0x8e2a1e;
function monitor(g, x, y, z) {
  const base = build([piece(S3.cyl(0.36, 0.40, 0.10, 24), 0x6d6f69, 's', 0, 0.05, 0), piece(S3.cyl(0.125, 0.125, 0.50, 20), PIPE, 's', 0, 0.33, 0), piece(S3.cyl(0.19, 0.19, 0.035, 20), 0x7d8483, 'm', 0, 0.13, 0), piece(S3.cyl(0.19, 0.19, 0.035, 20), 0x7d8483, 'm', 0, 0.56, 0), piece(S3.cyl(0.128, 0.128, 0.09, 20), YEL, 's', 0, 0.36, 0), ...[0, 1, 2, 3, 4, 5].map((i) => piece(S3.cyl(0.016, 0.016, 0.06, 6), 0x9a9f9c, 'm', Math.sin(i * 1.047) * 0.158, 0.15, Math.cos(i * 1.047) * 0.158)), piece(S3.tor(0.14, 0.013).rotateY(Math.PI / 2), RED, 's', 0.27, 0.36, 0), piece(S3.cyl(0.014, 0.014, 0.17, 8).rotateZ(Math.PI / 2), 0x8a8f8c, 'm', 0.19, 0.36, 0), piece(S3.box(0.012, 0.25, 0.018, 0.003), RED, 's', 0.27, 0.36, 0), piece(S3.box(0.012, 0.018, 0.25, 0.003), RED, 's', 0.27, 0.36, 0)]);
  const head = build([piece(S3.cyl(0.15, 0.15, 0.16, 20), PIPE, 's', 0, 0.05, 0), piece(S3.sph(0.155), PIPE, 's', 0, 0.15, 0), piece(S3.cyl(0.095, 0.125, 0.52, 20).rotateX(Math.PI / 2), PIPE, 's', 0, 0.15, 0.34), piece(S3.cyl(0.118, 0.105, 0.10, 20).rotateX(Math.PI / 2), 0x8d9492, 'm', 0, 0.15, 0.63), piece(S3.cyl(0.082, 0.082, 0.104, 18).rotateX(Math.PI / 2), 0x0b0d0e, 's', 0, 0.15, 0.632), piece(S3.tube([[0.10, 0.13, -0.02], [0.13, 0.20, -0.28], [0, 0.23, -0.40], [-0.13, 0.20, -0.28], [-0.10, 0.13, -0.02]], 0.014, 26), 0x2a2c2c, 's'), piece(S3.cyl(0.05, 0.056, 0.05, 14), 0x35393a, 's', 0, 0.32, 0)]);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 10).scale(1, 1.25, 1), new THREE.MeshBasicMaterial({ color: 0x3f8f62 })); bulb.position.set(0, 0.385, 0); const glow = halo(0x46d08a, 0.35, 0.35); glow.position.copy(bulb.position); head.add(bulb, glow); head.position.y = 0.62; const G = new THREE.Group(); G.add(base, head); G.position.set(x, y, z); g.scene.add(G);
  const q = { x, y, z, G, head, bulb, glow, yaw: rand(0, 6.28), shut: 0, w: null, tag: null }; head.rotation.y = q.yaw; q.tag = mark({ x, y: y + 0.95, z, r: 0.26, hit: (ammo, by) => shotAt(g, q, by) }); return q;
}
const lamp = (q, c, k) => { q.bulb.material.color.set(c); q.glow.material.color.set(c); q.glow.material.opacity = k; };
/** Somebody shot the lamp: the monitor stays shut for a while. */
function shotAt(g, q, by) { if (q.shut > 0) return; q.shut = 26; if (q.w) endWarn(q); lamp(q, 0x17120f, 0); g.audio.sfx('sk_shut', { pos: new THREE.Vector3(q.x, q.y + 0.9, q.z), volume: 1 }); if (by === g.player && !toldShot) { toldShot = true; g.hud.toast?.('放水銃を黙らせた — しばらく水は来ない', 'good'); } }
function layGates(g, b) {
  const nav = b.mgr.nav, H = b.home || b.pos; GATE = []; for (let i = 0; i < 260 && GATE.length < 6; i++) { const a = rand(0, 6.28), r = rand(7, 24), k = nav.nearestWalkable(H.x + Math.sin(a) * r, H.z + Math.cos(a) * r, 1.5); if (k < 0) continue; const c = nav.center(k); if (hdist(c, H) < 5 || GATE.some((q) => hdist(q, c) < 8) || (g.player && hdist(g.player.pos, c) < 8)) continue; const y = g.phys.groundAt(c.x, c.z, 0.1, b.pos.y + 2); if (Math.abs(y - b.pos.y) > 3) continue; let ok = true; for (const [i2, j] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) if (Math.abs(g.phys.groundAt(c.x + i2, c.z + j, 0.05, y + 0.5) - y) > 0.14) ok = false; let open = 0; for (let n = 0; n < 8; n++) if (!g.phys.raycast(c.x, y + 0.8, c.z, Math.sin(n * 0.785), 0, Math.cos(n * 0.785), 9)) open++; if (ok && open >= 4) GATE.push(monitor(g, c.x, y - 0.02, c.z)); }
}

// ---------------------------------------------------------------- the way of the water: a strip that lies on the ground
/** Ground points along the line until a wall, a step up or the end. */
function track(g, q, yaw) {
  const dx = Math.sin(yaw), dz = Math.cos(yaw), h = g.phys.raycast(q.x + dx * 0.7, q.y + 0.8, q.z + dz * 0.7, dx, 0, dz, LEN), max = Math.min(LEN, h ? h.t + 0.4 : LEN), P = []; let y = q.y; for (let s = 0.7; s <= max; s += 0.6) { const n = g.phys.groundAt(q.x + dx * s, q.z + dz * s, 0.1, y + 0.7); if (n > y + 0.62) break; y = n; P.push({ s, x: q.x + dx * s, y, z: q.z + dz * s }); } return { P, dx, dz, len: P.length ? P[P.length - 1].s : 0 };
}
const fan = (s) => 0.22 + 0.78 * Math.sin(clamp((s - 0.6) / 4.2, 0, 1) * 1.5708);      // it leaves the pipe narrow
function strip(g, T, half, mat) {
  const C = 5, n = T.P.length, a = new Float32Array(n * C * 3), u = new Float32Array(n * C * 2), I = []; T.P.forEach((p, i) => { for (let j = 0; j < C; j++) { const f = (j / (C - 1)) * 2 - 1, o = f * half * fan(p.s), x = p.x + T.dz * o, z = p.z - T.dx * o, k = i * C + j; a[k * 3] = x; a[k * 3 + 1] = clamp(g.phys.groundAt(x, z, 0.05, p.y + 0.35), p.y - 0.4, p.y + 0.3) + 0.105;      // the roads of the dam lie up to 9 cm over the walked height
      a[k * 3 + 2] = z; u[k * 2] = f; u[k * 2 + 1] = p.s; if (i && j) I.push(k - C - 1, k - 1, k - C, k - C, k - 1, k); } });
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(a, 3)); G.setAttribute('aS', new THREE.BufferAttribute(u, 2)); G.setIndex(I); const N = new Float32Array(n * C * 3); for (let i = 0; i < n * C; i++) N[i * 3 + 1] = 1; G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); const m = new THREE.Mesh(G, mat); m.renderOrder = 2; m.receiveShadow = true; m.frustumCulled = false; g.scene.add(m); return m;
}
const drop = (m) => { if (!m) return; m.parent?.remove(m); m.geometry.dispose(); m.material.dispose(); };
function endWarn(q) { drop(q.w?.m); q.w = null; }
function arm(g, q, T) { q.w = { t: WARN, T, m: null, yaw: q.yaw, say: 0, drip: 0 }; lamp(q, 0xff3a20, 0.8); const p = new THREE.Vector3(q.x, q.y + 1, q.z); g.audio.sfx('sk_siren', { pos: p, volume: 1 }); g.audio.sfx('sk_valve', { pos: p, volume: 0.9 }); if (!told) { told = true; g.hud.toast?.('放水の合図だ — 赤い灯の向く先から、横へ外れろ。灯は撃てば消える', 'warn'); } }

// ---------------------------------------------------------------- the water itself: a rolling front, foam on top, a sheet behind it
const PROF = [[-3.4, 0.015], [-2.5, 0.09], [-1.7, 0.22], [-1.05, 0.40], [-0.55, 0.62], [-0.18, 0.84], [0.08, 0.98], [0.30, 1.0], [0.47, 0.90], [0.53, 0.72], [0.45, 0.52], [0.40, 0.32], [0.50, 0.13], [0.74, 0.0]], NX = 40;
function front() {
  const np = PROF.length, n = (NX + 1) * np, a = new Float32Array(n * 3), c = new Float32Array(n * 3), u = new Float32Array(n * 2), I = []; for (let i = 0; i <= NX; i++) for (let j = 0; j < np; j++) { const k = i * np + j; u[k * 2] = ((i / NX) * 2 - 1) * HALF; u[k * 2 + 1] = j * 0.33; if (i < NX && j < np - 1) I.push(k, k + 1, k + np, k + np, k + 1, k + np + 1); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(a, 3)); G.setAttribute('color', new THREE.BufferAttribute(c, 3)); G.setAttribute('aS', new THREE.BufferAttribute(u, 2)); G.setIndex(I); const m = new THREE.Mesh(G, water()); m.frustumCulled = false; m.castShadow = true; m.renderOrder = 3; return m;
}
const bump = (x, t) => 0.5 * Math.sin(x * 2.3 + t * 2.1) + 0.3 * Math.sin(x * 5.1 - t * 3.7) + 0.2 * Math.sin(x * 9.7 + t * 6.1);
function shapeFront(m, k, T) {      // colour: r = how white, g = how whole (the crest is torn), b = fades at the sides and the tail
  const P = m.geometry.attributes.position, C = m.geometry.attributes.color, np = PROF.length; for (let i = 0; i <= NX; i++) { const u = (i / NX) * 2 - 1, x = u * HALF, e = Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 3)), h = 0.92 * k * e * (1 + 0.20 * bump(x, T)), lag = -0.8 * u * u + 0.20 * bump(x * 1.4 + 3, T * 1.2); for (let j = 0; j < np; j++) { const [z, y] = PROF[j], n = 0.055 * bump(x * 3.1 + j * 1.7, T * 1.8), q = i * np + j; P.setXYZ(q, x * (1 + 0.10 * y * n), Math.max(0, y * h + n * y), z * (0.55 + 0.45 * h) + lag * (0.4 + 0.6 * y) + n * (y + 0.2)); C.setXYZ(q, clamp(y * 1.05 + (j > 6 ? 0.25 : 0), 0, 1), j > 4 && j < 10 ? 0.38 : 0.62, clamp(j / 3, 0, 1) * clamp((1 - Math.abs(u)) * 5, 0, 1)); } } P.needsUpdate = C.needsUpdate = true; m.geometry.computeVertexNormals();
}
/** Spray over the wave: torn white water at the crest, droplets thrown ahead, mist left behind. */
function spray(g, W, p, k, dt) {
  const E = g.effects.puffs, T = W.T; if (!E) return; const side = () => rand(-HALF, HALF) * fan(W.s), low = g.effects.low ? 0.5 : 1; W.fx += dt * 190 * low; while (W.fx > 1) { W.fx--; const o = side(), q = Math.random(), X = p.x + T.dz * o, Z = p.z - T.dx * o, b = { r: 0.74, g: 0.79, b: 0.80 };
    if (q < 0.42) { const f0 = pick([RAGGED, BURST, WISPY]), v = SPEED * rand(0.72, 0.95), a = rand(0.15, 1.25); E.emit({ ...b, kind: PUFF, f0, f1: f0 === BURST ? rand(4, 9) : rand(0, 16), fps: 14, rot: rand(0, 6.28), rotV: rand(-1.5, 1.5), x: X + T.dx * a, y: p.y + rand(0.35, 1.2) * k, z: Z + T.dz * a, vx: T.dx * v + rand(-0.6, 0.6), vy: rand(0.4, 2.2), vz: T.dz * v + rand(-0.6, 0.6), grav: 5, drag: 0.6, a: rand(0.45, 0.75), life: rand(0.22, 0.45), s0: rand(0.16, 0.30), s1: rand(0.45, 0.85), ease: 1.6, soft: 0.25, near: 0.8, fin: 0.05, fout: 0.35 }); }
    else if (q < 0.9) { const v = SPEED * rand(0.8, 1.25); E.emit({ ...b, kind: q < 0.7 ? STREAK : DOT, x: X + T.dx * 0.8, y: p.y + rand(0.6, 1.15) * k, z: Z + T.dz * 0.8, vx: T.dx * v + rand(-1.2, 1.2), vy: rand(0.8, 4.2), vz: T.dz * v + rand(-1.2, 1.2), grav: 9.8, a: rand(0.4, 0.75), life: rand(0.3, 0.6), s0: rand(0.010, 0.028), s1: 0.010, stretch: 0.05, grow: 0.01, soft: 0.03, near: 0.3, fin: 0.03, fout: 0.6 }); }
    else E.emit({ ...b, kind: PUFF, f0: pick([CLOUD, WISPY]), f1: rand(0, 16), fps: 5, rot: rand(0, 6.28), rotV: rand(-0.3, 0.3), x: X - T.dx * 0.8, y: p.y + 0.4, z: Z - T.dz * 0.8, vx: T.dx * 3, vy: rand(0.2, 0.8), vz: T.dz * 3, drag: 1.4, a: rand(0.10, 0.2), life: rand(0.8, 1.6), s0: 0.6, s1: rand(1.4, 2.4), ease: 1.6, soft: 0.8, near: 1.8, fin: 0.2, fout: 0.3 }); }
}
function crash(g, W, p) { const E = g.effects.puffs, T = W.T; if (!E) return; for (let i = 0; i < 54; i++) { const o = rand(-HALF, HALF), big = i % 3 === 0, f0 = pick([RAGGED, BURST]); E.emit({ r: 0.74, g: 0.79, b: 0.80, ...(big ? { kind: PUFF, f0, f1: f0 === BURST ? rand(4, 9) : rand(0, 16), fps: 12, rot: rand(0, 6.28), rotV: rand(-1, 1), a: rand(0.35, 0.6), s0: 0.25, s1: rand(0.8, 1.4), ease: 1.6, soft: 0.4, near: 1 } : { kind: STREAK, a: rand(0.4, 0.7), s0: rand(0.006, 0.016), s1: 0.005, stretch: 0.04, grow: 0.01, soft: 0.03, near: 0.3 }), x: p.x + T.dz * o, y: p.y + rand(0.1, 0.6), z: p.z - T.dx * o, vx: T.dx * rand(-1, 3) + rand(-1.2, 1.2), vy: rand(1.2, 4.6), vz: T.dz * rand(-1, 3) + rand(-1.2, 1.2), grav: big ? 5 : 9.8, drag: 0.4, life: rand(0.4, 0.8), fin: 0.05, fout: 0.4 }); } }
function release(g, q) {
  const T = q.w.track; endWarn(q); lamp(q, 0xff3a20, 0.5); if (!T || T.len < 3) return; const m = front(); g.scene.add(m); const sm = wetMat(false), s = strip(g, T, HALF * 1.12, sm); s.geometry.setDrawRange(0, 0); WAVES.push({ q, T, s: 0.8, t: 0, m, wet: s, out: 0, hit: new Set(), fx: 0 }); g.audio.sfx('sk_wave', { pos: new THREE.Vector3(q.x, q.y + 0.6, q.z), volume: 1 });
}
const at = (T, s) => { const i = clamp((s - 0.7) / 0.6, 0, T.P.length - 1), a = T.P[Math.floor(i)], b = T.P[Math.min(T.P.length - 1, Math.ceil(i))], k = i % 1; return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k }; };
let SWEPT = null;
function stepWaves(g, dt) {
  const P = g.player; CLK.value += dt;
  for (const W of [...WAVES]) {
    W.t += dt; const T = W.T, s0 = W.s; if (!W.out) { W.s = Math.min(T.len, W.s + SPEED * dt); if (W.s >= T.len) W.out = 0.001; } else W.out += dt;
    const p = at(T, W.s), n = at(T, Math.min(T.len, W.s + 0.8)), k = clamp(W.t / 0.18, 0, 1) * (W.out ? clamp(1 - W.out / 0.45, 0, 1) : 1) * (1 - 0.25 * (W.s / LEN)); W.m.visible = k > 0.02; W.m.position.set(p.x, p.y + 0.05, p.z); W.m.rotation.set(-Math.atan2(n.y - p.y, 0.8) * 0.8, Math.atan2(T.dx, T.dz), 0, 'YXZ'); shapeFront(W.m, k, W.t); W.m.scale.x = fan(W.s) * 1.06; W.wet.geometry.setDrawRange(0, Math.max(0, Math.floor((W.s - 0.7) / 0.6)) * 24); W.wet.material.userData.k.value = clamp((5.5 - W.out) / 4, 0, 1); W.wet.material.userData.h.value = clamp(1 - W.out / 2.2, 0, 1);
    if (!W.out) spray(g, W, p, k, dt); else if (!W.crash) { W.crash = true; crash(g, W, p); }
    if (!W.out && P && !P.dead && !W.hit.has(P)) { const x = P.pos.x - W.q.x, z = P.pos.z - W.q.z, al = x * T.dx + z * T.dz, off = Math.abs(x * T.dz - z * T.dx); if (al > s0 - 0.5 && al < W.s + 0.7 && off < HALF * fan(al) + 0.2) { const y = at(T, al).y; if (P.pos.y - y < 0.62 && P.pos.y - y > -1) { W.hit.add(P); SWEPT = { t: 0.95, W, side: x * T.dz - z * T.dx }; for (const [q, d] of [['legL', 12], ['legR', 12], ['stomach', 14]]) wearDown(P, q, d); g.camShake?.(0.4); g.audio.sfx('water_splash', { pos: P.pos.clone(), volume: 0.8 }); g.hud.toast?.('水に押し流された！', 'warn'); W.q.owner?.ctl?.squad?.bark('hit', true); } } }
    if (W.out > 5.6) { WAVES.splice(WAVES.indexOf(W), 1); W.m.parent?.remove(W.m); W.m.geometry.dispose(); drop(W.wet); }
  }
  if (SWEPT) { const S = SWEPT, T = S.W.T; S.t -= dt; if (S.t <= 0 || !P || P.dead) SWEPT = null; else { const v = 8.5 * Math.min(1, S.t / 0.5), k = Math.min(1, dt * 14); P.vel.x += (T.dx * v - P.vel.x) * k; P.vel.z += (T.dz * v - P.vel.z) * k; slow(0.5, 0.9); ail('水流', 0.6); } }
}
function stepGates(g, dt) {
  for (const q of GATE) {
    if (q.shut > 0) { q.shut -= dt; if (q.shut <= 0) lamp(q, 0x3f8f62, 0.35); continue; } const w = q.w; if (!w) { if (q.cool > 0 && (q.cool -= dt) <= 0) lamp(q, 0x3f8f62, 0.35); continue; }
    w.t -= dt; const T = w.T, live = T && T.alive !== false; if (live && w.t > LOCK) { const a = Math.atan2(T.pos.x - q.x, T.pos.z - q.z); let d = a - q.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); q.yaw += clamp(d, -3.4 * dt, 3.4 * dt); if ((w.say -= dt) <= 0) { w.say = 0.12; drop(w.m); w.track = track(g, q, q.yaw); w.m = w.track.P.length > 2 ? strip(g, w.track, HALF, wetMat(true)) : null; } } else if (!w.lock) { w.lock = true; drop(w.m); w.track = track(g, q, q.yaw); w.m = w.track.P.length > 2 ? strip(g, w.track, HALF, wetMat(true)) : null; }
    q.head.rotation.y = q.yaw; if (w.m) { w.m.material.userData.k.value = clamp((WARN - w.t) / 0.5, 0, 1); w.m.material.userData.h.value = w.lock ? 1 : 0; } q.glow.material.opacity = 0.55 + 0.35 * Math.sin(w.t * (w.lock ? 26 : 11)); q.bulb.material.color.setScalar(1).multiply(new THREE.Color(0xff3a20)).multiplyScalar(0.75 + 0.35 * Math.sin(w.t * (w.lock ? 26 : 11)));
    if ((w.drip -= dt) <= 0) { w.drip = 0.022; const dx = Math.sin(q.yaw), dz = Math.cos(q.yaw), v = rand(1.2, 3.2) + (w.lock ? 2 : 0); g.effects.puffs?.emit({ r: 0.72, g: 0.78, b: 0.79, ...(Math.random() < 0.35 ? { kind: PUFF, f0: pick([RAGGED, WISPY]), f1: rand(0, 16), fps: 12, rot: rand(0, 6.28), rotV: rand(-1, 1), a: 0.35, s0: 0.05, s1: rand(0.16, 0.3), soft: 0.1, near: 0.5 } : { kind: STREAK, a: 0.6, s0: rand(0.006, 0.014), s1: 0.006, stretch: 0.05, soft: 0.02, near: 0.3 }), x: q.x + dx * 0.72, y: q.y + 0.75, z: q.z + dz * 0.72, vx: dx * v + rand(-0.2, 0.2), vy: rand(-0.2, 0.4), vz: dz * v + rand(-0.2, 0.2), grav: 9.8, life: rand(0.3, 0.45), fin: 0.03, fout: 0.6 }); }
    if (w.t <= 0) { q.cool = 7; release(g, q); }
  }
}
export const gates = () => GATE;
export { arm };      // tests

// ---------------------------------------------------------------- how he fights
AI.sluice = function aiSluice(c, b, dt) {
  const S = c.squad, g = b.game, hp = b.health.total; if (!c.laid) { c.laid = true; layGates(g, b); for (const q of GATE) q.owner = b; }
  c.gateCd = (c.gateCd ?? 3) - dt; if (!c.angry && hp < b.health.max * 0.45) { c.angry = true; c.gateCd = Math.min(c.gateCd, 0.5); S.bark('angry', true); }
  if (c.gateCd > 0 || !COMBAT.has(b.state) || !b.target || b.target.alive === false || g.time - b.lastSeenT > 7) return undefined; const T = b.target;
  const L = GATE.filter((q) => !q.w && q.shut <= 0 && !(q.cool > 0)).map((q) => { const d = hdist(q, T.pos), tr = d > 4.5 && d < LEN - 2 && Math.abs(q.y - T.pos.y) < 4 ? track(g, q, Math.atan2(T.pos.x - q.x, T.pos.z - q.z)) : null; return { q, d, ok: tr && tr.len > d - 0.6 }; }).filter((o) => o.ok).sort((p, q) => Math.abs(p.d - 11) - Math.abs(q.d - 11));
  if (!L.length) { c.gateCd = 1.5; return undefined; } arm(g, L[0].q, T); if (c.angry) { const a0 = Math.atan2(T.pos.x - L[0].q.x, T.pos.z - L[0].q.z), two = L.slice(1).find((o) => Math.abs(Math.sin(Math.atan2(T.pos.x - o.q.x, T.pos.z - o.q.z) - a0)) > 0.5); if (two) arm(g, two.q, T); }
  c.gateCd = c.angry ? rand(7, 9.5) : rand(9, 12); S.bark('gate', true); if (Math.random() < 0.5) S.orderFlank(b.lastSeen || b.pos, 1); return undefined;
};

// ---------------------------------------------------------------- what he wears: the sedge hat, a straw rain cape, the key of the gates, a hand siren
function tier(L, pts, n, a0, a1, col, seed) {      // one row of straw: ragged at the bottom, outside and inside
  for (const side of [1, -1]) { const Q = (side > 0 ? [...pts].reverse() : pts).map(([x, y]) => new THREE.Vector2(x - (side > 0 ? 0 : 0.012), y)), g = new THREE.LatheGeometry(Q, n, a0, a1 - a0), P = g.attributes.position, m = Q.length; for (let i = 0; i < P.count; i++) { const c = Math.floor(i / m), r = i % m, k = side > 0 ? 1 - r / (m - 1) : r / (m - 1), s = Math.sin(c * 12.9898 + seed) * 43758.5453, h = s - Math.floor(s), f = 1 + (c % 2 ? 0.045 : -0.025) * k; P.setXYZ(i, P.getX(i) * f, P.getY(i) - 0.09 * h * k * k, P.getZ(i) * f); } g.computeVertexNormals(); L.push(piece(g, side > 0 ? col : 0x3a2f1b, 's')); }
}
function hat() {
  const L = [], y = 1.70, S1 = 0x9a8454; L.push(piece(S3.lathe([[0.0, 0.165], [0.05, 0.150], [0.19, 0.065], [0.345, -0.045], [0.352, -0.055], [0.335, -0.052], [0.18, 0.045], [0.0, 0.12]], 40), S1, 's', 0, y, 0.0)); for (const [r, h] of [[0.09, 0.128], [0.16, 0.085], [0.23, 0.040], [0.30, -0.010], [0.345, -0.048]]) L.push(piece(S3.tor(r, 0.0052).rotateX(Math.PI / 2), 0x5f4c2a, 's', 0, y + h, 0)); for (let i = 0; i < 20; i++) { const a = i * 0.31416; L.push(piece(S3.box(0.006, 0.004, 0.37, 0.001), 0x7c6840, 's', Math.sin(a) * 0.19, y + 0.066, Math.cos(a) * 0.19, 0.60, 0, 0)); const q = L[L.length - 1]; void q; L.pop(); const g = S3.box(0.007, 0.004, 0.36, 0.001).rotateX(0.565).translate(0, 0.068, 0.19).rotateY(a); L.push(piece(g, 0x7c6840, 's', 0, y, 0)); }
  L.push(piece(S3.tube([[0.10, y + 0.03, 0.02], [0.095, y - 0.10, 0.06], [0, y - 0.20, 0.10], [-0.095, y - 0.10, 0.06], [-0.10, y + 0.03, 0.02]], 0.006, 24), 0x6a2a22, 's')); return L;
}
function cape() {
  const L = [], a0 = Math.PI * 0.42, a1 = Math.PI * 1.58; tier(L, [[0.225, 1.16], [0.265, 1.02], [0.31, 0.84], [0.33, 0.74]], 54, a0, a1, 0x6d5c36, 1); tier(L, [[0.205, 1.34], [0.262, 1.24], [0.30, 1.10], [0.318, 1.00]], 54, a0, a1, 0x7d6a40, 2); tier(L, [[0.10, 1.50], [0.19, 1.455], [0.262, 1.36], [0.292, 1.22]], 54, a0 - 0.2, a1 + 0.2, 0x8d784a, 3); for (const g of L) g.scale(1, 1, 0.86);
  const a = -0.5, ax = (t, o = 0) => [Math.sin(a) * t + Math.cos(a) * o, 1.22 + Math.cos(a) * t - Math.sin(a) * o], bar = (geo, c, k, t, o = 0) => { const [x, y] = ax(t, o); L.push(piece(geo, c, k, x, y, -0.325, 0, 0, -a)); }; bar(S3.cyl(0.0155, 0.0155, 1.25, 12), 0x5a5f5e, 'm', 0.08); bar(S3.cyl(0.017, 0.017, 0.46, 12).rotateZ(Math.PI / 2), 0x5a5f5e, 'm', 0.70); for (const s of [1, -1]) bar(S3.cyl(0.022, 0.022, 0.10, 12).rotateZ(Math.PI / 2), RED, 's', 0.70, 0.20 * s); bar(S3.box(0.062, 0.10, 0.062, 0.006), 0x6b706e, 'm', -0.57); return L;
}
function siren() { return [piece(S3.cyl(0.075, 0.075, 0.09, 20).rotateZ(Math.PI / 2), 0x8e2a1e, 's', -0.235, 0.98, 0.02), piece(S3.lathe([[0.03, 0], [0.036, 0.03], [0.075, 0.085], [0.07, 0.085], [0.028, 0.02]], 20).rotateZ(Math.PI / 2), 0x8d9492, 'm', -0.28, 0.98, 0.02), piece(S3.cyl(0.008, 0.008, 0.09, 8), 0x8d9492, 'm', -0.20, 1.03, 0.09), piece(S3.sph(0.016), 0x1c1c1a, 's', -0.20, 1.08, 0.09)]; }

kitAdd({
  update(g, dt, dir) { for (const S of dir.squads) if (S.def.id === 'skm') { const b = S.boss; if (!b._gear && b.v?.rig) { b._gear = true; wearProp(b, B.head, hat(), { jaw: { x: 0.22, f: 0.24, b: -0.20, h: 0.20 } }); wearProp(b, B.spine2, cape(), { pack: { x: 0.27, y0: 0.76, y1: 1.42, z: -0.27 } }); wearProp(b, B.pelvis, siren()); } } if (GATE.length) stepGates(g, dt); if (GATE.length || SWEPT) stepWaves(g, dt); },
  reset() { for (const q of GATE) { drop(q.w?.m); unmark(q.tag); q.bulb.geometry.dispose(); q.bulb.material.dispose(); q.glow.material.dispose(); free(q.G); } for (const W of WAVES) { W.m.parent?.remove(W.m); W.m.geometry.dispose(); drop(W.wet); } GATE = []; WAVES = []; SWEPT = null; told = toldShot = false; },
});

// ---------------------------------------------------------------- the squad
BOSSES.skm = {
  id: 'skm', map: 'dam', kind: 'b_sekimori', escortKind: 'e_sekimori', escorts: [3, 3], chance: 0.3, ai: 'sluice', look: 'sluice', voice: 0.70,
  title: '灰沢ダムの水門番', en: 'KEEPER OF THE GATES', area: '谷底の導水路', music: 0.88, leash: 32,
  spots: [{ x: 14, z: -60 }, { x: 46, z: -100 }],
  onDeath() { for (const q of GATE) { if (q.w) endWarn(q); q.shut = 1e9; lamp(q, 0x17120f, 0); } },
  lines: {
    engage: ['川筋に立つな。……そこは水の通り道だ。', '四十年、一度も刻限を違えたことはない。', '水番の許しなく、谷へ下りたか。'],
    gate: ['放水、始め。', '合図は鳴らした。あとは知らん。', '一番、開け。……逃げるなら今だぞ。', '水が行くぞ。'],
    hit: ['言わんことではない。', '流木と同じだ、ただ流れていけ。', '水に逆らうな。'],
    angry: ['全門、開放だ。', '堰が切れる。……もう誰にも止められん。'],
    hurt: ['まだ、閉めるわけにはいかん。', '笠に穴が開いた。雨が漏る。'],
    loss: ['水番が一人、流された。', '持ち場を離れるな、水位を見ろ。'],
  },
};
LOOT.skm = ({ put }) => {
  put('l_sekimori'); put('a_762ap', { count: Math.round(rand(40, 60)) }); put('cash', { count: Math.round(rand(40000, 90000)) }); put('m_surg'); put(pick(['l_watch', 'l_chain', 'l_whiskey']));
};
