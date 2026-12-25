// ============================================================
// GREYZONE — 灰沢ダム: wheel tracks and puddles in the gravel yards.
//  Soft-edged ribbons lying on the ground: pressed-in gravel, mud squeezed out at the sides, water standing in the deep places (the sky is
//  mirrored in it), and round ponds in the hollows. The shape comes from the shader, so no edge of a polygon ever shows.
//  aMacro = (across, half width, along, fade) for tracks, (dx, −radius, dz, fade) for ponds.
// ============================================================
import * as THREE from 'three';
import { GU } from './dam-ground.js';
import { WU } from './dam-water.js';
import { groundY } from './dam-terrain.js';
import { mulberry32 } from '../noise.js';

export function rutMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tNz = GU.tNz; sh.uniforms.uWet = GU.uWet; sh.uniforms.uTime = WU.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMacro; varying vec4 vRd; varying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRd = aMacro; vWp = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vRd; varying vec3 vWp; uniform sampler2D tNz; uniform float uWet, uTime; float rW = 0.0, rG = 0.0; vec2 rS = vec2(0.0);')
      .replace('#include <map_fragment>', `
        { vec2 p = vWp.xz; vec4 a = texture2D(tNz, p / 9.0), b = texture2D(tNz, p / 2.7 + 0.3), c = texture2D(tNz, p / 0.55 + 0.6); float al, deep; bool pond = vRd.y < 0.0;
          if (pond) { float d = length(vRd.xz) / -vRd.y + (a.z - 0.5) * 0.75 + (b.y - 0.5) * 0.42 + (c.y - 0.5) * 0.07; deep = smoothstep(0.72, 0.5, d); al = smoothstep(0.98, 0.66, d) * 0.9; rW = smoothstep(0.63 + 0.08 * uWet, 0.6 + 0.08 * uWet, d); }
          else { float v = vRd.x + (b.y - 0.5) * 0.12 + (a.y - 0.5) * 0.2, t = abs(v); deep = smoothstep(0.25, 0.12, t); float rim = smoothstep(0.13, 0.02, abs(t - 0.3)) * smoothstep(0.35, 0.6, b.z + 0.1), lvl = a.x * 0.62 + b.x * 0.38; al = max(deep * (0.62 + 0.38 * smoothstep(0.4, 0.55, lvl)), rim * 0.62) * vRd.w;
            rS.x = (smoothstep(0.02, 0.14, t) - smoothstep(0.2, 0.33, t) * 1.3) * sign(v) * 0.5; rW = smoothstep(0.545 - 0.16 * uWet, 0.57 - 0.16 * uWet, lvl + deep * 0.05) * smoothstep(0.17, 0.12, t); rG = (step(0.5, fract(vRd.z * 7.0 + t * 3.2)) - 0.5) * deep * smoothstep(0.42, 0.56, b.w); }
          vec3 mud = mix(vec3(0.085, 0.07, 0.052), vec3(0.17, 0.15, 0.12), clamp(c.w * 0.7 + b.y * 0.5 - 0.1, 0.0, 1.0)); mud *= mix(1.0, 0.66, deep * 0.7) * (1.0 + rG * 0.16) * mix(1.0, 0.55, uWet); mud = mix(mud, vec3(0.03, 0.026, 0.019), rW * 0.8);
          diffuseColor = vec4(mud, clamp(max(al * smoothstep(0.28, 0.5, al + c.y * 0.35 + rW), rW), 0.0, 1.0) * 0.97); if (diffuseColor.a < 0.02) discard; }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec4 c = texture2D(tNz, vWp.xz / 0.55 + 0.6), e = texture2D(tNz, vWp.xz / 0.23); vec3 g = vec3((c.x - 0.5) * 0.5 + (e.y - 0.5) * 0.4, 1.0, (c.z - 0.5) * 0.5 + (e.w - 0.5) * 0.4 + rG * 0.3); g.xz *= 1.0 - rW; normal = normalize((viewMatrix * vec4(normalize(g + vec3(rS.x * 0.7, 0.0, 0.0)), 0.0)).xyz); }')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(0.92, 0.5, uWet), 0.05, rW);')
      .replace('#include <opaque_fragment>', `if (rW > 0.01) { vec3 V = normalize(vWp - cameraPosition); vec2 w = (texture2D(tNz, vWp.xz * 0.7 + uTime * vec2(0.03, 0.02)).zw - 0.5) * mix(0.01, 0.05, uWet); vec3 N = normalize(vec3(w.x, 1.0, w.y)), R = reflect(V, N); R.y = abs(R.y); float F = 0.03 + 0.97 * pow(1.0 - clamp(-dot(V, N), 0.0, 1.0), 4.4);
          float n = texture2D(tNz, normalize(R.xz + 1e-4) * 0.3).z, th = 0.12 + 0.22 * n; vec3 sky = airC(R), low = vec3(0.6, 0.72, 0.5) * dot(airC(vec3(0.0, 1.0, 0.0)), vec3(0.333)) * 0.2; outgoingLight = mix(outgoingLight, mix(low, sky, smoothstep(th - 0.05, th + 0.05, R.y)) * 1.5, F * rW); }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'dm_rut'; return m;
}

/** tracks: [[x, z], …] = middle line of a vehicle, two ruts 1.5 m apart. */
export function buildRuts(K) {
  const B = K.b('rut'), R = mulberry32(912), q = (a, b, c, d, ma, mb, mc, md) => B.quad(a, b, c, d, [1, 1, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], [ma, mb, mc, md]);
  const track = (pts, gauge = 0.75, wob = 0.12) => {
    // the line through the points, rounded, a point every 0.6 m
    const L = []; for (let i = 1; i < pts.length; i++) { const p0 = pts[Math.max(0, i - 2)], p1 = pts[i - 1], p2 = pts[i], p3 = pts[Math.min(pts.length - 1, i + 1)], n = Math.max(2, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 0.6)); for (let k = 0; k < n; k++) { const t = k / n, f = (j) => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t * t * t); L.push([f(0), f(1)]); } } L.push(pts[pts.length - 1]);
    for (const s of [-1, 1]) { let al = R() * 9, prev = null; const ph = R() * 9; L.forEach((p, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, o = s * gauge + Math.sin(i * 0.31 + ph) * wob, e = Math.min(1, i / 5, (L.length - 1 - i) / 5), W = 0.5, P = (v) => { const x = p[0] + nx * (o + v), z = p[1] + nz * (o + v); return [x, groundY(x, z) + 0.022, z]; }; if (i) al += Math.hypot(p[0] - L[i - 1][0], p[1] - L[i - 1][1]); const c = { l: P(-W), r: P(W), ml: [-W, W, al, e], mr: [W, W, al, e] }; if (prev) { if ((prev.r[0] - prev.l[0]) * (c.l[2] - prev.l[2]) - (prev.r[2] - prev.l[2]) * (c.l[0] - prev.l[0]) < 0) q(prev.l, prev.r, c.r, c.l, prev.ml, prev.mr, c.mr, c.ml); else q(prev.r, prev.l, c.l, c.r, prev.mr, prev.ml, c.ml, c.mr); } prev = c; }); }
  };
  const pond = (x, z, r) => { const n = 2; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const f = (a, b) => { const px = x + (a / n * 2 - 1) * r * 1.35, pz = z + (b / n * 2 - 1) * r * 1.35; return [[px, groundY(px, pz) + 0.02, pz], [px - x, -r, pz - z, 1]]; }, [A, a] = f(i, j + 1), [C, c] = f(i + 1, j + 1), [D, d] = f(i + 1, j), [E, e] = f(i, j); q(A, C, D, E, a, c, d, e); } };
  // materials yard: from the gate to the excavator, to the containers, round the heaps
  track([[-34.6, -45.4], [-38.5, -45.5], [-41.6, -44.2], [-43.2, -40.6], [-43.4, -38.2], [-44.6, -35.2], [-45.6, -31.6]]); track([[-37.6, -45.0], [-40.4, -45.8], [-42.4, -48.6], [-42.9, -53.4], [-42.2, -58.6], [-42.6, -63.8], [-44.6, -67.4]], 0.78); track([[-39, -46.4], [-42.6, -46.0], [-46.4, -45.4], [-49.4, -43.6], [-51.2, -41.8]], 0.7, 0.2); track([[-35.6, -41], [-34.4, -45], [-33.2, -50.4], [-31.4, -57], [-31, -64]], 0.8);
  for (const [x, z, r] of [[-40.6, -47.9, 1.5], [-44.6, -42.6, 1.1], [-41.8, -56.8, 1.7], [-34.2, -52.6, 1.9], [-39.4, -61.4, 1.0], [-46.6, -45.8, 0.9], [-32.2, -44.6, 1.3], [-30.6, -60.8, 1.2], [-37.9, -39.6, 1.1], [-45.8, -63.2, 1.4]]) pond(x, z, r);
  // foot of the dam, switchyard, in front of the station
  track([[-29, -13], [-31.5, -8], [-34.6, -3], [-36, 3]], 0.76); track([[24.4, -99], [30, -98.6], [40, -99.2], [49, -98.4], [54.6, -98]], 0.8); for (const [x, z, r] of [[-33.8, -5.6, 1.5], [-27.6, -10.8, 1.1], [35.4, -98.4, 1.4], [46.2, -99.6, 1.1], [18.4, -62.2, 1.2], [20.6, -53.2, 1.5]]) pond(x, z, r);
}
