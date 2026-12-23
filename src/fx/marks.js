// ============================================================
// GREYZONE — battle effects: marks left on surfaces (bullet holes, burn marks, blood, blade cuts).
// Each mark is a small box in the world; whatever surface the depth picture shows inside that box gets the mark. So a mark
// follows pipes, steps and bumpy ground, never sticks out past the edge of a wall, and vanishes when the door it was on opens.
// It multiplies the finished picture (mark colour ÷ usual colour of that surface): light and shadow of the wall stay right.
// Pictures: public/textures/fx/marks_c.webp (colour + coverage), marks_n.webp (relief + roughness), 8 × 8 cells.
// Drawn by FXPass (puffs.js) — it may not write into the target whose depth it reads.
// ============================================================
import * as THREE from 'three';
import { fxTexture } from './puffs.js';

const STRIDE = 20, CELL_PX = 256;
/** Rows of the atlas: [row, first cell, cells]. */
export const MARK = {
  concrete: [0, 0, 4], plaster: [0, 4, 4], metal: [1, 0, 4], painted: [1, 4, 4], wood: [2, 0, 4], glass: [2, 4, 4], earth: [3, 0, 4], snow: [3, 4, 4],
  spray: [4, 0, 8], drops: [5, 0, 4], pool: [5, 4, 4], cut: [6, 0, 4], gouge: [6, 4, 4], burn: [7, 0, 8],
};

const VS = `
  attribute vec4 i0, i1, i2, i3, i4; varying vec3 vVP, vCt, vT, vB, vNn; varying vec4 vS, vL; varying vec3 vTint;
  void main() {
    float fl = i4.w > 0.5 ? -1.0 : 1.0; vec3 T = i1.xyz, N = i2.xyz, B = cross(N, T) * fl; vec3 w = i0.xyz + (T * position.x + B * position.y) * i0.w + N * position.z * fl * 2.0 * i1.w; vec4 v = viewMatrix * vec4(w, 1.0); vVP = v.xyz;
    vCt = (viewMatrix * vec4(i0.xyz, 1.0)).xyz; vT = (viewMatrix * vec4(T, 0.0)).xyz; vB = (viewMatrix * vec4(B, 0.0)).xyz; vNn = (viewMatrix * vec4(N, 0.0)).xyz; vS = vec4(i0.w, i1.w, i2.w, i4.w); vL = i3; vTint = i4.xyz; gl_Position = projectionMatrix * v;
  }`;
const HEAD = `
  #include <packing>
  uniform highp sampler2D tDepth; uniform sampler2D tC, tN; uniform vec2 uInv; uniform float uNearZ, uFarZ, uPxK, uFogD, uRel; uniform vec3 uSunV, uSun, uAmb;
  varying vec3 vVP, vCt, vT, vB, vNn; varying vec4 vS, vL; varying vec3 vTint;
  bool hit(out vec4 c, out vec3 n, out vec3 p, out float k) {
    float d = texture2D(tDepth, gl_FragCoord.xy * uInv).r, z = -perspectiveDepthToViewZ(min(d, 0.9999999), uNearZ, uFarZ); p = vVP * (z / -vVP.z);
    vec3 g = cross(dFdx(p), dFdy(p)); g /= max(1e-9, length(g)); vec3 q = p - vCt; vec2 uv = vec2(dot(q, vT), dot(q, vB)) / vS.x + 0.5; float h = abs(dot(q, vNn)) / vS.y; vec3 V = normalize(-p);
    if (d >= 1.0 || h > 1.0 || uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return false;
    float lod = log2(max(1.0, uPxK * z * ${CELL_PX.toFixed(1)} / (vS.x * mix(0.35, 1.0, abs(dot(V, vNn)))))); float m = 0.012 * exp2(min(lod, 4.0)); vec2 a = (vL.xy + clamp(uv, m, 1.0 - m)) * 0.125; a.y = a.y + 1.0 - 0.25 * vL.y - 0.125;
    c = textureLod(tC, a, lod); n = textureLod(tN, a, lod).xyz; k = vS.z * smoothstep(0.22, 0.55, abs(dot(g, vNn))) * (1.0 - smoothstep(0.55, 1.0, h)) * exp(-uFogD * uFogD * z * z); return true;
  }`;
const FS_MUL = HEAD + `
  void main() {
    vec4 c; vec3 n, p; float k; if (!hit(c, n, p, k)) discard; vec2 t = (n.xy * 2.0 - 1.0) * vL.z; vec3 N = normalize(vT * t.x + vB * t.y + vNn);
    vec3 r = c.rgb * vTint; r *= clamp(1.0 + uRel * (dot(N, uSunV) - dot(vNn, uSunV)) * 1.6, 0.25, 2.2); gl_FragColor = vec4(mix(vec3(1.0), r, clamp(c.a * k, 0.0, 1.0)), 1.0);
  }`;
// Second pass, added on top: broken stone and paint are at least as bright as the sky makes them (on a dark wall the first pass alone leaves them dark), and fresh blood shines.
const FS_ADD = HEAD + `
  uniform sampler2D tScene;
  void main() {
    vec4 c; vec3 n, p; float k; if (!hit(c, n, p, k)) discard; vec2 t = (n.xy * 2.0 - 1.0) * vL.z; vec3 N = normalize(vT * t.x + vB * t.y + vNn), V = normalize(-p), H = normalize(uSunV + V); float a = clamp(c.a * k, 0.0, 1.0);
    vec3 s = texture2D(tScene, gl_FragCoord.xy * uInv).rgb, W = vec3(0.2126, 0.7152, 0.0722), am = mix(vec3(dot(uAmb, W)), uAmb, 0.3) * mix(vec3(1.0), clamp(s / max(0.004, dot(s, W)), 0.5, 1.6), 0.45), lit = c.rgb * am * 0.72 * clamp(1.0 + dot(vT * t.x + vB * t.y, uSunV) * 0.5, 0.4, 1.5), o = max(vec3(0.0), lit - s * c.rgb * vTint) * a;
    if (vL.w > 0.0) { float fr = 0.04 + 0.96 * pow(1.0 - max(0.0, dot(N, V)), 5.0), nh = max(0.0, dot(N, H)), sp = pow(nh, 9000.0) * 3.4 + pow(nh, 300.0) * 0.11 + pow(nh, 36.0) * 0.025; o += (uAmb * fr * 0.8 + uSun * sp * 0.35) * smoothstep(0.45, 0.85, c.a) * k * vL.w; }
    gl_FragColor = vec4(o, 0.0);
  }`;

export class Marks {
  constructor(max = 420) {
    this.max = max; this.L = []; this.i = 0; this.t = 0; this.n = 0;
    const g = new THREE.InstancedBufferGeometry(), b = new THREE.BoxGeometry(1, 1, 1); g.setAttribute('position', b.attributes.position); g.setIndex(b.index); g.instanceCount = 0;
    this.B = new THREE.InstancedInterleavedBuffer(new Float32Array(max * STRIDE), STRIDE).setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < 5; i++) g.setAttribute('i' + i, new THREE.InterleavedBufferAttribute(this.B, 4, i * 4));
    this.U = { tDepth: { value: null }, tScene: { value: null }, tC: { value: fxTexture('marks_c', true) }, tN: { value: fxTexture('marks_n', false) }, uInv: { value: new THREE.Vector2() }, uNearZ: { value: 0.05 }, uFarZ: { value: 1200 }, uPxK: { value: 0.001 }, uFogD: { value: 0 }, uRel: { value: 0.5 }, uSunV: { value: new THREE.Vector3() }, uSun: { value: new THREE.Color(1, 1, 1) }, uAmb: { value: new THREE.Color(0.5, 0.5, 0.5) } };
    const mk = (fs, src, dst) => new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: VS, fragmentShader: fs, side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: src, blendDst: dst, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    this.mul = new THREE.Mesh(g, mk(FS_MUL, THREE.DstColorFactor, THREE.ZeroFactor)); this.add2 = new THREE.Mesh(g, mk(FS_ADD, THREE.OneFactor, THREE.OneFactor)); this.add2.renderOrder = 1; this.scene = new THREE.Scene(); for (const m of [this.mul, this.add2]) { m.frustumCulled = false; this.scene.add(m); } this._f = new THREE.Frustum(); this._m = new THREE.Matrix4(); this._s = new THREE.Sphere();
  }

  /** o: { x, y, z, nx, ny, nz, kind (MARK), size, depth, a, ref (usual colour of the surface), dir (where the picture's right side points), flip (picture mirrored top to bottom), rot, relief, wet, grow (s), delay (s) } */
  add(o) {
    const K = MARK[o.kind] || MARK.concrete, col = K[1] + Math.floor(Math.random() * K[2]), { nx, ny, nz } = o; let tx, ty, tz; if (o.dir) { const d = o.dir.x * nx + o.dir.y * ny + o.dir.z * nz; tx = o.dir.x - nx * d; ty = o.dir.y - ny * d; tz = o.dir.z - nz * d; } else { tx = 0; ty = Math.abs(ny) > 0.9 ? 0 : 1; tz = ty ? 0 : 1; const d = ty * ny + tz * nz; tx -= nx * d; ty -= ny * d; tz -= nz * d; }
    let l = Math.hypot(tx, ty, tz); if (l < 1e-3) { tx = 1; ty = tz = 0; l = 1; } tx /= l; ty /= l; tz /= l; const r = o.rot ?? Math.random() * 6.283, c = Math.cos(r), s = Math.sin(r), bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx; const ref = o.ref || [0.5, 0.5, 0.5];
    const m = { x: o.x, y: o.y, z: o.z, nx, ny, nz, tx: tx * c + bx * s, ty: ty * c + by * s, tz: tz * c + bz * s, size: o.size, depth: o.depth ?? o.size * 0.3, a: o.a ?? 1, col, row: K[0], rel: o.relief ?? 1, wet: o.wet || 0, grow: o.grow || 0, warm: !!o.warm, flip: o.flip ? 1 : 0, t0: this.t + (o.delay || 0), r: 1 / ref[0], g: 1 / ref[1], b: 1 / ref[2] };
    if (this.L.length < this.max) this.L.push(m); else { this.L[this.i] = m; this.i = (this.i + 1) % this.max; } return m;
  }
  clear() { this.L.length = 0; this.i = 0; }

  /** Write the marks the camera can see; returns how many. */
  prepare(cam, hPx) {
    const A = this.B.array, F = this._f.setFromProjectionMatrix(this._m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), e = cam.matrixWorld.elements, k = hPx / (2 * Math.tan(cam.fov * Math.PI / 360)); let n = 0;
    for (const m of this.L) {
      const d = Math.hypot(m.x - e[12], m.y - e[13], m.z - e[14]); if (m.size * k < d * 2.2 && !m.warm) continue; this._s.center.set(m.x, m.y, m.z); this._s.radius = m.size * 0.75 + m.depth; if (!m.warm && !F.intersectsSphere(this._s)) continue; const T = this.t - m.t0; if (T < 0) continue; let s = m.size; if (m.grow) s *= 0.35 + 0.65 * (1 - Math.pow(1 - Math.min(1, T / m.grow), 2.5)); const w = m.wet * Math.max(0, 1 - T / 90);
      A[n] = m.x; A[n + 1] = m.y; A[n + 2] = m.z; A[n + 3] = s; A[n + 4] = m.tx; A[n + 5] = m.ty; A[n + 6] = m.tz; A[n + 7] = m.depth; A[n + 8] = m.nx; A[n + 9] = m.ny; A[n + 10] = m.nz; A[n + 11] = m.a; A[n + 12] = m.col; A[n + 13] = m.row; A[n + 14] = m.rel; A[n + 15] = w; A[n + 16] = m.r; A[n + 17] = m.g; A[n + 18] = m.b; A[n + 19] = m.flip; n += STRIDE;
    }
    this.n = n / STRIDE; this.mul.geometry.instanceCount = this.n; this.B.clearUpdateRanges(); this.B.addUpdateRange(0, n); this.B.needsUpdate = true; return this.n;
  }
}
