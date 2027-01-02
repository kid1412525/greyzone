// ============================================================
// GREYZONE — surface of the guns (銃の質感).
// The remade guns (tools/guns) carry a baked colour, roughness and normal map of about half a millimetre per texel. This file adds
// what is finer than that and what a picture cannot hold:
//   skin     grain of blasted metal, moulded polymer and rubber, mapped in millimetres on the gun itself (attribute _micro says
//            how much of each a part has), so a close stock or rear sight never looks smooth like plastic toys
//   water    rain stands on the gun in drops and leaves again under a roof (GunPass is told how wet the place is)
//   glass    coated lenses, and a red dot that is really collimated: it stands on the line of the bore at infinity, wherever the
//            eye is behind the sight
//   paint    skins.js patterns laid under the baked wear: bare edges, dirt and engraving stay
//   GunPass  the pass that draws hands and gun: smooth edges, and parts right before the aiming eye out of focus
// weapon-models.js calls dressGunScene() once per loaded model; skins.js asks paintedGun() for a painted copy.
// ============================================================
import './light-loop.js';   // changes the light chunk that is read below
import * as THREE from 'three';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// key: the sun, a lamp, the muzzle flash as a whole · direct: gloss under them (black metal, polymer; at a flat angle) · lamp: beside a lamp in the dark, how much of `low` goes and how far the rest takes its colour · env: the surroundings seen straight on (black metal, polymer, bare metal) ·
// graze: the same at a flat angle, where even a black finish shines (black metal, polymer) · grey: colour taken out of what is reflected ·
// top: how much of the light around falls on faces that look sideways and on those that look up (lamps and sky are above) ·
// lift: brightness of black polymer and paint · low: a faint sky above the gun when everything around is dark, so that its edges can be read at night.
// gold: a coloured bare metal (gold, brass, copper) shows nothing but its surroundings, so they must have light and dark in them: what the ground gives · the bright strip over the skyline · how far the cap on gloss is opened · depth of the amber in the dark ·
// trim: at night, gold that is only an ornament or a paint keeps this many times the light of a gun that is gold all over (that one would glow, a thin line would vanish).
// goldN: night. Level of the surroundings below which it is night and above which it is not · share of the light that is left then · share of `low` such a metal takes (it needs no help to be seen) ·
// goldS: the sun on it. Share of its glare that is kept · where that levels off: a broad blaze over a whole side hides the metal, a clean light on the edges and curves shows it ·
// goldB: in the hands. How fast the reflection changes along the gun (what is around stands near, not at infinity) · light left where the shooter's own body is reflected · light and depth of colour of a blasted face, whose grains throw the light at each other ·
// goldP: what stands round the player, so that something travels over the gun when one turns. How far walls and woods rise over the skyline · difference between ground in the sun and in shade · between cloud and blue · how soft their edges get on a blasted face ·
// goldF: what makes the light travel over a broad blasted face when one turns: bright side of the sky against the dark one · three soft masses round the player · how far the gun is crowned along its length · least light in a thin polished edge
// goldR: the right side, which the sun of most maps leaves in even light. How much more it is crowned along the gun · across its height · in the bright parts of a broad face: least blue against red (the more, the paler) · most green against red (less: no lemon)
// goldG: what lit ground throws up at a face that looks down, beside a lamp · at night · how much darker the side turned away from the lamp is · amber in what the ground sends up by day
// hand: first-person scene, whose sky light has no reflection of its own, so the surroundings stand in for it (set by GunPass) · world: everywhere else
// goldL: the streak on the drawn slope: how bright · how far it wanders as one turns · how deep the slow wave of light along a blasted flank is
export const GUN_LOOK = { trim: 1.7, crown: { value: 1.8 }, grain: { value: 1.2 }, fine: { value: 1.8 }, dot: { value: 1 }, sheen: { value: new THREE.Vector3(0.12, 0.60, 1.0) }, head: 0.5, near: 1, pupil: 1.9, wide: 22, gold: { value: new THREE.Vector4(0.36, 2.3, 9.0, 0.30) }, goldN: { value: new THREE.Vector4(0.095, 0.15, 0.30, 0.62) }, goldS: { value: new THREE.Vector2(0.20, 1.0) }, goldB: { value: new THREE.Vector4(4.0, 0.50, 0.84, 0.36) }, goldP: { value: new THREE.Vector4(0.30, 2.9, 2.9, 0.55) }, goldF: { value: new THREE.Vector4(0.35, 1.08, 0.40, 0.42) }, goldH: { value: new THREE.Vector4(4.35, 0.08, 0.14, 0.60) }, goldD: { value: new THREE.Vector4(0.40, 0.52, 0.85, 0.55) }, goldG: { value: new THREE.Vector4(0.32, 0.30, 0.74, 0.5) }, goldL: { value: new THREE.Vector3(1.7, 0.7, 0.32) }, goldR: { value: new THREE.Vector4(0.45, 0.60, 0.19, 0.680) },      // sheen: brightest gloss of flat black, of flat bare metal, of thin edges (blued steel: a third of bare metal); 1 = a white card in the same light · head: shadow of the shooter on them when aiming · near: softness of the parts right before the eye then
  hand: { key: 1, direct: [0.5, 0.44, 0.5], lamp: [0.65, 0.3], env: [0.9, 0.8, 1.0], graze: [1.2, 1.0], grey: 0.9, top: [0.85, 1.35], lift: 2.6, low: 0.5 }, world: { key: 1, direct: [0.8, 0.55, 0.8], lamp: [0, 0], env: [1.1, 0.7, 1.0], graze: [0.9, 0.6], grey: 0.4, top: [0.8, 1.5], lift: 1, low: 0 } };
/** What stands around the player, for metals that show nothing else (gold, brass). It is fixed to the world: turn, and light and dark wander over the gun. hand-light.js fills it from the rays it sends out anyway.
 *  m: view -> world · open: how open the skyline is in eight directions (every 45°, from 0.2 rad) · sun: direction and strength of its glow in the sky · roof: 0 open sky … 1 ceiling · l0: the nearest lamp, direction and strength, c0 its colour */
export const PLACE = { m: { value: new THREE.Matrix3() }, open: { value: new Float32Array(8).fill(0.8) }, sun: { value: new THREE.Vector4(0.5, 0.6, 0.6, 0.6) }, roof: { value: 0 }, l0: { value: new THREE.Vector4(0, 1, 0, 0) }, c0: { value: new THREE.Color(1, 1, 1) } };
export function placeNeutral() { PLACE.m.value.identity(); PLACE.open.value.set([0.9, 0.7, 0.5, 0.8, 0.9, 0.6, 0.8, 0.95]); PLACE.sun.value.set(0.42, 0.84, 0.34, 0.6); PLACE.roof.value = 0; PLACE.l0.value.w = 0; }
const LEVEL = { direct: { value: new THREE.Vector3() }, lamp: { value: new THREE.Vector2() }, env: { value: new THREE.Vector3() }, graze: { value: new THREE.Vector2() }, mood: { value: new THREE.Vector3() }, top: { value: new THREE.Vector2() }, wet: { value: 0 }, face: { value: new THREE.Vector3(1, 0, 0) } };      // shared by every gun material
const level = (o) => { LEVEL.direct.value.set(...o.direct); LEVEL.lamp.value.set(...o.lamp); LEVEL.env.value.set(...o.env); LEVEL.graze.value.set(...o.graze); LEVEL.mood.value.set(o.grey, o.lift, o.low); LEVEL.top.value.set(...o.top); LEVEL.face.value.x = o.key; };
level(GUN_LOOK.world);

// ---------------- grain texture: rg = slope of blasted metal, ba = slope of moulded polymer ----------------
const N = 256, TILE = 0.022;      // texels, metres
let GRAIN = null;
function grainMap() {
  if (GRAIN) return GRAIN;
  let s = 20261223; const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const noise = () => { const a = new Float32Array(N * N); for (let i = 0; i < a.length; i++) a[i] = rnd() - 0.5; return a; };
  const blur = (a, r) => {      // three box passes ≈ a round bell, wrapping at the edges
    let b = a; for (let p = 0; p < 3; p++) for (const dx of [1, 0]) {
      const o = new Float32Array(N * N), k = 1 / (2 * r + 1);
      for (let j = 0; j < N; j++) { const at = (i) => { i &= N - 1; return dx ? b[j * N + i] : b[i * N + j]; }; let q = 0; for (let i = -r; i <= r; i++) q += at(i); for (let i = 0; i < N; i++) { o[dx ? j * N + i : i * N + j] = q * k; q += at(i + r + 1) - at(i - r); } }
      b = o;
    }
    return b;
  };
  const unit = (a) => { let v = 0; for (const x of a) v += x * x; v = 1 / Math.sqrt(v / a.length); return a.map((x) => x * v); };
  const w1 = noise(), w2 = noise(), a1 = unit(blur(w1, 1)), a2 = unit(blur(w1, 2)), p1 = unit(blur(w2, 1)), p2 = unit(blur(w2, 4));
  const metal = a1.map((x, i) => 0.7 * x + 0.7 * a2[i]), poly = p1.map((x, i) => Math.tanh((x - 0.4 * p2[i]) * 1.2));      // polymer: rounded islands with narrow valleys
  const d = new Uint8Array(N * N * 4), put = (h, o) => {      // slopes, scaled so that their mean size is a third of the range
    const X = new Float32Array(N * N), Y = new Float32Array(N * N), f = (i, j) => h[(j & (N - 1)) * N + (i & (N - 1))]; let v = 0;
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { X[i] = f(x - 1, y) - f(x + 1, y); Y[i] = f(x, y - 1) - f(x, y + 1); v += X[i] * X[i] + Y[i] * Y[i]; }
    const k = 42.5 / Math.sqrt(v / (2 * N * N)); for (let i = 0; i < N * N; i++) { d[i * 4 + o] = Math.max(0, Math.min(255, 127.5 + X[i] * k)); d[i * 4 + o + 1] = Math.max(0, Math.min(255, 127.5 + Y[i] * k)); }
  };
  put(metal, 0); put(poly, 2);
  const t = GRAIN = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// ---------------- drops of rain: rg = slope, b = drop or not, a = when it appears as the gun gets wetter ----------------
const DN = 512, DTILE = 0.05; let DROPS = null;
function dropMap() {
  if (DROPS) return DROPS;
  let s = 77; const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const D = [], k = DN / (DTILE * 1000), wrap = (d) => d - DN * Math.round(d / DN);      // texels per millimetre
  const G = 12, cell = Array.from({ length: G * G }, () => []), hit = (x, y, r) => {      // only drops in the fields around it can be in the way
    const cx = Math.floor(x / DN * G), cy = Math.floor(y / DN * G); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const d of cell[((cy + j + G) % G) * G + (cx + i + G) % G]) { const u = wrap(d.x - x), v = wrap(d.y - y), m = d.r * 1.15 + r * 1.15 + 0.2 * k; if (u * u + v * v < m * m) return true; } return false; };
  for (let i = 0; i < 9000 && D.length < 620; i++) { const r = (0.26 + 1.25 * Math.pow(1 - i / 9000, 2.2) * (0.35 + 0.65 * rnd())) * k, x = rnd() * DN, y = rnd() * DN; if (hit(x, y, r)) continue; const d = { x, y, r, id: rnd(), a: rnd() * 6.283, b: rnd() * 6.283, e: 0.06 + 0.12 * rnd() }; D.push(d); cell[Math.floor(y / DN * G) * G + Math.floor(x / DN * G)].push(d); }
  const o = new Uint8Array(DN * DN * 4), near = new Float32Array(DN * DN).fill(1e9);
  for (const d of D) {
    const R = Math.ceil(d.r * 1.3 + 9 * k * 0.35), rm = d.r * (1 + 1.6 * d.e);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const px = Math.floor(d.x) + i, py = Math.floor(d.y) + j, dx = px + 0.5 - d.x, dy = py + 0.5 - d.y, l = Math.sqrt(dx * dx + dy * dy), n = (py & (DN - 1)) * DN + (px & (DN - 1)); if (l - rm >= near[n]) continue;
      const t = Math.atan2(dy, dx), r = d.r * (1 + d.e * Math.cos(2 * t + d.a) + d.e * 0.6 * Math.cos(3 * t + d.b)), q = l / r; if (l - r >= near[n]) continue; near[n] = l - r; const m = q < 1 ? Math.min(0.92, 0.95 * q) / Math.max(l, 1e-3) : 0;      // slope of a flat dome, steep at the rim
      o[n * 4] = 127.5 + 127.5 * m * dx; o[n * 4 + 1] = 127.5 + 127.5 * m * dy; o[n * 4 + 2] = 255 * Math.max(0, Math.min(1, (r - l) + 0.5)); o[n * 4 + 3] = 255 * d.id;
    }
  }
  const t = DROPS = new THREE.DataTexture(o, DN, DN, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// ---------------- metal and polymer ----------------
const V_PARS = 'attribute vec4 _micro;\nvarying vec4 vMicro;\nvarying vec3 vGunP, vGunN;\n';
const F_PARS = `uniform sampler2D uGrain; uniform float uGrainK, uFine; uniform vec2 uGraze, uTop, uLamp; uniform vec3 uSpec, uEnvL, uMood; uniform mat3 normalMatrix; uniform sampler2D uDrops; uniform float uWet; uniform vec3 uFace, uSheen;
varying vec4 vMicro; varying vec3 vGunP, vGunN; uniform vec4 uGold, uGoldN; uniform float uGoldK; uniform vec2 uGoldS; uniform vec4 uGoldB; float gNight = 0.0, gUpw = 0.0, gGold = 0.0, gAo = 1.0, gDrop = 0.0, gHead = 1.0, gEdge = 0.0, gBlack = 0.0;      // gBlack: 1 = a black finish, 0 = a light one
float gunLee(vec3 l, vec3 n) { return clamp(dot(n, l) + 3.0 * gAo * gAo - 1.0, 0.0, 1.0); }      // sun and muzzle flash only reach the bottom of a groove or the inside of a tube when they shine straight in
vec3 gunGrain(float ph) {      // slope of the grain in gun space, taken on the plane the surface faces most. ph: phosphated steel, its crystals are coarse; anodised aluminium looks nearly smooth
  vec3 a = abs(vGunN), q = vGunP * ${(1 / TILE).toFixed(3)} * uFine; bool x = a.x > a.y && a.x > a.z, y = !x && a.y > a.z;
  vec2 u = x ? q.zy : y ? q.xz : q.xy, s = (texture2D(uGrain, u * mix(3.0, 1.3, ph)).xy * 2.0 - 1.0) * vMicro.x * mix(0.055, 0.12, ph) + (texture2D(uGrain, u).zw * 2.0 - 1.0) * (vMicro.y * 0.17 + vMicro.z * 0.24);      // ×3 = tangent of the mean slope
  return (x ? vec3(0.0, s.y, s.x) : y ? vec3(s.x, 0.0, s.y) : vec3(s, 0.0)) * uGrainK; }
vec3 gunDrops(out float film) {      // slope of the drops in gun space; gDrop: there is one here. Fewer where the rain does not reach; on upright faces they hang longer and are drawn out
  vec3 a = abs(vGunN); bool x = a.x > a.y && a.x > a.z, y = !x && a.y > a.z; vec2 u = (x ? vGunP.zy : y ? vGunP.xz : vGunP.xy) * ${(1 / DTILE).toFixed(1)}, st = y ? vec2(1.0) : vec2(1.0, 0.72);
  float up = smoothstep(-0.2, 0.75, vGunN.y), open = smoothstep(0.22, 0.7, gAo) * mix(0.62, 1.0, up) * (y && vGunN.y < 0.0 ? 0.2 : 1.0), w = uWet * open, patchy = texture2D(uDrops, u * 0.09 + 0.31, 3.0).a - 0.5; film = w;
  vec4 d = texture2D(uDrops, u * st * 1.25), e = texture2D(uDrops, (u * st).yx * 0.72 + vec2(0.37, 0.71)); e.xy = e.yx;
  float kd = d.b * smoothstep(0.0, 0.06, w * 0.50 + patchy * 0.60 - d.a), ke = e.b * smoothstep(0.0, 0.06, w * 0.24 + patchy * 0.55 - e.a); gDrop = max(kd, ke);
  vec2 s = (ke > kd ? (e.xy * 2.0 - 1.0) * ke : (d.xy * 2.0 - 1.0) * kd) * st;
  if (!y) { vec2 rs = vec2(1.15, 0.085); vec4 r = texture2D(uDrops, u * rs + vec2(0.13, 0.57)); float kr = r.b * smoothstep(0.0, 0.05, w * 0.16 + patchy * 0.35 - r.a); if (kr > gDrop) { gDrop = 0.8 * kr; s = (r.xy * 2.0 - 1.0) * kr * vec2(0.7, 0.085); } }      // a drop that got too heavy ran down and left its track
  s *= 0.62; return x ? vec3(0.0, s.y, s.x) : y ? vec3(s.x, 0.0, s.y) : vec3(s, 0.0); }
`;
const PLACE_GL = `
uniform mat3 uP_m; uniform float uP_open[8]; uniform vec4 uP_sun, uP_l0; uniform vec3 uP_c0; uniform float uP_roof, uCrown; uniform vec4 uGoldP, uGoldF, uGoldG, uGoldH, uGoldD, uGoldR; uniform vec3 uGoldL;
/** How bright the surroundings are in the direction d of the world, as a share of the mean light: ground, what stands on the skyline, the bright strip over it, the sky with the glow round the sun. lamp: light of the nearest lamps in the same mirror. */
float gunMass(float az, float a, float b, float c, float e) { return smoothstep(-e, e, sin(az * a + c) + 0.8 * sin(az * b - 1.7 * c) + 0.12); }      // things that stand side by side round the player: here one, there none, with an edge between them. A blasted face throws them all together: it knows only a few broad ones, without an edge
float gunPlace(vec3 d, float rough, out vec3 lamp) {
  float az = atan(d.z, d.x), t = mod((az - 0.2) / 0.785398, 8.0), f = fract(t), w = mix(0.030, 0.26, rough), e1 = 0.10 + uGoldP.w * rough + (uGoldK < 1.001 ? uGoldH.w : 0.0); int i = int(t); f = f * f * (3.0 - 2.0 * f);
  float a = 0.0, b = 0.0; for (int k = 0; k < 8; k++) { if (k == i) a = uP_open[k]; if (k == (i == 7 ? 0 : i + 1)) b = uP_open[k]; } float open = mix(a, b, f), u = d.y, day = uP_sun.w;
  float broad = smoothstep(0.22, uGoldK < 1.001 ? 0.31 : 0.42, rough), mass = mix(broad < 1.0 ? gunMass(az, 5.0, 8.0, 0.8, e1) : 0.0, broad > 0.0 ? gunMass(az, 2.0, 3.0, 0.8, 1.3) : 0.0, broad), cloud = mix(broad < 1.0 ? gunMass(az + 0.55 * u, 3.0, 7.0, 2.3, e1) : 0.0, broad > 0.0 ? gunMass(az + 0.3 * u, 1.0, 3.0, 2.3, 1.3) : 0.0, broad), field = mix(broad < 1.0 ? gunMass(az - 0.45 * u, 4.0, 9.0, 1.4, e1) : 0.0, broad > 0.0 ? gunMass(az - 0.3 * u, 2.0, 3.0, 1.4, 1.3) : 0.0, broad);      // wall or wood on the skyline · cloud · ground in the sun or in shade
  float line = mix(0.42, 0.02, open) + uGoldP.x * mass, sun = dot(normalize(d.xz + 1e-4), normalize(uP_sun.xz + 1e-4)) * 0.5 + 0.5;
  float gk = pow(uGoldP.y, mix(0.55, 1.0, day));      // (without a sun the ground is more even)
  float ground = mix(uGold.x * 1.90, uGold.x * 0.95, smoothstep(0.05, 0.85, -u)) * mix(1.0 / gk, gk, field) * mix(1.0, 0.52 + 1.00 * sun, day), wall = uGold.x * mix(0.62, 0.20, mass) * (0.6 + 0.6 * open); ground *= mix(1.0, 1.25, uP_roof); wall = mix(wall, uGold.x * mix(1.45, 0.62, mass) * (0.75 + 0.45 * open), uP_roof);      // (indoors the walls stand in the light of the lamps)
  float sky = mix(1.12, 0.72, smoothstep(0.30, 0.95, u)) * mix(1.0 / uGoldP.z, pow(uGoldP.z, 0.45), cloud) * mix(1.0, 0.36 + 1.05 * sun * sun, day * (1.0 - 0.5 * smoothstep(0.6, 1.0, u))); sky += uGold.y * exp(-pow((u - line - 0.09) / (0.04 + 0.62 * w), 2.0)) * mix(0.60, 0.14 + 1.25 * sun * sun, day) * (0.35 + 0.65 * open) * mix(1.0, 0.45, mass);
  sky += 2.2 * day * pow(max(0.0, dot(d, uP_sun.xyz)), mix(40.0, 6.0, rough)); if (uP_roof > 0.0) sky = mix(sky, (0.62 + 0.95 * open) * (uGoldK < 1.001 ? uGoldD.z : 1.0) * mix(0.62, 1.38, gunMass(az, 4.0, 7.0, 0.3, e1)) + 1.9 * exp(-pow((u - 0.60) / (0.06 + 0.30 * w), 2.0)) + (uGoldK < 1.001 ? 3.0 * exp(-pow((u - 0.27) / (0.04 + 0.26 * w), 2.0)) : 0.0), uP_roof);      // (indoors: the row of lights under the ceiling, a narrow band on whatever leans upwards; far down the room the row stands low, that is the streak along the upper slope)
  float e = mix(ground, wall, smoothstep(-0.6 * w - 0.02, 0.6 * w + 0.02, u)); e = mix(e, sky, smoothstep(-0.8 * w, 0.8 * w, u - line));
  if (uGoldK < 1.001) { float x = 2.0 * sun - 1.0; e *= exp(mix(0.35, 1.0, broad) * (uGoldF.x * x * mix(0.6, 1.0, day) + uGoldF.y * cos(3.0 * (az - atan(uP_sun.z, uP_sun.x)) + uGoldH.x) + uGoldH.y * cos(5.0 * (az - atan(uP_sun.z, uP_sun.x)) + 1.1))); float hk = mix(0.75, 0.08, broad), hot = max(0.0, e - mix(1.5, 4.6, broad)); e -= hk * hot * hot / (1.0 + hk * hot); } else { float hot = max(0.0, e - 1.5); e -= 0.5 * hot * hot / (1.0 + 0.5 * hot); }      // three wide soft masses fixed to the world, the brightest under the sun: turn by a few degrees and they slide along the gun. Only on a gun that is gold all over: on a thin ornament they would light it like a bulb
  float p = mix(260.0, 9.0, smoothstep(0.04, 0.55, rough)), g = mix(1.6, 0.35, smoothstep(0.04, 0.55, rough)); lamp = uP_c0 * uP_l0.w * g * pow(max(0.0, dot(d, uP_l0.xyz)), p);
  return e;
}
`;
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replaceAll('RE_Direct( directLight,', 'directLight.color *= gunLee( directLight.direction, geometryNormal ) * uFace.x * gHead;\n\t\tRE_Direct( directLight,');
// polished edges on a gun that is gold all over are a dot or two wide: read as sharp as the pictures are, they break up into a row of dots. Slope and gloss are read a little softer there (defines.SOFTB: levels), the colour stays sharp
const SOFT_ROUGH = '#ifndef SOFTB\n#define SOFTB 0.0\n#endif\n' + THREE.ShaderChunk.roughnessmap_fragment.replace('texture2D( roughnessMap, vRoughnessMapUv )', 'texture2D( roughnessMap, vRoughnessMapUv, SOFTB )');
const SOFT_NORMAL = THREE.ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv )', 'texture2D( normalMap, vNormalMapUv, SOFTB )');
function skinShader(sh) {
  sh.uniforms.uGrain = { value: grainMap() }; sh.uniforms.uGrainK = GUN_LOOK.grain; sh.uniforms.uEnvL = LEVEL.env; sh.uniforms.uSpec = LEVEL.direct; sh.uniforms.uLamp = LEVEL.lamp; sh.uniforms.uGraze = LEVEL.graze; sh.uniforms.uMood = LEVEL.mood; sh.uniforms.uTop = LEVEL.top; sh.uniforms.uFine = GUN_LOOK.fine; sh.uniforms.uDrops = { value: dropMap() }; sh.uniforms.uWet = LEVEL.wet; sh.uniforms.uFace = LEVEL.face; sh.uniforms.uSheen = GUN_LOOK.sheen; sh.uniforms.uCrown = GUN_LOOK.crown; sh.uniforms.uGold = GUN_LOOK.gold; sh.uniforms.uGoldN = GUN_LOOK.goldN; sh.uniforms.uGoldK = { value: this?.userData.allGold && !this.userData.paint ? 1 : GUN_LOOK.trim }; sh.uniforms.uGoldS = GUN_LOOK.goldS; sh.uniforms.uGoldB = GUN_LOOK.goldB; sh.uniforms.uGoldP = GUN_LOOK.goldP; sh.uniforms.uGoldF = GUN_LOOK.goldF; sh.uniforms.uGoldG = GUN_LOOK.goldG; sh.uniforms.uGoldH = GUN_LOOK.goldH; sh.uniforms.uGoldD = GUN_LOOK.goldD; sh.uniforms.uGoldR = GUN_LOOK.goldR; sh.uniforms.uGoldL = GUN_LOOK.goldL; for (const k in PLACE) sh.uniforms['uP_' + k] = PLACE[k];
  sh.vertexShader = V_PARS + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vMicro = _micro; vGunP = position; vGunN = normal;');
  sh.fragmentShader = F_PARS + PLACE_GL + sh.fragmentShader
    .replace('#include <roughnessmap_fragment>', SOFT_ROUGH).replace('#include <normal_fragment_maps>', `${SOFT_NORMAL}
  #ifdef USE_AOMAP
  gAo = texture2D(aoMap, vAoMapUv).r;
  #endif
  gHead = 1.0 - uFace.y * smoothstep(0.34, 0.07, vViewPosition.z - uFace.z);      // head and shoulder of the aiming shooter keep the light off what is right before the eye
  float gRw = smoothstep(0.05, 0.20, fwidth(roughnessFactor)); vec3 gFlat = normal; gEdge = smoothstep(0.05, 0.30, length(fwidth(gFlat)));
  #if defined(GOLDALL) && defined(USE_NORMALMAP_TANGENTSPACE)
  { vec3 nB = (texture2D(normalMap, vNormalMapUv, SOFTB + 2.0).xyz * 2.0 - 1.0) * vec3(normalScale, 1.0); float rB = roughness * texture2D(roughnessMap, vRoughnessMapUv, SOFTB + 2.0).g, rA = roughnessFactor;      // where an edge lies is read from the picture, sharp against soft. (The slope from dot to dot is the same for four dots at a time: along a slanting edge that measure goes on and off, and drew every edge as a row of dots)
    gEdge = smoothstep(0.08, 0.42, length(mapN - nB)); gRw = smoothstep(0.03, 0.14, abs(rA - rB)); normal = normalize(mix(normal, normalize(tbn * nB), 0.6 * gEdge)); gFlat = normal; roughnessFactor = mix(rA, rB, 0.5 * max(gEdge, gRw));
    vec3 kb = vGunP - BALL; float kr = length(kb), kw = 1.0 - smoothstep(0.01188, 0.0125, kr); if (kw > 0.0) { normal = normalize(mix(normal, normalize(normalMatrix * kb), kw)); gFlat = normal; gEdge *= 1.0 - kw; gRw *= 1.0 - kw; roughnessFactor = mix(roughnessFactor, 0.20, kw); } }      // the ball of the bolt is a true ball: its slope comes from its middle, not from a picture of eight bits
  #endif
  { vec3 gg = gunGrain(smoothstep(0.55, 0.70, roughnessFactor)); normal = normalize(normal + normalMatrix * gg * (1.0 - 0.6 * metalnessFactor) * (uGoldK < 1.001 ? mix(1.0, smoothstep(0.18, 0.42, roughnessFactor), metalnessFactor) : 1.0)); }
  #ifdef OPTIC
  { float l = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), hi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), grey = 1.0 - smoothstep(0.30, 0.50, 1.0 - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)) / max(hi, 1e-3)), pol = 1.0 - smoothstep(0.35, 0.6, metalnessFactor);      // a separate sight: hard black anodising over aluminium, not grey plastic. Figures filled with white, bright metal where the edges have rubbed on the sling and the case
    float mk = grey * pol * smoothstep(0.085, 0.16, l), tube = grey * pol * (1.0 - smoothstep(0.05, 0.085, l)) * (1.0 - smoothstep(0.66, 0.80, roughnessFactor)), n = texture2D(uGrain, vec2(vGunP.z, vGunP.y + vGunP.x) * 3.1).r, wr = tube * gEdge * smoothstep(0.46, 0.60, n);
    diffuseColor.rgb = mix(diffuseColor.rgb * mix(1.0, 0.40, tube), vec3(0.76, 0.74, 0.68), mk); metalnessFactor = mix(metalnessFactor, 0.80, tube); roughnessFactor = mix(roughnessFactor, 0.40 + 0.10 * (n - 0.5), tube); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.33, 0.33, 0.34), 0.75 * wr); roughnessFactor = mix(roughnessFactor, 0.30, wr); }
  #endif
  { float hi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), lo = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)), gd = uGoldK < 1.001 ? smoothstep(0.25, 0.60, metalnessFactor) * smoothstep(0.26, 0.50, 1.0 - lo / max(hi, 1e-3)) * smoothstep(0.06, 0.14, hi) : smoothstep(0.55, 0.90, metalnessFactor) * smoothstep(0.42, 0.68, 1.0 - lo / max(hi, 1e-3)) * smoothstep(0.06, 0.18, hi);      // gold: no large face is truly flat. It is a little crowned across its height and, in one single sweep, along the gun, so what it shows lies on it in long bands and grows or fades from end to end; blasted and polished lie farther apart than the picture alone gives
    if (gd > 0.0) { vec3 a = abs(vGunN), q = vGunP; float sd = smoothstep(0.55, 0.85, a.x), tp = smoothstep(0.55, 0.85, a.y), rs = uGoldK < 1.001 ? smoothstep(0.30, 0.70, vGunN.x) : 0.0; vec3 cr = vec3(tp * clamp(q.x * 6.0, -0.16, 0.16), sd * clamp((q.y - 0.018) * 3.4 * (1.0 + uGoldR.y * rs), -0.20 - 0.10 * rs, 0.20 + 0.10 * rs), uGoldK < 1.001 ? (1.0 - a.z) * clamp((q.z + 0.08 + 0.05 * rs) * uGoldF.z * (1.0 + uGoldR.x * rs), -uGoldH.z * (1.0 + rs), uGoldH.z * (1.0 + rs)) : 0.0); normal = normalize(normal + normalMatrix * cr * gd * uCrown);
      if (uGoldK < 1.001) { float r = roughnessFactor; roughnessFactor = mix(r, 0.315 + 0.30 * (r - 0.315), gd * smoothstep(0.21, 0.26, r) * (1.0 - smoothstep(0.37, 0.42, r))); }      // (the brushed slopes lie just where the next line is steepest: a little wear would turn into a stain)
      float m = texture2D(uGrain, vec2(q.z, q.y + q.x) * 1.9).r + texture2D(uGrain, vec2(q.y - q.x, q.z) * 5.3).r - 1.0, bl = smoothstep(0.24, 0.38, roughnessFactor); roughnessFactor = mix(roughnessFactor, clamp(mix(roughnessFactor * 0.70, roughnessFactor * 1.12 + 0.035 * m, bl), 0.05, 1.0), gd); { float fe = uGoldK < 1.001 ? max(gEdge, gRw) : gEdge; roughnessFactor = mix(roughnessFactor, max(roughnessFactor, uGoldK < 1.001 ? mix(0.24, 0.37, smoothstep(0.25, 0.9, fe)) : 0.30), gd * fe); } } }      // (an edge thinner than the picture's dots shows a line of even light, not a row of sparks)
  if (uWet > 0.004) { float film; vec3 ds = gunDrops(film); diffuseColor.rgb *= 1.0 - 0.20 * film; roughnessFactor *= 1.0 - 0.30 * film;
    normal = normalize(mix(normal, gFlat * sqrt(max(0.05, 1.0 - dot(ds, ds))) + normalMatrix * ds, gDrop)); roughnessFactor = mix(roughnessFactor, 0.13, gDrop); metalnessFactor *= 1.0 - gDrop; diffuseColor.rgb *= 1.0 - 0.22 * gDrop; }`)
    .replace('#include <lights_fragment_begin>', LIGHTS)
    .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
  gBlack = 1.0 - smoothstep(0.05, 0.24, dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)));
  { float hi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), lo = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)); gGold = smoothstep(0.55, 0.90, metalnessFactor) * smoothstep(0.42, 0.68, 1.0 - lo / max(hi, 1e-3)) * smoothstep(0.06, 0.18, hi) * (1.0 - gDrop); }
  float gPoly = min(1.0, vMicro.y + vMicro.z), gEnv = mix(mix(mix(uEnvL.x, uEnvL.y, gPoly), uEnvL.z, metalnessFactor), 1.2, gDrop), gGraze = mix(mix(uGraze.x, uGraze.y, gPoly), mix(1.0, 0.30, gBlack), metalnessFactor);
  { float pk = mix(mix(uSpec.x, uSpec.y, gPoly), 0.5, gDrop), up = mix(mix(1.0, mix(uMood.y, 1.0, min(1.0, 2.0 * uFace.y) * smoothstep(0.60, 0.26, vViewPosition.z - uFace.z)), gBlack), 1.0, metalnessFactor);      // (what stands right before the aiming eye stays black: a grey sight housing draws the eye away from the target)
    material.diffuseColor *= up; material.diffuseContribution *= up; material.specularColor *= pk; material.specularF90 *= pk * mix(uSpec.z, 1.0, gDrop); material.specularColorBlended = mix(material.specularColor, diffuseColor.rgb, metalnessFactor); }`)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  { vec3 lm = vec3(0.2126, 0.7152, 0.0722); float white = dot(irradiance + iblIrradiance, lm);      // a black finish never shines brighter than a set share of white paper beside it, except along thin edges: a flat top seen against the light would turn white
  #if NUM_DIR_LIGHTS > 0
  white += 0.7 * dot(directionalLights[0].color, lm);
  #endif
  float cap = max(white, 1e-4) * RECIPROCAL_PI * mix(mix(uSheen.x, uSheen.y * mix(1.0, 0.36, gBlack), metalnessFactor * smoothstep(0.55, 0.30, roughnessFactor)), uSheen.z * mix(1.0, 0.45, gBlack * (1.0 - gDrop)), max(gEdge, 0.4 * gDrop)), gc = cap * mix(1.0, uGold.z, gGold); if (gGold > 0.0) { vec3 ds = reflectedLight.directSpecular * mix(1.0, uGoldS.x, gGold); float q = dot(ds, lm) / (cap * uGoldS.y); reflectedLight.directSpecular = ds * mix(1.0, inversesqrt(1.0 + q * q), gGold); }
  float sp = dot(reflectedLight.directSpecular + reflectedLight.indirectSpecular, lm) / gc, k = inversesqrt(1.0 + sp * sp); vec3 am = vec3(k);
  if (gGold > 0.0) am *= mix(vec3(1.0), mix(vec3(1.0, 0.82, 0.54), vec3(1.0), smoothstep(0.0, 0.62, sp * mix(1.0, uGold.z, gGold))), uGold.w * (1.0 - 0.6 * uP_roof) * gGold);      // light that has gone from gold to gold and back turns amber, then brown
  if (gGold > 0.0) { float Lo = dot((reflectedLight.directSpecular + reflectedLight.indirectSpecular) * am, lm); am *= mix(vec3(1.0), vec3(0.95, 1.10, 1.02), gGold * smoothstep(0.30, 0.02, Lo)); }      // the picture turns dim gold into copper: hold its hue
  if (gGold > 0.0) { vec3 c = (reflectedLight.directSpecular + reflectedLight.indirectSpecular) * am; float q = c.g / max(c.r, 1e-5), l = dot(c, lm), nt = gGold * gNight; am.g *= mix(1.0, clamp(q, mix(mix(0.61, 0.652, uP_roof), 0.54, gLamp), mix(0.685, 0.672, uP_roof)) / max(q, 1e-3), gGold);      // under red walls no copper, under green light no lemon: the hue of gold stays between two bounds, a little redder beside a sodium lamp
    vec3 tint = mix(vec3(1.0), vec3(0.86, 0.97, 1.55), nt * (0.55 + 0.45 * smoothstep(0.2, 0.8, gUpw))); am *= tint; }      // at night the eye sees less colour, and what looks up shows the blue of the sky
  if (uGoldK < 1.001 && gGold > 0.0) { vec3 c = (reflectedLight.directSpecular + reflectedLight.indirectSpecular) * am; float hi = max(c.r, c.g), x = max(0.0, hi - 0.62); am *= mix(1.0, (hi - x + x / (1.0 + x / uGoldD.w)) / max(hi, 1e-4), gGold); am.b *= mix(1.0, 0.80, gGold * smoothstep(0.10, 0.45, hi) * (1.0 - gEdge)); c = (reflectedLight.directSpecular + reflectedLight.indirectSpecular) * am; float lit = gGold * (1.0 - gNight) * smoothstep(0.22, 0.56, max(c.r, c.g)); am.b *= mix(1.0, max(1.0, uGoldR.z * c.r / max(c.b, 1e-4)), lit); am.g *= mix(1.0, min(1.0, uGoldR.w * c.r / max(c.g, 1e-4)), lit); c = (reflectedLight.directSpecular + reflectedLight.indirectSpecular) * am; am.b *= mix(1.0, min(1.0, mix(mix(0.15, 0.40, smoothstep(0.25, 0.90, c.r)), 0.60, max(gNight, gLamp)) * c.r / max(c.b, 1e-4)), gGold); }      // it shines, but not like a lamp: no halo round the ball of the bolt; a bright broad face stays deep gold and does not pale to ochre; nor does it ever get as pure as paint: metal in full light goes towards the colour of the light
  reflectedLight.directSpecular *= am; reflectedLight.indirectSpecular *= am; }`)
    .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
  float gDark = uMood.z * smoothstep(0.42, 0.10, envMapIntensity); vec3 gKey = vec3(1.0); float gLamp = 0.0;
  #if NUM_DIR_LIGHTS > 0
  { vec3 kc = directionalLights[0].color; float ki = dot(kc, vec3(0.2126, 0.7152, 0.0722)), q = smoothstep(0.25, 1.2, ki) * smoothstep(0.42, 0.10, envMapIntensity); gLamp = q; gDark *= 1.0 - uLamp.x * q; gKey = mix(gKey, kc / max(ki, 1e-3), uLamp.y * q); }      // beside a lamp there is enough to see by, and what the walls throw back has the colour of the lamp
  #endif
  gDark *= mix(1.0, uGoldN.w, gGold);
  irradiance *= (1.0 + 0.7 * gDark) * gHead; radiance *= (1.0 + 1.1 * gDark) * gHead;      // the eye gets used to a dark room: black things keep their shape
  { vec3 gr = reflect(-geometryViewDir, geometryNormal); radiance += gHead * gDark * (vec3(0.60, 0.65, 0.72) * smoothstep(-0.10, 0.38, gr.y) * (0.72 - 0.60 * smoothstep(0.38, 0.92, gr.y)) + vec3(0.31, 0.33, 0.36) * smoothstep(-0.35, -0.95, gr.x) * smoothstep(-0.6, 0.4, gr.y) + vec3(0.20, 0.205, 0.21) * smoothstep(0.1, 0.8, gr.z) * smoothstep(-0.8, 0.2, gr.y)); }
  #if NUM_HEMI_LIGHTS > 0
  if (gGold > 0.0) { float nr = smoothstep(1.6, 0.8, vViewPosition.z), bl = smoothstep(0.24, 0.40, material.roughness), rg = material.roughness; vec3 rr = normalize(reflect(-geometryViewDir, geometryNormal) + nr * uGoldB.x * (-vViewPosition - vec3(0.05, -0.10, -0.42)));
    float env; vec3 lampR; vec3 rw = uP_m * rr; env = gunPlace(rw, rg, lampR); float body = gGold * nr * smoothstep(0.62, 0.96, dot(rr, vec3(0.0, -0.28, 0.96))), night = mix(uGoldN.z * uGoldK + (1.6 - uGoldN.z * uGoldK) * gLamp, 0.74, smoothstep(uGoldN.x, uGoldN.y, envMapIntensity));
    gUpw = (uP_m * geometryNormal).y; gNight = (1.0 - smoothstep(uGoldN.x, uGoldN.y, envMapIntensity)) * (1.0 - uP_roof) * (1.0 - gLamp); env *= (1.0 + mix(0.38, -0.30, gNight) * smoothstep(0.30, 0.55, gUpw) * (1.0 - smoothstep(0.84, 0.96, gUpw))) * (1.0 - 0.30 * gNight * (1.0 - gEdge));      // the slope over the flank looks into the open sky: the brightest line of the gun
    float dn = smoothstep(0.12, -0.40, rw.y); vec3 amb = (irradiance + iblIrradiance) * RECIPROCAL_PI;
    #if NUM_DIR_LIGHTS > 0
    amb += directionalLights[0].color * (0.05 * gLamp);
    #endif
    float az = 0.0; if (uGoldK < 1.001) { az = atan(rw.z, rw.x); float up = smoothstep(0.45, 0.58, vGunN.y) * smoothstep(0.40, 0.52, abs(vGunN.x)), fl = smoothstep(0.80, 0.95, abs(vGunN.x)) * bl, c = (vGunP.y > 0.050 ? vGunP.y - 0.0620 : vGunP.y - 0.0378) / 0.0040;
      float at = c + uGoldL.y * sin(2.0 * az + 7.0 * vGunP.z), hair = exp(-at * at * 14.0), shy = 1.0 - 0.6 * gNight;
      env *= mix(1.0, 0.80 + uGoldL.x * (1.0 + 0.9 * uP_roof) * hair, up * (1.0 - gEdge) * shy) * (1.0 + uGoldL.z * (1.0 + 0.6 * uP_roof) * fl * shy * mix(0.7, 1.25, smoothstep(0.2, 0.6, vGunN.x)) * sin(az + 11.0 * vGunP.z + 0.8)); env += uP_roof * up * (1.0 - gEdge) * (0.22 + 1.5 * hair); }      // the drawn slope over the flank carries one long, narrow streak that wanders across it as one turns; the blasted flank grows light and dark in one slow wave from end to end
    { if (gLamp > 0.0) { float hill = 0.5 + 0.5 * dot(rw, uP_l0.xyz); hill *= sqrt(max(hill, 0.0)); env *= mix(1.0, mix(1.0 - uGoldG.z, 1.0 + 0.35 * uGoldG.z, hill), gLamp * (1.0 - uP_roof)); } if (uGoldK < 1.001) env = mix(env, max(env, uGoldF.w * 2.0), gEdge * (1.0 - 0.45 * bl) * (1.0 - gNight) * (1.0 - gLamp)); radiance *= mix(vec3(1.0), vec3(1.05, 0.97, 0.80), gGold * dn * uGoldG.w * (1.0 - gLamp) * (1.0 - gNight) * (1.0 - uP_roof)); }      // the ground answers the lamp and the night sky; the light lies on the side of the lamp; a polished edge is one unbroken line
    vec3 deep = vec3(1.0); if (uGoldK < 1.001) { env *= mix(1.0, uGoldD.y + 1.9 * pow(0.5 + 0.5 * cos(4.0 * az + 1.0), 6.0), uP_roof * gGold * bl); float lo = uGoldD.x * (1.0 - 0.6 * gNight) * (1.0 - 0.5 * gLamp), e2 = sqrt(env * env + lo * lo); deep = mix(vec3(1.06, 0.95, 0.70), vec3(1.0), clamp(env / max(e2, 1e-4), 0.0, 1.0)); env = e2; }      // gold never goes out: what it shows of a dark place is gold seen in gold, amber
    radiance *= mix(1.0, env * night, gGold) * mix(vec3(1.0), deep, gGold) * (uGoldK < 1.001 ? mix(vec3(1.0), vec3(1.03, 0.98, 0.74), uP_roof * gGold * bl) : vec3(1.0)) * mix(vec3(1.0), gKey, gGold * gLamp); radiance += lampR * gGold * gHead + amb * (gGold * gHead * dn * (uGoldG.x * gLamp + uGoldG.y * gNight)); radiance *= mix(1.0, uGoldB.y, body) * mix(vec3(1.0), uGoldB.z * mix(vec3(1.0), vec3(1.0, 0.90, 0.70), uGoldB.w), gGold * bl); }
  { vec3 sk = hemisphereLights[0].skyColor, gd = hemisphereLights[0].groundColor; float a = sk.x + sk.y + sk.z, b = gd.x + gd.y + gd.z, up = dot(geometryNormal, hemisphereLights[0].direction) * clamp((a - b) / max(a + b, 1e-4) * 1.25, -1.0, 1.0), k = mix(uTop.x * (1.0 + 1.3 * gDark), uTop.y, smoothstep(-0.15, 0.95, up));      // on the moon the light comes back from the ground
    irradiance = mix(irradiance, vec3(dot(irradiance, vec3(0.2126, 0.7152, 0.0722))) * vec3(1.02, 1.0, 0.95), uMood.x) * k * gKey; radiance *= mix(k, 1.0, 0.25 + 0.75 * gDrop); }
  #endif
  radiance = mix(radiance, vec3(dot(radiance, vec3(0.2126, 0.7152, 0.0722))) * vec3(1.02, 1.0, 0.95), uMood.x) * gEnv * gKey; material.specularF90 = gGraze / max(gEnv, 1e-3); material.specularColor = mix(material.specularColor, vec3(0.04), step(metalnessFactor, 0.999));`);
  if (this?.userData.steel) steelShader(sh);
  if (this?.userData.paint) paintShader(sh, this.userData.paint);
}

/** The material of a baked gun, with the grain added. */
function gunMaterial(m) {
  m.userData.gun = true; m.onBeforeCompile = skinShader; m.customProgramCacheKey = () => (m.userData.paint ? 'gun-paint' + (m.userData.paint.emissiveMap ? 'g' : '') : 'gun') + (m.userData.steel ? '-steel' : ''); return m;
}

// ---------------- blades ----------------
// Bare steel shows nothing but its surroundings, and no ground face is truly flat: what it shows lies across it in bands. One rule for all three blades:
//   the pane of sky in the reflection covers about a third of the length and has soft borders on a satin face, sharper ones on the slope; the rest of the face looks at the ground;
//   the bands are tied to the world and to the turn of the hand: a few degrees of the wrist and they run along the blade. Flat and slope look different ways, so that theirs never lie side by side;
//   the honed line gives back whatever light there is, always the brightest thing on the blade, at night the only one.
// x: face away from the sky · y: face in the band · z: the honed line (all as shares of the light a white card would give back there) · w: share left at night
const STEEL_LOOK = GUN_LOOK.steel = { value: new THREE.Vector4(0.33, 1.05, 1.25, 0.50) }, STEEL_BAND = GUN_LOOK.steelB = { value: new THREE.Vector4(0.80, 1.60, 5.2, 0.34) };      // bands: turns of the pattern per radian to the side, per unit up; per metre of blade; share of the length in the sky
const STEEL_BLADES = /^melee:(knife|balisong|oboro)$/;
function steelShader(sh) {
  sh.uniforms.uSteel = STEEL_LOOK; sh.uniforms.uSteelB = STEEL_BAND;
  sh.fragmentShader = 'uniform vec4 uSteel, uSteelB; float gSteel = 0.0, gHone = 0.0, gBand = 0.0, gSky = 0.0;\n' + sh.fragmentShader.replace('#include <lights_physical_fragment>', `{ float hi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), lo = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)); gSteel = smoothstep(0.50, 0.74, metalnessFactor) * (1.0 - smoothstep(0.42, 0.68, 1.0 - lo / max(hi, 1e-3))) * (1.0 - gDrop); } gHone = gSteel * smoothstep(0.27, 0.19, roughnessFactor);
  diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) * vec3(0.965, 1.0, 1.055), 0.85 * gSteel);      // no beige: bare steel is grey, a shade to the blue
  #include <lights_physical_fragment>`).replace('  if (gGold > 0.0) { float nr = ', `  if (gSteel > 0.0) { vec3 rr = uP_m * reflect(-geometryViewDir, normalize(mix(normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), geometryNormal, 0.35))); float rg = material.roughness, e = mix(0.05, 0.22, smoothstep(0.15, 0.50, rg));
    float ph = atan(rr.z, rr.x) * uSteelB.x + rr.y * uSteelB.y + (vGunP.z + 0.55 * vGunP.y) * uSteelB.z, t = abs(fract(ph) - 0.5) * 2.0, t2 = abs(fract(ph * 2.0 + 0.31) - 0.5) * 2.0;      // t: 0 in the middle of the band, 1 half way to the next
    gBand = max(1.0 - smoothstep(uSteelB.w - e, uSteelB.w + e, t), 0.38 * (1.0 - smoothstep(0.10, 0.10 + e, t2)));
    vec3 lw = vec3(0.2126, 0.7152, 0.0722), sky = hemisphereLights[0].skyColor;
  #ifdef USE_ENVMAP
    sky += getIBLIrradiance(hemisphereLights[0].direction);
  #endif
    float dk = smoothstep(0.08, 0.34, envMapIntensity), up = smoothstep(-0.9, 0.6, rr.y), wh = dot(irradiance + iblIrradiance, lw) * RECIPROCAL_PI, ws = gSky = max(wh, 0.85 * dot(sky, lw) * RECIPROCAL_PI), face = mix(uSteel.x * mix(wh, ws, 0.5), uSteel.y * ws, gBand) * mix(0.80, 1.05, up);      // what lies in the band comes from the sky, whichever way the face looks
    vec3 cool = mix(vec3(0.72, 0.95, 1.40), vec3(0.98, 1.0, 1.03), dk); radiance = mix(radiance, cool * mix(face * mix(uSteel.w, 1.0, dk), uSteel.z * mix(wh, ws, 0.6), gHone), gSteel); }
  if (gGold > 0.0) { float nr = `).replace('  float sp = dot(reflectedLight.directSpecular + ', `  if (gSteel > 0.0) { vec3 ds = reflectedLight.directSpecular; ds = mix(ds, dot(ds, lm) * vec3(0.98, 1.0, 1.02), 0.7); reflectedLight.directSpecular = mix(reflectedLight.directSpecular, ds * mix(mix(0.22, 1.0, gBand), 1.0, gHone), gSteel); float w = gSky;
  #if NUM_DIR_LIGHTS > 0
    w += 0.35 * dot(directionalLights[0].color, lm) * RECIPROCAL_PI;
  #endif
    gc = mix(gc, max(w, 1e-5) * mix(0.62, 1.5, gHone), gSteel); }      // the sun too lies on a face in bands: bright steel, not white paper
  float sp = dot(reflectedLight.directSpecular + `);
}

// ---------------- skins: the pattern lies under the wear ----------------
// _micro.w: brightness of the bare finish (sqrt, ×2) of parts that take paint, 0 = keeps its own finish (brass, rubber, glass, polished steel)
function paintShader(sh, P) {
  Object.assign(sh.uniforms, { uPaint: { value: P.map }, uPaintR: { value: P.roughness }, uPaintM: { value: P.metalness }, uPaintK: { value: P.userData.tile || 4.5 } }); if (P.emissiveMap) Object.assign(sh.uniforms, { uGlow: { value: P.emissiveMap }, uGlowC: { value: P.emissive.clone().multiplyScalar(P.emissiveIntensity) } });
  sh.fragmentShader = ('uniform sampler2D uPaint; uniform float uPaintR, uPaintM, uPaintK;\n' + (P.emissiveMap ? 'uniform sampler2D uGlow; uniform vec3 uGlowC;\n' : '') + 'vec2 gPaintUV; float gPaint;\n' + sh.fragmentShader)
    .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
  { vec3 a = abs(vGunN); gPaintUV = (a.x > a.y && a.x > a.z ? vGunP.zy : a.y > a.z ? vGunP.xz : vGunP.xy) * uPaintK; float b = vMicro.w * vMicro.w * 0.25; gPaint = 0.0;
    if (b > 0.0005) { float l = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)), bare = smoothstep(0.35, 0.75, metalnessFactor) * smoothstep(b * 2.2, b * 5.0, l); gPaint = 1.0 - bare;
      vec3 c = texture2D(uPaint, gPaintUV).rgb * clamp(mix(1.0, l / b, 0.75), 0.25, 1.5); diffuseColor.rgb = mix(c, diffuseColor.rgb, bare); roughnessFactor = mix(clamp(uPaintR + (roughnessFactor - 0.5) * 0.7, 0.08, 1.0), roughnessFactor, bare); metalnessFactor = mix(uPaintM, metalnessFactor, bare); } }`);
  if (P.emissiveMap) sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += texture2D(uGlow, gPaintUV).rgb * uGlowC * gPaint;');
}
const PAINTED = new WeakMap();
/** A painted copy of a baked gun material, or null when this material is not one (skins.js then paints it the old way). main: the skin's own material. */
export function paintedGun(m, id, main) {
  if (!m.userData.gun || m.userData.paint) return null;
  let by = PAINTED.get(m); if (!by) PAINTED.set(m, by = {}); if (by[id]) return by[id];
  const c = m.clone(); c.userData = { ...m.userData, paint: main }; gunMaterial(c); c.name = m.name; return by[id] = c;
}

// ---------------- glass ----------------
// Both lenses write light (reflection, dot) and let the scene behind through by the amount in alpha.
const TUBE = { transparent: true, forceSinglePass: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
// The aiming marks. a: direction of the eye's ray across the bore (tangent), px: one pixel in the same measure. rgb: light, a: how much of what lies behind is hidden, so that red stays red before a bright sky
const RETICLE = `
vec4 gunDot(vec2 a, float px) { float r = max(0.0012, 1.7 * px), q = length(a), k = 1.0 - smoothstep(r - 0.7 * px, r + 0.7 * px, q); return vec4(vec3(1.0, 0.05, 0.03) * (k * 2.4 + 0.10 * exp(-q / (1.6 * r))), 0.8 * k); }
vec4 gunRing(vec2 a, float px) {      // as in a real holographic sight: ring of 65 minutes, a point in its middle, three short marks
  float R = 0.0107, w = max(0.00034, 0.85 * px), h = 0.65 * px, q = length(a), k = 1.0 - smoothstep(w - h, w + h, abs(q - R)); vec2 b = abs(a);
  k = max(k, (1.0 - smoothstep(w - h, w + h, min(b.x, b.y))) * step(R, q) * step(q, R * 1.32) * step(a.y, 0.004)); float r = max(0.0006, 1.35 * px); k = max(k, 1.0 - smoothstep(r - h, r + h, q));
  float sp = fract(sin(dot(floor(a / max(px, 0.0003)), vec2(12.9898, 78.233))) * 43758.5453); return vec4(vec3(1.0, 0.030, 0.022) * (k * (1.8 + 1.1 * sp) + 0.05 * exp(-abs(q - R) / (2.2 * w))), 0.75 * k); }
`;
function glassMaterial(kind) {
  const front = kind !== 'rear' && kind !== 'pane', flat = kind === 'holo' || kind === 'pane', ret = kind === 'holo' ? 2 : kind === 'front' ? 1 : 0, m = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.04, metalness: 0, side: THREE.DoubleSide, ...TUBE }); m.name = 'optic_' + kind; m.userData.glass = true; m.userData.ret = ret;
  m.userData.outlineParameters = { visible: false };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDot = GUN_LOOK.dot; sh.uniforms.uFace = LEVEL.face;
    sh.vertexShader = 'varying vec2 vRim;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vRim = uv;');
    sh.fragmentShader = ('uniform float uDot; uniform vec3 uFace; uniform mat4 modelViewMatrix; varying vec2 vRim;\n' + (ret ? RETICLE : '') + sh.fragmentShader).replace('#include <opaque_fragment>', `
  mat3 mv = mat3(modelViewMatrix), ax = mat3(normalize(mv[0]), normalize(mv[1]), normalize(mv[2])); vec3 ray = normalize(-vViewPosition) * ax; float rim = ${flat ? 'max(abs(vRim.x * 2.0 - 1.0), abs(vRim.y * 2.0 - 1.0))' : 'length(vRim * 2.0 - 1.0)'}, away = step(ray.z, 0.0);      // away: looked through from behind
  float nv = saturate(abs(dot(normal, normalize(vViewPosition)))), fr = pow(1.0 - nv, 4.0);
  vec3 coat = ${flat ? 'mix(vec3(0.80, 1.0, 0.91), vec3(1.0, 0.93, 1.0), fr)' : front ? 'mix(mix(vec3(2.5, 0.52, 0.27), vec3(0.9, 0.5, 2.2), fr), vec3(0.9, 1.1, 1.3), 0.35 * away)' : 'mix(vec3(0.75, 1.15, 1.5), vec3(1.5, 1.0, 0.8), fr)'};
  vec3 bk = reflect(-normalize(vViewPosition), normal * (dot(normal, vViewPosition) < 0.0 ? -1.0 : 1.0)); float me = smoothstep(0.42, 0.90, bk.z);      // seen from behind, a pane mirrors the dark shape of the shooter
  vec3 refl = totalSpecular * coat * ${flat ? '1.5 * (1.0 - 0.93 * me)' : front ? 'mix(2.6, 0.5 * (1.0 - 0.8 * me), away)' : '0.8 * (1.0 - 0.8 * me)'};
  ${flat ? '' : `{ vec3 v = normalize(vViewPosition), r1 = reflect(-v, normal) * ax; float open = 1.0 - smoothstep(0.78, 1.12, length(vRim * 2.0 - 1.0 + r1.xy / max(abs(r1.z), 0.05) * ${front ? '0.55' : '0.35'})); refl *= mix(0.10, 1.0, open);      // the lens sits back in its hood: near the rim it reflects the dark wall
  #ifdef USE_ENVMAP
  vec3 a2 = ax[2] * (dot(ax[2], normal) < 0.0 ? -1.0 : 1.0), n2 = normalize(a2 * 3.0 - normal * 2.0); r1 = reflect(-v, n2) * ax; open = 1.0 - smoothstep(0.66, 1.0, length(vRim * 2.0 - 1.0 + r1.xy / max(abs(r1.z), 0.05) * ${front ? '0.7' : '0.45'}));
  refl += getIBLRadiance(v, n2, 0.08) * (0.05 + 0.4 * fr) * vec3(0.30, 0.95, 1.30) * open * (1.0 - 0.7 * away);      // the glass behind it, hollow the other way: a second, cooler picture upside down
  #endif
  }`}
  ${kind === 'rear' ? `{ vec2 p = vRim * 2.0 - 1.0; float q = length(p), s = dot(p / max(q, 1e-3), normalize(vec2(-0.55, 0.83)));      // held at the hip the eyepiece shows a sickle of sky along its upper rim and a cool bloom of the coating: glass, not a hole
    refl += (irradiance + iblIrradiance) * (1.0 - uFace.y) * (vec3(0.34, 0.44, 0.56) * smoothstep(0.58, 0.80, q) * smoothstep(0.96, 0.84, q) * smoothstep(0.25, 0.95, s) + vec3(0.030, 0.052, 0.085) * smoothstep(1.0, 0.1, length(p - vec2(-0.22, 0.34))) + vec3(0.10, 0.05, 0.12) * smoothstep(0.62, 0.78, q) * smoothstep(0.90, 0.80, q) * smoothstep(0.55, 0.98, -s)); }` : ''}
  float pass = ${front ? '0.89' : '0.90'} * (1.0 - ${flat ? '0.5 * smoothstep(0.95, 1.0, rim)' : '0.35 * smoothstep(0.86, 1.0, rim)'}) * (1.0 - 0.5 * fr);
  vec3 light = refl;
  ${ret ? `if (uDot > 0.0 && ray.z < -0.2) { vec2 a = ray.xy / -ray.z; vec4 mark = ${ret > 1 ? 'gunRing' : 'gunDot'}(a, max(0.7 * length(fwidth(a)), 1e-5)); pass *= 1.0 - mark.a * uDot; light += mark.rgb * uDot; }` : ''}
  gl_FragColor = vec4(light, pass);`);
  };
  m.customProgramCacheKey = () => 'optic_' + kind; return m;
}
const GLASS = {};
/** holo: flat pane with the ring of a holographic sight · pane: flat pane · front: objective with the red dot · window: the same without a dot (magnifiers, scopes) · rear: eyepiece */
export const opticGlass = (kind) => GLASS[kind] ||= glassMaterial(kind);
/** While GunPass softens near parts, panes with a reticle leave out the mark itself and write their own alpha instead: the mark is then drawn there, sharp over whatever is out of focus. */
const stencil = (on) => { GUN_LOOK.dot.value = on ? 0 : 1; for (const k of ['front', 'holo']) if (GLASS[k]) { GLASS[k].blendSrcAlpha = on ? THREE.OneFactor : THREE.ZeroFactor; GLASS[k].blendDstAlpha = on ? THREE.ZeroFactor : THREE.OneFactor; } };

/** Looking down a tube with one eye that never moves leaves a keyhole: the far mouth of a true-length tube is small. While the gun comes up, the optic is
 *  pushed together along the line of sight and its eyepiece stays where it is; from behind this shows only as a wider view. k: 0 hip … 1 aiming.
 *  userData.tube of a node (from the model file): [z of the eyepiece in m, share of the length that is left] */
export function aimTubes(gun, k) {
  if (!gun.tubes) { gun.tubes = []; gun.group.traverse((o) => { if (o.userData.tube) { o.userData.tubeZ = o.position.z; gun.tubes.push(o); } }); }
  for (const o of gun.tubes) { const [z, q] = o.userData.tube, f = 1 + (q - 1) * THREE.MathUtils.smoothstep(k, 0.45, 0.98); if (o.scale.z !== f) { o.scale.z = f; o.position.z = o.userData.tubeZ + z * (1 - f); } }
}

/** Once per loaded model: hang the right material on every part. */
export function dressGunScene(scene, k) {
  const seen = new Set(), sight = !!(scene.getObjectByName('body') && !scene.getObjectByName('muzzle')) && (() => { let y = false; scene.traverse((o) => { y ||= o.material?.name === 'optic_rear'; }); return y; })();      // a sight by itself
  scene.traverse((o) => {
    if (!o.isMesh) return; const m = o.material, n = m?.name || '';
    if (n.startsWith('optic_')) { o.material = opticGlass(n.slice(6)); return; }
    if (n === 'casing' && o.geometry.attributes._micro) {      // see-through magazine: the plastic hides what lies behind it by the alpha of its colour picture, its shine comes on top in full
      if (!seen.has(m)) { seen.add(m); gunMaterial(m); Object.assign(m, { transparent: true, forceSinglePass: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); }
      o.renderOrder = -1; return;
    }
    if (n !== 'gun' || !o.geometry.attributes._micro) return;
    if (!seen.has(m)) { seen.add(m); if (STEEL_BLADES.test(k)) m.userData.steel = true; gunMaterial(m); if (sight) (m.defines ||= {}).OPTIC = ''; m.userData.allGold = k === 'sniper_ssg08'; if (m.userData.allGold) { (m.defines ||= {}).SOFTB = '0.9'; m.defines.GOLDALL = ''; m.defines.BALL = 'vec3(0.047, -0.0394, 0.040)'; } }
  });
}

// ---------------- smooth edges, soft near parts ----------------
const FULL = 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const flat = (frag, uniforms, o) => new THREE.ShaderMaterial({ uniforms, vertexShader: FULL, fragmentShader: frag, depthTest: false, depthWrite: false, blending: THREE.NoBlending, ...o });
const copy = () => flat('uniform sampler2D t; varying vec2 u; void main() { gl_FragColor = vec4(texture2D(t, u).rgb, 1.0); }', { t: { value: null } });
// An eye that looks at the target sees the parts right in front of it out of focus, and the front sight behind the glass of an optic as a faint blur. Every texel of the gun is
// spread over a disc; what the disc of an edge leaves free shows the world picture this is blended onto. t: gun over world, d: its depth (1 = no gun there).
// C: blur per 1/m · 1/distance of what is sharp · radius of parts beyond the optic · where those begin. The aiming mark is drawn last and stays sharp (uKind 1 point, 2 ring; uB: axes of the optic, uT: tangents of half the field of view).
// Two goes: SOFT gathers the blurred parts (oF: their light, how much they cover · oG: what lies behind their edges, how much of that is gun). Its taps are turned from pixel to pixel, which alone
// leaves a woven grain on bright paint. MIX takes the mean of 3 × 3 pixels, over which the turns even out, and only then lays it over the parts in focus, which stay untouched.
const COC = `uniform sampler2D t, d; uniform vec2 px; uniform vec4 C; uniform float Rm, n, f; varying vec2 u;
float coc(vec2 q) { float z = texture2D(d, q).x; if (z >= 1.0) return -1.0; float i = (f - z * (f - n)) / (n * f); return min(Rm, C.x * max(0.0, i - C.y) + C.z * smoothstep(C.w, C.w + 0.25, 1.0 / i)); }
`;
const SOFT = COC + `layout(location = 0) out vec4 oF; layout(location = 1) out vec4 oG;
void main() {
  float r0 = coc(u), R = r0; for (int i = 0; i < 18; i++) { float a = float(i) * 0.5236 + (i > 11 ? float(i) * 0.5236 : 0.0); R = max(R, coc(u + vec2(cos(a), sin(a)) * px * (i > 11 ? min(Rm, 2.4 * Rm / 15.0) : Rm * (i % 2 == 0 ? 0.95 : 0.5)))); }
  oF = oG = vec4(0.0); if (R < 0.75) return;
  R = min(R + 1.0, Rm); float a = 6.2832 * fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), A = 0.0, ng = 0.0, nw = 0.0; vec3 F = vec3(0.0), G = vec3(0.0);      // the taps lie closer together near the middle (each counts for the area it stands for): beside a very soft part, one that is only a little soft would else be hit by one tap or none, and its edge break up into dots
  for (int i = 0; i < TAPS; i++) {
    float x = (float(i) + 0.5) / float(TAPS), r = R * pow(x, 0.9), ar = 1.8 * pow(x, 0.8); vec2 q = u + vec2(cos(a), sin(a)) * r * px; a += 2.39996; float rs = coc(q); vec3 c = texture2D(t, q).rgb;
    if (rs > 0.75) { float w = ar * clamp(rs - r + 1.0, 0.0, 1.0) / (rs * rs); F += w * c; A += w; }
    if (rs < r0 - 1.0) { if (rs < 0.0) nw += ar; else { G += c * ar; ng += ar; } }      // what lies behind the edge: world, or a farther part of the gun
  }
  float s = R * R / float(TAPS), far = ng + nw; F *= s; A *= s; if (A > 1.0) { F /= A; A = 1.0; }
  if (r0 > 0.75 && A > 0.0) { float m = max(A, 1.0 - 2.0 * far / float(TAPS)); F *= m / A; A = m; }      // no world shining through the middle of a part
  float b = ng / max(0.05, far); oF = vec4(F, A); oG = vec4(b * G / max(0.05, ng), b);
}`;
const MIX = RETICLE + COC + `uniform sampler2D tF, tG; uniform vec2 uT; uniform float uKind; uniform mat3 uB;
vec4 mark = vec4(0.0);
void put(vec3 c, float world) { gl_FragColor = vec4(c * (1.0 - mark.a) + mark.rgb, world * (1.0 - mark.a)); }
void main() {
  vec4 g0 = texture2D(t, u); vec3 c0 = g0.rgb; if (uKind > 0.5 && g0.a < 0.995) { vec3 r = vec3((u * 2.0 - 1.0) * uT, -1.0) * uB; if (r.z < -0.2) { r.xy /= -r.z; float p = 2.0 * uT.y * px.y; mark = (uKind > 1.5 ? gunRing(r.xy, p) : gunDot(r.xy, p)) * smoothstep(0.995, 0.965, g0.a); } }
  float r0 = coc(u), e = r0 < 0.75 ? 1.0 : min(1.0, (r0 - 0.75) * 0.5), m = 0.0; vec4 F = vec4(0.0), G = vec4(0.0);      // e: a part only just out of focus is not made softer than it is
  for (int i = 0; i < 9; i++) { vec2 q = u + vec2(float(i % 3 - 1), float(i / 3 - 1)) * px * e; vec4 a = texture2D(tF, q); F += a; G += texture2D(tG, q) * a.a; m += a.a; }
  F /= 9.0; G /= max(m, 1e-4); if (F.a < 1e-4) { gl_FragColor = vec4(c0 * (1.0 - mark.a) + mark.rgb, 0.0); return; }
  float k = 1.0 - smoothstep(0.75, 2.0, r0);
  if (r0 < 0.0 && g0.a > 0.2 && max(max(coc(u + vec2(px.x, 0.0)), coc(u - vec2(px.x, 0.0))), max(coc(u + vec2(0.0, px.y)), coc(u - vec2(0.0, px.y)))) > 2.0) k = 0.0;      // smoothed edge of a blurred part: the picture shows a trace of it, its depth does not
  put(F.rgb + (1.0 - F.a) * (k * c0 + (1.0 - k) * G.rgb), (1.0 - F.a) * (1.0 - k) * (1.0 - G.a));
}`;
/** Draws the first-person scene (hands, guns) with several samples per pixel over the finished picture of the world: rails, vents and knurls
 *  are finer than a pixel and would break up into dots. samples(): 0 = straight into the picture as before. near(): 0..1, how far the eye is on the
 *  sights (what is not in focus goes soft). wet(): 0..1, how hard it rains on the hands. aim(): 0..1, the gun is at the eye. frame(): gun-frame.js, how far back the camera stands and what is in focus. Only the part of the picture that hands and gun cover is worked on. */
export class GunPass extends RenderPass {
  constructor(scene, camera, samples = () => 4, near = () => 0, wet = () => 0, aim = () => 0, frame = () => null) {
    super(scene, camera); this.samples = samples; this.near = near; this.wet = wet; this.aim = aim; this.frame = frame; this.t = 0; this.rt = null; this.needsSwap = false; this.cut = true; this.copy = copy();
    const U = { t: { value: null }, d: { value: null }, tF: { value: null }, tG: { value: null }, px: { value: new THREE.Vector2() }, uT: { value: new THREE.Vector2() }, C: { value: new THREE.Vector4() }, uKind: { value: 0 }, uB: { value: new THREE.Matrix3() }, Rm: { value: 1 }, n: { value: 0.01 }, f: { value: 10 } };
    this.gather = flat(SOFT, U, { defines: { TAPS: 48 }, glslVersion: THREE.GLSL3 }); this.soft = flat(MIX, U, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); this.haze = null;
    this.quad = new FullScreenQuad(this.copy); this.back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), copy()); this.back.frustumCulled = false; this.back.renderOrder = -1e9;      // the world, laid under the gun in the same go
  }
  free() { this.rt?.depthTexture?.dispose(); this.rt?.dispose(); this.rt = null; this.haze?.dispose(); this.haze = null; }
  setSize(w, h) { this.rt?.setSize(w, h); this.haze?.setSize(w, h); }
  dispose() { this.free(); this.copy.dispose(); this.soft.dispose(); this.gather.dispose(); this.quad.dispose(); this.back.geometry.dispose(); this.back.material.dispose(); }
  render(renderer, write, read) { this.soak(); level(GUN_LOOK.hand); LEVEL.face.value.y = GUN_LOOK.head * this.aim(); LEVEL.face.value.z = this.camera.position.z; this.draw(renderer, read); level(GUN_LOOK.world); LEVEL.face.value.y = LEVEL.face.value.z = 0; }
  soak() { const t = performance.now() / 1000, dt = this.t ? Math.min(1, t - this.t) : 1e3, w = GUN_LOOK.wet ?? this.wet(), v = LEVEL.wet; this.t = t; v.value += (w - v.value) * (1 - Math.exp(-dt / (w > v.value ? 5 : 40))); if (v.value < 0.004) v.value = 0; }      // wet in a few seconds, dry again in a minute or two
  /** depth(): whether the pass behind this one (AOPass) wants the distances; then target = where they are, box = the pixels they are good for (null = all). */
  draw(renderer, read) {
    this.target = this.box = null; const deep = !this.renderToScreen && !!this.depth?.(), S = this.scene, cam = this.camera, auto = renderer.autoClear, n = this.renderToScreen ? 0 : this.samples(); let near = this.renderToScreen ? 0 : this.near() * GUN_LOOK.near; if (near < 0.02) near = 0; renderer.autoClear = false;
    if (!n && !near) { this.free(); renderer.setRenderTarget(this.renderToScreen ? null : read); renderer.clearDepth(); renderer.render(S, cam); renderer.autoClear = auto; if (deep && read.depthTexture) this.target = read; return; }
    const W = read.width, H = read.height; if (this.rt && this.rt.samples !== n) this.free();
    if (!this.rt) { this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: n, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) }); this.rt.texture.name = 'gun'; }
    const rt = this.rt, own = S.matrixWorldAutoUpdate; if (rt.width !== W || rt.height !== H) rt.setSize(W, H);
    if (cam.parent === null) cam.updateMatrixWorld(); S.updateMatrixWorld(); const c = this.cut ? this.cover(W, H) : null; if (c === 0) { renderer.autoClear = auto; return; }
    for (const t of [rt, read]) { t.scissorTest = !!c; if (c) t.scissor.set(...c); else t.scissor.set(0, 0, t.width, t.height); }
    rt.resolveDepthBuffer = near > 0 || deep; if (deep) { this.target = rt; this.box = c; } this.back.material.uniforms.t.value = read.texture; S.children.unshift(this.back); S.matrixWorldAutoUpdate = false; renderer.setRenderTarget(rt); renderer.clearDepth();
    if (near) stencil(true); try { renderer.render(S, cam); } finally { if (near) stencil(false); S.children.splice(S.children.indexOf(this.back), 1); S.matrixWorldAutoUpdate = own; }
    if (near) {
      const U = this.soft.uniforms, k = H / 1080, P = cam.projectionMatrix.elements, F = this.frame(), q = P[5] * 0.488 * k * near; let o = null; S.traverseVisible((x) => { if (x.material?.userData?.ret) o = x; }); _m.copy(cam.matrixWorld).invert(); U.t.value = rt.texture; U.d.value = rt.depthTexture; U.px.value.set(1 / W, 1 / H); U.uT.value.set(1 / P[0], 1 / P[5]); U.Rm.value = (F?.focus && !F.beyond ? GUN_LOOK.wide : 15) * k; U.n.value = cam.near; U.f.value = cam.far;
      if (F?.focus) U.C.value.set((F.beyond ? 1.15 : GUN_LOOK.pupil) * q, 1 / F.focus, F.beyond ? 2.6 * k * near : 0, F.beyond || 9); else U.C.value.set(1.28 * q, 3.33, 0, 9);
      U.uKind.value = o ? o.material.userData.ret : 0; if (o) { _w.multiplyMatrices(_m, o.matrixWorld).extractBasis(_a, _b, _s); U.uB.value.set(..._a.normalize().toArray(), ..._b.normalize().toArray(), ..._s.normalize().toArray()).transpose(); }
      const h = this.haze ||= new THREE.WebGLRenderTarget(W, H, { count: 2, type: THREE.HalfFloatType, depthBuffer: false }); if (h.width !== W || h.height !== H) h.setSize(W, H);
      h.scissorTest = !!c; if (c) h.scissor.set(Math.max(0, c[0] - 1), Math.max(0, c[1] - 1), c[2] + 2, c[3] + 2); else h.scissor.set(0, 0, W, H); this.quad.material = this.gather; renderer.setRenderTarget(h); this.quad.render(renderer); U.tF.value = h.textures[0]; U.tG.value = h.textures[1];
    } else this.copy.uniforms.t.value = rt.texture;
    this.quad.material = near ? this.soft : this.copy; renderer.setRenderTarget(read); this.quad.render(renderer); read.scissorTest = rt.scissorTest = false; read.scissor.set(0, 0, W, H); renderer.autoClear = auto;
  }
  /** The box of pixels hands and gun lie in: [x, y, w, h] from the lower left, null = everywhere, 0 = nothing to draw. */
  cover(W, H) {
    const cam = this.camera, near = -cam.near, P = cam.projectionMatrix.elements; let x0 = 9, y0 = 9, x1 = -9, y1 = -9, any = 0, all = 0; _m.copy(cam.matrixWorld).invert();
    const see = (a, b, r) => {      // a stretch of arm or an edge of a box, r thick, cut at the near plane
      if (a.z > near && b.z > near) return; for (let s = 0; s < (a === b ? 1 : 2); s++) { const p = s ? b : a, q = s ? a : b;
        let x = p.x, y = p.y, z = p.z; if (z > near) { const k = (near - q.z) / (z - q.z); x = q.x + (x - q.x) * k; y = q.y + (y - q.y) * k; z = near; }
        const w = -z, u = (P[0] * x + P[8] * z) / w, v = (P[5] * y + P[9] * z) / w, ru = P[0] * r / w, rv = P[5] * r / w; x0 = Math.min(x0, u - ru); x1 = Math.max(x1, u + ru); y0 = Math.min(y0, v - rv); y1 = Math.max(y1, v + rv); any = 1; } };
    const walk = (o) => {
      if (!o.visible || all) return;
      if (o.isSkinnedMesh) { const B = o.skeleton.bones; for (const b of B) { _a.setFromMatrixPosition(b.matrixWorld).applyMatrix4(_m); if (b.parent?.isBone) _b.setFromMatrixPosition(b.parent.matrixWorld).applyMatrix4(_m); else _b.copy(_a); see(_a, _b, 0.11); } }
      else if (o.isSprite) { _a.setFromMatrixPosition(o.matrixWorld).applyMatrix4(_m); _s.setFromMatrixScale(o.matrixWorld); see(_a, _a, Math.max(_s.x, _s.y)); }
      else if (o.isMesh || o.isPoints || o.isLine) {
        const g = o.geometry; if (g.drawRange.count === 0) return; if (!g.boundingBox) g.computeBoundingBox(); const k = g.boundingBox;
        if (o.isPoints || o.isInstancedMesh || (o.frustumCulled === false && !o.parent?.isBone) || !isFinite(k.min.x)) { all = 1; return; }      // trails and sparks change shape all the time
        _w.multiplyMatrices(_m, o.matrixWorld);
        for (let i = 0; i < 8; i++) _c[i].set(i & 1 ? k.max.x : k.min.x, i & 2 ? k.max.y : k.min.y, i & 4 ? k.max.z : k.min.z).applyMatrix4(_w); let front = true; for (const q of _c) if (q.z > near) front = false;
        if (front) for (const q of _c) see(q, q, 0.002); else for (let i = 0; i < 8; i++) for (const e of [1, 2, 4]) if (!(i & e)) see(_c[i], _c[i | e], 0.002);
      }
      for (const h of o.children) walk(h);
    };
    walk(this.scene); if (all) return null; if (!any) return 0;
    const m = 0.02, X0 = Math.max(0, Math.floor((x0 * 0.5 + 0.5 - m) * W)), Y0 = Math.max(0, Math.floor((y0 * 0.5 + 0.5 - m) * H)), X1 = Math.min(W, Math.ceil((x1 * 0.5 + 0.5 + m) * W)), Y1 = Math.min(H, Math.ceil((y1 * 0.5 + 0.5 + m) * H));
    return X1 <= X0 || Y1 <= Y0 ? 0 : [X0, Y0, X1 - X0, Y1 - Y0];
  }
}
const _m = new THREE.Matrix4(), _w = new THREE.Matrix4(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _s = new THREE.Vector3(), _c = Array.from({ length: 8 }, () => new THREE.Vector3());
