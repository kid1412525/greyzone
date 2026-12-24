// ============================================================
// GREYZONE — 宇宙基地「灰ノ海」: what the player does here (mixed into SpaceRuntime).
//   oxygen read-out + breathing · oxygen stations · restarting the reactor (two pumps, then the control desk) ·
//   mass driver: board the capsule, charge, launch, extraction · venting air · late shuttle on pad 1
// ============================================================
import * as THREE from 'three';
import { clamp, damp, lerp, rand } from '../utils.js';
import { SpaceRuntime, O2_MAX } from './space-rt.js';
import { DRV, trackY, landerBody } from './space-yard.js';
import { B1Y, PADS, groundH } from './space-terrain.js';
import { C, solid } from './space-props.js';
import './space-sfx.js';

const PI = Math.PI, Q = PI / 2;
const mmss = (t) => { t = Math.max(0, Math.ceil(t)); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };

// ------------------------------------------------------------------ build time: things to use
export const O2_STATIONS = [[4.4, -65.6, 0], [-73.2, 3.6, -Q], [4.4, 73.4, PI], [66.2, -5.6, Q], [-34, -76, 0.6], [-86, 20, -0.9], [60, 76, 0.5], [84, -52, -0.6], [55.6, 22, 0]];
export function buildPlay(w, K, rt) {
  K.out(); K.region('masts');
  for (const [x, z, yaw] of O2_STATIONS) { const y = groundH(x, z); K.at(x, y, z, yaw, () => { K.box('printed', -0.5, -0.25, -0.35, 0.5, 0.14, 0.35, { col: '#e6e4de', bev: 0.03 }); K.box('paint', -0.34, 0.14, -0.2, 0.34, 1.75, 0.14, { col: C.white, bev: 0.04, step: 1.2 }); K.box('paint', -0.35, 1.45, -0.21, 0.35, 1.62, 0.15, { col: C.teal, bev: 0.02 }); K.box('beacon', -0.2, 1.80, -0.06, 0.2, 1.86, 0.02, { col: [0.25, 2.6, 1.6], bev: 0 }); K.box('paint', -0.24, 1.75, -0.12, 0.24, 1.80, 0.08, { col: C.dark, bev: 0.01 }); K.sign('酸素', 0, 1.535, 0.153, 0, 0.5, 0.13, { bg: '#2f7f86', fg: '#f2f6f6' }); K.box('dark', -0.2, 1.05, 0.14, 0.2, 1.33, 0.155, { col: '#0c1014', bev: 0.01 }); K.glow(-0.16, 1.2, 0.155, 0.1, 1.23, 0.158, '#5fffd0', { on: true, k: 1.6 }); K.torus('dark', 0, 0.68, 0.17, 0.16, 0.025, { axis: 'z', seg: 22, rs: 7, col: '#20262a' }); K.torus('dark', 0, 0.68, 0.21, 0.13, 0.025, { axis: 'z', seg: 22, rs: 7, col: '#20262a' }); K.cyl('steel', 0.2, 0.44, 0.17, 0.03, 0.16, { col: '#c9a14a', seg: 10 }); for (const s of [-1, 1]) K.lathe('paint', [[0, 0], [0.12, 0.03], [0.13, 0.1], [0.13, 1.0], [0.1, 1.1], [0, 1.13]], s * 0.5, 0.14, -0.05, { seg: 16, col: C.teal, crease: 0.6 }); }); solid(w, x, y, z, yaw, 1.3, 1.8, 0.5); const s = Math.sin(yaw), c = Math.cos(yaw); K.lamp(x + s * 0.6, y + 1.9, z + c * 0.6, 2.2, '#7dffd8', { r: 6 });
    rt.addUse({ x: x + s * 0.2, y: y + 1.2, z: z + c * 0.2, r: 1.9, label: (r) => (r.o2 >= O2_MAX - 3 ? '!酸素ステーション（満タン）' : r.filling > 0 ? '!酸素を補給中…' : `酸素を補給する <small>残り ${mmss(r.o2)}</small>`), run: (g, r) => { if (r.o2 < O2_MAX - 3 && !(r.filling > 0)) { r.filling = 1.6; r.sfx2('sp_o2fill'); } } }); }
  // reactor: two coolant pumps in the pit, the desk upstairs
  [[-14.2, 40.6], [9.4, 40.6]].forEach(([x, z], i) => rt.addUse({ x, y: B1Y + 1.0, z: z + 0.5, r: 2.0, label: (r) => (r.reactor.pumps[i] ? `!冷却ポンプ ${i + 1}号（運転中）` : `冷却ポンプ ${i + 1}号を起動する`), run: (g, r) => r.startPump(i, x, z) }));
  rt.addUse({ x: 0, y: 1.0, z: 36.6, r: 2.0, label: (r) => { const R = r.reactor, n = R.pumps.filter(Boolean).length; return R.on ? '!原子炉 制御卓（運転中）' : R.t > 0 ? `!原子炉 起動中… ${Math.round(R.t / 8 * 100)} %` : n < 2 ? `!原子炉 制御卓 — 冷却ポンプが止まっている（地下 ${n}/2）` : '原子炉を起動する <small>大きな音が出る</small>'; }, run: (g, r) => r.startReactor() });
  rt.addUse({ x: DRV.x + 0.5, y: DRV.y + 0.1, z: DRV.z - 1.6, r: 2.2, label: (r) => (r.launch ? '' : r.powered && r.powT.aux > 2 ? '射出カプセルに乗り込む <small>軌道へ脱出</small>' : '!射出カプセル — 電力がない（動力棟の原子炉を再起動する）'), run: (g, r) => r.board() });
}

// ------------------------------------------------------------------ runtime
const P = SpaceRuntime.prototype;
P.resetPlay = function resetPlay(g) { this.reactor = { pumps: [false, false], t: 0, on: false }; this.filling = 0; this.launch = null; if (this.shut) this.shut.st = 0; this.breathT = 1; this.warned = 0; this.pumpT = 0; this.coreT = 0; this.hud(g, true); };

P.startPump = function startPump(i, x, z) { const g = this.game, R = this.reactor; if (R.pumps[i]) return; R.pumps[i] = true; this.sfx('sp_pump', { x, y0: B1Y, z, h: 1.5 }, 1, 60); const n = R.pumps.filter(Boolean).length; g.hud.toast(n < 2 ? `冷却ポンプ ${i + 1}号が動き出した（${n}/2）` : '冷却ポンプが2台とも動いた — 1階の制御卓で原子炉を起動できる', n < 2 ? 'info' : 'good'); g.onNoise?.(new THREE.Vector3(x, B1Y + 1, z), 22, g.player); };
P.startReactor = function startReactor() { const g = this.game, R = this.reactor; if (R.on || R.t > 0 || R.pumps.some((p) => !p)) return; R.t = 0.001; this.sfx2('sp_reactor'); g.hud.toast('原子炉を起動した — 臨界まで 8 秒', 'warn'); g.onNoise?.(new THREE.Vector3(0, 1, 40), 70, g.player); };

P.board = function board() { const g = this.game; if (this.launch || !this.powered) return; this.launch = { t: 0, x: DRV.x + 0.4, said: 0 }; this.sfx2('sp_lockdoor'); setTimeout(() => this.launch && this.sfx2('sp_launch'), 900); g.hud.toast('ハッチ閉鎖 — 射出まで 5 秒', 'warn'); this.cabin(g, true); };
/** Inside of the capsule: ring window ahead of the camera. */
P.cabin = function cabin(g, on) { if (!on) { this.cab?.removeFromParent(); return; } if (!this.cab) { const G = this.cab = new THREE.Group(), dark = new THREE.MeshBasicMaterial({ color: 0x14171a, side: THREE.DoubleSide }), mid = new THREE.MeshBasicMaterial({ color: 0x2b3036, side: THREE.DoubleSide }), lamp = new THREE.MeshBasicMaterial({ color: 0xffa040 }), cyan = new THREE.MeshBasicMaterial({ color: 0x5fd8ff }); const r = new THREE.Mesh(new THREE.RingGeometry(0.62, 3.2, 40), dark); r.position.z = -0.95; G.add(r); const t = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.045, 10, 48), mid); t.position.z = -0.95; G.add(t); for (const a of [0.0, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(a ? 0.03 : 1.3, a ? 1.3 : 0.03, 0.03), mid); b.position.z = -0.96; G.add(b); } for (let i = 0; i < 7; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.016, 0.004), i < 5 ? cyan : lamp); l.position.set(-0.27 + i * 0.09, -0.74, -0.94); G.add(l); } for (const m of [dark, mid, lamp, cyan]) { m.fog = false; m.toneMapped = false; } G.traverse((o) => { o.renderOrder = 30; o.frustumCulled = false; }); } g.camera.add(this.cab); if (!g.camera.parent) g.scene.add(g.camera); };

/** Charging (0–5 s) and run along the track (5–9.6 s); the camera rides in the nose. */
P.ride = function ride(dt, g) {
  const L = this.launch, p = g.player, cam = g.camera; L.t += dt; const T = L.t - 5.2, s = T > 0 ? 0.5 * 27 * T * T : 0, x = Math.min(DRV.x + 0.4 + s, 420), y = (x < 330 ? trackY(x) : trackY(330) + (x - 330) * 0.22) + 0.12, y2 = trackY(Math.min(330, x + 3)) + (x + 3 > 330 ? (x + 3 - 330) * 0.22 : 0) + 0.12;
  for (const m of this.w.objects.children) if (m.name?.endsWith('|capsule')) { m.visible = T < 0.05; }
  p.vel.set(0, 0, 0); p.pos.set(Math.min(x, 128), Math.max(0.1, y - 1.62), DRV.z); p.eye.set(x + 1.6, y, DRV.z); const H = p.health; for (const q of Object.values(H.parts)) q.hp = Math.max(q.hp, 1); this.o2 = Math.max(this.o2, 60);
  const k = clamp(T / 4.2, 0, 1), sh = T > 0 ? 0.004 + k * 0.012 : L.t > 2 ? 0.0012 : 0; cam.position.set(x + 1.6, y + (Math.random() - 0.5) * sh, DRV.z + (Math.random() - 0.5) * sh); cam.rotation.set(Math.atan2(y2 - y, 3) + (Math.random() - 0.5) * sh, -Q + (Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh * 0.6); const fov = lerp(72, 96, k * k); if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = fov; cam.updateProjectionMatrix(); } g.vm.root.visible = false;
  const left = Math.ceil(5.2 - L.t); if (left < L.last && left > 0 && left <= 4) { g.audio.sfx('extract_tick'); g.hud.toast(`射出まで ${left}`, 'info'); } L.last = left; if (T > 3.9) g.grade.uniforms.uDark.value = clamp((T - 3.9) / 0.9, 0, 1); if (T > 4.8) { this.cabin(g, false); this.launch = null; g.grade.uniforms.uDark.value = 0; this.hud(g, false, true); g.endRaid('survived', { extractName: 'マスドライバー射出カプセル' }); }
};

P.tick = function tick(dt, g) {
  const p = g.player, R = this.reactor; if (this.launch) { this.ride(dt, g); return; }
  if (R.t > 0 && !R.on) { R.t += dt; if (R.t >= 8) { R.on = true; this.powerOn(); this.sfx2('sp_power'); g.hud.toast('主電源が復旧した — 東側と地下の照明、マスドライバーが使える', 'good'); g.rtEvent?.('reactor'); } }
  if (R.pumps.some(Boolean)) { this.pumpT -= dt; if (this.pumpT <= 0) { this.pumpT = 2.2; [[-14.2, 40.6], [9.4, 40.6]].forEach(([x, z], i) => R.pumps[i] && this.sfx('sp_pump', { x, y0: B1Y, z, h: 1.5 }, rand(0.97, 1.03), 26)); } }
  if (R.on && (this.coreT = (this.coreT ?? 0) - dt) <= 0) { this.coreT = 4.4; this.sfx('sp_core', { x: 0, y0: B1Y, z: 52, h: 4 }, 1, 40); }      // the reactor runs: one piece of its hum overlaps the next by a quarter of a second
  if (this.filling > 0) { this.filling -= dt; this.o2 = Math.min(O2_MAX, this.o2 + O2_MAX / 1.6 * dt); }
  // suit: breathing gets louder when the tank runs low
  if (this.airK < 0.5 && !p.dead) { this.breathT -= dt; if (this.breathT <= 0) { const low = this.o2 < 60; this.breathT = low ? 2.1 : Math.hypot(p.vel.x, p.vel.z) > 4 ? 2.4 : 3.4; this.sfx2('sp_breath', { volume: low ? 1.4 : 0.8, pitch: low ? 1.12 : 1 }); } for (const [q, m] of [[120, '酸素の残りが 2 分を切った'], [45, '酸素がなくなる — 基地の中か酸素ステーションへ']]) if (this.o2 <= q && !(this.warned & (q === 120 ? 1 : 2))) { this.warned |= q === 120 ? 1 : 2; this.sfx2('sp_o2low'); g.hud.toast(m, q === 120 ? 'warn' : 'bad'); } } if (this.o2 > 150) this.warned = 0;
  this.shuttle(dt, g); g.audio.setVacuum?.(1 - this.airK); this.gas(dt, g); this.hud(g);
};

// ---- the last shuttle: comes down on pad 1 so that it stands when its extract opens
P.shuttle = function shuttle(dt, g) {
  const S = this.shut ||= { m: this.w.objects.children.filter((o) => /\|shuttle(\||$)/.test(o.name || '')), st: 0, t: 0 }; if (S.st === 0) { for (const m of S.m) { m.visible = false; m.userData.hold = true; } for (const b of S.b || []) b.y0 = b.y1 = -999; S.b = null; S.st = 1; } const e = g.xrules?.list?.find((x) => x.cond === 'late'); if (!e || S.st === 3) return;
  if (S.st === 1) { if (g.timeLeft > e.openAt + 15) return; S.st = 2; S.t = 0; if (!S.fl) { const f = S.fl = new THREE.Mesh(new THREE.ConeGeometry(1.0, 7, 20, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.2, 0.85), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); f.rotation.x = PI; this.w.objects.add(f); } for (const m of S.m) m.visible = !m.name.endsWith('|l'); }
  S.t += dt; const k = clamp(S.t / 14.5, 0, 1), h = 95 * Math.pow(1 - k, 2.1), x = PADS[0].x, z = PADS[0].z; for (const m of S.m) { m.position.set((1 - k) * 16, h, (1 - k) * -26); m.updateMatrix(); } const fx = x + (1 - k) * 16, fz = z - (1 - k) * 26; S.fl.visible = k < 0.985; S.fl.position.set(fx, h - 2.9, fz); S.fl.scale.set(1, 0.9 + Math.random() * 0.35, 1);
  if (h < 26 && k < 0.99 && g.effects?.norm) for (let i = 0; i < 5; i++) { const a = Math.random() * 6.283, v = rand(7, 17) * (1 - h / 34); g.effects.norm.spawn(x + Math.cos(a) * 1.5, 0.12, z + Math.sin(a) * 1.5, Math.cos(a) * v, rand(0.1, 0.9), Math.sin(a) * v, 0.6, 0.58, 0.54, 0.2, rand(0.8, 1.7), 0.35, 1.6, 0.4, 0.5); }
  if (k >= 1) { S.st = 3; for (const m of S.m) { m.position.set(0, 0, 0); m.userData.hold = false; } S.fl.visible = false; S.b = landerBody(this.w, x, 0.03, z); this.sfx('sp_slam', { x, y0: 0, z, h: 1 }, 0.8, 120); }
};
// ---- escaping air: white vapour out of locks being vented and through broken windows
P.vent = function vent(L) { L.puff = 1.6; };
P.breach = function breach(S) { S.puff = 3.4; const g = this.game; if (this.zone === S.v.zone) { g.camShake?.(0.6); g.hud.toast('窓が破れた — 空気が抜ける！ 非常シャッターが下りるまで離れろ', 'bad'); } };
P.gas = function gas(dt, g) {
  const E = g.effects?.norm; if (!E) return; const c = g.camera.position;
  for (const L of this.locks) if (L.puff > 0) { L.puff -= dt; const r = L.rect; if (Math.hypot(c.x - (r.x0 + r.x1) / 2, c.z - (r.z0 + r.z1) / 2) > 26) continue; for (let i = 0; i < 3; i++) { const a = Math.random() < 0.5; E.spawn(a ? rand(r.x0, r.x1) : Math.random() < 0.5 ? r.x0 : r.x1, L.y0 + 0.15, a ? (Math.random() < 0.5 ? r.z0 : r.z1) : rand(r.z0, r.z1), rand(-0.5, 0.5), rand(0.8, 2.2), rand(-0.5, 0.5), 0.9, 0.93, 0.97, 0.16, rand(0.5, 1.0), 0.18, 0.75, 0, 1.6); } }
  for (const S of this.shutters) if (S.puff > 0) { S.puff -= dt; if (S.k < 0.05) { S.puff = 0; continue; } const o = this._sc(S), v = S.v, out = v.side === 'n' || v.side === 'w' ? -1 : 1, X = v.axis === 'x'; for (let i = 0; i < 5; i++) { const q = 1.6 * Math.random(), w2 = (v.b - v.a) * 0.45; E.spawn(o.x + (X ? rand(-w2, w2) : -out * q), o.y + rand(-0.5, 0.5), o.z + (X ? -out * q : rand(-w2, w2)), X ? rand(-0.6, 0.6) : out * rand(7, 15), rand(-0.4, 0.6), X ? out * rand(7, 15) : rand(-0.6, 0.6), 0.92, 0.95, 1, 0.22, rand(0.25, 0.5), 0.1, 0.6, 0, 0.4); } }
};

// ------------------------------------------------------------------ oxygen read-out
P.hud = function hud(g, reset, off) {
  let el = this.el; if (off) { el?.remove(); this.el = null; return; } if (!el || !el.isConnected) { if (!document.getElementById('sp-o2-css')) { const s = document.createElement('style'); s.id = 'sp-o2-css'; s.textContent = CSS; document.head.append(s); } el = this.el = document.createElement('div'); el.className = 'sp-o2'; el.innerHTML = '<div class="sp-o2-t"><b>酸素</b><i>O₂</i><span></span></div><div class="sp-o2-b"><i></i></div><div class="sp-o2-s"></div>'; g.hud.root.append(el); this.eq = { n: el.querySelector('span'), b: el.querySelector('.sp-o2-b i'), s: el.querySelector('.sp-o2-s') }; this.shown = ''; }
  if (reset) { this.shown = ''; return; } const z = this.zone, air = z ? this.zAir[z] : 0, inn = air > 0.5, txt = mmss(this.o2), st = inn ? (air < 0.95 ? '減圧' : '与圧区画') : z && this.K.zones[z].g ? '真空' : '真空・低重力', cls = inn ? 'in' : this.o2 < 45 ? 'crit' : this.o2 < 120 ? 'low' : 'out', key = txt + st + cls; if (key === this.shown) return; this.shown = key; el.className = 'sp-o2 ' + cls; this.eq.n.textContent = txt; this.eq.b.style.width = `${(this.o2 / O2_MAX * 100).toFixed(1)}%`; this.eq.s.textContent = st;
};
const CSS = `.sp-o2{position:absolute;left:238px;bottom:24px;width:148px;color:#d9e4e6;font-variant-numeric:tabular-nums;pointer-events:none;transition:opacity .4s}
.sp-o2-t{display:flex;align-items:baseline;gap:6px;font-size:12px}.sp-o2-t b{font-weight:700;letter-spacing:.08em}.sp-o2-t i{font-style:normal;font-size:10px;opacity:.55;letter-spacing:.1em}.sp-o2-t span{margin-left:auto;font-size:19px;font-weight:700;letter-spacing:.02em}
.sp-o2-b{height:4px;margin:4px 0 5px;background:rgba(255,255,255,.14)}.sp-o2-b i{display:block;height:100%;background:#6fd6d2;transition:width .25s linear}
.sp-o2-s{font-size:11px;letter-spacing:.1em;color:#a9b8bb}
.sp-o2.in{opacity:.55}.sp-o2.low .sp-o2-b i{background:#e0a93c}.sp-o2.low .sp-o2-t span{color:#f0c060}
.sp-o2.crit .sp-o2-b i{background:#e0452c}.sp-o2.crit .sp-o2-t span,.sp-o2.crit .sp-o2-s{color:#ff6a4a;animation:spO2 .7s steps(2) infinite}@keyframes spO2{50%{opacity:.35}}
@media (max-width:900px),(pointer:coarse){.sp-o2{left:50%;bottom:auto;top:56px;margin-left:-60px;width:120px}}`;
void damp;
