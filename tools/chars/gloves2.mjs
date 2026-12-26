// The gloves everybody wears: the first-person glove (public/models/arms/arm.glb, our own model, tools/blender/hand.py) made lighter and put on the hand bones of the people.
//   node tools/chars/gloves2.mjs     -> public/models/chars/hands.bin, part gl_fp (three levels) in chars.json; the pictures come from gloves2.py
// Both hands have the same joints but other lengths and another rest pose: each bone gets a map from one to the other (joint on joint, direction on direction, bending axis on bending axis,
// stretched to its length); a corner is carried by the maps of its bones, weighted like its skin.
import fs from 'node:fs'; import path from 'node:path'; import * as THREE from 'three'; import { Part, Pack } from './geo.mjs'; import { ID } from './skel.mjs';
const V3 = THREE.Vector3, M4 = THREE.Matrix4, here = path.dirname(new URL(import.meta.url).pathname), PUB = path.join(here, '../../public/models'), OUT = PUB + '/chars', J = JSON.parse(fs.readFileSync(OUT + '/chars.json'));
const d = fs.readFileSync(PUB + '/arms/arm.glb'), jl = d.readUInt32LE(12), G = JSON.parse(d.subarray(20, 20 + jl)), bin = d.subarray(28 + jl);
const TY = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 1], 5126: [Float32Array, 1] }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const acc = (i) => { const a = G.accessors[i], v = G.bufferViews[a.bufferView], [T, k] = TY[a.componentType], n = NC[a.type], B = T.BYTES_PER_ELEMENT, st = v.byteStride || B * n, o = (v.byteOffset || 0) + (a.byteOffset || 0), r = new Float64Array(a.count * n); for (let e = 0; e < a.count; e++) for (let c = 0; c < n; c++) { const q = o + e * st + c * B, x = T === Float32Array ? bin.readFloatLE(q) : T === Uint16Array ? bin.readUInt16LE(q) : T === Uint32Array ? bin.readUInt32LE(q) : T === Int8Array ? bin.readInt8(q) : bin[q]; r[e * n + c] = a.normalized ? Math.max(-1, x / k) : x; } return r; };
const prim = G.meshes.find((m) => m.name === 'glove').primitives[0], A = Object.fromEntries(Object.entries(prim.attributes).map(([k, i]) => [k, acc(i)])), I = acc(prim.indices), skin = G.skins[0], ibm = acc(skin.inverseBindMatrices);
const bone = skin.joints.map((n, i) => ({ name: G.nodes[n].name, w: new M4().fromArray(ibm, i * 16).invert() })), at = (n) => bone.find((b) => b.name === n);
const bind = (i) => new V3(J.bind[i * 3], J.bind[i * 3 + 1], J.bind[i * 3 + 2]), frame = (f, a) => { f = f.clone().normalize(); const x = a.clone().addScaledVector(f, -a.dot(f)).normalize(); return new M4().makeBasis(f, x, f.clone().cross(x)); };
const NAME = { thumb: 'T', index: '1', middle: '2', ring: '3', pinky: '4' }, g = new Part(), V = A.POSITION.length / 3;
for (const s of ['l', 'r']) {   // the model is a right hand; mirrored in the plane of its palm it is a left one
  const H = J.hands[s], h = ID[s + 'Hand'], wr = bind(h), maps = [], to = [];
  bone.forEach((b, k) => {
    const m = /^(thumb|index|middle|ring|pinky)(\d)$/.exec(b.name); let i = h, M;
    if (!m) { const kn = ['1', '2', '3', '4'].map((q) => bind(ID[`${s}F${q}0`])).reduce((a, q) => a.add(q), new V3()).multiplyScalar(0.25), k0 = ['index1', 'middle1', 'ring1', 'pinky1'].map((q) => new V3().setFromMatrixPosition(at(q).w)).reduce((a, q) => a.add(q), new V3()).multiplyScalar(0.25), w0 = new V3().setFromMatrixPosition(at('hand').w);
      const al = new V3(...H.along), ac = new V3(...H.across), kd = kn.clone().sub(wr), kf = k0.clone().sub(w0), S = kd.dot(al) / -kf.z;
      M = new M4().makeTranslation(wr).multiply(new M4().makeBasis(al, ac, new V3(...H.palm))).multiply(new M4().makeScale(S, 0.98, 0.98)).multiply(new M4().makeBasis(new V3(0, 0, -1), new V3(0, 1, 0), new V3(-1, 0, 0)).transpose()).multiply(new M4().makeTranslation(w0.clone().negate()));
      if (b.name !== 'hand') i = ID[s + 'ForeTw'];
    } else {
      const n = +m[2] - 1, F = `${s}F${NAME[m[1]]}`; i = ID[F + n]; const p = bind(i), dir = n < 2 ? bind(i + 1).sub(p) : p.clone().sub(bind(i - 1)), ax = new V3(...(m[1] === 'thumb' ? H.thumb : H.flex[+NAME[m[1]] - 1])), p0 = new V3().setFromMatrixPosition(b.w), next = n < 2 ? new V3().setFromMatrixPosition(at(m[1] + (n + 2)).w) : null, f0 = new V3(0, 0, -1).transformDirection(b.w), a0 = new V3(-1, 0, 0).transformDirection(b.w), len = n < 2 ? dir.length() / next.distanceTo(p0) : 0.90, w = 0.93;
      const Fc = frame(dir, ax), Ff = frame(f0, a0); M = new M4().makeTranslation(p).multiply(Fc).multiply(new M4().makeScale(len, s === 'l' ? -w : w, w)).multiply(Ff.clone().transpose()).multiply(new M4().makeTranslation(p0.clone().negate()));
    }
    maps[k] = { M, N: new THREE.Matrix3().getNormalMatrix(M) }; to[k] = i;
  });
  const b0 = g.V, p = new V3(), q = new V3(), n = new V3(), nn = new V3();
  for (let v = 0; v < V; v++) {
    p.set(0, 0, 0); n.set(0, 0, 0); const W = new Map(); for (let e = 0; e < 4; e++) { const w = A.WEIGHTS_0[v * 4 + e], k = A.JOINTS_0[v * 4 + e]; if (!w) continue; const X = maps[k]; q.fromArray(A.POSITION, v * 3).applyMatrix4(X.M); p.addScaledVector(q, w); nn.fromArray(A.NORMAL, v * 3).applyMatrix3(X.N).normalize(); n.addScaledVector(nn, w); W.set(to[k], (W.get(to[k]) || 0) + w); }
    n.normalize(); const E = [...W].sort((x, y) => y[1] - x[1]), t = E.reduce((c, e) => c + e[1], 0); g.vert(p.toArray(), n.toArray(), [A.TEXCOORD_0[v * 2], A.TEXCOORD_0[v * 2 + 1]], E.map((e) => e[0]), E.map((e) => e[1] / t), 1);
  }
  // keep the outside: the lining of the cuff is never seen; the winding follows the normals
  let flip = 0; const cr = (a, b, c) => { const P = [a, b, c].map((v) => new V3(...g.p.slice(v * 3, v * 3 + 3))), N = [a, b, c].reduce((o, v) => o.add(new V3(...g.n.slice(v * 3, v * 3 + 3))), new V3()); return P[1].sub(P[0]).cross(P[2].sub(P[0])).dot(N); }; for (let t = 0; t < I.length; t += 3) flip += cr(b0 + I[t], b0 + I[t + 1], b0 + I[t + 2]) < 0 ? 1 : -1;
  const back = (v) => A.POSITION[v * 3 + 2] > 0.066; for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]]; if (back(a) && back(b) && back(c)) continue; g.i.push(b0 + a, ...(flip > 0 ? [b0 + c, b0 + b] : [b0 + b, b0 + c])); } console.log(s, 'winding', flip > 0 ? 'turned' : 'as it was', flip);
}
const g0 = g.filter(() => true), P = new Pack(), L = [0.160, 0.034, 0.0060].map((r, k) => (k < 2 ? g0.simplify(r, 0.05) : g0.simplify(r, 0.5, null, true))); console.log('triangles', g0.T, '->', L.map((q) => q.T).join(' / '), JSON.stringify(g0.bounds()));
(J.mean ||= {}).glove = '898989'; J.parts.gl_fp = { f: 'hands', tex: 'glove', l: L.map((q) => P.part(q)) }; fs.writeFileSync(OUT + '/hands.bin', P.buffer()); fs.writeFileSync(OUT + '/chars.json', JSON.stringify(J)); console.log('hands.bin', (P.n / 1024).toFixed(0), 'KB');
