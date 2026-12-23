// Rocketbox avatar -> character parts in the runtime skeleton (metres, y up, facing +z, rest pose of the library).
import * as THREE from 'three';
import { readAvatar } from './rocketbox.mjs';
import { Part } from './geo.mjs';
import { SC, ID, NAMES, boneId } from './skel.mjs';
const V3 = THREE.Vector3, sm = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
/** Finger poses baked into the hands: joint angles (deg) of index … little finger, thumb = [flex, flex, flex, swing towards the palm]. */
export const HANDS = {
  grip: { f: [[12, 28, 12], [58, 78, 42], [62, 80, 42], [66, 82, 42]], t: [18, 22, 18, 34] },
  support: { f: [[44, 46, 22], [48, 50, 24], [52, 52, 24], [56, 54, 24]], t: [6, 12, 8, 18] },
  relax: { f: [[10, 18, 10], [14, 22, 12], [18, 25, 14], [22, 28, 14]], t: [4, 10, 8, 6] },
  hold: { f: [[38, 52, 26], [42, 56, 28], [46, 58, 28], [50, 60, 28]], t: [12, 18, 14, 26] },
};
export class Avatar {
  constructor(file, name = file) {
    this.name = name; const a = this.a = readAvatar(file); const V = a.V; this.pos = new Float32Array(V * 3); this.nor = new Float32Array(V * 3);
    for (let v = 0; v < V; v++) { const [x, y, z] = a.pos.subarray(v * 3, v * 3 + 3), [i, j, k] = a.nor.subarray(v * 3, v * 3 + 3); this.pos.set([x * SC, z * SC, -y * SC], v * 3); this.nor.set([i, k, -j], v * 3); }
    this.bind = Float32Array.from(NAMES.flatMap((n, i) => { const src = Object.keys(a.w || {}).length; void src; void i; return [0, 0, 0]; }));
    for (const [n, w] of a.world) if (/^Bip01/.test(n) && !/Finger|Eye|Jaw|Lip|Mouth|Tongue|Masseter|Caninus|Cheek|brow|Nose|lip$/.test(n)) { const b = boneId(n); if (n === 'Bip01') continue; this.bind.set(w.p.map((q) => q * SC), b * 3); }
    const cp = (d, s) => this.bind.copyWithin(d * 3, s * 3, s * 3 + 3); cp(ID.lForeTw, ID.lFore); cp(ID.rForeTw, ID.rFore); cp(ID.lUpSw, ID.lUp); cp(ID.rUpSw, ID.rUp);
    this.fp = new Map(); for (const [n, w] of a.world) if (/Finger/.test(n)) this.fp.set(n.replace('Bip01_', ''), new V3(...w.p).multiplyScalar(SC));
  }
  at(b) { return new V3(this.bind[b * 3], this.bind[b * 3 + 1], this.bind[b * 3 + 2]); }
  /** Rigid transforms of the finger bones for a pose of HANDS. */
  fingers(side, pose) {
    const P = HANDS[pose], s = side === 'L' ? 1 : -1, f = (k) => this.fp.get(`${side}_Finger${k}`), hand = this.at(side === 'L' ? ID.lHand : ID.rHand), along = f('2').clone().sub(hand).normalize(), across = f('1').clone().sub(f('4')).normalize(), palm = along.clone().cross(across).multiplyScalar(s).normalize(), M = new Map();
    const chain = (k, ax, ang) => { let T = new THREE.Matrix4(); ['', '1', '2'].forEach((q, i) => { const n = k + q, o = f(n).clone().applyMatrix4(T), R = new THREE.Matrix4().makeTranslation(o.x, o.y, o.z).multiply(new THREE.Matrix4().makeRotationAxis(ax[i] || ax[0], ang[i] * Math.PI / 180)).multiply(new THREE.Matrix4().makeTranslation(-o.x, -o.y, -o.z)); T = R.clone().multiply(T); M.set(`Bip01_${side}_Finger${n}`, T.clone()); }); };
    for (let k = 1; k <= 4; k++) { const d = f(k + '1').clone().sub(f(String(k))).normalize(), ax = d.clone().cross(palm).normalize(); chain(String(k), [ax], P.f[k - 1]); }
    const td = f('01').clone().sub(f('0')).normalize(), swing = along.clone().multiplyScalar(-s), flex = td.clone().cross(palm.clone().add(across.clone().multiplyScalar(-0.9)).normalize()).normalize(), q = new THREE.Quaternion().setFromAxisAngle(swing, P.t[3] * Math.PI / 180); chain('0', [flex.clone().applyQuaternion(q)], P.t);
    // thumb base swing first
    const o = f('0'), S = new THREE.Matrix4().makeTranslation(o.x, o.y, o.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q)).multiply(new THREE.Matrix4().makeTranslation(-o.x, -o.y, -o.z)); for (const n of ['0', '01', '02']) { const k = `Bip01_${side}_Finger${n}`; M.set(k, M.get(k).multiply(S)); }
    return M;
  }
  /** Part from the triangles for which keep(material, piece index, triangle) is true. hands: { L, R } finger poses. zone(v) -> tint zone. */
  part(keep, { hands = null, zone = null } = {}) {
    const a = this.a, g = new Part(), map = new Map(), v3 = new V3(), n3 = new V3(), M = new Map(); if (hands) for (const s of ['L', 'R']) if (hands[s]) for (const [k, m] of this.fingers(s, hands[s])) M.set(k, m);
    const piece = new Int32Array(a.tris).fill(-1); a.pieces.forEach((p, i) => { for (const t of p.tris) piece[t] = i; });
    const elbow = { 8: [this.at(8), this.at(9)], 12: [this.at(12), this.at(13)], 7: [this.at(7), this.at(8)], 11: [this.at(11), this.at(12)] };
    const conv = (v) => {
      let q = map.get(v); if (q !== undefined) return q; const p = v3.fromArray(this.pos, v * 3).clone(), n = n3.fromArray(this.nor, v * 3).clone();
      if (M.size) { const p2 = new V3(), n2 = new V3(); let any = false; for (let k = 0; k < 4; k++) { const w = a.sw[v * 4 + k]; if (!w) continue; const m = M.get(a.bones[a.si[v * 4 + k]]); if (m) { any = true; p2.addScaledVector(p.clone().applyMatrix4(m), w); n2.addScaledVector(n.clone().transformDirection(m), w); } else { p2.addScaledVector(p, w); n2.addScaledVector(n, w); } } if (any) { p.copy(p2); n.copy(n2).normalize(); } }
      const W = new Map(); for (let k = 0; k < 4; k++) { const w = a.sw[v * 4 + k]; if (w > 0) { const b = boneId(a.bones[a.si[v * 4 + k]]); W.set(b, (W.get(b) || 0) + w); } }
      // spread the roll of the hand along the forearm, and the roll of the upper arm away from the shoulder
      for (const [b, tw] of [[8, ID.lForeTw], [12, ID.rForeTw]]) if (W.has(b)) { const [o, e] = elbow[b], d = e.clone().sub(o), t = sm((p.clone().sub(o).dot(d) / d.lengthSq() - 0.12) / 0.8), w = W.get(b); W.set(b, w * (1 - t)); W.set(tw, w * t); }
      for (const [b, sw] of [[7, ID.lUpSw], [11, ID.rUpSw]]) if (W.has(b)) { const [o, e] = elbow[b], d = e.clone().sub(o), t = sm((p.clone().sub(o).dot(d) / d.lengthSq() - 0.05) / 0.6), w = W.get(b); W.set(b, w * t); W.set(sw, w * (1 - t)); }
      const L = [...W].filter((e) => e[1] > 0.004).sort((x, y) => y[1] - x[1]).slice(0, 4), s = L.reduce((c, e) => c + e[1], 0) || 1; const uv = [a.uv[v * 2], 1 - a.uv[v * 2 + 1]];
      q = g.vert(p.toArray(), n.toArray(), uv, L.map((e) => e[0]), L.map((e) => e[1] / s), zone ? zone(uv, p, L[0]?.[0] ?? 0) : 0); map.set(v, q); return q;
    };
    for (let t = 0; t < a.tris; t++) if (keep(a.mats[a.mat[t]], piece[t], t)) g.i.push(conv(a.idx[t * 3]), conv(a.idx[t * 3 + 1]), conv(a.idx[t * 3 + 2])); return g;
  }
}
