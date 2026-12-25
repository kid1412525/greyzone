// ============================================================
// GREYZONE — 灰沢ダム: ground surface.
//  Eight scanned / baked layers in one texture array (cedar litter, grass, moss, soil, yard gravel, river cobbles, rock,
//  lake shore), blended by weights stored per vertex (dam-terrain.js) with the layers' own height, so stones stick out
//  of the needles instead of cross-fading. Every layer is projected from the side it faces: no stretching on steep ground.
//  Rain wets everything; flat gravel and hollows collect puddles.
//  Boulders use the same array (rock below, moss on top), so they belong to the ground they lie on.
// ============================================================
import * as THREE from 'three';
import { SHADE_GLSL } from './dam-lampshade.js';
import { mulberry32 } from '../noise.js';

const TEX = ((import.meta.env && import.meta.env.BASE_URL) || '/') + 'textures/dam_ground/';
export const LAYER = { litter: 0, grass: 1, moss: 2, soil: 3, gravel: 4, cobble: 5, rock: 6, shore: 7 };
const NAMES = Object.keys(LAYER), AVG = [[80, 62, 45], [149, 144, 86], [49, 67, 16], [100, 85, 66], [98, 99, 95], [47, 47, 40], [73, 71, 64], [129, 118, 85]];

function array(size, fill, srgb) {
  const d = new Uint8Array(size * size * 4 * NAMES.length); if (fill) fill(d);
  const t = new THREE.DataArrayTexture(d, size, size, NAMES.length);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
/** Tiling gradient noise, isotropic (no swirls): R, G, B, A = 4, 8, 15, 30 cells per tile, three octaves each, mean 0.5, deviation 0.25. */
function noiseTex() {
  const S = 256, d = new Uint8Array(S * S * 4), e = new Uint16Array(S * S * 4), q = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  [[4, 0.5], [8, 0.5], [15, 0.45], [30, 0.4]].forEach(([P0, gain], c) => {
    const acc = new Float32Array(S * S); let amp = 1, v2 = 0;
    for (let o = 0; o < 3; o++) {
      const P = P0 << o, R = mulberry32(700 + c * 10 + o), gx = new Float32Array(P * P), gy = new Float32Array(P * P); for (let i = 0; i < P * P; i++) { const a = R() * 6.2832; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
      for (let y = 0; y < S; y++) {
        const Y = (y / S) * P, j = Y | 0, fy = Y - j, v = q(fy), a0 = j * P, a1 = ((j + 1) % P) * P;
        for (let x = 0; x < S; x++) { const X = (x / S) * P, i = X | 0, fx = X - i, u = q(fx), i1 = (i + 1) % P, n00 = gx[a0 + i] * fx + gy[a0 + i] * fy, n10 = gx[a0 + i1] * (fx - 1) + gy[a0 + i1] * fy, n01 = gx[a1 + i] * fx + gy[a1 + i] * (fy - 1), n11 = gx[a1 + i1] * (fx - 1) + gy[a1 + i1] * (fy - 1); acc[y * S + x] += amp * ((n00 * (1 - u) + n10 * u) * (1 - v) + (n01 * (1 - u) + n11 * u) * v); }
      }
      amp *= gain;
    }
    for (const v of acc) v2 += v * v; const k = 0.255 / Math.sqrt(v2 / acc.length); for (let i = 0; i < acc.length; i++) { const v = Math.max(0, Math.min(1, 0.5 + acc[i] * k)); d[i * 4 + c] = v * 255; e[i * 4 + c] = THREE.DataUtils.toHalfFloat(v); }
  });
  const mk = (q, type) => { const t = new THREE.DataTexture(q, S, S, THREE.RGBAFormat, type); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  return [mk(d, THREE.UnsignedByteType), mk(e, THREE.HalfFloatType)];      // the second one for moving water: stretched over 47 m, 256 steps showed as contour lines
}

/** Isotropic tiling fractal noise for stains and dirt: R, G, B, A = 4, 9, 20, 46 cells per tile (three octaves each). */
function stainTex() {
  const S = 256, d = new Uint8Array(S * S * 4), P0 = [4, 9, 20, 46], q = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  for (let c = 0; c < 4; c++) { const acc = new Float32Array(S * S); let amp = 1, tot = 0; for (let o = 0; o < 3; o++) { const P = P0[c] << o, R = mulberry32(900 + c * 10 + o), L = new Float32Array(P * P); for (let i = 0; i < L.length; i++) L[i] = R(); for (let y = 0; y < S; y++) { const fy = (y / S) * P, j = fy | 0, v = q(fy - j), j1 = ((j + 1) % P) * P, j0 = j * P; for (let x = 0; x < S; x++) { const fx = (x / S) * P, i = fx | 0, u = q(fx - i), i1 = (i + 1) % P; acc[y * S + x] += amp * ((L[j0 + i] * (1 - u) + L[j0 + i1] * u) * (1 - v) + (L[j1 + i] * (1 - u) + L[j1 + i1] * u) * v); } } tot += amp; amp *= 0.55; } for (let k = 0; k < S * S; k++) d[k * 4 + c] = Math.max(0, Math.min(255, ((acc[k] / tot - 0.5) * 1.7 + 0.5) * 255)); }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export const GU = { tC: { value: null }, tD: { value: null }, tNz: { value: null }, tNzF: { value: null }, tNi: { value: null }, uFar: { value: 0.016 }, uWet: { value: 0 }, uEnc: { value: 0.16 } };
// ------------------------------------------------------------ air
/**
 * Distance takes the colour of the sky behind it. With one flat fog colour a far ridge ends up brighter than the sky it stands
 * against (in fog it looks cut out of paper); here haze and sky are the same function of the direction, so ridges dissolve.
 * uHzK = how fast the haze thins out with the elevation, how thick it is at the horizon.
 */
export const AIR = { uHzT: { value: new THREE.Color() }, uHzH: { value: new THREE.Color() }, uHzF: { value: new THREE.Color() }, uHzS: { value: new THREE.Vector3(0, 1, 0) }, uHzK: { value: new THREE.Vector2(8, 0.7) }, uHzW: { value: new THREE.Color(0, 0, 0) }, uBnc: { value: new THREE.Color(0, 0, 0) }, uSkC: { value: new THREE.Vector2(0, 0) }, uSkM: { value: new THREE.Vector3(0, 1, 0) } };      // uSkC: fair-weather cloud, moon; uSkM: where the moon stands (the shadows come from there)
/**
 * Lamps underground (DamRuntime.lampAir picks the nearest 8 of the space the camera is in). A real light is only on the few lamps next to the player and
 * nothing would come back from the walls, so every surface works out for itself: direct light of the lamps without a real light (uLd.x), what the walls
 * around a lamp throw back (falls off with the distance, unlike a hemisphere light), and the glow of the damp air between the eye and the surface.
 * uLm = position, candela; uLc = colour; uLd = (direct part, decay, reach); uLmK = (scatter, bounce, how fast the air swallows light)
 */
export const LAMPS = { uLm: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -99, 0, 0)) }, uLc: { value: Array.from({ length: 8 }, () => new THREE.Color(1, 1, 1)) }, uLd: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0, 2, 9)) }, uLmN: { value: 0 }, uLmK: { value: new THREE.Vector3(0.0018, 0.17, 0.009) }, uBnS: { value: new THREE.Color(0, 0, 0) }, uBnG: { value: new THREE.Color(0, 0, 0) }, uLs: { value: new Array(8).fill(-1) }, uPtK: { value: 1 }, tLs: { value: null } };
const LAMP_PARS = 'uniform vec4 uLm[8]; uniform vec3 uLc[8], uLd[8], uLmK, uBnS, uBnG; uniform float uLs[8]; uniform int uLmN;' + SHADE_GLSL, LAMP_LIT = `
    #ifdef STANDARD
      if (uLmN > 0) {
        vec3 dW = (vec4(-vViewPosition, 0.0) * viewMatrix).xyz, lN = inverseTransformDirection(normal, viewMatrix), lG = inverseTransformDirection(nonPerturbedNormal, viewMatrix), lS = vec3(0.0), lB = vec3(0.0), lG2 = vec3(0.0); float T = length(dW); dW /= T; float dry = 1.0 - smoothstep(0.75, 0.92, lG.y), ga = max(material.roughness * material.roughness, 0.03); ga *= ga;
        for (int i = 0; i < uLmN; i++) {
          vec3 q = uLm[i].xyz - cameraPosition, I = uLc[i] * uLm[i].w; if (uLmK.x > 0.0) { float b = dot(q, dW), h = sqrt(max(dot(q, q) - b * b, 0.0) + (uLd[i].z > 39.0 ? 1.1 : 0.05)); lS += I * ((atan((T - b) / h) + atan(b / h)) / h); }
          vec3 l = q - dW * T; float r2 = dot(l, l), r = sqrt(r2 + 1e-4), nl = dot(lN, l) / r, vs = uLs[i] < 0.0 ? 1.0 : lampVis(l + lG * -0.03, r, uLs[i]);
          lB += I * ((0.62 + 0.38 * nl) * (1.0 / (2.4 + r2) + 0.062 * exp(-r * 0.11)) * uLmK.y * (0.4 + 0.6 * vs));
          if (uLd[i].x > 0.0 && nl > 0.0) { float c = r / uLd[i].z; c = clamp(1.0 - c * c * c * c, 0.0, 1.0); vec3 E = I * (uLd[i].x * vs * nl * c * c * pow(r2 + 0.55, -0.5 * uLd[i].y)); E *= 1.0 / (1.0 + max(E.r, max(E.g, E.b)) / 14.0); lB += E * 0.3183; vec3 H = normalize(l / r - dW); float nh = max(dot(lN, H), 0.0), k = nh * nh * (ga - 1.0) + 1.0; lG2 += E * min(ga / (k * k) * 0.0032, 0.5) * dry; }
        }
        gl_FragColor.rgb = (gl_FragColor.rgb + diffuseColor.rgb * lB + lG2) * exp(-T * uLmK.z) + lS * uLmK.x;
      }
    #endif`;
export const AIR_GLSL = `uniform vec3 uHzT, uHzH, uHzF, uHzS, uHzW, uBnc; uniform vec2 uHzK;
  vec3 airW(vec3 d) { float s = 0.5 + 0.5 * dot(normalize(vec3(d.x, d.y * 0.6, d.z) + 1e-5), uHzS); return uHzW * s * s * s * s; }
  float airHaze(float y) { return uHzK.y * exp(-y * uHzK.x); }
  vec3 airC(vec3 d) { float y = max(d.y, 0.0), s = max(dot(d, uHzS), 0.0); vec3 c = mix(mix(uHzH, uHzT, pow(y, 0.6)), uHzF, airHaze(y)); return mix(uHzF, c * 0.94, smoothstep(0.0, 0.12, y)) + vec3(1.0, 0.85, 0.6) * (pow(s, 24.0) * 0.1 + pow(s, 4.0) * 0.05) * clamp(dot(uHzF, vec3(1.0)), 0.0, 1.0) + airW(d); }
  float rgH(float q, float c, float w, float h) { q = (q - c) / w; return h / (1.0 + q * q * (1.0 + 0.55 * q * q)); }
  // Three ranges beyond the ends of the valley: what is left of the light behind them. They stand on the mist (nothing at the horizon), thin out in rain and are gone in fog.
  vec3 ranges(vec3 d) {
    float y = d.y, a = atan(d.x, abs(d.z)), m = smoothstep(0.004, 0.055, y) * smoothstep(1.3, 0.9, abs(a)) * (1.0 - smoothstep(0.728, 0.8, uHzK.y)); if (y > 0.27 || m <= 0.0) return vec3(1.0);
    float s = d.z > 0.0 ? 1.0 : -1.0, q = a * s, n1 = sin(q * 17.0 + s * 1.3), n2 = sin(q * 39.0 + s * 2.6 + n1), n3 = sin(q * 97.0 + n2 * 1.4), n4 = sin(q * 311.0 + n3 * 2.0) * sin(q * 773.0);
    float h1 = 0.052 + rgH(q, 0.09 * s, 0.2, 0.122) + rgH(q, -0.33, 0.17, 0.07) + n1 * 0.007 + n2 * 0.0045 + n3 * 0.0014;
    float h2 = 0.03 + 0.105 * smoothstep(0.26, -0.42, q) + n2 * 0.006 + n1 * 0.004 + n3 * 0.0018 + n4 * 0.0007;
    float h3 = 0.016 + 0.1 * smoothstep(-0.12, 0.5, q) + n1 * 0.004 - n2 * 0.004 + n3 * 0.0022 + n4 * 0.0013, e = 0.0013;
    float k = 0.3 * smoothstep(h1 + e, h1 - e, y) ; k = mix(k, 0.52, smoothstep(h2 + e, h2 - e, y)); k = mix(k, 0.78, smoothstep(h3 + e, h3 - e, y));
    return mix(vec3(1.0), vec3(0.61, 0.72, 0.81), k * m);
  }`;
// a pooled lamp (its distance ends in .0625) lights people, doors and things put down later; what is built in works its lamps out itself, with their shadows (LAMP_LIT)
// A lamp that is off, or too far away to reach this spot, adds nothing: leave its whole reflection sum out. three.js writes the sum out once per lamp (13 of them, burning or not: 2 ms a frame);
// none of the point lamps casts a shadow here, so one plain loop does. Same picture.
const lampLoop = (k) => { const any = 'directLight.color.r + directLight.color.g + directLight.color.b > 0.0', src = THREE.ShaderChunk.lights_fragment_begin, a = src.indexOf('#pragma unroll_loop_start'), z = '#pragma unroll_loop_end', b = src.indexOf(z, a) + z.length;
  const point = src.slice(a, b).replace('getPointLightInfo( pointLight, geometryPosition, directLight );', `getPointLightInfo( pointLight, geometryPosition, directLight ); ${k}`);
  return `${src.slice(0, a)}
  #if NUM_POINT_LIGHT_SHADOWS == 0
    for (int i = 0; i < NUM_POINT_LIGHTS; i++) {
      pointLight = pointLights[i]; if (pointLight.color.r + pointLight.color.g + pointLight.color.b <= 0.0) continue;
      getPointLightInfo(pointLight, geometryPosition, directLight); ${k}
      if (${any}) RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    }
  #else
    ${point}
  #endif${src.slice(b).replace(/RE_Direct\( directLight,[^;]*;/, (m) => `if (${any}) { ${m} }`)}`; };
const LIT0 = lampLoop(''), LIGHTS = lampLoop('if (abs(fract(pointLight.distance) - 0.0625) < 0.002) directLight.color *= uPtK;');
const airFog = (sh, lamps) => {
  Object.assign(sh.uniforms, AIR); if (lamps) { Object.assign(sh.uniforms, LAMPS); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', LIGHTS + '\n #if defined(RE_IndirectDiffuse)\n irradiance = max(irradiance - mix(uBnG, uBnS, 0.5 + 0.5 * dot(geometryNormal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)), vec3(0.0));\n #endif'); }
  else sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', LIT0);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${lamps ? 'uniform float uPtK;' : ''}`).replace('#include <fog_pars_fragment>', `#include <fog_pars_fragment>\n${AIR_GLSL}${lamps ? LAMP_PARS : ''}`).replace('#include <fog_fragment>', `${lamps ? LAMP_LIT : ''}
    #ifdef STANDARD
      { float dn = -inverseTransformDirection(normal, viewMatrix).y; if (dn > 0.1) gl_FragColor.rgb += diffuseColor.rgb * uBnc * smoothstep(0.1, 1.0, dn); }      // daylight thrown back by the ground onto everything that faces down (soffits, bridges, balconies)
    #endif
    #ifdef USE_FOG
      float fgA = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth); vec3 fgD = normalize((vec4(-vViewPosition, 0.0) * viewMatrix).xyz), fgC = airC(fgD); if (fgA > 0.4) fgC *= mix(vec3(1.0), ranges(fgD), smoothstep(0.4, 0.95, fgA)); gl_FragColor.rgb = mix(gl_FragColor.rgb, fgC, fgA);
    #endif`);
};
/** Lit material → the fog of this map (keeps whatever patch the material already has). lamps = false: never seen underground. */
export function patchAir(m, lamps = true) {
  const f = m.onBeforeCompile, key = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey : () => 'std';
  m.onBeforeCompile = (sh, r) => { f.call(m, sh, r); airFog(sh, lamps); }; m.customProgramCacheKey = () => key.call(m) + (lamps ? '+air' : '+airO'); return m;
}
/** The sky dome of this visit gets the same haze. */
export function patchSky(sky) {
  const m = sky?.material; if (!m?.uniforms || m.uniforms.uHzF) return; Object.assign(m.uniforms, AIR, { tNz: GU.tNz });
  m.fragmentShader = m.fragmentShader.replace('void main(){', `${AIR_GLSL}\n uniform sampler2D tNz; uniform vec2 uSkC; uniform vec3 uSkM;\n        void main(){`).replace('float s = max(dot(vD, uSun), 0.0);', 'col = mix(col, uHzF, airHaze(y)) + airW(vD); float s = max(dot(vD, uSun), 0.0);'); m.fragmentShader = m.fragmentShader.replace('gl_FragColor = vec4(col, 1.0);', `
          if (uSkC.x > 0.0 && vD.y > 0.02) {      // cirrus high up and a few flat cumulus, lit from the sun's side
            vec2 p = vD.xz / (vD.y + 0.16); float w1 = texture2D(tNz, p * vec2(0.05, 0.16) + 0.3).y * 0.55 + texture2D(tNz, p * vec2(0.17, 0.52) + 0.1).z * 0.45, hz = smoothstep(0.02, 0.2, vD.y);
            vec2 q = p * 0.075 + vec2(0.13, 0.52) + uTime * 0.00006, l = normalize(uSun.xz + 1e-4) * 0.012; float n = texture2D(tNz, q).x * 0.58 + texture2D(tNz, q * 3.1).y * 0.27 + texture2D(tNz, q * 9.7).z * 0.15, n2 = texture2D(tNz, q + l).x * 0.58 + texture2D(tNz, (q + l) * 3.1).y * 0.27 + texture2D(tNz, (q + l) * 9.7).z * 0.15;
            float c = smoothstep(0.53, 0.66, n), lit = clamp(0.62 + (n - n2) * 7.0, 0.25, 1.1); vec3 wh = mix(vec3(dot(uHorizon, vec3(0.33))), uHorizon, 0.45) * 1.28; col = mix(col, wh, smoothstep(0.5, 0.78, w1) * 0.34 * hz * uSkC.x); col = mix(col, wh * mix(0.66, 1.22, lit), c * 0.86 * hz * uSkC.x);
          }
          if (uSkC.y > 0.0) { float d = dot(vD, uSkM), a = acos(clamp(d, -1.0, 1.0)); vec2 e = (vD - uSkM * d).xy; float disc = smoothstep(0.0125, 0.0112, a); col += uSkC.y * (vec3(0.8, 0.84, 0.92) * disc * (0.62 + 0.5 * texture2D(tNz, e * 9.0 + 0.4).y) + vec3(0.03, 0.036, 0.05) * exp(-a * 9.0) + vec3(0.09, 0.1, 0.13) * exp(-a * 46.0)); }
          gl_FragColor = vec4(col * ranges(vD), 1.0);`); m.needsUpdate = true;
}
/** Dusk: the shared colours are a brown pink all round. Here the air away from the sun is blue-grey (more so in rain and fog) and the glow stays on the side where the sun went down. */
function wetDusk(c, k) { if (c.dmOut && c.equals(c.dmOut)) return; const l = c.r * 0.3 + c.g * 0.55 + c.b * 0.15; (c.dmOut ||= new THREE.Color()).setRGB(c.r + (l * 0.84 - c.r) * k, c.g + (l * 1.0 - c.g) * k, c.b + (l * 1.16 - c.b) * k); c.copy(c.dmOut); }
/** Every frame: sky, fog and sun of the current weather. */
export function setAir(sky, fog, k = 1) {      // k < 1: inside the dam the air is dark (58 m of gallery would fade to white otherwise)
  const u = sky?.material.uniforms; AIR.uHzW.value.setRGB(0, 0, 0);
  if (fog && u) { const s = u.uSun.value; if (s.y > 0 && s.y < 0.12) {      // dusk; t: how wet the air is
    const t = Math.max(0, Math.min(1, (fog.density - 0.0102) / 0.004)); wetDusk(fog.color, 0.9); wetDusk(u.uHorizon.value, 0.86); if (t > 0) wetDusk(u.uTop.value, 0.8 * t); const c = fog.color, l = (c.r + c.g + c.b) / 3, k = 2.1 - 1.15 * t; AIR.uHzW.value.setRGB(l * k, l * k * 0.46, l * k * 0.12); } }
  if (u) { AIR.uHzT.value.copy(u.uTop.value); AIR.uHzH.value.copy(u.uHorizon.value); AIR.uHzS.value.copy(u.uSun.value); }
  if (fog) { const t = Math.max(0, Math.min(1, (fog.density - 0.0085) / 0.02)); AIR.uHzF.value.copy(fog.color); AIR.uHzK.value.set(8 - 6.4 * Math.sqrt(t), 0.72 + 0.28 * t);
    // night: moonlit haze lies in the valley, so ridges, water and the dam keep their outlines away from the lamps
    const c = fog.color, n = Math.max(0, Math.min(1, (0.03 - (c.r + c.g + c.b)) / 0.015)); if (n) { AIR.uHzF.value.r += 0.034 * n; AIR.uHzF.value.g += 0.05 * n; AIR.uHzF.value.b += 0.078 * n; AIR.uHzT.value.r += 0.004 * n; AIR.uHzT.value.g += 0.0065 * n; AIR.uHzT.value.b += 0.0125 * n; AIR.uHzK.value.x = 8 + (Math.min(8 - 6.4 * Math.sqrt(t), 3.2) - 8) * n; AIR.uHzK.value.y = 0.72 + 0.28 * Math.max(t, n); } }
  if (k < 1) { AIR.uHzF.value.multiplyScalar(k); AIR.uHzH.value.multiplyScalar(k); AIR.uHzT.value.multiplyScalar(k); }
}

let loadP = null;
/** Start loading the layers (idempotent). Until they arrive the ground shows their average colours. */
export function loadGround(half = false) {
  if (!GU.tC.value) {
    GU.tC.value = array(1, (d) => AVG.forEach((c, i) => d.set([...c, 255], i * 4)), true); GU.tD.value = array(1, (d) => AVG.forEach((c, i) => d.set([128, 128, 128, 255], i * 4)), false); [GU.tNz.value, GU.tNzF.value] = noiseTex(); GU.tNi.value = stainTex();
  }
  loadP ||= (async () => {
    const sc = half ? 512 : 1024, sd = half ? 256 : 512, img = (u) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('image ' + u)); i.src = u; });
    const L = await Promise.all(NAMES.flatMap((n) => [img(TEX + n + '_c.webp'), img(TEX + n + '_d.webp')])), read = (i, s) => { const c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0, s, s); return x.getImageData(0, 0, s, s).data; };
    const C = array(sc, (d) => NAMES.forEach((n, i) => d.set(read(L[i * 2], sc), i * sc * sc * 4)), true), D = array(sd, (d) => NAMES.forEach((n, i) => d.set(read(L[i * 2 + 1], sd), i * sd * sd * 4)), false);
    GU.tC.value = C; GU.tD.value = D; return true;
  })();
  return loadP;
}

export const GLSL_LAYERS = `
  uniform highp sampler2DArray tC, tD; uniform sampler2D tNz; uniform float uWet, uFar;
  vec3 gBw, gPx, gPy; bool gFar;
  void gSetup(vec3 n) { gPx = dFdx(vWp); gPy = dFdy(vWp); gFar = min(dot(gPx, gPx), dot(gPy, gPy)) > uFar; vec3 gg = cross(gPx, gPy); gg *= sign(dot(gg, n)) / max(length(gg), 1e-9); n = normalize(mix(n, gg, smoothstep(0.1, 0.32, abs(n.y - gg.y)))); vec3 b = pow(abs(n), vec3(4.0)); b = max(b / (b.x + b.y + b.z) - 0.1, 0.0); gBw = b / (b.x + b.y + b.z); }
  void gSmp(float id, float k, out vec4 col, out vec3 nd) {
    vec3 p = vWp * k, dx = gPx * k, dy = gPy * k; col = vec4(0.0); nd = vec3(0.0);
    #ifndef LOWQ
    if (gFar) { bool X = gBw.x > max(gBw.y, gBw.z), Z = gBw.z > gBw.y; vec3 u = X ? vec3(p.z, -p.y, id) : Z ? vec3(p.x, -p.y, id) : vec3(p.xz, id); col = vec4(textureGrad(tC, u, X ? vec2(dx.z, -dx.y) : Z ? vec2(dx.x, -dx.y) : dx.xz, X ? vec2(dy.z, -dy.y) : Z ? vec2(dy.x, -dy.y) : dy.xz).rgb, 0.5); return; }
    if (gBw.x > 0.0) { vec3 u = vec3(p.z, -p.y, id); vec2 a = vec2(dx.z, -dx.y), b = vec2(dy.z, -dy.y); vec3 d = textureGrad(tD, u, a, b).xyz; col += vec4(textureGrad(tC, u, a, b).rgb, d.z) * gBw.x; nd += vec3(0.0, d.y * 2.0 - 1.0, d.x * 2.0 - 1.0) * gBw.x; }
    if (gBw.z > 0.0) { vec3 u = vec3(p.x, -p.y, id); vec2 a = vec2(dx.x, -dx.y), b = vec2(dy.x, -dy.y); vec3 d = textureGrad(tD, u, a, b).xyz; col += vec4(textureGrad(tC, u, a, b).rgb, d.z) * gBw.z; nd += vec3(d.x * 2.0 - 1.0, d.y * 2.0 - 1.0, 0.0) * gBw.z; }
    if (gBw.y > 0.0) { vec3 u = vec3(p.xz, id); vec3 d = textureGrad(tD, u, dx.xz, dy.xz).xyz; col += vec4(textureGrad(tC, u, dx.xz, dy.xz).rgb, d.z) * gBw.y; nd += vec3(d.x * 2.0 - 1.0, 0.0, 1.0 - d.y * 2.0) * gBw.y; }
    #else
    col = vec4(textureGrad(tC, vec3(p.xz, id), dx.xz, dy.xz).rgb, 0.5);
    #endif
  }
  void gLay(float id, float k, float w, vec4 tint, float ns, inout vec3 C, inout float H, inout vec3 N, inout float R) {
    if (w < 0.015) return; vec4 c; vec3 n; gSmp(id, k, c, n);
    float m = clamp((w - 0.5) * 1.9 + 0.5 + (c.a - H) * 3.4 * w * (1.0 - w), 0.0, 1.0); m = m * m * (3.0 - 2.0 * m);
    C = mix(C, c.rgb * tint.rgb, m); H = mix(H, c.a, m); N = mix(N, n * ns, m); R = mix(R, tint.a, m);
  }`;

/**
 * Slopes made by people, drawn on the ground itself. Cuts: mortar sprayed on the rock (モルタル吹付), lumpy, with drain pipes every two metres
 * that bleed dark streaks, hair cracks. Fills: a wall of staggered concrete blocks (間知ブロック). p = (along the wall, height) in metres.
 */
const WALLS = `
  float wh(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 43.7); }
  void sprayed(vec2 p, inout vec3 c, inout vec3 n2) {      // tone and stains
    vec4 a = texture2D(tNz, p / vec2(17.0, 90.0)), b = texture2D(tNz, p / vec2(5.2, 5.6) + 0.21), m = texture2D(tNz, p / 19.0 + 0.6);
    c *= (0.74 + 0.5 * m.x) * (0.86 + 0.28 * b.y); c *= mix(vec3(1.0), vec3(0.46, 0.45, 0.38), smoothstep(0.5, 0.85, a.y * 0.5 + m.y * 0.5) * 0.75);
    vec2 g = vec2(p.x / 2.3 + 0.5 * mod(floor(p.y / 2.1), 2.0), p.y / 2.1), k = floor(g), f = (fract(g) - 0.5) * vec2(2.3, 2.1); float id = wh(k); f.x += (id - 0.5) * 0.5; f.y -= 0.45;
    float w = 0.05 + 0.09 * smoothstep(0.0, -1.2, f.y) + (b.z - 0.5) * 0.1, run = smoothstep(w, w * 0.25, abs(f.x + (b.y - 0.5) * 0.12)) * smoothstep(0.03, -0.05, f.y) * smoothstep(-1.55 - id * 0.3, -0.2, f.y); c *= mix(vec3(1.0), vec3(0.24, 0.25, 0.2), run * step(0.25, id) * 0.85);
    float r = length(f); c = mix(c, vec3(0.36), smoothstep(0.052, 0.042, r) * step(0.12, id)); c = mix(c, vec3(0.012), smoothstep(0.036, 0.03, r) * step(0.12, id));
  }
  // the dam itself, lake side: cast concrete like its other face. Lifts of 1.5 m, monoliths of 9.6 m, a tone per lift, rain that ran down from the parapet
  void poured(vec2 p, inout vec3 c, inout vec2 tilt) {
    vec4 B = texture2D(tNz, p / vec2(37.0, 19.0)), L = texture2D(tNz, p / vec2(9.0, 7.0) + 0.3), S = texture2D(tNz, vec2(p.x / 1.3, p.y / 9.0) + 0.17), T = texture2D(tNz, vec2(p.x / 4.7, p.y / 27.0) + 0.61), D = texture2D(tNz, p / 0.9); vec2 fw = fwidth(p);
    float li = floor(p.y / 1.5), ly = abs(fract(p.y / 1.5 + 0.5) - 0.5) * 1.5, mo = floor(p.x / 9.6), mx = abs(fract(p.x / 9.6 + 0.5) - 0.5) * 9.6; c *= mix(0.72, 1.22, B.x * 0.5 + L.y * 0.35 + D.z * 0.15) * (0.93 + 0.14 * wh(vec2(mo, li)));
    c *= 1.0 - 0.42 * (1.0 - smoothstep(0.006, 0.014 + fw.y, ly + (S.y - 0.5) * 0.02)) * min(1.0, 0.03 / (0.01 + fw.y)) * smoothstep(0.25, 0.6, L.z); c *= 1.0 - 0.6 * (1.0 - smoothstep(0.012, 0.022 + fw.x, mx)) * min(1.0, 0.04 / (0.01 + fw.x));
    float run = smoothstep(0.42, 0.78, T.z * 0.55 + S.w * 0.45) * smoothstep(30.5, 35.6, p.y + (T.x - 0.5) * 3.0); c *= mix(vec3(1.0), vec3(0.4, 0.4, 0.35), run * 0.8); float lm = smoothstep(0.62, 0.8, S.x * 0.6 + T.w * 0.4) * smoothstep(1.4, 0.1, fract(-p.y / 1.5 + 0.02) * 1.5) * step(0.5, wh(vec2(floor(p.x / 2.3), li))); c = mix(c, vec3(0.3, 0.295, 0.265), lm * 0.53); tilt = vec2(0.0);
  }
  void blocks(vec2 p, inout vec3 c, inout vec2 tilt) {      // courses of 96 × 62 cm
    vec4 a = texture2D(tNz, p / vec2(5.0, 21.0)); bool dmF = vWp.z > 43.0 && vWp.z < 46.5 && abs(vWp.x) < 76.0; if (dmF) poured(p, c, tilt); else {
    vec2 sz = vec2(0.96, 0.62), g = vec2(p.x / sz.x + 0.5 * mod(floor(p.y / sz.y), 2.0), p.y / sz.y), k = floor(g), f = fract(g) - 0.5; float id = wh(k); vec2 e = (0.5 - abs(f)) * sz; float j = min(e.x, e.y);
    c *= (0.72 + 0.44 * id) * mix(0.26, 1.0, smoothstep(0.012, 0.034, j)) * (1.0 - 0.28 * smoothstep(0.1, 0.02, j)); tilt = f * smoothstep(0.14, 0.0, j) * 1.7 + (vec2(id, fract(id * 7.7)) - 0.5) * 0.12; c *= mix(vec3(1.0), vec3(0.42, 0.44, 0.36), smoothstep(0.48, 0.76, a.z * 0.6 + a.y * 0.4) * 0.75); }
    if (vWp.z > 43.9 && p.y < 34.7) {      // the lake: bleached between today's level and the high-water mark, slime just above the water, a line wherever the level paused
      vec4 l = texture2D(tNz, p / vec2(7.0, 3.1)), r = texture2D(tNz, vec2(p.x / 1.1, p.y / 6.0)); float hw = p.y - 34.0 + (l.y - 0.5) * 0.2, dry = smoothstep(0.05, -0.05, hw), sl = smoothstep(0.62, 0.05, p.y - 31.0 - (r.y * 0.6 + l.w * 0.4 - 0.5) * 0.9);
      c = mix(c, vec3(dot(c, vec3(0.33))) * vec3(1.78, 1.7, 1.5), dry * (0.55 + 0.45 * l.z)); float hl = abs(fract(hw * 1.9 + l.x * 0.25) - 0.5) / 1.9; c *= 1.0 - 0.34 * dry * smoothstep(0.03, 0.008, hl) * smoothstep(0.3, 0.6, r.z); c = mix(c, vec3(0.02, 0.024, 0.014) * (0.7 + 0.8 * r.w), sl * dry * 0.9);
    }
    if (dmF) return;
    // weep holes: a plastic pipe every second block, every second course, with a dark run and lime below it
    vec2 q = vec2(p.x / 1.92 + 0.5 * mod(floor(p.y / 1.24), 2.0), p.y / 1.24), h = (fract(q) - vec2(0.5, 0.42)) * vec2(1.92, 1.24); float iw = wh(floor(q) + 31.0), r = length(h), w = 0.035 - h.y * 0.09, run = smoothstep(w, w * 0.3, abs(h.x + (a.w - 0.5) * 0.05)) * smoothstep(0.0, -0.05, h.y) * smoothstep(-0.52, -0.12, h.y);
    c *= mix(vec3(1.0), vec3(0.3, 0.3, 0.24), run * step(0.2, iw) * 0.85); c = mix(c, vec3(0.34), smoothstep(0.05, 0.042, r)); c = mix(c, vec3(0.01), smoothstep(0.037, 0.031, r));
  }
  void wallLay(float s, float b, vec3 N, inout vec3 C, inout float H, inout vec3 Nd, inout float R) {
    vec4 c, c2; vec3 n, n2; gSmp(4.0, 0.62, c, n); gSmp(6.0, 0.1, c2, n2); vec3 t = vec3(dot(c.rgb, vec3(0.33))) * vec3(1.8, 1.75, 1.6), nd = n * 0.55; float k = abs(N.x) > abs(N.z) ? 1.0 : 0.0; vec2 p = k > 0.5 ? vec2(vWp.z, vWp.y) : vec2(vWp.x, vWp.y); float m = max(s, b) * (1.0 - smoothstep(0.66, 0.8, N.y));
    if (s >= b) {
      sprayed(p, t, nd); nd += n2 * 0.6;      // age: joints every 9.6 m, cracks here and there with lime below them, pieces that have come off and show the rock
      vec4 u = texture2D(tNz, p / vec2(31.0, 23.0) + 0.37), v = texture2D(tNz, p / 5.3 + 0.11); float j = abs(abs(fract(p.x / 9.6 + 0.31) - 0.5) * 9.6 + (v.w - 0.5) * 0.02), jw = fwidth(p.x) + 0.012; t *= 1.0 - 0.42 * (1.0 - smoothstep(jw * 0.4, jw * 1.2, j)) * min(1.0, 0.02 / jw);
      for (int e = 0; e < 2; e++) { vec2 w = e == 0 ? vec2(p.x * 0.94 + p.y * 0.34, p.y * 0.94 - p.x * 0.34) : vec2(p.y * 0.97 + p.x * 0.24, p.x * 0.97 - p.y * 0.24), sz = vec2(7.3, 6.1), kc = floor(w / sz), f = w - kc * sz; float id = wh(kc + float(e) * 17.0); if (id > 0.5) continue;
        vec4 z = texture2D(tNz, vec2(w.x / 11.0, id * 3.7)), z2 = texture2D(tNz, vec2(w.x / 2.3, id * 7.1)); float y = 3.0 + (z.y - 0.5) * 3.4 + (z2.w - 0.5) * 0.34, q = abs(f.y - y), fw = fwidth(w.y) + 0.002, on = smoothstep(0.3, 1.6, f.x) * smoothstep(sz.x - 0.2, sz.x - 2.4 - id * 3.0, f.x), wd = 0.004 + 0.009 * z2.z;
        t *= 1.0 + 0.32 * smoothstep(0.16, 0.0, q) * on * smoothstep(0.4, 0.75, z.z); t *= 1.0 - 0.72 * on * (1.0 - smoothstep(wd, wd + fw * 1.4, q)) * min(1.0, 0.012 / fw); }
      float h = u.z + (v.y - 0.5) * 0.3 + (v.w - 0.5) * 0.14, hl = smoothstep(0.9, 0.915, h) * smoothstep(0.2, 0.5, u.x + 0.25); t *= 1.0 - 0.45 * smoothstep(0.85, 0.9, h) * (1.0 - hl); C *= 1.0 - 0.4 * hl * smoothstep(0.98, 0.9, h); m *= 1.0 - hl;
    } else { vec2 q = vec2(0.0); blocks(p, t, q); nd += k > 0.5 ? vec3(0.0, q.y, q.x) : vec3(q.x, q.y, 0.0); }
    m = smoothstep(0.35, 0.65, m + (c2.a - 0.5) * 0.25); C = mix(C, t, m); Nd = mix(Nd, nd, m); R = mix(R, 0.9, m); H = mix(H, 0.5, m);
  }`;

/** Terrain material. Vertex attributes: aA = litter (canopy), grass, gravel, cobble; aB = moss, shore, rock, wet; aS = sprayed mortar, blocks; colour = tint. */
export function groundMat() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, GU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aA, aB, aS; varying vec4 vA, vB, vS; varying vec3 vWp, vWn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvA = aA; vB = aB; vS = aS; vWp = (modelMatrix * vec4(position, 1.0)).xyz; vWn = normalize(normal);').replace('#include <color_vertex>', '#include <color_vertex>\nvColor *= 1.25;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vA, vB, vS; varying vec3 vWp, vWn; ${GLSL_LAYERS} ${WALLS}`)
      .replace('#include <map_fragment>', `
        vec3 gN = normalize(vWn), gNd = vec3(0.0); float gH = 0.5, gR = 0.95; gSetup(gN);
        vec4 nzA = texture2D(tNz, vWp.xz / 61.0), nzB = texture2D(tNz, vWp.xz / 13.0 + 0.31); float nA = nzA.x, nB = nzB.y * 0.6 + nzB.z * 0.4, nC = nzB.w;
        #define J(w) clamp((w) + (nB - 0.5) * 1.1 * (1.0 - abs((w) * 2.0 - 1.0)), 0.0, 1.0)
        vec3 gC; { vec4 c; vec3 n; gSmp(3.0, 0.42, c, n); gC = c.rgb * vec3(1.05, 0.95, 0.85); gH = c.a; gNd = n; }
        gLay(7.0, 0.3, J(vB.y), vec4(1.12, 1.06, 1.05, 0.95), 1.0, gC, gH, gNd, gR);
        gLay(0.0, 0.5, J(vA.x), vec4(vec3(1.35, 1.22, 1.1) * (0.8 + 0.5 * nA), 0.95), 1.0, gC, gH, gNd, gR);
        gLay(1.0, 0.45, J(vA.y * (0.46 + 0.54 * smoothstep(0.1, 0.8, vS.z))), vec4(vec3(0.41, 0.435, 0.315) * (0.75 + 0.6 * nA), 0.95), 0.9, gC, gH, gNd, gR);
        gLay(4.0, 0.5, J(vA.z), vec4(1.35, 1.3, 1.2, 0.9), 1.0, gC, gH, gNd, gR);
        gLay(5.0, 0.4, J(vA.w), vec4(2.3, 2.2, 2.1, 0.8), 1.2, gC, gH, gNd, gR);
        gLay(6.0, 0.24, J(vB.z), vec4(vec3(1.35, 1.35, 1.32) * (0.8 + 0.4 * nzB.z), 0.85), 1.5, gC, gH, gNd, gR);
        #ifndef LOWQ
        if (vS.x + vS.y > 0.02) wallLay(clamp(J(vS.x) * 1.4, 0.0, 1.0), clamp(J(vS.y) * 1.4, 0.0, 1.0), gN, gC, gH, gNd, gR);
        #else
        { float st = texture2D(tNz, vec2(abs(gN.x) > abs(gN.z) ? vWp.z : vWp.x, vWp.y * 0.2) / 14.0).y; gC = mix(gC, vec3(0.215, 0.208, 0.188) * (0.62 + 0.4 * nA + 0.4 * nzB.z) * (1.0 - 0.5 * smoothstep(0.5, 0.8, st)), smoothstep(0.3, 0.7, max(vS.x, vS.y))); }
        #endif
        gLay(2.0, 0.8, clamp(vB.x * 1.5 + (nB - 0.62) * 2.0 * step(0.01, vB.x), 0.0, 1.0) * smoothstep(0.35, 0.75, gN.y), vec4(vec3(1.0, 0.95, 0.9) * (0.7 + 0.6 * nC), 0.95), 0.8, gC, gH, gNd, gR);
        { float gd = distance(cameraPosition, vWp), gk = vS.z * smoothstep(16.0, 62.0, gd) * (0.55 + 0.45 * smoothstep(0.3, 0.6, nB)); gC = mix(gC, mix(vec3(0.082, 0.112, 0.036), vec3(0.17, 0.152, 0.066), vS.w * 0.8) * (0.6 + 0.55 * nA + 0.4 * nzB.w), gk * 0.86); gR = mix(gR, 0.95, gk); }
        float wetK = clamp(max(vB.w, uWet * 0.85), 0.0, 1.0); gC *= mix(1.0, 0.52, clamp(uWet * 0.85, 0.0, 1.0)) * mix(1.0, 0.44, smoothstep(0.25, 0.7, vB.w)); wetK = max(wetK, smoothstep(0.25, 0.7, vB.w)); gR = mix(gR, 0.42, wetK * 0.8);
        #ifndef LOWQ
        float pud = uWet * smoothstep(0.985, 0.998, gN.y) * smoothstep(0.56, 0.66, nB * 0.7 + nC * 0.3 + vA.z * 0.05 - gH * 0.16) * clamp(vA.z * 1.6 + vA.x * 0.25, 0.0, 1.0); gC *= 1.0 - 0.45 * pud; gR = mix(gR, 0.03, pud); gNd *= 1.0 - pud;
        #endif
        diffuseColor.rgb = gC;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;')
      .replace('#include <normal_fragment_maps>', '#ifndef LOWQ\n normal = normalize((viewMatrix * vec4(normalize(gN + gNd * 0.95), 0.0)).xyz);\n #endif');
  };
  m.customProgramCacheKey = () => 'dm_ground4' + (m.defines?.LOWQ ? 'L' : '');
  return patchAir(m, false);
}

/**
 * Is the ground really on the picture? Once (2026-12-24) a session showed everything but the terrain: no error, the draw calls went out, nothing arrived.
 * So the first frames of a raid ask the card whether any sample of the terrain passed (occlusion queries, read a few frames later, no waiting). If not one
 * did although the camera is outdoors, the program is built anew. After the first yes the hooks are gone.
 */
export function watchGround(meshes, mat, game, outdoors) {
  const gl = game.renderer.getContext(), Q = []; if (!gl.beginQuery) return; let no = 0, tries = 0, done = false, open = null, t0 = performance.now();
  const stop = () => { done = true; for (const m of meshes) { delete m.onBeforeRender; delete m.onAfterRender; } for (const q of Q) gl.deleteQuery(q); Q.length = 0; };
  const read = () => { while (Q.length && gl.getQueryParameter(Q[0], gl.QUERY_RESULT_AVAILABLE)) { const q = Q.shift(), yes = gl.getQueryParameter(q, gl.QUERY_RESULT); gl.deleteQuery(q); if (yes) return stop(); no++; }
    if (no > 240 && performance.now() - t0 > 1500) { no = 0; t0 = performance.now(); if (++tries > 3) return stop(); const key = mat.customProgramCacheKey; mat.customProgramCacheKey = () => key.call(mat) + '#' + tries; mat.needsUpdate = true; console.warn('[dam] the ground did not arrive on the picture: program built anew'); } };
  const before = (r, s, cam, g, m) => { if (done || open || m !== mat || cam !== game.camera || !outdoors() || Q.length > 40 || gl.getQuery(gl.ANY_SAMPLES_PASSED, gl.CURRENT_QUERY)) return; open = gl.createQuery(); gl.beginQuery(gl.ANY_SAMPLES_PASSED, open); }, after = () => { if (open) { gl.endQuery(gl.ANY_SAMPLES_PASSED); Q.push(open); open = null; } if (!done && Q.length) read(); };
  for (const m of meshes) { m.onBeforeRender = before; m.onAfterRender = after; } return { get done() { return done; }, get tries() { return tries; } };
}

/** Boulders and outcrops: instanced or merged meshes with world-space projection. `aO` = baked occlusion (optional). */
export function rockMat(wood = false) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, GU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp, vWn, vPar;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { mat4 mm = modelMatrix;
        #ifdef USE_INSTANCING
          mm = modelMatrix * instanceMatrix;
        #endif
          vWp = (mm * vec4(position, 1.0)).xyz; vWn = normalize(mat3(mm) * (normal / vec3(dot(mm[0].xyz, mm[0].xyz), dot(mm[1].xyz, mm[1].xyz), dot(mm[2].xyz, mm[2].xyz)))); vPar = vec3(1.0);
        #ifdef USE_INSTANCING_COLOR
          vPar = instanceColor;
        #endif
        }`).replace('#include <color_vertex>', '');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp, vWn, vPar; ${GLSL_LAYERS}`)
      .replace('#include <map_fragment>', `
        vec3 gN = normalize(vWn), gNd = vec3(0.0); float gH = 0.5, gR = 0.85; gSetup(gN); vec4 nzB = texture2D(tNz, vWp.xz / 5.0 + vWp.y * 0.13);
        vec3 gC; if (WOODY > 0.5) { vec4 c; vec3 n; gSmp(3.0, 1.1, c, n); gC = c.rgb * vec3(1.25, 1.0, 0.82) * (0.6 + 0.7 * nzB.z) * vPar.x; gH = c.a; gNd = n * 1.4; } else { vec4 c, c2; vec3 n, n2; gSmp(6.0, 0.5, c, n); gSmp(6.0, 0.17, c2, n2); gC = (c.rgb * 0.6 + c2.rgb * 0.4) * vec3(1.55, 1.52, 1.45) * (0.7 + 0.6 * nzB.z) * vPar.x; gH = c.a; gNd = n * 1.3 + n2 * 0.6; }
        gLay(2.0, 0.9, clamp(vPar.y * (smoothstep(0.1, 0.85, gN.y) * 1.5 + (nzB.y - 0.5) * 1.6), 0.0, 1.0), vec4(vec3(1.0, 0.95, 0.9) * (0.7 + 0.6 * nzB.w), 0.95), 0.8, gC, gH, gNd, gR);
        float wetK = clamp(max(uWet * 0.8, vPar.z), 0.0, 1.0); gC *= mix(1.0, 0.5, wetK); gR = mix(gR, 0.35, wetK * 0.8); diffuseColor.rgb = gC;`)
      .replace('#include <color_fragment>', '').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;')
      .replace('#include <normal_fragment_maps>', '#ifndef LOWQ\n normal = normalize((viewMatrix * vec4(normalize(gN + gNd), 0.0)).xyz);\n #endif');
  };
  m.defines = { ...(m.defines || {}), WOODY: wood ? '1.0' : '0.0' };
  m.customProgramCacheKey = () => 'dm_rock3' + (wood ? 'W' : '') + (m.defines?.LOWQ ? 'L' : '');
  return patchAir(m, false);
}
/** Low quality: one projection, no normals. */
export function setGroundLow(mats, low) { for (const m of mats) { const on = !!m.defines?.LOWQ; if (on !== low) { m.defines = { ...(m.defines || {}) }; if (low) m.defines.LOWQ = 1; else delete m.defines.LOWQ; m.needsUpdate = true; } } }
