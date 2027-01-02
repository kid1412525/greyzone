// ============================================================
// GREYZONE — 発射管制長「零時」 (天ノ岬射場・発射管制棟の外): he counted rockets off this headland. One count never reached nought; he still carries it.
// Fighting style: the ground is numbered, and it goes up in that order.
//  • 秒読み — he throws three small relays. Each one stands up, shows its number on four sides and draws a circle with the same number on the
//    ground. 1, 2, 3: one after the other they go off. A circle that is done says 済 and stays safe: step out of the next one, into the last one.
//  • 中継機 — a round into the lantern of a relay puts it out: its circle never goes off.
//  • 空中線 — the ring above his head sends the count. Two rounds into it while a count runs: everything stands still for three seconds, he too.
//  • Badly hurt he throws five, and holds the count once himself, half way.
// Nothing here kills by itself (wearDown); numbers, not colours, say what comes next.
// Debug: game.bosses.spawnSquad('rej') on 天ノ岬射場.
// ============================================================
import * as THREE from 'three';
import { KINDS } from './bots.js';
import { BOSSES, AI, LOOT, BOSS_BAG, COMBAT } from './bosses.js';
import { BOSS_KINDS } from './goals.js';
import { registerSfx } from './audio.js';
import { rand, pick, clamp, damp, canvasTexture } from './utils.js';
import { kitAdd, BONE as B, S3, piece, build, free, halo, wearProp, slow, ail, wearDown, hdist, mark, unmark, lobVel } from './boss-kit.js';

Object.assign(KINDS, {
  b_reiji: {
    name: '発射管制長「零時」', faction: 'scav', hp: 2.2, aim: 0.022, react: [0.22, 0.42], view: 62, color: 0x1c2644, pants: 0x1a2032, head: 0x8a6650,
    weapons: [['w_mk20', 1]], armor: [['ar_elite', 1]], helmet: [['hm_heavy', 1]], ammo: 'a_762ap',
    hat: 'helmet', burst: [2, 4], courage: 0.95, boss: true,
  },
  e_reiji: {
    name: '零時の管制員', faction: 'scav', hp: 1.2, aim: 0.030, react: [0.25, 0.5], view: 58, color: 0x2a3454, pants: 0x242a3a, head: 0x8a6c55,
    weapons: [['w_kr556', 3], ['w_g36c', 2], ['w_vk5', 1]], armor: [['ar_plate', 2], ['ar_heavy', 1]], helmet: [['hm_ball', 2], ['hm_heavy', 1]],
    hat: 'helmet', burst: [3, 6], courage: 0.9,
  },
});
BOSS_KINDS.b_reiji = '零時';
BOSS_BAG.rej = 'bp_reiji';

// Recordings of these names: audio-defs.js. What is here sounds only until they are loaded.
registerSfx('rj_tick', { prio: 3, reverb: 0.15, gain: 0.35, vary: 0, ref: 9, fn(v, t, p) { v.tone(t, { type: 'sine', f: 880 * p, a: 0.003, d: 0.08, g: 0.2 }); } });
registerSfx('rj_land', { prio: 3, reverb: 0.15, gain: 0.45, vary: 0.05, ref: 7, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 900 * p, q: 1.2, a: 0.001, d: 0.09, g: 0.4 }); } });
registerSfx('rj_hold', { prio: 4, reverb: 0.2, gain: 0.45, vary: 0, ref: 12, fn(v, t, p) { v.tone(t, { type: 'sine', f: 520 * p, f2: 360, a: 0.01, hold: 0.15, d: 0.3, g: 0.2 }); } });
registerSfx('rj_boom', { prio: 6, reverb: 0.3, gain: 0.7, vary: 0.04, ref: 14, fn(v, t, p) { v.tone(t, { type: 'sine', f: 88 * p, f2: 36, a: 0.002, d: 0.45, g: 0.5 }); v.nb(t, { type: 'lowpass', f: 1200, f2: 180, sweep: 0.4, a: 0.002, d: 0.5, g: 0.5 }); } });

const V3 = THREE.Vector3, _a = new V3();
const RAD = 3.3;                       // of a circle
const FIRST = 3.4, GAP = 1.45;         // seconds from the throw to number 1, and from one number to the next
const HOLD = 2.2, JAM = 3.0;           // he stops the count himself · the ring was hit
const WIND = 0.95, TALL = 0.86;        // he lifts the arm · height of a standing relay
const AMBER = new THREE.Color(1.0, 0.62, 0.16), RED = new THREE.Color(1.0, 0.16, 0.09), PALE = new THREE.Color(0.55, 0.78, 1.0), GREEN = new THREE.Color(0.42, 0.86, 0.50);
let CASTS = [], told = { rule: false, hold: false, jam: false, out: false };

// ---------------------------------------------------------------- numbers
const TEX = new Map();
/** White sign on black: the shader and the lantern give it its colour. */
function sign(s) {
  if (!TEX.has(s)) TEX.set(s, canvasTexture(256, (c, w) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, w); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 ${s === '済' ? 190 : 232}px "Helvetica Neue", "Hiragino Sans", "Noto Sans JP", Arial, sans-serif`; c.fillText(s, w / 2, w * 0.53); }));
  return TEX.get(s);
}

// ---------------------------------------------------------------- a circle on the ground, laid over its slopes
const circleMat = (tex) => new THREE.ShaderMaterial({
  uniforms: { tN: { value: tex }, uC: { value: AMBER.clone() }, uK: { value: 0 }, uF: { value: 0 }, uNext: { value: 0 } },
  transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tN; uniform vec3 uC; uniform float uK, uF, uNext; varying vec2 vU; void main() {
    float r = length(vU), w = mix(0.022, 0.050, uNext), a = atan(vU.y, vU.x), dash = mix(smoothstep(0.30, 0.38, fract(a * 3.8197)), 1.0, uNext);
    float rim = smoothstep(1.0 - w * 1.4, 1.0 - w, r) * smoothstep(1.0, 0.994, r) * dash, fill = (1.0 - smoothstep(uF - 0.012, uF, r)) * 0.24, lead = smoothstep(uF - 0.05, uF - 0.008, r) * (1.0 - smoothstep(uF - 0.008, uF, r)) * 0.5 * step(0.01, uF);
    vec2 q = vU / 1.02 + 0.5; float n = (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) ? texture2D(tN, q).r : 0.0;
    float k = max(max(rim * 0.95, n * mix(0.66, 0.95, uNext)), max(fill, lead) + 0.05 * step(r, 0.99)) * uK; gl_FragColor = vec4(uC, k);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });
/** dir: the way the number is read (from the player towards the circle). */
function circle(g, x, y, z, tex, dir) {
  const RR = [0, 0.22, 0.45, 0.68, 0.88, 1], N = 44, P = [], U = [], I = [], s = Math.sin(dir), k = Math.cos(dir);
  for (const r of RR) for (let i = 0; i <= N; i++) { const a = (i / N) * 6.28319, lx = Math.cos(a) * r, lz = Math.sin(a) * r, X = x + lx * RAD, Z = z + lz * RAD, q = g.phys.groundAt(X, Z, 0.05, y + 0.6); P.push(X, (Math.abs(q - y) < 0.7 ? q : y) + 0.045, Z); U.push(-lx * k + lz * s, lx * s + lz * k); }
  for (let j = 0; j < RR.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I); const m = new THREE.Mesh(G, circleMat(tex)); m.frustumCulled = false; m.renderOrder = 4; g.scene.add(m); return m;
}

// ---------------------------------------------------------------- a relay: drum on three feet, a mast that runs out, a lantern with its number on four sides
function relay(n) {
  const G = new THREE.Group(), L = [piece(S3.cyl(0.085, 0.115, 0.085, 20), 0x232b45, 's', 0, 0.085, 0), piece(S3.tor(0.100, 0.010).rotateX(Math.PI / 2), 0x9aa0a4, 'm', 0, 0.125, 0), piece(S3.cyl(0.030, 0.034, 0.05, 14), 0x9aa0a4, 'm', 0, 0.150, 0)];
  for (let i = 0; i < 3; i++) { const a = i * 2.0944; L.push(piece(S3.tube([[Math.sin(a) * 0.08, 0.085, Math.cos(a) * 0.08], [Math.sin(a) * 0.17, 0.070, Math.cos(a) * 0.17], [Math.sin(a) * 0.205, 0.012, Math.cos(a) * 0.205]], 0.011, 10), 0x8d9296, 'm'), piece(S3.cyl(0.026, 0.028, 0.014, 12), 0x17191d, 's', Math.sin(a) * 0.205, 0.008, Math.cos(a) * 0.205)); }
  const base = build(L), mast = build([piece(S3.cyl(0.0085, 0.0110, 1, 10), 0xa9aeb0, 'm', 0, 0.5, 0)]), head = new THREE.Group(), frame = [];
  for (const y of [-0.155, 0.155]) frame.push(piece(S3.box(0.315, 0.022, 0.315, 0.006), 0x232b45, 's', 0, y, 0)); for (const x of [-1, 1]) for (const z of [-1, 1]) frame.push(piece(S3.box(0.020, 0.30, 0.020, 0.004), 0x232b45, 's', x * 0.147, 0, z * 0.147));
  frame.push(piece(S3.tor(0.075, 0.007), 0xa9aeb0, 'm', 0, 0.245, 0), piece(S3.cyl(0.010, 0.010, 0.03, 8), 0xa9aeb0, 'm', 0, 0.172, 0));      // the same ring as above his head, small
  const fm = new THREE.MeshBasicMaterial({ map: sign(String(n)), color: AMBER.clone() }), faces = new THREE.Group(), pg = new THREE.PlaneGeometry(0.272, 0.288); for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(pg, fm); f.rotation.y = i * Math.PI / 2; f.position.set(Math.sin(f.rotation.y) * 0.146, 0, Math.cos(f.rotation.y) * 0.146); faces.add(f); }
  const h = halo(0xffa040, 0.9, 0.35); head.add(build(frame), faces, h); G.add(base, mast, head); return { G, mast, head, fm, pg, h };
}
const stand = (q, up) => { const y = 0.19 + (TALL - 0.19) * up; q.R.mast.position.y = 0.15; q.R.mast.scale.y = Math.max(0.02, y - 0.30); q.R.head.position.y = y; q.R.head.scale.setScalar(0.55 + 0.45 * up); };
function dropRelay(q) { if (!q.R) return; unmark(q.tag); const R = q.R; q.R = null; R.fm.dispose(); R.h.material.dispose(); free(R.G); }
function dropCircle(q) { if (!q.m) return; q.m.parent?.remove(q.m); q.m.geometry.dispose(); q.m.material.dispose(); q.m = null; }

// ---------------------------------------------------------------- one count
/** Open ground round the player for n circles: 1 under his feet, the others close round it. null = no room here. */
function layout(g, b, T, from, n) {
  const nav = b.mgr.nav, p = T.pos, v = T.vel || { x: 0, z: 0 }, L = [], flat = (x, z, y) => { for (const [i, k] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (Math.abs(g.phys.groundAt(x + i * 1.6, z + k * 1.6, 0.05, y + 0.6) - y) > 0.45) return false; return true; };
  const add = (x, z) => {
    const k = nav.nearestWalkable(x, z, 1.5); if (k < 0) return false; const c = nav.center(k); if (Math.hypot(c.x - x, c.z - z) > 1.4 || L.some((q) => hdist(q, c) < RAD * 1.2)) return false; const y = g.phys.groundAt(c.x, c.z, 0.1, p.y + 1); if (Math.abs(y - p.y) > 1.3 || !flat(c.x, c.z, y)) return false;
    if (!g.phys.los(p.x, p.y + 1.0, p.z, c.x, y + 0.9, c.z)) return false; const V = lobVel(g, from, { x: c.x, y: y + 0.12, z: c.z }, [0.62, 0.8, 1.0, 1.15], 20); if (!V) return false; L.push({ x: c.x, y, z: c.z, V }); return true;
  };
  const lx = clamp((v.x || 0) * 0.5, -1.6, 1.6), lz = clamp((v.z || 0) * 0.5, -1.6, 1.6); if (!add(p.x + lx, p.z + lz) && !add(p.x, p.z)) return null;
  const O = L[0], a0 = Math.hypot(v.x || 0, v.z || 0) > 1 ? Math.atan2(v.x, v.z) : rand(0, 6.28), step = n > 3 ? 1.5708 : 2.0944; let slots = []; for (let i = 0; i < Math.round(6.2832 / step); i++) slots.push(a0 + i * step);
  if (n > 3 && Math.random() < 0.5) slots = slots.map((_, i) => slots[(slots.length - i) % slots.length]);      // round one way or the other
  for (const a of slots) { if (L.length >= n) break; for (const d of [0, 0.35, -0.35, 0.7, -0.7]) if (add(O.x + Math.sin(a + d) * RAD * 1.5, O.z + Math.cos(a + d) * RAD * 1.5)) break; }
  return L.length >= 2 ? L : null;
}
const hand = (b, o) => { const s = Math.sin(b.yaw), k = Math.cos(b.yaw); return o.set(b.pos.x + k * 0.25 + s * 0.35, b.pos.y + (b.crouch ? 1.25 : 1.72), b.pos.z - s * 0.25 + k * 0.35); };
function start(g, b, c, T) {
  const from = hand(b, new V3()), n = c.angry ? 5 : 3, L = layout(g, b, T, from, n); if (!L) return null;
  const o = { g, b, t: 0, next: 0, hold: 0, jam: false, held: !c.angry, stopAt: L.length >> 1, tick: 9, over: 0, list: [] };
  L.forEach((s, i) => {
    const R = relay(i + 1), q = { ...s, n: i + 1, at: FIRST + GAP * i, R, from: from.clone(), v: s.V.v, T: s.V.T, wait: i * 0.10, st: 'fly', up: 0, a: 0, m: circle(g, s.x, s.y, s.z, sign(String(i + 1)), Math.atan2(s.x - T.pos.x, s.z - T.pos.z) || b.yaw), tag: null, yaw: Math.atan2(T.pos.x - s.x, T.pos.z - s.z) };
    if (hdist(s, T.pos) < 0.8) { const a = Math.atan2(s.x - b.pos.x, s.z - b.pos.z); dropCircle(q); q.m = circle(g, s.x, s.y, s.z, sign(String(i + 1)), a); q.yaw = a + Math.PI; }
    q.tag = mark({ x: s.x, y: -99, z: s.z, r: 0.25, hit: (am, by) => { if (by === g.player) putOut(o, q); } }); R.G.position.copy(from); R.G.rotation.y = q.yaw; stand(q, 0); g.scene.add(R.G); o.list.push(q);
  });
  CASTS.push(o); return o;
}
/** A relay that was shot: its number never comes up. */
function putOut(o, q) {
  if (q.st !== 'fly' && q.st !== 'up') return; const g = o.g, at = new V3(q.x, q.y + TALL, q.z); q.st = 'out'; q.a = 0; q.m.material.uniforms.tN.value = sign('済'); g.hud.hitMarker?.(true, null); g.audio.sfx('impact_metal', { pos: at, volume: 0.9 });
  for (let i = 0; i < 12; i++) g.effects.spark(at, { x: rand(-1, 1), y: rand(0, 1), z: rand(-1, 1) }, rand(2, 6), { k: 0.8 }); dropRelay(q);
  if (o.b.alive) o.b.ctl?.squad?.bark('out', true); if (!told.out) { told.out = true; g.hud.toast?.(`中継機 ${q.n} を壊した — その円は爆発しない`, 'good'); }
}
function blow(o, q) {
  const g = o.g, P = g.player, at = new V3(q.x, q.y + 0.25, q.z); q.st = 'done'; q.a = 0; q.m.material.uniforms.tN.value = sign('済'); dropRelay(q); g.effects.explosion(at, 0.6); g.audio.sfx('rj_boom', { pos: at, volume: 1 });
  if (!P || P.dead || !o.b.hostileTo(P) || Math.abs(P.pos.y - q.y) > 2.2) return; const d = hdist(P.pos, q);
  if (d < RAD && g.phys.los(q.x, q.y + 0.9, q.z, P.pos.x, P.pos.y + 0.9, P.pos.z)) { const k = d < 1.5 ? 1 : 1 - (d - 1.5) / 3.6; wearDown(P, 'thorax', 22 * k); wearDown(P, 'stomach', 10 * k); wearDown(P, 'legL', 14 * k); wearDown(P, 'legR', 14 * k); slow(0.3, 0.7); ail('衝撃', 1); g.camShake?.(0.6 * k); g.audio.sfx('hit_player', { volume: 0.6 }); } else if (d < 15) g.camShake?.(0.14);
}
/** Everything that has not gone off goes dark (he is dead, or the raid is over). */
function callOff(o) { for (const q of o.list) if (q.st === 'fly' || q.st === 'up') { q.st = 'off'; q.a = 0; dropRelay(q); } }
function endCast(o) { for (const q of o.list) { dropRelay(q); dropCircle(q); } const i = CASTS.indexOf(o); if (i >= 0) CASTS.splice(i, 1); const c = o.b.ctl; if (c?.count === o) c.count = null; }
/** The ring above his head was hit twice while a count runs. */
function jam(o) {
  const g = o.g, b = o.b, c = b.ctl; o.jam = true; o.hold = JAM; c.stun = 1.3; c.squad.bark('jam', true); g.audio.sfx('rj_hold', { pos: b.pos.clone().setY(b.pos.y + 2), volume: 1, pitch: 0.8 }); if (!told.jam) { told.jam = true; g.hud.toast?.('空中線に命中 — 秒読みが3秒止まった', 'good'); }
}
function stepCast(g, o, dt) {
  const b = o.b; if (!b.alive && !o.over) callOff(o);
  for (const q of o.list) {      // the throw: the arc that lobVel has found free
    if (q.st !== 'fly') continue; q.wait -= dt; if (q.wait > 0) continue; const t = Math.min(q.T, -q.wait), G = q.R.G; G.position.set(q.from.x + q.v.x * t, q.from.y + q.v.y * t - 4.9 * t * t, q.from.z + q.v.z * t); G.rotation.x = (1 - t / q.T) * 9;
    if (t >= q.T) { q.st = 'up'; G.position.set(q.x, q.y, q.z); G.rotation.x = 0; g.audio.sfx('rj_land', { pos: new V3(q.x, q.y + 0.1, q.z), volume: 1 }); }
  }
  const live = o.list.filter((q) => q.st === 'fly' || q.st === 'up'); let N = live[0];
  if (N) {
    if (o.hold > 0) { o.hold -= dt; if (o.hold <= 0) o.tick = 9; } else {
      if (!o.held && N.n > o.stopAt && o.list.some((q) => q.st === 'done')) { o.held = true; o.hold = HOLD; b.ctl?.squad?.bark('hold', true); g.audio.sfx('rj_hold', { pos: new V3(N.x, N.y + 1, N.z), volume: 1 }); if (!told.hold) { told.hold = true; g.hud.toast?.('秒読みが止まった — すぐに再開する。済んだ円へ', 'warn'); } }
      else { o.t += dt; const s = Math.ceil((N.at - o.t) / 0.72); if (s !== o.tick && s >= 0 && s <= 2) g.audio.sfx('rj_tick', { pos: new V3(N.x, N.y + 0.8, N.z), volume: 1, pitch: s === 0 ? 1.25 : 1 }); o.tick = s; if (o.t >= N.at) { blow(o, N); o.tick = 9; N = o.list.find((q) => q.st === 'fly' || q.st === 'up'); } }
    }
  } else if ((o.over += dt) > 1.6) { endCast(o); return; }
  const stop = o.hold > 0, blink = stop ? 0.45 + 0.55 * (Math.sin(o.hold * 9) > 0) : 1;
  for (const q of o.list) {
    const U = q.m?.material.uniforms, wait = q.st === 'fly' || q.st === 'up', nx = q === N; q.a += dt;
    if (q.R) { if (q.st === 'up') q.up = Math.min(1, q.up + dt / 0.22); stand(q, q.up); q.tag.y = q.st === 'up' ? q.y + q.R.head.position.y : -99; const C = stop ? PALE : nx ? RED : AMBER, f = (nx ? 1.5 + 0.5 * Math.sin(o.t * 14) : 1.0) * blink; q.R.fm.color.copy(C).multiplyScalar(f); q.R.h.material.color.copy(C); q.R.h.material.opacity = (nx ? 0.55 : 0.25) * blink; }
    if (!U) continue; const prev = o.list[o.list.indexOf(q) - 1], t0 = prev ? prev.at : 0;
    if (wait) { U.uC.value.copy(stop ? PALE : nx ? RED : AMBER); U.uNext.value = damp(U.uNext.value, nx ? 1 : 0, 14, dt); U.uF.value = nx ? clamp((o.t - t0) / (q.at - t0), 0, 1) : 0; U.uK.value = clamp(q.a / 0.2, 0, 1) * blink; }
    else if (q.st === 'off') { U.uK.value = damp(U.uK.value, 0, 8, dt); }
    else { U.uC.value.copy(GREEN); U.uNext.value = 0; U.uF.value = 0; U.uK.value = 0.85 * clamp(1 - o.over / 1.4, 0, 1); }
  }
}

// ---------------------------------------------------------------- the order, for whoever stands in the middle of it and sees no number under his own gun
let el = null;
function strip(g) {
  const P = g.player, o = CASTS.find((q) => q.b.alive && !q.over && P && !P.dead && q.b.hostileTo(P) && hdist(P.pos, q.list[0]) < 16); if (!o || g.state !== 'raid') { el?.remove(); el = null; return; }
  if (!el) { el = document.createElement('div'); el.className = 'h-count'; el.style.cssText = 'position:absolute;left:50%;top:27%;transform:translateX(-50%);display:flex;gap:6px;align-items:center;font:800 17px/1 "Helvetica Neue","Hiragino Sans","Noto Sans JP",sans-serif;color:#f2efe6;text-shadow:0 1px 3px #000;pointer-events:none;white-space:nowrap'; (document.getElementById('hud') || document.body).appendChild(el); }
  const N = o.list.find((q) => q.st === 'fly' || q.st === 'up'), at = o.list.find((q) => (q.st === 'fly' || q.st === 'up') && hdist(P.pos, q) < RAD && Math.abs(P.pos.y - q.y) < 2.2), box = (q) => { const nx = q === N, done = q.st !== 'fly' && q.st !== 'up'; return `<b style="display:inline-block;min-width:${nx ? 34 : 24}px;padding:${nx ? '7px 0' : '5px 0'};text-align:center;font-size:${nx ? 24 : 15}px;border:${nx ? 2 : 1}px ${done ? 'dashed' : 'solid'} ${done ? '#7fb98c' : nx ? '#ff5a3a' : '#c9a25a'};background:${nx ? 'rgba(150,26,12,.72)' : 'rgba(10,11,13,.6)'};color:${done ? '#a9d8b4' : '#fff'}">${done ? '済' : q.n}</b>`; };
  const say = o.hold > 0 ? '秒読み停止中' : at ? (at === N ? '次に爆発する円の中 — 出ろ' : `円 ${at.n} の中 — まだ爆発しない`) : '', h = `${o.list.map(box).join('')}${say ? `<span style="font-size:14px;margin-left:6px;padding:5px 8px;background:rgba(10,11,13,.6)">${say}</span>` : ''}`; if (el._v !== h) { el.innerHTML = h; el._v = h; }
}

// ---------------------------------------------------------------- how he fights
AI.countdown = function aiCountdown(c, b, dt) {
  const S = c.squad, g = b.game, P = g.player; if (!c.count) c.cd = (c.cd ?? rand(2.5, 4)) - dt; if (!c.angry && b.health.total < b.health.max * 0.45) { c.angry = true; c.cd = Math.min(c.cd, 0.6); S.bark('angry', true); }
  // the ring above his head moves with him
  c.ant ||= mark({ x: 0, y: -99, z: 0, r: 0.21, hit: (am, by) => { if (by !== P || !b.alive) return; const at = new V3(c.ant.x, c.ant.y, c.ant.z), o = c.count; g.audio.sfx('impact_metal', { pos: at, volume: 0.8 }); g.effects.spark(at, { x: rand(-1, 1), y: 1, z: rand(-1, 1) }, 4, { k: 0.8 }); if (!o || o.jam || o.over) return; c.dents = (c.dents || 0) + 1; g.hud.hitMarker?.(c.dents > 1, null); if (c.dents >= 2) { c.dents = 0; jam(o); } } });
  ringAt(b, _a); c.ant.x = _a.x; c.ant.y = _a.y + 0.14; c.ant.z = _a.z;
  if (c.stun > 0) { c.stun -= dt; b.moveDir = null; b.reactT = Math.max(b.reactT, 0.3); return b.lastSeen || undefined; }
  if (c.wind > 0) {
    c.wind -= dt; b.moveDir = null; b.reactT = Math.max(b.reactT, 0.3); if (c.wind <= 0.28 && !c.threw) { c.threw = true; b.v?.play('throw', 1.3); }
    if (c.wind <= 0) { c.threw = false; const T = c.aimT; c.aimT = null; if (T && T.alive !== false && !T.dead) { c.count = start(g, b, c, T); c.dents = 0; if (c.count) { c.cd = c.angry ? rand(6, 8) : rand(8.5, 11); S.orderFlank(b.lastSeen || T.pos, 1); if (!told.rule) { told.rule = true; g.hud.toast?.('番号順に爆発する — 次の番号から離れ、「済」の円へ移れ', 'warn'); } } else c.cd = 2.5; } } return c.aimT ? { x: c.aimT.pos.x, y: c.aimT.pos.y + 1.2, z: c.aimT.pos.z } : b.lastSeen || undefined;
  }
  if (c.count || !COMBAT.has(b.state) || !b.lastSeen || !b.target || b.target.alive === false || b.target !== P || g.time - b.lastSeenT > 7) return undefined; const d = hdist(P.pos, b.pos);
  if (c.cd <= 0 && d > 7.5 && d < 30 && Math.abs(P.pos.y - b.pos.y) < 4) { if (!layout(g, b, P, hand(b, new V3()), 3)) { c.cd = 1.6; return undefined; } c.wind = WIND; c.aimT = P; g.audio.sfx('rj_hold', { pos: b.pos.clone().setY(b.pos.y + 1.9), volume: 0.9, pitch: 1.25 }); S.bark('count', true); return b.lastSeen; }
  return undefined;
};

// ---------------------------------------------------------------- what he wears: a white pressure helmet with a dark window, a ring of twelve rods behind it (the hours; the one on top is red), a clock that stopped
const RY = 1.93, RZ = -0.265, RR = 0.325;
function ringAt(b, o) { const w = b.v?.world?.(B.spine2), s = Math.sin(b.yaw), k = Math.cos(b.yaw); return o.set((w ? w.x : b.pos.x) + s * (RZ + 0.02), w ? w.y + 0.62 : b.pos.y + RY, (w ? w.z : b.pos.z) + k * (RZ + 0.02)); }
function helm() {
  const W = 0xb7b8b2, N = 0x222b40, y = 1.668, z = 0.012, L = [piece(new THREE.SphereGeometry(0.176, 32, 22).scale(0.98, 1.06, 1.06), W, 's', 0, y, z)];
  L.push(piece(new THREE.SphereGeometry(0.1815, 30, 16, Math.PI / 2 - 1.02, 2.04, 0.98, 0.98).scale(0.98, 1.06, 1.06), 0x1d2c40, 'g', 0, y, z));
  for (const t of [0.965, 1.975]) { const r = 0.1835 * Math.sin(t), h = 0.1835 * Math.cos(t) * 1.06, q = []; for (let i = 0; i <= 14; i++) { const a = -1.05 + (i / 14) * 2.1; q.push([Math.sin(a) * r * 0.98, h, Math.cos(a) * r * 1.06]); } L.push(piece(S3.tube(q, 0.0065, 28), 0x2a2e34, 's', 0, y, z)); }
  for (const s of [-1, 1]) { const q = []; for (let i = 0; i <= 8; i++) { const t = 0.965 + (i / 8) * 1.01, r = 0.1835 * Math.sin(t); q.push([s * Math.sin(1.05) * r * 0.98, 0.1835 * Math.cos(t) * 1.06, Math.cos(1.05) * r * 1.06]); } L.push(piece(S3.tube(q, 0.0065, 16), 0x2a2e34, 's', 0, y, z), piece(S3.cyl(0.042, 0.046, 0.030, 22), N, 's', s * 0.176, y - 0.005, z - 0.004, 0, 0, Math.PI / 2), piece(S3.cyl(0.018, 0.018, 0.036, 14), 0x9aa0a4, 'm', s * 0.180, y - 0.005, z - 0.004, 0, 0, Math.PI / 2)); }
  L.push(piece(new THREE.TorusGeometry(0.182, 0.011, 8, 30, 2.35).rotateY(Math.PI / 2), N, 's', 0, y + 0.004, z, -0.62));      // a navy stripe over the crown
  for (const [r, dy, c, k] of [[0.158, -0.158, 0x8f9598, 'm'], [0.168, -0.180, N, 's'], [0.160, -0.200, 0x8f9598, 'm']]) L.push(piece(S3.tor(r, 0.012).rotateX(Math.PI / 2), c, k, 0, y + dy, z)); return L;
}
function pack() {
  const N = 0x222b40, St = 0x9aa0a4, D = 0x22262e, z = -0.245, L = [piece(S3.box(0.29, 0.38, 0.11, 0.030), D, 's', 0, 1.27, -0.150), piece(S3.box(0.33, 0.42, 0.14, 0.022), N, 's', 0, 1.26, z), piece(S3.box(0.35, 0.035, 0.155, 0.010), D, 's', 0, 1.475, z), piece(S3.box(0.35, 0.035, 0.155, 0.010), D, 's', 0, 1.045, z)];
  for (let i = 0; i < 3; i++) L.push(piece(S3.box(0.082, 0.020, 0.008, 0.003), i === 0 ? 0xb9b6a8 : D, 's', -0.085, 1.39 - i * 0.045, z - 0.073)); for (let i = 0; i < 4; i++) L.push(piece(S3.cyl(0.013, 0.013, 0.014, 12), i === 3 ? 0xa02a1c : St, 'm', 0.03 + i * 0.036, 1.39, z - 0.075, Math.PI / 2)); L.push(piece(S3.box(0.21, 0.13, 0.010, 0.006), D, 's', 0.02, 1.27, z - 0.072), piece(S3.cyl(0.036, 0.036, 0.008, 24), 0xc9c5b4, 's', 0.065, 1.27, z - 0.079, Math.PI / 2), piece(S3.tor(0.037, 0.005), St, 'm', 0.065, 1.27, z - 0.081), piece(S3.box(0.004, 0.030, 0.004, 0.001), 0xa02a1c, 's', 0.060, 1.282, z - 0.085, 0, 0, 0.5), piece(S3.box(0.075, 0.060, 0.006, 0.003), 0x0f1c1a, 's', -0.030, 1.27, z - 0.078), ...[1.155, 1.125, 1.095].map((q) => piece(S3.box(0.20, 0.010, 0.008, 0.003), D, 's', 0, q, z - 0.072)), piece(S3.tube([[-0.150, 1.48, z], [-0.125, 1.56, z - 0.01], [-0.06, 1.60, RZ], [0, RY - 0.10, RZ], [0, RY - 0.03, RZ]], 0.008), 0x14161a));
  // the ring: a steel hoop on two stays, twelve rods, the hub in the middle
  for (const s of [-1, 1]) L.push(piece(S3.tube([[s * 0.13, 1.46, RZ], [s * 0.16, 1.60, RZ - 0.01], [s * RR * 0.72, RY - RR * 0.70, RZ]], 0.011, 14), St, 'm')); L.push(piece(new THREE.TorusGeometry(RR, 0.0125, 10, 56), St, 'm', 0, RY, RZ), piece(new THREE.TorusGeometry(RR * 0.60, 0.0065, 8, 44), St, 'm', 0, RY, RZ), piece(S3.cyl(0.034, 0.040, 0.045, 18), N, 's', 0, RY, RZ, Math.PI / 2));
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, x = Math.sin(a), y = Math.cos(a), q = i % 3 === 0, r0 = RR * (q ? 0.80 : 0.88), r1 = RR * (q ? 1.26 : 1.14), m = (r0 + r1) / 2; L.push(piece(S3.box(q ? 0.030 : 0.018, r1 - r0, 0.018, 0.004), i === 0 ? 0xb02a1a : 0xc4c6c0, 's', x * m, RY + y * m, RZ, 0, 0, -a)); } for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, m = RR * 0.5; L.push(piece(S3.cyl(0.0055, 0.0055, RR, 8), St, 'm', Math.sin(a) * m, RY + Math.cos(a) * m, RZ, 0, 0, -a)); } return L;
}
function clock() {      // on the chest: hands at nine seconds before the hour
  const y = 1.315, z = 0.205, L = [piece(S3.cyl(0.072, 0.076, 0.028, 32), 0x23283a, 's', 0, y, z - 0.006, Math.PI / 2), piece(S3.tor(0.071, 0.0075), 0xb08a3c, 'm', 0, y, z + 0.009), piece(S3.cyl(0.066, 0.066, 0.004, 32), 0xd6d2c0, 's', 0, y, z + 0.009, Math.PI / 2)];
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; L.push(piece(S3.box(i % 3 ? 0.004 : 0.007, 0.012, 0.003, 0.001), i ? 0x1a1c22 : 0xb02a1a, 's', Math.sin(a) * 0.054, y + Math.cos(a) * 0.054, z + 0.012, 0, 0, -a)); } const hnd = (a, l, w, c) => L.push(piece(S3.box(w, l, 0.003, 0.001), c, 's', Math.sin(a) * l * 0.42, y + Math.cos(a) * l * 0.42, z + 0.0145, 0, 0, -a)); hnd(-0.03, 0.034, 0.008, 0x1a1c22); hnd(-0.01, 0.050, 0.006, 0x1a1c22); hnd(-0.942, 0.054, 0.0035, 0xb02a1a); L.push(piece(S3.cyl(0.006, 0.006, 0.006, 12), 0xb08a3c, 'm', 0, y, z + 0.016, Math.PI / 2));
  for (const s of [-1, 1]) L.push(piece(S3.tube([[s * 0.060, y + 0.045, z - 0.006], [s * 0.095, 1.43, 0.165], [s * 0.115, 1.50, 0.06]], 0.006, 16), 0x3a3428, 's')); return L;
}
function belt() { const L = []; for (const [x, z] of [[0.215, 0.05], [0.225, -0.06], [-0.222, -0.05]]) L.push(piece(S3.cyl(0.042, 0.046, 0.075, 18), 0x232b45, 's', x, 0.965, z), piece(S3.tor(0.044, 0.006).rotateX(Math.PI / 2), 0x9aa0a4, 'm', x, 1.0, z), piece(S3.cyl(0.018, 0.018, 0.020, 12), 0xd08a2a, 's', x, 1.012, z)); return L; }

kitAdd({
  update(g, dt, dir) {
    for (const S of dir.squads) if (S.def.id === 'rej' && !S.boss._gear && S.boss.v?.rig) { const b = S.boss; b._gear = true; wearProp(b, B.head, helm(), { jaw: { x: 0.176, f: 0.196, b: -0.172, h: 0.34 } }); wearProp(b, B.spine2, [...pack(), ...clock()], { pack: { x: 0.165, y0: 1.03, y1: 1.49, z: -0.32 } }); wearProp(b, B.pelvis, belt()); }
    for (const o of [...CASTS]) stepCast(g, o, dt); strip(g);
  },
  reset(g) { el?.remove(); el = null; for (const o of [...CASTS]) endCast(o); for (const S of g?.bosses?.squads || []) { const c = S.boss?.ctl; if (c?.ant) { unmark(c.ant); c.ant = null; } } CASTS = []; told = { rule: false, hold: false, jam: false, out: false }; },
});
/** For tests: the counts that run. */
export const counts = () => CASTS;

// ---------------------------------------------------------------- the squad
BOSSES.rej = {
  id: 'rej', map: 'launch', kind: 'b_reiji', escortKind: 'e_reiji', escorts: [2, 3], chance: 0.3, ai: 'countdown', look: 'control', voice: 0.88,
  title: '秒を数え続ける管制長', en: 'THE LAUNCH DIRECTOR', area: '発射管制棟の外', music: 0.98, leash: 30,
  spots: [{ x: -40, z: 66 }, { x: -76, z: 92 }, { x: -38, z: 84 }],
  onDeath(c) { c.wind = c.stun = 0; c.aimT = null; if (c.ant) { unmark(c.ant); c.ant = null; } },
  lines: {
    engage: ['管制より各員。標的を確認。……秒読みを始める。', 'あの夜から、九秒が進まない。お前で進めてやる。', '発射区域に人がいる。規則では、止めねばならん。……止めんよ。'],
    count: ['三、二、一。順番どおりだ。', '秒読み、開始。', '番号を置く。数えられるうちに数えておけ。'],
    hold: ['……秒読み、中断。', '待て。……まだだ。'],
    out: ['中継機、応答なし。', '番号が飛んだ。……気に入らん。'],
    jam: ['空中線が……！　秒が、止まる……！', '雑音だ。やり直せ、やり直せ！'],
    angry: ['五から始める。今度は、止めさせん。', '残りの秒は、全部お前にやる。'],
    hurt: ['異常値。……続行する。', '警告灯なら、四十年見てきた。'],
    loss: ['一名、応答なし。', '持ち場が空いた。……秒読みは続ける。'],
  },
};
LOOT.rej = ({ put }) => {
  put('l_reiji'); put('a_762ap', { count: Math.round(rand(40, 60)) }); put('cash', { count: Math.round(rand(50000, 100000)) }); put('m_surg'); put(pick(['l_watch', 'l_chain', 'l_whiskey'])); if (Math.random() < 0.3) put('kc_ln_dir'); if (Math.random() < 0.07) put('kc_ln_bunker');
};
