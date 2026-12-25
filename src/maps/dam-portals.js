// ============================================================
// GREYZONE — 灰沢ダム: from inside a room only what lies behind its windows, doors and stair wells can be seen.
//  Every room knows the gaps in its walls, floor and ceiling (dam-rooms.js: Room.gaps). While the camera is in a room, each gap is a pyramid with
//  its tip in the eye; whatever touches neither the room nor one of the pyramids is left out of the picture: the wood, the slopes and the other houses
//  behind the walls. A line of sight out of the room always passes a gap, however many doors follow, so nothing visible is lost.
//  Shadows are not touched: walls and roofs that are out of sight still keep the sun out (see hide / the guard).
//   pick(p)              room and pyramids for an eye at p; needed once per render
//   sees(x, y, z, r)     sphere · seesBox(min, max)
//   hide(list) / show()  static meshes: gone from the main pass, back before the shadow pass
// ============================================================
import * as THREE from 'three';

const PAD = 0.1, NEAR = 0.32, SHELL = 0.5;
export class Portals {
  constructor(scene, rooms) {
    this.rooms = (rooms || []).filter((r) => r.gaps); this.on = true; this.room = null; this.any = false; this.n = 0; this.F = new Float64Array(64 * 16); this.hid = []; this.at = new THREE.Vector3(1e9, 0, 0); this.ver = 0;
    // three.js walks through the scene for the picture first and for the shadows afterwards: this object stands behind the world, and when it is asked, the picture has been listed
    const g = (this.guard = new THREE.Object3D()); g.name = 'dm-portals'; g.layers.test = () => { this.show(); return false; }; scene.add(g);
  }
  pick(p) {
    if (this.at.distanceToSquared(p) < 1e-6) return; this.at.copy(p); this.ver++; this.n = 0; this.any = false; const was = this.room, isIn = (r) => p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1 && p.y > r.y0 && p.y < r.y0 + r.h;
    const r = (this.room = was && isIn(was) ? was : this.rooms.find(isIn) || null); if (!r) return; const F = this.F;
    for (const g of r.gaps) {      // four corners in a ring; g.a = the axis it is flat in, g.f = where
      const e = Math.abs(p[g.a] - g.f); if (e < NEAR && p[g.u] > g.u0 - NEAR && p[g.u] < g.u1 + NEAR && p[g.v] > g.v0 - NEAR && p[g.v] < g.v1 + NEAR) { this.any = true; return; }
      if (e < 0.01) continue; const o = this.n * 16, C = g.c; let s = 0;
      for (let k = 0; k < 4; k++) {
        const a = C[k], b = C[(k + 1) & 3], ax = a[0] - p.x, ay = a[1] - p.y, az = a[2] - p.z, bx = b[0] - p.x, by = b[1] - p.y, bz = b[2] - p.z; let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
        if (!s) s = x * (g.m[0] - p.x) + y * (g.m[1] - p.y) + z * (g.m[2] - p.z) < 0 ? -1 : 1; F[o + k * 4] = x * s; F[o + k * 4 + 1] = y * s; F[o + k * 4 + 2] = z * s; F[o + k * 4 + 3] = -(x * p.x + y * p.y + z * p.z) * s;
      }
      if (++this.n >= 64) { this.any = true; return; }
    }
  }
  get free() { return !this.on || !this.room || this.any; }
  sees(x, y, z, r) {
    if (this.free) return true; const q = this.room, F = this.F, dx = Math.max(q.x0 - SHELL - x, 0, x - q.x1 - SHELL), dy = Math.max(q.y0 - SHELL - y, 0, y - q.y0 - q.h - SHELL), dz = Math.max(q.z0 - SHELL - z, 0, z - q.z1 - SHELL); if (dx * dx + dy * dy + dz * dz <= r * r) return true;
    for (let i = 0, o = 0; i < this.n; i++, o += 16) { let k = 0; for (; k < 16; k += 4) if (F[o + k] * x + F[o + k + 1] * y + F[o + k + 2] * z + F[o + k + 3] < -r) break; if (k === 16) return true; } return false;
  }
  seesBox(a, b) {
    if (this.free) return true; const q = this.room, F = this.F; if (b.x > q.x0 - SHELL && a.x < q.x1 + SHELL && b.y > q.y0 - SHELL && a.y < q.y0 + q.h + SHELL && b.z > q.z0 - SHELL && a.z < q.z1 + SHELL) return true;
    for (let i = 0, o = 0; i < this.n; i++, o += 16) { let k = 0; for (; k < 16; k += 4) { const x = F[o + k], y = F[o + k + 1], z = F[o + k + 2]; if (x * (x > 0 ? b.x : a.x) + y * (y > 0 ? b.y : a.y) + z * (z > 0 ? b.z : a.z) + F[o + k + 3] < 0) break; } if (k === 16) return true; } return false;
  }
  hide(list) {
    this.show(); if (this.free || !list) return; const H = this.hid; for (const m of list) { if (!m.visible) continue; const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); if (m.dmPv !== this.ver) { m.dmPv = this.ver; m.dmPs = this.seesBox(g.boundingBox.min, g.boundingBox.max); } if (!m.dmPs) { m.visible = false; H.push(m); } }
  }
  show() { const H = this.hid; if (!H.length) return; for (const m of H) m.visible = true; H.length = 0; }
}

/** Gap in the plane a = f of a room: u, v = the other two axes. */
export function gap(a, f, u, u0, u1, v, v0, v1) {
  u0 -= PAD; u1 += PAD; v0 -= PAD; v1 += PAD; const P = (s, t) => { const q = { [a]: f, [u]: s, [v]: t }; return [q.x, q.y, q.z]; };
  return { a, f, u, v, u0, u1, v0, v1, c: [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)], m: P((u0 + u1) / 2, (v0 + v1) / 2) };
}
