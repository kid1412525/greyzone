// ============================================================
// GREYZONE — dirt with a history, for walls, floors and everything that once stood in water (all maps).
// GLSL only: a map puts these functions into its material shaders (space-mat.js patchLit is the example).
//   tG           the shared noise picture (wet.js wetNoise)
//   vec4 F       x floor height · y height of the flood line above it (0 = never flooded) · z soot and dust 0…1 · w leaks from above 0…1
//   grShuffle    picks another form (or turns another way) for every cell of a scanned tile, so that no picture repeats
//   grWall       broad and medium tone, every form a little different, veils, runs of water, lime, rust
//   grWear       painted and bare metal: tone, streaks, dust on top, chips down to rust
//   grFlood      what a flood leaves: dark mud up to a ragged line, scum at the levels where it stood, damp creeping up above it
// ============================================================
export const GRIME_GLSL = `
float grHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33) * vec2(1.0, 1.7); return fract((p.x + p.y) * p.y * 7.31); }
/** xy: where to read the tile · z: mirrored (-1) · w: quarter turns. n = cells per tile; turn: whole tiles are turned instead (floors). */
vec4 grShuffle(vec2 uv, vec2 n, bool turn) {
  vec2 s = uv * n, c = floor(s), f = s - c; float h = grHash(c + 3.7), g = grHash(c.yx + 17.3), m = fract(h * 13.7 + g * 5.1) > 0.5 ? -1.0 : 1.0, q = 0.0; if (m < 0.0) f.x = 1.0 - f.x;
  if (turn) { q = floor(g * 3.999); f -= 0.5; if (q > 2.5) f = vec2(f.y, -f.x); else if (q > 1.5) f = -f; else if (q > 0.5) f = vec2(-f.y, f.x); f += 0.5; return vec4(f, m, q); }
  return vec4((floor(vec2(h, g) * n * 0.9999) + f) / n, m, q);
}
/** The normal read from a shuffled place, back in the directions of the surface. */
vec3 grNormal(vec3 t, vec4 s) { vec2 v = t.xy; if (s.w > 2.5) v = vec2(-v.y, v.x); else if (s.w > 1.5) v = -v; else if (s.w > 0.5) v = vec2(v.y, -v.x); v.x *= s.z; return vec3(v, t.z); }
/** One run of water in some of the columns (cell metres wide): starts with a drop, thins out downwards. */
float grRun(sampler2D t, float a, float y, float cell, float seed, float dens) {
  float i = floor(a / cell), h = grHash(vec2(i, seed)), g = grHash(vec2(i + 7.7, seed * 1.3)); if (h > dens) return 0.0;
  float x = (fract(a / cell) - 0.5 - (g - 0.5) * 0.5) * cell, top = 0.9 + 4.4 * fract(h * 57.31), len = min(top, 0.35 + 2.1 * g * g), k = (top - y) / len; if (k < 0.0 || k > 1.0) return 0.0;
  x += (texture2D(t, vec2(y / 2.9, i * 0.131 + seed * 0.07)).r - 0.5) * 0.07; float w = (0.010 + 0.040 * fract(g * 31.7)) * (1.0 - 0.45 * k); return exp(-x * x / (w * w)) * smoothstep(0.0, 0.025, k) * (1.0 - k) * (0.55 + 0.45 * texture2D(t, vec2(a * 3.0, y * 0.9)).g);
}
void grWall(sampler2D t, vec3 p, vec3 n, vec4 F, float dist, inout vec3 c, inout float ro) {
  bool xw = abs(n.x) > abs(n.z); float a = xw ? p.z : p.x, y = mod(p.y - F.x, 6.0), side = 1.0 - smoothstep(0.55, 0.85, abs(n.y)); vec2 q = side > 0.5 ? vec2(a, p.y) : p.xz; float sd = side > 0.5 ? (xw ? 0.31 : 0.0) + floor(dot(p.xz, vec2(abs(n.x) > 0.5 ? 1.0 : 0.0, abs(n.z) > 0.5 ? 1.0 : 0.0)) / 1.7) * 0.173 : 0.7;
  vec4 A = texture2D(t, q / 9.7 + sd), B = texture2D(t, q.yx / 3.1 + 0.57 + sd); c *= (0.70 + 0.60 * A.r) * (0.80 + 0.40 * B.g);
  float h = grHash(floor(q / vec2(0.9, 1.8)) + sd * 10.0); c *= (0.92 + 0.16 * h) * mix(vec3(1.035, 1.0, 0.945), vec3(0.985, 1.0, 1.02), fract(h * 7.3));
  c *= mix(vec3(1.0), vec3(1.07, 0.985, 0.86), smoothstep(0.52, 0.80, texture2D(t, q / 6.1 + sd + 0.41).g) * 0.8);      // old, yellowed patches
  if (side > 0.02) {
    float s1 = texture2D(t, vec2(a / 1.9 + sd, p.y / 26.0)).g, s2 = texture2D(t, vec2(a / 0.53 + sd, p.y / 11.0 + 0.3)).r, v = smoothstep(0.46, 0.76, s1 * 0.62 + s2 * 0.38); c *= 1.0 - F.z * side * v * 0.46; ro = mix(ro, 0.92, v * 0.3);
    if (F.w > 0.0) { float dk = grRun(t, a, y, 0.71, 11.0 + sd, 0.46 * F.w) + 0.8 * grRun(t, a + 0.31, y, 0.43, 5.0 + sd, 0.26 * F.w), wh = grRun(t, a + 0.11, y, 0.97, 29.0 + sd, 0.30 * F.w), ru = grRun(t, a + 0.47, y, 1.63, 47.0 + sd, 0.42 * F.w);
      c *= 1.0 - min(0.62, 0.60 * dk) * side; c = mix(c, vec3(0.46, 0.45, 0.415), 0.62 * wh * side); c = mix(c, c * vec3(1.12, 0.62, 0.34), min(1.0, 1.25 * ru) * side); }
  } else if (F.w > 0.0) { float r = texture2D(t, p.xz / 5.3 + 0.2).r + 0.25 * (texture2D(t, p.xz / 1.1).g - 0.5), e = smoothstep(0.62, 0.66, r); c *= mix(vec3(1.0), vec3(0.80, 0.70, 0.55), e * 0.75 * F.w) * (1.0 - 0.35 * F.w * smoothstep(0.024, 0.0, abs(r - 0.645))); }      // ceilings: the rings old leaks leave
  float nr = 1.0 - smoothstep(1.5, 5.0, dist); if (nr > 0.0) c *= 1.0 + nr * (texture2D(t, q / 0.17).g - 0.5) * 0.30 + nr * (texture2D(t, q / 0.061).r - 0.5) * 0.18;      // grain, close up
}
/** Painted and bare metal: uneven tone, streaks, dust on top, chips down to rust where it is dirty enough (F.z × k), most of them near the floor (F.x), rust running down from them. */
void grWear(sampler2D t, vec3 p, vec3 n, vec4 F, float k, float dist, inout vec3 c, inout float ro, inout float me) {
  float z = F.z * k; vec3 m = abs(n); bool flat_ = m.y > max(m.x, m.z); vec2 q = flat_ ? p.xz : m.x > m.z ? p.zy : p.xy;
  vec2 w = vec2(texture2D(t, q / 7.3 + 0.11).r, texture2D(t, q.yx / 6.1 + 0.47).r) - 0.5;      // bends what follows, so that no patch comes twice
  float A = texture2D(t, q / 2.7 + w * 0.7 + 0.13).r, B = texture2D(t, q.yx / 0.83 + w * 1.9 + 0.4).g, C = texture2D(t, q / 0.23 + w * 3.1 + 0.6).g, st = m.y < 0.6 ? texture2D(t, vec2(q.x / 0.37, q.y / 3.9)).r : 0.0, up = smoothstep(0.55, 0.9, n.y), nr = 1.0 - smoothstep(3.0, 14.0, dist);
  c *= 1.0 + z * ((A - 0.5) * 0.34 + (B - 0.5) * 0.24 + (C - 0.5) * 0.14 * nr); c *= 1.0 - z * 0.36 * smoothstep(0.50, 0.80, st);
  float pt = step(me, 0.5) * smoothstep(0.35, 0.8, z);
  if (pt > 0.0) { float low = flat_ ? 0.0 : exp(-max(0.0, mod(p.y - F.x, 6.0)) / 0.40), th = 0.700 - 0.075 * low, h = A * 0.34 + B * 0.38 + C * 0.28, ch = smoothstep(th, th + 0.010, h) * pt;
    if (!flat_ && nr > 0.0) { float u1 = texture2D(t, (q.yx + vec2(0.07, 0.0)) / 0.83 + w * 1.9 + 0.4).g, u2 = texture2D(t, (q.yx + vec2(0.19, 0.0)) / 0.83 + w * 1.9 + 0.4).g, l = texture2D(t, vec2(q.x / 0.11, q.y / 2.3)).g, r = max(smoothstep(th - 0.055, th + 0.03, A * 0.34 + u1 * 0.38 + 0.14), 0.6 * smoothstep(th - 0.055, th + 0.03, A * 0.34 + u2 * 0.38 + 0.14)) * smoothstep(0.42, 0.72, l); c = mix(c, c * vec3(0.86, 0.56, 0.34), 0.85 * r * nr * pt); }
    c *= 1.0 - 0.30 * pt * smoothstep(0.024, 0.0, abs(h - th + 0.006)); c = mix(c, mix(vec3(0.150, 0.068, 0.030), vec3(0.085, 0.045, 0.026), C), ch * 0.9); ro += ch * 0.3; }
  ro = clamp(ro + z * ((B - 0.5) * 0.34 + (C - 0.5) * 0.20 * nr + 0.05), 0.07, 1.0);
  float d = up * z * smoothstep(0.25, 0.65, A * 0.6 + B * 0.4); c = mix(c, vec3(0.195, 0.185, 0.165), 0.46 * d); ro = mix(ro, 0.95, 0.6 * d); me *= 1.0 - 0.55 * d;
}
void grFlood(sampler2D t, vec3 p, vec3 n, vec4 F, float conc, inout vec3 c, inout float ro, inout float me) {
  float y = p.y - F.x; if (F.y <= 0.0 || y > F.y + 1.9 || y < -0.4) return; float a = abs(n.x) > abs(n.z) ? p.z : p.x, up = smoothstep(0.5, 0.9, n.y);
  vec2 q = up > 0.5 ? p.xz : vec2(a, y); float w1 = texture2D(t, q / 5.9 + 0.31).r, w2 = texture2D(t, q / vec2(0.83, 1.3)).g, w3 = texture2D(t, q / vec2(0.31, 0.47) + 0.4).r, L = F.y + (texture2D(t, vec2(a / 7.0, 0.31)).r - 0.5) * 0.035, d = y - L, under = 1.0 - smoothstep(-0.010, 0.014 + 0.05 * w3 * w3, d);
  vec3 mud = vec3(0.070, 0.060, 0.047) * (0.7 + 0.8 * w3), silt = vec3(0.165, 0.148, 0.120) * (0.75 + 0.5 * w3);
  float k = under * (0.42 + 0.44 * smoothstep(0.35, 0.72, w2 * 0.6 + w3 * 0.4) + 0.14 * smoothstep(0.35, 0.0, y)); if (up > 0.5) k = under * 0.75 * smoothstep(0.38, 0.72, w1 * 0.5 + w2 * 0.35 + w3 * 0.15);
  c = mix(c, up > 0.5 ? mix(c * 0.8, silt, 0.55) : mix(c * 0.50, mud, 0.45), k); ro = mix(ro, mix(0.62, 0.90, up), under * 0.8); me *= 1.0 - 0.85 * k;
  if (up < 0.5) { float g = 0.35 + 0.9 * w3, s = smoothstep(0.013 * g + 0.004, 0.0, abs(d)) * 0.62 + smoothstep(0.006 + 0.030 * w1 * w3, 0.0, abs(y - L * 0.74 - (w1 - 0.5) * 0.05)) * 0.16 * smoothstep(0.46, 0.62, w2) + smoothstep(0.004 + 0.024 * w1 * w2, 0.0, abs(y - L * 0.47 + (w1 - 0.5) * 0.06)) * 0.13 * smoothstep(0.50, 0.66, w3 * 0.5 + w1 * 0.5); c = mix(c, vec3(0.30, 0.272, 0.215), min(0.75, s * (0.45 + 0.8 * w3)));      // scum where the water stood for a while
    float cr = conc * (1.0 - under) * exp(-max(0.0, d) / (0.05 + 0.50 * texture2D(t, vec2(a / 2.3, 0.77)).r * w1)) * (0.6 + 0.6 * w3); c *= 1.0 - 0.45 * min(1.0, cr); c = mix(c, c * vec3(1.16, 0.84, 0.56), conc * (1.0 - under) * exp(-max(0.0, d) / 0.75) * smoothstep(0.40, 0.70, w1 * 0.4 + w3 * 0.6)); }
}`;
