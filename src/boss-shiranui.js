// ============================================================
// GREYZONE — 火消し頭「不知火」 (霧ヶ崎旧市街・商店街): the head of the old fire brigade. What he cannot save he lets burn, from the windward side.
// Fighting style: he holds a place with his standard and drives the enemy about with fire.
//  • 纏 — he plants the standard of the brigade. Whoever of his stands near it is hit less hard and slowly gets back on his feet.
//    The standard can be shot down; he is out of step for a moment, and it takes him a long time to raise it again.
//  • 投げ提灯 — a burning paper lantern. The fire does not stay where it falls: it creeps on, patch after patch, towards his target,
//    and then burns out. It wears down and never kills.
//  • 迎え火 — badly hurt he throws two: the second fire comes from the other side.
// Debug: game.bosses.spawnSquad('srn') on 霧ヶ崎旧市街.
// ============================================================
import * as THREE from 'three';
import { KINDS } from './bots.js';
import { BOSSES, AI, LOOT, BOSS_BAG, steer, COMBAT } from './bosses.js';
import { BOSS_KINDS } from './goals.js';
import { registerSfx } from './audio.js';
import { rand, pick, clamp, glowTexture } from './utils.js';
import { PUFF, WISPY } from './fx/puffs.js';
import { kitAdd, BONE as B, S3, piece, build, free, halo, wearProp, ail, wearDown, hdist, mark, unmark, ring, flask, lobVel, spot, floorAt } from './boss-kit.js';

Object.assign(KINDS, {
  b_shiranui: {
    name: '火消し頭「不知火」', faction: 'scav', hp: 2.4, aim: 0.024, react: [0.2, 0.4], view: 52, color: 0x26303c, pants: 0x1f242b, head: 0x8a6650,
    weapons: [['w_usas', 1]], armor: [['ar_elite', 1]], helmet: [[null, 1]], ammo: 'a_12slug',
    hat: 'hood', burst: [2, 3], courage: 1, boss: true,
  },
  e_shiranui: {
    name: '不知火の鳶', faction: 'scav', hp: 1.2, aim: 0.032, react: [0.25, 0.5], view: 50, color: 0x2a3440, pants: 0x252b32, head: 0x8a6c55,
    weapons: [['w_m1014', 2], ['w_kr556', 2], ['w_vk5', 2]], armor: [['ar_plate', 2], ['ar_assault', 1]], helmet: [['hm_ball', 1], [null, 1]],
    hat: 'hood', burst: [3, 6], courage: 0.95,
  },
});
BOSS_KINDS.b_shiranui = '不知火';
BOSS_BAG.srn = 'bp_shiranui';

registerSfx('sn_plant', { prio: 4, reverb: 0.25, gain: 0.7, vary: 0.03, ref: 10, fn(v, t, p) { v.tone(t, { type: 'sine', f: 120 * p, f2: 58, a: 0.002, d: 0.22, g: 0.5 }); v.nb(t, { type: 'bandpass', f: 900 * p, q: 1.2, a: 0.001, d: 0.06, g: 0.2 }); for (let i = 0; i < 5; i++) v.nb(t + 0.1 + i * 0.05, { type: 'bandpass', f: rand(1500, 2400), q: 2, a: 0.004, d: 0.05, g: 0.06 }); } });
registerSfx('sn_ignite', { prio: 4, reverb: 0.2, gain: 0.6, vary: 0.05, ref: 9, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 380 * p, f2: 900, sweep: 0.3, q: 0.7, a: 0.05, d: 0.55, g: 0.42 }); v.nb(t, { type: 'highpass', f: 3000, a: 0.02, d: 0.25, g: 0.06 }); } });
registerSfx('sn_burn', { prio: 2, reverb: 0.1, gain: 0.35, vary: 0.08, ref: 6, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 320 * p, q: 0.6, a: 0.25, d: 0.6, g: 0.28 }); for (let i = 0; i < 4; i++) v.nb(t + rand(0, 0.7), { type: 'bandpass', f: rand(1400, 3200), q: 3, a: 0.001, d: 0.02, g: rand(0.05, 0.12) }); } });
registerSfx('sn_fall', { prio: 4, reverb: 0.25, gain: 0.6, vary: 0.04, ref: 9, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 700 * p, q: 2, a: 0.001, d: 0.1, g: 0.35 }); v.tone(t + 0.55, { type: 'sine', f: 150 * p, f2: 80, a: 0.002, d: 0.18, g: 0.3 }); v.nb(t + 0.55, { type: 'bandpass', f: 600, q: 1, a: 0.002, d: 0.14, g: 0.25 }); } });

// ---------------------------------------------------------------- fire: upright sheets turned to the eye, one draw call for all of it
const MAXF = 120; let SHEET = null;
function sheets(g) {
  if (SHEET?.parent) return SHEET; const q = new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0), G = new THREE.InstancedBufferGeometry(); G.index = q.index; G.attributes.position = q.attributes.position; const a = new THREE.InstancedBufferAttribute(new Float32Array(MAXF * 4), 4), s = new THREE.InstancedBufferAttribute(new Float32Array(MAXF * 3), 3); a.setUsage(THREE.DynamicDrawUsage); s.setUsage(THREE.DynamicDrawUsage); G.setAttribute('iAt', a); G.setAttribute('iSz', s); G.instanceCount = 0;
  SHEET = new THREE.Mesh(G, new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 iAt; attribute vec3 iSz; varying vec2 vQ; varying float vS, vK; void main() { vQ = position.xy; vS = iAt.w; vK = iSz.z; vec2 r = normalize(vec2(viewMatrix[0][0], viewMatrix[2][0]) + 1e-5); float y = position.y; vec3 w = iAt.xyz + vec3(r.x * position.x * iSz.x + 0.10 * y * y, y * iSz.y, r.y * position.x * iSz.x - 0.05 * y * y); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
    fragmentShader: `uniform float uT; varying vec2 vQ; varying float vS, vK;
    float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    void main() { float y = vQ.y, t = uT * (0.9 + 0.25 * fract(vS * 7.3)) + vS * 13.0, x = vQ.x; float a = n2(vec2(x * 1.5 + vS * 31.0, y * 2.0 - t * 1.9)), b = n2(vec2(x * 3.6 + vS * 17.0, y * 4.6 - t * 3.7)), c = n2(vec2(x * 8.0, y * 9.0 - t * 6.4)), n = a * 0.52 + b * 0.32 + c * 0.16;
      float lx = x + (n - 0.5) * 1.25 * y + 0.12 * sin(t * 2.1 + y * 3.0) * y, w = mix(0.80, 0.10, pow(y, 0.85)), body = 1.0 - abs(lx) / w, top = 1.0 - y / (0.42 + 0.62 * a * vK);
      float f = clamp(min(body * 1.5, top * 2.3), 0.0, 1.0) * smoothstep(0.20, 0.56, n + 0.40 * (1.0 - y)) * smoothstep(0.0, 0.20, y + 0.10 * n) * smoothstep(1.0, 0.60, abs(x)) * vK; f *= 0.30 + 1.25 * smoothstep(0.28, 0.72, b * 0.55 + c * 0.45) * (1.0 - 0.45 * y);
      vec3 col = mix(mix(vec3(0.85, 0.07, 0.006), vec3(1.0, 0.27, 0.022), smoothstep(0.08, 0.42, f)), vec3(1.0, 0.47, 0.085), smoothstep(0.45, 1.05, f)); float A = smoothstep(0.02, 0.36, f);
      gl_FragColor = vec4(col * A * (0.24 + 1.15 * f * f * f), A * 0.46);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); SHEET.frustumCulled = false; SHEET.renderOrder = 5; g.scene.add(SHEET); return SHEET;
}
let FIRES = [], RUNS = [], GLOWG = null, CHARG = null, told = false, toldM = false, burnT = 0, sndT = 0, litT = 0;
function fire(g, x, y, z, r, life) {
  GLOWG ||= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); CHARG ||= new THREE.CircleGeometry(0.5, 20).rotateX(-Math.PI / 2);
  const flat = (geo, o) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, ...o })); m.position.set(x, y + 0.035, z); m.renderOrder = 2; g.scene.add(m); return m; };
  const f = { x, y, z, r, life, t: 0, glow: flat(GLOWG, { color: 0xff6a18, blending: THREE.AdditiveBlending }), char: flat(CHARG, { color: 0x080604 }), S: [], puff: rand(0, 0.5) }; f.glow.scale.setScalar(r * 4.6); f.char.scale.setScalar(r * 2.9); f.char.position.y -= 0.01; f.char.renderOrder = 1;
  for (let i = 0; i < 6; i++) { const a = i * 1.9 + rand(0, 1), q = i ? r * rand(0.25, 0.8) : 0; f.S.push({ x: x + Math.sin(a) * q, z: z + Math.cos(a) * q, s: Math.random(), w: r * rand(0.55, 0.9) * (i ? 0.8 : 1.1), h: r * rand(1.0, 1.9) * (i ? 0.75 : 1.15) }); } FIRES.push(f); return f;
}
function dropFire(f) { const i = FIRES.indexOf(f); if (i >= 0) FIRES.splice(i, 1); for (const m of [f.glow, f.char]) { m.parent?.remove(m); m.material.dispose(); } }
function stepFires(g, dt) {
  const P = g.player, M = sheets(g), a = M.geometry.attributes.iAt, s = M.geometry.attributes.iSz; M.material.uniforms.uT.value = (M.material.uniforms.uT.value + dt) % 1000; let n = 0, near = null, nd = 1e9, hot = 0;
  for (const f of [...FIRES]) {
    f.t += dt; if (f.t > f.life + 5) { dropFire(f); continue; } const k = clamp(f.t / 0.5, 0, 1) * clamp((f.life - f.t) / 1.6, 0, 1); f.k = k; f.glow.material.opacity = 0.34 * k * (0.85 + 0.15 * Math.sin(f.t * 17 + f.x)) + 0.05 * clamp((f.life + 4 - f.t) / 4, 0, 1); f.char.material.opacity = 0.8 * clamp(f.t / 1.2, 0, 1) * clamp((f.life + 5 - f.t) / 2, 0, 1);
    if (k > 0.02) for (const q of f.S) if (n < MAXF) { a.setXYZW(n, q.x, f.y, q.z, q.s); s.setXYZ(n, q.w, q.h * (0.4 + 0.6 * k), k); n++; }
    if (k > 0.1 && (f.puff -= dt) <= 0) { f.puff = rand(0.45, 0.9); g.effects.puffs.emit({ kind: PUFF, f0: WISPY, f1: rand(0, 16), fps: 5, x: f.x + rand(-0.3, 0.3), y: f.y + f.r * 1.3, z: f.z + rand(-0.3, 0.3), vy: rand(0.7, 1.2), vx: rand(-0.1, 0.1), life: rand(1.6, 2.4), s0: f.r * 0.5, s1: f.r * 1.9, a: 0.30, r: 0.10, g: 0.095, b: 0.09, wind: 0.5, rot: rand(0, 6.28) }); if (Math.random() < 0.7) g.effects.spark({ x: f.x + rand(-0.4, 0.4), y: f.y + 0.3, z: f.z + rand(-0.4, 0.4) }, { x: rand(-0.3, 0.3), y: 1, z: rand(-0.3, 0.3) }, rand(0.8, 1.9), { k: 0.5, life: rand(0.5, 1.0), s: 0.006 }); }
    if (P) { const d = hdist(P.pos, f); if (k > 0.3 && d < nd) { nd = d; near = f; } if (k > 0.35 && d < f.r + 0.18 && Math.abs(P.pos.y - f.y) < 0.9) hot = Math.max(hot, k); }
  }
  for (const q of CHAR_L) if (n < MAXF) { a.setXYZW(n, q.x, q.y, q.z, q.s); s.setXYZ(n, q.w, q.h, q.k); n++; }
  M.geometry.instanceCount = n; M.visible = n > 0; a.needsUpdate = s.needsUpdate = true;
  burnT -= dt; if (hot && P && !P.dead && burnT <= 0) { burnT = 0.5; wearDown(P, 'legL', 5); wearDown(P, 'legR', 5); wearDown(P, 'stomach', 3); wearDown(P, 'thorax', 3); ail('火傷', 1.2); g.camShake?.(0.10); g.hud.flash?.('rgba(255,90,20,.28)'); }
  if (near) { if ((litT -= dt) <= 0) { litT = 0.06; g.effects.flashLight(new THREE.Vector3(near.x + rand(-0.1, 0.1), near.y + 0.75, near.z + rand(-0.1, 0.1)), 5 * near.k * rand(0.8, 1.15), 0.14, '#ff8a3a', 9); } if (nd < 22 && (sndT -= dt) <= 0) { sndT = rand(0.7, 0.95); g.audio.sfx('sn_burn', { pos: new THREE.Vector3(near.x, near.y + 0.3, near.z), volume: 0.8 }); } }
}
let CHAR_L = [];   // small flames that fly with the lanterns
/** A fire that goes on by itself: every 0.55 s another patch, a step nearer to where its target is now. */
function stepRuns(g, dt) { for (const R of [...RUNS]) { if ((R.t -= dt) > 0) continue; R.t = 0.55; const T = R.T, d = hdist(R.at, T.pos); if (R.n-- <= 0 || T.dead || T.alive === false) { RUNS.splice(RUNS.indexOf(R), 1); continue; } const a = Math.atan2(T.pos.x - R.at.x, T.pos.z - R.at.z) + rand(-0.28, 0.28), s = Math.min(1.25, Math.max(0.9, d)), x = R.at.x + Math.sin(a) * s, z = R.at.z + Math.cos(a) * s, y = g.phys.groundAt(x, z, 0.1, R.at.y + 0.6); if (Math.abs(y - R.at.y) > 0.55 || !g.phys.los(R.at.x, R.at.y + 0.35, R.at.z, x, y + 0.35, z)) { RUNS.splice(RUNS.indexOf(R), 1); continue; } R.at = { x, y, z }; fire(g, x, y, z, rand(0.72, 0.92), rand(6, 7.5)); if (R.n % 2) g.audio.sfx('sn_ignite', { pos: new THREE.Vector3(x, y, z), volume: 0.5, pitch: 1.2 }); } }

// ---------------------------------------------------------------- the lantern he throws
function lantern() { const L = [piece(S3.lathe([[0.045, 0], [0.085, 0.03], [0.105, 0.09], [0.108, 0.13], [0.098, 0.19], [0.07, 0.235], [0.045, 0.25]]).translate(0, -0.125, 0), 0xe89a4a, 'g'), piece(S3.cyl(0.05, 0.05, 0.025), 0x17130f, 's', 0, -0.13, 0), piece(S3.cyl(0.05, 0.05, 0.025), 0x17130f, 's', 0, 0.13, 0), piece(S3.tor(0.05, 0.004, Math.PI), 0x17130f, 's', 0, 0.14, 0)]; for (let i = 1; i < 7; i++) { const y = i * 0.036, r = [0.090, 0.103, 0.108, 0.106, 0.097, 0.079][i - 1]; L.push(piece(S3.tor(r, 0.0022), 0x3a2212, 's', 0, y - 0.125, 0, Math.PI / 2)); } return build(L); }
function toss(g, b, T, side = 0) {
  const d = hdist(T.pos, b.pos), a = Math.atan2(b.pos.x - T.pos.x, b.pos.z - T.pos.z) + side, p = spot(b, T.pos, a, Math.min(3.2, d * 0.4), Math.min(5, d * 0.6)); if (!p) return false; const to = { x: p.x, y: g.phys.groundAt(p.x, p.z, 0.1, T.pos.y + 1) + 0.05, z: p.z }, from = b.eyePos(new THREE.Vector3()), L = lobVel(g, from, to); if (!L) return false;
  const m = lantern(), fl = { x: 0, y: -99, z: 0, s: Math.random(), w: 0.17, h: 0.46, k: 1 }; CHAR_L.push(fl); const h = halo(0xff8a30, 0.9, 0.55); m.add(h); const F = flask(g, { from, v: L.v, mesh: m, spin: 2.2, land: (at) => { CHAR_L = CHAR_L.filter((q) => q !== fl); h.material.dispose(); const y = floorAt(g, at.x, at.z, at.y + 0.2), s = new THREE.Vector3(at.x, y, at.z); g.audio.sfx('sn_ignite', { pos: s, volume: 1 }); for (let i = 0; i < 14; i++) g.effects.spark({ x: at.x, y: y + 0.15, z: at.z }, { x: rand(-1, 1), y: rand(0.3, 1.2), z: rand(-1, 1) }, rand(1, 4), { k: 0.7, life: rand(0.3, 0.8), s: 0.007 }); fire(g, at.x, y, at.z, 1.05, 7.5); RUNS.push({ at: { x: at.x, y, z: at.z }, T, n: 6, t: 0.7 }); } }); F.fl = fl; (F.follow = () => { if (F.mesh.parent) { fl.x = F.p.x; fl.y = F.p.y - 0.02; fl.z = F.p.z; } }); FLY.push(F);
  ring(g, to.x, to.y - 0.05, to.z, 1.2, 0xff7a20, L.T); g.audio.sfx('grenade_throw', { pos: from.clone(), volume: 0.6 }); b.v?.play('throw', 1.35); if (!told) { told = true; g.hud.toast?.('提灯の火は這って追ってくる — 止まらず、横へ抜けろ', 'warn'); } return true;
}
let FLY = [];

// ---------------------------------------------------------------- the standard: 芥子 (the white head), a black frame, long leather strips
const WHITE = 0xcfc4a8, BLACK = 0x17161a, RED = 0x8f2416, WOOD = 0x5a3a20;
/** Around x 0, z 0; h = height of the top. */
function standard(h, foot) {
  const L = [piece(S3.cyl(0.018, 0.021, h - foot - 0.30, 12), WOOD, 's', 0, (h - 0.30 + foot) / 2, 0), piece(S3.cyl(0.024, 0.006, 0.10, 12), 0x6b6f70, 'm', 0, foot + 0.03, 0)], y = h - 0.34;
  L.push(piece(S3.cyl(0.155, 0.155, 0.030, 28), BLACK, 's', 0, y, 0), piece(S3.cyl(0.158, 0.158, 0.010, 28), RED, 's', 0, y + 0.002, 0), piece(S3.cyl(0.05, 0.10, 0.05, 20), BLACK, 's', 0, y + 0.038, 0));
  L.push(piece(new THREE.OctahedronGeometry(0.135).scale(1, 1.12, 0.62), WHITE, 's', 0, y + 0.20, 0), ...[-0.055, 0.055].map((o) => piece(new THREE.CylinderGeometry(0.135 * 0.62, 0.135 * 0.62, 0.026, 4).scale(1, 1, 0.62), BLACK, 's', 0, y + 0.20 + o, 0)), piece(S3.cyl(0.018, 0.018, 0.05, 12), RED, 's', 0, y + 0.36, 0)); return L;
}
/** One strip of white leather, 0.7 m, hanging from its upper end, slightly curled. */
function strip(k, len) { const q = new THREE.BoxGeometry(0.034, len, 0.004, 1, 7, 1).translate(0, -len / 2, 0), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const v = -p.getY(i) / len; p.setZ(i, p.getZ(i) + 0.085 * Math.sin(v * 1.5) + 0.022 * Math.sin(v * 7 + k * 2.1)); p.setX(i, p.getX(i) + 0.016 * v * Math.sin(k * 3.7)); } q.computeVertexNormals(); return q; }
function strips(y, x = 0, z = 0) { const L = []; for (let i = 0; i < 20; i++) { const a = i * 0.31416, len = 0.58 + 0.05 * Math.sin(i * 2.3), g = strip(i, len).translate(0, 0, 0.150).rotateY(a); L.push(piece(g, i % 5 === 2 ? 0xb9ab88 : WHITE, 's', x, y, z)); const e = new THREE.BoxGeometry(0.0345, 0.05, 0.0055).translate(0, -len + 0.03, 0.150 + 0.085 * Math.sin(1.44) + 0.022 * Math.sin(6.6 + i * 2.1)).rotateY(a); L.push(piece(e, 0x2a211a, 's', x, y, z)); } return L; }
const onBack = () => { const t = 2.42; return [...standard(t, 0.42), ...strips(t - 0.345)].map((q) => q.translate(-0.06, 0, -0.315)).concat([piece(S3.box(0.10, 0.05, 0.09, 0.01), 0x2a1d14, 's', -0.06, 1.38, -0.25), piece(S3.box(0.10, 0.05, 0.09, 0.01), 0x2a1d14, 's', -0.06, 1.05, -0.24)]); };
const belt = () => { const L = []; for (const s of [1, -1]) L.push(piece(S3.cyl(0.010, 0.010, 0.30, 10), WOOD, 's', 0.235 * s, 0.80, 0, 0.12, 0, 0.06 * s), piece(S3.tor(0.036, 0.008, 2.6), 0x6b6f70, 'm', 0.245 * s, 0.965, 0.03, 0, Math.PI / 2, 0.5)); return L; };

const AURA = 11, TOUGH = 6;
let MATOI = null;
function plant(g, b) {
  const a = b.yaw + 0.9; let p = { x: b.pos.x + Math.sin(a) * 0.75, z: b.pos.z + Math.cos(a) * 0.75 }; if (!g.phys.los(b.pos.x, b.pos.y + 1, b.pos.z, p.x, b.pos.y + 1, p.z)) p = { x: b.pos.x - Math.sin(b.yaw) * 0.5, z: b.pos.z - Math.cos(b.yaw) * 0.5 }; const y = g.phys.groundAt(p.x, p.z, 0.1, b.pos.y + 1), h = 2.55, G = build([...standard(h, 0), ...[0, 1, 2].map((i) => piece(S3.cyl(0.010, 0.012, 0.52, 8).translate(0, 0.26, 0).rotateZ(0.9).rotateY(i * 2.094), 0x3a3d3e, 'm', 0, 0.0, 0)).map((q) => q.translate(0, 0.30, 0))]), S = new THREE.Group();
  for (let i = 0; i < 20; i++) { const H = new THREE.Group(), m = build([piece(strip(i, 0.60), i % 5 === 2 ? 0xb9ab88 : WHITE), piece(new THREE.BoxGeometry(0.0345, 0.05, 0.0055).translate(0, -0.57, 0.085 * Math.sin(1.44) + 0.022 * Math.sin(6.6 + i * 2.1)), 0x2a211a)]); m.position.z = 0.150; H.rotation.y = i * 0.31416; H.add(m); S.add(H); } S.position.y = h - 0.345; G.add(S); for (const l of G.children) if (l.isMesh) l.castShadow = true;
  G.position.set(p.x, y, p.z); g.scene.add(G); const M = { g, b, G, S, x: p.x, y, z: p.z, h, hp: TOUGH, t: 0, fall: 0, tags: [] }; for (const [o, r] of [[h - 0.15, 0.24], [h - 0.60, 0.24], [1.2, 0.10]]) { const q = mark({ x: p.x, y: y + o, z: p.z, r, hit: (am, by) => struck(M, by) }); M.tags.push(q); } M.rim = ring(g, p.x, y, p.z, AURA, 0xd8b070, 1e9); M.rim.disc.visible = false; M.rim.op = 0.30; g.audio.sfx('sn_plant', { pos: new THREE.Vector3(p.x, y, p.z), volume: 1 }); MATOI = M; for (let i = 0; i < 6; i++) g.effects.puffs.emit({ kind: PUFF, f0: WISPY, f1: rand(0, 16), x: p.x, y: y + 0.08, z: p.z, vx: rand(-1, 1), vz: rand(-1, 1), vy: 0.2, drag: 2, life: rand(0.6, 1.1), s0: 0.15, s1: 0.6, a: 0.3, r: 0.3, g: 0.28, b: 0.25 }); return M;
}
function struck(M, by) { if (M.fall) return; M.hp--; M.shake = 0.3; for (let i = 0; i < 4; i++) M.g.effects.spark({ x: M.x, y: M.y + M.h - 0.3, z: M.z }, { x: rand(-1, 1), y: rand(-0.2, 1), z: rand(-1, 1) }, rand(1, 4), { k: 0.5 }); if (by === M.g.player) M.g.hud.hitMarker?.(M.hp <= 0, null); if (M.hp > 0) return; M.fall = 0.001; M.a = rand(0, 6.28); for (const q of M.tags) unmark(q); dropRim(M); M.g.audio.sfx('sn_fall', { pos: new THREE.Vector3(M.x, M.y + 1, M.z), volume: 1 }); M.b.ctl && (M.b.ctl.broken = true); if (by === M.g.player) M.g.hud.toast?.('纏を倒した — 火消し衆の守りが解けた', 'good'); }
function dropRim(M) { if (M.rim) M.rim.life = 0; M.rim = null; }
function lower(M) { for (const q of M.tags) unmark(q); dropRim(M); free(M.G); if (MATOI === M) MATOI = null; }
function stepMatoi(g, dt, dir) {
  const M = MATOI; if (!M) return; M.t += dt; M.shake = Math.max(0, (M.shake || 0) - dt); M.S.children.forEach((H, i) => { H.children[0].rotation.x = -0.10 - 0.09 * Math.sin(M.t * 1.7 + i * 0.9) - 0.05 * Math.sin(M.t * 3.1 + i * 2) - (M.shake || 0) * 1.1 * Math.sin(M.t * 30 + i); });
  if (M.fall) { M.fall += dt; const k = Math.min(1, (M.fall / 0.62) ** 2), q = 1.50 * k; M.G.quaternion.setFromAxisAngle(new THREE.Vector3(Math.cos(M.a), 0, -Math.sin(M.a)), q); if (M.fall > 14) lower(M); return; }
  M.G.rotation.z = (M.shake || 0) * 0.05 * Math.sin(M.t * 40);
  for (const S of dir.squads) if (S.def.id === 'srn') for (const e of [S.boss, ...S.escorts]) { if (!e.alive || hdist(e.pos, M) > AURA || Math.abs(e.pos.y - M.y) > 3) { e._safe = null; continue; } const L = (e._safe ||= {}); for (const [k, q] of Object.entries(e.health.parts)) { const was = L[k]; if (was !== undefined && q.hp < was && q.hp > 0) q.hp += (was - q.hp) * 0.35; if (q.hp > 0) q.hp = Math.min(q.max, q.hp + q.max * (e === S.boss ? 0.006 : 0.014) * dt); L[k] = q.hp; } }
}

// ---------------------------------------------------------------- how he fights
AI.brigade = function aiBrigade(c, b, dt) {
  const S = c.squad, g = b.game; c.fireCd = (c.fireCd ?? rand(2.5, 4)) - dt; c.flagCd = (c.flagCd ?? 0.8) - dt; if (!c.angry && b.health.total < b.health.max * 0.45) { c.angry = true; c.fireCd = Math.min(c.fireCd, 1); S.bark('angry', true); }
  if (c.broken) { c.broken = false; c.stun = 2.4; c.flagCd = c.angry ? 24 : 30; S.bark('broken', true); b.v?.play?.('hit', 1); }
  if (c.stun > 0) { c.stun -= dt; b.moveDir = null; b.reactT = Math.max(b.reactT, 0.25); return MATOI ? { x: MATOI.x, y: MATOI.y + 0.4, z: MATOI.z } : null; }
  if (c.raise) { c.raise -= dt; b.moveDir = null; b.reactT = Math.max(b.reactT, 0.2); if (c.raise <= 0) { c.raise = 0; plant(g, b); S.bark('plant', true); if (!toldM && g.player && hdist(g.player.pos, b.pos) < 45) { toldM = true; g.hud.toast?.('纏のそばの敵は打たれ強く、傷も塞がる — 先に纏を撃ち倒せ', 'warn'); } } return b.lastSeen || undefined; }
  if (!COMBAT.has(b.state) || !b.lastSeen || !b.target || b.target.alive === false || g.time - b.lastSeenT > 12) return undefined; const T = b.target, d = hdist(T.pos, b.pos), M = MATOI;
  if (M && !M.fall && hdist(M, b.pos) > 15 && hdist(T.pos, M) > 22) { lower(M); c.flagCd = 3; }      // the fight has moved on: he takes it along
  if (!MATOI && c.flagCd <= 0) { c.raise = 0.9; return b.lastSeen; }
  if (c.fireCd <= 0) {
    if (d > 6 && d < 26 && toss(g, b, T)) { c.fireCd = c.angry ? rand(8, 10) : rand(9, 12); S.bark('fire', true); S.orderFlank(b.lastSeen, 1); if (c.angry) c.second = 0.9; } else c.fireCd = 1.5;
  }
  if (c.second > 0 && (c.second -= dt) <= 0) toss(g, b, T, 2.4);
  if (M && !M.fall && b.state === 'combat' && hdist(M, b.pos) > 8) { steer(b, c.st, M.x, M.z, 3.4, dt); }      // he does not leave it alone for long
  return undefined;
};

kitAdd({
  update(g, dt, dir) {
    for (const S of dir.squads) if (S.def.id === 'srn') { const b = S.boss; if (!b._gear && b.v?.rig) { b._gear = true; b.std = wearProp(b, B.spine2, onBack()); wearProp(b, B.pelvis, belt()); } if (b.std) b.std.visible = !(MATOI && MATOI.b === b); }
    for (const F of [...FLY]) { if (F.mesh.parent) F.follow(); else { FLY.splice(FLY.indexOf(F), 1); CHAR_L = CHAR_L.filter((q) => q !== F.fl); } }
    stepMatoi(g, dt, dir); if (RUNS.length) stepRuns(g, dt); if (FIRES.length || CHAR_L.length || SHEET?.visible) stepFires(g, dt);
  },
  reset() { for (const f of [...FIRES]) dropFire(f); if (MATOI) lower(MATOI); RUNS = []; FLY = []; CHAR_L = []; told = toldM = false; if (SHEET) { SHEET.parent?.remove(SHEET); SHEET.geometry.dispose(); SHEET.material.dispose(); SHEET = null; } },
});

// ---------------------------------------------------------------- the squad
BOSSES.srn = {
  id: 'srn', map: 'metro', kind: 'b_shiranui', escortKind: 'e_shiranui', escorts: [2, 3], chance: 0.3, ai: 'brigade', look: 'brigade', voice: 0.78,
  title: '旧市街最後の火消し頭', en: 'THE LAST FIRE CHIEF', area: '商店街', music: 1.0, leash: 30,
  spots: [{ x: -7.5, z: 49.5 }, { x: -57.5, z: 39.5 }, { x: 53.5, z: -48 }],      // 商店街の通り · 銭湯の前 · 横丁の空き地
  onDeath(c) { c.raise = 0; RUNS = []; if (MATOI && !MATOI.fall) struck(Object.assign(MATOI, { hp: 1 }), null); },
  lines: {
    engage: ['火の手が上がったか。……風上はこっちだ。', '野次馬は下がってろ。怪我じゃ済まん。', '一番纏、うちの組がもらう。'],
    plant: ['纏を上げろ！　ここから先は焼かせねえ。', '組の印だ。倒れるまで、退くなよ。'],
    fire: ['提灯をくれてやる。足元に気をつけな。', '火は低い方へ、弱い方へ走る。', '壊すより早え。燃やしちまえ。'],
    broken: ['纏が……！　この野郎。', '倒しやがったな。……誰か、起こせ。'],
    angry: ['迎え火だ！　両方から焼け！', '煙で死ぬなよ。つまらねえ。'],
    hurt: ['火傷のうちにも入らん。', '刺し子の上からだ。効かねえよ。'],
    loss: ['鳶が一人落ちた。……梯子を外すな。', '馬鹿野郎、先に逝くやつがあるか。'],
  },
};
LOOT.srn = ({ put }) => {
  put('l_shiranui'); put('a_12slug', { count: Math.round(rand(24, 40)) }); put('cash', { count: Math.round(rand(40000, 90000)) }); put('m_surg'); put(pick(['l_whiskey', 'l_watch', 'l_chain'])); if (Math.random() < 0.5) put('t_smoke');
};
