// ============================================================
// GREYZONE — 気象班長「野分」 (天ノ岬射場・アンテナ丘): the weather officer who called the launch off. He still reads the wind, and now it obeys.
// Fighting style: no cover is safe from the side.
//  • 突風 — a lane of wind across the place where somebody stands. Arrows on the ground show where and which way for a second and a half, the
//    cups on his mast race; then it blows him out of his cover. Behind something solid on the windward side, or crouched, one holds out.
//  • 観測気球 — three balloons stand over his back. One lets go, drifts over a head and drops its sonde (circle, then a bang).
//    Every balloon can be shot, on its way or still on his back: the sonde falls where it hangs, on his own men too.
//  • Badly hurt he sends two winds, one across the other.
// Debug: game.bosses.spawnSquad('nwk') on 天ノ岬射場.
// ============================================================
import * as THREE from 'three';
import { KINDS } from './bots.js';
import { BOSSES, AI, LOOT, BOSS_BAG, COMBAT } from './bosses.js';
import { BOSS_KINDS } from './goals.js';
import { registerSfx } from './audio.js';
import { rand, pick, clamp, damp } from './utils.js';
import { PUFF, DOT, CLOUD, WISPY, RAGGED } from './fx/puffs.js';
import { kitAdd, BONE as B, S3, piece, build, free, halo, wearProp, slow, ail, wearDown, hdist, mark, unmark, ring, dropRing } from './boss-kit.js';

Object.assign(KINDS, {
  b_nowaki: {
    name: '気象班長「野分」', faction: 'scav', hp: 2.3, aim: 0.019, react: [0.2, 0.42], view: 66, color: 0x5f7f92, pants: 0x3a444c, head: 0x8a6650,
    weapons: [['w_hk416', 1]], armor: [['ar_elite', 1]], helmet: [['hm_heavy', 1]], ammo: 'a_556ap',
    hat: 'helmet', burst: [3, 6], courage: 0.95, boss: true,
  },
  e_nowaki: {
    name: '野分の観測員', faction: 'scav', hp: 1.2, aim: 0.029, react: [0.25, 0.5], view: 60, color: 0x4f6a78, pants: 0x3a4248, head: 0x8a6c55,
    weapons: [['w_kr556', 3], ['w_g36c', 2], ['w_br762', 1]], armor: [['ar_plate', 2], ['ar_heavy', 1]], helmet: [['hm_ball', 2], ['hm_heavy', 1]],
    hat: 'helmet', burst: [3, 6], courage: 0.9,
  },
});
BOSS_KINDS.b_nowaki = '野分';
BOSS_BAG.nwk = 'bp_nowaki';

registerSfx('nw_rise', { prio: 4, reverb: 0.25, gain: 0.5, vary: 0.04, ref: 14, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 320 * p, f2: 900 * p, sweep: 1.4, q: 1.1, a: 0.9, hold: 0.3, d: 0.6, g: 0.3 }); } });
registerSfx('nw_gust', { prio: 5, reverb: 0.3, gain: 0.7, vary: 0.04, ref: 16, fn(v, t, p) { v.nb(t, { type: 'lowpass', f: 620 * p, q: 0.5, a: 0.12, hold: 1.1, d: 0.8, g: 0.42 }); v.nb(t, { type: 'bandpass', f: 1300 * p, f2: 800, sweep: 1.6, q: 0.9, a: 0.2, hold: 0.9, d: 0.7, g: 0.12 }); } });
registerSfx('nw_let', { prio: 3, reverb: 0.15, gain: 0.4, vary: 0.05, ref: 8, fn(v, t, p) { v.tone(t, { type: 'triangle', f: 520 * p, f2: 760 * p, a: 0.004, d: 0.12, g: 0.12 }); v.nb(t + 0.05, { type: 'highpass', f: 2200, a: 0.05, hold: 0.2, d: 0.3, g: 0.08 }); } });
registerSfx('nw_pop', { prio: 4, reverb: 0.25, gain: 0.55, vary: 0.06, ref: 10, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 1500 * p, f2: 500, sweep: 0.08, q: 0.8, a: 0.001, d: 0.09, g: 0.5 }); } });
registerSfx('nw_bang', { prio: 6, reverb: 0.35, gain: 0.75, vary: 0.04, ref: 14, fn(v, t, p) { v.nb(t, { type: 'lowpass', f: 1500 * p, f2: 200, sweep: 0.5, a: 0.002, d: 0.6, g: 0.6 }); v.tone(t, { type: 'sine', f: 120, f2: 42, a: 0.002, d: 0.35, g: 0.4 }); } });

let LANES = [], BALL = [], told = [false, false], toldP = false;

// ---------------------------------------------------------------- the lane of wind
const WARN = 1.5, BLOW = 1.7, HALF = 2.7, UP = 11, DOWN = 12;
const laneMat = () => new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uK: { value: 0 }, uB: { value: 0 }, uL: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float uT, uK, uB, uL; varying vec2 vU; void main() { float x = vU.x * 2.0 - 1.0, s = vU.y * uL, q = fract((s + abs(x) * 1.15 - uT * mix(2.6, 15.0, uB)) / 2.6);
    float arrow = smoothstep(0.02, 0.07, q) * smoothstep(0.30, 0.25, q) * smoothstep(0.84, 0.76, abs(x)), rim = smoothstep(0.90, 0.945, abs(x)) * smoothstep(1.0, 0.975, abs(x)), ends = smoothstep(0.0, 0.10, vU.y) * smoothstep(1.0, 0.82, vU.y);
    float a = (arrow * mix(0.78, 0.40, uB) + rim * 0.55 + 0.10) * ends * uK; gl_FragColor = vec4(mix(vec3(0.30, 0.66, 0.82), vec3(0.74, 0.80, 0.82), uB), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });
/** Which way to blow: across the line of fire if that gets him out into the open, never into a wall, never from behind one. null = he sits too deep. */
function windFor(g, b, T, avoid) {
  const p = T.pos, y = p.y + 0.9, a0 = Math.atan2(p.x - b.pos.x, p.z - b.pos.z); let best = null;
  for (const [da, w] of [[1.57, 1], [-1.57, 1], [1.05, 0.8], [-1.05, 0.8], [0, 0.45], [2.3, 0.55], [-2.3, 0.55]]) {
    const a = a0 + da, dx = Math.sin(a), dz = Math.cos(a); if (avoid && Math.abs(dx * avoid.dx + dz * avoid.dz) > 0.6) continue; const u = g.phys.raycast(p.x, y, p.z, -dx, 0, -dz, UP), up = u ? u.t : UP; if (up < 3.6) continue;
    const d = g.phys.raycast(p.x, y, p.z, dx, 0, dz, DOWN), dn = d ? d.t : DOWN; if (dn < 2.5) continue; const seen = g.phys.los(b.pos.x, b.pos.y + 1.5, b.pos.z, p.x + dx * Math.min(dn - 0.5, 4.5), y, p.z + dz * Math.min(dn - 0.5, 4.5)) ? 1 : 0, s = w + 0.05 * Math.min(dn, 8) + 0.6 * seen + rand(0, 0.2);
    if (!best || s > best.s) best = { s, dx, dz, up: Math.min(up - 0.2, UP), dn: Math.min(dn + 0.2, DOWN) };
  } return best;
}
function gust(g, b, T, avoid) {
  const W = windFor(g, b, T, avoid); if (!W) return null; const L = W.up + W.dn, sx = T.pos.x - W.dx * W.up, sz = T.pos.z - W.dz * W.up, n = Math.max(6, Math.ceil(L / 1.1)), P = [], U = [], I = []; let y = T.pos.y;
  const near = Math.round((W.up / L) * n), ys = []; for (const [from, to, st] of [[near, n, 1], [near, 0, -1]]) { y = T.pos.y; for (let i = from; st > 0 ? i <= to : i >= to; i += st) { const q = g.phys.groundAt(sx + W.dx * (i / n) * L, sz + W.dz * (i / n) * L, 0.1, y + 0.7); if (Math.abs(q - y) < 1.2) y = q; ys[i] = y; } }
  for (let i = 0; i <= n; i++) for (const s of [-1, 0, 1]) { const x = sx + W.dx * (i / n) * L + W.dz * s * HALF, z = sz + W.dz * (i / n) * L - W.dx * s * HALF, q = g.phys.groundAt(x, z, 0.05, ys[i] + 0.5); P.push(x, (Math.abs(q - ys[i]) < 0.5 ? q : ys[i]) + 0.045, z); U.push((s + 1) / 2, i / n); } for (let i = 0; i < n; i++) for (const s of [0, 1]) { const k = i * 3 + s; I.push(k, k + 1, k + 3, k + 1, k + 4, k + 3); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I); const m = new THREE.Mesh(geo, laneMat()); m.material.uniforms.uL.value = L; m.frustumCulled = false; m.renderOrder = 4; g.scene.add(m);
  const o = { ...W, b, m, L, sx, sz, ys, n, t: 0, em: 0, hit: false }; LANES.push(o); g.audio.sfx('nw_rise', { pos: new THREE.Vector3(sx, T.pos.y + 1, sz), volume: 1 }); if (T === g.player && !told[0]) { told[0] = true; g.hud.toast?.('突風が来る — 風上の遮蔽に入るか、しゃがんで耐えろ', 'warn'); } return o;
}
function endLane(o) { o.m.parent?.remove(o.m); o.m.geometry.dispose(); o.m.material.dispose(); const i = LANES.indexOf(o); if (i >= 0) LANES.splice(i, 1); }
function stepLane(g, o, dt) {
  o.t += dt; const U = o.m.material.uniforms, on = o.t > WARN, P = g.player; U.uT.value += dt; U.uB.value = damp(U.uB.value, on ? 1 : 0, 9, dt); U.uK.value = clamp(o.t / 0.25, 0, 1) * clamp((WARN + BLOW - o.t) / 0.35, 0, 1) * (on ? 0.8 : 0.72 + 0.28 * Math.sin(o.t * 9)); if (o.t >= WARN + BLOW) { endLane(o); return; }
  if (on && !o.snd) { o.snd = true; g.audio.sfx('nw_gust', { pos: new THREE.Vector3(o.sx + o.dx * o.up, o.ys[0] + 1, o.sz + o.dz * o.up), volume: 1 }); }
  // what the wind carries: dust low over the ground, torn grass, now and then a veil as high as a man
  o.em += dt * (on ? 130 : 26); while (o.em > 1) {
    o.em--; const q = Math.random() * (on ? 0.75 : 0.5), s = rand(-1, 1) * HALF * 0.95, x = o.sx + o.dx * q * o.L + o.dz * s, z = o.sz + o.dz * q * o.L - o.dx * s, y = o.ys[Math.round(q * o.n)], v = on ? rand(11, 17) : rand(2, 4), r = Math.random(), life = Math.min(on ? 0.8 : 1.1, ((1 - q) * o.L) / v);
    if (r < 0.5) g.effects.puffs.emit({ kind: PUFF, f0: pick([CLOUD, RAGGED]), f1: rand(0, 16), fps: 8, rot: rand(0, 6.28), x, y: y + (on ? rand(0.1, 1.5) : 0.15), z, vx: o.dx * v, vz: o.dz * v, vy: rand(0, 0.3), nx: o.dx, ny: 0, nz: o.dz, life, s0: 0.25, s1: on ? rand(1.0, 1.9) : 0.8, stretch: on ? 2.6 : 1.2, a: on ? rand(0.26, 0.46) : 0.22, r: 0.52, g: 0.52, b: 0.50, soft: 0.25, near: 0.9, fin: 0.25, fout: 0.45 });
    else g.effects.puffs.emit({ kind: DOT, x, y: y + rand(0.05, on ? 1.9 : 0.3), z, vx: o.dx * v * rand(0.8, 1.1), vz: o.dz * v, vy: rand(-0.3, 0.9), life, s0: rand(0.014, 0.034), s1: 0.014, a: 0.9, r: r < 0.8 ? 0.30 : 0.55, g: r < 0.8 ? 0.31 : 0.52, b: r < 0.8 ? 0.16 : 0.42, grav: 1.2, near: 0.3 });
  }
  if (!on || !P || P.dead || !o.b.hostileTo(P) || P.vault) return; const rx = P.pos.x - o.sx, rz = P.pos.z - o.sz, al = rx * o.dx + rz * o.dz, off = Math.abs(rx * o.dz - rz * o.dx); if (al < 0 || al > o.L || off > HALF || Math.abs(P.pos.y - o.ys[clamp(Math.round((al / o.L) * o.n), 0, o.n)]) > 2.2) return;
  const low = clamp(P.hitStance ?? P.crouchK ?? 0, 0, 2), y = P.pos.y + (low > 0.5 ? 0.5 : 0.95); if (g.phys.raycast(P.pos.x, y, P.pos.z, -o.dx, 0, -o.dz, Math.min(3.2, al))) return;      // in the lee of something solid
  const k = clamp((o.t - WARN) / 0.2, 0, 1) * (1 - 0.72 * Math.min(1, low)); P.vel.x += o.dx * 90 * k * dt; P.vel.z += o.dz * 90 * k * dt; ail('突風', 0.3); g.camShake?.(0.10 * k);
  if (!o.hit && k > 0.5) { const w = g.phys.raycast(P.pos.x, P.pos.y + 0.9, P.pos.z, o.dx, 0, o.dz, 0.62); if (w && o.t > WARN + 0.25) { o.hit = true; wearDown(P, 'thorax', 14); wearDown(P, 'stomach', 8); ail('打撲', 1.2); slow(0.35, 0.9); g.camShake?.(0.45); g.audio.sfx('impact_armor', { pos: P.pos.clone(), volume: 0.8 }); } }
}

// ---------------------------------------------------------------- the balloons
const RAD = 0.31, SKIN = [0x9c9684, 0x948d7a, 0xa29c8b], HOMES = [[-0.34, 0.86, -0.10], [0.36, 0.98, -0.16], [0.02, 1.34, 0.02]];
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), UPV = new THREE.Vector3(0, 1, 0);
function balloon(g, b, i) {
  const skin = [[0, RAD * 1.02], [0.10, RAD * 0.98], [0.20, RAD * 0.80], [0.28, RAD * 0.42], [0.31, 0], [0.285, -RAD * 0.42], [0.215, -RAD * 0.82], [0.12, -RAD * 1.12], [0.045, -RAD * 1.30], [0.030, -RAD * 1.38], [0.042, -RAD * 1.46], [0, -RAD * 1.46]].reverse(), L = [piece(S3.lathe(skin, 30), SKIN[i], 's'), piece(new THREE.CylinderGeometry(0.3065, 0.3125, 0.075, 30, 1, true), i === 1 ? 0xb5361f : 0x2f6f9a, 's', 0, -0.055, 0)];
  const G = build(L), S = build([piece(S3.box(0.15, 0.17, 0.12, 0.02), 0xa19f97, 's'), piece(S3.box(0.154, 0.035, 0.124, 0.006), 0xb5361f, 's', 0, 0.02, 0), piece(S3.cyl(0.005, 0.005, 0.16, 6), 0x2a2c2e, 'm', 0.045, -0.15, 0), piece(S3.sph(0.014), 0xff3a20, 'g', 0, -0.09, 0.05)]), h = halo(0xff4a28, 0.5, 0), c = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 5, 1, true).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x3a3c3c, roughness: 0.9 })); S.add(h); h.position.y = -0.09; c.frustumCulled = false; g.scene.add(G, S, c);
  const o = { g, b, i, G, S, c, h, p: b.pos.clone(), st: 'home', t: rand(0, 6), fill: 1, rim: null, tag: null }; o.p.y += 2.6; o.tag = mark({ x: 0, y: -99, z: 0, r: RAD + 0.05, hit: (am, by) => pop(o, by) }); BALL.push(o); return o;
}
function pop(o, by) {
  const g = o.g; if (o.st === 'off' || o.st === 'fall') return; g.audio.sfx('nw_pop', { pos: o.p.clone(), volume: 1 }); for (let i = 0; i < 12; i++) g.effects.puffs.emit({ kind: DOT, x: o.p.x + rand(-0.2, 0.2), y: o.p.y + rand(-0.2, 0.2), z: o.p.z + rand(-0.2, 0.2), vx: rand(-3, 3), vy: rand(-1, 3), vz: rand(-3, 3), drag: 3, grav: 4, life: rand(0.5, 1), s0: rand(0.015, 0.04), s1: 0.015, r: 0.66, g: 0.62, b: 0.54, a: 1 });
  const out = o.st === 'go' || o.st === 'arm'; if (by === g.player) { g.hud.hitMarker?.(true, null); if (!toldP) { toldP = true; g.hud.toast?.('観測気球を割った — ふくらむまで、そこからは落ちてこない', 'good'); } } if (o.b.alive && by === g.player) o.b.ctl?.squad?.bark('burst');
  o.G.visible = false; if (out) { o.by = by; if (o.rim) { dropRing(o.rim); o.rim = null; } o.st = 'fall'; o.vy = 0; } else { o.st = 'off'; } o.t = 0;
}
function bang(g, o) {
  const p = o.sp, P = g.player, own = o.by === P; g.audio.sfx('nw_bang', { pos: p.clone(), volume: 1 }); for (let i = 0; i < 16; i++) g.effects.spark(p, { x: rand(-1, 1), y: rand(0.1, 1.2), z: rand(-1, 1) }, rand(3, 9), { k: 0.9 }); for (let i = 0; i < 14; i++) { const a = rand(0, 6.28), v = rand(1.5, 5); g.effects.puffs.emit({ kind: PUFF, f0: pick([WISPY, RAGGED]), f1: rand(0, 16), rot: rand(0, 6.28), x: p.x, y: p.y + 0.15, z: p.z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rand(0.3, 1.8), drag: 3.5, life: rand(0.8, 1.6), s0: 0.2, s1: rand(0.8, 1.4), a: 0.42, r: 0.34, g: 0.33, b: 0.31, soft: 0.25, near: 0.6 }); }
  if (P && !P.dead && o.b.hostileTo(P) && Math.abs(P.pos.y - p.y) < 2.2) { const d = hdist(P.pos, p); if (d < 2.9 && g.phys.los(p.x, p.y + 0.5, p.z, P.pos.x, P.pos.y + 0.8, P.pos.z)) { const k = d < 1.3 ? 1 : 1 - (d - 1.3) / 2.4; wearDown(P, 'thorax', 24 * k); wearDown(P, 'legL', 12 * k); wearDown(P, 'legR', 12 * k); slow(0.4, 0.9); ail('衝撃', 1); g.camShake?.(0.5 * k); } else if (d < 12) g.camShake?.(0.12); }
  if (own) for (const e of [...g.bots.bots]) if (e.alive && e.hostileTo(P) && hdist(e.pos, p) < 2.9 && Math.abs(e.pos.y - p.y) < 2) e.hurt('thorax', { dmg: 38 }, p, P);
}
function stepBalloon(g, o, dt) {
  const b = o.b, c = b.ctl || {}; o.t += dt; const s = Math.sin(b.yaw), k = Math.cos(b.yaw), dn = b.crouch ? 0.42 : 0, top = _a.set(b.pos.x - s * 0.34, b.pos.y + 1.98 - dn, b.pos.z - k * 0.34);
  if (!b.alive && (o.st === 'home' || o.st === 'off')) { if (o.st === 'home') { o.st = 'loose'; o.t = 0; } else { o.S.visible = o.c.visible = false; o.tag.y = -99; return; } }
  let hang = 0.34;
  if (o.st === 'home') { const H = HOMES[o.i], w = g.time * 1.3 + o.i * 2.1, q = c.race || 0, x = H[0] + 0.05 * Math.sin(w), z = H[2] + 0.05 * Math.cos(w * 0.8) - 0.25 * q; _b.set(top.x + k * x + s * z, top.y + H[1] * (1 - 0.12 * q) + 0.03 * Math.sin(w * 1.4), top.z - s * x + k * z); const up = g.phys.raycast(b.pos.x, b.pos.y + 1.2, b.pos.z, 0, 1, 0, 3.4); if (up) _b.y = Math.min(_b.y, b.pos.y + 1.2 + up.t - RAD - 0.05); const r = 7; o.p.x = damp(o.p.x, _b.x, r, dt); o.p.y = damp(o.p.y, _b.y, r, dt); o.p.z = damp(o.p.z, _b.z, r, dt); o.fill = damp(o.fill, 1, 1.6, dt); hang = 0; }
  else if (o.st === 'go') { const T = o.T, y = o.to + 0.10 * Math.sin(o.t * 2), d = hdist(T.pos, o.p), v = Math.min(5.2, d * 1.6 + 0.4); if (d > 0.1 && o.t > 0.5) { o.p.x += ((T.pos.x - o.p.x) / d) * v * dt; o.p.z += ((T.pos.z - o.p.z) / d) * v * dt; } o.p.y = damp(o.p.y, y, 1.9, dt); hang = clamp(o.t, 0, 1) * 0.55 + 0.34; if ((d < 0.7 && o.t > 1.6) || o.t > 7 || T.alive === false || T.dead) { const gy = g.phys.groundAt(o.p.x, o.p.z, 0.1, T.pos.y + 1); o.st = 'arm'; o.t = 0; o.rim = ring(g, o.p.x, gy, o.p.z, 2.9, 0xff5a30, 1.15); g.audio.sfx('nw_let', { pos: o.p.clone(), volume: 0.8, pitch: 1.5 }); } }
  else if (o.st === 'arm') { hang = 0.89; o.p.y += 0.02 * Math.sin(o.t * 30) * dt; if (o.t > 0.75) { o.st = 'fall'; o.by = null; o.vy = 0; o.t = 0; o.rim = null; } }
  else if (o.st === 'loose') { o.p.y += Math.min(3, o.t * 2.2) * dt; o.p.x += g.effects.puffs.wind.x * dt * 2; if (o.t > 14) { o.G.visible = o.S.visible = o.c.visible = false; o.tag.y = -99; o.st = 'gone'; } }
  else if (o.st === 'gone') return;
  const fall = o.st === 'fall', out = o.st === 'go' || o.st === 'arm';
  if (fall) { o.c.visible = false; if (o.G.visible) { o.p.y += 3.4 * dt; o.p.x += dt; } o.vy -= 11 * dt; o.sp.y += o.vy * dt; const gy = g.phys.groundAt(o.sp.x, o.sp.z, 0.05, o.sp.y - o.vy * dt + 0.1); o.S.position.copy(o.sp); o.S.rotation.x += dt * 2; if (o.sp.y <= gy + 0.1) { o.sp.y = gy + 0.1; bang(g, o); o.st = 'off'; o.t = 0; o.S.visible = false; } o.G.position.copy(o.p); o.tag.y = -99; return; }
  if (o.st === 'off') { if (o.G.visible) { o.p.y += 3.8 * dt; o.p.x += dt; o.G.position.copy(o.p); if (o.t > 3.5) o.G.visible = false; } o.S.visible = o.c.visible = false; o.tag.y = -99; if (o.t > (c.angry ? 8 : 11)) { o.st = 'home'; o.t = 0; o.fill = 0.08; o.p.copy(top); o.G.visible = o.S.visible = o.c.visible = true; o.S.rotation.set(0, 0, 0); } return; }
  const e = Math.max(0.06, o.fill); o.G.position.copy(o.p); o.G.scale.setScalar(e); o.G.rotation.set(0.07 * Math.sin(o.t * 1.1 + o.i), o.t * 0.25, 0.07 * Math.cos(o.t * 0.9)); o.S.visible = o.c.visible = true;
  (o.sp ||= new THREE.Vector3()).set(o.p.x + 0.05 * Math.sin(o.t * 2.1) * (out ? 1 : 0.2), o.p.y - RAD * 1.46 * e - 0.10 - hang, o.p.z + 0.05 * Math.cos(o.t * 1.7) * (out ? 1 : 0.2)); o.S.position.copy(o.sp); o.h.material.opacity = out ? (Math.sin(o.t * (o.st === 'arm' ? 40 : 9)) > 0 ? 0.9 : 0.1) : 0;
  const from = o.st === 'home' ? top : o.sp; _b.set(o.p.x, o.p.y - RAD * 1.44 * e, o.p.z); _d.subVectors(_b, from); const l = _d.length() || 0.01; o.c.position.copy(from); o.c.scale.set(1, l, 1); o.c.quaternion.setFromUnitVectors(UPV, _d.divideScalar(l)); o.tag.x = o.p.x; o.tag.y = o.p.y; o.tag.z = o.p.z;
}
function release(g, b, T) {
  const o = BALL.filter((q) => q.b === b && q.st === 'home' && q.fill > 0.9)[0]; if (!o) return false; const r = g.phys.raycast(T.pos.x, T.pos.y + 1, T.pos.z, 0, 1, 0, 7), h = r ? r.t + 1 : 9, me = g.phys.raycast(b.pos.x, b.pos.y + 1.2, b.pos.z, 0, 1, 0, 5); if (h < 6.8 || me) return false;
  o.st = 'go'; o.t = 0; o.T = T; o.to = T.pos.y + 5.9; g.audio.sfx('nw_let', { pos: o.p.clone(), volume: 1 }); if (T === g.player && !told[1]) { told[1] = true; g.hud.toast?.('観測気球が頭上へ来る — 落とす前に撃て', 'warn'); } return true;
}

// ---------------------------------------------------------------- how he fights
AI.weather = function aiWeather(c, b, dt) {
  const S = c.squad, g = b.game; c.windCd = (c.windCd ?? rand(2, 3)) - dt; c.ballCd = (c.ballCd ?? rand(4.5, 6)) - dt; if (!c.angry && b.health.total < b.health.max * 0.45) { c.angry = true; c.windCd = Math.min(c.windCd, 0.5); S.bark('angry', true); }
  const mine = LANES.filter((o) => o.b === b); c.race = damp(c.race || 0, mine.length ? 1 : 0, 3, dt); if (c.call > 0) { c.call -= dt; b.moveDir = null; b.reactT = Math.max(b.reactT, 0.12); return b.lastSeen || undefined; }
  if (!COMBAT.has(b.state) || !b.lastSeen || !b.target || b.target.alive === false || g.time - b.lastSeenT > 9) return undefined; const T = b.target, d = hdist(T.pos, b.pos);
  if (c.second && (c.second.t -= dt) <= 0) { const o = gust(g, b, T, c.second.avoid); c.second = null; if (o) S.bark('gust'); }
  if (c.windCd <= 0 && d > 5 && d < 42) { const o = gust(g, b, T); if (o) { c.windCd = c.angry ? rand(6.5, 8.5) : rand(8, 10.5); c.call = 0.9; b.v?.play('throw', 1.1); S.bark('gust', true); S.orderFlank(b.lastSeen, 1); if (c.angry) c.second = { t: 1.5, avoid: { dx: o.dx, dz: o.dz } }; } else { c.windCd = 2; c.ballCd = Math.min(c.ballCd, 0.4); } }
  if (c.ballCd <= 0 && d > 6 && d < 36) { if (release(g, b, T)) { c.ballCd = c.angry ? rand(3.5, 5) : rand(6.5, 9); S.bark('send', true); } else c.ballCd = 2; } return undefined;
};

// ---------------------------------------------------------------- what he carries: the mast with its louvred box, and the cups that turn
function mast() {
  const z = -0.33, W = 0x9f9c90, L = [piece(S3.box(0.30, 0.44, 0.05, 0.015), 0x2c3338, 's', 0, 1.28, -0.20), piece(S3.box(0.30, 0.30, 0.20, 0.012), W, 's', 0, 1.20, z), piece(S3.box(0.35, 0.022, 0.25, 0.006), W, 's', 0, 1.37, z, -0.10), piece(S3.cyl(0.013, 0.015, 0.90, 12), 0x9a9f9f, 'm', 0, 1.72, z), piece(S3.cyl(0.026, 0.026, 0.05, 14), 0x3a3f42, 's', 0, 1.99, z), piece(S3.tor(0.030, 0.006).rotateX(Math.PI / 2), 0xb5361f, 's', 0, 1.97, z)];
  for (let i = 0; i < 7; i++) for (const s of [1, -1]) L.push(piece(S3.box(0.012, 0.030, 0.17, 0.003), 0x85827a, 's', 0.152 * s, 1.085 + i * 0.038, z, 0, 0, 0.55 * s)); for (let i = 0; i < 7; i++) L.push(piece(S3.box(0.26, 0.030, 0.012, 0.003), 0x85827a, 's', 0, 1.085 + i * 0.038, z - 0.101, 0.55)); for (const s of [1, -1]) L.push(piece(S3.tube([[0.10 * s, 1.36, z], [0.05 * s, 1.60, z], [0, 1.80, z]], 0.006, 14), 0x6a7074, 'm'), piece(S3.cyl(0.018, 0.018, 0.34, 12), s > 0 ? 0xb5361f : 0x2f6f9a, 's', 0.20 * s, 1.16, -0.24)); return L;
}
function cups() { const L = [piece(S3.cyl(0.018, 0.022, 0.06, 14), 0x2a2e30, 's')]; for (let i = 0; i < 3; i++) { const a = i * 2.094, x = Math.sin(a), z = Math.cos(a); L.push(piece(S3.cyl(0.006, 0.006, 0.20, 8), 0x9a9f9f, 'm', x * 0.10, 0, z * 0.10, Math.PI / 2, a, 0, 0), piece(new THREE.SphereGeometry(0.056, 18, 10, 0, 6.2832, 0, 1.5708).rotateX(Math.PI / 2), 0xb5361f, 's', x * 0.215, 0, z * 0.215, 0, a + 1.5708, 0), piece(new THREE.CircleGeometry(0.055, 18), 0x3a1510, 's', x * 0.215, 0, z * 0.215, 0, a - 1.5708, 0)); } return L; }
let SPIN = [];
kitAdd({
  update(g, dt, dir) {
    for (const S of dir.squads) if (S.def.id === 'nwk' && !S.boss._gear && S.boss.v?.rig) { const b = S.boss; b._gear = true; wearProp(b, B.spine2, mast(), { pack: { x: 0.16, y0: 1.04, y1: 1.40, z: -0.44 } }); const G = build(cups()); g.scene.add(G); SPIN.push({ b, G, a: 0 }); for (let i = 0; i < 3; i++) balloon(g, b, i); }
    for (const q of SPIN) { const b = q.b; q.a += dt * (b.alive ? 2.4 + 22 * (b.ctl?.race || 0) : 0.3); const w = b.v?.world?.(B.spine2); if (!b.alive) { q.G.visible = false; continue; } const s = Math.sin(b.yaw), k = Math.cos(b.yaw); q.G.position.set((w ? w.x : b.pos.x) - s * 0.36, (w ? w.y + 0.86 : b.pos.y + 2.16), (w ? w.z : b.pos.z) - k * 0.36); q.G.rotation.y = q.a; }
    for (const o of BALL) stepBalloon(g, o, dt); for (const o of [...LANES]) stepLane(g, o, dt);
  },
  reset() { for (const o of [...LANES]) endLane(o); for (const o of BALL) { unmark(o.tag); free(o.G); o.h.material.dispose(); free(o.S); o.c.parent?.remove(o.c); o.c.geometry.dispose(); o.c.material.dispose(); } for (const q of SPIN) free(q.G); BALL = []; SPIN = []; told = [false, false]; toldP = false; },
});

// ---------------------------------------------------------------- the squad
BOSSES.nwk = {
  id: 'nwk', map: 'launch', kind: 'b_nowaki', escortKind: 'e_nowaki', escorts: [2, 3], chance: 0.3, ai: 'weather', look: 'weather', voice: 0.92,
  title: '打ち上げを止めた気象班長', en: 'THE WEATHER OFFICER', area: 'アンテナ丘のふもと', music: 1.02, leash: 32,
  spots: [{ x: -100, z: -84 }, { x: -28, z: -86 }, { x: 24, z: 83 }],      // アンテナ丘のふもと · 火薬庫の前庭 · 報道席の前
  onDeath(c) { c.second = null; c.call = 0; for (const o of [...LANES]) if (o.b === c.squad?.boss) endLane(o); },
  lines: {
    engage: ['風速、十二。……お前のいる場所だけ、二十だ。', '天気が悪いから中止にした。今日も、同じだ。', '予報を教えてやる。このあと、荒れる。'],
    gust: ['北から来るぞ。立っていられるか。', '風を読め。読めなければ、飛ばされろ。', '突風警報。'],
    send: ['観測、開始。', '一つ上げる。……頭の上だ。', '気球は正直だ。風下に、お前がいる。'],
    burst: ['観測器が……！', '気球を撃つな。高いんだ。'],
    angry: ['二方向だ。……どちらの風に殺されたい。', '嵐の目は私だ。外は、荒れるぞ。'],
    hurt: ['気圧が下がったな。', 'まだ、飛べない風じゃない。'],
    loss: ['観測員、欠測一名。', '記録しておけ。……書く者がいないか。'],
  },
};
LOOT.nwk = ({ put }) => {
  put('l_nowaki'); put('a_556ap', { count: Math.round(rand(50, 80)) }); put('cash', { count: Math.round(rand(50000, 100000)) }); put('m_surg'); put(pick(['l_watch', 'l_chain', 'l_whiskey'])); if (Math.random() < 0.3) put('kc_ln_dir'); if (Math.random() < 0.07) put('kc_ln_bunker');
};
