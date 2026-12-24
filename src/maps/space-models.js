// ============================================================
// GREYZONE — 宇宙基地「灰ノ海」: prop models (Poly Haven CC0 + NASA 3D Resources, see public/models/space/CREDITS.txt).
//   public/models/space/models.bin.gz   quantised geometry of every model   (tools/space/models.py)
//   space-models-data.js             directory: offsets, bounds
//   public/textures/space/props_*    one atlas for solid things, one for plants
// SpaceKit.put() only notes a placement (and its collision) while the map is built. When the files have arrived the
// placements are merged per region into one mesh per atlas, with the light of the room's lamps in the vertices.
// ============================================================
import * as THREE from 'three';
import { MODELS } from './space-models-data.js';
import { SpaceKit } from './space-kit.js';
import { solid } from './space-props.js';

/** The pack is gzip data; a server that already unpacked it on the way (Content-Encoding) is fine too. */
async function unzip(buf) {
  const h = new Uint8Array(buf, 0, 2); if (h[0] !== 0x1f || h[1] !== 0x8b) return buf;
  if (typeof DecompressionStream === 'function') return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const { gunzipSync } = await import('three/addons/libs/fflate.module.js'); return gunzipSync(new Uint8Array(buf)).buffer;
}

const ROOT = ((import.meta.env && import.meta.env.BASE_URL) || '/') + 'models/space/';
let file = null; const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();

/** Place a model: floor at y, turned by yaw. o: s scale, solid (default true), tint, shrink (collision scale), pitch, roll. */
SpaceKit.prototype.put = function put(name, x, y, z, yaw = 0, o = {}) {
  if (this.mute) return this;
  const m = MODELS[name]; if (!m) { (this.missing ||= new Set()).add(name); return this; }
  let pitch = o.pitch || 0, roll = o.roll || 0; if (this.T) { _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(pitch, yaw, roll, 'YXZ')), _s.set(1, 1, 1)).premultiply(this.T).decompose(_p, _q, _s); _e.setFromQuaternion(_q, 'YXZ'); x = _p.x; y = _p.y; z = _p.z; pitch = _e.x; yaw = _e.y; roll = _e.z; }   // inside at(): local coordinates
  const s = o.s || 1; (this.models ||= []).push({ name, x, y, z, yaw, s, pitch, roll, tint: o.tint || null, zone: this.zone, reg: this.reg });
  if (o.solid !== false) { const k = o.shrink || 0.94; solid(this.w, x, y, z, yaw, m.sz[0] * s * k, m.sz[1] * s, m.sz[2] * s * k); } return this;
};

const frame = () => new Promise((r) => (document.hidden ? setTimeout(r, 16) : requestAnimationFrame(r)));

/** Load the pack (once per page) and build the meshes of this world in small slices. */
export async function loadModels(w, K, M) {
  if (!K.models?.length) return; const bin = await (file ||= fetch(ROOT + 'models.bin.gz').then((r) => { if (!r.ok) throw new Error('models.bin.gz ' + r.status); return r.arrayBuffer(); }).then(unzip).catch((e) => { file = null; throw e; }));
  const byZone = K.zones.map((_, z) => K.lamps.filter((l) => l.zone === z)), groups = new Map(); for (const p of K.models) { const k = p.reg + '|' + MODELS[p.name].k; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); }
  let t = performance.now(); let tn = null; const e = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), mt = new THREE.Matrix4(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), col = new THREE.Color(); K.propMeshes = [];
  for (const [key, list] of groups) {
    const plant = key.endsWith('|1'); let V = 0, I = 0; for (const p of list) { V += MODELS[p.name].v; I += MODELS[p.name].i; }
    const P = new Float32Array(V * 3), N = new Int8Array(V * 4), T = new Uint16Array(V * 2), C = new Uint8Array(V * 4), L0 = new Uint8Array(V * 4), L1 = new Uint8Array(V * 4), X = new Uint32Array(I); let v = 0, i = 0;
    for (const p of list) {
      if (performance.now() - t > 5) { await frame(); if (w.disposed) return; t = performance.now(); }
      const m = MODELS[p.name], mp = new Uint16Array(bin, m.o[0], m.v * 3), mn = new Int8Array(bin, m.o[1], m.v * 4), mu = new Uint16Array(bin, m.o[2], m.v * 2), mc = new Uint8Array(bin, m.o[3], m.v * 4), mi = new Uint16Array(bin, m.o[4], m.i), out = !p.zone || K.zones[p.zone].open;
      mt.compose(ps.set(p.x, p.y, p.z), q.setFromEuler(e.set(p.pitch, p.yaw, p.roll)), sc.setScalar(p.s)); const E = mt.elements, cy = p.y + m.sz[1] * p.s * 0.6 + 0.1; if (p.tint) { col.set(p.tint); tn = [Math.sqrt(col.r), Math.sqrt(col.g), Math.sqrt(col.b)]; }
      // which lamps reach this object (one shadow ray each, from its upper middle)
      const lamps = byZone[p.zone].filter((l) => { const dx = l.p[0] - p.x, dy = l.p[1] - cy, dz = l.p[2] - p.z, d = Math.hypot(dx, dy, dz); return d < l.r && (d < 1.2 || !w.phys.raycast(p.x + dx / d * 0.75, cy + dy / d * 0.75, p.z + dz / d * 0.75, dx / d, dy / d, dz / d, d - 1.05)); }), amb = out ? 0 : 0.075 * K.zones[p.zone].light, base = v;
      for (let a = 0; a < m.v; a++, v++) {
        const x = m.lo[0] + mp[a * 3] * m.sz[0] / 65535, y = m.lo[1] + mp[a * 3 + 1] * m.sz[1] / 65535, z = m.lo[2] + mp[a * 3 + 2] * m.sz[2] / 65535, wx = E[0] * x + E[4] * y + E[8] * z + E[12], wy = E[1] * x + E[5] * y + E[9] * z + E[13], wz = E[2] * x + E[6] * y + E[10] * z + E[14];
        const a0 = mn[a * 4], b0 = mn[a * 4 + 1], c0 = mn[a * 4 + 2], k = 1 / p.s, nx = (E[0] * a0 + E[4] * b0 + E[8] * c0) * k, ny = (E[1] * a0 + E[5] * b0 + E[9] * c0) * k, nz = (E[2] * a0 + E[6] * b0 + E[10] * c0) * k;
        P[v * 3] = wx; P[v * 3 + 1] = wy; P[v * 3 + 2] = wz; N[v * 4] = nx; N[v * 4 + 1] = ny; N[v * 4 + 2] = nz; T[v * 2] = mu[a * 2]; T[v * 2 + 1] = 65535 - mu[a * 2 + 1]; C[v * 4 + 3] = 255; for (let c = 0; c < 3; c++) C[v * 4 + c] = p.tint ? mc[a * 4 + c] * tn[c] : mc[a * 4 + c];
        L0[v * 4 + 3] = p.zone; if (out) L1[v * 4 + 3] = 255; else if (K.zones[p.zone].id === 'dome') L1[v * 4 + 3] = 105; if (!p.zone && !lamps.length) continue; const r = K._light(lamps, wx, wy, wz, nx / 127, ny / 127, nz / 127, null, 1, amb, out ? null : K.bounce?.[p.zone]); L0[v * 4] = r[0]; L0[v * 4 + 1] = r[1]; L0[v * 4 + 2] = r[2]; if (!out) { L1[v * 4] = r[3]; L1[v * 4 + 1] = r[4]; L1[v * 4 + 2] = r[5]; }
      }
      for (let a = 0; a < m.i; a++) X[i++] = base + mi[a];
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aL0', new THREE.BufferAttribute(L0, 4, true)); g.setAttribute('aL1', new THREE.BufferAttribute(L1, 4, true)); g.setIndex(new THREE.BufferAttribute(X, 1)); g.computeBoundingBox(); g.computeBoundingSphere();
    const me = new THREE.Mesh(g, plant ? M.plants : M.props); me.name = 'sp:props:' + key; me.castShadow = me.receiveShadow = true; if (plant) me.customDepthMaterial = M._plantDepth; K.sortOut(me, 'props', key.split('|')[0]); w.objects.add(me); K.propMeshes.push(me); await frame(); if (w.disposed) return; t = performance.now();
  }
  if (w.wx) w.wx.dirty = true;
}
