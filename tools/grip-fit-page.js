// Seats the first-person hands on the real weapon models (runs in the page, driven by tools/grip-fit.mjs).
// The held object becomes a signed distance grid; the glove's own skinned vertices are pushed against it: the palm is
// seated first, then each finger closes until every phalanx touches without sinking in.
import { buildThrowable } from '/src/throw-models.js';
import * as THREE from 'three';
import { Arm, holdOf, DIGITS } from '/src/arm-rig.js';
import { POSES, FINGERS } from '/src/arm-poses.js';

const V = THREE.Vector3;
const GIVE = { thumb: [0.0085, 0.0034, 0.0014], finger: [0.0050, 0.0022, 0.0015] };      // how far leather and flesh give, per phalanx
const RAD = { index: [0.0113, 0.0101, 0.0089], middle: [0.0115, 0.0104, 0.0091], ring: [0.0109, 0.0097, 0.0085], pinky: [0.0093, 0.0083, 0.0073] };      // half widths, for neighbours lying side by side

// ------------------------------------------------------------------ triangles → signed distance grid
/** World-space triangles of `obj` (visible meshes) expressed in `space`'s local coordinates, within r of c. */
export function triangles(obj, space, c, r, skip = null) {
  space.updateWorldMatrix(true, true); obj.updateWorldMatrix(true, true);
  const inv = space.matrixWorld.clone().invert(), out = [], a = new V(), b = new V(), d = new V(), m = new THREE.Matrix4();
  const walk = (o) => {
    if (!o.visible || skip?.(o)) return;
    if (o.isMesh && o.geometry?.attributes?.position && !(o.material?.transparent && o.material.opacity < 0.3)) {
      const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count; m.multiplyMatrices(inv, o.matrixWorld);
      const flip = m.determinant() < 0;
      const get = (i, v) => { v.fromBufferAttribute(p, i); if (o.isSkinnedMesh) o.applyBoneTransform(i, v); return v.applyMatrix4(m); };
      for (let i = 0; i < n; i += 3) {
        get(ix ? ix.getX(i) : i, a); get(ix ? ix.getX(i + 1) : i + 1, b); get(ix ? ix.getX(i + 2) : i + 2, d);
        const x0 = Math.min(a.x, b.x, d.x), x1 = Math.max(a.x, b.x, d.x), y0 = Math.min(a.y, b.y, d.y), y1 = Math.max(a.y, b.y, d.y), z0 = Math.min(a.z, b.z, d.z), z1 = Math.max(a.z, b.z, d.z);
        if (x0 > c.x + r || x1 < c.x - r || y0 > c.y + r || y1 < c.y - r || z0 > c.z + r || z1 < c.z - r) continue;
        if (flip) out.push(a.x, a.y, a.z, d.x, d.y, d.z, b.x, b.y, b.z); else out.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z);
      }
    }
    for (const k of o.children) walk(k);
  };
  walk(obj);
  return new Float32Array(out);
}

function triDist2(px, py, pz, T, i) {
  // Ericson: closest point on triangle
  const ax = T[i], ay = T[i + 1], az = T[i + 2], abx = T[i + 3] - ax, aby = T[i + 4] - ay, abz = T[i + 5] - az, acx = T[i + 6] - ax, acy = T[i + 7] - ay, acz = T[i + 8] - az;
  const apx = px - ax, apy = py - ay, apz = pz - az, d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  let x, y, z;
  const S = (u, v) => { x = apx - abx * u - acx * v; y = apy - aby * u - acy * v; z = apz - abz * u - acz * v; return x * x + y * y + z * z; };
  if (d1 <= 0 && d2 <= 0) return S(0, 0);
  const bpx = apx - abx, bpy = apy - aby, bpz = apz - abz, d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) return S(1, 0);
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return S(d1 / (d1 - d3 || 1e-12), 0);
  const cpx = apx - acx, cpy = apy - acy, cpz = apz - acz, d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) return S(0, 1);
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return S(0, d2 / (d2 - d6 || 1e-12));
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6) || 1e-12); return S(1 - w, w); }
  const k = 1 / (va + vb + vc || 1e-12); return S(vb * k, vc * k);
}

export class Grid {
  constructor(T, c, r, h = 0.0024, band = 0.008) {
    const n = Math.ceil((2 * r) / h) + 1; this.n = n; this.h = h; this.o = new V(c.x - r, c.y - r, c.z - r); const D = this.D = new Float32Array(n * n * n).fill(0.01), o = this.o;
    for (let i = 0; i < T.length; i += 9) {
      const R = [0, 1, 2].map((k) => { const a = T[i + k], b = T[i + 3 + k], d = T[i + 6 + k], q = o.getComponent(k); return [Math.max(0, Math.ceil((Math.min(a, b, d) - band - q) / h)), Math.min(n - 1, Math.floor((Math.max(a, b, d) + band - q) / h))]; });
      for (let z = R[2][0]; z <= R[2][1]; z++) for (let y = R[1][0]; y <= R[1][1]; y++) for (let x = R[0][0]; x <= R[0][1]; x++) {
        const j = x + n * (y + n * z), e = triDist2(o.x + x * h, o.y + y * h, o.z + z * h, T, i); if (e < D[j]) D[j] = e;
      }
    }
    // inside test: signed crossings along each axis, majority of three
    const W = new Int8Array(n * n * n), Hx = new Int8Array(n * n * n);      // Hx: between the first and the last wall, sideways and upward
    for (let ax = 0; ax < 3; ax++) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3, hits = new Map();
      for (let i = 0; i < T.length; i += 9) {
        const au = T[i + u], av = T[i + v], bu = T[i + 3 + u], bv = T[i + 3 + v], cu = T[i + 6 + u], cv = T[i + 6 + v], ar = (bu - au) * (cv - av) - (cu - au) * (bv - av);
        if (Math.abs(ar) < 1e-14) continue;
        const ou = o.getComponent(u) + 1.37e-6, ov = o.getComponent(v) - 0.93e-6;
        const u0 = Math.max(0, Math.ceil((Math.min(au, bu, cu) - ou) / h)), u1 = Math.min(n - 1, Math.floor((Math.max(au, bu, cu) - ou) / h)), v0 = Math.max(0, Math.ceil((Math.min(av, bv, cv) - ov) / h)), v1 = Math.min(n - 1, Math.floor((Math.max(av, bv, cv) - ov) / h));
        for (let q = v0; q <= v1; q++) for (let p = u0; p <= u1; p++) {
          const pu = ou + p * h, pv = ov + q * h, w1 = ((pu - au) * (cv - av) - (cu - au) * (pv - av)) / ar, w2 = ((bu - au) * (pv - av) - (pu - au) * (bv - av)) / ar;
          if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue;
          const t = T[i + ax] * (1 - w1 - w2) + T[i + 3 + ax] * w1 + T[i + 6 + ax] * w2, key = p + n * q; let L = hits.get(key); if (!L) hits.set(key, (L = [])); L.push([t, ar > 0 ? 1 : -1]);
        }
      }
      for (const [key, L] of hits) {
        L.sort((a, b) => a[0] - b[0]); const p = key % n, q = (key - p) / n; let w = 0, k = 0;
        if (ax < 2 && L.length > 1) for (let i = Math.max(0, Math.ceil((L[0][0] - o.getComponent(ax)) / h)), e = Math.min(n - 1, Math.floor((L[L.length - 1][0] - o.getComponent(ax)) / h)); i <= e; i++) { const c3 = [0, 0, 0]; c3[ax] = i; c3[u] = p; c3[v] = q; Hx[c3[0] + n * (c3[1] + n * c3[2])]++; }
        for (let i = 0; i < n; i++) {
          const t = o.getComponent(ax) + i * h; while (k < L.length && L[k][0] <= t) w -= L[k++][1];
          if (w > 0) { const c3 = [0, 0, 0]; c3[ax] = i; c3[u] = p; c3[v] = q; W[c3[0] + n * (c3[1] + n * c3[2])]++; }
        }
      }
    }
    for (let i = 0; i < D.length; i++) D[i] = D[i] < 0.01 ? Math.sqrt(D[i]) : 0.1;
    // beyond the exact band: chamfer steps outwards
    const nb = []; for (let z = -1; z <= 0; z++) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (z < 0 || y < 0 || (y === 0 && x < 0)) nb.push([x, y, z, Math.hypot(x, y, z) * h]);
    for (const sg of [1, -1]) for (let zz = 0; zz < n; zz++) for (let yy = 0; yy < n; yy++) for (let xx = 0; xx < n; xx++) {
      const x = sg > 0 ? xx : n - 1 - xx, y = sg > 0 ? yy : n - 1 - yy, z = sg > 0 ? zz : n - 1 - zz, i = x + n * (y + n * z); let d = D[i]; if (d <= band * 0.9) continue;
      for (const [a, b, e, w] of nb) { const X2 = x + a * sg, Y2 = y + b * sg, Z2 = z + e * sg; if (X2 < 0 || Y2 < 0 || Z2 < 0 || X2 >= n || Y2 >= n || Z2 >= n) continue; const q = D[X2 + n * (Y2 + n * Z2)] + w; if (q < d) d = q; }
      D[i] = d;
    }
    // a vented forend is a tube: to a finger it is as solid as a bar. Depth counts from the outside, through the wall and the hollow behind it
    const inn = (i) => W[i] >= 2 || Hx[i] >= 2, far = 0.05, E = new Float32Array(D.length).fill(far), n2 = n * n;
    for (let z = 1; z < n - 1; z++) for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const i = x + n * (y + n * z); if (inn(i) && !(inn(i - 1) && inn(i + 1) && inn(i - n) && inn(i + n) && inn(i - n2) && inn(i + n2))) E[i] = Math.min(D[i], h); }
    for (const sg of [1, -1]) for (let zz = 0; zz < n; zz++) for (let yy = 0; yy < n; yy++) for (let xx = 0; xx < n; xx++) {
      const x = sg > 0 ? xx : n - 1 - xx, y = sg > 0 ? yy : n - 1 - yy, z = sg > 0 ? zz : n - 1 - zz, i = x + n * (y + n * z); if (!inn(i)) continue; let d = E[i];
      for (const [a, b, e, w] of nb) { const X2 = x + a * sg, Y2 = y + b * sg, Z2 = z + e * sg; if (X2 < 0 || Y2 < 0 || Z2 < 0 || X2 >= n || Y2 >= n || Z2 >= n) continue; const q = E[X2 + n * (Y2 + n * Z2)] + w; if (q < d) d = q; }
      E[i] = d;
    }
    for (let i = 0; i < D.length; i++) if (inn(i)) D[i] = -(W[i] >= 2 ? Math.max(D[i] < band ? D[i] : 0, Math.min(E[i], 0.045)) : Math.min(E[i], 0.045));
  }
  at(x, y, z) {
    const n = this.n, h = this.h; let fx = (x - this.o.x) / h, fy = (y - this.o.y) / h, fz = (z - this.o.z) / h;
    if (fx < 0 || fy < 0 || fz < 0 || fx >= n - 1 || fy >= n - 1 || fz >= n - 1) return 0.03;
    const i = fx | 0, j = fy | 0, k = fz | 0; fx -= i; fy -= j; fz -= k; const D = this.D, a = i + n * (j + n * k), n2 = n * n;
    const l = (q) => (D[q] * (1 - fx) + D[q + 1] * fx) * (1 - fy) + (D[q + n] * (1 - fx) + D[q + n + 1] * fx) * fy;
    return l(a) * (1 - fz) + l(a + n2) * fz;
  }
}

// ------------------------------------------------------------------ the glove's vertices by digit
let HAND = null;
function handData() {
  if (HAND) return HAND;
  const arm = new Arm('r'), g = arm.glove, geo = g.geometry, P = geo.attributes.position, N = geo.attributes.normal, J = geo.attributes.skinIndex, W = geo.attributes.skinWeight, bones = g.skeleton.bones.map((b) => b.name);
  arm.updateWorldMatrix(true, true);
  const digit = Object.fromEntries(DIGITS.map((d) => [d, []])), palm = [], body = [];      // body: palm, back and cuff — everything that does not bend with a finger
  const v = new V();
  const G = {};      // rest global matrices (canonical)
  const chain = (b) => { const m = new THREE.Matrix4().compose(b.position, b.quaternion, b.scale); return b.parent?.isBone ? chain(b.parent).multiply(m) : m; };
  for (const b of g.skeleton.bones) G[b.name] = chain(b);
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i); const w = {}; for (let k = 0; k < 4; k++) { const x = W.getComponent(i, k); if (x > 0) w[bones[J.getComponent(i, k)]] = (w[bones[J.getComponent(i, k)]] || 0) + x; }
    const by = {}; for (const [n, x] of Object.entries(w)) { const d = n.replace(/\d$/, ''); by[d] = (by[d] || 0) + x; }
    const [d, x] = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
    const rec = { p: v.clone(), n: new V().fromBufferAttribute(N, i), w: [0, 0, 0, 1] };
    if (digit[d] && x > 0.55) { for (let k = 1; k <= 3; k++) rec.w[k - 1] = w[d + k] || 0; rec.w[3] = 1 - rec.w[0] - rec.w[1] - rec.w[2]; rec.k = rec.w.indexOf(Math.max(...rec.w)); digit[d].push(rec); }
    else if ((d === 'hand' || digit[d]) && v.x < 0.004 && v.z < 0.004) palm.push(rec);
    if (!digit[d]) body.push(rec);
  }
  // palmar side of every phalanx: normals against the bone's dorsal axis (local +y)
  const inv = {}; for (const n in G) inv[n] = G[n].clone().invert();
  for (const d of DIGITS) {
    for (const r of digit[d]) { const b = d + (Math.min(r.k, 2) + 1), l = r.n.clone().transformDirection(inv[b]); r.pal = l.y < -0.35; }
    digit[d] = thin(digit[d], 420);
  }
  // length of each last phalanx, middle of the inner / outer face of every phalanx
  const tip = {}, pal = {}, dor = {};
  for (const d of DIGITS) {
    tip[d] = Math.max(...digit[d].filter((r) => r.k === 2).map((r) => -v.copy(r.p).applyMatrix4(inv[d + '3']).z)); dor[d] = [];
    const mean = (f) => { const L = digit[d].filter(f), o = new V(); for (const r of L) o.add(r.p); return o.multiplyScalar(1 / Math.max(1, L.length)); };
    pal[d] = mean((r) => r.k === 2 && r.pal); for (let k = 0; k < 3; k++) dor[d].push(mean((r) => r.k === k && v.copy(r.n).transformDirection(inv[d + (k + 1)]).y > 0.75));
  }
  return (HAND = { arm, digit, palm: thin(palm, 500), body: thin(body, 400), rest: arm.rest, straight: arm.straight, bone: arm.bone, inv, G, tip, pal, dor });
}
function thin(a, n) { if (a.length <= n) return a; const s = a.length / n, o = []; for (let i = 0; i < n; i++) o.push(a[Math.floor(i * s)]); return o; }

const X = new V(1, 0, 0), Y = new V(0, 1, 0), Z = new V(0, 0, 1), q0 = new THREE.Quaternion();
/** Skin matrices (canonical) of one digit for its angles. */
export function digitMats(d, a) {
  const H = handData(), th = d === 'thumb', out = []; let g = null;
  for (let k = 0; k < 3; k++) {
    const n = d + (k + 1), q = H.straight[n].clone();
    if (k === 0) { q.multiply(q0.setFromAxisAngle(Y, a[0])); if (th) q.multiply(q0.setFromAxisAngle(Z, a[1])); }
    q.multiply(q0.setFromAxisAngle(X, -(th ? a[2 + k] : a[1 + k])));
    const l = new THREE.Matrix4().compose(H.bone[n].position, q, new V(1, 1, 1));
    g = g ? g.clone().multiply(l) : new THREE.Matrix4().compose(H.bone.hand.position, H.bone.hand.quaternion, new V(1, 1, 1)).multiply(l);
    out.push(g.clone().multiply(H.inv[n]));
  }
  return out;
}

const _p = new V(), _s = new V(), _a = new V(), _b = new V();
function skin(r, M, out) {
  out.set(0, 0, 0);
  for (let k = 0; k < 3; k++) if (r.w[k] > 0.004) out.addScaledVector(_s.copy(r.p).applyMatrix4(M[k]), r.w[k]);
  if (r.w[3] > 0.004) out.addScaledVector(r.p, r.w[3]);
  return out;
}

const LIM = { thumb: [[-0.35, 1.15], [-1.35, 0.8], [-0.40, 0.75], [-0.1, 1.10], [-0.15, 1.25]], f: [[-0.25, 0.25], [-0.35, 1.6], [0, 1.9], [0, 1.25]] };

/** One fitting job. o: { grid, hold0 (rule), left, prefer: finger set, trigger: V3|null, wrapThumb } */
export class Fit {
  constructor(o) { Object.assign(this, o); this.H = handData(); }
  setHold(h) { this.m = new THREE.Matrix4().compose(h.p, h.q, new V(this.left ? -1 : 1, 1, 1)); this.hold = h; }
  sd(v) {
    v.applyMatrix4(this.m); let d = this.grid.at(v.x, v.y, v.z);
    if (this.caps) for (const [a, b, r] of this.caps) { const e = segDist(v, a, b) - r; if (e < d) d = e; }
    return d;
  }
  palmStats() {
    // depth is measured along the palm's normal: on a thin handle the distance to the nearest face says nothing
    let min = 1, near = 0, sum = 0, deep = 0; const P = this.H.palm;
    for (const r of P) {
      let d = this.sd(_p.copy(r.p));
      if (d < 0) { let t = 0.001; while (t < 0.026 && this.sd(_p.set(r.p.x + t, r.p.y, r.p.z)) < 0) t += 0.001; d = -t; }
      if (d < min) min = d; if (d < 0.0022) near++; if (d < -0.0024) deep++; sum += Math.min(Math.max(d, 0), 0.012);
    }
    return { min, near: near / P.length, gap: sum / P.length, deep: deep / P.length };
  }
  /** How far palm, back and cuff stand inside the thing, past what flesh gives (a fat drum reaches round the hand). */
  sunk(h) { const t = this.give ? 0.0025 : 0.004; this.setHold(h); let s = 0; for (const r of this.H.body) { const d = this.sd(_p.copy(r.p)); if (d < -t) s += (d + t) ** 2; } return s / this.H.body.length * 9e6 * (this.hard || 1); }
  /** Bring the hand up along canonical `dir` until the palm is pressed on: flesh and leather give `press` at the deepest point. */
  seat(h, dir = X, press = 0.0085, share = 0.20) {
    const step = (t) => { const p = dir.clone().multiplyScalar(t); if (this.left) p.x *= -1; return { p: h.p.clone().add(p.applyQuaternion(h.q)), q: h.q }; };
    const ok = (t) => { this.setHold(step(t)); const s = this.palmStats(); return s.min > -press && s.deep < share; };
    let hi = 0.045, lo = null;      // canonical +x = away from the thing
    for (let t = hi; t > -0.03; t -= 0.003) { if (ok(t)) hi = t; else { lo = t; break; } }
    if (lo == null || lo > hi) return h;
    for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (ok(m)) hi = m; else lo = m; }
    const r = step(hi); this.setHold(r); return r;
  }
  /** Where a digit's joints and tip lie (canonical) for its skin matrices. */
  joints(d, M) {
    const G = this.H.G, o = [0, 1, 2].map((k) => new V().setFromMatrixPosition(M[k].clone().multiply(G[d + (k + 1)])));
    o.push(new V(0, 0, -(this.H.tip[d] - 0.006)).applyMatrix4(M[2].clone().multiply(G[d + '3']))); return o;
  }
  cost(d, a, pref, detail = false) {
    const M = digitMats(d, a), R = this.H.digit[d], gap = [0.07, 0.07, 0.07, 0.07], side = d === 'index' ? this.side : null, th = d === 'thumb', give = this.give || GIVE[th ? 'thumb' : 'finger']; let pen = 0, deep = 0, over = 0, far = 0;
    for (const r of R) {
      const v = this.sd(skin(r, M, _p)), t = give[Math.min(r.k, 2)]; if (this.top != null && _p.y > this.top) over += (_p.y - this.top) ** 2;      // (_p: now in the object's space)
      if (side != null && r.k > 0 && _p.x < side) far += (side - _p.x) ** 2;
      if (v < -t) { pen += (v + t) ** 2; if (v < deep) deep = v; }
      if (r.pal && r.k < 3 && v < gap[r.k]) gap[r.k] = Math.max(v, 0);
    }
    let c = pen / R.length * 9e6 * (this.hard || 1) + over / R.length * 5e6 + far / R.length * 4e6;      // over: nothing of the hand stands up into the line of sight
    if (d === 'index' && this.trigger) {
      // pad of the last phalanx on the trigger blade
      let t = 1; for (const r of R) if (r.k === 2 && r.pal) { const v = skin(r, M, _p).applyMatrix4(this.m).distanceTo(this.trigger); if (v < t) t = v; }
      c += (t * 1000) ** 2 * 0.30 + 3 * Math.max(0, a[2] - 1.35) ** 2; gap[2] = t;      // a finger that reaches the trigger from beside the grip, not one folded up behind it
    } else if (d === 'index' && this.thread) {
      // through a finger ring: the bone line of the first two phalanges passes the ring's centre
      let t = 1; const J = [0, 1, 2].map((k) => new V().setFromMatrixPosition(M[k].clone().multiply(this.H.G[d + (k + 1)])).applyMatrix4(this.m));
      for (let k = 0; k < 2; k++) t = Math.min(t, segDist(this.thread, J[k], J[k + 1]));
      c += (t * 1000) ** 2 * 0.9 + 0.05 * Math.max(0, gap[2] * 1000 - 2) ** 2; gap[1] = t;
    } else {
      const W = th ? (this.pad ? [0.006, 0.055, 0.05] : [0.006, 0.05, 0.08]) : [0.030, 0.06, 0.10];      // the thumb hugs what it lies on along its whole length (no ring of light)
      for (let k = 0; k < 3; k++) { const g = gap[k] * 1000; c += W[k] * (g < 8 ? g * g : 64 + (g - 8) * 10); }
    }
    if (th && this.pad) {      // the ball of the thumb: on the back of a finger, or on a spot of the thing itself
      const q = _s.copy(this.H.pal.thumb).applyMatrix4(M[2]); if (this.padObj) q.applyMatrix4(this.m); const e = q.distanceTo(this.pad) * 1000; c += this.padW * (e < 14 ? e * e : 196 + (e - 14) * 28); gap[3] = e / 1000;
    }
    if (th && this.thumbDir) {   // which way the last phalanx should lie (object space)
      const v = _s.set(0, 0, -1).transformDirection(M[2].clone().multiply(this.H.G.thumb3)).transformDirection(this.m); c += 9 * (1 - v.dot(this.thumbDir));
    }
    const nb = this.next?.[d];
    if (nb && !(d === 'index' && (this.trigger || this.thread))) {      // fingers lie side by side: no light between them
      const J = this.joints(d, M), ra = RAD[d], rb = nb.r;
      for (const [p, k] of [[J[1], 0], [_a.copy(J[1]).add(J[2]).multiplyScalar(0.5), 1], [J[2], 1], [_b.copy(J[2]).add(J[3]).multiplyScalar(0.5), 2], [J[3], 2]]) {
        let e = 1, w = 0; for (let j = 0; j < 3; j++) { const q = segDist(p, nb.J[j], nb.J[j + 1]) - ra[k] - rb[j]; if (q < e) { e = q; w = j; } }
        e = e * 1000 + 0.9; c += 0.035 * (e > 0 ? e * e : 0.7 * e * e) * (w ? 1 : 0.6);
      }
      if (this.bend && nb.a) { const m = this.more ? (d === 'index' ? -this.more : this.more) : 0; c += 7 * (a[1] - nb.a[1] - m) ** 2 + 5 * (a[2] - nb.a[2] - m * 0.4) ** 2; }      // …and bend much like each other: no finger goes its own way
    }
    for (let i = 0; i < a.length; i++) c += (th ? (this.pad ? [0.5, 0.7, 0.8, 0.8, 0.8][i] : 1.6) : i === 0 ? 7 : 0.5) * (this.stiff || 1) * (a[i] - pref[i]) ** 2;
    if (!th) c += 0.8 * Math.max(0, a[3] - a[2] * 0.95 - 0.1) ** 2 + 1.5 * Math.max(0, a[2] * 0.35 - a[3]) ** 2;      // the end joint follows the middle one
    if (this.bend && !th && !(d === 'index' && (this.trigger || this.thread))) c += this.bend * (4 * Math.max(0, 0.80 - a[2]) ** 2 + 3 * Math.max(0, 0.40 - a[3]) ** 2 + 2 * Math.max(0, 0.40 - a[1]) ** 2 + 3 * Math.max(0, a[2] - 1.45) ** 2);      // a hand that takes hold bends at every joint: fingers laid out straight along a gun carry nothing
    // a thumb that holds is bent at both of its joints, the end one a little less: never a straight cone
    if (th && this.bendT) c += this.bendT * (5 * Math.max(0, 0.34 - a[3]) ** 2 + 4 * Math.max(0, 0.24 - a[4]) ** 2 + 2 * Math.max(0, a[4] - a[3] - 0.25) ** 2);
    return detail ? { c, gap, deep } : c;
  }
  digit(d) {
    const pref = (this.prefer[d] || FINGERS.hammer[d]).slice(), L = d === 'thumb' ? LIM.thumb : LIM.f; let best = null;
    const starts = d === 'thumb' ? [pref, FINGERS.open.thumb, FINGERS.relaxed.thumb, [0.7, -0.6, 0.2, 0.5, 0.5], [0.3, 0.1, 0.0, 0.3, 0.3], [0.9, -0.2, 0.4, 0.4, 0.3]] : [pref, FINGERS.reach[d], FINGERS.open[d], [pref[0], 0.7, 0.9, 0.5], [pref[0], 1.2, 1.0, 0.6]];
    for (const s of starts) {
      const a = s.slice(); let c = this.cost(d, a, pref);
      for (let st = 0.22; st > 0.006; st *= 0.55) {
        for (let it = 0; it < 14; it++) {
          let moved = false;
          for (let i = 0; i < a.length; i++) for (const g of [st, -st]) {
            const o = a[i]; a[i] = Math.min(L[i][1], Math.max(L[i][0], o + g)); const e = this.cost(d, a, pref); if (e < c - 1e-7) { c = e; moved = true; break; } a[i] = o;
          }
          // coupled move: roll the finger open / shut (knuckle against middle joint)
          if (d !== 'thumb') for (const g of [st, -st]) { const o = a.slice(); a[1] = Math.min(L[1][1], Math.max(L[1][0], a[1] + g)); a[2] = Math.min(L[2][1], Math.max(L[2][0], a[2] - g)); const e = this.cost(d, a, pref); if (e < c - 1e-7) { c = e; moved = true; break; } for (let i = 0; i < 4; i++) a[i] = o[i]; }
          if (!moved) break;
        }
      }
      if (!best || c < best.c) best = { c, a: a.slice() };
    }
    return best;
  }
  /** Capsules of already placed fingers (object space) so the thumb lies on top of them. */
  capsules(F) {
    const out = [], H = this.H;
    for (const d of ['index', 'middle', 'ring']) {
      const M = digitMats(d, F[d]);
      for (let k = 0; k < 3; k++) {
        const R = H.digit[d].filter((r) => r.k === k); if (R.length < 4) continue;
        const o = new V().setFromMatrixPosition(M[k].clone().multiply(H.inv[d + (k + 1)].clone().invert())), end = k < 2 ? new V().setFromMatrixPosition(M[k + 1].clone().multiply(H.inv[d + (k + 2)].clone().invert())) : null;
        const e = end || o.clone().add(new V(0, 0, -0.015).transformDirection(M[k].clone().multiply(H.inv[d + (k + 1)].clone().invert())).multiplyScalar(0.015));
        out.push([o.applyMatrix4(this.m), e.applyMatrix4(this.m), RAD[d][k] * 0.97]);
      }
    }
    return out;
  }
  fingers() {
    const F = {}, info = {}, H = this.H; let c = 0; this.caps = null; this.next = {};
    const put = (d) => { const pr = this.prefer[d] || FINGERS.hammer[d], b = this.digit(d); F[d] = b.a; c += b.c * (d === 'thumb' ? 0.8 : 1); info[d] = this.cost(d, b.a, pr, true); return { J: this.joints(d, digitMats(d, b.a)), r: RAD[d] || RAD.index, a: b.a }; };
    const mid = put('middle'); this.next.index = this.next.ring = mid; put('index'); this.next.pinky = put('ring'); put('pinky');
    this.caps = this.capsules(F); this.pad = null; const on = this.thumbOn;
    if (on) {
      this.padObj = !!on.at; this.padW = on.w ?? 0.10;
      if (on.at) this.pad = new V(...on.at).add(this.at); else { const M = digitMats(on.on, F[on.on]), k = on.k ?? 1; this.pad = H.dor[on.on][k].clone(); if (on.along) this.pad.z -= 0; this.pad.applyMatrix4(M[k]); }
    }
    put('thumb'); this.caps = null; this.pad = null;
    return { F, c, info };
  }
  /** Search small variations of the rule (roll about the bar, depth in the hand, tilt) for the best overall contact. */
  run(rule, { roll = [0], deep = [0], tilt = [0], up = [0], cant = [0], press = rule.press ?? 0.0085, share = rule.share ?? 0.20 } = {}) {
    let best = null; this.thumbDir = rule.thumb ? new V(...rule.thumb).normalize() : null; this.thumbOn = rule.thumbOn || null; this.bend = rule.bend || 0; this.more = rule.more || 0; this.bendT = rule.bendT ?? 4; const C = [];
    const ax = new V(...rule.axis).normalize();
    for (const r of roll) for (const t of tilt) for (const dp of deep) for (const u of up) for (const cn of cant) {
      const palm = new V(...rule.palm).applyAxisAngle(ax, r), h0 = holdOf({ ...rule, palm: palm.toArray(), tilt: (rule.tilt ?? 0.42) + t, deep: (rule.deep ?? 0) + dp, up: (rule.up ?? 0) + u, cant: (rule.cant ?? 0) + cn }, this.left);
      h0.p.add(this.at);
      const h = this.seat(h0, X, press, share), ps = this.palmStats(), w = this.strain ? this.strain(h) : 0;
      this.setHold(h); this.caps = this.pad = null; this.next = {};
      const c0 = ps.gap * 900 + (r * 180 / Math.PI) ** 2 * 0.003 + (t * 57) ** 2 * 0.003 + (dp * 1000) ** 2 * 0.006 + (u * 1000) ** 2 * 0.006 + (rule.wrist ?? 1) * (14 * Math.max(0, w - 0.70) ** 2 + 2 * w * w) + (this.solid ? this.sunk(h) : 0);
      C.push({ h, ps, w, c0, q: c0 + 2.5 * this.digit('middle').c + this.digit('pinky').c, var: [r, dp, t, u, cn] });
    }
    // the first and the last finger that close say which seats are worth the whole hand
    C.sort((a, b) => a.q - b.q);
    for (const s of C.slice(0, 10)) {
      this.setHold(s.h); const R = this.fingers(), c = R.c + s.c0;
      if (!best || c < best.c) best = { w: s.w, c, hold: s.h, f: R.F, info: R.info, palm: s.ps, var: s.var };
    }
    this.setHold(best.hold);
    return best;
  }
}
function segDist(p, a, b) { const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z, t = Math.min(1, Math.max(0, ((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / (abx * abx + aby * aby + abz * abz || 1e-12))); return Math.hypot(p.x - a.x - abx * t, p.y - a.y - aby * t, p.z - a.z - abz * t); }

/** Highest point of the thing on its centre plane near z: the fingers of the support hand end below it. */
export function topOf(g, c) {
  let top = -1; for (const z of [-0.045, -0.03, -0.015, 0, 0.015]) for (let y = c.y + 0.09; y > c.y - 0.03; y -= 0.001) if (g.at(0, y, c.z + z) < 0) { if (y > top) top = y; break; }
  return top > -1 ? top : null;
}

/** Trigger blade: a thin solid with air on both sides on the centre plane, 4-11 cm in front of the grip's middle. */
export function findTrigger(grid, c) {
  const hits = [];
  for (let y = c.y + 0.065; y > c.y - 0.012; y -= 0.0016) {
    const runs = []; let on = false, s = 0;
    for (let z = c.z + 0.02; z > c.z - 0.139; z -= 0.0007) { const inn = grid.at(0, y, z) < 0; if (inn && !on) { on = true; s = z; } if (!inn && on) { on = false; runs.push([s, z]); } }
    if (on) runs.push([s, c.z - 0.16]);
    for (let i = runs.length - 2; i >= 0; i--) {      // from the muzzle side: guard, then the blade
      const w = runs[i][0] - runs[i][1], before = i ? runs[i - 1][1] - runs[i][0] : 0.02, after = runs[i][1] - runs[i + 1][0];
      if (runs[i][1] < c.z - 0.040 && runs[i][0] > c.z - 0.112 && w > 0.0012 && w < 0.013 && before > 0.003 && after > 0.008) { hits.push([y, runs[i][1], w]); break; }
    }
  }
  // the blade is a stack of neighbouring hits; the longest stack wins
  let best = [], cur = [];
  for (const h of hits) { if (cur.length && (cur[cur.length - 1][0] - h[0] > 0.0034 || Math.abs(cur[cur.length - 1][1] - h[1]) > 0.004)) cur = []; cur.push(h); if (cur.length > best.length) best = cur.slice(); }
  if (best.length < 3) return null;
  const m = best[Math.floor(best.length * 0.55)];
  return new V(0, m[0], m[1]);
}

/** Guns without a pistol grip: the wrist of the stock behind the trigger → { at, axis } (axis toward the muzzle). */
export function stockWrist(T, trig, near = false) {
  const g = new Grid(T, new V(0, trig.y + 0.02, trig.z + 0.095), 0.075, 0.0022), mid = (z) => { let a = null, b = null; for (let y = trig.y + 0.09; y > trig.y - 0.05; y -= 0.001) if (g.at(0, y, z) < 0) { a ??= y; b = y; } return a == null ? null : [(a + b) / 2, (a - b) / 2]; };
  const o = near ? 0.062 : 0.082, p = mid(trig.z + o - 0.022), q = mid(trig.z + o + 0.028), c = mid(trig.z + o);
  if (!p || !q || !c) return null;
  return { at: new V(0, c[0], trig.z + o), axis: [0, (p[0] - q[0]) / 0.05, -1], r: Math.min(0.022, c[1]) };
}

/** Index finger off the trigger: laid straight along the right side of the frame, over the guard, without going into the gun or round to its other side. side: nothing of the finger lies further left than this (x, m). */
export function offTrigger(f, b, want = null) {
  const t = f.trigger, pr = f.prefer, sd = f.side; f.side = want ? 0.010 : 0.006; f.setHold(b.hold); f.trigger = null; f.caps = f.pad = f.thumbDir = null; f.next = {}; f.stiff = want ? 3 : 12; f.prefer = { ...pr, index: want || [0.12, -0.20, 0.26, 0.17] };
  const r = f.digit('index').a.map((x) => Math.round(x * 1000) / 1000); f.trigger = t; f.side = sd; f.prefer = pr; f.stiff = 1; return r;
}

const rd = (x) => Math.round(x * 1e4) / 1e4;
export const pack = (b) => ({ p: b.hold.p.toArray().map(rd), q: [b.hold.q.x, b.hold.q.y, b.hold.q.z, b.hold.q.w].map(rd), f: Object.fromEntries(DIGITS.map((d) => [d, b.f[d].map((x) => Math.round(x * 1000) / 1000)])) });
export const report = (b) => `cost ${b.c.toFixed(1)} palm ${(b.palm.near * 100).toFixed(0)}% min ${(b.palm.min * 1000).toFixed(1)} | ` + DIGITS.map((d) => { const i = b.info[d]; return `${d[0]}:${i.gap.slice(0, 3).map((g) => (g * 1000).toFixed(1)).join('/')}(${(i.deep * 1000).toFixed(1)})`; }).join(' ') + ` pad ${(b.info.thumb.gap[3] * 1000).toFixed(0)}` + ` var ${b.var.map((x) => x.toFixed(3))} wrist ${(b.w || 0).toFixed(2)}`;
export { POSES, FINGERS };

// ------------------------------------------------------------------ every gun, grip mod and blade
// trigger blades the scan cannot see (thin, or hidden in the guard's inlet) or takes for the guard: y, z of the front face in metres, from tools/guns/*.py
const TRIG = { shotgun: [-0.003, 0.0235], shotgun_db: [-0.0065, 0.0065], smg: [-0.0295, -0.0175], smg_sd: [-0.0295, -0.0175], sniper_t5000: [-0.0185, 0.041], sniper_trg42: [-0.019, 0.048], sniper_ssg08: [-0.018, 0.0555], sniper_sav110: [-0.0135, 0.0295], rifle_44carb: [-0.017, -0.003],
  autoshot_usas: [-0.0065, 0.0025], dmr_mk20: [-0.0045, -0.0025], rifle: [-0.007, 0.0005], pistol_deagle: [0.0125, -0.0315], revolver_bhawk: [-0.006, 0.0012], rifle_mini14: [-0.004, -0.0345] };
const LEFT = { smg_vector: { ...POSES.l_mag, axis: [0, 1, -0.43], palm: [-1, -0.05, -0.10], thumb: [0.10, 0.55, -0.80] } };      // no fore-end: the fist lies round the housing of the magazine, from the left
const STOCKS = new Set(['shotgun', 'rifle_mini14', 'shotgun_db', 'dmr_m1a', 'rifle_44carb', 'sniper_r700', 'sniper_sav110']);      // no pistol grip: held by the wrist of the stock
const AT = { smg_vector: [0, 0.020, -0.002], smg_mpx: [0, 0.008, 0], sniper: [0, -0.012, 0.004], rifle: [0, -0.010, 0.004], rifle_hk416: [0, -0.012, 0.004], battle_fal: [0, -0.012, 0.004], rifle_g36c: [0, -0.012, 0.004], dmr: [0, -0.012, 0.004], lmg: [0, -0.014, 0.006], battle_m7: [0, -0.010, 0.004], sniper_mrad: [0, -0.024, 0.008], sniper_ssg08: [0, -0.012, 0.004], sniper_mk22: [0, -0.020, 0.008], sniper_trg42: [0, -0.022, 0.009], sniper_t5000: [0, -0.014, 0.014], shotgun_m1014: [0, -0.012, 0.006] }, AXIS = {};      // AT: shift of the grip centre (trigger far ahead of the grip, right under the stock) · AXIS: a raked grip
// guns whose hands are seated with hard limits (nothing sinks in deeper than about 3 mm). The chassis runs straight back over the grip, so the right thumb cannot go round: it lies along the right side.
// r / l: rule and search range; mag: a flush magazine, the hand cups its housing from below (fingers once for the magazine in its well: s, once for the bare one: f)
const SNUG = { sniper_ssg08: { give: [0.0026, 0.0020, 0.0014], hard: 8, press: 0.0028, share: 0.02,
  r: { fingers: { thumb: [0.25, 0.05, 0, 0.22, 0.15] }, side: 0.002, off: [0.24, 0.10, 0.45, 0.30], rule: { palm: [1, 0, 0.80], bendT: 0, bend: 0.5, thumbOn: { at: [0.0195, 0.056, -0.024] } }, range: { roll: [-0.2, 0.1, 0.4], deep: [-0.012, 0, 0.010], tilt: [-0.15, 0.05], up: [-0.006, 0.004], cant: [0] } },
  l: { rule: { thumb: [-0.05, 0.22, -0.97] }, range: { roll: [-0.12, 0.1], deep: [-0.022, -0.010], tilt: [-0.15, 0, 0.12], cant: [0, 0.14] } },
  mag: { at: [0, -0.022, 0.052], ease: 0.07, rule: { axis: [0, 0, -1], palm: [-0.55, -0.83, 0], r: 0.026, tilt: 0.60, thumb: [0, 0.60, -0.80], bend: 1 }, range: { roll: [-0.2, 0.1], deep: [-0.020, -0.008], tilt: [-0.2, 0, 0.2], cant: [0, 0.14] } } } };
const BLADES = [['knife', 'r_saber'], ['tanto', 'r_reverse'], ['bowie', 'r_hammer'], ['machete', 'r_hammer'], ['tomahawk', 'r_haft'], ['hotblade', 'r_saber'], ['sledge', 'r_haft'], ['karambit', 'r_ring'], ['oboro', 'r_ring'], ['tsurara', 'r_saber'], ['balisong', 'r_hammer']];

// 形の近い握りは、うまく決まっている銃の手をそのまま移す（付け根からのずらし、m）
const SAME = { x_hakko_pg: ['r:sniper_mk22', [0.0008, 0.0122, -0.070]], x_rasetsu_pg: ['r:sniper_mk22', [0.0016, 0.0122, -0.0675]] };

/** lab: the bench of tools/vm-lab.js. only: RegExp on the keys' model names. Returns { key: packed hold }. */
export function fitAll(lab, only = null, parts = null) {
  const { ITEMS, vm, GH, MM, give, step } = lab, OUT = {}, vec = (x, y, z) => new V(x, y, z), log = (k, b) => console.log('LOG ' + k + ': ' + report(b));
  const skipArms = (o) => o.name === 'arm-r' || o.name === 'arm-l' || o.isSprite;
  const gridOf = (obj, space, c, r = 0.10, extra = null) => { let T = triangles(obj, space, c, r, skipArms); if (extra) { const U = new Float32Array(T.length + extra.length); U.set(T); U.set(extra, T.length); T = U; } return new Grid(T, c, r); };
  const seen = new Set(), want = (v) => !seen.has(v) && (!only || only.test(v)) && seen.add(v);
  for (const [id, d] of Object.entries(ITEMS)) {
    const v = d.glb || d.model; if (d.type !== 'weapon' || BLADES.some((b) => b[0] === d.model) || !want(v)) continue;
    give(id, {}, {}, 2);
    const G = vm.gun, pistol = d.model === 'pistol' || d.model === 'revolver', gg = G.group;
    // ---- right hand
    const c = GH.gripCentre(vm), g = gridOf(gg, gg, c.clone().add(vec(0, 0.006, -0.034)), 0.106), trig = TRIG[v] ? vec(0, ...TRIG[v]) : findTrigger(g, c);
    let rule = { ...POSES[pistol ? 'r_pistol' : 'r_rifle'] }, rc = c;
    const st = STOCKS.has(v) && trig && stockWrist(triangles(gg, gg, trig.clone().add(vec(0, 0.02, 0.095)), 0.09, skipArms), trig);
    if (pistol) {      // pistols: the grip's middle is measured from its back strap, revolver grips stand further back than a slide pistol's
      let back = null; for (let z = c.z + 0.07; z > c.z - 0.02; z -= 0.0005) if (g.at(0, c.y, z) < 0) { back = z; break; }
      console.log('LOG back ' + v + ' ' + back); if (back != null) rc = vec(0, c.y, back - 0.024); }
    if (AT[v]) rc = c.clone().add(vec(...AT[v])); if (AXIS[v]) rule.axis = AXIS[v];
    if (st) { rule = { ...POSES.r_stock, axis: st.axis, r: st.r }; rc = st.at; }
    const strain = (side, off = null) => (h) => { vm.hold[side] = { p: off ? h.p.clone().sub(off) : h.p, q: h.q, f: FINGERS.hammer }; const A = vm[side === 'r' ? 'armR' : 'armL']; A.swivel = null; step({}, 1); return A.strain; };
    const f = new Fit({ strain: strain('r'), grid: st ? gridOf(gg, gg, rc.clone().add(vec(0, -0.01, -0.045)), 0.112) : g, left: false, prefer: FINGERS[st ? 'wrap' : 'hammer'], trigger: trig, side: trig ? -0.011 : null, at: rc });
    const S = SNUG[v]; if (S) { rule = { ...rule, press: S.press, share: S.share, ...S.r.rule }; Object.assign(f, { give: S.give, hard: S.hard, solid: true, side: S.r.side, prefer: { ...f.prefer, ...S.r.fingers } }); }
    console.log('LOG trig ' + v + ' ' + (trig ? trig.toArray().map((x) => x.toFixed(4)) : 'none') + ' grip ' + rc.toArray().map((x) => x.toFixed(4)));
    const RH = !parts || parts.includes('r') || pistol, br = !RH ? null : f.run(rule, S ? S.r.range : st ? { roll: [-0.2, 0.05, 0.3], deep: [-0.020, -0.008, 0.004], tilt: [-0.25, 0, 0.2], up: [-0.008, 0.004], cant: [0, 0.12] } : { roll: AT[v] ? [0, 0.2, 0.4] : d.model === 'revolver' ? [-0.4, -0.2, 0.05, 0.3] : [-0.2, 0.05], deep: [-0.008, 0.004], tilt: AT[v] ? [-0.2, 0] : [-0.12, 0.08], up: pistol ? [-0.010, -0.004, 0.002] : [-0.008, 0], cant: [0, 0.12] });
    if (RH) { OUT['r:' + v] = pack(br); OUT['r:' + v].i = offTrigger(f, br, S?.r.off); log('r:' + v, br); }
    // ---- left hand (pistols: round the right one)
    if (parts && !parts.includes('l')) { /* only the right hand */ } else {
    const L = GH.leftRest(vm), rel = G.pump ? G.pump.position.clone() : vec(0, 0, 0); let extra = null;
    const two = pistol || L.pose === 'l_pistol_support'; if (two && br) { vm.hold.r = { ...br.hold, f: br.f }; step({}, 3); } if (two) { extra = triangles(vm.armR, gg, L.at, 0.10); }
    const gl = gridOf(gg, gg, L.at, 0.10, extra), fl = new Fit({ strain: strain('l', rel), grid: gl, left: true, prefer: FINGERS[POSES[L.pose].f], at: L.at, top: two ? null : topOf(gl, L.at) - 0.004 });
    if (S) Object.assign(fl, { give: S.give, hard: S.hard, solid: true });
    const bl = fl.run({ ...POSES[L.pose], ...(LEFT[v] || {}), ...(S ? { press: S.press, share: S.share, ...S.l.rule } : {}) }, S ? S.l.range : two ? d.model === 'revolver' ? { roll: [-0.8, -0.55, -0.3], deep: [-0.012, 0, 0.012], tilt: [-0.25, -0.08, 0.12], up: [-0.024, -0.012, 0], cant: [-0.14, 0, 0.14] } : { roll: [-0.55, -0.3, 0], deep: [0, 0.012, 0.024], tilt: [-0.08, 0.12, 0.32], up: [-0.012, 0] } : { roll: [-0.12, 0, 0.12], deep: [-0.022, -0.012, -0.002], tilt: [-0.15, 0, 0.12], cant: [0, 0.14] });
    bl.hold.p.sub(rel); OUT['l:' + v] = pack(bl); log('l:' + v, bl); }
    // ---- magazine (in its own group)
    if (!(parts && !parts.includes('m')) && G.mag?.children.length && d.model !== 'shotgun' && d.model !== 'revolver') magazine(v, G, pistol);
  }
  /** The support hand on a magazine, in the magazine's own group. */
  function magazine(key, G, pistol) {
      const Q = SNUG[key]?.mag, S = SNUG[key];
      if (Q) {      // flush: palm and first fingers on gun and magazine together, then the fingers again on the bare magazine (they give a little: it tips in the hand)
        const a = vec(...Q.at), one = (g, o) => Object.assign(new Fit({ grid: g, left: true, solid: true, prefer: FINGERS.wrap, at: a }), { give: S.give, hard: S.hard }, o), gg = G.group;
        const b = one(gridOf(gg, G.mag, a), {}).run({ ...POSES.l_handguard, press: S.press, share: S.share, ...Q.rule }, Q.range), f2 = one(gridOf(G.mag, G.mag, a), { thumbDir: vec(...Q.rule.thumb).normalize(), bend: 1, bendT: 4, more: 0 }); f2.setHold(b.hold);
        const p = pack(b), bare = pack({ hold: b.hold, f: f2.fingers().F }).f; for (const d of ['index', 'middle', 'ring', 'pinky']) bare[d][2] -= Q.ease; OUT['m:' + key] = { ...p, f: bare, s: p.f }; log('m:' + key, b); return;
      }
      const { pose, at } = GH.magRest(vm.hold.magBox, G.topMag, pistol, G.magMod), drum = pose === 'l_drum';
      const bm = new Fit({ grid: gridOf(G.mag, G.mag, at, drum ? 0.115 : 0.10), left: true, solid: true, prefer: FINGERS[POSES[pose].f], at }).run(POSES[pose], drum ? { press: 0.005, share: 0.14, roll: [-0.35, -0.1, 0.15, 0.4], deep: [-0.024, -0.012, 0], tilt: [-0.16, 0, 0.16], cant: [0, 0.14] } : { press: 0.0055, share: 0.15, roll: [-0.3, 0, 0.3], deep: [-0.010, 0, 0.010], tilt: [-0.1, 0.1] });
      OUT['m:' + key] = pack(bm); log('m:' + key, bm);
  }
  // ---- every magazine that can be put on, on every gun that takes it: each sits a little differently in its well
  if (!parts || parts.includes('m')) for (const [id, d] of Object.entries(ITEMS)) {
    const v = d.glb || d.model; if (d.type !== 'weapon' || BLADES.some((b) => b[0] === d.model) || d.model === 'shotgun' || d.model === 'revolver') continue;
    for (const [mid, m] of Object.entries(ITEMS)) {
      if (m.type !== 'mod' || m.slot !== 'mag' || m.model === 'tube' || !lab.modFits(d, m) || (m.only && !m.only.includes(id))) continue;
      give(id, { mag: mid }, {}, 2); const G = vm.gun, key = G.magMod && GH.magKey(v, G.magMod); if (!key || seen.has(key) || (only && !only.test(key))) continue;
      seen.add(key); if (G.mag.children.length) magazine(key, G, d.model === 'pistol');
    }
  }
  // ---- magazines of their own shape
  for (const [mid, m] of Object.entries(ITEMS)) {
    if (m.type !== 'mod' || m.slot !== 'mag' || !m.mesh || !(m.only || m.model === 'drum') || (parts && !parts.includes('m')) || seen.has(m.mesh) || (only && !only.test(m.mesh))) continue;
    seen.add(m.mesh); give(m.only ? m.only[0] : Object.keys(m.magTo || { w_kr556: 1 })[0], { mag: mid }, {}, 2); if (vm.gun.mag.children.length) magazine(m.mesh, vm.gun, false);
  }
  // ---- grip mods, on a reference gun: from the pistol-grip mount / the foregrip's own centre
  for (const [mid, m] of Object.entries(ITEMS)) {
    if (m.type !== 'mod' || (m.slot !== 'grip' && m.slot !== 'pgrip') || !m.model || (parts && !parts.includes(m.slot === 'grip' ? 'l' : 'r'))) continue;
    const host = m.only?.[0] || 'w_kr556', name = m.mesh || m.model + (m.variant ? '_' + m.variant : ''); if (seen.has(name) || (only && !only.test(name))) continue;
    give(host, { [m.slot]: mid }, {}, 2); const G = vm.gun, gg = G.group;
    if (m.slot === 'pgrip') {
      if (G.pgModel !== name) continue; seen.add(name);
      if (SAME[name]) { const [from, d] = SAME[name], h = lab.GRIPS[from]; OUT['r:' + name] = { ...h, p: h.p.map((x, i) => x + d[i]) }; continue; }
      const hv = ITEMS[host].glb || ITEMS[host].model, sh = m.mesh && AT[hv], c = GH.gripCentre(vm).add(vec(...(sh || [0, 0, 0]))), f = new Fit({ grid: gridOf(gg, gg, c.clone().add(vec(0, 0.006, -0.034)), 0.106), left: false, prefer: FINGERS.hammer, trigger: TRIG[hv] ? vec(0, ...TRIG[hv]) : findTrigger(gridOf(gg, gg, c.clone().add(vec(0, 0.006, -0.034)), 0.106), c), side: -0.011, at: c });
      const b = f.run(POSES.r_rifle, sh ? { roll: [0, 0.2, 0.4], deep: [-0.008, 0.004], tilt: [-0.2, 0], up: [-0.008, 0], cant: [0, 0.12] } : { roll: [-0.25, 0, 0.25], deep: [-0.008, 0, 0.008], tilt: [-0.12, 0.05] });
      const i = offTrigger(f, b); b.hold.p.sub(G.pgTop); OUT['r:' + name] = { ...pack(b), i }; log('r:' + name, b);
    } else {
      if (G.gripModel !== name) continue; seen.add(name);
      const at = G.gripHand.clone(), flat = /agrip|hstop|balance|_hip/.test(name), f = new Fit({ strain: (h) => { vm.hold.l = { p: h.p, q: h.q, f: FINGERS.hammer }; vm.armL.swivel = null; step({}, 1); return vm.armL.strain; }, grid: gridOf(gg, gg, at), left: true, prefer: FINGERS[flat ? 'wrap' : 'hammer'], at });
      const b = f.run(POSES[flat ? 'l_handguard' : 'l_foregrip'], { roll: [-0.35, 0, 0.35], deep: [-0.01, 0, 0.01], tilt: [-0.15, 0.1] });
      b.hold.p.sub(G.gripHand); OUT['l:' + name] = pack(b); log('l:' + name, b);
    }
  }
  if (parts) return OUT;
  // ---- blades: the hand on the handle, plus the off hand where a set lets it take hold
  for (const [name, pose] of BLADES) {
    if (!want(name)) continue;
    const id = Object.keys(ITEMS).find((i) => (ITEMS[i].motion || ITEMS[i].model) === name && ITEMS[i].dmg == null) || Object.keys(ITEMS).find((i) => (ITEMS[i].motion || ITEMS[i].model) === name); if (!id) continue;
    give(id, {}, {}, 2); const gg = vm.gun.group, S = MM.motionSet(name), rule = { bend: 0.6, bendT: 6, more: 0.10, press: 0.0100, share: 0.26, ...POSES[pose], ...(S.gripRule || {}) }, ring = pose === 'r_ring', at = vec(0, 0, ring ? 0.029 : 0);
    const f = new Fit({ grid: gridOf(gg, gg, at, 0.095), left: false, prefer: FINGERS.hammer, at, thread: ring ? vec(0, -0.004, 0.055) : null });
    const b = f.run(rule, { roll: ring ? [0, 0.2] : [-0.1, 0.15], deep: ring ? [-0.026, -0.020, -0.014, -0.008] : S.gripDeep || [-0.007, -0.001, 0.005], tilt: S.gripTilt || [-0.56, -0.42, -0.28], cant: [0, 0.14] }); OUT['b:' + name] = pack(b); log('b:' + name, b);
    for (const [n, o] of Object.entries(S.off || {})) if (o.pose) {
      const a = vec(...o.at), fl = new Fit({ grid: gridOf(gg, gg, a, 0.095), left: true, prefer: FINGERS.hammer, at: a }), bl = fl.run({ ...POSES[o.pose], ...o }, { roll: [-0.1, 0.2], deep: [-0.006, 0, 0.006], tilt: [-0.08, 0.08], cant: [0, 0.14] });
      OUT[`b:${name}:${n}`] = pack(bl); log(`b:${name}:${n}`, bl);
    }
  }
  // ---- what is thrown: the lever lies in the palm, the fingers close round the body
  for (const kind of ['frag', 'smoke', 'flash']) {
    if (!want(kind)) continue;
    const o = buildThrowable(kind), at = vec(0, kind === 'frag' ? 0.002 : -0.004, 0); o.updateMatrixWorld(true); const pin = o.getObjectByName('pin'); pin?.parent.remove(pin);
    const b = new Fit({ grid: gridOf(o, o, at, 0.098), left: false, prefer: FINGERS.ball, at }).run(POSES.r_throw, { roll: [-0.25, 0, 0.25], deep: [-0.014, -0.006, 0.002], tilt: [-0.15, 0.1], cant: [0, 0.14] });
    OUT['t:' + kind] = pack(b); log('t:' + kind, b);
  }
  return OUT;
}
