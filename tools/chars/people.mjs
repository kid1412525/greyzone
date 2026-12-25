// Rocketbox avatar -> character parts in the runtime skeleton (metres, y up, facing +z, rest pose of the library).
import * as THREE from 'three';
import { readAvatar } from './rocketbox.mjs';
import { Part } from './geo.mjs';
import { SC, ID, NAMES, boneId } from './skel.mjs';
const V3 = THREE.Vector3, sm = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
export class Avatar {
  constructor(file, name = file) {
    this.name = name; const a = this.a = readAvatar(file); const V = a.V; this.pos = new Float32Array(V * 3); this.nor = new Float32Array(V * 3);
    for (let v = 0; v < V; v++) { const [x, y, z] = a.pos.subarray(v * 3, v * 3 + 3), [i, j, k] = a.nor.subarray(v * 3, v * 3 + 3); this.pos.set([x * SC, z * SC, -y * SC], v * 3); this.nor.set([i, k, -j], v * 3); }
    this.bind = Float32Array.from(NAMES.flatMap((n, i) => { const src = Object.keys(a.w || {}).length; void src; void i; return [0, 0, 0]; }));
    for (const [n, w] of a.world) if (/^Bip01/.test(n) && !/Finger|Eye|Jaw|Lip|Mouth|Tongue|Masseter|Caninus|Cheek|brow|Nose|lip$/.test(n)) { const b = boneId(n); if (n === 'Bip01') continue; this.bind.set(w.p.map((q) => q * SC), b * 3); }
    const cp = (d, s) => this.bind.copyWithin(d * 3, s * 3, s * 3 + 3); cp(ID.lForeTw, ID.lFore); cp(ID.rForeTw, ID.rFore); cp(ID.lUpSw, ID.lUp); cp(ID.rUpSw, ID.rUp);
    this.fp = new Map(); for (const [n, w] of a.world) if (/Finger/.test(n)) { const p = new V3(...w.p).multiplyScalar(SC); this.fp.set(n.replace('Bip01_', ''), p); const b = boneId(n); if (b !== undefined && b !== 5) this.bind.set(p.toArray(), b * 3); }
  }
  at(b) { return new V3(this.bind[b * 3], this.bind[b * 3 + 1], this.bind[b * 3 + 2]); }
  /** Part from the triangles for which keep(material, piece index, triangle) is true. zone(v) -> tint zone. The fingers keep their own bones: how they close is decided in the game (src/chars/hands.js). */
  part(keep, { zone = null } = {}) {
    const a = this.a, g = new Part(), map = new Map(), v3 = new V3(), n3 = new V3();
    const piece = new Int32Array(a.tris).fill(-1); a.pieces.forEach((p, i) => { for (const t of p.tris) piece[t] = i; });
    const elbow = { 8: [this.at(8), this.at(9)], 12: [this.at(12), this.at(13)], 7: [this.at(7), this.at(8)], 11: [this.at(11), this.at(12)] };
    const conv = (v) => {
      let q = map.get(v); if (q !== undefined) return q; const p = v3.fromArray(this.pos, v * 3).clone(), n = n3.fromArray(this.nor, v * 3).clone();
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

/** Sleeves from the middle of the forearm to the finger tips: the part of the arms that is seen close up and gets rounder (Part.round). */
export const HANDS = (x, y, z) => { const a = Math.abs(x); return a > 0.40 && y > 0.6 && (a - 0.205) * 0.7212 + (y - 1.392) * -0.6925 + (z + 0.025) * 0.0215 > 0.385; };
