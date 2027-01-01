// Axis-aligned box world: character collision, raycasts, navigation grid.
import { terrainH, rayTerrain, terrainNormal } from './terrain.js';

/** Pseudo-box returned by raycast when the ray hits the ground / hills. */
export const TERRAIN = { mat: 'dirt', terrain: true, x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0 };

const CELL = 8;
const ORIGIN = -224;
const GN = 56; // 56*8 = 448m

export class Physics {
  constructor() {
    this.boxes = [];
    this.cells = new Array(GN * GN);
    for (let i = 0; i < this.cells.length; i++) this.cells[i] = [];
    this.stamp = 0;
  }

  /** mat: concrete|metal|wood|dirt|glass|flesh. opts.thin = bullets pass with chance; opts.noBullet = ignore for bullets */
  addBox(x0, y0, z0, x1, y1, z1, mat = 'concrete', opts = {}) {
    const b = {
      x0: Math.min(x0, x1), y0: Math.min(y0, y1), z0: Math.min(z0, z1),
      x1: Math.max(x0, x1), y1: Math.max(y0, y1), z1: Math.max(z0, z1),
      mat, noBullet: !!opts.noBullet, noNav: !!opts.noNav, s: 0,
    };
    this.boxes.push(b);
    const cx0 = this.ci(b.x0), cx1 = this.ci(b.x1), cz0 = this.ci(b.z0), cz1 = this.ci(b.z1);
    for (let cz = cz0; cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) this.cells[cz * GN + cx].push(b);
    return b;
  }

  /** Push a box sideways (furniture that is moved to its wall while a map is built, src/maps/to-wall.js). */
  shift(b, dx, dz) {
    const each = (f) => { for (let z = this.ci(b.z0); z <= this.ci(b.z1); z++) for (let x = this.ci(b.x0); x <= this.ci(b.x1); x++) f(this.cells[z * GN + x]); };
    each((c) => { const i = c.indexOf(b); if (i >= 0) c.splice(i, 1); }); b.x0 += dx; b.x1 += dx; b.z0 += dz; b.z1 += dz; each((c) => c.push(b));
  }
  /** Take these boxes out of the world again. */
  drop(L) { const S = new Set(L); this.boxes = this.boxes.filter((b) => !S.has(b)); for (const b of L) for (let z = this.ci(b.z0); z <= this.ci(b.z1); z++) for (let x = this.ci(b.x0); x <= this.ci(b.x1); x++) { const c = this.cells[z * GN + x], i = c.indexOf(b); if (i >= 0) c.splice(i, 1); } }

  ci(v) { return Math.max(0, Math.min(GN - 1, Math.floor((v - ORIGIN) / CELL))); }

  /** Boxes overlapping the XZ square around (x,z) with half-size r. */
  near(x, z, r, out = []) {
    out.length = 0;
    const st = ++this.stamp;
    const cx0 = this.ci(x - r), cx1 = this.ci(x + r), cz0 = this.ci(z - r), cz1 = this.ci(z + r);
    for (let cz = cz0; cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) {
      for (const b of this.cells[cz * GN + cx]) {
        if (b.s === st) continue; b.s = st;
        if (b.x1 < x - r || b.x0 > x + r || b.z1 < z - r || b.z0 > z + r) continue;
        out.push(b);
      }
    }
    return out;
  }

  /** Is the vertical cylinder (x,z,r) between heights y0..y1 free of boxes? */
  free(x, z, r, y0, y1) {
    const list = this.near(x, z, r, this._tmpF || (this._tmpF = []));
    for (const b of list) {
      if (b.y1 <= y0 || b.y0 >= y1) continue;
      const px = Math.max(b.x0, Math.min(x, b.x1)), pz = Math.max(b.z0, Math.min(z, b.z1));
      if ((x - px) ** 2 + (z - pz) ** 2 < r * r) return false;
    }
    return true;
  }

  /** Highest walkable surface under circle (x,z,r) that is <= footY + step. */
  groundAt(x, z, r, footY, step = 0.55) {
    let g = terrainH(x, z);
    const list = this.near(x, z, r, this._tmp || (this._tmp = []));
    for (const b of list) {
      if (b.y1 > footY + step) continue;
      // circle vs rect overlap
      const px = Math.max(b.x0, Math.min(x, b.x1)), pz = Math.max(b.z0, Math.min(z, b.z1));
      const dx = x - px, dz = z - pz;
      if (dx * dx + dz * dz > r * r) continue;
      if (b.y1 > g) g = b.y1;
    }
    return g;
  }

  /** Is there something over a floor at y that a body of this height would have its head in? */
  lowRoof(x, z, y, height) { for (const b of this.near(x, z, 0.12, this._tmpR || (this._tmpR = []))) if (b.y0 > y + 0.6 && b.y0 < y + height - 0.03 && b.y1 > y + 0.7) return true; return false; }

  /** Is the middle of a body at (x, z) in a box already? */
  inside(x, y, z, height, step) { for (const b of this.near(x, z, 0.01, this._tmpI || (this._tmpI = []))) if (b.y1 > y + step && b.y0 < y + height && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) return true; return false; }

  /** Does something that stops a person stand between two places (one step of a body, feet at y)? */
  walled(x0, y, z0, x1, z1, height, step, ignore = null) {
    const dx = x1 - x0, dz = z1 - z0, d = Math.hypot(dx, dz); if (d < 1e-4) return false;
    for (const h of [step + 0.04, Math.min(height - 0.06, 1.15)]) { const hit = this.raycast(x0, y + h, z0, dx / d, 0, dz / d, d, ignore, true); if (hit && !hit.box.terrain) return true; }
    return false;
  }

  /** One horizontal step of moveCharacter: go, then slide out of the walls. Returns the boxes around. */
  slide(pos, vel, dt, radius, height, step) {
    pos.x += vel.x * dt; pos.z += vel.z * dt;
    const list = this.near(pos.x, pos.z, radius + 1, this._tmp2 || (this._tmp2 = []));
    for (let iter = 0; iter < 2; iter++) {
      for (const b of list) {
        if (b.y1 <= pos.y + step || b.y0 >= pos.y + height) continue; // floor-ish or above head
        const px = Math.max(b.x0, Math.min(pos.x, b.x1)), pz = Math.max(b.z0, Math.min(pos.z, b.z1));
        let dx = pos.x - px, dz = pos.z - pz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= radius * radius) continue;
        if (d2 < 1e-8 && b.y0 > pos.y + 0.9) continue;      // under it, only the head is in it (a tent roof, a shelf): that must not throw anybody out sideways
        if (d2 < 1e-8) {
          // center inside box: push out along the shallowest axis that does not lead through a wall
          const out = [[pos.x - b.x0, b.x0 - radius, pos.z], [b.x1 - pos.x, b.x1 + radius, pos.z], [pos.z - b.z0, pos.x, b.z0 - radius], [b.z1 - pos.z, pos.x, b.z1 + radius]].sort((p, q) => p[0] - q[0]);
          const to = out.find((o) => !this.walled(pos.x, pos.y, pos.z, o[1], o[2], height, step, b)) || out[0]; pos.x = to[1]; pos.z = to[2];
          continue;
        }
        const d = Math.sqrt(d2), push = radius - d;
        dx /= d; dz /= d;
        pos.x += dx * push; pos.z += dz * push;
        const vn = vel.x * dx + vel.z * dz;
        if (vn < 0) { vel.x -= vn * dx; vel.z -= vn * dz; }
      }
    }
    return list;
  }

  /**
   * Move a vertical cylinder (feet at pos). Mutates pos & vel. Returns { grounded, hitCeil }.
   */
  moveCharacter(pos, vel, dt, radius, height, step = 0.55) {
    // horizontal: in steps shorter than the radius, or a slow frame carries the middle of the body to the far side of a thin wall and it is pushed out there
    const x0 = pos.x, z0 = pos.z, wx = x0 + vel.x * dt, wz = z0 + vel.z * dt;
    const n = Math.min(24, Math.ceil((Math.hypot(vel.x, vel.z) * dt) / (radius * 0.6)) || 1);
    for (let i = 1; i < n; i++) this.slide(pos, vel, dt / n, radius, height, step);
    const list = this.slide(pos, vel, dt / n, radius, height, step);
    // squeezed between things, one of them can press the body through the other (a chest against a tent wall): such a step is not made at all
    if ((pos.x !== wx || pos.z !== wz) && !this.inside(x0, pos.y, z0, height, step) && this.walled(x0, pos.y, z0, pos.x, pos.z, height, step)) { pos.x = x0; pos.z = z0; vel.x = vel.z = 0; }
    // vertical
    let grounded = false, hitCeil = false;
    let g = this.groundAt(pos.x, pos.z, radius * 0.7, pos.y, step);
    // no room for the head up there (a chest under a tent roof): the step up is not made
    if (g > pos.y + 0.05 && (pos.x !== x0 || pos.z !== z0) && this.lowRoof(pos.x, pos.z, g, height) && !this.lowRoof(x0, z0, pos.y, height)) { pos.x = x0; pos.z = z0; vel.x = vel.z = 0; g = Math.min(pos.y, this.groundAt(x0, z0, radius * 0.7, pos.y, step)); }
    pos.y += vel.y * dt;
    if (pos.y <= g) {
      pos.y = g;
      if (vel.y <= 0) { grounded = true; vel.y = 0; }
    } else if (pos.y - g < 0.32 && vel.y <= 0 && vel.y > -2.5) { grounded = true; pos.y = g; vel.y = 0; } // stick to stairs/slopes
    // ceiling
    if (vel.y > 0) {
      for (const b of list) {
        if (b.y0 < pos.y + height && b.y0 > pos.y + height - 0.5) {
          const px = Math.max(b.x0, Math.min(pos.x, b.x1)), pz = Math.max(b.z0, Math.min(pos.z, b.z1));
          if ((pos.x - px) ** 2 + (pos.z - pz) ** 2 < radius * radius * 0.5) { vel.y = 0; hitCeil = true; break; }
        }
      }
    }
    return { grounded, hitCeil };
  }

  /** Many shadow rays over boxes that do not move meanwhile (baked light): fn(ox, oy, oz, dx, dy, dz, max, ground) → is anything in between? Same rules as raycast(), several times faster: flat arrays, stops at the first hit, tries the last blocker first. */
  occlusion() {
    const all = new Map(), D = [], at = new Int32Array(GN * GN + 1), L = [];
    for (let c = 0; c < GN * GN; c++) { at[c] = L.length; for (const b of this.cells[c]) { if (b.noBullet) continue; let i = all.get(b); if (i === undefined) { all.set(b, i = all.size); D.push(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1); } L.push(i); } } at[GN * GN] = L.length;
    const B = new Float64Array(D), list = new Int32Array(L), seen = new Int32Array(all.size), recent = [-1, -1, -1, -1]; let st = 0, ri = 0;
    const hit = (i, ox, oy, oz, ix, iy, iz, max) => {
      const k = i * 6; let lo = 0, hi = max, a = (B[k] - ox) * ix, b = (B[k + 3] - ox) * ix; if (a > b) { const t = a; a = b; b = t; } if (a > lo) lo = a; if (b < hi) hi = b; if (lo > hi) return false;
      a = (B[k + 1] - oy) * iy; b = (B[k + 4] - oy) * iy; if (a > b) { const t = a; a = b; b = t; } if (a > lo) lo = a; if (b < hi) hi = b; if (lo > hi) return false;
      a = (B[k + 2] - oz) * iz; b = (B[k + 5] - oz) * iz; if (a > b) { const t = a; a = b; b = t; } if (a > lo) lo = a; if (b < hi) hi = b; return lo <= hi && lo > 0;      // lo = 0: the ray starts inside this box
    };
    return (ox, oy, oz, dx, dy, dz, max, ground = true) => {
      if (Math.abs(dx) < 1e-9) dx = 1e-9; if (Math.abs(dy) < 1e-9) dy = 1e-9; if (Math.abs(dz) < 1e-9) dz = 1e-9; const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; st++;
      for (let r = 0; r < 4; r++) { const i = recent[r]; if (i >= 0 && seen[i] !== st) { seen[i] = st; if (hit(i, ox, oy, oz, ix, iy, iz, max)) return true; } }
      let cx = this.ci(ox), cz = this.ci(oz); const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, ddx = Math.abs(CELL * ix), ddz = Math.abs(CELL * iz); let tx = (ORIGIN + (cx + (dx > 0 ? 1 : 0)) * CELL - ox) * ix, tz = (ORIGIN + (cz + (dz > 0 ? 1 : 0)) * CELL - oz) * iz;
      for (let g = 0; g < 200 && cx >= 0 && cz >= 0 && cx < GN && cz < GN; g++) {
        const c = cz * GN + cx; for (let e = at[c]; e < at[c + 1]; e++) { const i = list[e]; if (seen[i] === st) continue; seen[i] = st; if (hit(i, ox, oy, oz, ix, iy, iz, max)) { recent[ri = (ri + 1) & 3] = i; return true; } }
        if (tx < tz) { if (tx > max) break; tx += ddx; cx += sx; } else { if (tz > max) break; tz += ddz; cz += sz; }
      }
      return ground && rayTerrain(ox, oy, oz, dx, dy, dz, max) !== null;
    };
  }

  /** Ray vs boxes (DDA over grid). body: also what stops a person but not a round (chain-link, handrails). Returns { t, box, nx, ny, nz } or null. */
  raycast(ox, oy, oz, dx, dy, dz, maxDist, ignore = null, body = false) {
    const st = ++this.stamp;
    let best = null, bestT = maxDist;
    // DDA
    let cx = this.ci(ox), cz = this.ci(oz);
    const stepX = dx > 0 ? 1 : -1, stepZ = dz > 0 ? 1 : -1;
    const tDeltaX = dx !== 0 ? Math.abs(CELL / dx) : Infinity;
    const tDeltaZ = dz !== 0 ? Math.abs(CELL / dz) : Infinity;
    const nextX = ORIGIN + (cx + (dx > 0 ? 1 : 0)) * CELL, nextZ = ORIGIN + (cz + (dz > 0 ? 1 : 0)) * CELL;
    let tMaxX = dx !== 0 ? (nextX - ox) / dx : Infinity;
    let tMaxZ = dz !== 0 ? (nextZ - oz) / dz : Infinity;
    let tCell = 0;
    for (let guard = 0; guard < 200; guard++) {
      if (cx < 0 || cz < 0 || cx >= GN || cz >= GN) break;
      for (const b of this.cells[cz * GN + cx]) {
        if (b.s === st || b === ignore || (b.noBullet && !body)) continue; b.s = st;
        const r = rayBox(ox, oy, oz, dx, dy, dz, b, bestT);
        if (r && r.t < bestT) { bestT = r.t; best = r; best.box = b; }
      }
      if (best && best.t <= Math.min(tMaxX, tMaxZ)) break;
      if (tMaxX < tMaxZ) { tCell = tMaxX; tMaxX += tDeltaX; cx += stepX; }
      else { tCell = tMaxZ; tMaxZ += tDeltaZ; cz += stepZ; }
      if (tCell > bestT) break;
    }
    // ground / hills
    const tt = rayTerrain(ox, oy, oz, dx, dy, dz, bestT);
    if (tt !== null && tt < bestT) {
      const hx = ox + dx * tt, hz = oz + dz * tt;
      const [nx, ny, nz] = terrainNormal(hx, hz);
      best = { t: tt, nx, ny, nz, box: TERRAIN };
    }
    return best;
  }

  los(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < 1e-4) return true;
    return !this.raycast(ax, ay, az, dx / d, dy / d, dz / d, d - 0.05);
  }
}

function rayBox(ox, oy, oz, dx, dy, dz, b, maxT) {
  let tmin = 0, tmax = maxT, nAxis = -1, nSign = 0;
  // X
  if (Math.abs(dx) < 1e-9) { if (ox < b.x0 || ox > b.x1) return null; }
  else {
    let t1 = (b.x0 - ox) / dx, t2 = (b.x1 - ox) / dx, s = -1;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; s = 1; }
    if (t1 > tmin) { tmin = t1; nAxis = 0; nSign = s; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  if (Math.abs(dy) < 1e-9) { if (oy < b.y0 || oy > b.y1) return null; }
  else {
    let t1 = (b.y0 - oy) / dy, t2 = (b.y1 - oy) / dy, s = -1;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; s = 1; }
    if (t1 > tmin) { tmin = t1; nAxis = 1; nSign = s; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  if (Math.abs(dz) < 1e-9) { if (oz < b.z0 || oz > b.z1) return null; }
  else {
    let t1 = (b.z0 - oz) / dz, t2 = (b.z1 - oz) / dz, s = -1;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; s = 1; }
    if (t1 > tmin) { tmin = t1; nAxis = 2; nSign = s; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  if (nAxis < 0) return null; // origin inside box
  return { t: tmin, nx: nAxis === 0 ? nSign : 0, ny: nAxis === 1 ? nSign : 0, nz: nAxis === 2 ? nSign : 0 };
}

// ------------------------------------------------------------------
// Navigation grid + A*
export class NavGrid {
  constructor(physics, half = 172, res = 1) {
    this.half = half; this.res = res;
    this.n = Math.ceil((half * 2) / res);
    this.walk = new Uint8Array(this.n * this.n);
    const infl = 0.45;
    for (let j = 0; j < this.n; j++) for (let i = 0; i < this.n; i++) {
      const x = -half + (i + 0.5) * res, z = -half + (j + 0.5) * res;
      let ok = 1;
      for (const b of physics.near(x, z, res * 0.5 + infl)) {
        if (b.noNav) continue;
        if (b.y1 > 0.32 && b.y0 < 1.7) { ok = 0; break; }
      }
      this.walk[j * this.n + i] = ok;
    }
    this.g = new Float32Array(this.n * this.n);
    this.par = new Int32Array(this.n * this.n);
    this.closed = new Uint32Array(this.n * this.n);
    this.open = new Uint32Array(this.n * this.n);
    this.gen = 1;
  }

  idx(x, z) {
    const i = Math.floor((x + this.half) / this.res), j = Math.floor((z + this.half) / this.res);
    if (i < 0 || j < 0 || i >= this.n || j >= this.n) return -1;
    return j * this.n + i;
  }
  center(k) { return { x: -this.half + ((k % this.n) + 0.5) * this.res, z: -this.half + (Math.floor(k / this.n) + 0.5) * this.res }; }
  walkable(x, z) { const k = this.idx(x, z); return k >= 0 && this.walk[k] === 1; }

  /** Can one get to this place on foot from the drop points `from` ([{x, z}])? Worked out once per map, with the locked doors shut: a climb over a fence may be a short cut, never a way off the map or into a locked room. */
  reachable(x, z, from, r = 1) {
    if (!this.reach) {
      const n = this.n, W = this.walk, R = this.reach = new Uint8Array(n * n), q = [];
      for (const p of from || []) { const k = this.nearestWalkable(p.x, p.z, 12); if (k >= 0 && !R[k]) { R[k] = 1; q.push(k); } }
      while (q.length) { const k = q.pop(), i = k % n; for (const [t, ok] of [[k - 1, i > 0], [k + 1, i < n - 1], [k - n, k >= n], [k + n, k < n * (n - 1)]]) if (ok && W[t] && !R[t]) { R[t] = 1; q.push(t); } }
    }
    const i0 = Math.floor((x + this.half) / this.res), j0 = Math.floor((z + this.half) / this.res);
    for (let j = Math.max(0, j0 - r); j <= Math.min(this.n - 1, j0 + r); j++) for (let i = Math.max(0, i0 - r); i <= Math.min(this.n - 1, i0 + r); i++) if (this.reach[j * this.n + i]) return true;
    return false;
  }

  nearestWalkable(x, z, maxR = 8) {
    const k0 = this.idx(x, z);
    if (k0 >= 0 && this.walk[k0]) return k0;
    const i0 = Math.floor((x + this.half) / this.res), j0 = Math.floor((z + this.half) / this.res);
    for (let r = 1; r <= maxR; r++) {
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        if (Math.abs(di) !== r && Math.abs(dj) !== r) continue;
        const i = i0 + di, j = j0 + dj;
        if (i < 0 || j < 0 || i >= this.n || j >= this.n) continue;
        const k = j * this.n + i;
        if (this.walk[k]) return k;
      }
    }
    return -1;
  }

  lineWalkable(ax, az, bx, bz) {
    const d = Math.hypot(bx - ax, bz - az);
    const steps = Math.ceil(d / (this.res * 0.5));
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      if (!this.walkable(ax + (bx - ax) * t, az + (bz - az) * t)) return false;
    }
    return true;
  }

  /** A* path: returns array of {x,z} (smoothed) or null. maxNodes caps work. */
  findPath(sx, sz, tx, tz, maxNodes = 12000) {
    const s = this.nearestWalkable(sx, sz), t = this.nearestWalkable(tx, tz);
    if (s < 0 || t < 0) return null;
    if (s === t) return [this.center(t)];
    const n = this.n, gen = ++this.gen;
    const heap = new MinHeap();
    const tc = this.center(t);
    const H = (k) => { const c = this.center(k); const dx = Math.abs(c.x - tc.x), dz = Math.abs(c.z - tc.z); return (dx + dz) + (1.4142 - 2) * Math.min(dx, dz); };
    this.g[s] = 0; this.open[s] = gen; this.par[s] = -1;
    heap.push(s, H(s));
    let found = false, count = 0;
    while (heap.size) {
      const k = heap.pop();
      if (k === t) { found = true; break; }
      if (this.closed[k] === gen) continue;
      this.closed[k] = gen;
      if (++count > maxNodes) break;
      const i = k % n, j = (k / n) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= n || nj >= n) continue;
        const nk = nj * n + ni;
        if (!this.walk[nk] || this.closed[nk] === gen) continue;
        if (di && dj && (!this.walk[j * n + ni] || !this.walk[nj * n + i])) continue; // no corner cutting
        const ng = this.g[k] + (di && dj ? 1.4142 : 1);
        if (this.open[nk] !== gen || ng < this.g[nk]) {
          this.open[nk] = gen; this.g[nk] = ng; this.par[nk] = k;
          heap.push(nk, ng + H(nk));
        }
      }
    }
    if (!found) return null;
    const raw = [];
    for (let k = t; k !== -1; k = this.par[k]) raw.push(this.center(k));
    raw.reverse();
    // string pulling
    const out = [raw[0]];
    let a = 0;
    while (a < raw.length - 1) {
      let b = raw.length - 1;
      while (b > a + 1 && !this.lineWalkable(raw[a].x, raw[a].z, raw[b].x, raw[b].z)) b--;
      out.push(raw[b]); a = b;
    }
    out[out.length - 1] = { x: tx, z: tz, };
    if (!this.walkable(tx, tz)) out[out.length - 1] = tc;
    return out;
  }

  randomWalkable(rnd = Math.random, cx = 0, cz = 0, r = 160) {
    for (let i = 0; i < 200; i++) {
      const x = cx + (rnd() * 2 - 1) * r, z = cz + (rnd() * 2 - 1) * r;
      if (this.walkable(x, z)) return { x, z };
    }
    return null;
  }
}

class MinHeap {
  constructor() { this.k = []; this.p = []; }
  get size() { return this.k.length; }
  push(key, pri) {
    const k = this.k, p = this.p;
    k.push(key); p.push(pri);
    let i = k.length - 1;
    while (i > 0) {
      const pa = (i - 1) >> 1;
      if (p[pa] <= p[i]) break;
      const tk = k[pa]; k[pa] = k[i]; k[i] = tk; const tp = p[pa]; p[pa] = p[i]; p[i] = tp;   // 配列の分割代入で入れ替えると、経路探索のたびにごみが出る
      i = pa;
    }
  }
  pop() {
    const k = this.k, p = this.p;
    const top = k[0];
    const lk = k.pop(), lp = p.pop();
    if (k.length) {
      k[0] = lk; p[0] = lp;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < k.length && p[l] < p[m]) m = l;
        if (r < k.length && p[r] < p[m]) m = r;
        if (m === i) break;
        const tk = k[m]; k[m] = k[i]; k[i] = tk; const tp = p[m]; p[m] = p[i]; p[i] = tp;
        i = m;
      }
    }
    return top;
  }
}
