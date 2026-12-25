// ============================================================
// GREYZONE — 灰沢ダム: from inside a room only what lies behind its windows, doors and stair wells can be seen.
//  Every room knows the gaps in its walls, floor and ceiling (dam-rooms.js: Room.gaps). While the camera is in a room, each gap is a pyramid with
//  its tip in the eye; whatever touches neither the room nor one of the pyramids is left out of the picture: the wood, the slopes and the other houses
//  behind the walls. A gap that leads into another room is followed once more: there one sees that room, and what lies behind its own gaps.
//  In a doorway the rooms on both sides count as one.
//  Large merged meshes are judged by the boxes of their parts (cells of some 8 m, counted out a little per frame: work), also against the sides of the picture.
//  Shadows are not touched: walls and roofs that are out of sight still keep the sun out (see hide / the guard).
//   pick(cam)              room and pyramids for the eye of a camera, and which of them lie in the picture; needed once per render
//   sees(x, y, z, r)       sphere · seesBox(x0, y0, z0, x1, y1, z1)
//   thing(o, pad)          keep an eye on something that stands still as a whole (a door, the water): its box may be larger than it is by pad
//   hide(meshes, boxes) / show()   static meshes, things and loot boxes: gone from the main pass, back before the shadow pass
// ============================================================
import * as THREE from 'three';

const PAD = 0.1, NEAR = 0.45, SHELL = 0.5, MAXV = 220, CELL = 8, LAYER = 5, _m = new THREE.Matrix4(), _f = new THREE.Frustum(), _b = new THREE.Box3(), _p = new THREE.Vector3();
const inside = (r, x, y, z, e = 0) => x > r.x0 - e && x < r.x1 + e && z > r.z0 - e && z < r.z1 + e && y > r.y0 - e && y < r.y0 + r.h + e;
const lo = (r, a) => r[a + '0'], hi = (r, a) => (a === 'y' ? r.y0 + r.h : r[a + '1']);

export class Portals {
  constructor(scene, rooms) {
    this.rooms = (rooms || []).filter((r) => r.gaps); this.on = true; this.room = null; this.any = false; this.set = []; this.hid = []; this.at = new THREE.Vector3(1e9, 0, 0); this.ver = 0;
    this.F = new Float64Array(MAXV * 32); this.N = new Uint8Array(MAXV); this.B = new Array(MAXV).fill(null); this.C = new Array(MAXV).fill(null); this.act = []; this.n = 0; this.S = new Float64Array(16); this.todo = null; this.things = []; this.inst = [];      // volumes: up to 8 planes each, and the room they end in
    // the room behind each gap, if the gap opens into nothing else
    for (const r of this.rooms) for (const g of r.gaps) {
      const s = g.f > (lo(r, g.a) + hi(r, g.a)) / 2 ? 1 : -1, q = { [g.a]: g.f + s * 0.75, [g.u]: (g.u0 + g.u1) / 2, [g.v]: (g.v0 + g.v1) / 2 }, E = 0.3; g.s = s;
      g.to = this.rooms.find((b) => b !== r && inside(b, q.x, q.y, q.z) && g.u0 > lo(b, g.u) - E && g.u1 < hi(b, g.u) + E && g.v0 > lo(b, g.v) - E && g.v1 < hi(b, g.v) + E) || null;
    }
    // three.js walks through the scene for the picture first and for the shadows afterwards: this object stands behind the world, and when it is asked, the picture has been listed
    const g = (this.guard = new THREE.Object3D()); g.name = 'dm-portals'; g.layers.test = () => { this.show(); return false; }; scene.add(g);
  }
  /** Four planes from the eye through the edges of a gap, written at o. */
  _pyr(p, g, o) {
    const F = this.F, C = g.c; let s = 0;
    for (let k = 0; k < 4; k++, o += 4) {
      const a = C[k], b = C[(k + 1) & 3], ax = a[0] - p.x, ay = a[1] - p.y, az = a[2] - p.z, bx = b[0] - p.x, by = b[1] - p.y, bz = b[2] - p.z; let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      if (!s) s = x * (g.m[0] - p.x) + y * (g.m[1] - p.y) + z * (g.m[2] - p.z) < 0 ? -1 : 1; F[o] = x * s; F[o + 1] = y * s; F[o + 2] = z * s; F[o + 3] = -(x * p.x + y * p.y + z * p.z) * s;
    }
  }
  _add(n, room, c = null) { this.N[this.n] = n; this.B[this.n] = room; this.C[this.n] = c; if (++this.n >= MAXV) { this.any = true; this.n = MAXV - 1; } }
  pick(cam) {
    _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const S = this.S, A = this.act; for (let k = 0; k < 4; k++) { const q = _f.planes[k]; q.normal.toArray(S, k * 4); S[k * 4 + 3] = q.constant; }
    this._eye(_p.setFromMatrixPosition(cam.matrixWorld)); A.length = 0; if (this.free) return;
    for (let i = 0; i < this.n; i++) {      // only what is in the picture has to be asked
      const q = this.B[i], c = this.C[i]; let on = !q || this._in(q.x0 - SHELL, q.y0 - SHELL, q.z0 - SHELL, q.x1 + SHELL, q.y0 + q.h + SHELL, q.z1 + SHELL);
      if (on && c) for (let k = 0; k < 16 && on; k += 4) on = c.some((e) => S[k] * e[0] + S[k + 1] * e[1] + S[k + 2] * e[2] + S[k + 3] >= 0); if (on) A.push(i);
    }
  }
  _eye(p) {
    if (this.at.distanceToSquared(p) < 1e-6) return; this.at.copy(p); this.ver++; this.n = 0; this.any = false; const was = this.room, S = this.set; S.length = 0;
    const r = (this.room = was && inside(was, p.x, p.y, p.z) ? was : this.rooms.find((q) => inside(q, p.x, p.y, p.z)) || (was && inside(was, p.x, p.y, p.z, 0.32) ? was : null)); if (!r) return; S.push(r);
    const near = (g) => Math.abs(p[g.a] - g.f) < NEAR && p[g.u] > g.u0 - NEAR && p[g.u] < g.u1 + NEAR && p[g.v] > g.v0 - NEAR && p[g.v] < g.v1 + NEAR;
    for (let i = 0; i < S.length; i++) for (const g of S[i].gaps) if (near(g)) { if (!g.to || S.length > 5) { this.any = true; return; } if (!S.includes(g.to)) S.push(g.to); }      // in a doorway: the next room belongs to this one
    if (S.length === 1 && !inside(r, p.x, p.y, p.z)) { this.any = true; return; }
    const F = this.F; for (const q of S) {
      this._add(0, q);
      for (const g of q.gaps) {
        if (S.includes(g.to) || near(g) || Math.abs(p[g.a] - g.f) < 0.01) continue; const o = this.n * 32; this._pyr(p, g, o); const B = g.to; if (!B) { this._add(4, null, g.c); if (this.any) return; continue; }
        const P = F.slice(o, o + 16); this._add(4, B, g.c); if (this.any) return;
        for (const h of B.gaps) {
          if (h.a === g.a && Math.abs(h.f - g.f) < 0.8 && h.s === -g.s) continue; if (h.a === g.a && (h.f - p[g.a]) * g.s <= 0.01) continue; if (h.a !== g.a && Math.abs(p[h.a] - h.f) < 0.01) continue;
          let out = false; for (let k = 0; k < 16 && !out; k += 4) out = h.c.every((c) => P[k] * c[0] + P[k + 1] * c[1] + P[k + 2] * c[2] + P[k + 3] < 0); if (out) continue;      // not to be seen through g
          const e = this.n * 32; F.set(P, e); this._pyr(p, h, e + 16); this._add(8, null, h.c); if (this.any) return;
        }
      }
    }
  }
  get free() { return !this.on || !this.room || this.any; }
  sees(x, y, z, r) {
    if (this.free) return true; const F = this.F;
    for (const i of this.act) {
      const q = this.B[i], o = i * 32; if (q) { const dx = Math.max(q.x0 - SHELL - x, 0, x - q.x1 - SHELL), dy = Math.max(q.y0 - SHELL - y, 0, y - q.y0 - q.h - SHELL), dz = Math.max(q.z0 - SHELL - z, 0, z - q.z1 - SHELL); if (dx * dx + dy * dy + dz * dz > r * r) continue; }
      const e = this.N[i] * 4; let k = 0; for (; k < e; k += 4) if (F[o + k] * x + F[o + k + 1] * y + F[o + k + 2] * z + F[o + k + 3] < -r) break; if (k === e) return true;
    } return false;
  }
  seesBox(ax, ay, az, bx, by, bz) {
    if (this.free) return true; const F = this.F;
    for (const i of this.act) {
      const q = this.B[i], o = i * 32; if (q && !(bx > q.x0 - SHELL && ax < q.x1 + SHELL && by > q.y0 - SHELL && ay < q.y0 + q.h + SHELL && bz > q.z0 - SHELL && az < q.z1 + SHELL)) continue;
      const e = this.N[i] * 4; let k = 0; for (; k < e; k += 4) { const x = F[o + k], y = F[o + k + 1], z = F[o + k + 2]; if (x * (x > 0 ? bx : ax) + y * (y > 0 ? by : ay) + z * (z > 0 ? bz : az) + F[o + k + 3] < 0) break; } if (k === e) return true;
    } return false;
  }
  _in(ax, ay, az, bx, by, bz) { const S = this.S; for (let k = 0; k < 16; k += 4) { const x = S[k], y = S[k + 1], z = S[k + 2]; if (x * (x > 0 ? bx : ax) + y * (y > 0 ? by : ay) + z * (z > 0 ? bz : az) + S[k + 3] < 0) return false; } return true; }
  thing(o, pad = 0, y0 = null, y1 = null) {
    o.updateMatrixWorld(true); _b.setFromObject(o); if (_b.isEmpty()) return; const a = _b.min, b = _b.max, p = o.position;
    this.things.push({ o, x: p.x, z: p.z, b: [a.x - pad, y0 ?? a.y - pad, a.z - pad, b.x + pad, y1 ?? b.y + pad, b.z + pad] });
  }
  hide(list, boxes) {
    this.show(); if (!this.on) return; const H = this.hid;
    if (list) for (const m of list) {
      if (!m.visible) continue; const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); const a = g.boundingBox.min, b = g.boundingBox.max, C = m.dmCells; let v = this._in(a.x, a.y, a.z, b.x, b.y, b.z) && this.seesBox(a.x, a.y, a.z, b.x, b.y, b.z);
      if (v && C) { v = false; for (let i = 0; i < C.length; i += 6) if (this._in(C[i], C[i + 1], C[i + 2], C[i + 3], C[i + 4], C[i + 5]) && this.seesBox(C[i], C[i + 1], C[i + 2], C[i + 3], C[i + 4], C[i + 5])) { v = true; if (i) { for (let k = 0; k < 6; k++) { const t = C[k]; C[k] = C[i + k]; C[i + k] = t; } } break; } }      // the part that was seen is asked first next time
      if (!v) { m.visible = false; H.push(m); }
    }
    for (const m of this.inst) if (m.count === 0 && m.visible) { m.visible = false; H.push(m); }      // nothing to draw: spare the set-up
    if (!this.free) for (const t of this.things) { const o = t.o, b = t.b; if (!o.visible || o.position.x !== t.x || o.position.z !== t.z) continue; if (!this._in(b[0], b[1], b[2], b[3], b[4], b[5]) || !this.seesBox(b[0], b[1], b[2], b[3], b[4], b[5])) { o.visible = false; H.push(o); } }
    if (boxes && !this.free) for (const c of boxes) { const m = c.model, p = c.pos; if (m?.visible && p && !this.sees(p.x, p.y + 0.8, p.z, 1.5)) { m.visible = false; H.push(m); } }
  }
  show() { const H = this.hid; if (!H.length) return; for (const m of H) m.visible = true; H.length = 0; }
  /** Count out the parts of the large meshes, ms milliseconds at a time. */
  work(list, ms = 1) {
    if (this.done === list) return; if (!this.todo || this.todoOf !== list) { this.todoOf = list; this.todo = count(list.slice()); }
    const t = performance.now(); do { if (this.todo.next().done) { this.done = list; this.todo = null; return; } } while (performance.now() - t < ms);
  }
}

/** Boxes of the parts of each mesh (cells of CELL × LAYER × CELL m, by the middle of the triangles). Yields every 3000 triangles. */
function* count(list) {
  for (const m of list) {
    if (m.dmCells !== undefined) continue; m.dmCells = null; const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); const a = g.boundingBox.min, b = g.boundingBox.max, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; if (Math.max(dx, dy, dz) < 12) continue;
    const A = g.attributes.position, I = g.index?.array, s0 = Math.max(0, g.drawRange.start), n0 = Math.min(g.index ? g.index.count : A.count, g.drawRange.start + g.drawRange.count), nx = Math.min(30, Math.ceil(dx / CELL)), ny = Math.min(20, Math.ceil(dy / LAYER)), nz = Math.min(30, Math.ceil(dz / CELL)), G = new Map(); if (A.isInterleavedBufferAttribute || A.normalized) continue; const P = A.array, w = A.itemSize; let k = 0;
    for (let i = s0; i + 2 < n0; i += 3) {
      const u = (I ? I[i] : i) * w, v = (I ? I[i + 1] : i + 1) * w, q = (I ? I[i + 2] : i + 2) * w, x0 = P[u], y0 = P[u + 1], z0 = P[u + 2], x1 = P[v], y1 = P[v + 1], z1 = P[v + 2], x2 = P[q], y2 = P[q + 1], z2 = P[q + 2];
      const cx = Math.min(nx - 1, Math.max(0, Math.floor((((x0 + x1 + x2) / 3 - a.x) / (dx || 1)) * nx))), cy = Math.min(ny - 1, Math.max(0, Math.floor((((y0 + y1 + y2) / 3 - a.y) / (dy || 1)) * ny))), cz = Math.min(nz - 1, Math.max(0, Math.floor((((z0 + z1 + z2) / 3 - a.z) / (dz || 1)) * nz))), key = (cx * 32 + cy) * 32 + cz;
      let c = G.get(key); if (!c) G.set(key, (c = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9])); c[0] = Math.min(c[0], x0, x1, x2); c[1] = Math.min(c[1], y0, y1, y2); c[2] = Math.min(c[2], z0, z1, z2); c[3] = Math.max(c[3], x0, x1, x2); c[4] = Math.max(c[4], y0, y1, y2); c[5] = Math.max(c[5], z0, z1, z2); if (++k % 3000 === 0) yield;
    }
    if (G.size > 1) { const C = new Float32Array(G.size * 6); let i = 0; for (const c of G.values()) { for (let j = 0; j < 6; j++) C[i + j] = c[j] + (j < 3 ? -0.02 : 0.02); i += 6; } m.dmCells = C; } yield;
  }
}

/** Gap in the plane a = f of a room: u, v = the other two axes. */
export function gap(a, f, u, u0, u1, v, v0, v1) {
  u0 -= PAD; u1 += PAD; v0 -= PAD; v1 += PAD; const P = (s, t) => { const q = { [a]: f, [u]: s, [v]: t }; return [q.x, q.y, q.z]; };
  return { a, f, u, v, u0, u1, v0, v1, c: [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)], m: P((u0 + u1) / 2, (v0 + v1) / 2) };
}
