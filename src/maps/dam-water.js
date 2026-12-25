// ============================================================
// GREYZONE — 灰沢ダム: water.
//  • Reservoir: planar reflection (sky, mountains with their impostor trees, dam; a cheap half-resolution pass that only
//    runs while the lake can be seen), wind patches between mirror-like and ruffled water, Fresnel, depth: the bed shows
//    through along the shore. Low quality mirrors an analytic sky + hillside instead.
//  • River: a map in stream coordinates (depth, foam round boulders and their wakes, riffles) at 20 cm; the foam itself is a
//    baked web of bubbles (tools/blender/dam_foam.py) carried along in two alternating phases, so it never stretches.
//    Clear over the cobbles at rest; at discharge brown, higher, with standing waves (real geometry) that break white.
//  • Spillway: a leaking veil at rest; at discharge three white sheets race down the chute into a boiling basin that spills
//    over the end sill, and spray.
// All of it is one family of small shaders fed with the light of the current weather (update()).
// ============================================================
import * as THREE from 'three';
import { clamp, lerp } from '../utils.js';
import { createNoise2D, mulberry32 } from '../noise.js';
import { GU, AIR, AIR_GLSL, setAir, patchSky } from './dam-ground.js';
import { LAKE, RIVER_Y, BASIN_Y, BASIN, SPILL, DAM, CREST, BED, faceY, groundY, farY, riverX } from './dam-terrain.js';

export const REFLECT = 5;            // layer of everything the lake mirrors
const DX = 260, DZ0 = 36, DZ = 520;  // area of the depth map of the reservoir

// ------------------------------------------------------------ tiling wave normals (sum of directional waves), height in alpha
function waveTex(seed, S = 256) {
  const R = mulberry32(seed), W = [], d = new Uint16Array(S * S * 4), H = (v) => THREE.DataUtils.toHalfFloat(v); let tot = 0;
  for (let i = 0; i < 34; i++) { const k = 1 + Math.pow(R(), 1.6) * 21, a = 0.5 + (R() - 0.5) * 2.5, kx = Math.round(Math.cos(a) * k), ky = Math.round(Math.sin(a) * k), m = Math.hypot(kx, ky); if (!m) continue; const amp = Math.pow(m, -1.25); W.push([kx, ky, amp, R() * 6.283]); tot += (amp * m) ** 2 / 2; }
  const s = 0.34 / Math.sqrt(tot), T = 6.28318 / S, sn = new Float32Array(4096), cs = new Float32Array(4096); for (let i = 0; i < 4096; i++) { sn[i] = Math.sin((i / 4096) * 6.28318); cs[i] = Math.cos((i / 4096) * 6.28318); }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let nx = 0, ny = 0, h = 0; for (const [kx, ky, a, p] of W) { const f = (((x * kx + y * ky) * T + p) * 651.8986) & 4095; nx -= a * kx * cs[f]; ny -= a * ky * cs[f]; h += a * sn[f]; }
    const o = (y * S + x) * 4; d[o] = H(0.502 + clamp(nx * s, -1, 1) * 0.498); d[o + 1] = H(0.502 + clamp(ny * s, -1, 1) * 0.498); d[o + 2] = H(1); d[o + 3] = H(0.502 + clamp(h * 0.16, -1, 1) * 0.498);      // half floats: with 256 steps the height showed as contour lines
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat, THREE.HalfFloatType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

let foamP = null;
/** The foam map (idempotent). Until it arrives a grey pixel stands in. */
export function loadWater() {
  return (foamP ||= new Promise((res) => new THREE.TextureLoader().load(((import.meta.env && import.meta.env.BASE_URL) || '/') + 'textures/dam_water/foam.webp', (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; WU.tFoam.value = t; res(t); }, undefined, () => { console.warn('[dam] foam texture missing'); res(null); })));
}

export const WU = {
  uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0.5, 0.5, -0.7) }, uSun: { value: new THREE.Color(1, 1, 1) }, uAmb: { value: new THREE.Color(1, 1, 1) }, uTop: AIR.uHzT, uHor: AIR.uHzH, uHill: { value: new THREE.Color() },
  uRain: { value: 0 }, uFlow: { value: 0 }, uRef: { value: null }, uRefM: { value: new THREE.Matrix4() }, uHasRef: { value: 0 }, uDep: { value: null }, tW: { value: null }, tFoam: { value: null }, uMap: { value: null }, uFogC: AIR.uHzF, uFogD: { value: 0.007 },
};
const COMMON = `
  uniform float uTime, uRain, uFlow, uHasRef, uFogD; uniform vec3 uSunDir, uSun, uAmb, uTop, uHor, uHill, uFogC; uniform sampler2D tW, tNz; varying vec3 vW;
  vec3 skyRefl(vec3 r) { vec3 s = mix(uHor, uTop, pow(clamp(r.y, 0.0, 1.0), 0.6)); return mix(uHill, s, smoothstep(0.1, 0.34, r.y)); }
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec2 rings(vec2 p) { vec2 n = vec2(0.0); for (int k = 0; k < 2; k++) { vec2 q = p * (1.7 + float(k) * 1.1) + float(k) * 7.3, c = floor(q), f = fract(q) - 0.5; float s = h21(c + float(k) * 3.1), t = fract(uTime * 1.35 + s * 9.7); vec2 o = (vec2(h21(c + 1.7 + floor(uTime * 1.35 + s * 9.7)), h21(c + 5.2 + floor(uTime * 1.35 + s * 9.7))) - 0.5) * 0.55, d = f - o; float l = length(d); n += d / max(l, 0.02) * sin((l - t * 0.42) * 52.0) * smoothstep(0.07, 0.0, abs(l - t * 0.42)) * (1.0 - t); } return n; }
  ${AIR_GLSL}
  vec4 fogged(vec3 c, float a, float d) { float f = 1.0 - exp(-uFogD * uFogD * d * d); return vec4(mix(c, airC((vW - cameraPosition) / max(d, 0.01)) * a, f), a); }`;
const VERT = 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const shader = (o) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, ...o, uniforms: { ...WU, ...AIR, tNz: GU.tNzF, ...(o.uniforms || {}) } });

const lakeMat = () => shader({
  vertexShader: VERT,
  fragmentShader: `${COMMON} uniform sampler2D uRef, uDep; uniform mat4 uRefM;
  void main() {
    vec3 E = cameraPosition - vW; float D = length(E); vec3 V = E / D; vec2 p = vW.xz; float t = uTime;
    float wind = smoothstep(0.42, 0.66, texture2D(tNz, p / 310.0 + t * vec2(0.0011, 0.0007)).x * 0.7 + texture2D(tNz, p / 96.0 - t * 0.0016).y * 0.3);
    vec2 n = (texture2D(tW, p / 3.1 + t * vec2(0.021, 0.014)).xy - 0.502) * 0.9 + (texture2D(tW, p.yx / 8.7 - t * vec2(0.012, 0.009)).xy - 0.502) * 0.8 + (texture2D(tW, p / 31.0 + t * vec2(0.004, -0.003)).xy - 0.502) * 0.6;
    float amp = mix(0.055, 0.21, wind) * mix(1.0, 0.55, smoothstep(30.0, 260.0, D)) * (1.0 + 0.7 * smoothstep(26.0, 4.0, D)) + uRain * 0.04; if (uRain > 0.01 && D < 34.0) n += rings(p) * 0.5 * uRain * (1.0 - D / 34.0);
    vec3 N = normalize(vec3(n.x * amp, 1.0, n.y * amp)); float nv = clamp(dot(N, V), 0.0, 1.0), F = 0.035 + 0.965 * pow(1.0 - nv, 4.4);
    vec3 R = reflect(-V, N); R.y = abs(R.y); vec3 refl = skyRefl(R);
    if (uHasRef > 0.5) {      // roughness: a few taps along the vertical, wider where the wind ruffles the water
      vec4 q = uRefM * vec4(vW, 1.0); vec2 u = q.xy / q.w + n * amp * vec2(0.35, 0.75); float b = (0.006 + 0.03 * wind + 0.012 * uRain) * (0.6 + 0.8 * h21(gl_FragCoord.xy * 0.713)); vec3 s = vec3(0.0);
      s += texture2D(uRef, u).rgb * 0.34; s += texture2D(uRef, u + vec2(0.0, b)).rgb * 0.22; s += texture2D(uRef, u - vec2(0.0, b * 0.7)).rgb * 0.22; s += texture2D(uRef, u + vec2(0.0, b * 2.1)).rgb * 0.12; s += texture2D(uRef, u - vec2(0.0, b * 1.6)).rgb * 0.1;
      vec2 e = smoothstep(vec2(0.0), vec2(0.02), u) * smoothstep(vec2(0.0), vec2(0.02), 1.0 - u); refl = mix(refl, s, e.x * e.y);
    }
    { float lm = dot(refl, vec3(0.3, 0.55, 0.15)), hi = max(dot(airC(vec3(0.0, 1.0, 0.0)), vec3(0.3, 0.55, 0.15)) * 1.15, 0.02); refl *= lm > hi ? (hi + (lm - hi) * 0.38) / lm : 1.0; }
    float dep = texture2D(uDep, vec2((p.x + ${DX}.0) / ${DX * 2}.0, (p.y - ${DZ0}.0) / ${DZ}.0)).r * 8.0; float a = 1.0 - exp(-dep * 2.6);
    vec3 light = uAmb * 0.9 + uSun * max(uSunDir.y, 0.0) * 0.35; vec3 up = airC(vec3(0.0, 1.0, 0.0)) * 0.6 + airC(normalize(vec3(-V.x, 0.35, -V.z))) * 0.4; vec3 body = mix(vec3(0.062, 0.082, 0.046), vec3(0.013, 0.043, 0.033), smoothstep(0.3, 3.5, dep)) * light + up * mix(vec3(0.05, 0.055, 0.045), vec3(0.055, 0.075, 0.08), smoothstep(0.3, 3.5, dep));
    vec3 H = normalize(V + uSunDir); float nr = smoothstep(70.0, 10.0, D); vec2 m = n + ((texture2D(tW, p / 1.07 + t * vec2(0.046, -0.031)).xy - 0.502) * 1.2 + (texture2D(tW, p.yx / 0.43 - t * vec2(0.06, 0.043)).xy - 0.502) * 1.1) * nr; float as = amp * mix(1.0, 0.75, nr) + mix(0.05, 0.2, nr); vec3 Ns = normalize(vec3(m.x * as, 1.0, m.y * as)); float gl = pow(max(dot(Ns, H), 0.0), mix(mix(700.0, 220.0, wind), 420.0, nr)); vec3 spec = uSun * min(gl * mix(0.55, 0.22, nr), mix(1.0, 0.2, nr)) * smoothstep(0.02, 0.2, uSunDir.y);
    float edge = smoothstep(0.0, 0.05, dep); vec3 c = refl * F * edge + body * (1.0 - F) * a + spec * edge; float A = 1.0 - (1.0 - F * edge) * (1.0 - a);
    gl_FragColor = fogged(c, A, D);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});

/**
 * River family. Stream coordinates: uv = (metres across from the middle, metres along the flow); aD = depth (m), aF = extra foam.
 *  wave = height of the standing waves (they are real geometry at discharge), mud = colour of the water, aer = air in it.
 */
const MAPW = 27, MAPL = 162;      // extent of the stream map, metres
const WAVES = `
  uniform float uWave, uBoil; 
  #define WV(kx, ky, w, a) { float f = (kx) * p.x + (ky) * p.y - (w) * t, e = exp(sin(f) - 1.0) * 2.0, d = (a) * e * cos(f); r += vec3((a) * (e - 0.93), d * (kx), d * (ky)); }
  vec3 waves(vec2 p, float t) {      // height, slope across, slope along: sharp crests, flat troughs, in groups
    vec3 r = vec3(0.0); WV(0.13, 0.98, 0.9, 0.115) WV(-0.52, 1.36, 1.5, 0.085) WV(0.94, 1.9, 2.3, 0.062) WV(-1.7, 2.3, 3.3, 0.04)
    if (uBoil > 0.0) { WV(1.25, -0.5, 1.9, 0.075 * uBoil) WV(-2.1, -1.1, 3.0, 0.055 * uBoil) WV(2.9, 0.7, 4.3, 0.034 * uBoil) }
    return r * (0.42 + 1.05 * smoothstep(0.25, 0.8, texture2D(tNz, p / 27.0 - vec2(0.0, t * 0.012)).x)) * uWave;
  }`;
const riverMat = (o = {}) => shader({
  uniforms: { uSpd: { value: o.speed ?? 1 }, uTurb: { value: o.turb ?? 0 }, uMud: { value: o.mud ?? 0 }, uAer: { value: o.aer ?? 0 }, uWave: { value: o.wave ?? 0 }, uBoil: { value: o.boil ?? 0 }, uMapOn: { value: o.map ? 1 : 0 }, uDam: { value: o.dam ? 1 : 0 }, uLift: { value: o.lift ?? 0 }, uOp: { value: 1 } }, side: THREE.DoubleSide,
  vertexShader: `attribute float aD, aF; uniform float uTime, uSpd; uniform sampler2D tNz; varying vec3 vW, vWv; varying vec2 vU; varying float vD, vF; ${WAVES}
  void main() { vec4 w = modelMatrix * vec4(position, 1.0); vU = uv; vD = aD; vF = aF; vWv = vec3(0.0); if (uWave > 0.0) { vWv = waves(uv, uTime) * (1.0 + 1.5 * uBoil * exp(-uv.y / 4.5)); w.y += vWv.x * clamp(aD * 1.5, 0.0, 1.0); } vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `${COMMON} uniform sampler2D tFoam, uMap; uniform float uSpd, uTurb, uMud, uAer, uMapOn, uLift, uOp, uDam; varying vec2 vU; varying float vD, vF; varying vec3 vWv; ${WAVES}
  // a texture carried by the stream: two copies, each fades out before the current has pulled it apart
  vec4 carry(vec2 p, float scale, vec2 vel, float T, float ph) { float a = uTime / T + ph, f0 = fract(a), f1 = fract(a + 0.5), c0 = floor(a), c1 = floor(a + 0.5) + 0.5; return mix(texture2D(tFoam, (p - vel * f0 * T) / scale + vec2(h21(vec2(c0, 1.7)), h21(vec2(c0, 9.2)))), texture2D(tFoam, (p - vel * f1 * T) / scale + vec2(h21(vec2(c1, 1.7)), h21(vec2(c1, 9.2)))), abs(1.0 - 2.0 * f0)); }
  void main() {
    vec3 E = cameraPosition - vW; float D = length(E); vec3 V = E / D; vec2 u = vU; float t = uTime * uSpd, dep = vD, kM = 0.0, rif = 0.0;
    if (uMapOn > 0.5) { vec2 mu = vec2(u.x / ${MAPW}.0 + 0.5, u.y / ${MAPL}.0); vec4 m = texture2D(uMap, mu); float on = step(mu.y, 0.995); dep = mix(vD, m.g * 3.0 + uLift, on); kM = m.r * on; rif = m.b * on; }
    float sh = 1.0 - smoothstep(0.25, 1.1, dep), vel = uSpd * (1.0 - 0.5 * pow(clamp(abs(u.x) / 11.0, 0.0, 1.0), 2.0)) * mix(1.25, 0.7, smoothstep(0.2, 1.4, dep));
    vec2 n = (texture2D(tW, vec2(u.x / 2.3, (u.y - t * 1.5) / 3.1)).xy - 0.502) + (texture2D(tW, vec2(u.x / 4.4 + 0.3, (u.y - t * 1.05) / 5.7)).xy - 0.502) * 0.9 + (texture2D(tW, vec2((u.y - t * 1.9) / 1.3, u.x / 1.1)).yx - 0.502) * 0.5 * (1.0 - smoothstep(10.0, 34.0, D));
    float amp = 0.15 + 0.22 * sh + 0.3 * rif + 0.45 * uTurb + 0.2 * kM; if (uRain > 0.01 && D < 24.0) n += rings(vW.xz) * 0.35 * uRain * (1.0 - D / 24.0);
    vec3 wv = vec3(0.0); if (uWave > 0.0) wv = waves(u, uTime) * (1.0 + 1.5 * uBoil * exp(-u.y / 4.5));
    vec3 N = normalize(vec3(n.x * amp - wv.y, 1.0, n.y * amp + wv.z)); float nv = clamp(dot(N, V), 0.0, 1.0), F = 0.02 + 0.98 * pow(1.0 - nv, 5.0); F *= 1.0 - 0.35 * uTurb; vec3 R = reflect(-V, N); R.y = abs(R.y) + 0.02; vec3 refl = skyRefl(R);
    if (uDam > 0.5) {      // the stilling basin lies at the foot of the dam: it mirrors the wet face and the side walls, not the sky
      vec3 P = vW, hue = vec3(0.0); float hit = 0.0, s, lit = 0.0; float den = R.y * 0.788 - R.z; if (den < -1e-3) { s = (P.z - 10.0 - 0.788 * P.y) / den; vec3 H = P + R * s; if (s > 0.0 && H.y < 35.0) { float v = texture2D(tNz, vec2(H.x / 9.0, H.y / 60.0)).y * 0.6 + texture2D(tNz, vec2(H.x / 2.7, H.y / 31.0)).z * 0.4; hit = smoothstep(35.0, 33.5, H.y); hue = mix(vec3(0.05, 0.047, 0.04), vec3(0.2, 0.19, 0.168), smoothstep(0.25, 0.8, v)) * (0.65 + 0.35 * H.y / 34.0); } }
      if (abs(R.x) > 1e-3) { s = ((R.x > 0.0 ? 14.0 : -14.0) - P.x) / R.x; vec3 H = P + R * s; float w = smoothstep(2.05, 1.95, H.y) * step(H.z, 30.0); hue = mix(hue, mix(vec3(0.03, 0.03, 0.024), vec3(0.13, 0.12, 0.1), smoothstep(0.7, 1.7, H.y)), w); hit = max(hit, w); }
      refl = mix(refl, hue * (uAmb * 0.8 + uSun * 0.02), hit); }
    // foam: how much there is (rocks, riffles, breaking crests, the shore line) × the web it forms
    vec4 f1 = carry(u + n * 0.05, 2.7, vec2(0.0, vel), 1.7 / max(uSpd, 0.6), 0.0), f2 = carry(u, 7.6, vec2(0.0, vel * 0.9), 3.4 / max(uSpd, 0.6), 0.27);
    float gat = f2.b, crest = smoothstep(0.02, 0.2, wv.x / max(uWave * 1.35, 0.01) - 0.02 + (gat - 0.5) * 0.5), k = clamp(max(vF, kM) + rif * 0.52 * smoothstep(0.35, 0.62, gat) + sh * 0.1 + uTurb * (0.24 + 0.5 * crest + 0.55 * (gat - 0.42)) + uAer * (0.55 * (gat - 0.5) + 0.3 * (crest - 0.5)), 0.0, 1.0);
    float web = f1.r * 0.6 + f1.b * 0.1 + gat * 0.3, foam = smoothstep(0.84 - k * 0.74, 1.04 - k * 0.7, web), far = smoothstep(0.4, 1.0, k + (gat - 0.5) * 0.7) * 0.85; foam = mix(foam, far, smoothstep(16.0, 55.0, D)) * smoothstep(0.03, 0.2, k);
    vec3 light = uAmb * 0.9 + uSun * max(uSunDir.y, 0.0) * 0.4; float a = 1.0 - exp(-dep * mix(2.0, 6.0, max(uMud, uAer))); vec3 body = mix(mix(vec3(0.022, 0.05, 0.036), vec3(0.105, 0.098, 0.066), uMud), vec3(0.3, 0.35, 0.33), uAer * (0.55 + 0.6 * (gat - 0.3))) * light * (1.0 + 0.6 * wv.x);
    vec3 H = normalize(V + uSunDir); vec3 spec = uSun * min(pow(max(dot(N, H), 0.0), 260.0) * 1.2, 0.8) * smoothstep(0.02, 0.2, uSunDir.y);
    float edge = smoothstep(0.0, 0.06, dep); foam *= edge; vec3 Nf = normalize(vec3(n.x * 0.22 - wv.y * 1.3, 1.0, n.y * 0.22 + wv.z * 1.3)); float thick = smoothstep(0.35, 1.0, k);
    vec3 wc = vec3(0.66, 0.7, 0.69) * (uAmb * (0.5 + 0.28 * Nf.y) + uSun * (max(dot(Nf, uSunDir), 0.0) * 0.52 + 0.04)) * (0.34 + 0.62 * f1.g + 0.3 * f1.r + 0.06 * thick) * (1.0 + clamp(wv.x * 1.1, -0.4, 0.22));
    vec3 c = refl * F * edge + body * (1.0 - F) * a + spec * edge; float A = 1.0 - (1.0 - F * edge) * (1.0 - a), fa = foam * mix(0.72, 1.0, thick); c = mix(c, wc, fa); A = mix(A, 1.0, fa);
    gl_FragColor = fogged(c * uOp, A * uOp, D);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});

/** Falling water: uv = (metres across, metres down the slope). uK: 0 = seepage … 1 = full discharge. */
const fallMat = (o = {}) => shader({
  uniforms: { uK: { value: o.k ?? 0 }, uSpeed: { value: o.speed ?? 6 }, uHalf: { value: o.half ?? 4 }, uBody: { value: o.body ?? 0 } }, side: THREE.DoubleSide,
  vertexShader: VERT.replace('varying vec3 vW;', 'varying vec3 vW; varying vec2 vU;').replace('vW = w.xyz;', 'vW = w.xyz; vU = uv;'),
  fragmentShader: `${COMMON} uniform float uK, uSpeed, uHalf, uBody; varying vec2 vU;
  void main() {
    float D = length(cameraPosition - vW), y = vU.y, sp = uTime * uSpeed, sd = step(0.0, vU.x) * 0.41, edge = uHalf - abs(vU.x) - 0.25 + (texture2D(tNz, vec2(0.3 + sd, (y - sp) / 26.0)).y - 0.5) * 0.7 + (texture2D(tNz, vec2(vU.x / 6.0 + sd, (y - sp * 1.15) / 11.0)).z - 0.5) * 0.75 + (texture2D(tNz, vec2(vU.x / 3.0 + sd, (y - sp * 1.3) / 7.0)).w - 0.5) * 0.35;
    float a = texture2D(tNz, vec2(vU.x / 7.0, (y - sp) / 62.0)).z, b = texture2D(tNz, vec2(vU.x / 2.6 + 0.37, (y - sp * 1.18) / 34.0)).w, c = texture2D(tNz, vec2(vU.x / 0.9, (y - sp * 1.32) / 13.0)).w, d = texture2D(tNz, vec2(vU.x / 0.35, (y - sp * 1.4) / 5.5)).z;
    float s = a * 0.3 + b * 0.32 + c * 0.24 + d * 0.16, th = mix(0.60, 0.26, uK), w = smoothstep(th - 0.1, th + 0.2, s) * smoothstep(0.0, mix(0.5, 0.9, uK), edge);
    float A = w * mix(0.62, 1.0, uK); if (A < 0.01) discard;
    vec3 li = uAmb * 0.8 + uSun * max(uSunDir.y * 0.6 + 0.12, 0.0) * 0.55, col = mix(vec3(0.30, 0.36, 0.34), vec3(0.80, 0.84, 0.84), smoothstep(0.28, 0.78, s + uK * 0.12)) * li * (0.72 + 0.5 * c);
    gl_FragColor = fogged(col * A, A, D);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});

/**
 * Full discharge on the chute: one body of water from wall to wall. It leaves the gates smooth and green, whitens first behind the two piers and along the
 * walls, then everywhere (the point of inception wanders); from there on foam in clumps of every size, carried down with the water, and roll waves across
 * the whole width. Shaded by its own relief: nothing in it is drawn as a line.
 */
const chuteMat = (o = {}) => shader({
  uniforms: { uK: { value: 0 }, uSpeed: { value: o.speed ?? 15 }, uHalf: { value: o.half ?? 14 } }, side: THREE.DoubleSide,
  vertexShader: `uniform float uTime, uK, uSpeed, uHalf; uniform sampler2D tNz; varying vec3 vW; varying vec2 vU;
  void main() { vec4 w = modelMatrix * vec4(position, 1.0); vU = uv; float sp = uTime * uSpeed, g = smoothstep(5.0, 34.0, uv.y) * smoothstep(0.0, 2.2, uHalf - abs(uv.x));
    float h = texture2D(tNz, vec2(w.x / 31.0, (uv.y - sp) / 34.0)).y * 0.6 + texture2D(tNz, vec2(w.x / 17.0 + 0.3, (uv.y - sp) / 15.0)).z * 0.4; w.xyz += vec3(0.0, 0.62, -0.78) * uK * g * max(0.0, h - 0.2) * 1.9; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `${COMMON} uniform sampler2D tFoam; uniform float uK, uSpeed, uHalf; varying vec2 vU;
  // height of the broken surface at (metres across, metres down as the water carries it)
  float fH(vec2 p, float fine) { return texture2D(tNz, p / vec2(19.0, 47.0)).y * 0.32 + texture2D(tNz, p / vec2(7.3, 21.0) + 0.37).z * 0.28 + texture2D(tNz, p / vec2(3.1, 9.7) + 0.71).x * 0.22 + mix(0.5, texture2D(tNz, p / vec2(1.3, 3.7) + 0.13).w, fine) * 0.18; }
  void main() {
    float D = length(cameraPosition - vW), y = vU.y, q = y - uTime * uSpeed, fine = 1.0 - smoothstep(35.0, 110.0, D), wall = uHalf - abs(vU.x), pier = abs(abs(vU.x) - 4.65); vec4 wp = texture2D(tNz, vec2(vU.x / 23.0, q / 41.0) + 0.21); vec2 p = vec2(vU.x + (wp.x - 0.5) * 1.5 + (wp.y - 0.5) * 0.5, q);      // a broad sway: a fine one folds the streaks into rings
    float h = fH(p, fine), up = fH(p - vec2(0.0, 0.5), fine), sd = fH(p + vec2(0.4, 0.0), fine), roll = texture2D(tNz, vec2(vU.x / 67.0 + 0.4, (y - uTime * uSpeed * 0.86 + abs(vU.x) * 0.16) / 23.0)).y;
    float aer = max(smoothstep(4.0, 17.0, y + (wp.y - 0.5) * 9.0 + (h - 0.5) * 16.0), smoothstep(0.35 + y * 0.09, 0.0, pier + (h - 0.5) * 0.9) * smoothstep(1.8, 4.5, y)); aer = max(aer, smoothstep(0.3 + y * 0.05, 0.0, wall + (h - 0.5) * 0.8) * smoothstep(2.0, 6.0, y));
    vec3 li = uAmb * 0.82 + uSun * max(uSunDir.y * 0.6 + 0.12, 0.0) * 0.55, fm = texture2D(tFoam, p / vec2(3.1, 4.6)).rgb;
    float foam = aer * smoothstep(0.24, 0.6, h + (0.2 + 0.2 * smoothstep(8.0, 30.0, y)) * aer + (fm.r - 0.4) * 0.2 * fine), sh = clamp(0.5 + (h - up) * 2.6 + (h - sd) * 1.3, 0.0, 1.0);
    vec3 V = normalize(vW - cameraPosition), N = normalize(vec3((h - sd) * 0.8, 0.62 + (h - up) * 0.8, -0.78)); float F = 0.03 + 0.5 * pow(1.0 - clamp(-dot(V, N), 0.0, 1.0), 4.0);
    vec3 green = mix(vec3(0.052, 0.098, 0.078), vec3(0.13, 0.205, 0.17), smoothstep(0.3, 0.75, h) * 0.7 + 0.3 * aer) * li, body = mix(green, skyRefl(reflect(V, N)), F * (1.0 - 0.7 * aer));
    vec3 white = mix(vec3(0.5, 0.58, 0.57), vec3(0.92, 0.95, 0.95), clamp(0.2 + 0.62 * sh + 0.9 * (h - 0.45) + 0.42 * (roll - 0.5) + 0.2 * (fm.g - 0.4) * fine, 0.0, 1.0)) * li;
    float A = smoothstep(0.0, 0.25, uK) * mix(0.93, 1.0, aer); if (A < 0.01) discard; gl_FragColor = fogged(mix(body, white, foam) * A, A, D);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
/** Where the sheets hit the basin: clumps of white water thrown up along the whole toe; they hide the line between chute and pool. */
const splashMat = () => shader({
  vertexShader: `attribute vec4 iA, iB; uniform float uTime, uFlow; varying vec3 vW; varying vec2 vQ; varying float vA, vS;
  void main() { float T = 0.75 + iB.w * 0.7, a = uTime / T + iB.y, t = fract(a), n = floor(a), q = fract(sin(n * 12.9898 + iB.y * 78.233) * 43758.5453), T1 = t * T; vec3 c = iA.xyz + vec3((iB.z - 0.5) * 5.0 * T1 + (q - 0.5) * 1.6, (2.2 + 4.6 * q) * uFlow * T1 - 4.9 * T1 * T1, -(2.0 + 4.0 * iB.x) * T1);
    float s = iA.w * (0.55 + 0.9 * t); vA = smoothstep(0.0, 0.12, t) * (1.0 - t * t) * uFlow; vQ = position.xy; vS = iB.y + q; vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vec3 w = c + (r * position.x + u * position.y * 0.8) * s; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
  fragmentShader: `${COMMON} uniform sampler2D tFoam; varying vec2 vQ; varying float vA, vS;
  void main() { float r = length(vQ); if (r > 1.0) discard; float D = length(cameraPosition - vW); vec4 q1 = texture2D(tNz, vQ * 0.2 + vS * 3.7), q2 = texture2D(tNz, vQ * 0.62 + vS * 5.1); float n = q1.x * 0.5 + q1.z * 0.3 + q2.y * 0.2, dr = smoothstep(0.8, 0.95, q2.w) * smoothstep(1.0, 0.6, r), a = vA * (smoothstep(1.0, 0.15, r) * smoothstep(0.26 + 0.34 * r, 0.72 + 0.3 * r, n + 0.08) * 0.8 + dr * 0.5);
    vec3 c = vec3(0.84, 0.88, 0.88) * (uAmb * 0.86 + uSun * max(uSunDir.y, 0.0) * 0.4) * (0.8 + 0.26 * q1.z + 0.12 * vQ.y); gl_FragColor = fogged(c * a, a, D);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});

/** Spray: instanced soft billboards rising from the toe and drifting downstream. */
const mistMat = () => shader({
  uniforms: { uMist: { value: 0 } },
  vertexShader: `attribute vec4 iA, iB; uniform float uTime, uFlow, uMist; varying vec3 vW; varying vec2 vQ; varying float vA, vS;
  void main() { float t = fract(uTime * iB.x * (0.7 + 0.6 * uFlow) + iB.y), k = max(uMist, uFlow); vec3 c = iA.xyz + vec3((iB.z - 0.5) * 9.0 * t, (2.5 + iB.w * 8.0) * t * (0.35 + 0.65 * uFlow), -(5.0 + 16.0 * iB.z) * t * (0.4 + uFlow));
    float s = iA.w * (0.35 + 0.95 * t) * (0.55 + 0.6 * uFlow); vA = smoothstep(0.0, 0.18, t) * (1.0 - t) * (1.0 - t) * k; vQ = position.xy; vS = iB.y;
    vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vec3 w = c + (r * position.x + u * position.y) * s; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
  fragmentShader: `${COMMON} varying vec2 vQ; varying float vA, vS;
  void main() { float r = length(vQ); if (r > 1.0) discard; float D = length(cameraPosition - vW); float n = texture2D(tNz, vQ * 0.22 + vS * 3.0 + uTime * vec2(0.004, -0.012)).y * 0.6 + texture2D(tNz, vQ * 0.6 + vS * 5.0 - uTime * 0.01).z * 0.4;
    float a = vA * smoothstep(1.0, 0.15, r) * smoothstep(0.22, 0.78, n + 0.25 * (1.0 - r)) * mix(0.5, 0.34, uFlow) * smoothstep(0.6, 9.0, D); vec3 c = vec3(0.74, 0.78, 0.79) * (uAmb * 0.85 + uSun * 0.16); gl_FragColor = fogged(c * a, a, D);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});

// ------------------------------------------------------------ fire
/** Flames above an oil drum and their smoke: one sheet each, turned to the eye about the upright axis. uAt = place and seed, uSz = half width and height. */
const TURN = 'uniform vec4 uAt; uniform vec2 uSz; varying vec3 vW; varying vec2 vQ; void main() { vec2 r = normalize(vec2(viewMatrix[0][0], viewMatrix[2][0]) + 1e-5); vQ = position.xy; float y = position.y; vec3 w = uAt.xyz + vec3(r.x * position.x * uSz.x, y * uSz.y, r.y * position.x * uSz.x) + uLean * y * y * vec3(0.9, 0.0, -0.45); vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }';
const flameMat = (at) => shader({
  uniforms: { uAt: { value: at }, uSz: { value: new THREE.Vector2(0.36, 1.12) }, uLean: { value: 0.1 } }, vertexShader: 'uniform float uLean; ' + TURN,
  fragmentShader: `${COMMON} uniform vec4 uAt; varying vec2 vQ;
  void main() { float y = vQ.y, t = uTime * 0.9 + uAt.w; float n = texture2D(tNz, vec2(vQ.x * 0.13 + uAt.w, y * 0.2 - t * 0.31)).x * 0.6 + texture2D(tNz, vec2(vQ.x * 0.33, y * 0.44 - t * 0.66)).y * 0.4;
    float x = abs(vQ.x + (n - 0.5) * 1.5 * y), body = 1.0 - x / mix(0.86, 0.16, pow(y, 0.75)), tongue = 1.0 - y * (1.0 + (0.5 - n) * 2.4), f = clamp(min(body * 1.7, tongue * 2.0), 0.0, 1.0) * smoothstep(0.26, 0.6, n + 0.34 * (1.0 - y)) * smoothstep(-0.02, 0.1, y);
    vec3 c = mix(mix(vec3(0.95, 0.1, 0.008), vec3(1.0, 0.34, 0.035), smoothstep(0.06, 0.5, f)), vec3(1.0, 0.62, 0.2), smoothstep(0.5, 1.0, f)); float a = smoothstep(0.02, 0.42, f);
    gl_FragColor = vec4(c * a * (0.34 + 0.62 * f * f), a * 0.5);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
const smokeMat = (at) => shader({
  uniforms: { uAt: { value: at }, uSz: { value: new THREE.Vector2(1.25, 7.5) }, uLean: { value: 1.7 } }, vertexShader: 'uniform float uLean; ' + TURN,
  fragmentShader: `${COMMON} uniform vec4 uAt; varying vec2 vQ;
  void main() { float y = vQ.y, t = uTime, D = length(cameraPosition - vW); float n = texture2D(tNz, vec2(vQ.x * 0.16 + uAt.w, y * 0.42 - t * 0.05)).x * 0.62 + texture2D(tNz, vec2(vQ.x * 0.4 - y * 0.1, y * 1.05 - t * 0.115)).y * 0.38;
    float x = abs(vQ.x + (n - 0.5) * (0.5 + 1.1 * y)), a = smoothstep(1.0, 0.1, x / (0.17 + 0.72 * y)) * smoothstep(0.0, 0.1, y) * pow(1.0 - y, 1.3) * smoothstep(0.34, 0.72, n) * 0.4;
    vec3 c = mix(vec3(0.06, 0.058, 0.055), vec3(0.4, 0.41, 0.42), smoothstep(0.0, 0.5, y)) * (uAmb * 0.85 + uSun * 0.16); gl_FragColor = fogged(c * a, a, D);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
export function fireAt(w, x, y, z, seed = 0.37) {
  const g = new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, y + 3.5, z), 5.5);
  for (const [mat, o] of [[smokeMat, 8], [flameMat, 9]]) { const m = new THREE.Mesh(g, mat(new THREE.Vector4(x, y, z, seed))); m.renderOrder = o; m.castShadow = m.receiveShadow = false; w.objects.add(m); }
}

// ------------------------------------------------------------ geometry
function ribbon(rows, y, foam, nx = 14) {   // rows: { x, z, hw, v, dy? } across the flow → grid of nx columns
  const pos = [], uv = [], aD = [], aF = [], idx = [];
  rows.forEach((r, j) => { for (let i = 0; i <= nx; i++) { const x = r.x + (i / nx - 0.5) * 2 * r.hw; pos.push(x, y + (r.dy || 0), r.z); uv.push((i / nx - 0.5) * 2 * r.hw, r.v); aD.push(Math.max(0, y - (r.bed ?? groundY(x, r.z)))); aF.push(foam ? foam(x, r.z) : 0); } if (j) for (let i = 0; i < nx; i++) { const a = (j - 1) * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, b, d, a, d, c); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aD', new THREE.Float32BufferAttribute(aD, 1)); g.setAttribute('aF', new THREE.Float32BufferAttribute(aF, 1)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}
/** Map of the river in stream coordinates: R = foam of boulders and the sill, G = depth / 3 m, B = riffles. */
function streamMap(rocks, z0) {
  const W = 132, H = 720, d = new Uint8Array(W * H * 4), F = new Float32Array(W * H), at = (i, j) => { const v = ((j + 0.5) / H) * MAPL, z = z0 - v; return [riverX(z) + ((i + 0.5) / W - 0.5) * MAPW, z]; }, nz = createNoise2D(61), dep = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const [x, z] = at(i, j); dep[j * W + i] = RIVER_Y - (z > -128 ? groundY(x, z) : farY(x, z)); }
  for (const [rx, ry, rz, sx, sy, sz] of rocks) {
    const r = Math.max(sx, sz) * 0.62, v = z0 - rz, u = rx - riverX(rz); if (v < -2 || v > MAPL || Math.abs(u) > MAPW / 2 || ry + sy * 0.45 < RIVER_Y - 0.12 || groundY(rx, rz) > RIVER_Y - 0.03) continue;
    const j0 = Math.max(0, Math.floor(((v - r * 2.4) / MAPL) * H)), j1 = Math.min(H - 1, Math.ceil(((v + r * 11) / MAPL) * H)), i0 = Math.max(0, Math.floor(((u - r * 3.4) / MAPW + 0.5) * W)), i1 = Math.min(W - 1, Math.ceil(((u + r * 3.4) / MAPW + 0.5) * W));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dv = ((j + 0.5) / H) * MAPL - v, du = Math.abs(((i + 0.5) / W - 0.5) * MAPW - u), l = Math.hypot(du, dv), up = clamp(0.62 - 0.5 * dv / Math.max(l, 0.01), 0.15, 1), pillow = clamp(1 - Math.abs(l - r * 1.02) / (r * 0.38 + 0.1), 0, 1) * up;
      const arm = dv > -r * 0.3 ? clamp(1 - Math.abs(du - r * (0.95 + dv * 0.14 / r)) / (0.12 + r * 0.2 + dv * 0.05), 0, 1) * clamp(1 - dv / (r * 9), 0, 1) : 0, fill = dv > 0 ? clamp(1.15 - du / (r * (0.9 + dv * 0.05 / r)), 0, 1) * Math.pow(clamp(1 - dv / (r * 8), 0, 1), 1.6) : 0;
      const k = j * W + i; F[k] = Math.max(F[k], pillow * 0.95, arm * 0.8, fill * 0.72);
    }
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i, v = ((j + 0.5) / H) * MAPL, u = ((i + 0.5) / W - 0.5) * MAPW, h = dep[k], sill = clamp(1 - v / 6.5, 0, 1) * 0.85, rif = clamp(nz(u * 0.05, v * 0.045) * 1.6 + 0.1, 0, 1) * clamp(1.5 - h * 1.1, 0, 1) * clamp(h * 6, 0, 1);
    d[k * 4] = Math.max(F[k], sill) * 255; d[k * 4 + 1] = clamp(h / 3, 0, 1) * 255; d[k * 4 + 2] = rif * 255; d[k * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

let MATS = null, RT = null;      // shared by every visit to the map
const mats = () => (MATS ||= { lake: lakeMat(), river: riverMat({ speed: 1, map: true }), basin: riverMat({ speed: 0.35, dam: true }), flood: riverMat({ speed: 4.6, turb: 0.8, mud: 1, wave: 1.25, map: true, lift: 0.5 }), boil: riverMat({ speed: 3.6, turb: 1, mud: 0.5, aer: 0.85, wave: 1.5, boil: 1 }), veil: fallMat({ k: 0.16, speed: 5, half: 3.4 }), weep: fallMat({ k: 0.02, speed: 3.2, half: 1 }), sheet: chuteMat({}), splash: splashMat(), out: fallMat({ k: 0.5, speed: 2.4, half: 1.6 }), mist: mistMat() });
/** Small outfalls built with a Builder (uv = metres across from the centre, metres down). */
export const fallMaterial = () => mats().out;
export class Water {
  constructor(w, K) {
    this.w = w; this.K = K; this.flow = 0;
    WU.tW.value ||= waveTex(97);
    mats(); patchSky(w.sky);
    const add = (g, m, o = 1) => { const q = new THREE.Mesh(g, m); q.renderOrder = o; w.objects.add(q); return q; };
    // reservoir + its depth map (2 m per texel)
    const lg = new THREE.PlaneGeometry(1100, 560, 1, 1); lg.rotateX(-Math.PI / 2); this.lake = add(lg, MATS.lake); this.lake.position.set(0, LAKE, 39.6 + 280);
    { const W = 260, H = 260, d = new Uint8Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = -DX + ((i + 0.5) / W) * DX * 2, z = DZ0 + ((j + 0.5) / H) * DZ; d[j * W + i] = z < DAM.z1 + 0.6 ? 255 : clamp((LAKE - farY(x, z)) / 8, 0, 1) * 255; } const t = new THREE.DataTexture(d, W, H, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; WU.uDep.value?.dispose(); WU.uDep.value = t; }
    // river: a ribbon that follows the thalweg (the banks clip it)
    const rows = []; let v = 0; for (let z = BASIN.z0 - 1.5; z >= -520;) { rows.push({ x: riverX(z), z, hw: z > -22 ? 13.5 : 10.5, v }); const s = z > -140 ? 1.5 : 16; z -= s; v += s; }
    WU.uMap.value?.dispose(); WU.uMap.value = streamMap(K.inst.rock, BASIN.z0 - 1.5); loadWater();
    this.river = add(ribbon(rows, RIVER_Y), MATS.river);
    { const fr = []; let q = 0; for (let z = BASIN.z0 - 1.5; z >= -520;) { fr.push({ x: riverX(z), z, hw: z > -22 ? 13.5 : 10.5, v: q }); const s = z > -140 ? 0.7 : 16; z -= s; q += s; } this.flood = add(ribbon(fr, RIVER_Y + 0.5, null, 28), MATS.flood); this.flood.visible = false; }
    // stilling basin (deep; at discharge it boils, rises and spills over the end sill into the river)
    const br = [], bo = [], bz = 18; for (let j = 0; j <= bz; j++) { const f = j / bz; br.push({ x: 0, z: lerp(BASIN.z1, BASIN.z0, f), hw: BASIN.x1, v: f * (BASIN.z1 - BASIN.z0), bed: BED }); }
    for (let v = 0; v <= 26.4; v += 0.66) bo.push({ x: 0, z: BASIN.z1 - v, hw: BASIN.x1, v, bed: BED, dy: -0.25 * clamp((v - 20) / 6.4, 0, 1) + 1.15 * Math.exp(-(((v - 3.4) / 2.6) ** 2)) - 0.5 * Math.exp(-(((v - 9.5) / 3) ** 2)) + 0.3 * Math.exp(-(((v - 15) / 2.4) ** 2)) }); for (const [z, dy] of [[-16.5, -0.32], [-17.1, -0.5], [-17.8, -0.86], [-18.5, -1.22], [-19.4, -1.34], [-20.4, -1.4]]) bo.push({ x: 0, z, hw: BASIN.x1 - 0.2, v: BASIN.z1 - z, bed: BED, dy });
    const inflow = (x, z) => clamp((z - 5) / 5, 0, 1) * (Math.abs(x) < 4.6 ? 0.8 : 0.12); this.basin = add(ribbon(br, BASIN_Y, inflow), MATS.basin); this.boil = add(ribbon(bo, BASIN_Y + 1.75, (x, z) => Math.max(clamp((z + 14) / 22, 0, 1) * 0.42 + 0.34, clamp((z - 5.5) / 3, 0, 1), z < -15.6 ? 0.72 - clamp((-18.6 - z) / 2, 0, 1) * 0.5 : 0), 40), MATS.boil); this.boil.visible = false;
    // spillway water follows the ogee and the chute
    const chY = (z) => Math.max(BED - 0.4, faceY(z) - SPILL.drop), prof = [[40.2, SPILL.sill - 0.9], [39.4, SPILL.sill - 0.1], [38.6, SPILL.sill], [37.6, SPILL.sill - 0.25], [36.6, SPILL.sill - 0.9]]; for (let z = 35.6; z > 10.6; z -= 2.5) prof.push([z, chY(z)]); prof.push([10.4, chY(10.4)]);
    const fine = prof.slice(0, 5); for (let z = 35.8; z > 9.9; z -= 0.8) fine.push([z, chY(z)]);
    const sheet = (x0, x1, lift, m, nx = 6, line = prof) => { const pos = [], uv = [], idx = [], xm = (x0 + x1) / 2; let s = 0; line.forEach(([z, y], j) => { if (j) s += Math.hypot(z - line[j - 1][0], y - line[j - 1][1]); for (let i = 0; i <= nx; i++) { const x = lerp(x0, x1, i / nx); pos.push(x, y + lift, z - lift * 0.4); uv.push(x - xm, s); } if (j) for (let i = 0; i < nx; i++) { const a = (j - 1) * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, b, d, a, d, c); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere(); return add(g, m, 2); };
    this.veil = sheet(-3.8, 3.8, 0.07, MATS.veil); this.weeps = [sheet(-12.6, -10.6, 0.06, MATS.weep), sheet(7.2, 9, 0.06, MATS.weep)];
    this.sheets = [sheet(-13.95, 13.95, 0.34, MATS.sheet, 44, fine)]; for (const q of this.sheets) q.visible = false;
    { const N = 110, R = mulberry32(31), g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2), a = new Float32Array(N * 4), b = new Float32Array(N * 4); g.index = q.index; g.setAttribute('position', q.attributes.position); for (let i = 0; i < N; i++) { const side = i > 89; a.set([side ? (R() < 0.5 ? -1 : 1) * (12.6 + R()) : (R() - 0.5) * 27, 1.15 + R() * 0.5, side ? -4 + R() * 12 : 9.2 + R() * 2.6, 1.3 + R() * 2.0], i * 4); b.set([R(), R() * 7, R(), R()], i * 4); } g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = N; this.splash = add(g, MATS.splash, 4); this.splash.frustumCulled = false; this.splash.visible = false; }
    // spray
    { const N = 74, R = mulberry32(12), g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2), a = new Float32Array(N * 4), b = new Float32Array(N * 4); g.index = q.index; g.setAttribute('position', q.attributes.position); for (let i = 0; i < N; i++) { a.set([(R() - 0.5) * 25, 0.6 + R() * 2.2, 5 + R() * 7, 4 + R() * 8], i * 4); b.set([0.07 + R() * 0.09, R(), R(), R()], i * 4); } g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = N; this.mist = add(g, MATS.mist, 5); this.mist.frustumCulled = false; }
    this.cam = new THREE.PerspectiveCamera(); this.cam.layers.set(REFLECT); this.frame = 0;
  }

  /** 0 = at rest … 1 = full discharge: the water rises, the calm surfaces give way to the rough ones. */
  setFlow(k) {
    this.flow = k; const on = k > 0.02, b = clamp((k - 0.08) / 0.5, 0, 1), r = clamp((k - 0.25) / 0.5, 0, 1); for (const q of this.sheets) q.visible = on; this.splash.visible = k > 0.2; this.veil.visible = !on || k < 0.5;
    this.boil.visible = b > 0; this.boil.position.y = (b - 1) * 1.6; MATS.boil.uniforms.uOp.value = clamp(b * 4, 0, 1); this.basin.visible = b < 0.3;
    this.flood.visible = r > 0; this.flood.position.y = (r - 1) * 0.5; MATS.flood.uniforms.uOp.value = clamp(r * 4, 0, 1); this.river.visible = r < 0.3;
  }

  /** Everything the lake can mirror goes onto the reflection layer (once, after the map is complete). */
  tag(scene, extra = []) {
    const b = new THREE.Box3(); this.tagged = true;
    for (const o of extra) o?.layers.enable(REFLECT);
    scene.traverse((o) => { if (o.isLight) o.layers.enable(REFLECT); else if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.geometry?.attributes.position && !Object.values(MATS).includes(o.material)) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); if (b.max.z > 34 && b.max.y > LAKE + 0.3 && b.getSize(_z).length() > 2.5) o.layers.enable(REFLECT); } });
    this.w.sky?.layers.enable(REFLECT);
  }

  /** Mirror pass: call before the main render of `scene` (from scene.onBeforeRender). */
  reflect(renderer, scene, camera, lodU) {
    const p = camera.position; WU.uHasRef.value = 0;
    if (this.low || !this.tagged || p.y < LAKE + 0.1 || (p.z < DAM.z0 && p.y < CREST + 1)) return;
    _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); _fr.setFromProjectionMatrix(_pm); if (!_fr.intersectsBox(_bx)) return;
    const size = renderer.getDrawingBufferSize(_v2), W = Math.min(960, Math.round(size.x * 0.5)), H = Math.max(2, Math.round(W * size.y / Math.max(1, size.x)));
    if (!RT) { RT = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); WU.uRef.value = RT.texture; } else if (RT.width !== W || RT.height !== H) RT.setSize(W, H);
    WU.uHasRef.value = 1; if (this.w.quality?.shadow < 4096 && this.frame++ % 2 && this.lastCam === camera) return;    // every second frame is enough: the texture matrix belongs to the frame it was drawn in
    this.lastCam = camera; const c = this.cam; _d.set(0, 0, -1).transformDirection(camera.matrixWorld); _u.set(0, 1, 0).transformDirection(camera.matrixWorld);
    c.position.set(p.x, 2 * LAKE - p.y, p.z); c.up.set(_u.x, -_u.y, _u.z).negate(); if (c.up.y < 0) c.up.negate(); _t.set(p.x + _d.x, 2 * LAKE - (p.y + _d.y), p.z + _d.z); c.lookAt(_t); c.near = camera.near; c.far = camera.far; c.updateMatrixWorld(); c.projectionMatrix.copy(camera.projectionMatrix); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    WU.uRefM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // oblique near plane at the water surface (Lengyel)
    _pl.setFromNormalAndCoplanarPoint(_n.set(0, 1, 0), _t.set(0, LAKE - 0.05, 0)).applyMatrix4(c.matrixWorldInverse); const P = c.projectionMatrix, cp = _c4.set(_pl.normal.x, _pl.normal.y, _pl.normal.z, _pl.constant), e = P.elements;
    _q4.set((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(_q4)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; c.projectionMatrixInverse.copy(P).invert();
    const rt = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate, keepCam = lodU.uCam.value.clone(), keepLod = lodU.uLod.value.clone();
    renderer.shadowMap.autoUpdate = false; lodU.uCam.value.copy(c.position); lodU.uLod.value.set(-4, -3, -2, -1); this.busy = true;      // every tree as an impostor
    renderer.setRenderTarget(RT); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(rt);
    this.busy = false; renderer.shadowMap.autoUpdate = sh; lodU.uCam.value.copy(keepCam); lodU.uLod.value.copy(keepLod);
  }

  /** Light of the current weather → uniforms. */
  update(dt, scene, rain, air = 1) {
    const w = this.w, sun = w.sun, hemi = this.hemi?.parent === scene ? this.hemi : (this.hemi = scene.children.find((o) => o.isHemisphereLight));
    WU.uTime.value += dt; WU.uFlow.value = this.flow; WU.uRain.value += ((rain ? 1 : 0) - WU.uRain.value) * Math.min(1, dt * 2);
    if (sun) { WU.uSunDir.value.copy(sun.position).sub(sun.target.position).normalize(); WU.uSun.value.copy(sun.color).multiplyScalar(sun.intensity * 0.32); }
    setAir(w.sky, scene.fog, air);
    if (hemi) WU.uAmb.value.copy(hemi.color).multiplyScalar(hemi.intensity * 0.42);
    if (scene.fog) WU.uFogD.value = scene.fog.density ?? 0.007;
    WU.uHill.value.copy(WU.uAmb.value).multiply(_c.setRGB(0.055, 0.075, 0.05)).lerp(WU.uFogC.value, 0.35);
    MATS.sheet.uniforms.uK.value = this.flow; MATS.mist.uniforms.uMist.value = 0.3;
  }
}
const _z = new THREE.Vector3(), _d = new THREE.Vector3(), _u = new THREE.Vector3(), _t = new THREE.Vector3(), _n = new THREE.Vector3(), _v2 = new THREE.Vector2(), _pm = new THREE.Matrix4(), _fr = new THREE.Frustum(), _pl = new THREE.Plane(), _c4 = new THREE.Vector4(), _q4 = new THREE.Vector4(), _c = new THREE.Color();
const _bx = new THREE.Box3(new THREE.Vector3(-150, LAKE - 0.5, DAM.z1), new THREE.Vector3(150, LAKE + 0.1, 420));
