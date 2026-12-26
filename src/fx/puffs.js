// ============================================================
// GREYZONE — battle effects: the particle renderer.
//   Puffs    every soft or glowing thing in the air (smoke, dust, fire, muzzle flashes, sparks, tracers): camera-facing
//            quads, sorted, two draw calls (soft: smoke and fire · sharp: sparks, grains, flames).
//            Pictures: public/textures/fx (tools/fx/build.py).
//   FXPass   draws them after the world, fading against its depth (smoke has no cut line where it meets a wall). The soft
//            layer goes through a half-size buffer on low / medium quality, and on high when it covers much of the screen;
//            it is enlarged with the depth picture, so edges in front of smoke stay clean. Also draws the marks (marks.js).
// Light: sky + sun on the smoke (weather.js → Effects.setLight) from the side the sun is on, and up to three short-lived
// point lights (explosions, muzzle flashes) that light up whatever smoke is near them.
// ============================================================
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { Haze } from './haze.js';

const ROOT = ((import.meta.env && import.meta.env.BASE_URL) || '/') + 'textures/fx/';
/** Kinds of quads. PUFF: smoke / dust (f0 = first frame of a row of 16) · BOOM: fireball → smoke · FLASH: muzzle flame (additive, f0 = cell) · DOT: round speck · STREAK: spark, tracer (drawn along its velocity). */
export const PUFF = 0, BOOM = 1, FLASH = 2, DOT = 3, STREAK = 4, FOG = 5;   // FOG: the solid core of a smoke cloud (s0 = radius, stretch = height ÷ radius, a = density): no gaps from inside
export const CLOUD = 0, WISPY = 16, RAGGED = 32, BURST = 48;   // rows of the puff sheet

// ------------------------------------------------------------------ pictures
const T = {}; let half = false;
const blank = (r, g, b, a, srgb) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
/** Texture that starts as one pixel and swaps its picture in when it has arrived. */
export function fxTexture(name, srgb) {
  if (T[name]) return T[name]; const t = new THREE.Texture(blankCanvas()); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 2; t.needsUpdate = true; T[name] = t; return t;
}
function blankCanvas() { const c = document.createElement('canvas'); c.width = c.height = 1; return c; }
let started = false;
/** Fetch the pictures (once; a quarter of the memory when `low`). */
export function loadFxTextures(low) {
  if (started) return; started = true; half = low;
  for (const [n, srgb] of [['puff', false], ['flash', true], ['marks_c', true], ['marks_n', false], ['boom', true]]) {
    const t = fxTexture(n, srgb), i = new Image(); i.onload = () => { let src = i; if (half && i.width > 1024) { src = document.createElement('canvas'); src.width = i.width >> 1; src.height = i.height >> 1; const c = src.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(i, 0, 0, src.width, src.height); } t.dispose(); t.image = src; t.needsUpdate = true; t.userData.ready = true; }; i.onerror = () => console.warn('[fx] picture missing:', n); i.src = ROOT + n + '.webp';
  }
}

// ------------------------------------------------------------------ particles
const DEF = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s0: 0.2, s1: 0.4, ease: 2, rot: 0, rotV: 0, life: 1, delay: 0, kind: PUFF, f0: CLOUD, f1: 0, fps: 9, fpow: 1, r: 1, g: 1, b: 1, a: 1, er: 0, eg: 0, eb: 0, eFade: 0, grav: 0, drag: 0, wind: 0, soft: 0.35, stretch: 0, grow: 0, fin: 0.08, fout: 0.45, lit: 1, near: 0.7, gy: -1e4, bounce: 0, nx: 0, ny: 0, nz: 0, arc: false, hold: false, dead: false, body: 0 };      // arc: a stretched puff keeps pointing the way it flies · body: 0 … 1, the puff is part of one big cloud (smokeCloud): it gives up its own round outline and light for those of the cloud; such a puff cannot glow, so eg then says how far the pattern has risen and eb how flat the puff lies
const STRIDE = 24;

const VS = `
  attribute vec4 a0, a1, a2, a3, a4, a5; uniform float uPxK; uniform vec2 uTan; uniform vec3 uLp[6]; uniform vec3 uLc[6];
  varying vec2 vUv; varying vec3 vN, vVP, vGl, vCn, vLd; varying vec4 vC, vE, vF; varying float vNear;
  void main() {
    vec4 c = viewMatrix * vec4(a0.xyz, 1.0); vec2 q = position.xy; vUv = q + 0.5; float end = 1.0; float size = max(a0.w, uPxK * 1.25 * max(0.05, -c.z)), kind = a1.w; vCn = vec3(0.0);
    if (a1.z > 0.0) {                                   // along a direction: sparks and tracers trail behind the point, flames shoot ahead of it
      vec3 d = (viewMatrix * vec4(a5.xyz, 0.0)).xyz * a1.z, s = cross(d, c.xyz); float l = length(s); if (kind < 0.5) end = smoothstep(0.16, 0.62, l / max(1e-5, a1.z * length(c.xyz))); s = l > 1e-5 ? s / l : vec3(1.0, 0.0, 0.0);      // end: a spout seen from its tip would be squeezed into wires
     
      c.xyz += d * (kind > 3.5 ? vUv.x - 1.0 : vUv.x) + s * q.y * size * (kind < 0.5 ? 0.28 + 0.72 * vUv.x : 1.0);      // smoke: a spout, narrow at its foot
    } else { q = vec2(q.x * a1.x - q.y * a1.y, q.x * a1.y + q.y * a1.x) * size; if (a1.z < 0.0 && kind < 0.5) q *= vec2(1.0 + a3.z, 1.0 - a3.z); c.xy += q; if (kind < 0.5) vCn = (viewMatrix * vec4(a5.xyz, 0.0)).xyz; }
    vGl = vec3(0.0); vLd = vec3(0.0); float lw = 1e-5; for (int i = 0; i < 6; i++) { vec3 e = uLp[i] - a0.xyz; float d2 = dot(e, e); vec3 l = uLc[i] / (1.0 + (d2 + a0.w * a0.w * 0.14) * 0.55); if (i > 2) l /= 1.0 + 0.5 * max(l.r, max(l.g, l.b)); vGl += l; lw += l.g; vLd += e * (l.g / sqrt(d2 + a0.w * a0.w * 0.12 + 1e-4)); }
    vLd = (viewMatrix * vec4(vLd / lw, 0.0)).xyz;       // where the lamps are, on average
    vC = a2; vC.a *= end; vE = a3; vF = a4; vN = vec3(a1.xy, kind); vVP = c.xyz; vNear = a5.w; gl_Position = projectionMatrix * c;
    if (kind < 0.5 && a1.z < 0.0) { vN.z = a1.z; vE.xyz = a0.xyz + vec3(viewMatrix[0].x, viewMatrix[1].x, viewMatrix[2].x) * q.x + vec3(viewMatrix[0].y, viewMatrix[1].y, viewMatrix[2].y) * q.y - vec3(0.0, a3.y, 0.0); }      // part of a cloud: where in the world this corner is
    if (kind > 4.5) { vCn = (viewMatrix * vec4(a0.xyz, 1.0)).xyz; vN = vec3(a0.w, a1.z, kind); vLd = vec3(a5.x, 0.0, a5.z) - vec3(1.0, 0.0, 1.0); vVP = vec3(q * 2.0 * uTan, -1.0); gl_Position = vec4(q * 2.0, 0.0, 1.0); }
  }`;
const FS = `
  #include <packing>
  uniform sampler2D tPuff, tBoom, tFlash; uniform highp sampler2D tDepth; uniform vec2 uInv; uniform float uNearZ, uFarZ, uFogD; uniform vec3 uAmb, uSun, uSunV, uUpV, uXV, uFogC;
  varying vec2 vUv; varying vec3 vN, vVP, vGl, vCn, vLd; varying vec4 vC, vE, vF; varying float vNear;
  const mat3 TURN = mat3(0.0, 0.8, 0.6, -0.8, 0.36, -0.48, -0.6, -0.48, 0.64);      // between the octaves of the cloud pattern, so that it has no grain
  vec2 cell(float n, float s, float f, vec2 u) { float r = floor(f / n); return (vec2(f - r * n, -r - 1.0) + clamp(u, 0.006, 0.994)) * s + vec2(0.0, 1.0); }
  vec2 cell(float n, float s, float f) { return cell(n, s, f, vUv); }
  void main() {
    if (vN.z > 4.5) {       // density 1 - r² inside an ellipsoid, summed along the line of sight up to whatever stands there
      float d = texture2D(tDepth, gl_FragCoord.xy * uInv).r, sz = d >= 1.0 ? 1e6 : -perspectiveDepthToViewZ(d, uNearZ, uFarZ); vec3 r = normalize(vVP), o = -vCn; float q = 1.0 / vN.y - 1.0; vec3 zv = cross(uXV, uUpV); o = (o + uUpV * dot(o, uUpV) * q + uXV * dot(o, uXV) * vLd.x + zv * dot(o, zv) * vLd.z) / vN.x; vec3 e = (r + uUpV * dot(r, uUpV) * q + uXV * dot(r, uXV) * vLd.x + zv * dot(r, zv) * vLd.z) / vN.x;
      float A = dot(e, e), B = dot(o, e), C = dot(o, o) - 1.0, D = B * B - A * C; if (D <= 0.0) discard; D = sqrt(D); float t0 = max(0.0, (-B - D) / A), t1 = min((-B + D) / A, sz / -r.z); if (t1 <= t0) discard;
      float s = (-C * t1 - B * t1 * t1 - A * t1 * t1 * t1 / 3.0) - (-C * t0 - B * t0 * t0 - A * t0 * t0 * t0 / 3.0), a = 1.0 - exp(-s * vC.a), up = dot(o + e * mix(t0, t1, 0.3), uUpV) * 0.5 + 0.5; float th = pow(clamp(dot(r, uSunV), 0.0, 1.0), 6.0);
      vec3 col = vC.rgb * 0.8 * (uAmb * (0.45 + 0.6 * up) + uSun * (0.22 + 0.4 * up + 0.35 * th) + vGl); float z = -r.z * t0, fg = 1.0 - exp(-uFogD * uFogD * z * z); gl_FragColor = vec4(mix(col, uFogC, fg) * a, a); return;
    }
    float z = -vVP.z, d = texture2D(tDepth, gl_FragCoord.xy * uInv).r, sz = d >= 1.0 ? 1e6 : -perspectiveDepthToViewZ(d, uNearZ, uFarZ), soft = clamp((sz - z) / vE.w, 0.0, 1.0) * smoothstep(0.06, vNear, z);
    if (soft <= 0.001) discard;
    float k = vN.z, a = 0.0; vec3 col = vec3(0.0), em = vec3(0.0);
    if (k < 0.5) {
      float e = max(0.0, -k), cut = 1.0, dim = 1.0; vec2 u = vUv, bump = vec2(0.0); vec3 em0 = vE.rgb;
      if (e > 0.0) {       // one pattern in the world for all puffs of the cloud: it bends and eats their edges in the same places, so they tear along common lines and no single disc is left
        vec3 P = TURN * vE.xyz, A = sin(P.yzx * 1.15 + 1.4 * sin(P.zxy * 0.83 + vec3(0.0, 2.1, 4.2))); P = TURN * P; vec3 B = sin(P.yzx * 2.7 + 1.7 * A.zxy + 1.2 * sin(P.zxy * 2.1)); P = TURN * P; vec3 G = sin(P.yzx * 5.9 + 1.6 * B.zxy + 1.3 * sin(P.zxy * 4.7)); em0 = vec3(0.0);
        vec2 b = A.xy * 0.05 + B.xy * 0.02 + G.xy * 0.007; u += vec2(b.x * vN.x + b.y * vN.y, b.y * vN.x - b.x * vN.y) * e;
        bump = (A.xy * 0.2 + B.xy * 0.2 + G.xy * 0.08) * e; dim = 1.0 + e * (A.z * 0.07 + B.z * 0.08);
        cut = 1.0 - e * smoothstep(0.17, 1.15, length(vUv - 0.5) * 2.0 + (A.z * 0.45 + B.z * 0.4 + G.z * 0.15) * 0.8); if (cut < 0.003) discard;
      }
      vec4 t = mix(texture2D(tPuff, cell(8.0, 0.125, vF.x, u)), texture2D(tPuff, cell(8.0, 0.125, vF.y, u)), vF.z); a = min(1.0, t.a * vC.a) * cut; vec2 w = abs(vUv - 0.5) * 2.0; a *= 1.0 - smoothstep(0.80, 0.99, max(w.x, w.y)); if (a < 0.002) discard;
      vec2 n = (t.gb * 2.0 - 1.0) * (1.15 - 0.75 * e); n = vec2(n.x * vN.x - n.y * vN.y, n.x * vN.y + n.y * vN.x) + bump; vec3 N = normalize(vec3(n, sqrt(max(0.06, 1.0 - dot(n, n)))) + vCn * 1.3);
      float df = clamp(dot(N, uSunV) * 0.62 + 0.42, 0.0, 1.0), up = dot(N, uUpV) * 0.5 + 0.5, through = pow(clamp(dot(normalize(vVP), uSunV), 0.0, 1.0), 7.0) * 1.3 * mix(1.0 - t.a, 0.18 + 0.6 * smoothstep(0.3, 0.9, length(vCn.xy)) * (1.0 - 0.5 * a), e);
      vec3 L = uAmb * (0.52 + 0.66 * up) + uSun * (df * df * 1.12 + through); float sh = (0.42 + 0.70 * t.r) * dim, gl = clamp(dot(N, vLd) * 0.5 + 0.5, 0.0, 1.0);
      col = vC.rgb * sh * (mix(vec3(1.0), L, vF.w) + vGl * (0.32 + 1.3 * gl * gl)); em = em0 * t.a * t.r * t.r;
    } else if (k < 1.5) {
      vec4 t = mix(texture2D(tBoom, cell(5.0, 0.19970703, vF.x)), texture2D(tBoom, cell(5.0, 0.19970703, vF.y)), vF.z); a = t.a * vC.a; if (a < 0.002) discard;
      float f = clamp((t.r - t.b * 1.1) * 3.4, 0.0, 1.0); col = vC.rgb * t.rgb * (1.0 - f) * (uAmb + uSun * 0.7 + vGl) * 2.4; em = vE.rgb * t.rgb * f * vC.a;
    } else if (k < 2.5) { em = vE.rgb * texture2D(tFlash, cell(4.0, 0.25, vF.x)).rgb; }
    else if (k < 3.5) { float r = length(vUv - 0.5) * 2.0, m = smoothstep(1.0, 0.44, r); a = vC.a * m; col = vC.rgb * (mix(vec3(1.0), uAmb + uSun * 0.65, vF.w) + vGl); r = max(0.0, 1.0 - r); em = vE.rgb * r * r * r; }
    else { float y = (vUv.y - 0.5) * 2.0, x = vUv.x, m = smoothstep(1.0, 0.88, x) * exp(-y * y * 3.6); em = vE.rgb * pow(x, 1.4) * m; a = vC.a * m * (0.3 + 0.7 * x); col = vC.rgb * (mix(vec3(1.0), uAmb + uSun * 0.65, vF.w) + vGl); }
    float fg = 1.0 - exp(-uFogD * uFogD * z * z); col = mix(col, uFogC, fg); em *= 1.0 - fg; a *= soft;
    gl_FragColor = vec4(col * a + em * soft, a);
  }`;

const layer = (max, mat, scene, order) => {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0;
  const B = new THREE.InstancedInterleavedBuffer(new Float32Array(max * STRIDE), STRIDE).setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < 6; i++) g.setAttribute('a' + i, new THREE.InterleavedBufferAttribute(B, 4, i * 4)); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return { m, g, B, A: B.array, n: 0, max };
};

export class Puffs {
  constructor(max = 1500) {
    this.max = max; this.L = []; this.free = []; this.ord = []; this.wind = { x: 0.35, z: 0.12 }; this.cover = 0;
    const v3 = () => new THREE.Vector3(); this.U = { tPuff: { value: fxTexture('puff', false) }, tBoom: { value: fxTexture('boom', true) }, tFlash: { value: fxTexture('flash', true) }, tDepth: { value: blank(255, 255, 255, 255) }, uInv: { value: new THREE.Vector2() }, uNearZ: { value: 0.05 }, uFarZ: { value: 1200 }, uPxK: { value: 0.001 },
      uAmb: { value: new THREE.Color(0.6, 0.6, 0.6) }, uSun: { value: new THREE.Color(0.5, 0.5, 0.5) }, uSunV: { value: v3() }, uUpV: { value: v3() }, uXV: { value: v3() }, uFogC: { value: new THREE.Color() }, uFogD: { value: 0 }, uTan: { value: new THREE.Vector2(1, 1) }, uLp: { value: Array.from({ length: 6 }, v3) }, uLc: { value: Array.from({ length: 6 }, () => new THREE.Color(0, 0, 0)) } };      // 0–2 explosions and shots, 3–5 the nearest lamps
    this.mat = new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: VS, fragmentShader: FS, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
    this.scene = new THREE.Scene(); this.soft = layer(max, this.mat, this.scene, 0); this.sharp = layer(max, this.mat, this.scene, 1); this.sunDir = new THREE.Vector3(0.3, 0.8, 0.4);
  }

  /** Add one particle; anything not given falls back to DEF. Returns it (hold: true = the caller moves and ends it). */
  emit(o) {
    let p; if (this.L.length >= this.max) { let i = 0; for (let k = 0; k < 6; k++) { i = Math.floor(Math.random() * this.L.length); if (!this.L[i].hold) break; } p = this.L[i]; if (p.hold) return p; } else { p = this.free.pop() || {}; this.L.push(p); }
    Object.assign(p, DEF, o); p.t = -p.delay; return p;
  }
  clear() { for (const p of this.L) { p.dead = true; if (this.free.length < this.max) this.free.push(p); } this.L.length = 0; }

  update(dt) {
    const L = this.L, W = this.wind;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i]; p.t += dt; if ((!p.hold && p.t >= p.life) || p.dead) { p.dead = true; const q = L.pop(); if (i < L.length) L[i] = q; this.free.push(p); continue; } if (p.t < 0 || p.hold) { p.rot += p.rotV * dt; continue; }
      p.vy -= p.grav * dt; if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; p.vz *= k; } if (p.wind) { const k = 1 - Math.exp(-p.wind * dt); p.vx += (W.x - p.vx) * k; p.vz += (W.z - p.vz) * k; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.rotV * dt; if (p.arc) { const v = Math.hypot(p.vx, p.vy, p.vz) || 1; p.nx = p.vx / v; p.ny = p.vy / v; p.nz = p.vz / v; }
      if (p.bounce && p.y < p.gy) { p.y = p.gy; p.vy = Math.abs(p.vy) * p.bounce; p.vx *= 0.55; p.vz *= 0.55; if (p.vy < 0.4) { p.vy = 0; p.grav = 0; p.vx = p.vz = 0; } }
    }
  }

  /** Sort and upload what the camera can see. hot: thermal sight — only things that glow. */
  prepare(cam, hot = false) {
    const O = this.ord, e = cam.matrixWorld.elements, cx = e[12], cy = e[13], cz = e[14], fx = -e[8], fy = -e[9], fz = -e[10], S0 = this.soft, S1 = this.sharp, half = 2 * Math.tan(cam.fov * Math.PI / 360), as = cam.aspect; O.length = 0; S0.n = S1.n = 0; this.cover = 0;
    for (const p of this.L) { if (p.t < 0 || (hot && p.kind !== BOOM && p.er <= 0)) continue; if (p.kind === FOG) { if (p.a > 0.004) { p.d = 1e6; O.push(p); } continue; } const d = (p.x - cx) * fx + (p.y - cy) * fy + (p.z - cz) * fz; if (d < -Math.max(p.s0, p.s1, p.stretch)) continue; p.d = d; O.push(p); }
    if (!O.length) return 0; O.sort((a, b) => b.d - a.d);
    for (const p of O) {
      const t = p.hold ? 0.5 : p.t / p.life, k = p.ease === 1 ? t : 1 - Math.pow(1 - t, p.ease), s = p.hold ? p.s0 : p.s0 + (p.s1 - p.s0) * k; let a = p.a, e2 = 1, fa = p.f0, fb = p.f0, fm = 0;
      if (!p.hold) { if (t < p.fin) a *= t / p.fin; if (t > p.fout) { const q = (1 - t) / (1 - p.fout); a *= q * q * (3 - 2 * q); } if (p.eFade) e2 = Math.max(0, 1 - p.t / p.eFade); else if (t > p.fout) e2 = (1 - t) / (1 - p.fout); }
      if (p.kind === PUFF) { if (p.f0 === BURST) { const f = Math.min(14.999, (p.f1 + (15 - p.f1) * Math.pow(t, p.fpow))); fa = BURST + Math.floor(f); fb = fa + 1; fm = f - Math.floor(f); } else { const f = p.f1 + Math.max(0, p.t) * p.fps, i = Math.floor(f); fa = p.f0 + i % 16; fb = p.f0 + (i + 1) % 16; fm = f - i; } }
      else if (p.kind === BOOM) { const f = Math.min(23.999, p.f1 + (24 - p.f1) * Math.pow(t, p.fpow)); fa = Math.floor(f); fb = fa + 1; fm = f - fa; }
      let st = p.kind === PUFF ? (p.body ? -p.body : p.stretch * s / p.s1) : p.stretch, vx = p.nx, vy = p.ny, vz = p.nz; if (p.kind === STREAK) { const v = Math.hypot(p.vx, p.vy, p.vz) || 1; vx = p.vx / v; vy = p.vy / v; vz = p.vz / v; st = Math.min(st, p.grow ? v * p.grow : 1e3, v * Math.max(0, p.t) + 0.02); }
      const S = p.kind <= BOOM || p.kind === FOG || s > 0.6 ? S0 : S1, A = S.A, n = S.n * STRIDE; S.n++; if (p.kind === FOG) this.cover += 1; else if (S === S0) { const q = s / (half * Math.max(0.4, p.d)); this.cover += Math.min(1.2, q * q / as); }
      A[n] = p.x; A[n + 1] = p.y; A[n + 2] = p.z; A[n + 3] = s; A[n + 4] = Math.cos(p.rot); A[n + 5] = Math.sin(p.rot); A[n + 6] = st; A[n + 7] = p.kind; A[n + 8] = p.r; A[n + 9] = p.g; A[n + 10] = p.b; A[n + 11] = hot ? 0 : a; A[n + 12] = p.er * e2; A[n + 13] = p.eg * e2; A[n + 14] = p.eb * e2; A[n + 15] = Math.max(0.01, p.soft); A[n + 16] = fa; A[n + 17] = fb; A[n + 18] = fm; A[n + 19] = p.lit; A[n + 20] = vx; A[n + 21] = vy; A[n + 22] = vz; A[n + 23] = p.near;
    }
    for (const S of [S0, S1]) { S.g.instanceCount = S.n; if (S.n) { S.B.clearUpdateRanges(); S.B.addUpdateRange(0, S.n * STRIDE); S.B.needsUpdate = true; } } return S0.n + S1.n;
  }
}

const FULL_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const quad = (uniforms, fragmentShader, o = {}) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, vertexShader: FULL_VS, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, ...o }));
const OVER = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

/** Composer pass (postfx.js buildComposer): after AO, before depth of field and the gun. */
export class FXPass extends Pass {
  constructor(game, worldPass) {
    super(); this.game = game; this.worldPass = worldPass; this.needsSwap = false; this.half = true; this.busy = false; this.haze = new Haze(); this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false }); this._c = new THREE.Color();
    this.copy = quad({ t: { value: null } }, 'uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = texture2D(t, vUv); }');
    this.over = quad({ t: { value: this.rt.texture }, tDepth: { value: null }, uLow: { value: new THREE.Vector2(1, 1) }, uNearZ: { value: 0.05 }, uFarZ: { value: 1200 } }, `
      #include <packing>
      uniform sampler2D t; uniform highp sampler2D tDepth; uniform vec2 uLow; uniform float uNearZ, uFarZ; varying vec2 vUv; float zAt(vec2 u) { return -perspectiveDepthToViewZ(texture2D(tDepth, u).r, uNearZ, uFarZ); }
      void main() {      // enlarge half-size smoke: of the 4 nearest cells, trust those at the depth of this pixel
        vec2 p = vUv * uLow - 0.5, f = fract(p); p = (floor(p) + 0.5) / uLow; float z = zAt(vUv), w = 0.0; vec4 c = vec4(0.0);
        for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i - i / 2 * 2), float(i / 2)), u = p + o / uLow; float k = (o.x > 0.5 ? f.x : 1.0 - f.x) * (o.y > 0.5 ? f.y : 1.0 - f.y) + 0.001; k /= 0.02 + abs(zAt(u) - z) / z; c += texture2D(t, u) * k; w += k; }
        gl_FragColor = c / w;
      }`, OVER);
  }
  setSize(w, h) { this.rt.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)); }
  render(renderer, writeBuffer, readBuffer) {
    const E = this.game.effects, P = E?.puffs, tgt = this.worldPass.target, cam = this.game.camera; this.needsSwap = false; if (!P || !tgt?.depthTexture) return;
    const M = E.marks, fog = this.game.scene.fog, ac = renderer.autoClear, W = readBuffer.width, H = readBuffer.height; E.eye.setFromMatrixPosition(cam.matrixWorld);
    const nM = !E.hot && M.L.length ? M.prepare(cam, H) : 0, nP = P.L.length ? P.prepare(cam, E.hot) : 0, nH = !E.hot && this.haze.prepare(this.game, cam, tgt.depthTexture); if (!nM && !nP && !nH) return; renderer.autoClear = false;
    let out = this.renderToScreen ? null : readBuffer; if (out === tgt) { this.copy.material.uniforms.t.value = readBuffer.texture; renderer.setRenderTarget(writeBuffer); this.copy.render(renderer); out = writeBuffer; this.needsSwap = true; }   // AO off: never draw into the target whose depth is being read
    const common = (U, w, h) => { U.tDepth.value = tgt.depthTexture; U.uInv.value.set(1 / w, 1 / h); U.uNearZ.value = cam.near; U.uFarZ.value = cam.far; const th = Math.tan(cam.fov * Math.PI / 360); U.uPxK.value = 2 * th / h; if (U.uTan) U.uTan.value.set(th * cam.aspect, th); U.uSunV.value.copy(P.sunDir).transformDirection(cam.matrixWorldInverse); U.uFogD.value = fog?.density || 0; };
    if (nM) { common(M.U, W, H); M.U.uSun.value.copy(P.U.uSun.value); M.U.uAmb.value.copy(P.U.uAmb.value); M.U.tScene.value = tgt.texture; renderer.setRenderTarget(out); renderer.render(M.scene, cam); }
    if (nP || nH) {
      const U = P.U; U.uUpV.value.set(0, 1, 0).transformDirection(cam.matrixWorldInverse); U.uXV.value.set(1, 0, 0).transformDirection(cam.matrixWorldInverse); if (fog) U.uFogC.value.copy(fog.color); this.busy = P.cover > (this.busy ? 7 : 12); const small = nP && P.soft.n && (this.half || this.busy);
      if (small || nH) {
        common(U, this.rt.width, this.rt.height); P.soft.m.visible = true; P.sharp.m.visible = false; const ca = renderer.getClearAlpha(); renderer.getClearColor(this._c); renderer.setRenderTarget(this.rt); renderer.setClearColor(0x000000, 0); renderer.clear(true, false, false); if (nH) this.haze.render(renderer); if (small) renderer.render(P.scene, cam); renderer.setClearColor(this._c, ca);
        const o = this.over.material.uniforms; o.tDepth.value = tgt.depthTexture; o.uNearZ.value = cam.near; o.uFarZ.value = cam.far; o.uLow.value.set(this.rt.width, this.rt.height); renderer.setRenderTarget(out); this.over.render(renderer);
      }
      P.soft.m.visible = nP > 0 && !small && P.soft.n > 0; P.sharp.m.visible = nP > 0 && P.sharp.n > 0; if (P.soft.m.visible || P.sharp.m.visible) { common(U, W, H); renderer.setRenderTarget(out); renderer.render(P.scene, cam); }
    }
    renderer.autoClear = ac;
  }
  dispose() { this.rt.dispose(); this.over.dispose(); this.copy.dispose(); this.haze.dispose(); }
}
