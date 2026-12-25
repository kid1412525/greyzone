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
/** One water line for everything in a room, whatever it is made of: how far the silt reaches up at p (metres along, metres up) and what it looks like. Greyer and paler than wet earth: fine clay that dried on. */
const SILT = `
  float siltEdge(vec2 p, float d, float v) { vec4 a = texture2D(tNz, p / vec2(2.3, 17.0) + 0.31), b = texture2D(tNz, p / vec2(0.61, 5.0) + 0.17), c = texture2D(tNz, p / 0.74 + 0.23); float w = d + (c.z - 0.5) * 0.02, reach = 0.025 + 0.3 * a.y * a.y * (1.0 - v); return 1.0 - smoothstep(reach * 0.05, reach, w + (b.y - 0.5) * 0.1); }
  vec3 siltCol(vec2 p, float d) { vec4 a = texture2D(tNz, p / vec2(4.7, 3.9) + 0.53), b = texture2D(tNz, p / vec2(0.9, 4.0) + 0.71), c = texture2D(tNz, p / 0.41 + 0.13); float w = d + (a.y - 0.5) * 0.05; vec3 m = mix(vec3(0.088, 0.079, 0.061), vec3(0.158, 0.145, 0.116), smoothstep(0.28, 0.74, a.x * 0.45 + b.z * 0.3 + c.x * 0.25)) * mix(1.0, 0.72, smoothstep(-0.1, -1.6, d));
    float r = exp(-abs(w + 0.035) * 90.0) + 0.7 * exp(-abs(w + 0.2) * 130.0) + 0.8 * exp(-abs(w + 0.36) * 100.0) + 0.5 * exp(-abs(w + 0.71) * 120.0); return mix(m, vec3(0.25, 0.225, 0.17), min(r, 1.0) * 0.62 * smoothstep(0.24, 0.5, a.w * 0.5 + c.y * 0.5)); }`;
/** Needs `uniform sampler2D tNz` (isotropic noise: 4, 8, 15, 30 cells per tile). Leaves the relief in sHgt (m) and the wetness in sWet. */
export const STORY = `
  float sHgt = 0.0, sWet = 0.0, sTone = -1.0;      // sTone >= 0: walls poured one after the other share the slow changes of tone (no step of brightness at their joints)
  float sh1(float v) { return fract(sin(v * 12.9898) * 43758.5453); }
  float sh2(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 43.7); }
  ${LINE}
  // a groove of half width w at distance q: never thinner than a pixel, paler instead
  float grv(float q, float w, float fw) { return (1.0 - smoothstep(w * 0.4, w + fw, q)) * min(1.0, 2.2 * w / (w + fw)); }
  ${SILT}
  // what ran down from a joint: at most one trail in a strip of width cw, from rows P metres apart (one of them at height o). It starts sharp and as wide as it gets, then thins out and wanders a little
  float trail(vec2 p, float s, float cw, float P, float o, float wb) {
    float x = p.x / cw, id = floor(x), y = (p.y - o) / P, r = ceil(y), h = sh2(vec2(id * 1.7 + s * 5.3, r * 3.1 + s * 2.9 + cw * 11.0)), a = fract(h * 17.31), b = fract(h * 43.77), d = (r - y) * P, k = d / (P * (0.22 + 0.78 * a * a));
    float q = abs((x - id - 0.3 - 0.4 * b) * cw + (textureLod(tNz, vec2(p.y / 1.3 + a * 9.0, b * 7.0), 0.0).y - 0.5) * wb * min(1.0, d * 3.0)), w = cw * mix(0.2, 0.05, sqrt(min(k, 1.0))) * (0.6 + 0.8 * a);
    return step(h, 0.42) * smoothstep(w, w * 0.2, q) * smoothstep(0.0, 0.012, d) * (1.0 - smoothstep(0.3, 1.0, k)); }
  // c: colour so far, p: metres along and up the wall, d: height above the old water line (< -50: never flooded), s: seed of this wall, v: 0 wall … 1 soffit, k: strength
  vec3 story(vec3 c, vec2 p, float d, float s, float v, float k) {
    vec2 f2 = fwidth(p); float fw = max(f2.x, f2.y), mm = 1.0 - smoothstep(0.0025, 0.01, fw), cm = 1.0 - smoothstep(0.014, 0.07, fw), side = 1.0 - v; vec3 c0 = c;
    float ts = sTone < 0.0 ? s : sTone; vec4 B = texture2D(tNz, p / vec2(37.0, 23.0) + ts * 0.29), L = texture2D(tNz, p / vec2(13.7, 10.1) + ts * 0.37), M = texture2D(tNz, p / vec2(3.1, 2.7) + ts * 0.61), S = texture2D(tNz, p / 0.74 + s * 0.23), D = texture2D(tNz, p / 0.23);
    // (two samples, blended: one sample with a sliding scale smears along a vault)
    vec4 V = texture2D(tNz, vec2(p.x / 2.3, p.y / 17.0) + s * 0.83), W = texture2D(tNz, vec2(p.x / 0.61, p.y / 5.0) + s * 0.41); if (v > 0.01) { V = mix(V, L.wzyx, v); W = mix(W, M.zwxy, v); }
    sHgt = (S.w * 0.6 + D.z * 0.4 - 0.5) * 0.0005 * mm; sWet = 0.0;
    // what one sees first: wide, slow changes from pale to dark over several metres; then each sheet of the shuttering with a tone of its own
    float big = B.x * 0.42 + L.y * 0.38 + M.y * 0.2; c *= mix(0.72, 1.24, smoothstep(0.3, 0.72, big)); c *= mix(vec3(1.05, 1.0, 0.91), vec3(0.95, 1.0, 1.04), smoothstep(0.36, 0.66, L.w * 0.6 + B.z * 0.4)); c *= 0.94 + 0.12 * S.x;
    vec2 cell = vec2(1.8, 0.9), q = p / cell; q.x += 0.5 * mod(floor(q.y), 2.0) * step(0.4, sh1(s + 2.0)); vec2 id = floor(q), e = (0.5 - abs(fract(q) - 0.5)) * cell; float t = sh2(id + s * 17.0), u = sh2(id.yx * 3.1 + s * 5.0); c *= 0.93 + 0.14 * t;
    float worn = smoothstep(0.32, 0.6, M.z * 0.6 + S.y * 0.4), jn = max(grv(e.x, 0.0022, f2.x) * step(0.35, t), grv(e.y, 0.0022, f2.y) * step(0.3, u)) * cm * worn; c *= 1.0 - 0.34 * jn; sHgt -= jn * 0.0018; sHgt += (t - 0.5) * 0.0012;
    // holes of the form ties: nearly all were filled (a disc a little paler), a few stand open and let rust out
    vec2 tq0 = p / vec2(0.9, 0.9) + vec2(0.5, 0.18), ti = floor(tq0), tq = (tq0 - ti - 0.5) * 0.9; float tr = length(tq), th = sh2(ti + s * 3.0), disc = (1.0 - smoothstep(0.013, 0.015 + fw, tr)) * cm, open_ = step(th, 0.07), rst = step(th, 0.16) * side;
    c *= 1.0 - disc * (open_ > 0.5 ? 0.82 : th < 0.6 ? 0.0 : -0.16); sHgt -= disc * open_ * 0.012;
    { float dn = -tq.y, wd = 0.007 + dn * 0.05, rr = rst * smoothstep(wd, wd * 0.2, abs(tq.x + (S.y - 0.5) * 0.05 * dn)) * smoothstep(0.0, 0.02, dn) * smoothstep(0.45, 0.05, dn); c = mix(c, c * vec3(0.72, 0.42, 0.22), rr * 0.75 * k); }
    // the joint between two pours is never quite straight; here and there along it a nest of stones that got no mortar, and lime that ran out of it
    float ly = p.y - 0.62 + (M.z - 0.5) * 0.05 + (S.y - 0.5) * 0.014, li = floor(ly / 1.5 + 0.5), lq = abs(ly - li * 1.5), lj = grv(lq, 0.0032, fw) * cm * side * (0.35 + 0.65 * worn); c *= 1.0 - 0.45 * lj; sHgt -= 0.004 * lj;
    vec4 J = texture2D(tNz, vec2(p.x / 3.3, li * 0.31 + s * 0.7)); float hc = 0.7 * smoothstep(0.79, 0.87, J.z) * smoothstep(0.13, 0.03, lq + (S.z - 0.5) * 0.16) * side, stn = smoothstep(0.34, 0.58, D.y * 0.7 + D.z * 0.3); c *= 1.0 - hc * (1.0 - stn) * 0.5 * k; c = mix(c, c * vec3(1.12, 1.06, 0.95), hc * stn); sHgt += hc * (stn - 1.0) * 0.005 * cm;
    float below = li * 1.5 - ly; below = below < 0.0 ? below + 1.5 : below; vec4 J2 = texture2D(tNz, vec2(p.x / 1.7, (li + (li * 1.5 - ly < 0.0 ? 1.0 : 0.0)) * 0.27 + s * 0.13)), T2 = texture2D(tNz, vec2(p.x / 0.31, p.y / 3.7) + s * 0.19);
    float ll = 0.12 + 1.1 * J2.y * J2.y, tear = smoothstep(0.6, 0.74, J2.x) * smoothstep(0.44, 0.7, T2.y * 0.6 + T2.w * 0.4 + 0.12 * (1.0 - below / ll)) * smoothstep(ll, ll * 0.15, below) * side;
    // pits of trapped air: in clusters, most of the wall has none
    float pit = smoothstep(0.86, 0.92, D.w) * smoothstep(0.66, 0.78, L.z * 0.55 + M.w * 0.45) * mm; c *= 1.0 - 0.32 * pit; sHgt -= pit * 0.001;
    // few cracks, now a hair, now open, damp on both sides
    float cq = abs(L.x + (M.x - 0.5) * 0.3 + (S.x - 0.5) * 0.05 - 0.5), cw = fwidth(cq) + 1e-4, seen = smoothstep(0.66, 0.76, L.z * 0.7 + B.y * 0.3), wide = 0.25 + 0.75 * smoothstep(0.4, 0.75, S.z * 0.5 + M.y * 0.5), cr = (1.0 - smoothstep(cw * 0.1 * wide, cw * wide, cq)) * seen * smoothstep(0.36, 0.56, S.w * 0.6 + M.z * 0.4) * min(1.0, 0.004 * wide / fw); c *= 1.0 - 0.5 * cr; sHgt -= 0.0009 * cr * mm; c *= 1.0 - 0.12 * seen * smoothstep(0.03, 0.0, cq);
    float cl = (1.0 - smoothstep(0.002, 0.028, cq + (S.z - 0.5) * 0.02)) * seen * smoothstep(0.6, 0.72, M.w);
    // what runs down: broad wet stains and thin dark threads
    float run = smoothstep(0.5, 0.86, V.z * 0.62 + V.w * 0.38 + (W.y - 0.5) * 0.2), gr = 0.72 + 0.28 * smoothstep(0.3, 0.7, S.w * 0.7 + D.z * 0.3), t1 = trail(p, s, 0.83, 3.0, 2.12, 0.16) * side, t2 = trail(p, s + 3.0, 0.29, 1.5, 0.62, 0.06) * side, rty = smoothstep(0.52, 0.6, M.x);
    c *= mix(vec3(1.0), vec3(0.5, 0.48, 0.42), run * mix(0.3, 0.45, v) * k); c *= mix(vec3(1.0), vec3(0.42, 0.4, 0.35), t1 * gr * 0.75 * k); c *= mix(vec3(1.0), mix(vec3(0.4, 0.385, 0.33), vec3(0.66, 0.41, 0.25), rty), t2 * gr * 0.8 * k); sWet = max(sWet, max(run * 0.4, t1 * 0.8));
    float lime = max(tear * (0.35 + 0.65 * S.z), cl * 0.5); c = mix(c, vec3(0.5, 0.49, 0.44), lime * 0.62 * k); sHgt += lime * 0.0018;
    // the old water line
    if (d > -50.0) {
      float up = siltEdge(p, d, v), hi = 0.7 + 1.9 * V.x + (W.z - 0.5) * 0.5, rs = 1.0 - smoothstep(0.0, hi, d); rs = rs * rs * (0.7 + 0.3 * smoothstep(0.3, 0.7, W.y * 0.55 + V.w * 0.45));
      c = mix(c, c * mix(vec3(0.84, 0.66, 0.47), vec3(0.5, 0.36, 0.23), smoothstep(0.25, 0.78, M.z * 0.5 + W.y * 0.5)), rs * (side + 0.4 * v));
      vec3 sc = siltCol(p, d); c = mix(c, sc * (1.0 - 0.3 * jn) * (1.0 - 0.4 * lj) * (1.0 - 0.4 * hc * (1.0 - stn)) * (1.0 - 0.4 * cr), up * 0.95);
      float bare = smoothstep(-0.35, -1.0, d) * smoothstep(0.46, 0.66, M.x * 0.6 + S.x * 0.4), peb = smoothstep(0.56, 0.68, D.y); c = mix(c, vec3(0.17, 0.14, 0.095) * (0.6 + 0.8 * D.w), bare * peb * 0.4); sHgt += bare * peb * 0.003 * cm; c = mix(c, vec3(0.42, 0.41, 0.36), tear * up * 0.45);
      sWet = max(sWet * (1.0 - up), up * (0.25 + 0.6 * smoothstep(0.42, 0.62, V.w * 0.5 + M.x * 0.5)));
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
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp, vWn; uniform sampler2D tNz; varying float vSk; float siltK = 0.0, siltR = 0.86; ${LINE} ${SILT}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float ol = vSk < 0.5 ? -99.0 : oldLine(vWp); if (ol > -50.0) { float d = vWp.y - ol; if (d < 0.9) { vec3 N = normalize(vWn); float tp = smoothstep(0.45, 0.8, abs(N.y)); vec3 cv = fwidth(N); vec2 t = cv.x + cv.y + cv.z > 1e-4 ? (abs(N.x) > abs(N.z) ? vec2(0.0, 1.0) : vec2(1.0, 0.0)) : normalize(vec2(N.z, -N.x) + 1e-4), p = vec2(dot(vWp.xz, abs(N.y) > 0.99 ? vec2(1.0, 0.0) : t), vWp.y); vec4 a = texture2D(tNz, vWp.xz * 0.8), b = texture2D(tNz, p * 0.8), e = texture2D(tNz, p * vec2(1.3, 0.16)); float n = mix(b.z, a.z, tp), m = mix(b.y * 0.6 + b.w * 0.4, a.y * 0.6 + a.w * 0.4, tp), g = mix(e.w, a.x, tp), up = max(smoothstep(0.04, -0.06, d + (n - 0.5) * 0.06), siltEdge(p, d, tp)), ru = smoothstep(0.85, 0.0, d) * smoothstep(0.42, 0.72, n * 0.45 + g * 0.55) * (1.0 - up);
          siltK = up * min(1.0, 0.9 + 0.12 * m + 0.1 * max(N.y, 0.0)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.38, 0.2), ru * 0.8); vec2 pq = mix(p, vWp.xz, tp); vec4 c1 = texture2D(tNz, pq * 0.21 + 0.37), c4 = texture2D(tNz, pq * 3.7 + 0.11), c9 = texture2D(tNz, pq * 11.0), sr = texture2D(tNz, p * vec2(1.1, 0.06) + 0.21), s2 = texture2D(tNz, p * vec2(3.1, 0.11) + 0.63), c2 = texture2D(tNz, pq * 0.55 + 0.7);
          float run = (1.0 - tp) * ((sr.w - 0.5) * 0.3 + (s2.y - 0.5) * 0.12) * smoothstep(0.25, 0.75, c2.x), grain = (c4.w - 0.5) * 0.4 + (c9.z - 0.5) * 0.42, low = smoothstep(-0.15, -1.7, d), tone = 1.0 + (c1.w - 0.5) * 0.66 + (c2.w - 0.5) * 0.44 + (m - 0.5) * 0.22 + run + grain;
          vec3 mud = siltCol(mix(p, vWp.xz, tp), mix(d, -0.55, tp)) * clamp(mix(1.0, tone, 0.6), 0.5, 1.5) * (N.y > 0.0 ? 1.0 + 0.3 * N.y * N.y : 1.0 + 0.45 * N.y); mud = mix(mud, vec3(0.1, 0.062, 0.03), smoothstep(0.6, 0.8, s2.w * 0.35 + c2.y * 0.65) * 0.4 * (1.0 - tp));
          siltR = clamp(0.84 - 0.24 * low - (c1.w - 0.5) * 0.3 - grain * 0.25, 0.42, 0.95); diffuseColor.rgb = mix(diffuseColor.rgb, mud, siltK);  } } }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, siltR, siltK);');
  };
  mat.customProgramCacheKey = () => key.call(mat) + '+silt'; return mat;
}
