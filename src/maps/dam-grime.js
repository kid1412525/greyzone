// ============================================================
// GREYZONE — 灰沢ダム: what age and water did to the concrete.
//  One story told by every wall below ground: the pumps stopped, water stood in the lower gallery and on the turbine floor, then it drained away.
//  Below the old line the concrete is black with silt, rust has crept up above it, higher up it is still pale. On top of that everything the shuttering
//  and the pours left behind: sheet joints, tie holes, a lift joint with nests of bare stones, hair cracks, lime.
//  All of it is computed in metres from noise contours, each wall from its own seed: nothing repeats and it stays sharp at arm's length.
// ============================================================

/** Rooms that once stood under water, and the stilling basin: [x0, y0, z0, x1, y1, z1, world height of the line]. */
export const OLD_WATER = [[-38, 3.3, 25.4, 38, 8.2, 36.5, 4.94], [-21.5, 3.3, 12.02, -18.5, 6.9, 25.4, 4.94], [18.5, 3.3, 12.02, 21.5, 6.9, 25.4, 4.94], [24, -5.2, -78, 56, -0.2, -52, -3.22], [-15.4, -3, -18, 15.4, 2.6, 10.8, 1.05]];

const F = (v) => v.toFixed(3), LINE = `float oldLine(vec3 P) { ${OLD_WATER.map((b) => `if (P.x > ${F(b[0])} && P.y > ${F(b[1])} && P.z > ${F(b[2])} && P.x < ${F(b[3])} && P.y < ${F(b[4])} && P.z < ${F(b[5])}) return ${F(b[6])};`).join(' ')} return -99.0; }`;
/** Needs `uniform sampler2D tNz` (isotropic noise: 4, 8, 15, 30 cells per tile). Leaves the relief in sHgt (m) and the wetness in sWet. */
export const STORY = `
  float sHgt = 0.0, sWet = 0.0;
  float sh1(float v) { return fract(sin(v * 12.9898) * 43758.5453); }
  float sh2(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 43.7); }
  ${LINE}
  // a groove of half width w at distance q: never thinner than a pixel, paler instead
  float grv(float q, float w, float fw) { return (1.0 - smoothstep(w * 0.4, w + fw, q)) * min(1.0, 2.2 * w / (w + fw)); }
  // c: colour so far, p: metres along and up the wall, d: height above the old water line (< -50: never flooded), s: seed of this wall, v: 0 wall … 1 soffit, k: strength
  vec3 story(vec3 c, vec2 p, float d, float s, float v, float k) {
    vec2 f2 = fwidth(p); float fw = max(f2.x, f2.y), mm = 1.0 - smoothstep(0.0025, 0.01, fw), cm = 1.0 - smoothstep(0.014, 0.07, fw), side = 1.0 - v; vec3 c0 = c;
    vec4 L = texture2D(tNz, p / vec2(13.7, 10.1) + s * 0.37), M = texture2D(tNz, p / vec2(3.1, 2.7) + s * 0.61), S = texture2D(tNz, p / 0.74 + s * 0.23), D = texture2D(tNz, p / 0.23);
    vec4 V = texture2D(tNz, vec2(p.x / 2.3, p.y / mix(17.0, 2.6, v)) + s * 0.83), W = texture2D(tNz, vec2(p.x / 0.61, p.y / mix(5.0, 0.8, v)) + s * 0.41);
    sHgt = (S.w * 0.6 + D.z * 0.4 - 0.5) * 0.0005 * mm; sWet = 0.0;
    // shuttering: sheets of 1.8 × 0.9 m, each with its own tone, and the holes of the ties
    vec2 cell = vec2(1.8, 0.9), q = p / cell; q.x += 0.5 * mod(floor(q.y), 2.0) * step(0.4, sh1(s + 2.0)); vec2 id = floor(q), e = (0.5 - abs(fract(q) - 0.5)) * cell; float t = sh2(id + s * 17.0), u = sh2(id.yx * 3.1 + s * 5.0);
    c *= (0.88 + 0.24 * t) * (0.72 + 0.56 * (L.y * 0.45 + M.y * 0.35 + S.x * 0.2)); c *= mix(vec3(1.0), vec3(1.04, 1.0, 0.92), smoothstep(0.4, 0.7, M.w));
    float jn = max(grv(e.x, 0.003, f2.x) * step(0.22, t), grv(e.y, 0.003, f2.y) * step(0.3, u)) * cm; c *= 1.0 - 0.5 * jn; sHgt -= jn * 0.0022;
    vec2 tp = p / vec2(0.6, 0.45), ti = floor(tp), tq = (fract(tp) - 0.5) * vec2(0.6, 0.45); float tr = length(tq), th = sh2(ti + s * 3.0), tie = (1.0 - smoothstep(0.012, 0.014 + fw, tr)) * cm; c *= 1.0 - tie * (th < 0.3 ? 0.8 : th < 0.86 ? 0.3 : -0.35); sHgt -= tie * (th < 0.3 ? 0.012 : 0.002);
    // the joint between two pours is never quite straight; along it nests of stones that got no mortar
    float ly = p.y - 0.62 + (M.z - 0.5) * 0.05 + (S.y - 0.5) * 0.014, li = floor(ly / 1.5 + 0.5), lq = abs(ly - li * 1.5), lj = grv(lq, 0.004, fw) * cm * side; c *= 1.0 - 0.6 * lj; sHgt -= 0.005 * lj;
    float hc = 0.72 * smoothstep(0.65, 0.76, texture2D(tNz, vec2(p.x / 3.3, li * 0.31 + s * 0.7)).z) * smoothstep(0.15, 0.03, lq + (S.z - 0.5) * 0.16) * side, stn = smoothstep(0.34, 0.58, D.y * 0.7 + D.z * 0.3); c *= 1.0 - hc * (1.0 - stn) * 0.74 * k; c = mix(c, c * vec3(1.15, 1.08, 0.94), hc * stn); sHgt += hc * (stn - 1.0) * 0.009 * cm;
    // pits of trapped air
    float pit = smoothstep(0.8, 0.88, D.w) * smoothstep(0.46, 0.62, S.z * 0.5 + M.w * 0.5) * mm; c *= 1.0 - 0.38 * pit; sHgt -= pit * 0.0011;
    // hair cracks: a contour of slow noise; here and there lime came out of them
    float cq = abs(L.x + (M.x - 0.5) * 0.36 + (S.x - 0.5) * 0.06 - 0.5), cw = fwidth(cq) + 1e-4, seen = smoothstep(0.5, 0.6, L.z), cr = (1.0 - smoothstep(cw * 0.3, cw * 1.2, cq)) * seen * min(1.0, 0.007 / fw); c *= 1.0 - 0.78 * cr; sHgt -= 0.004 * cr * mm;
    float cl = (1.0 - smoothstep(0.002, 0.034, cq + (S.z - 0.5) * 0.02)) * seen * smoothstep(0.52, 0.66, L.w);
    // what runs down: broad wet stains, thin dark threads, short white tears of lime
    float run = smoothstep(0.52, 0.82, V.z * 0.62 + V.w * 0.38 + (W.y - 0.5) * 0.22), thr = smoothstep(0.63, 0.8, W.w * 0.6 + W.z * 0.4) * smoothstep(0.4, 0.62, V.y) * side; run = mix(run, 0.72 * smoothstep(0.4, 0.92, M.x * 0.3 + L.w * 0.42 + S.x * 0.14 + W.y * 0.14), v); c *= mix(vec3(1.0), vec3(0.42, 0.41, 0.35), min(1.0, run * 0.62 + thr * 0.4) * k); sWet = max(sWet, run * 0.5);
    vec2 g = vec2(p.x / 0.83, p.y / 1.31), gi = floor(g); float r1 = sh2(gi + s * 7.0), r2 = sh2(gi.yx * 1.7 + s * 2.0 + 5.0); vec2 gp = (g - gi) * vec2(0.83, 1.31); float gl = 0.1 + 0.6 * fract(r1 * 9.7), dx = abs(gp.x - 0.1 - 0.62 * r1 - (W.x - 0.5) * 0.05), dy = 0.72 + 0.56 * fract(r2 * 3.7) - gp.y;
    float tear = step(0.64, fract(r2 * 7.3)) * smoothstep(0.017, 0.004, dx + max(dy - gl * 0.5, 0.0) * 0.02) * smoothstep(0.0, 0.03, dy) * smoothstep(gl, gl * 0.35, dy) * side; float lime = max(tear * (0.45 + 0.55 * S.z), cl * 0.6); c = mix(c, vec3(0.55, 0.54, 0.48), lime * 0.72 * k); sHgt += lime * 0.0022;
    // the old water line
    if (d > -50.0) {
      float w = d + (M.y - 0.5) * 0.06 + (S.z - 0.5) * 0.02, reach = 0.05 + 1.05 * V.y * V.y, up = 1.0 - smoothstep(reach * 0.05, reach, w + (W.y - 0.5) * 0.16), hi = 0.55 + 1.25 * V.x + (W.z - 0.5) * 0.5, rs = 1.0 - smoothstep(hi * 0.05, hi, w); rs *= 0.62 + 0.38 * smoothstep(0.3, 0.7, W.y * 0.55 + V.w * 0.45);
      c = mix(c, c * mix(vec3(0.76, 0.6, 0.43), vec3(0.44, 0.31, 0.2), smoothstep(0.25, 0.78, M.z * 0.5 + W.y * 0.5)), rs * (side + 0.4 * v));
      float dry = smoothstep(0.36, 0.86, M.w * 0.4 + S.y * 0.25 + V.z * 0.35); vec3 dk = c0 * mix(vec3(0.125, 0.115, 0.092), vec3(0.27, 0.255, 0.2), dry * dry); c = mix(c, dk * (1.0 - 0.5 * jn) * (1.0 - 0.55 * lj) * (1.0 - 0.6 * hc * (1.0 - stn)) * (1.0 - 0.5 * cr), up * 0.97);
      // a rim of silt wherever the falling water paused
      float rim = 0.0; rim += grv(abs(w + 0.03), 0.007, fw); rim += grv(abs(w + 0.17), 0.004, fw) * 0.7; rim += grv(abs(w + 0.29), 0.006, fw) * 0.8; rim += grv(abs(w + 0.52), 0.005, fw) * 0.6; c = mix(c, vec3(0.2, 0.175, 0.125), min(rim, 1.0) * 0.55 * smoothstep(0.35, 0.6, V.w * 0.5 + S.y * 0.5) * side);
      // lower down the skin is gone: stones show
      float bare = smoothstep(-0.25, -0.8, w) * smoothstep(0.42, 0.62, M.x * 0.6 + S.x * 0.4), peb = smoothstep(0.58, 0.66, D.y); c = mix(c, vec3(0.19, 0.125, 0.06) * (0.6 + 0.8 * D.w), bare * peb * 0.62); sHgt += bare * peb * 0.0035 * cm; c = mix(c, vec3(0.5, 0.49, 0.43), tear * up * 0.6);
      sWet = max(sWet * (1.0 - up), up * (0.25 + 0.75 * smoothstep(0.42, 0.62, V.w * 0.5 + M.x * 0.5) * (1.0 - dry * 0.6)));
    }
    return mix(c0, c, k);
  }
  // the relief of sHgt as a normal
  vec3 emboss(vec3 n, vec3 P, float h, float fd) { vec3 sx = dFdx(P), sy = dFdy(P), r1 = cross(sy, n), r2 = cross(n, sx); float dt = dot(sx, r1) * fd; return normalize(abs(dt) * n - sign(dt) * (dFdx(h) * r1 + dFdy(h) * r2)); }
  // where on its wall is P (metres along, metres up), for flat walls in any direction
  bool curved(vec3 N) { vec3 q = fwidth(N); return q.x + q.y + q.z > 1e-4; }
  vec2 onWall(vec3 P, vec3 N) { bool r = curved(N); if (abs(N.y) > 0.72) return P.xz; if (r) return vec2(abs(N.x) > abs(N.z) ? P.z : P.x + 3.3, P.y); vec2 t = normalize(vec2(N.z, -N.x) + 1e-5); return vec2(dot(P.xz, t), P.y); }
  float wallSeed(vec3 P, vec3 N) { if (curved(N)) return 2.7; return sh1(floor(dot(P, N) * 1.37 + 0.317) + floor(N.x * 3.0 + 0.5) * 3.1 + floor(N.z * 3.0 + 0.5) * 7.7) * 9.0; }
`;
export const EMBOSS = 'normal = emboss(normal, -vViewPosition, sHgt * 1.25, faceDirection);';

/** Steel, paint and plaster that stood in the water: a coat of silt up to the old line, rust above it. Wraps whatever patch the material has. Needs GU and VWP from the caller. */
export function patchSilt(mat, tNz, VWP) {
  const f = mat.onBeforeCompile, key = Object.prototype.hasOwnProperty.call(mat, 'customProgramCacheKey') ? mat.customProgramCacheKey : () => 'std';
  mat.onBeforeCompile = (sh, r) => {
    f.call(mat, sh, r); VWP(sh); sh.uniforms.tNz = tNz; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSk = 1.0 - step(0.001, dot(abs(modelMatrix[3].xyz), vec3(1.0)));');      // built into the map (what was put there later is clean)
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp, vWn; uniform sampler2D tNz; varying float vSk; float siltK = 0.0, siltR = 0.86; ${LINE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float ol = vSk < 0.5 ? -99.0 : oldLine(vWp); if (ol > -50.0) { float d = vWp.y - ol; if (d < 0.9) { vec3 N = normalize(vWn); float tp = smoothstep(0.45, 0.8, abs(N.y)); vec3 cv = fwidth(N); vec2 t = cv.x + cv.y + cv.z > 1e-4 ? (abs(N.x) > abs(N.z) ? vec2(0.0, 1.0) : vec2(1.0, 0.0)) : normalize(vec2(N.z, -N.x) + 1e-4), p = vec2(dot(vWp.xz, abs(N.y) > 0.99 ? vec2(1.0, 0.0) : t), vWp.y); vec4 a = texture2D(tNz, vWp.xz * 0.8), b = texture2D(tNz, p * 0.8), e = texture2D(tNz, p * vec2(1.3, 0.16)); float n = mix(b.z, a.z, tp), m = mix(b.y * 0.6 + b.w * 0.4, a.y * 0.6 + a.w * 0.4, tp), g = mix(e.w, a.x, tp), up = smoothstep(0.04, -0.06, d + (n - 0.5) * 0.12), ru = smoothstep(0.85, 0.0, d) * smoothstep(0.42, 0.72, n * 0.45 + g * 0.55) * (1.0 - up);
          siltK = up * min(1.0, 0.9 + 0.12 * m + 0.1 * max(N.y, 0.0)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.38, 0.2), ru * 0.8); vec2 pq = mix(p, vWp.xz, tp); vec4 c1 = texture2D(tNz, pq * 0.21 + 0.37), c4 = texture2D(tNz, pq * 3.7 + 0.11), c9 = texture2D(tNz, pq * 11.0), sr = texture2D(tNz, p * vec2(1.1, 0.06) + 0.21), s2 = texture2D(tNz, p * vec2(3.1, 0.11) + 0.63), c2 = texture2D(tNz, pq * 0.55 + 0.7);
          float run = (1.0 - tp) * ((sr.w - 0.5) * 0.3 + (s2.y - 0.5) * 0.12) * smoothstep(0.25, 0.75, c2.x), grain = (c4.w - 0.5) * 0.4 + (c9.z - 0.5) * 0.42, low = smoothstep(-0.15, -1.7, d), tone = 1.0 + (c1.w - 0.5) * 0.66 + (c2.w - 0.5) * 0.44 + (m - 0.5) * 0.22 + run + grain;
          vec3 mud = mix(vec3(0.071, 0.061, 0.045), vec3(0.058, 0.053, 0.044), c1.y) * clamp(tone, 0.4, 1.7) * mix(1.06, 0.62, low) * (N.y > 0.0 ? 1.0 + 0.3 * N.y * N.y : 1.0 + 0.45 * N.y); mud = mix(mud, vec3(0.1, 0.062, 0.03), smoothstep(0.6, 0.8, s2.w * 0.35 + c2.y * 0.65) * 0.4 * (1.0 - tp));
          siltR = clamp(0.84 - 0.24 * low - (c1.w - 0.5) * 0.3 - grain * 0.25, 0.42, 0.95); diffuseColor.rgb = mix(diffuseColor.rgb, mud, siltK); float ln = (1.0 - smoothstep(0.004, 0.012, abs(d + 0.02 + (n - 0.5) * 0.05))) + (1.0 - smoothstep(0.003, 0.009, abs(d + 0.19 + (n - 0.5) * 0.05))) * 0.6; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.17, 0.12), min(ln, 1.0) * 0.5 * smoothstep(0.35, 0.6, m)); } } }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, siltR, siltK);');
  };
  mat.customProgramCacheKey = () => key.call(mat) + '+silt'; return mat;
}
