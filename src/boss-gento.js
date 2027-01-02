// ============================================================
// GREYZONE — 映写技師「幻灯」 (霧ヶ崎旧市街・ホテル霧ヶ崎前の通り): the last projectionist of the old town. He still shows pictures; they are all of himself.
// Fighting style: he is seldom alone, and only one of him is real.
//  • 影 — his lamp throws up to three pictures of himself on the street. They move as he moves, but they do not shoot, carry no projector, have no shadow on the
//    ground, and lines run through them. A ray of light leads from every picture back to the lamp on his shoulder: follow it and you have him. While everybody looks
//    at the pictures his ushers go round the side. A round through a picture puts it out; so does anything that stands in its ray.
//  • 焼き付け — he lays a frame of light on the ground round his enemy, a hand runs once round in it (2.4 s), then it flashes. Out of the frame, or something solid
//    between you and the lens on his chest: nothing happens. It wears down and dazzles, it never kills (wearDown).
//  • The projector (the big reel and the lamp) can be shot: every picture goes out, the flash is off, he staggers, and it takes him a while to thread the film again.
//  • 巻き戻し — badly hurt he changes places with one of his pictures, once each time. Both blink for two seconds before.
// Pictures are no people: they are not in bots, count for nothing and are on no map. One costs two draws of the far body and borrows the pose of the man himself.
// Debug: game.bosses.spawnSquad('gnt') on 霧ヶ崎旧市街.
// ============================================================
import * as THREE from 'three';
import { KINDS } from './bots.js';
import { BOSSES, AI, LOOT, BOSS_BAG, COMBAT } from './bosses.js';
import { BOSS_KINDS } from './goals.js';
import { registerSfx } from './audio.js';
import { rand, pick, clamp, damp, glowTexture } from './utils.js';
import { kitAdd, BONE as B, S3, piece, build, free, halo, wearProp, slow, ail, wearDown, hdist, mark, unmark } from './boss-kit.js';
import { PUFF, DOT, WISPY } from './fx/puffs.js';

Object.assign(KINDS, {
  b_gento: {
    name: '映写技師「幻灯」', faction: 'scav', hp: 2.0, aim: 0.021, react: [0.24, 0.44], view: 54, color: 0x4a3626, pants: 0x2e2620, head: 0x8a6650,
    weapons: [['w_hk416', 1]], armor: [['ar_elite', 1]], helmet: [['hm_heavy', 1]], ammo: 'a_556ap',
    hat: 'hood', burst: [3, 6], courage: 0.95, boss: true,
  },
  e_gento: {
    name: '幻灯の案内係', faction: 'scav', hp: 1.2, aim: 0.030, react: [0.25, 0.5], view: 54, color: 0x5a2026, pants: 0x25242a, head: 0x8a6c55,
    weapons: [['w_kr556', 3], ['w_vk5', 3], ['w_g36c', 1]], armor: [['ar_plate', 2], ['ar_assault', 1]], helmet: [['hm_bump', 2], ['hm_ball', 1]],
    hat: 'helmet', burst: [3, 5], courage: 0.95,
  },
});
BOSS_KINDS.b_gento = '幻灯';
BOSS_BAG.gnt = 'bp_gento';

// Recordings of these names: audio-defs.js. What is here sounds only until they are loaded. Single soft sounds, no rattling of a machine.
registerSfx('gn_lamp', { prio: 4, reverb: 0.15, gain: 0.4, vary: 0.03, ref: 9, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 1100 * p, q: 1.6, a: 0.001, d: 0.07, g: 0.3 }); v.tone(t + 0.04, { type: 'sine', f: 180 * p, f2: 260, a: 0.15, hold: 0.1, d: 0.4, g: 0.1 }); } });
registerSfx('gn_flash', { prio: 5, reverb: 0.2, gain: 0.5, vary: 0.03, ref: 11, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 900 * p, f2: 260, sweep: 0.3, q: 0.7, a: 0.004, d: 0.4, g: 0.4 }); v.tone(t, { type: 'sine', f: 120 * p, f2: 60, a: 0.004, d: 0.3, g: 0.25 }); } });
registerSfx('gn_out', { prio: 3, reverb: 0.15, gain: 0.35, vary: 0.05, ref: 7, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 1500 * p, f2: 500, sweep: 0.12, q: 1, a: 0.002, d: 0.14, g: 0.3 }); } });
registerSfx('gn_break', { prio: 4, reverb: 0.2, gain: 0.45, vary: 0.04, ref: 9, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 2400 * p, q: 1.6, a: 0.001, d: 0.2, g: 0.3 }); v.tone(t, { type: 'sine', f: 330 * p, f2: 190, a: 0.002, d: 0.3, g: 0.1 }); } });

const V3 = THREE.Vector3, _a = new V3(), _b = new V3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
const N_IMG = 3, WIND = 1.1, SHOW = 14;                // pictures at a time · the lamp comes on · how long they stay
const FW = 4.6, FD = 3.6, BURN = 2.4;                  // frame of light: across, along, time until the flash
const BLINK = 2.0, LAMP_HP = 4, DARK = 14;             // both blink before they change places · rounds the projector takes · seconds without light
const LIGHT = new THREE.Color(1.0, 0.84, 0.52), HOT = new THREE.Color(1.0, 0.42, 0.14);
/** Where the light comes from, in the rest pose: the lamp on his right shoulder (pictures), the lens on his chest (the flash). */
const LAMP_AT = new V3(-0.235, 1.615, -0.085), LENS_AT = new V3(0, 1.315, 0.215), REEL_HI = new V3(0.205, 1.735, -0.285), REEL_LO = new V3(-0.165, 1.030, -0.300);
let SHOWS = [], told = {};
const say = (g, k, s, kind) => { if (told[k]) return; told[k] = true; g.hud.toast?.(s, kind); };
const off = (o) => { if (!o) return; o.parent?.remove(o); o.geometry?.dispose(); o.material?.dispose(); };
/** A point of the rest pose on his chest and back, where it is now. */
function at(b, p, o = new V3()) { if (!b.v?.rig) return o.set(b.pos.x, b.pos.y + p.y, b.pos.z); b.v.root.updateWorldMatrix(true, false); return o.copy(p).applyMatrix4(_m.fromArray(b.v.rig.m, B.spine2 * 16)).applyMatrix4(b.v.root.matrixWorld); }

// ---------------------------------------------------------------- what light looks like
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
/** The picture of a man: dark inside, bright along the edge, lines running down through it. Borrows body and pose (see stepShow). */
const VERT = `attribute vec4 tint; uniform float uT, uTear; varying vec3 vN, vV, vW; varying float vL;
#include <common>
#include <skinning_pars_vertex>
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4(transformed, 1.0); float y = w.y * 3.0; w.xz += vec2(sin(y + uT * 2.3), cos(y * 1.3 + uT * 1.9)) * 0.012 + uTear * vec2(sin(floor(y * 3.0) * 12.9 + uT * 40.0), cos(floor(y * 3.0) * 7.7)) * 0.16;
  vN = normalize(normalMatrix * objectNormal); vW = w.xyz; vec4 m = viewMatrix * w; vV = -m.xyz; vL = dot(tint.rgb, vec3(0.3, 0.59, 0.11)); gl_Position = projectionMatrix * m;
}`;
const FRAG = `uniform vec3 uC; uniform float uT, uK, uY; varying vec3 vN, vV, vW; varying float vL;
void main() {
  float h = vW.y - uY, rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0), up = 0.5 + 0.5 * normalize(vN).y, px = fwidth(vW.y) * 24.0;
  float line = mix(smoothstep(0.30, 0.46, abs(fract(vW.y * 24.0 + uT * 0.9) - 0.5)), 0.20, clamp(px * 1.4, 0.0, 1.0)), band = smoothstep(0.90, 1.0, sin(h * 2.6 + uT * 2.2)), fl = 0.92 + 0.08 * sin(uT * 31.0) * sin(uT * 17.3);
  vec3 c = uC * (0.022 + 0.26 * vL + 0.07 * up + 0.80 * rim + 0.38 * line + 0.30 * band) * fl; gl_FragColor = vec4(c, clamp(0.76 + 0.20 * rim + 0.12 * line, 0.0, 0.96) * smoothstep(-0.02, 0.16, h) * uK);${OUT}`;
const bodyMat = () => new THREE.ShaderMaterial({ uniforms: { uC: { value: LIGHT.clone() }, uT: { value: rand(0, 50) }, uK: { value: 0 }, uTear: { value: 0 }, uY: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthFunc: THREE.LessEqualDepth });
/** First only the depth, so that nothing inside the body shines through. */
const depthMat = (m) => new THREE.ShaderMaterial({ uniforms: m.uniforms, vertexShader: VERT, fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }', colorWrite: false, transparent: true });
/** A ray: round, soft at the edge, brighter at the lamp, motes that drift away from it. Unit length along z; aimed by aimRay. */
let RAY = null;
const rayGeo = () => { if (RAY) return RAY; const n = 20, s = 14, P = [], U = [], I = []; for (let i = 0; i <= s; i++) for (let j = 0; j <= n; j++) { const a = (j / n) * 6.28319; P.push(Math.cos(a), Math.sin(a), i / s); U.push(j / n, i / s); } for (let i = 0; i < s; i++) for (let j = 0; j < n; j++) { const k = i * (n + 1) + j; I.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); } RAY = new THREE.BufferGeometry(); RAY.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); RAY.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); RAY.setIndex(I); return RAY; };
const rayMat = () => new THREE.ShaderMaterial({ uniforms: { uC: { value: LIGHT.clone() }, uK: { value: 0 }, uT: { value: rand(0, 9) }, uA: { value: new V3() }, uB: { value: new V3() }, uR: { value: new V3(0.03, 0.4, 0.8) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: `uniform vec3 uA, uB, uR; varying vec2 vU; varying vec3 vW, vN; void main() { vec3 d = normalize(uB - uA), s = normalize(cross(d, vec3(0.0, 1.0, 0.0))), u = cross(s, d); float t = position.z; vec2 r = mix(vec2(uR.x), uR.yz, t); vec3 w = mix(uA, uB, t) + s * position.x * r.x + u * position.y * r.y; vU = uv; vW = w; vN = normalize(s * position.x / max(r.x, 0.01) + u * position.y / max(r.y, 0.01)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
  fragmentShader: `uniform vec3 uC; uniform float uK, uT; varying vec2 vU; varying vec3 vW, vN; float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } void main() { vec3 v = cameraPosition - vW; float f = pow(abs(dot(normalize(v), vN)), 1.6), t = vU.y, near = mix(1.0, 0.34, sqrt(t)), run = 0.72 + 0.28 * smoothstep(0.35, 0.75, sin(t * 26.0 - uT * 7.0)), streak = 0.80 + 0.35 * h(vec2(floor(vU.x * 20.0), floor(uT * 9.0))); gl_FragColor = vec4(uC, f * near * run * streak * uK * smoothstep(0.35, 1.6, length(v)));${OUT}` });
function ray(g) { const m = new THREE.Mesh(rayGeo(), rayMat()); m.frustumCulled = false; m.renderOrder = 6; g.scene.add(m); return m; }
const offRay = (m) => { if (m) { m.parent?.remove(m); m.material.dispose(); } };

// ---------------------------------------------------------------- a picture
let HAT = null;
const hatGeo = () => { if (!HAT) { const G = build([...hat(), ...gate()]); HAT = new THREE.BufferGeometry(); const P = [], N = []; for (const m of G.children) { P.push(...m.geometry.attributes.position.array); N.push(...m.geometry.attributes.normal.array); m.geometry.dispose(); } HAT.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); HAT.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); HAT.setAttribute('tint', new THREE.Uint8BufferAttribute(new Uint8Array(P.length / 3 * 4).fill(38), 4, true)); } return HAT; };
const shape = (b) => { const w = b.v?.full || b.v?.wear; return w?.g?.[1] || w?.g?.[2] || null; };
function image(g, b, p) {
  const geo = shape(b); if (!geo) return null; const G = new THREE.Group(), mat = bodyMat(), dm = depthMat(mat), M = [];
  for (const [q, o] of [[dm, 4], [mat, 5]]) { const m = new THREE.SkinnedMesh(geo, q); m.bindMode = THREE.DetachedBindMode; m.bind(b.v.rig.skeleton, new THREE.Matrix4()); m.boundingSphere = new THREE.Sphere(new V3(0, 0.9, 0), 1.9); m.renderOrder = o; m.name = 'picture'; const h = new THREE.Mesh(hatGeo(), q); h.matrixAutoUpdate = false; h.frustumCulled = false; h.renderOrder = o; G.add(m, h); M.push(m, h); }
  G.scale.copy(b.v.root.scale); g.scene.add(G); const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTexture(), color: LIGHT, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); pool.renderOrder = 3; g.scene.add(pool);
  return { x: p.x, y: p.y, z: p.z, yaw: b.yaw, G, M, mat, dm, pool, ray: ray(g), k: 0, lit: true, dim: 0, out: false, tear: 0, blink: 0, chk: rand(0, 0.2), mark: null };
}
function dropImage(q) { if (q.mark) unmark(q.mark); q.mark = null; q.G.parent?.remove(q.G); q.mat.dispose(); q.dm.dispose(); off(q.pool); offRay(q.ray); }
/** He is shot at and it was only light. */
function pierce(g, S, q) {
  if (q.out || !q.lit || q.k < 0.3) return; q.out = true; q.tear = 1; g.audio.sfx('gn_out', { pos: new V3(q.x, q.y + 1.2, q.z), volume: 1 }); const E = g.effects.puffs;
  for (let i = 0; i < 26 && E; i++) E.emit({ kind: DOT, r: 1, g: 0.84, b: 0.5, er: 0.9, eg: 0.7, eb: 0.35, x: q.x + rand(-0.25, 0.25), y: q.y + rand(0.3, 1.8), z: q.z + rand(-0.25, 0.25), vx: rand(-0.6, 0.6), vy: rand(-0.2, 0.9), vz: rand(-0.6, 0.6), drag: 1.5, a: 0.9, life: rand(0.35, 0.8), s0: rand(0.012, 0.026), s1: 0.008, soft: 0.02, near: 0.2, fin: 0, fout: 0.4 });
  say(g, 'pierce', '影だった — 光の筋をたどると、映写機を背負った本物がいる', 'info'); if (Math.random() < 0.5) S.c.squad.bark('pierce');
}
const left = (S) => S.list.filter((q) => !q.out);

/** Places for the pictures: on his own floor, in the light of his lamp, before the eyes of his enemy, apart from each other and from everybody. */
function places(g, b, T, n) {
  const nav = b.mgr.nav, L = [], a0 = Math.atan2(T.x - b.pos.x, T.z - b.pos.z), eye = at(b, LAMP_AT, new V3()), Z = b.leash;
  for (let i = 0; i < 90 && L.length < n; i++) {
    const s = (i + L.length) % 2 ? 1 : -1, a = a0 + s * rand(0.35, i < 50 ? 1.5 : 2.6), r = rand(3.6, 9), k = nav.nearestWalkable(b.pos.x + Math.sin(a) * r, b.pos.z + Math.cos(a) * r, 1.2); if (k < 0) continue; const c = nav.center(k), y = g.phys.groundAt(c.x, c.z, 0.1, b.pos.y + 1);
    if (Math.abs(y - b.pos.y) > 0.9 || hdist(c, b.pos) < 2.8 || hdist(c, T) < 3.5 || L.some((q) => hdist(q, c) < 2.4) || (Z && hdist(c, Z) > Z.r - 1.5) || !g.phys.los(eye.x, eye.y, eye.z, c.x, y + 1.1, c.z)) continue;
    if (i < 60 && !g.phys.los(T.x, (T.y ?? b.pos.y) + 1.5, T.z, c.x, y + 1.2, c.z)) continue; L.push({ x: c.x, y, z: c.z });
  } return L;
}

// ---------------------------------------------------------------- the frame of light on the ground
const LIE = { transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }' };
/** As on the strip at the head of a film: a cross, two rings, and a hand that runs round once. Behind the hand it is bright, the rest is darkened: it has to be read on pale flagstones too. */
const frameMat = () => new THREE.ShaderMaterial({ ...LIE, uniforms: { uC: { value: LIGHT.clone() }, uK: { value: 0 }, uF: { value: 0 }, uB: { value: 0 } },
  fragmentShader: `uniform vec3 uC; uniform float uK, uF, uB; varying vec2 vU; void main() {
    vec2 p = vU * vec2(${(FW / 2).toFixed(2)}, ${(FD / 2).toFixed(2)}), e = vec2(${(FW / 2).toFixed(2)}, ${(FD / 2).toFixed(2)}) - abs(p); float d = min(e.x, e.y), r = length(p), a = atan(p.x, p.y) / 6.28319; a = a < 0.0 ? a + 1.0 : a;
    float edge = smoothstep(0.11, 0.08, d), hole = step(e.x, 0.44) * step(0.17, e.x) * smoothstep(0.10, 0.07, abs(fract(p.y * 2.0) - 0.5) * 0.5), strip = smoothstep(0.025, 0.012, abs(e.x - 0.50));
    float in_ = step(0.50, e.x), ring = max(smoothstep(0.045, 0.025, abs(r - 1.30)), smoothstep(0.045, 0.025, abs(r - 1.10))), cross_ = smoothstep(0.03, 0.015, min(abs(p.x), abs(p.y))) * 0.6, done = step(a, uF), hand = smoothstep(0.05, 0.02, abs(a - uF) * 6.28319 * r) * step(0.02, uF);
    float k = max(max(edge, hole * 0.85), max(strip * 0.7, in_ * max(max(ring, cross_), max(done * 0.34, hand)))); k = clamp(max(k, uB), 0.0, 1.0); float a_ = max(k, 0.44); gl_FragColor = vec4(mix(vec3(0.012, 0.010, 0.008), uC * 1.25, k / a_), a_ * uK);${OUT}` });
function frame(g, T, dir) {
  const nx = 16, nz = 12, P = [], U = [], I = [], V = [], s = Math.sin(dir), c = Math.cos(dir); for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = (i / nx) * 2 - 1, v = (j / nz) * 2 - 1, lx = u * FW / 2, lz = v * FD / 2, x = T.x + c * lx + s * lz, z = T.z - s * lx + c * lz, y = g.phys.groundAt(x, z, 0.05, T.y + 0.8), ok = Math.abs(y - T.y) < 0.9; P.push(x, (ok ? y : T.y) + 0.05, z); U.push(u, v); V.push(ok); }
  const tri = (a, b, d) => { if (V[a] && V[b] && V[d] && Math.max(P[a * 3 + 1], P[b * 3 + 1], P[d * 3 + 1]) - Math.min(P[a * 3 + 1], P[b * 3 + 1], P[d * 3 + 1]) < 0.5) I.push(a, b, d); };      // nothing hangs in the air over an edge
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; tri(a, a + 1, a + nx + 1); tri(a + 1, a + nx + 2, a + nx + 1); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I); const m = new THREE.Mesh(G, frameMat()); m.frustumCulled = false; m.renderOrder = 4; g.scene.add(m); return m;
}
/** Does somebody at P stand in the frame? */
export const inFrame = (F, P) => { const dx = P.x - F.x, dz = P.z - F.z, s = Math.sin(F.dir), c = Math.cos(F.dir), u = c * dx - s * dz, v = s * dx + c * dz; return Math.abs(u) < FW / 2 && Math.abs(v) < FD / 2 && Math.abs((P.y ?? F.y) - F.y) < 2; };
/** Does the light of the lens reach him, or is there something in between? (chest or head) */
const reached = (g, b, P) => { const e = at(b, LENS_AT, _a), y = (P.y ?? 0) + (P.h || 1.2); return g.phys.los(e.x, e.y, e.z, P.x, y, P.z); };
function startBurn(g, S, T) { const b = S.b, y = g.phys.groundAt(T.x, T.z, 0.1, (T.y ?? b.pos.y) + 0.6), F = { x: T.x, y, z: T.z, dir: Math.atan2(T.x - b.pos.x, T.z - b.pos.z), t: 0, st: 'wait', fade: 0 }; F.m = frame(g, F, F.dir); F.ray = ray(g); S.burn = F; S.burnt++; g.audio.sfx('gn_lamp', { pos: at(b, LENS_AT, new V3()), volume: 1, pitch: 0.8 }); S.c.squad.bark('burn', true); say(g, 'burn', '光の枠から出ろ — 遮蔽の裏でも防げる', 'warn'); return F; }
function endBurn(S) { const F = S.burn; if (!F) return; off(F.m); offRay(F.ray); S.burn = null; }
function flash(g, S) {
  const F = S.burn, b = S.b, P = g.player; F.st = 'done'; F.fade = 0; g.audio.sfx('gn_flash', { pos: new V3(F.x, F.y + 0.5, F.z), volume: 1 }); g.effects.flashLight?.(new V3(F.x, F.y + 1.2, F.z), 9, 0.22, '#ffd890', 11); if (!P || P.dead || !b.hostileTo(P)) return;
  if (!inFrame(F, P.pos)) { if (hdist(P.pos, F) < 9) say(g, 'dodged', '焼き付けを外した', 'good'); return; }
  if (!reached(g, b, { x: P.pos.x, y: P.pos.y, z: P.pos.z, h: (P.crouchK || 0) + (P.proneK || 0) > 0.5 ? 0.8 : 1.3 })) { say(g, 'cover', '遮蔽が光を止めた', 'good'); return; }
  wearDown(P, 'thorax', 15); wearDown(P, 'stomach', 12); wearDown(P, 'armL', 12); wearDown(P, 'armR', 12); slow(0.35, 1.4); ail('眩惑', 1.6); g.throwables?.blindPlayer?.(0.55); g.camShake?.(0.3); g.audio.sfx('hit_player', { volume: 0.5 }); S.c.squad.bark('hit', true);
}

// ---------------------------------------------------------------- one showing
/** All pictures at once. Nobody is asked whether he believes them. */
function begin(g, b, c, T) {
  const L = places(g, b, T, N_IMG).map((p) => image(g, b, p)).filter(Boolean); if (!L.length) return null;
  const S = { g, b, c, t: 0, list: L, burn: null, burnt: 0, swap: null, swapped: false, over: false, nextBurn: c.angry ? 4.6 : 3.2 }; for (const q of L) q.mark = mark({ x: q.x, y: q.y + 1.15, z: q.z, r: 0.36, hit: (am, by) => { if (by === g.player) pierce(g, S, q); } });
  SHOWS.push(S); g.audio.sfx('gn_lamp', { pos: at(b, LAMP_AT, new V3()), volume: 1 }); return S;
}
function lightsOut(S) { S.over = true; for (const q of S.list) q.out = true; if (S.burn?.st === 'wait') { S.burn.st = 'off'; S.burn.fade = 0; } S.swap = null; }
function endShow(S) { for (const q of S.list) dropImage(q); S.list = []; endBurn(S); const i = SHOWS.indexOf(S); if (i >= 0) SHOWS.splice(i, 1); if (S.c.show === S) S.c.show = null; }
/** He and the picture change places. The spot has to be free and not in somebody's arms. */
function change(g, S) {
  const b = S.b, q = S.swap.q, P = g.player, nav = b.mgr.nav; S.swap = null; q.blink = 0; b._blink = 0; if (q.out || !q.lit || !b.alive || !nav.walkable(q.x, q.z) || (P && hdist(P.pos, q) < 2)) return false;
  const o = { x: b.pos.x, y: b.pos.y, z: b.pos.z, yaw: b.yaw }; for (const e of [o, q]) for (let i = 0; i < 12; i++) g.effects.puffs?.emit({ kind: PUFF, f0: WISPY, f1: rand(0, 16), fps: 8, rot: rand(0, 6.28), r: 1, g: 0.86, b: 0.6, er: 0.35, eg: 0.28, eb: 0.15, x: e.x + rand(-0.25, 0.25), y: e.y + rand(0.2, 1.7), z: e.z + rand(-0.25, 0.25), vy: rand(0.1, 0.5), drag: 1.5, a: 0.35, life: rand(0.35, 0.7), s0: 0.25, s1: rand(0.6, 0.9), soft: 0.3, near: 0.8, fin: 0.05, fout: 0.4 });
  b.pos.set(q.x, q.y + 0.02, q.z); b.vel.set(0, 0, 0); b.path = null; if (S.c.st) S.c.st.path = null; b.yaw = q.yaw; b.m.root.position.copy(b.pos); b.m.root.rotation.y = b.yaw; q.x = o.x; q.y = o.y; q.z = o.z; q.yaw = o.yaw; g.audio.sfx('gn_out', { pos: b.pos.clone().setY(b.pos.y + 1.2), volume: 0.8 }); return true;
}
function stepImages(g, S, dt) {
  const b = S.b, v = b.v, T = b.target?.pos || b.lastSeen || g.player?.pos, rig = v?.rig; if (!rig || !T) return; const e = at(b, LAMP_AT, _b), face = Math.atan2(T.x - b.pos.x, T.z - b.pos.z), cb = Math.cos(b.yaw), sb = Math.sin(b.yaw), vx = b.vel.x * cb - b.vel.z * sb, vz = b.vel.x * sb + b.vel.z * cb, nav = b.mgr.nav, geo = shape(b);
  for (const q of S.list) {
    const u = q.mat.uniforms; u.uT.value += dt; if ((q.chk -= dt) <= 0) { q.chk = 0.2; const l = g.phys.los(e.x, e.y, e.z, q.x, q.y + 1.1, q.z); q.dim = l ? 0 : q.dim + 1; q.lit = q.dim < 3; }
    // it does what he does: the same steps, seen from where it stands
    q.yaw = Math.atan2(T.x - q.x, T.z - q.z) + (b.yaw - face); const s = Math.sin(q.yaw), k = Math.cos(q.yaw), nx = q.x + (vx * k + vz * s) * dt, nz = q.z + (-vx * s + vz * k) * dt;
    if (!q.out && Math.hypot(vx, vz) > 0.15 && nav.walkable(nx, nz) && hdist(b.pos, { x: nx, z: nz }) > 1.6 && hdist(T, { x: nx, z: nz }) > 2 && !S.list.some((w) => w !== q && !w.out && Math.hypot(w.x - nx, w.z - nz) < 1.3)) { const y = g.phys.groundAt(nx, nz, 0.1, q.y + 0.5); if (Math.abs(y - q.y) < 0.4) { q.x = nx; q.z = nz; q.y = damp(q.y, y, 14, dt); } }
    q.tear = q.out ? Math.min(1.4, q.tear + dt * 3) : damp(q.tear, 0, 6, dt); const on = !q.out && q.lit ? 1 : 0; q.k = on > q.k ? Math.min(on, q.k + dt * 2.2) : damp(q.k, on, q.out ? 9 : 6, dt); const bl = q.blink ? 0.30 + 0.70 * (Math.sin(S.t * 24) > 0 ? 1 : 0) : 1, K = q.k * bl;
    u.uK.value = K; u.uTear.value = Math.max(q.tear, (1 - q.k) * 0.5); u.uY.value = q.y; u.uC.value.copy(LIGHT).lerp(HOT, q.blink ? 0.45 : 0); q.G.visible = K > 0.01; q.G.position.set(q.x, q.y, q.z); q.G.rotation.y = q.yaw + (v.root.rotation.y - b.yaw);
    for (let i = 0; i < 4; i++) { const m = q.M[i]; if (i % 2) { m.matrix.fromArray(rig.m, B.head * 16); m.matrixWorldNeedsUpdate = true; } else if (geo && m.geometry !== geo) m.geometry = geo; }
    q.pool.position.set(q.x, q.y + 0.045, q.z); q.pool.material.opacity = 0.42 * K; const r = q.ray.material.uniforms; r.uT.value += dt; r.uA.value.copy(e); r.uB.value.set(q.x, q.y + 1.0, q.z); r.uR.value.set(0.035, 0.34, 0.90); r.uK.value = 0.42 * K; r.uC.value.copy(u.uC.value); q.ray.visible = K > 0.01;
    if (q.mark) { q.mark.x = q.x; q.mark.z = q.z; q.mark.y = on ? q.y + 1.15 : -99; }
  }
}
function stepBurn(g, S, dt) {
  const F = S.burn; if (!F) return; F.t += dt; const u = F.m.material.uniforms, r = F.ray.material.uniforms, e = at(S.b, LENS_AT, _b); if (F.st === 'wait') {
    const f = clamp(F.t / BURN, 0, 1), last = BURN - F.t < 0.6; u.uF.value = f; u.uC.value.copy(LIGHT).lerp(HOT, clamp((f - 0.45) * 2, 0, 1)); u.uK.value = clamp(F.t / 0.15, 0, 1) * (last ? 0.78 + 0.22 * Math.sin(F.t * 30) : 0.9); r.uT.value += dt; r.uA.value.copy(e); r.uB.value.set(F.x, F.y + 0.25, F.z); r.uR.value.set(0.05, FW * 0.42, 0.9); r.uK.value = 0.13 + 0.20 * f; r.uC.value.copy(u.uC.value); if (F.t >= BURN) flash(g, S);
  } else { F.fade += dt; const k = Math.max(0, 1 - F.fade / (F.st === 'done' ? 0.55 : 0.25)); u.uB.value = F.st === 'done' ? k : 0; u.uK.value = F.st === 'done' ? k : 0.9 * k; r.uK.value = F.st === 'done' ? 0.9 * k * k : 0; if (k <= 0) endBurn(S); }
}
function stepShow(g, S, dt) {
  S.t += dt; const b = S.b; if (!b.alive || !b.v?.rig) { if (!S.over) lightsOut(S); if (!b.v?.rig) { endShow(S); return; } } if (!S.over && (S.t > SHOW || !left(S).length) && !S.burn && !S.swap) lightsOut(S);
  if (S.swap && !S.over) { S.swap.t -= dt; b._blink = 1; if (S.swap.q.out) { S.swap.q.blink = 0; S.swap = null; } else if (S.swap.t <= 0) change(g, S); } else b._blink = 0;
  stepImages(g, S, dt); stepBurn(g, S, dt); if (S.over && !S.burn && S.list.every((q) => q.k < 0.02)) endShow(S);
}

// ---------------------------------------------------------------- the projector can be shot
function lampHit(g, c, b, K) {
  if (c.dark > 0 || !b.alive) return; const p = new V3(K.x, K.y, K.z); c.lampHp = (c.lampHp ?? LAMP_HP) - 1; g.audio.sfx('impact_metal', { pos: p, volume: 0.8 }); for (let n = 0; n < 6; n++) g.effects.spark(p, { x: rand(-1, 1), y: rand(0, 1), z: rand(-1, 1) }, rand(2, 5), { k: 0.8 }); g.hud.hitMarker?.(c.lampHp <= 0, null); if (c.lampHp > 0) return;
  c.dark = DARK; c.wind = 0; c.stun = 1.8; g.audio.sfx('gn_break', { pos: p, volume: 1 }); for (let n = 0; n < 18; n++) g.effects.spark(p, { x: rand(-1, 1), y: rand(0, 1), z: rand(-1, 1) }, rand(3, 7), { k: 0.9 }); if (c.show) lightsOut(c.show); c.squad.bark('dark', true); say(g, 'dark', `映写機を止めた — 影は全部消え、${DARK}秒間は映せない`, 'good');
}

// ---------------------------------------------------------------- how he fights
AI.project = function aiProject(c, b, dt) {
  const Q = c.squad, g = b.game; if (c.dark > 0 && (c.dark -= dt) <= 0) { c.lampHp = LAMP_HP; c.cd = Math.min(c.cd ?? 2, 2); Q.bark('mend', true); }
  if (!c.angry && b.health.total < b.health.max * 0.45) { c.angry = true; c.cd = Math.min(c.cd ?? 1, 1); Q.bark('angry', true); }
  if (c.stun > 0) { c.stun -= dt; b.moveDir = null; b.reactT = Math.max(b.reactT, 0.3); return b.lastSeen || undefined; }
  const T = b.target?.pos || null, seen = T && g.time - b.lastSeenT < 2.5;
  if (c.wind > 0) { c.wind -= dt; b.moveDir = null; b.reactT = Math.max(b.reactT, 0.5); if (c.wind <= 0) { c.show = b.lastSeen ? begin(g, b, c, T || b.lastSeen) : null; if (!c.show) c.cd = 2.5; else { Q.bark('show', true); say(g, 'rule', '本物は1人 — 影は撃たず、映写機も背負っていない。光の筋をたどれ', 'warn'); Q.orderFlank(b.lastSeen, 2); } } return b.lastSeen || undefined; }
  const S = c.show; if (S && !S.over) {
    const F = S.burn; if (F?.st === 'wait') { b.moveDir = null; b.reactT = Math.max(b.reactT, 0.35); return { x: F.x, y: F.y + 1.2, z: F.z }; }
    if (S.t < 1.2) b.reactT = Math.max(b.reactT, 0.3);      // a moment to look at all of them
    if (c.angry && !S.swapped && !S.swap && S.t > 2) { const L = left(S).filter((q) => q.lit && q.k > 0.8); S.swapped = true; if (L.length) { const q = pick(L); q.blink = 1; S.swap = { q, t: BLINK }; Q.bark('swap', true); say(g, 'swap', '点滅した影と本物が入れ替わる', 'warn'); } }
    if (S.swap) { b.moveDir = null; b.reactT = Math.max(b.reactT, 0.3); return b.lastSeen || undefined; }
    if (seen && S.t > S.nextBurn && S.burnt < (c.angry ? 2 : 1) && hdist(T, b.pos) < 42 && Math.abs((T.y ?? b.pos.y) - b.pos.y) < 5 && reached(g, b, { x: T.x, y: T.y, z: T.z, h: 1.2 })) { S.nextBurn = S.t + 5; startBurn(g, S, T); return { x: T.x, y: T.y + 1.2, z: T.z }; }
    return undefined;
  }
  c.cd = (c.cd ?? rand(1.2, 2.2)) - dt; if (c.cd > 0 || c.dark > 0 || S || !COMBAT.has(b.state) || !b.lastSeen || !seen || hdist(T, b.pos) > 50) return undefined;
  c.wind = WIND; c.cd = c.angry ? rand(5, 6.5) : rand(7, 9); return b.lastSeen;
};

// ---------------------------------------------------------------- what is going on, in words
let el = null; const ICON = (d) => `<svg width="34" height="24" viewBox="0 0 34 24"><g fill="none" stroke="${d ? '#9aa09a' : '#f4e6bd'}" stroke-width="1.7"><circle cx="8" cy="6.5" r="5"/><circle cx="18" cy="6.5" r="4"/><rect x="5" y="12" width="17" height="10" rx="1.5" fill="${d ? 'none' : 'rgba(244,230,189,.25)'}"/><path d="M22 15 L32 11 L32 23 L22 19" ${d ? 'stroke-dasharray="2.5 2"' : 'fill="#ffd27a"'}/></g>${d ? '<path d="M4 3 L26 22 M26 3 L4 22" stroke="#ff8a5a" stroke-width="2.4"/>' : ''}</svg>`;
function panel(g, dir) {
  const P = g.player, Q = dir.squads.find((q) => q.def.id === 'gnt' && q.boss.alive && P && !P.dead && q.boss.hostileTo(P) && (q.boss.ctl?.show || q.boss.ctl?.wind > 0 || q.boss.ctl?.dark > 0) && hdist(q.boss.pos, P.pos) < 62); if (!Q || g.state !== 'raid') { el?.remove(); el = null; return; }
  if (!el) { el = document.createElement('div'); el.className = 'h-gento'; el.style.cssText = 'position:absolute;left:50%;top:27%;transform:translateX(-50%);display:flex;flex-direction:column;gap:4px;align-items:center;font:800 15px/1 "Helvetica Neue","Hiragino Sans","Noto Sans JP",sans-serif;color:#f2efe6;text-shadow:0 1px 3px #000;pointer-events:none;white-space:nowrap'; (document.getElementById('hud') || document.body).appendChild(el); }
  const c = Q.boss.ctl, S = c.show && !c.show.over ? c.show : null, n = S ? left(S).filter((q) => q.lit).length : 0, F = S?.burn?.st === 'wait' ? S.burn : null, D = c.dark > 0;
  const word = D ? `映写機は止まっている — あと ${Math.ceil(c.dark)} 秒` : c.wind > 0 ? '影を映そうとしている — 映写機を撃て' : n ? `影 ${n}体 — 本物は光の筋の元` : '', In = F && inFrame(F, P.pos), safe = In && !reached(g, Q.boss, { x: P.pos.x, y: P.pos.y, z: P.pos.z, h: (P.crouchK || 0) + (P.proneK || 0) > 0.5 ? 0.8 : 1.3 });
  const act = F ? (safe ? `遮蔽の裏 — そのまま動くな  ${Math.max(0, BURN - F.t).toFixed(1)}` : In ? `光の枠の中 — 外か遮蔽の裏へ  ${Math.max(0, BURN - F.t).toFixed(1)}` : `光の枠に入るな  ${Math.max(0, BURN - F.t).toFixed(1)}`) : S?.swap ? `点滅した影と入れ替わる  ${Math.max(0, S.swap.t).toFixed(1)}` : '', hit = In && !safe;
  const h = `${word ? `<div style="display:flex;gap:9px;align-items:center;padding:4px 11px;background:rgba(10,11,13,.62);border:1px ${D ? 'dashed #8f9a86' : 'solid #d9b25a'}">${ICON(D)}<span style="color:${D ? '#dfe6d6' : '#ffdf9a'}">${word}</span></div>` : ''}${act ? `<div style="padding:6px 12px;font-size:16px;background:${hit ? 'rgba(150,26,12,.78)' : 'rgba(10,11,13,.66)'};border:${hit ? 2 : 1}px solid ${hit ? '#ff7a50' : '#c9b26a'}">${act}</div>` : ''}`; if (el._v !== h) { el.innerHTML = h; el._v = h; }
}

// ---------------------------------------------------------------- what he wears: a homburg, a film gate for a face, the projector with its two reels, a lens on the chest
const IRON = 0x3a423c, BLACK = 0x17181a, BRASS = 0xa07e36, STEEL = 0x9aa09c;
function hat() {
  const g = S3.lathe([[0, 1.868], [0.055, 1.874], [0.088, 1.880], [0.103, 1.868], [0.110, 1.825], [0.117, 1.772], [0.122, 1.752], [0.150, 1.744], [0.176, 1.750], [0.186, 1.764], [0.184, 1.770], [0.172, 1.760], [0.146, 1.752], [0.112, 1.750]].reverse(), 44), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z), top = clamp((y - 1.80) / 0.06, 0, 1); p.setXYZ(i, x * 0.94, y - 0.034 * top * Math.exp(-((x / 0.030) ** 2)) - (r > 0.14 ? 0.016 * (Math.abs(z) / r) ** 3 : 0), z * 1.10 + 0.012); } g.computeVertexNormals();      // a dent along the crown, the brim dips in front and behind
  const b = S3.cyl(0.1165, 0.1225, 0.034, 40); b.scale(0.945, 1, 1.105); return [piece(g, 0x2f2620), piece(b, 0x131211, 's', 0, 1.776, 0.012)];
}
/** In front of the face: a black plate with a bright window, the corners round, the edge in brass, perforations at both sides. Nobody has seen what is behind. */
function gate() {
  const z = 0.120, L = [piece(S3.box(0.178, 0.196, 0.086, 0.022), BLACK, 's', 0, 1.655, z - 0.030), piece(S3.box(0.120, 0.088, 0.012, 0.006), BRASS, 'm', 0, 1.672, z + 0.011), piece(S3.box(0.104, 0.072, 0.010, 0.005), 0xffd68a, 'g', 0, 1.672, z + 0.0145)];
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) L.push(piece(S3.box(0.011, 0.014, 0.006, 0.002), 0x8f8a78, 's', s * 0.0735, 1.588 + i * 0.027, z + 0.0125)); for (const s of [-1, 1]) L.push(piece(S3.cyl(0.013, 0.013, 0.014, 16), STEEL, 'm', s * 0.030, 1.598, z + 0.014, Math.PI / 2), piece(S3.box(0.010, 0.030, 0.150, 0.004), 0x2a2018, 's', s * 0.092, 1.675, 0.045)); return L;
}
/** What he carries: an iron machine on a leather board, the lamp house on the right shoulder, arms to the reels. */
function projector() {
  const z = -0.265, L = [piece(S3.box(0.30, 0.42, 0.045, 0.014), 0x241d17, 's', 0, 1.27, -0.150), piece(S3.box(0.215, 0.350, 0.150, 0.022), IRON, 's', 0.005, 1.285, z), piece(S3.box(0.165, 0.250, 0.014, 0.008), 0x2c332e, 's', 0.005, 1.285, z - 0.078), piece(S3.box(0.110, 0.034, 0.008, 0.003), BRASS, 'm', 0.005, 1.190, z - 0.087)];
  for (const y of [1.38, 1.30]) L.push(piece(S3.cyl(0.031, 0.031, 0.030, 24), STEEL, 'm', 0.030, y, z - 0.094, Math.PI / 2), piece(S3.cyl(0.012, 0.012, 0.040, 14), BRASS, 'm', 0.030, y, z - 0.098, Math.PI / 2)); for (const [x, y] of [[-0.085, 1.44], [0.095, 1.44], [-0.085, 1.13], [0.095, 1.13]]) L.push(piece(S3.cyl(0.008, 0.008, 0.012, 10), BRASS, 'm', x, y, z - 0.078, Math.PI / 2));
  // arms to the two reels
  L.push(piece(S3.tube([[0.060, 1.44, z], [0.120, 1.56, z + 0.005], [REEL_HI.x, REEL_HI.y, z + 0.005]], 0.017, 14), IRON), piece(S3.tube([[-0.060, 1.14, z], [-0.110, 1.08, z], [REEL_LO.x, REEL_LO.y, z]], 0.016, 12), IRON));
  // the lamp house on the right shoulder: a drum with cooling fins, a chimney, and the lens that turns
  const x = LAMP_AT.x + 0.030, y = 1.555, lz = -0.200; L.push(piece(S3.cyl(0.070, 0.074, 0.190, 28), IRON, 's', x, y, lz)); for (let i = 0; i < 5; i++) L.push(piece(S3.cyl(0.081, 0.081, 0.007, 28), BLACK, 's', x, y - 0.060 + i * 0.026, lz)); L.push(piece(S3.cyl(0.046, 0.058, 0.050, 24), BLACK, 's', x, y + 0.118, lz), piece(S3.cyl(0.034, 0.034, 0.060, 20), IRON, 's', x, y + 0.160, lz), piece(S3.lathe([[0.050, 0], [0.054, 0.008], [0.020, 0.030], [0, 0.034]], 24), BLACK, 's', x, y + 0.196, lz));
  L.push(piece(S3.cyl(0.043, 0.050, 0.075, 26), BLACK, 's', x - 0.010, LAMP_AT.y, -0.125, Math.PI / 2), piece(S3.tor(0.044, 0.007), BRASS, 'm', x - 0.010, LAMP_AT.y, -0.088), piece(S3.sph(0.037, 1, 1, 0.45), 0xffdf9c, 'g', x - 0.010, LAMP_AT.y, -0.086)); L.push(piece(S3.box(0.130, 0.040, 0.060, 0.010), IRON, 's', -0.120, 1.470, -0.215));
  // straps, and the lens on the chest in a plate of its own
  for (const s of [-1, 1]) L.push(piece(S3.tube([[s * 0.105, 1.42, -0.150], [s * 0.125, 1.505, -0.060], [s * 0.120, 1.490, 0.060], [s * 0.105, 1.40, 0.140], [s * 0.075, 1.345, 0.168]], 0.0135, 22), 0x3a2717));
  const c = LENS_AT; L.push(piece(S3.box(0.165, 0.140, 0.030, 0.014), 0x241d17, 's', 0, c.y, c.z - 0.052), piece(S3.cyl(0.058, 0.062, 0.030, 32), IRON, 's', 0, c.y, c.z - 0.030, Math.PI / 2), piece(S3.cyl(0.047, 0.050, 0.034, 32), BLACK, 's', 0, c.y, c.z - 0.008, Math.PI / 2), piece(S3.tor(0.046, 0.0065), BRASS, 'm', 0, c.y, c.z + 0.009), piece(S3.sph(0.041, 1, 1, 0.38), 0xe8c98a, 'g', 0, c.y, c.z + 0.004)); return L;
}
/** A reel of film: two thin plates with five windows, the film between them. Axis along z, middle at 0. */
function reel(R, full) {
  const s = new THREE.Shape(); s.absarc(0, 0, R, 0, Math.PI * 2); for (let i = 0; i < 5; i++) { const a = i * 1.25664 + 0.3, h = new THREE.Path(), w = 0.44, r0 = R * 0.40, r1 = R * 0.86; h.absarc(0, 0, r1, a - w, a + w, false); h.absarc(0, 0, r0, a + w * 0.72, a - w * 0.72, true); h.closePath(); s.holes.push(h); }
  const L = []; for (const q of [-1, 1]) L.push(piece(new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false, curveSegments: 40 }), 0x8d928c, 'm', 0, 0, q * 0.018 - 0.002), piece(S3.tor(R * 0.985, 0.005), STEEL, 'm', 0, 0, q * 0.018)); L.push(piece(S3.cyl(R * full, R * full, 0.030, 44), 0x1f1611, 's', 0, 0, 0, Math.PI / 2), piece(S3.cyl(R * 0.17, R * 0.17, 0.050, 22), BRASS, 'm', 0, 0, 0, Math.PI / 2), piece(S3.cyl(R * 0.07, R * 0.07, 0.064, 12), BLACK, 's', 0, 0, 0, Math.PI / 2)); return L;
}
/** The film from one reel through the machine to the other. */
function film() { const z = REEL_HI.z, g = new THREE.BufferGeometry(), pts = new THREE.CatmullRomCurve3([[REEL_HI.x - 0.165, REEL_HI.y - 0.020], [0.040, 1.600], [0.000, 1.460], [-0.010, 1.280], [-0.020, 1.150], [-0.020, 1.040]].map(([x, y]) => new V3(x, y, z))).getPoints(26), P = []; for (let i = 0; i < 26; i++) { const a = pts[i], b = pts[i + 1], f = (p, s) => [p.x, p.y, z + s * 0.014]; P.push(...f(a, -1), ...f(b, -1), ...f(b, 1), ...f(a, -1), ...f(b, 1), ...f(a, 1), ...f(a, -1), ...f(b, 1), ...f(b, -1), ...f(a, -1), ...f(a, 1), ...f(b, 1)); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return [piece(g, 0x3a2415)]; }
function turning(b, c, R, full, speed) {
  const G = build(reel(R, full)), o = { G, c, a: rand(0, 6), v: 0, speed, M: new THREE.Matrix4() };
  for (const m of G.children) { m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; m.frustumCulled = false; m.onBeforeRender = m.onBeforeShadow = () => { const v = b.v; if (!v?.rig) return; _m.fromArray(v.rig.m, B.spine2 * 16); m.matrixWorld.multiplyMatrices(v.root.matrixWorld, _m).multiply(o.M); }; } b.v.root.add(G); return o;
}
function gear(b) {
  b._gear = true; wearProp(b, B.spine2, [...projector(), ...film()], { pack: { x: 0.165, y0: 1.06, y1: 1.47, z: -0.345 } }); wearProp(b, B.head, [...hat(), ...gate()]); b._reels = [turning(b, REEL_HI, 0.205, 0.80, 1), turning(b, REEL_LO, 0.170, 0.46, 1.3)];
  b._glow = [halo(0xffcf80, 0.9, 0), halo(0xffcf80, 0.8, 0), halo(0xffcf80, 0.45, 0)]; for (const h of b._glow) b.game.scene.add(h);
}
const FACE_AT = new V3(0, 1.672, 0.150), ONE = new V3(1, 1, 1);
function stepGear(g, b, dt) {
  const c = b.ctl; if (!b._reels || !b.v?.rig) return; const S = c?.show && !c.show.over ? c.show : null, D = !b.alive || c?.dark > 0, hot = D ? 0 : c?.wind > 0 ? 1 - c.wind / WIND * 0.6 : S ? 0.85 : 0.12;
  for (const r of b._reels) { r.v = damp(r.v, D ? 0 : hot > 0.5 ? 5.5 : 0.7, D ? 2.5 : 3, dt); r.a -= r.v * r.speed * dt; r.M.compose(r.c, _q.setFromAxisAngle(_a.set(0, 0, 1), r.a), ONE); }
  const bl = b._blink ? (Math.sin((S?.t || 0) * 24) > 0 ? 1.3 : 0.15) : 1, F = S?.burn?.st === 'wait' ? S.burn.t / BURN : 0, [l, n, f] = b._glow; l.position.copy(at(b, LAMP_AT, _a)); l.material.opacity = 0.85 * hot * bl; l.scale.setScalar(0.5 + 0.6 * hot + (b._blink ? 0.5 * bl : 0)); n.position.copy(at(b, LENS_AT, _a)); n.material.opacity = D ? 0 : 0.10 * hot + 0.85 * F; n.scale.setScalar(0.35 + 0.8 * F);
  b.v.root.updateWorldMatrix(true, false); f.position.copy(FACE_AT).applyMatrix4(_m.fromArray(b.v.rig.m, B.head * 16)).applyMatrix4(b.v.root.matrixWorld); f.material.opacity = D ? 0 : 0.15 * bl; for (const h of b._glow) h.visible = h.material.opacity > 0.01;
  if (c && b.alive) { c.marks ||= [REEL_HI, LAMP_AT].map((p, i) => { const K = mark({ x: 0, y: -99, z: 0, r: i ? 0.125 : 0.205, hit: (am, by) => { if (by === g.player) lampHit(g, c, b, K); } }); K.p = p; return K; }); for (const K of c.marks) { at(b, K.p, _a); K.x = _a.x; K.y = c.dark > 0 ? -99 : _a.y; K.z = _a.z; } }
}
function strip(b) { for (const r of b._reels || []) free(r.G); for (const h of b._glow || []) { h.parent?.remove(h); h.material.dispose(); } b._reels = b._glow = null; }
const dropMarks = (c) => { for (const K of c?.marks || []) unmark(K); if (c) c.marks = null; };
let MINE = [];
kitAdd({
  update(g, dt, dir) {
    for (const Q of dir.squads) if (Q.def.id === 'gnt') { const b = Q.boss; if (!b._gear && b.v?.rig) { gear(b); MINE.push(b); } stepGear(g, b, dt); }
    for (const S of [...SHOWS]) stepShow(g, S, dt); panel(g, dir);
  },
  reset() { el?.remove(); el = null; for (const S of [...SHOWS]) endShow(S); for (const b of MINE) { strip(b); dropMarks(b.ctl); } MINE = []; SHOWS = []; told = {}; },
});
/** For tests: what is being shown. */
export const shows = () => SHOWS;

// ---------------------------------------------------------------- the squad
BOSSES.gnt = {
  id: 'gnt', map: 'metro', kind: 'b_gento', escortKind: 'e_gento', escorts: [2, 3], chance: 0.3, ai: 'project', look: 'projectionist', voice: 0.9,
  title: '終わらない上映を続ける技師', en: 'THE LAST PROJECTIONIST', area: 'ホテル霧ヶ崎前の通り', music: 0.92, leash: 26,
  spots: [{ x: 17, z: -33 }, { x: 53, z: -32 }, { x: 53.5, z: -61 }],      // 駅前広場のホテル側 · ホテルと立体駐車場の間 · 駐車場の北の角
  onDeath(c) { c.stun = c.wind = 0; dropMarks(c); },
  lines: {
    engage: ['客か。……席は空いている。好きな所で死ね。', '静かに。もう始まっている。', '最後の一巻だ。見ていけ。'],
    show: ['どれが私か、当ててみろ。', '今夜は四役だ。', '灯りを落とすぞ。よく見ておけ。'],
    pierce: ['それは去年の私だ。', '幕を撃っても、役者は死なん。'],
    burn: ['そのまま。……一枚、撮る。', '枠に入ったな。焼き付けてやる。'],
    hit: ['良い絵だ。残しておこう。', '焼き付いたぞ。'],
    swap: ['場面が変わるぞ。', '巻き戻しだ。'],
    dark: ['灯りが……！　上映中だぞ！', '映写機を撃つな！　客が帰ってしまう！'],
    mend: ['……繋がった。続きを映す。'],
    angry: ['フィルムが残り少ない。早回しだ。', 'まだ終わりの字は出ていない。'],
    hurt: ['傷が一本入っただけだ。まだ映る。', '……コマが飛んだか。'],
    loss: ['案内係が一人減った。上映は続ける。', '途中で席を立つな。'],
  },
};
LOOT.gnt = ({ put }) => {
  put('l_gento'); put('a_556ap', { count: Math.round(rand(50, 80)) }); put('cash', { count: Math.round(rand(50000, 100000)) }); put('m_surg'); put(pick(['l_watch', 'l_chain', 'l_whiskey'])); if (Math.random() < 0.3) put('kc_met_sig'); if (Math.random() < 0.07) put('kc_met_ops');   // 信号制御室カード / 指令室カード
};
