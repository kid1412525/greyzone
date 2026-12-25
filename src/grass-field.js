// ============================================================
// GREYZONE — grass (草むら).
//
//   field   short tufts laid out on a wrapped grid that follows the camera (one draw call, ~8–11k tufts): dense where the map says
//           grass grows (world.grassAt), none on roads, floors or under things. At most ~35 cm high, so nothing hides in it.
//   clumps  the maps' own tall tufts (K.grass …) as dry pampas-like clumps, one draw call per 48 m tile.
// Cards are photographs (Poly Haven, CC0 — tools/blender/grass_atlas.py). Lit with an upward normal like the ground, swaying
// a little; fading in at the rim and shrinking right in front of the lens. 画質「低」 / touch devices keep the old tufts.
// ============================================================
import * as THREE from 'three';
import { terrainH } from './terrain.js';
import { touchMode } from './touch-mode.js';
import { lightVolumeShader } from './light-volume.js';
import { PROP_UNIFORMS } from './prop-models.js';

const URL_ = ((import.meta.env && import.meta.env.BASE_URL) || '/') + 'textures/plants/grass.webp';
let tex = null; const mats = [];
const UG = { uGCam: { value: new THREE.Vector3() }, uGR: { value: 30 } };

export const grassWanted = (q) => !touchMode && q?.pbr !== false && !/[?&]nograss\b/.test(globalThis.location?.search || '');

/** field: the carpet around the camera (fades at its rim) · otherwise fixed clumps. */
function material(field) {
  const k = field ? 1 : 0; if (mats[k]) return mats[k];
  tex ||= new THREE.TextureLoader().load(URL_, undefined, undefined, () => console.warn('[grass] texture missing')); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = mats[k] = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.95, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    lightVolumeShader(sh); Object.assign(sh.uniforms, UG, { uPropTime: PROP_UNIFORMS.uPropTime, uPropWet: PROP_UNIFORMS.uPropWet });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 iA; attribute vec4 iB; uniform vec3 uGCam; uniform float uGR, uPropTime; varying vec4 vG;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize( vec3( 0.0, 1.0, 0.0 ) + vec3( sin( iA.w ), 0.0, cos( iA.w ) ) * 0.18 );\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3( 1.0, 0.0, 0.0 );\n#endif')
      .replace('#include <begin_vertex>', `
        float gd = distance( iA.xz, uGCam.xz ), gs = iB.x;
        ${field ? `gs *= 1.0 - smoothstep( uGR * 0.80, uGR, gd );                                             // the field grows in at its rim
        gs *= smoothstep( 0.35, 1.5, distance( iA.xyz + vec3( 0.0, 0.2, 0.0 ), uGCam ) );` : ''}
        float gc = cos( iA.w ), gn = sin( iA.w ); vec3 transformed = vec3( position.x * gc + position.z * gn, position.y, position.z * gc - position.x * gn ) * gs;
        float gw = sin( uPropTime * 1.3 + iA.x * 0.35 + iA.z * 0.27 ) * 0.6 + sin( uPropTime * 3.1 + iA.x * 1.7 + iA.z * 1.1 ) * 0.4;
        transformed.xz += vec2( 0.8, 0.5 ) * gw * 0.075 * uv.y * uv.y * gs * ( 0.4 + position.y );
        transformed += iA.xyz; vG = vec4( iB.w, uv.y, iB.z, 0.0 );`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        { float t = iB.y; vMapUv = iB.z > 1.5 ? vec2( ( t * 682.0 + 2.0 + uv.x * 676.0 ) / 2048.0, uv.y * 0.492 ) : vec2( ( t * 409.0 + 4.0 + uv.x * 400.0 ) / 2048.0, ( iB.z > 0.5 ? 0.5 : 0.75 ) + uv.y * 0.242 + 0.004 ); }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vG; uniform float uPropWet;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= ( 0.40 + 0.60 * smoothstep( 0.0, 0.60, vG.y ) ) * vG.x * ( 1.0 - 0.25 * uPropWet ) * ( vG.z > 1.5 ? vec3( 0.80, 0.77, 0.63 ) : vec3( 1.0 ) );')
      .replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.0;').replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  mat.customProgramCacheKey = () => 'gzgrass' + k;
  return mat;
}

/** n crossing cards, w x h metres, foot at the origin. */
function cards(n, w, h) {
  const P = [], U = [], I = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI, c = Math.cos(a) * w / 2, s = Math.sin(a) * w / 2, lean = 0.10 * h * (k % 2 ? 1 : -1), b = P.length / 3;
    P.push(-c, 0, -s, c, 0, s, c - Math.sin(a) * lean, h, s + Math.cos(a) * lean, -c - Math.sin(a) * lean, h, -s + Math.cos(a) * lean); U.push(0, 0, 1, 0, 1, 1, 0, 1); I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return { P: new Float32Array(P), U: new Float32Array(U), I };
}
function geometry(c, count) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(c.P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(c.U, 2)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(c.P.length), 3)); g.setIndex(c.I);
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4)); g.instanceCount = count; return g;
}

const hash = (x, z, k) => { const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };
const _o = { d: 0, dry: 0, y: null, s: 1 }, _near = [];

export class GrassField {
  /** at(x, z, out) fills { d: density 0…1, dry: 0…1, s: size } (or returns false); tufts: [[x, y, z, size]…] tall clumps. */
  constructor(world, { at = null, tufts = [] } = {}) {
    this.w = world; this.at = at; if (tufts.length && world.phys) tufts = tufts.filter(([x, y, z]) => !world.phys.raycast(x, y + 0.4, z, 0, 1, 0, 14)); const q = world.quality, hi = (q?.shadow || 0) >= 4096;
    this.R = hi ? 38 : 31; this.cell = hi ? 0.42 : 0.48;
    if (at) {
      const n = this.n = Math.ceil((2 * this.R) / this.cell); this.geo = geometry(cards(2, 0.78, 0.43), n * n);
      this.mesh = new THREE.Mesh(this.geo, material(true)); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.name = 'grass-field'; this.mesh.userData.noLV = true;
      UG.uGR.value = this.R; this.key = new Int32Array(n * n * 2).fill(-99999); world.objects.add(this.mesh);
    }
    if (tufts.length) this.clumps(tufts);
  }

  clumps(list) {
    const T = new Map(); for (const t of list) { const k = Math.floor(t[0] / 48) + ':' + Math.floor(t[2] / 48); if (!T.has(k)) T.set(k, []); T.get(k).push(t); }
    const c = cards(3, 1.16, 0.88);
    for (const L of T.values()) {
      const g = geometry(c, L.length), A = g.attributes.iA.array, B = g.attributes.iB.array; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      L.forEach(([x, y, z, s], i) => { const h = hash(x, z, 1); A.set([x, y - 0.03, z, hash(x, z, 2) * 6.283], i * 4); B.set([s * (0.72 + 0.35 * h), Math.floor(hash(x, z, 3) * 2.999), 2, 0.62 + 0.42 * hash(x, z, 4)], i * 4); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); });
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, 1, (z0 + z1) / 2), Math.hypot(x1 - x0, z1 - z0) / 2 + 3);
      const m = new THREE.Mesh(g, material(false)); m.receiveShadow = true; m.name = 'grass-clumps'; m.userData.noLV = true; this.w.objects.add(m);
    }
  }

  /** Lay out the tuft of grid cell (cx, cz). */
  place(i, cx, cz) {
    const A = this.geo.attributes.iA.array, B = this.geo.attributes.iB.array, c = this.cell, x = (cx + hash(cx, cz, 1)) * c, z = (cz + hash(cx, cz, 2)) * c; B[i * 4] = 0;
    _o.d = 0; _o.dry = 0.5; _o.s = 1; _o.y = null; if (this.at(x, z, _o) === false || hash(cx, cz, 3) > _o.d) return;
    for (const r of this.w.slabs || []) if (x > r[0] - 0.1 && x < r[2] + 0.1 && z > r[1] - 0.1 && z < r[3] + 0.1) return;
    const y = _o.y ?? terrainH(x, z), P = this.w.phys;
    if (P) for (const b of P.near(x, z, 0.16, _near)) if (b.y0 < y + 0.7 && b.y1 > y + 0.04) return;                         // something stands here
    if (P?.raycast(x, y + 0.25, z, 0, 1, 0, 14)) return;                                                                      // under a roof
    A[i * 4] = x; A[i * 4 + 1] = y - 0.02; A[i * 4 + 2] = z; A[i * 4 + 3] = hash(cx, cz, 4) * 6.283;
    B[i * 4] = (0.46 + 0.58 * hash(cx, cz, 5)) * _o.s * (0.62 + 0.38 * _o.d); B[i * 4 + 1] = Math.floor(hash(cx, cz, 6) * 4.999); B[i * 4 + 2] = hash(cx, cz, 7) < _o.dry ? 1 : 0; B[i * 4 + 3] = 0.52 + 0.34 * hash(cx, cz, 8);
  }

  update(cam) {
    UG.uGCam.value.copy(cam); if (!this.mesh) return;
    const n = this.n, c = this.cell, gx = Math.floor(cam.x / c), gz = Math.floor(cam.z / c); if (this.gx != null && Math.abs(gx - this.gx) + Math.abs(gz - this.gz) < 2) return; this.gx = gx; this.gz = gz;
    const h = n >> 1; let ch = false, budget = this.done ? 3600 : 1e9;
    for (let a = -h; a < n - h && budget > 0; a++) for (let b = -h; b < n - h; b++) {
      const cx = gx + a, cz = gz + b, i = (((cx % n) + n) % n) * n + (((cz % n) + n) % n); if (this.key[i * 2] === cx && this.key[i * 2 + 1] === cz) continue;
      this.key[i * 2] = cx; this.key[i * 2 + 1] = cz; this.place(i, cx, cz); ch = true; budget--;
    }
    if (budget <= 0) this.gx = null;                                                                                        // teleport: finish next frame
    if (ch) { this.geo.attributes.iA.needsUpdate = true; this.geo.attributes.iB.needsUpdate = true; } this.done = true;
  }
}
