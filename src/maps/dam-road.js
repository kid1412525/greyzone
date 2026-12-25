// ============================================================
// GREYZONE — 灰沢ダム: road surface.
//  One patch for the asphalt and for the paint on it. The ribbons carry (across, half width, along, open sky) per vertex, so
//  the shader knows where the wheels run: worn tracks, cut-in repairs, cracks, silt and needles against the edges, a ragged rim.
//  Wet: a film on the whole surface, standing water in the wheel tracks and against the edges, rain rings, and a mirror
//  image of the sky with a tree line in it (its height comes from the canopy beside the road). Lamps are ordinary highlights.
// ============================================================
import * as THREE from 'three';
import { GU } from './dam-ground.js';
import { WU } from './dam-water.js';

/** The four street lamps nearest to the camera: position, strength (DamRuntime). */
export const LP = { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) };
const HEAD = `
  varying vec4 vRd; varying vec3 vWp; uniform sampler2D tNz; uniform float uWet, uTime; uniform vec4 uLp[4]; float rPud = 0.0, rFilm = 0.0, rRut = 0.0; vec3 rN = vec3(0.0, 1.0, 0.0);
  float rh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec2 rainRings(vec2 p) { vec2 n = vec2(0.0); for (int k = 0; k < 2; k++) { vec2 q = p * (4.6 + float(k) * 2.9) + float(k) * 7.3, c = floor(q), f = fract(q) - 0.5; float s = rh(c + float(k) * 3.1), T = uTime * 2.1 + s * 9.7, t = fract(T), e = floor(T); vec2 d = f - (vec2(rh(c + 1.7 + e), rh(c + 5.2 + e)) - 0.5) * 0.5; float l = length(d); n += d / max(l, 0.02) * sin((l - t * 0.42) * 34.0) * smoothstep(0.11, 0.0, abs(l - t * 0.42)) * (1.0 - t); } return n; }`;

/** paint = the markings lying on the asphalt (same water, but chipped and rubbed off where the tyres run). */
export function patchRoad(mat, paint = false) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.tNz = GU.tNi; sh.uniforms.uWet = GU.uWet; sh.uniforms.uTime = WU.uTime; sh.uniforms.uLp = LP;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMacro; varying vec4 vRd; varying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRd = aMacro; vWp = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + HEAD)
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 p = vWp.xz; vec4 a = texture2D(tNz, p / 19.0), b = texture2D(tNz, p / 5.7 + 0.31), c = texture2D(tNz, p / 1.35 + 0.7);
          float hw = vRd.y, v = vRd.x + (a.y - 0.5) * 0.35, ed = hw - abs(vRd.x), lane = hw > 2.6 ? abs(abs(v) - hw * 0.5) : abs(v);
          float rut = rRut = exp(-pow((lane - 0.78) / 0.27, 2.0));
          ${paint ? `
          float w = c.w * 0.42 + b.z * 0.36 + a.y * 0.3 + rut * 0.1 + smoothstep(0.5, 0.1, ed) * 0.05; if (w > 0.63) discard;
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.5, 0.47, 0.42), smoothstep(0.44, 0.63, w)) * (0.82 + 0.3 * c.y);` : `
          float rag = 0.13 + (b.w - 0.5) * 0.42 + (c.z - 0.5) * 0.24; if (ed < rag) discard;
          // repairs: rectangles of younger asphalt with a tar seam
          vec2 cell = vec2(floor(vRd.z / 14.0), step(0.0, vRd.x)); float h = rh(cell + 0.37), on = step(0.6, h); vec2 q = vec2(fract(vRd.z / 14.0) * 14.0 - 4.0 - 6.0 * fract(h * 7.3), abs(vRd.x) - hw * (0.42 + 0.16 * fract(h * 17.0))) + (c.zy - 0.5) * 0.035, sz = vec2(0.7 + 2.6 * fract(h * 13.0), hw * (0.16 + 0.24 * fract(h * 31.0)));
          float pd = max(abs(q.x) - sz.x, abs(q.y) - sz.y), pat = on * smoothstep(0.015, -0.015, pd), seam = on * smoothstep(0.045, 0.015, abs(pd + 0.01));
          float worn = smoothstep(0.42, 0.7, a.y * 0.6 + b.x * 0.4), ck = smoothstep(0.034, 0.008, abs(b.y - 0.5)) * worn + smoothstep(0.03, 0.006, abs(b.z - 0.52)) * worn * rut * 0.8;
          diffuseColor.rgb *= mix(1.0, 0.62, pat) * (1.0 - 0.55 * max(seam, ck * (1.0 - pat))) * (1.0 + 0.1 * rut) * (1.0 - 0.16 * exp(-lane * lane * 7.0)) * (0.84 + 0.32 * a.z) * (0.9 + 0.2 * b.w);
          // silt, needles and leaves pushed to the sides; more of it under trees
          float shade = 1.0 - vRd.w, lit = smoothstep(0.35 + 0.75 * shade, 0.0, ed - 0.12 + (b.x - 0.5) * 1.5 + (b.w - 0.5) * 0.5) * (0.55 + 0.45 * shade), mid = shade * smoothstep(0.35, 0.0, abs(v)) * smoothstep(0.5, 0.72, b.y) * step(hw, 2.6);
          float grains = smoothstep(0.56, 0.44, c.w - max(lit, mid) * 0.36 + 0.08); vec3 mud = mix(vec3(0.052, 0.039, 0.026), vec3(0.12, 0.072, 0.034), smoothstep(0.4, 0.66, c.w)) * (0.7 + 0.6 * c.z);
          diffuseColor.rgb = mix(diffuseColor.rgb, mud, clamp(max(lit, mid) * 1.25, 0.0, 1.0) * grains);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.036, 0.05, 0.018), shade * smoothstep(0.62, 0.78, b.y) * smoothstep(1.0, 0.1, ed) * 0.6);`}
          float lvl = rut * (0.2 + 0.1 * a.z) + smoothstep(1.0, 0.2, ed) * 0.16 + (a.x - 0.5) * 0.6 + (b.y - 0.5) * 0.36 + (c.z - 0.5) * 0.06;
          rPud = smoothstep(0.15, 0.245, lvl) * smoothstep(0.35, 0.8, uWet); rFilm = uWet * (0.72 + 0.28 * smoothstep(0.02, 0.17, lvl));
          diffuseColor.rgb *= mix(1.0, ${paint ? '0.72' : '0.235'}, rFilm); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.017, 0.016, 0.0135), rPud * ${paint ? '0.5' : '0.62'}); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (uWet > 0.01) { float D = distance(vWp, cameraPosition); vec2 w = (texture2D(tNz, vWp.xz * 0.9 + uTime * vec2(0.05, 0.03)).zw - 0.5) * 0.012; if (D < 26.0) w += rainRings(vWp.xz) * 0.16 * (1.0 - D / 26.0) * uWet * mix(0.3, 1.0, rPud); rN = normalize(vec3(w.x, 1.0, w.y)); normal = normalize(mix(normal, normalize((viewMatrix * vec4(rN, 0.0)).xyz), max(rPud, rFilm * 0.6))); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(mix(roughnessFactor, 0.36, rFilm), 0.07, rPud);')
      .replace('#include <opaque_fragment>', `if (uWet > 0.01) { vec3 V = normalize(vWp - cameraPosition), R = reflect(V, rN); R.y = abs(R.y); float F = 0.035 + 0.965 * pow(1.0 - clamp(-dot(V, rN), 0.0, 1.0), 4.2);
          vec2 az = normalize(R.xz + 1e-4); float n = texture2D(tNz, az * 0.21 + vWp.xz * 0.004).w * 0.6 + texture2D(tNz, az * 0.55).z * 0.4, th = mix(0.62, 0.1, vRd.w) * (0.55 + 0.9 * n), sf = mix(0.3, 0.09, rPud); th += 0.16 * rPud;
          vec3 top = airC(vec3(0.0, 1.0, 0.0)), tree = vec3(0.62, 0.74, 0.55) * dot(top, vec3(0.333)) * 0.16; vec3 mir = mix(tree, airC(R), smoothstep(th - sf, th + sf, R.y));
          float k = max(rPud, rFilm * 0.55) * F; outgoingLight = outgoingLight * (1.0 - k) + mir * k * mix(1.5, 1.15, rPud);
          for (int i = 0; i < 4; i++) { vec4 q = uLp[i]; if (q.w < 0.01) continue; vec3 L = q.xyz - vWp; float dl = length(L); L /= dl; float ac = 1.0 - dot(normalize(R.xz + 1e-4), normalize(L.xz + 1e-4)), up = R.y - L.y, lobe = mix(exp(-ac * 60.0 - up * up * 5.0) * 0.22, exp(-ac * 700.0 - up * up * 34.0) * 1.6, rPud) * (0.75 + 0.5 * texture2D(tNz, vWp.xz * 1.7).w); outgoingLight += vec3(1.0, 0.8, 0.52) * q.w * lobe * (0.05 + F) * uWet / (1.0 + dl * dl * 0.004); } }   // an overcast sky is far brighter than what the exposure shows of it
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => (paint ? 'dm_mark' : 'dm_road');
  return mat;
}
