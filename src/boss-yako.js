// ============================================================
// GREYZONE — 灯台守「夜光」 (灰浦港・灯台前の岸壁): the keeper took the lamp out of the tower and carries it on his back. Ships no longer come; he looks for other things.
// Fighting style: light. Whoever stands in it is seen by everybody.
//  • 探照 — the beam of the great lens turns slowly after his target. In the light: all of his watch know the place and shoot straighter.
//    It is slower than somebody who runs, and it does not pass through walls.
//  • 閃光 — when it has held somebody for a moment the lens charges: the beam becomes narrow and white, a rising tone, then one flash.
//    Look away or step behind something and it does nothing.
//  • The lens is glass: a few rounds put it out for a while, and the keeper is blind without it.
//  • Badly hurt he lets it flash twice.
// Debug: game.bosses.spawnSquad('yak') on 灰浦港.
// ============================================================
import * as THREE from 'three';
import { KINDS } from './bots.js';
import { BOSSES, AI, LOOT, BOSS_BAG, steer, COMBAT } from './bosses.js';
import { BOSS_KINDS } from './goals.js';
import { registerSfx } from './audio.js';
import { rand, pick, clamp, glowTexture } from './utils.js';
import { smokeBlocksLOS } from './throwables.js';
import { kitAdd, BONE as B, S3, piece, halo, wearProp, ail, hdist, mark, unmark, spot } from './boss-kit.js';

Object.assign(KINDS, {
  b_yako: {
    name: '灯台守「夜光」', faction: 'scav', hp: 2.1, aim: 0.014, react: [0.22, 0.42], view: 70, color: 0x8a7428, pants: 0x2f3331, head: 0x8a6650,
    weapons: [['w_mk20', 1]], armor: [['ar_elite', 1]], helmet: [[null, 1]], ammo: 'a_762ap',
    hat: 'hood', burst: [1, 2], courage: 0.9, boss: true,
  },
  e_yako: {
    name: '夜光の見張り', faction: 'scav', hp: 1.2, aim: 0.030, react: [0.25, 0.5], view: 54, color: 0x7c6a30, pants: 0x3a3d38, head: 0x8a6c55,
    weapons: [['w_kr556', 3], ['w_g36c', 2], ['w_vk5', 2]], armor: [['ar_plate', 2], ['ar_assault', 1]], helmet: [['hm_ball', 1], [null, 1]],
    hat: 'hood', burst: [3, 6], courage: 0.9,
  },
});
BOSS_KINDS.b_yako = '夜光';
BOSS_BAG.yak = 'bp_yako';

registerSfx('yk_turn', { prio: 2, reverb: 0.2, gain: 0.35, vary: 0.03, ref: 9, fn(v, t, p) { v.tone(t, { type: 'triangle', f: 84 * p, a: 0.15, hold: 0.5, d: 0.35, g: 0.10 }); for (let i = 0; i < 3; i++) v.nb(t + 0.1 + i * 0.24, { type: 'bandpass', f: 1900, q: 5, a: 0.001, d: 0.02, g: 0.07 }); } });      // the clockwork of the lens
registerSfx('yk_charge', { prio: 5, reverb: 0.2, gain: 0.5, vary: 0.01, ref: 13, fn(v, t, p) { v.tone(t, { type: 'sine', f: 420 * p, f2: 1180 * p, a: 0.3, hold: 1.0, d: 0.12, g: 0.16 }); v.tone(t, { type: 'sine', f: 630 * p, f2: 1770 * p, a: 0.5, hold: 0.8, d: 0.12, g: 0.06 }); } });
registerSfx('yk_flash', { prio: 5, reverb: 0.3, gain: 0.55, vary: 0.02, ref: 12, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 1800 * p, f2: 500, sweep: 0.2, q: 0.8, a: 0.001, d: 0.24, g: 0.34 }); v.tone(t, { type: 'sine', f: 170 * p, f2: 90, a: 0.003, d: 0.3, g: 0.26 }); } });

const HALF = 0.105, LEN = 46, WARM = 0xffe2a0, LENS = { y: 1.985, z: -0.285 };
let told = false, toldL = false;

// ---------------------------------------------------------------- the beam: a cone of lit haze and the spot where it ends
let SPOTG = null;
function beam(g) {
  const geo = new THREE.CylinderGeometry(1, 0.05, 1, 40, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2), m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color(WARM) }, uK: { value: 0 }, uL: { value: LEN }, uT: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN, vW; varying float vZ; void main() { vZ = position.z; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * vec3(position.xy / max(length(position.xy), 1e-4), 0.0)); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 uC; uniform float uK, uL, uT; varying vec3 vN, vW; varying float vZ; float h(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); } float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h(i), h(i + vec3(1, 0, 0)), f.x), mix(h(i + vec3(0, 1, 0)), h(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h(i + vec3(0, 0, 1)), h(i + vec3(1, 0, 1)), f.x), mix(h(i + vec3(0, 1, 1)), h(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      void main() { vec3 V = normalize(cameraPosition - vW); float e = abs(dot(normalize(vN), V)), d = vZ * uL, a = e * e * (3.0 - 2.0 * e), haze = 0.72 + 0.56 * n3(vW * 0.55 + vec3(uT * 0.35, 0.0, uT * 0.2)); a *= haze * uK * (0.16 + 0.84 / (1.0 + d * 0.11)) * smoothstep(0.0, 0.03, vZ) * smoothstep(1.0, 0.72, vZ) * smoothstep(0.3, 2.2, length(cameraPosition - vW)); gl_FragColor = vec4(uC * a, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); m.frustumCulled = false; m.renderOrder = 6; g.scene.add(m);
  SPOTG ||= new THREE.PlaneGeometry(1, 1); const s = new THREE.Mesh(SPOTG, new THREE.MeshBasicMaterial({ map: glowTexture(), color: WARM, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); s.renderOrder = 3; g.scene.add(s);
  const eye = halo(WARM, 1, 0), star = halo(0xffffff, 1, 0); g.scene.add(eye, star); return { m, s, eye, star, free() { for (const o of [m, s, eye, star]) { o.parent?.remove(o); o.material.dispose(); } geo.dispose(); } };
}
const lensAt = (b, out = new THREE.Vector3()) => { const R = b.v?.rig; if (!R) return b.eyePos(out).add(new THREE.Vector3(0, 0.35, 0)); const r = R.b[B.spine2]; return out.set(0, LENS.y - r.y, LENS.z - r.z).applyQuaternion(R.D[B.spine2]).add(R.P[B.spine2]).applyMatrix4(b.v.root.matrixWorld); };
const _q = new THREE.Quaternion(), _z = new THREE.Vector3(0, 0, 1), _n = new THREE.Vector3(), _v = new THREE.Vector3();
/** Is that point in the light? clear way, inside the cone, no smoke between. */
function inLight(g, c, at, x, y, z) { _v.set(x - at.x, y - at.y, z - at.z); const d = _v.length(); if (d > LEN || d < 0.3) return d < 0.3; if (_v.dot(c.dir) / d < Math.cos(HALF + 0.35 / d)) return false; return g.phys.los(at.x, at.y, at.z, x, y, z) && !smokeBlocksLOS(at.x, at.y, at.z, x, y, z); }
const chest = (T, P) => T.pos.y + (T === P ? 1.25 - 0.55 * Math.min(1.6, P.hitStance ?? P.crouchK ?? 0) : 1.2);

function out(g, b, by) { const c = b.ctl; if (!c || c.dark > 0) return; c.glass = (c.glass ?? 5) - 1; const at = lensAt(b); for (let i = 0; i < 6; i++) g.effects.spark(at, { x: rand(-1, 1), y: rand(-0.4, 1), z: rand(-1, 1) }, rand(1, 4), { k: 0.5, g: 9, b: 7 }); g.audio.sfx('glass_break', { pos: at, volume: 0.35, pitch: 1.5, size: 0.2 }); if (by === g.player) g.hud.hitMarker?.(c.glass <= 0, null); if (c.glass > 0) return; c.glass = 5; c.dark = c.angry ? 15 : 20; c.charge = null; c.stun = 1.6; c.lit = 0; g.audio.sfx('glass_break', { pos: at, volume: 0.9 }); c.squad.bark('dark', true); if (by === g.player && !toldL) { toldL = true; g.hud.toast?.('灯器が消えた — 夜光はしばらく目が利かない', 'good'); } }

/** One flash: whoever looks at the lens sees nothing for a while. */
function flash(g, b) {
  const c = b.ctl, at = lensAt(b), P = g.player; c.boom = 0.35; g.audio.sfx('yk_flash', { pos: at, volume: 1 }); g.effects.flashLight(at, 90, 0.16, '#fff2d0', 40);
  if (P && !P.dead && b.hostileTo(P) && inLight(g, c, at, P.eye.x, P.eye.y, P.eye.z)) { _v.copy(at).sub(P.eye); const d = _v.length(), k = clamp((_v.dot(P.forward) / d - 0.35) / 0.5, 0, 1) * clamp(1.25 - d / 60, 0.4, 1); if (k > 0.08) { g.throwables.blindPlayer(0.6 + 1.4 * k); g.camShake?.(0.25 * k); ail('眩惑', 2 * k); } else g.hud.toast?.('目をそらした — 閃光は効かなかった', 'good'); }
  for (const e of g.bots.bots) if (e.alive && e.hostileTo(b) && inLight(g, c, at, e.pos.x, e.pos.y + 1.6, e.pos.z)) g.throwables.blindBot(e, 1.6);
}

// ---------------------------------------------------------------- the lamp itself, every frame
function stepLamp(g, b, dt) {
  const c = b.ctl, L = b.lamp, P = g.player; if (!c) return; const at = lensAt(b), T = b.target && b.target.alive !== false && !b.target.dead ? b.target : P, fight = COMBAT.has(b.state) && b.lastSeen && T && g.time - b.lastSeenT < 14; c.dir ||= new THREE.Vector3(Math.sin(b.yaw), -0.05, Math.cos(b.yaw)); c.t = (c.t || 0) + dt; c.dark = Math.max(0, (c.dark || 0) - dt); c.boom = Math.max(0, (c.boom || 0) - dt); c.flashCd = (c.flashCd ?? 3) - dt;
  // where it points: after him, a little late; without anybody it goes round over the rocks
  let yaw = Math.atan2(c.dir.x, c.dir.z), pit = Math.asin(clamp(c.dir.y, -1, 1)), ty = b.yaw + Math.sin(c.t * 0.45) * 1.1, tp = -0.09; if (fight) { const k = b.lastSeen, h = b.visible || c.lit > 0 ? { x: T.pos.x, y: chest(T, P), z: T.pos.z } : k; _v.set(h.x - at.x, h.y - at.y, h.z - at.z); ty = Math.atan2(_v.x, _v.z); tp = Math.atan2(_v.y, Math.hypot(_v.x, _v.z)); if (!b.visible && !(c.lit > 0)) ty += Math.sin(c.t * 1.1) * 0.22; }
  let dy = ty - yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const sp = (fight ? (c.charge ? 0.42 : c.angry ? 1.0 : 0.8) : 0.5) * dt; yaw += clamp(dy, -sp, sp) * (Math.abs(dy) < 0.05 ? 0.6 : 1); pit += clamp(tp - pit, -sp, sp); c.dir.set(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit));
  const on = b.alive && !(c.dark > 0); c.power = clamp((c.power || 0) + (on ? dt * 1.4 : -dt * 6), 0, 1); const ch = c.charge ? clamp(1 - c.charge.t / c.charge.T, 0, 1) : 0, fk = c.boom > 0 ? (c.boom / 0.35) ** 2 : 0;
  // who stands in it
  const was = c.lit || 0; let lit = false; if (on && c.power > 0.7 && T && (T === P ? !P.dead : T.alive) && b.hostileTo(T)) lit = inLight(g, c, at, T.pos.x, chest(T, P), T.pos.z) || inLight(g, c, at, T.pos.x, T.pos.y + 0.4, T.pos.z); c.lit = clamp(was + (lit ? dt : -dt * 2), 0, 2);
  if (lit) { const S = c.squad; for (const e of [b, ...S.escorts]) if (e.alive && e.hostileTo(T)) { e.target = T; e.lastSeen = { x: T.pos.x, y: chest(T, P), z: T.pos.z }; e.lastSeenT = g.time; if (e !== b && !COMBAT.has(e.state)) e.setState('combat'); if (e !== b) e.aimMul = 0.72; } if (T === P) { ail('照射', 0.3); if (!told && c.lit > 0.25) { told = true; g.hud.toast?.('灯台の光に捉えられた — 光から出ろ。灯器は撃てば消える', 'warn'); } } } else if (was > 0) for (const e of c.squad.escorts) e.aimMul = 1;
  if (on && fight && c.lit > 0.9 && c.flashCd <= 0 && !c.charge) { c.charge = { t: 1.5, T: 1.5, n: c.angry ? 2 : 1 }; g.audio.sfx('yk_charge', { pos: at, volume: 1 }); c.squad.bark('flash', true); }
  if (c.charge && (c.charge.t -= dt) <= 0) { flash(g, b); if (--c.charge.n > 0) { c.charge.t = c.charge.T = 1.1; g.audio.sfx('yk_charge', { pos: at, volume: 1, pitch: 1.3 }); } else { c.charge = null; c.flashCd = c.angry ? rand(7, 9) : rand(9, 12); } }
  // what is seen of it
  const h = g.phys.raycast(at.x, at.y, at.z, c.dir.x, c.dir.y, c.dir.z, LEN), len = h ? h.t : LEN, half = Math.tan(HALF * (1 - 0.62 * ch) * (1 + 0.5 * fk)), night = g.night ? 1 : g.weather?.opts?.time === 'dusk' ? 0.6 : 0, k = c.power * (0.34 + 0.30 * night) * (1 + 1.6 * ch + 5 * fk); L.m.visible = k > 0.01; L.m.position.copy(at); L.m.quaternion.copy(_q.setFromUnitVectors(_z, c.dir)); L.m.scale.set(half * len, half * len, len); const U = L.m.material.uniforms; U.uK.value = k; U.uL.value = len; U.uT.value = c.t; U.uC.value.set(WARM).lerp(_c.set(0xffffff), Math.max(ch * 0.7, fk));
  L.s.visible = !!h && c.power > 0.05; if (h) { _n.set(h.nx, h.ny, h.nz); L.s.position.set(at.x + c.dir.x * h.t + _n.x * 0.03, at.y + c.dir.y * h.t + _n.y * 0.03, at.z + c.dir.z * h.t + _n.z * 0.03); L.s.quaternion.setFromUnitVectors(_z, _n); const str = 1 / Math.max(0.22, Math.abs(_n.dot(c.dir))); L.s.scale.setScalar(half * h.t * 3.4 * Math.min(2, str ** 0.5)); L.s.material.opacity = Math.min(1, 0.55 * c.power * (1 + ch + 2 * fk) / (1 + h.t * 0.025)); if ((c.lt = (c.lt || 0) - dt) <= 0) { c.lt = 0.05; if (c.power > 0.2) g.effects.flashLight(_v.copy(L.s.position).addScaledVector(_n, 0.5), (7 + 14 * ch) * c.power, 0.12, '#ffdf9c', 8); } }
  const e = P.eye, face = Math.max(0, _v.set(e.x - at.x, e.y - at.y, e.z - at.z).normalize().dot(c.dir)), look = face ** 24; L.eye.position.copy(at).addScaledVector(c.dir, 0.20); L.star.position.copy(L.eye.position); L.eye.material.opacity = c.power * (0.45 + 0.4 * look); L.eye.scale.setScalar(0.7 + 1.9 * look + 1.2 * ch + 5 * fk); L.star.material.opacity = c.power * (0.25 + 0.75 * Math.max(look, ch, fk)); L.star.scale.setScalar(0.26 + 0.7 * look + 0.5 * ch + 3 * fk);
  if (b.lensG) b.lensG.visible = c.power > 0.4; b.tag.x = at.x; b.tag.y = at.y; b.tag.z = at.z; if (on && hdist(at, P.pos) < 30 && (c.hum = (c.hum || 0) - dt) <= 0) { c.hum = 1.05; g.audio.sfx('yk_turn', { pos: at, volume: 0.6 }); }
}
const _c = new THREE.Color();

// ---------------------------------------------------------------- how he fights
AI.keeper = function aiKeeper(c, b, dt) {
  const S = c.squad, g = b.game; if (!c.angry && b.health.total < b.health.max * 0.45) { c.angry = true; c.flashCd = Math.min(c.flashCd ?? 0, 1); S.bark('angry', true); }
  if (c.stun > 0) { c.stun -= dt; b.moveDir = null; b.reactT = Math.max(b.reactT, 0.25); return null; }
  b.aimMul = c.dark > 0 ? 2.6 : c.lit > 0.2 ? 0.85 : 1.3;      // without the lamp he sees little
  if (c.charge) { b.moveDir = null; b.reactT = Math.max(b.reactT, 0.15); return b.lastSeen || undefined; }
  if (!COMBAT.has(b.state) || !b.lastSeen || !b.target || b.target.alive === false) return undefined; const d = hdist(b.lastSeen, b.pos);
  if (c.back) { c.back.t -= dt; b.reactT = Math.max(b.reactT, 0.12); if (steer(b, c.st, c.back.x, c.back.z, 4.2, dt) || c.back.t <= 0) c.back = null; return null; }
  if ((d < 9 || (c.dark > 0 && d < 20)) && !(c.backCd > g.time)) { c.backCd = g.time + rand(8, 11); const p = spot(b, b.pos, Math.atan2(b.pos.x - b.lastSeen.x, b.pos.z - b.lastSeen.z), 8, 14); if (p) { c.back = { x: p.x, z: p.z, t: 3.5 }; S.orderFlank(b.lastSeen, 1); return null; } }
  if (c.lit > 0.4 && !(c.sendCd > g.time)) { c.sendCd = g.time + rand(12, 16); S.orderFlank(b.lastSeen, c.angry ? 2 : 1); S.bark('lit', true); }
  return undefined;
};

// ---------------------------------------------------------------- the lamp on his back: a drum of stepped glass rings in a brass cage, a little roof with a ball, the clockwork below
const BRASS = 0x9a7a34, IRON = 0x24282a, GLASS = 0xe2d8b4;
function cage() {
  const L = [], y = LENS.y, z = LENS.z; L.push(piece(S3.box(0.30, 0.34, 0.14, 0.02), 0x3a423c, 's', 0, 1.34, -0.29), piece(S3.box(0.306, 0.03, 0.146, 0.006), BRASS, 'm', 0, 1.44, -0.29), piece(S3.box(0.306, 0.03, 0.146, 0.006), BRASS, 'm', 0, 1.22, -0.29), piece(S3.cyl(0.055, 0.055, 0.012, 20), BRASS, 'm', 0, 1.33, -0.363, Math.PI / 2), piece(S3.cyl(0.043, 0.043, 0.015, 20), 0xc9c3ae, 's', 0, 1.33, -0.363, Math.PI / 2), piece(S3.box(0.004, 0.034, 0.003, 0.001), 0x14161a, 's', 0.006, 1.342, -0.372, 0, 0, -0.5));
  L.push(piece(S3.cyl(0.045, 0.065, 0.20, 18), IRON, 's', 0, 1.60, z), piece(S3.cyl(0.215, 0.18, 0.045, 32), BRASS, 'm', 0, y - 0.255, z), piece(S3.tor(0.208, 0.014), BRASS, 'm', 0, y - 0.225, z, Math.PI / 2), piece(S3.tor(0.208, 0.014), BRASS, 'm', 0, y + 0.225, z, Math.PI / 2), piece(S3.lathe([[0.225, 0], [0.225, 0.02], [0.17, 0.055], [0.085, 0.10], [0.035, 0.115], [0.03, 0.15], [0, 0.15]], 32), BRASS, 'm', 0, y + 0.235, z), piece(S3.sph(0.034), BRASS, 'm', 0, y + 0.405, z), piece(S3.cyl(0.004, 0.006, 0.12, 8), IRON, 'm', 0, y + 0.48, z));
  for (let i = 0; i < 8; i++) { const a = i * 0.7854 + 0.3927; L.push(piece(S3.cyl(0.0075, 0.0075, 0.46, 8), BRASS, 'm', Math.sin(a) * 0.208, y, z + Math.cos(a) * 0.208)); } for (const s of [1, -1]) L.push(piece(S3.tube([[0.11 * s, 1.50, -0.24], [0.14 * s, 1.60, -0.27], [0.13 * s, 1.71, z]], 0.012, 16), IRON, 's')); return L;
}
/** The glass: prisms in steps, thick in the middle. */
function prisms() { const L = [], P = [[0, -0.21]]; for (let i = -6; i <= 6; i++) { const y = i * 0.0315, r = 0.176 - 0.0011 * i * i; if (Math.abs(i) < 2) { P.push([r + 0.004, y - 0.0155], [r + 0.016, y], [r + 0.004, y + 0.0155]); } else { const up = i > 0 ? 1 : 0; P.push([r - (up ? 0 : 0.022), y - 0.014], [r - (up ? 0.022 : 0), y + 0.014]); } } P.push([0, 0.21]); L.push(piece(S3.lathe(P, 36), GLASS, 'g', 0, LENS.y, LENS.z)); for (let i = -5; i <= 5; i++) if (i) L.push(piece(S3.tor(0.178 - 0.0011 * i * i, 0.0042), 0x5a4620, 'm', 0, LENS.y + i * 0.0315 + (i > 0 ? -0.016 : 0.016), LENS.z, Math.PI / 2)); return L; }
const core = () => [piece(S3.sph(0.085, 1, 1.5, 1), 0xfff0c0, 'g', 0, LENS.y, LENS.z)];
const belt = () => [piece(S3.cyl(0.030, 0.034, 0.26, 16), BRASS, 'm', 0.215, 0.90, 0.02, 0.1, 0, 0.25), piece(S3.cyl(0.036, 0.036, 0.03, 16), IRON, 's', 0.245, 1.025, 0.034, 0.1, 0, 0.25), piece(S3.tor(0.048, 0.006), 0x8f8a7c, 'm', -0.215, 0.86, 0.02, 0, Math.PI / 2), piece(S3.cyl(0.006, 0.006, 0.13, 8), 0x8f8a7c, 'm', -0.222, 0.78, 0.02), piece(S3.cyl(0.006, 0.006, 0.12, 8), 0x8f8a7c, 'm', -0.226, 0.77, -0.015, 0.2)];      // spyglass, the keys of the tower

kitAdd({
  update(g, dt, dir) {
    for (const S of dir.squads) if (S.def.id === 'yak') { const b = S.boss; if (!b._gear && b.v?.rig) { b._gear = true; wearProp(b, B.spine2, cage(), { pack: { x: 0.15, y0: 1.17, y1: 1.52, z: -0.37 } }); wearProp(b, B.spine2, prisms()); b.lensG = wearProp(b, B.spine2, core()); wearProp(b, B.pelvis, belt()); b.lamp = beam(g); b.tag = mark({ x: b.pos.x, y: -99, z: b.pos.z, r: 0.22, hit: (am, by) => out(g, b, by) }); } if (b.lamp) stepLamp(g, b, dt); if (b.lamp && !b.alive && (b.ctl?.power || 0) <= 0) { b.lamp.free(); unmark(b.tag); b.lamp = null; } }
  },
  reset(g) { told = toldL = false; for (const S of g?.bosses?.squads || []) if (S.boss?.lamp) { S.boss.lamp.free(); S.boss.lamp = null; } },
});

// ---------------------------------------------------------------- the squad
BOSSES.yak = {
  id: 'yak', map: 'harbor', kind: 'b_yako', escortKind: 'e_yako', escorts: [2, 3], chance: 0.3, ai: 'keeper', look: 'keeper', voice: 0.82,
  title: '灯を背負って歩く灯台守', en: 'THE KEEPER OF THE LIGHT', area: '灯台前の岸壁', music: 0.94, leash: 30,
  spots: [{ x: 102.5, z: 76.5 }, { x: 97, z: -27 }, { x: 14.5, z: 94.5 }],      // 灯台の東の岸壁 · 港湾事務所前の岸壁 · 防波堤の上（潮の来ない所だけ）
  onDeath(c) { c.charge = c.back = null; for (const e of c.squad.escorts) e.aimMul = 1; },
  lines: {
    engage: ['……灯りに寄ってくるのは、虫だけかと思っていた。', '無灯火の船は、沈められても文句は言えん。', '二十三年、消したことはない。今夜もだ。'],
    lit: ['いたぞ。光の中だ。', '動くな。よく見えんだろうが。', '灯を当てておく。お前たちで片付けろ。'],
    flash: ['目を開けていろ。……一等級の光だ。', '閃光、一発。'],
    dark: ['灯器が……。替えの球を寄越せ！', '消えた。……何年ぶりの闇だ。'],
    angry: ['霧が濃くなった。……閃光を二度に変える。', '灯台は、沈む船を選ばん。'],
    hurt: ['潮風の方が、よほど沁みる。', '灯は、まだ回っている。'],
    loss: ['見張りが一人、海へ帰った。', '日誌に書いておけ。二十二時、一名欠。'],
  },
};
LOOT.yak = ({ put }) => {
  put('l_yako'); put('a_762ap', { count: Math.round(rand(40, 60)) }); put('cash', { count: Math.round(rand(40000, 90000)) }); put('m_surg'); put(pick(['l_watch', 'l_chain', 'l_whiskey'])); if (Math.random() < 0.3) put('kc_hb_bond'); if (Math.random() < 0.08) put('kc_hb_capt');
};
