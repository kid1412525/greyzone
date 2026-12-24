// ============================================================
// GREYZONE — battle effects: window panes breaking.
// Cracks run out from the point that was hit (sectors; cross cracks close to the hit, few further out: long daggers, clipped to the pane), every cell becomes a real piece
// of glass: those near the hit fly with the round, the rest lets go a moment later and drops. Pieces lie on the floor or burst
// into crumbs; pointed remains stay in the frame. Pictures: none — clear faces, bright cut edges, glints from sun and sky.
// ============================================================
import * as THREE from 'three';
import { rand } from '../utils.js';

const MAXP = 440, NV = 10, VP = NV * 3, MAXJ = 16200, TAU = Math.PI * 2;
const _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

/** Part of a polygon with a·x + b·y ≤ c. */
function clip(P, a, b, c) {
  const out = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], u = a * p[0] + b * p[1] - c, w = a * q[0] + b * q[1] - c; if (u <= 0) out.push(p); if ((u < 0 && w > 0) || (u > 0 && w < 0)) { const t = u / (u - w); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } return out;
}
const turn = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; }, area = (P) => Math.abs(turn(P));
const mid = (P) => { let x = 0, y = 0; for (const p of P) { x += p[0]; y += p[1]; } return [x / P.length, y / P.length]; };
/** Distance from point c to the line p–q: the value the edge attribute has at the middle of the piece (0 on its rim). */
const off = (c, p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1; return Math.abs((c[0] - p[0]) * dy - (c[1] - p[1]) * dx) / l; };

function glassMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: '#9fbab8', roughness: 0.06, metalness: 0, transparent: true, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.5 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aEdge; varying float vEdge;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge = aEdge;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vEdge;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat eg = 1.0 - smoothstep(0.0, max(0.0028, fwidth(vEdge) * 1.15), vEdge); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.60, 0.84, 0.78), eg); diffuseColor.a = mix(0.10, 0.46, eg);')
      .replace('#include <opaque_fragment>', 'vec3 sg = reflectedLight.directSpecular + reflectedLight.indirectSpecular; diffuseColor.a = clamp(diffuseColor.a + min(0.6, max(sg.r, max(sg.g, sg.b)) * 0.7), 0.0, 1.0);\n#include <opaque_fragment>');
  };
  return m;
}

export class Shards {
  constructor(scene) {
    const mk = (n) => { const g = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['normal', 3], ['aEdge', 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage)); g.setDrawRange(0, 0); const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; m.renderOrder = 3; m.receiveShadow = true; scene.add(m); return m; };
    this.mat = glassMaterial(); this.fly = mk(MAXP * VP); this.jag = mk(MAXJ); this.L = new Array(MAXP).fill(null); this.i = 0; this.top = 0; this.j = 0; this.jTop = 0; this.live = 0; this.lo = 1e9; this.hi = -1; this.fly.onAfterRender = () => { this.lo = 1e9; this.hi = -1; };      // what has moved since it was last drawn
  }
  clear() { this.L.fill(null); this.i = this.top = this.j = this.jTop = this.live = 0; for (const m of [this.fly, this.jag]) m.geometry.setDrawRange(0, 0); }
  /** First frames of a raid: something (without size) is drawn, so the shader exists before the first window breaks. */
  warm(on) { if (this.top || this.jTop) return; for (const m of [this.fly, this.jag]) { m.geometry.attributes.position.array.fill(0, 0, 9); m.geometry.attributes.position.needsUpdate = true; m.geometry.setDrawRange(0, on ? 3 : 0); } }

  /** Break the pane c = [x0, y0, z0, x1, y1, z1] at h; dir: way of the round. fx: Effects. */
  break(c, h, dir, fx, few = false) {
    const X = c[3] - c[0] > c[5] - c[2], W = X ? c[3] - c[0] : c[5] - c[2], H = c[4] - c[1], pc = X ? (c[2] + c[5]) / 2 : (c[0] + c[3]) / 2, at = (u, v) => (X ? [c[0] + u, c[1] + v, pc] : [pc, c[1] + v, c[2] + u]);
    const hu = Math.max(0.02, Math.min(W - 0.02, X ? h.x - c[0] : h.z - c[2])), hv = Math.max(0.02, Math.min(H - 0.02, h.y - c[1])), along = X ? dir.z : dir.x, s = along >= 0 ? 1 : -1, n = few ? 8 : 11 + Math.floor(Math.random() * 4), R = [0]; let r = 0.045; const far = Math.hypot(Math.max(hu, W - hu), Math.max(hv, H - hv)); while (R[R.length - 1] < far) { R.push(r); r *= few ? 2.7 : rand(1.85, 2.3); }
    const rj = R.map((q) => Array.from({ length: n }, () => q * rand(0.78, 1.22))), th0 = rand(0, TAU), ray = Array.from({ length: n }, (_, k) => th0 + (k + rand(-0.3, 0.3)) * TAU / n), th = R.map(() => ray.map((a) => a + rand(-0.08, 0.08) * TAU / n)), pt = (j, k) => { const q = k % n, a = th[j][q] + (k >= n ? TAU : 0); return [hu + Math.cos(a) * rj[j][q], hv + Math.sin(a) * rj[j][q]]; };
    // floor on both sides of the wall
    const m = at(W / 2, 0), gy = [-1, 1].map((e) => fx.floorAt(m[0] + (X ? 0 : e * 0.45), c[1] + 0.25, m[2] + (X ? e * 0.45 : 0), 9)), g = fx.vacuum ? 1.62 : 9.8;
    for (let k = 0; k < n; k++) for (let j = 0, e = 1; j + 1 < R.length; j = e) {
      for (e = j + 1; e >= 2 && e + 1 < R.length && e - j < 3 && Math.random() < 0.24 + 0.14 * e;) e++;      // no cross crack here: the piece goes on outwards
      let P = j ? [pt(j, k)] : [[hu, hv]]; for (let i = j + 1; i <= e; i++) P.push(pt(i, k)); for (let i = e; i > j; i--) P.push(pt(i, k + 1)); if (j) P.push(pt(j, k + 1)); P = clip(clip(clip(clip(P, -1, 0, 0), 1, 0, W), 0, -1, 0), 0, 1, H); if (P.length < 3 || P.length > NV || area(P) < 0.00025) continue;
      const o = mid(P), w = at(o[0], o[1]), q = Math.hypot(o[0] - hu, o[1] - hv), near = Math.exp(-q / 0.30), au = (o[0] - hu) / (q || 1), av = (o[1] - hv) / (q || 1), f = s * (rand(1.6, 6.5) * near + rand(-0.62, 0.7) * (1 - near * 0.8)), out = rand(0.3, 2.2) * near + rand(0, 0.12), side = f * 1 >= 0 ? 1 : 0;
      this.add({ P: P.map((p) => [p[0] - o[0], p[1] - o[1]]), X, x: w[0], y: w[1], z: w[2], vx: X ? au * out : f, vy: av * out + rand(0, 1) * near, vz: X ? f : au * out, q: new THREE.Quaternion(), ax: new THREE.Vector3(X ? 1 : rand(-0.35, 0.35), rand(-0.3, 0.3), X ? rand(-0.35, 0.35) : 1).normalize(), w: (rand(2, 16) * near + rand(0.2, 1.6)) * (Math.random() < 0.5 ? -1 : 1), t: -(q * 0.05 + (1 - near) * rand(0, 0.16) + (near < 0.3 && Math.random() < 0.2 ? rand(0.2, 1.4) : 0)), g, gy: gy[side], life: rand(26, 48), rest: false, k: 1, size: Math.sqrt(area(P)) });
    }
    // pointed remains along the frame, longer in the corners
    const tooth = (P) => { if (turn(P) < 0) P.reverse(); const o = mid(P), n3 = X ? [0, 0, 1] : [-1, 0, 0]; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], e = off(o, a, b); this.put(at(o[0], o[1]), n3, e); this.put(at(a[0], a[1]), n3, 0); this.put(at(b[0], b[1]), n3, 0); } };
    const side = (L, f) => { let t = 0; while (t < L) { const a = t, b = Math.min(L, t + rand(0.05, 0.17)), e = Math.min(a, L - b), hgt = Math.random() < 0.22 ? 0 : rand(0.012, 0.07) + (e < 0.12 ? rand(0.02, 0.12) : Math.random() < 0.12 ? rand(0.05, 0.16) : 0); t = b; if (hgt > 0 && b - a > 0.02) { const m = a + (b - a) * rand(0.15, 0.85); tooth([f(a, 0), f(b, 0), f(m, hgt)]); } } };
    if (Math.min(W, H) > 0.4) { side(W, (a, b) => [a, b]); side(W, (a, b) => [a, H - b]); side(H, (a, b) => [b, a]); side(H, (a, b) => [W - b, a]); for (const k of ['position', 'normal', 'aEdge']) this.jag.geometry.attributes[k].needsUpdate = true; this.jag.geometry.setDrawRange(0, this.jTop); }
    this.lo = 0; this.hi = this.top - 1; this.fresh = true; return { u: hu, v: hv, s };
  }
  put(p, n, e) { const G = this.jag.geometry.attributes, i = this.j; G.position.array.set(p, i * 3); G.normal.array.set(n, i * 3); G.aEdge.array[i] = e; this.j = (i + 1) % MAXJ; this.jTop = Math.max(this.jTop, i + 1); }
  add(o) {
    const i = this.i, G = this.fly.geometry.attributes.aEdge; this.i = (i + 1) % MAXP; this.L[i] = o; o.i = i; this.top = Math.max(this.top, i + 1); this.live++; const P = o.P, c = [0, 0]; for (let k = 0; k < NV; k++) { const e = k < P.length ? off(c, P[k], P[(k + 1) % P.length]) : 0; G.array[(i * VP) + k * 3] = e; G.array[(i * VP) + k * 3 + 1] = G.array[(i * VP) + k * 3 + 2] = 0; } G.needsUpdate = true; this.write(o);
  }
  write(o) {
    const G = this.fly.geometry.attributes, A = G.position.array, N = G.normal.array, b = o.i * VP * 3, P = o.P, X = o.X; if (o.k <= 0) { A.fill(0, b, b + VP * 3); return; }
    _n.set(X ? 0 : -1, 0, X ? 1 : 0).applyQuaternion(o.q); const V = []; for (const p of P) { _v.set(X ? p[0] : 0, p[1], X ? 0 : p[0]).multiplyScalar(o.k).applyQuaternion(o.q); V.push(_v.x + o.x, _v.y + o.y, _v.z + o.z); }
    let j = b; for (let k = 0; k < NV; k++) { if (k >= P.length) { A.fill(0, j, j + 9); j += 9; continue; } const a = k * 3, e = ((k + 1) % P.length) * 3; A[j] = o.x; A[j + 1] = o.y; A[j + 2] = o.z; A[j + 3] = V[a]; A[j + 4] = V[a + 1]; A[j + 5] = V[a + 2]; A[j + 6] = V[e]; A[j + 7] = V[e + 1]; A[j + 8] = V[e + 2]; for (let q = 0; q < 9; q += 3) { N[j + q] = _n.x; N[j + q + 1] = _n.y; N[j + q + 2] = _n.z; } j += 9; }
  }

  update(dt, fx) {
    if (!this.live) return; let { lo, hi } = this;
    for (let i = 0; i < this.top; i++) {
      const o = this.L[i]; if (!o) continue; o.t += dt; if (o.t < 0) continue;
      if (o.rest) { if (o.t < o.life) continue; o.k = Math.max(0, 1 - (o.t - o.life) / 0.5); if (o.k <= 0) { this.L[i] = null; this.live--; } } else {
        o.vy -= o.g * dt; const d = Math.exp(-0.25 * dt); o.vx *= d; o.vz *= d; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (o.vy < -1) o.w += (o.w > 0 ? 1 : -1) * dt * 5; _q.setFromAxisAngle(o.ax, o.w * dt); o.q.premultiply(_q);
        if (o.vy < 0 && o.y - o.size * 0.3 < o.gy) {
          const hard = -o.vy; if (hard > 2.2 && Math.random() < 0.5 + o.size) { const m = Math.min(16, 2 + Math.floor(o.size * 34)); for (let q = 0; q < m; q++) fx.bits.toss('glass', o.x + rand(-0.5, 0.5) * o.size, o.gy + 0.02, o.z + rand(-0.5, 0.5) * o.size, o.vx * 0.4 + rand(-1.3, 1.3), rand(0.4, 1.9), o.vz * 0.4 + rand(-1.3, 1.3), rand(0.008, 0.03), [0.66, 0.78, 0.77], o.gy, rand(12, 26)); if (Math.random() < 0.7 || o.size < 0.06) o.k = 0; else o.k = rand(0.45, 0.75); }
          if (o.k <= 0) { this.L[i] = null; this.live--; } else { o.rest = true; o.y = o.gy + rand(0.003, 0.009); _a.set(o.X ? 0 : -1, 0, o.X ? 1 : 0); o.q.setFromUnitVectors(_a, _v.set(rand(-0.05, 0.05), Math.random() < 0.5 ? 1 : -1, rand(-0.05, 0.05)).normalize()); _q.setFromAxisAngle(UP, rand(0, TAU)); o.q.premultiply(_q); }
        }
      }
      this.write(o); lo = Math.min(lo, i); hi = Math.max(hi, i);
    }
    if (hi < 0 && !this.fresh) return; for (const k of ['position', 'normal']) { const a = this.fly.geometry.attributes[k]; a.clearUpdateRanges(); if (!this.fresh) a.addUpdateRange(lo * VP * 3, (hi - lo + 1) * VP * 3); a.needsUpdate = true; } this.fresh = false; this.lo = lo; this.hi = hi; this.fly.geometry.setDrawRange(0, this.top * VP);
  }
}
