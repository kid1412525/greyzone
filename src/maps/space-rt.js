// ============================================================
// GREYZONE — 宇宙基地「灰ノ海」: runtime.
//  doors      every sliding door opens for whoever stands in front of it (player, allies, bots)
//  airlocks   two interlocked doors; the chamber is pumped down / filled before the other one opens
//  pressure   rooms hold air; a shot-out outside window empties the room until its shutter drops
//  oxygen     runs down outside, refills in any pressurised room or at an oxygen station
//  gravity    0.28 g outdoors, normal inside (World.gravityAt, used by player.js / bots.js)
//  power      'main' is on; 'aux' (science wing, power building, basement, hangar) comes back with the reactor
//  nav        ground layer at floor level + a second layer for the basement crew
// ============================================================
import * as THREE from 'three';
import { NavGrid } from '../physics.js';
import { Bot } from '../bots.js';
import { clamp, damp, lerp, rand } from '../utils.js';
import { U, setPart, PARTS } from './space-mat.js';
import { B1, B1Y, TRENCH, inB1, inR, spaceHeight, SP_HALF } from './space-terrain.js';

export const G_MOON = 3.7, G_BASE = 13, O2_MAX = 360;
const LAMP = { open: [0.18, 2.3, 0.75], ready: [0.10, 0.95, 1.7], cycle: [2.7, 1.25, 0.10], deny: [2.8, 0.20, 0.10], off: [0.25, 0.02, 0.01] };
const GONE = -999;

export class SpaceRuntime {
  constructor(w) {
    this.w = w; this.game = null; this.K = null; this.t = 0;
    this.doors = []; this.locks = []; this.shutters = []; this.uses = []; this.parts = 0;
    this.navMasks = []; this.lowPois = []; this.lowNav = null;
    this.zone = 0; this.inside = false; this.zoneLight = 0.6; this.o2 = O2_MAX; this.airK = 1;
    this.pow = { main: 1, aux: 0 }; this.powT = { main: 99, aux: -1 };
    w.airless = (x, y, z) => { const i = this.zoneAt(x, y + 0.3, z); return !i || (this.zAir ? this.zAir[i] : this.K?.zones[i].air ? 1 : 0) < 0.3; };      // smoke and dust fly like stones there (src/effects.js)
    w.gravityAt = (p) => { const z = this.zoneAt(p.x, p.y + 0.5, p.z); return z && this.K.zones[z].g ? G_BASE : G_MOON; };
  }

  // ---------------------------------------------------------------- build time
  /** Sliding double door. axis: wall direction, fixed: wall centre line, at: centre along the wall. lock: airlock id. */
  addDoor(d) {
    const D = { y0: 0, k: 0, open: false, hold: 0, ...d, i: this.parts++, busy: false }; this.doors.push(D);
    const t = 0.06, a = D.at - D.w / 2, b = D.at + D.w / 2; D.box = D.axis === 'x' ? [a, D.y0, D.fixed - t, b, D.y0 + D.h, D.fixed + t] : [D.fixed - t, D.y0, a, D.fixed + t, D.y0 + D.h, b];
    D.pb = this.w.phys.addBox(...D.box, 'metal', { noNav: true }); D.x = D.axis === 'x' ? D.at : D.fixed; D.z = D.axis === 'x' ? D.fixed : D.at; return D;
  }
  addLock(l) { const L = { p: 1, state: 'idle', t: 0, ...l }; L.zoneId = l.zone; L.inner.L = L.outer.L = L; this.locks.push(L); return L; }
  /** Something the player can use with F. label(rt) → text or ''; run(game, rt). */
  addUse(u) { this.uses.push({ r: 1.7, ...u }); return u; }

  /** Geometry of the moving parts (after every door has been declared, before K.finish()). */
  buildParts(K) {
    this.K = K; const w = this.w; K.region('parts');
    const slab = (hw, h, s, heavy, col) => {     // one leaf, x 0..s*hw, thickness ±0.055
      const X = (a) => a * s, B = (m, x0, y0, z0, x1, y1, z1, o) => K.box(m, X(x0), y0, z0, X(x1), y1, z1, o);
      B('paint', 0.012, 0.01, -0.05, hw + 0.05, h - 0.005, 0.05, { col, bev: 0.008, step: 1.2 }); B('dark', 0, 0.01, -0.045, 0.014, h - 0.005, 0.045, { col: '#17181a', bev: 0 });
      for (const z of [-1, 1]) {
        const f = (x0, y0, x1, y1, d, m, c, bev = 0.01) => B(m, x0, y0, z > 0 ? 0.05 : -0.05 - d, x1, y1, z > 0 ? 0.05 + d : -0.05, { col: c, bev, step: 1.2 });
        f(0.07, 0.12, hw - 0.06, h * 0.40, 0.014, 'paint', col); f(0.07, h * 0.47, hw - 0.06, h - 0.12, 0.014, 'paint', col);
        const wx = Math.min(0.12, hw * 0.16); f(wx, h * 0.56, wx + Math.min(0.24, hw * 0.34), h * 0.86, 0.022, 'steel', '#8c9298', 0.012); f(wx + 0.03, h * 0.575, wx + Math.min(0.24, hw * 0.34) - 0.03, h * 0.845, 0.026, 'dark', '#0b0e12', 0.004);
        f(0.07, h * 0.415, hw - 0.02, h * 0.455, 0.008, 'paint', heavy ? '#d9a21c' : '#2b4a72', 0);
        if (heavy) { for (let q = 0; q * 0.16 < hw - 0.12; q++) f(0.09 + q * 0.16, h * 0.415, 0.09 + q * 0.16 + 0.07, h * 0.455, 0.0095, 'dark', '#17181a', 0); f(0.02, h * 0.20, 0.06, h * 0.80, 0.03, 'steel', '#7d8389', 0.01); }
        f(0.03, h * 0.46, 0.055, h * 0.54, 0.05, 'steel', '#c6cbd0', 0.008);
      }
    };
    for (const D of this.doors) {
      K.zone = D.zoneI ?? (D.L ? D.L.zoneId : this._zoneNear(D)); const yaw = D.axis === 'x' ? 0 : PI2, hw = D.w / 2, heavy = !!D.L, col = D.col || (heavy ? '#d8dbdc' : '#cfd4d8');
      for (const s of [-1, 1]) { const dir = D.axis === 'x' ? [s * (hw - 0.03), 0, 0] : [0, 0, -s * (hw - 0.03)]; K.slide = [...dir, D.i]; K.at(D.x, D.y0, D.z, yaw, () => slab(hw, D.h, s, heavy, col)); }
      K.slide = [0, 0, 0, D.i]; K.at(D.x, D.y0 + D.h + 0.1, D.z, yaw, () => { for (const z of [-1, 1]) K.box('lamp', -0.22, -0.028, z * 0.215 - 0.004, 0.22, 0.028, z * 0.215 + 0.004, { bev: 0 }); }); K.slide = null;
      K.at(D.x, D.y0 + D.h + 0.1, D.z, yaw, () => { for (const z of [-1, 1]) K.box('paint', -0.27, -0.055, z * 0.185 - 0.022, 0.27, 0.055, z * 0.185 + 0.022, { bev: 0.012, col: '#3a4047' }); });
    }
    // casing inside the wall: head and cheeks on both sides of the leaves (they slide between them), so nobody sees past a leaf into the wall. Where two walls meet back to back the casing is deeper and has a sill.
    for (const D of this.doors) {
      const deep = !!D.L && D === D.L.inner && (D.L.id === 'A2' || D.L.id === 'A4'), e = deep ? 0.20 : 0.115, hw = D.w / 2, c = '#4f5b67'; K.zone = D.zoneI ?? (D.L ? D.L.zoneId : this._zoneNear(D));
      K.at(D.x, D.y0, D.z, D.axis === 'x' ? 0 : PI2, () => {
        K.box('paint', -hw - 0.26, D.h + 0.003, -e, hw + 0.26, D.h + 0.20, e, { col: c, bev: 0 });
        for (const s of [-1, 1]) for (const z of [-1, 1]) { const a = s * (hw + 0.004), b = s * (hw + 0.26), z0 = z * 0.075, z1 = z * e; K.box('paint', Math.min(a, b), 0, Math.min(z0, z1), Math.max(a, b), D.h + 0.003, Math.max(z0, z1), { col: c, bev: 0 }); }
        if (deep) K.box('steel', -hw - 0.26, -0.06, -e, hw + 0.26, 0.011, e, { col: '#8a8d90', bev: 0 });
      });
    }
    // window shutters: one leaf parked in the wall above the opening
    for (const v of w.windows || []) {
      if (!v.ext) continue; const S = { i: this.parts++, v, k: 1, box: null }; const W = v.b - v.a + 0.12, H = v.y1 - v.y0 + 0.06, c = (v.a + v.b) / 2, inn = v.side === 'n' || v.side === 'w' ? 1 : -1;
      const f = v.fixed + inn * 0.09, x = v.axis === 'x' ? c : f, z = v.axis === 'x' ? f : c; S.pbox = v.axis === 'x' ? [v.a, v.y0, f - 0.03, v.b, v.y1, f + 0.03] : [f - 0.03, v.y0, v.a, f + 0.03, v.y1, v.b]; S.pb = w.phys.addBox(S.pbox[0], GONE, S.pbox[2], S.pbox[3], GONE, S.pbox[5], 'metal', { noNav: true });
      K.zone = v.zone; K.slide = [0, H + 0.02, 0, S.i]; K.at(x, v.y0 - 0.03, z, v.axis === 'x' ? 0 : PI2, () => { K.box('paint', -W / 2, 0, -0.018, W / 2, H, 0.018, { col: '#b8bcc0', bev: 0.004 }); const n = Math.round(H / 0.22); for (let i = 0; i < n; i++) K.box('paint', -W / 2 + 0.02, (i + 0.12) * H / n, -0.028, W / 2 - 0.02, (i + 0.88) * H / n, 0.028, { col: '#c4c8cc', bev: 0.008 }); K.box('paint', -W / 2, 0, -0.032, W / 2, 0.07, 0.032, { col: '#d9a21c', bev: 0.006 }); }); K.slide = null; this.shutters.push(S);
    }
    if (this.parts > PARTS) console.warn('[space] too many moving parts', this.parts); K.zone = 0;
  }
  _zoneNear(D) { for (const e of [0.8, -0.8]) { const z = this.zoneAt(D.x + (D.axis === 'z' ? e : 0), D.y0 + 1, D.z + (D.axis === 'x' ? e : 0)); if (z) return z; } return 0; }

  // ---------------------------------------------------------------- queries
  zoneAt(x, y, z) {
    const Z = this.K?.zones; if (!Z) return 0; const last = Z[this._zl || 0]; if (last && last.rects.length && this._hit(last, x, y, z)) return this._zl;
    for (let i = 1; i < Z.length; i++) if (this._hit(Z[i], x, y, z)) { this._zl = i; return i; } return 0;
  }
  _hit(Z, x, y, z) { for (const r of Z.rects) if (x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3] && y >= r[4] && y <= r[5]) return true; if (Z.id === 'dome') { const q = x * x + z * z; return q < 17.4 * 17.4 && y > -0.4 && y < -5.6 + Math.sqrt(Math.max(0, 19.8 * 19.8 - q)); } return false; }
  /** Pressurised right now? */
  airAt(p) { const z = this.zoneAt(p.x, p.y + 0.6, p.z); return z ? this.zAir[z] : 0; }

  // ---------------------------------------------------------------- nav
  _level(x, z) { const i = this.zoneAt(x, 0.6, z); if (i) return 0; if (inR(HALLR, x, z)) return -6; if (inB1(x, z)) return 0; return spaceHeight(x, z); }
  fixNav(game) {
    const nav = game.nav, phys = game.phys; if (!nav?.walk) return; const { res, half, n } = nav, tmp = [];
    if (this._lvFor !== nav) { const L = this._lv = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) L[j * n + i] = this._level(-half + (i + 0.5) * res, -half + (j + 0.5) * res); this._lvFor = nav; } const L = this._lv;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, x = -half + (i + 0.5) * res, z = -half + (j + 0.5) * res, lv = L[k]; let ok = 1;
      if (Math.max(Math.abs(x), Math.abs(z)) > SP_HALF) ok = 0;
      else if ((i > 0 && Math.abs(L[k - 1] - lv) > 0.85) || (i < n - 1 && Math.abs(L[k + 1] - lv) > 0.85) || (j > 0 && Math.abs(L[k - n] - lv) > 0.85) || (j < n - 1 && Math.abs(L[k + n] - lv) > 0.85)) ok = 0;
      else for (const b of phys.near(x, z, res * 0.5 + 0.4, tmp)) { if (b.noNav) continue; if (b.y1 > lv + 0.32 && b.y0 < lv + 1.7) { ok = 0; break; } }
      nav.walk[k] = ok;
    }
    this._masks(nav, (D) => D.y0 === 0, 0);
  }
  _masks(nav, pick, y) {
    const { res, half, n } = nav, set = (x, z, v) => { const k = nav.idx(x, z); if (k >= 0) nav.walk[k] = v; };
    for (const r of this.navMasks) if ((r.y || 0) === y) { const i0 = Math.max(0, Math.floor((r.x0 + half) / res)), i1 = Math.min(n - 1, Math.floor((r.x1 + half) / res)), j0 = Math.max(0, Math.floor((r.z0 + half) / res)), j1 = Math.min(n - 1, Math.floor((r.z1 + half) / res)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) nav.walk[j * n + i] = 0; }
    // doorways: open the one or two cells in the middle of every bot-sized door
    for (const D of this.doors) { if (!pick(D) || D.w < 1.7) continue; for (const s of D.at % 1 === 0 && D.w >= 1.7 ? [-0.5, 0.5] : [0]) for (const e of [-1.2, -0.4, 0.4, 1.2]) set(D.axis === 'x' ? D.at + s : D.fixed + e, D.axis === 'x' ? D.fixed + e : D.at + s, 1); }
  }
  buildLowNav(game) {
    const phys = game.phys, Y = B1Y, proxy = { near: (x, z, r) => phys.near(x, z, r).map((b) => ({ y0: b.y0 - Y, y1: b.y1 - Y, noNav: b.noNav })) }, nav = new NavGrid(proxy, SP_HALF + 4, 1);
    for (let k = 0; k < nav.walk.length; k++) { if (!nav.walk[k]) continue; const c = nav.center(k); if (!B1.some((r) => inR(r, c.x, c.z)) && !inR(TRENCH, c.x, c.z)) nav.walk[k] = 0; }
    this._masks(nav, (D) => D.y0 === B1Y, B1Y); return nav;
  }
  spawnLower(game) {
    const mgr = game.bots; if (!mgr || !this.lowPois.length) return; if (!this.lowNav || this._lowFor !== game.phys) { this.lowNav = this.buildLowNav(game); this._lowFor = game.phys; }
    const sub = Object.create(mgr), pois = this.lowPois; sub.nav = this.lowNav; sub.patrolPoints = () => pois;
    const put = (kind, p) => { const k = this.lowNav.nearestWalkable(p.x, p.z, 5); if (k < 0) return; const c = this.lowNav.center(k), b = new Bot(sub, kind, c.x, c.z, { x: c.x, z: c.z }); b.pos.y = B1Y + 0.05; b.m.root.position.copy(b.pos); b.lowerDeck = true; mgr.bots.push(b); };
    const l = pois.slice().sort(() => Math.random() - 0.5), n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n && i < l.length; i++) put(i === 2 ? 'mercenary' : 'drifter', l[i]);
  }

  // ---------------------------------------------------------------- raid lifecycle
  start(game) {
    this.game = game; this.t = 0; this.o2 = O2_MAX; const Z = this.K.zones; this.zAir = Z.map((z) => (z.air ? 1 : 0)); this.leaks = new Map(); this.pow.main = 1; this.pow.aux = 0; this.powT.aux = -1; this.resetPlay?.(game);
    for (const D of this.doors) { D.k = 0; D.open = false; D.hold = 0; this._box(D, true); setPart(D.i, 0, LAMP.ready); }
    for (const L of this.locks) { L.p = 1; L.state = 'idle'; L.t = 0; this.zAir[L.zoneId] = 1; }
    for (const S of this.shutters) { S.k = 1; S.close = false; S.t = 0; S.pb.y0 = S.pb.y1 = GONE; setPart(S.i, 1, LAMP.off); S.pane = -1; const v = S.v; game.glass?.panes.forEach((p, i) => { const c = p.c; if (Math.abs((v.axis === 'x' ? (c[2] + c[5]) / 2 : (c[0] + c[3]) / 2) - v.fixed) < 0.02 && Math.abs((v.axis === 'x' ? c[0] : c[2]) - v.a) < 0.05 && Math.abs(c[1] - v.y0) < 0.05) S.pane = i; }); }
    this._power(0, true); this.fixNav(game); this.spawnLower(game); return game.extracts;
  }

  _box(D, shut) { D.pb.y0 = shut ? D.box[1] : GONE; D.pb.y1 = shut ? D.box[4] : GONE; }

  // ---------------------------------------------------------------- per frame
  update(dt) {
    const g = this.game; if (!g) return; this.t += dt; const P = g.player, z = this.zoneAt(P.pos.x, P.pos.y + 0.6, P.pos.z), Zn = this.K.zones[z];
    this.w.wx.update(dt, g); this.w.rocks.update(g.camera.position, this.blocked);
    this.zone = z; this.inside = z > 0; this.cullT = (this.cullT || 0) - dt; if (this.cullT <= 0) { this.cullT = 0.2; this.K.cull(g.camera.position, z > 0, g.containers?.list, Zn.id); } this.zoneLight = z ? Zn.light * lerp(0.2, 1, U.uPow.value[z]) : 0.5;
    if (g.state !== 'raid' && g.state !== 'dying') return;
    const A = this.actors = []; for (const e of g.bots.targets()) if (e.alive !== false && !e.dead) { A.push(e.pos); if (!e._suit && e.m) this.suitUp?.(e); }
    this._locks(dt, P.pos); for (const D of this.doors) this._door(D, dt, A); this._clearDoorways(dt, g); this._pressure(dt, g); this._power(dt); this._oxygen(dt, g, z); this.tick?.(dt, g);
  }

  /** Nobody stands about in a doorway: someone who stopped right in front of a door walks a few metres off. Bosses and their escorts keep their own posts. */
  _clearDoorways(dt, g) {
    for (const b of g.bots.bots) {
      if (!b.alive || b.downed || b.ctl || b.state !== 'idle') { b.doorT = 0; continue; }
      const D = this.doors.find((E) => Math.abs(E.y0 - b.pos.y) < 1.5 && Math.hypot(E.x - b.pos.x, E.z - b.pos.z) < 2.2);
      if (!D || (b.doorT = (b.doorT || 0) + dt) < 1.5) { if (!D) b.doorT = 0; continue; }
      b.doorT = 0; const nav = b.mgr.nav;
      for (let n = 0; n < 8; n++) { const p = nav.randomWalkable(Math.random, b.pos.x, b.pos.z, 9); if (p && !this.doors.some((E) => Math.hypot(E.x - p.x, E.z - p.z) < 3) && b.goTo(p.x, p.z)) { b.setState('patrol'); break; } }
    }
  }

  _near(D, A, r = 1.9) { const w = D.w / 2 + 0.35; for (const p of A) { const dx = Math.abs(p.x - D.x), dz = Math.abs(p.z - D.z), dy = p.y - D.y0; if (dy < -0.9 || dy > 2) continue; if (D.axis === 'x' ? dx < w && dz < r : dz < w && dx < r) return p; } return null; }
  _door(D, dt, A) {
    const near = this._near(D, A), was = D.open; let want = !!near; if (D.L) want = D.L.allow === D && !!near; if (D.locked) want = false;
    if (want) { D.open = true; D.hold = 0.9; } else if (D.open) { D.hold -= dt; if (D.hold <= 0 || (D.L && D.L.allow !== D)) { if (!this._near(D, A, 0.5)) D.open = false; } }
    if (D.open !== was) { D.lampK = null; this.sfx(D.L ? 'sp_lockdoor' : 'sp_door', D, D.open ? 1 : 0.86, 26); }
    const lamp = D.locked ? 'deny' : D.L ? (D.L.state === 'cycle' ? 'cycle' : D.L.allow === D ? 'open' : 'ready') : D.open ? 'open' : 'ready', off = D.L || !this.K.zones[this._dz(D)]?.power || true;
    const k0 = D.k; D.k = clamp(D.k + (D.open ? dt * 2.9 : -dt * 2.1), 0, 1); if (k0 !== D.k || D.lampK !== lamp) { D.lampK = lamp; const e = D.k * D.k * (3 - 2 * D.k); setPart(D.i, e, off ? LAMP[lamp] : LAMP.off); if ((k0 > 0.55) !== (D.k > 0.55)) this._box(D, D.k <= 0.55); }
  }
  _dz(D) { return D.zi ?? (D.zi = this._zoneNear(D)); }

  /** Airlocks: the door you stand at opens; if the pressure is wrong for it the chamber is cycled first. */
  _locks(dt, pp) {
    for (const L of this.locks) {
      const r = L.rect, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, far = Math.hypot(pp.x - cx, pp.z - cz) > 34; const at = (D) => this._near(D, this.actors, 1.7);
      if (L.state === 'cycle') { L.t += dt * (far ? 8 : 1); const e = clamp(L.t / 2.6, 0, 1); L.p = lerp(L.from, L.to, e); if (e >= 1) { L.state = 'idle'; L.allow = L.to ? L.inner : L.outer; L.wait = 0; this.sfx('sp_lockready', L.allow, 1, 22); } }
      else { const good = L.p > 0.5 ? L.inner : L.outer, other = good === L.inner ? L.outer : L.inner, a = at(good), b = at(other); L.allow = good;
        // somebody left standing at the open side must not keep the other side shut for ever (the player at the open door still comes first)
        const hog = a && b && a !== b && a !== pp; L.hog = hog ? (L.hog || 0) + dt : 0;
        if (b && (!a || L.hog > 3)) { L.wait = (L.wait || 0) + dt; if (L.wait > 0.12) { L.allow = null; if (good.k <= 0.01) { L.state = 'cycle'; L.t = 0; L.from = L.p; L.to = L.p > 0.5 ? 0 : 1; this.sfx(L.to ? 'sp_fill' : 'sp_vent', { x: cx, y0: L.y0, z: cz, h: 2 }, 1, 24); this.vent?.(L); } } } else L.wait = 0; }
      this.zAir[L.zoneId] = L.p;
    }
  }

  // ---- pressure: broken outside windows empty the room until the shutter is down
  _pressure(dt, g) {
    for (const S of this.shutters) {
      if (S.pane < 0) continue; const alive = g.glass.panes[S.pane]?.alive;
      if (!alive && !S.close && S.k > 0.99) { if (S.t === 0) { const z = S.v.zone; if (!this.leaks.has(z)) this.leaks.set(z, { t: 0, S: [] }); this.leaks.get(z).S.push(S); this.breach?.(S); this.sfx('sp_breach', this._sc(S), 1, 60); } S.t += dt; if (S.t > 3.6) { S.close = true; this.sfx('sp_shutter', this._sc(S), 1, 40); } }
      if (S.close && S.k > 0) { S.k = Math.max(0, S.k - dt * 0.95); setPart(S.i, S.k * S.k * (3 - 2 * S.k), LAMP.deny); if (S.k <= 0) { S.pb.y0 = S.pbox[1]; S.pb.y1 = S.pbox[4]; } }
    }
    for (const [z, l] of this.leaks) { l.t += dt; const open = l.S.filter((s) => s.k > 0.05).length; this.zAir[z] = clamp(this.zAir[z] + (open ? -0.34 * open : 0.09) * dt, 0, 1); if (!open && this.zAir[z] >= 1) this.leaks.delete(z);
      if (open && this.zAir[z] > 0.02) for (const s of l.S) if (s.k > 0.05) { const c = this._sc(s), P = g.player, dx = c.x - P.pos.x, dy = c.y - (P.pos.y + 1), dz = c.z - P.pos.z, d = Math.hypot(dx, dy, dz); if (d < 9 && this.zoneAt(P.pos.x, P.pos.y + 0.6, P.pos.z) === z) { const f = 26 * this.zAir[z] / Math.max(1.2, d) * dt; P.vel.x += dx / d * f; P.vel.z += dz / d * f; } } }
  }
  _sc(S) { const v = S.v, c = (v.a + v.b) / 2; return { x: v.axis === 'x' ? c : v.fixed, y: (v.y0 + v.y1) / 2, y0: v.y0, z: v.axis === 'x' ? v.fixed : c, h: 1 }; }

  // ---- power groups with a flickering start
  _power(dt, now = false) {
    const Z = this.K.zones, u = U.uPow.value; if (this.powT.aux >= 0) this.powT.aux += dt;
    for (let i = 0; i < Z.length; i++) { const p = Z[i].power; let v = !i ? this.outPow ?? 1 : !p ? 1 : p === 'main' ? this.pow.main : 0; if (p === 'aux' && this.powT.aux >= 0) { const q = this.powT.aux - (Z[i].delay ?? i % 7 * 0.5); v = q <= 0 ? 0 : q > 1.5 ? 1 : (Math.sin(q * 47 + i) + Math.sin(q * 23 + i * 2) > 0.7 - q ? 0.95 : 0.06); } u[i] = now ? v : v; }
  }
  powerOn() { if (this.powT.aux < 0) { this.pow.aux = 1; this.powT.aux = 0; } }
  get powered() { return this.powT.aux >= 0; }

  // ---- oxygen
  _oxygen(dt, g, z) {
    const P = g.player, air = z ? this.zAir[z] : 0; this.airK = damp(this.airK, air, 4, dt);
    if (air > 0.5) this.o2 = Math.min(O2_MAX, this.o2 + dt * 26); else if (!P.dead) { const run = Math.hypot(P.vel.x, P.vel.z) > 4 ? 1.5 : 1; this.o2 = Math.max(0, this.o2 - dt * run); if (this.o2 <= 0) { this.chokeT = (this.chokeT || 0) - dt; if (this.chokeT <= 0) { this.chokeT = 1.6; P.health.damage('thorax', 7); P.health.damage('head', 2); g.killedBy = g.killedBy || null; this.sfx2('sp_gasp'); } } }
  }

  sfx(name, o, pitch, r) { const g = this.game, p = g.player.pos; if (Math.hypot(o.x - p.x, o.z - p.z) > r) return; g.audio.sfx(name, { pos: new THREE.Vector3(o.x, (o.y0 || 0) + (o.h || 2) * 0.6, o.z), pitch }); }
  sfx2(name, o = {}) { this.game.audio.sfx(name, o); }

  // ---------------------------------------------------------------- interaction
  interact(game, press) {
    const P = game.player, e = P.eye, f = P.forward; let best = null, bs = 1e9;
    for (const u of this.uses) { const dx = u.x - e.x, dy = u.y - e.y, dz = u.z - e.z, d = Math.hypot(dx, dy, dz); if (d > u.r + 0.8) continue; const c = (dx * f.x + dy * f.y + dz * f.z) / (d || 1); if (c < 0.72 && d > 0.8) continue; const t = u.label(this); if (t && d * (2 - c) < bs) { bs = d * (2 - c); best = { u, t }; } }
    if (!best) return ''; if (press) best.u.run(game, this); return best.t.startsWith('!') ? best.t.slice(1) : `<kbd>F</kbd> ${best.t}`;
  }
}
const PI2 = Math.PI / 2, HALLR = { x0: -18.3, z0: 37.7, x1: 18.3, z1: 66.3 };
void rand;
