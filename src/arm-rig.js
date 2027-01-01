// ============================================================
// GREYZONE — first-person arms (一人称の腕).
// One skinned arm (public/models/arms/arm.glb + webp textures, built by tools/blender/hand.py) used for both hands: the
// left one is its mirror image. 18 bones: hand, forearm, upper arm, three per digit.
//
// A hand is placed by a HOLD {p, q}: where the canonical hand (fingers -Z, palm facing -X, thumb +Y, wrist at the origin;
// the mirror image for a left hand) sits in the space of the thing it holds. Holds come from POSES (rules: object axis,
// side of the palm…) or from GRIPS (arm-grips.js: the same rules seated on the real model by tools/grip-fit.mjs).
// Per frame, for each arm:
//   arm.begin(hold, fingers)      where the hand rests
//   arm.mix(hold2, k, fingers2)   … moved toward something else (magazine, pouch, bolt)
//   arm.end(dt, {trigger, squeeze})   fingers → bones, with a little life in them
//   arm.solve(root)               last: aims forearm + upper arm from a shoulder (two-bone IK), so the wrist bends like one
// Finger angles are absolute flexion in radians (0 = straight): [spread, knuckle, middle, end] per finger and
// [spread, twist, base, knuckle, end] for the thumb.
// ============================================================
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { damp, clamp } from './utils.js';
import { touchMode } from './touch-mode.js';
import { getArmRig } from './weapon-models.js';
import { POSES, FINGERS } from './arm-poses.js';
import { HAND } from './hand-light.js';

// ---- rest skeleton of the model (tools/blender/hand_sdf.py: keep in step)
const REST = { index: [0.17, 0.36, 0.44, 0.26], middle: [0.02, 0.38, 0.48, 0.28], ring: [-0.13, 0.42, 0.50, 0.30], pinky: [-0.30, 0.46, 0.50, 0.30], thumb: [0, 0, 0, 0.26, 0.20] };
export const WRIST = new THREE.Vector3(0, -0.002, 0.006), FORE = new THREE.Vector3(0, -0.10, 1).normalize();
const PALM_X = -0.0165, GRIP_Z = -0.058;      // palm surface / where the axis of a held bar crosses it
export const DIGITS = ['thumb', 'index', 'middle', 'ring', 'pinky'];
// shoulders in view space (camera at the origin, -Z forward; further back than a real body: guns are held far out) and arm lengths
export const SHOULDER = { r: new THREE.Vector3(0.24, -0.36, 0.20), l: new THREE.Vector3(-0.22, -0.38, 0.16) };
export const UPPER = 0.31, LOWER = 0.285;
const FLEX = 1.08, SIDE = 0.60;               // wrist limits (rad): bent toward palm / back, toward thumb / little finger

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), ONE = new THREE.Vector3(1, 1, 1), MIRROR = new THREE.Vector3(-1, 1, 1);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _f = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _m3 = new THREE.Matrix4();

/** Two things the stock shader does not do: a direct light behind a surface must not be caught by the relief of the normal map
 *  (bright specks along the knuckle pads), and cloth loses colour in the dark (HAND.sat, hand-light.js). */
function armShader(s) {
  s.uniforms.uSat = HAND.sat;
  if (this.name === 'sleeve') {      // cloth: the folds deepen where the elbow bends and the forearm turns, and go slack when the arm is straight
    s.uniforms.uDent = HAND.dent;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFold; uniform vec4 uDent;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  if (uDent.w > 0. && determinant(mat3(modelMatrix)) < 0.) { float d = distance(position, uDent.xyz); transformed -= normal * uDent.w * (exp(-d * d / 1.9e-4) + .34 * exp(-d * d / 1.1e-3) - .42 * exp(-pow((d - .034) / .010, 2.))); }`)
      .replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>
{ mat4 F = getBoneMatrix(${BONE.forearm}.), U = getBoneMatrix(${BONE.upper}.), H = getBoneMatrix(${BONE.hand}.); vec3 ax = vec3(0., ${FORE.y.toFixed(4)}, ${FORE.z.toFixed(4)}), f = normalize((F * vec4(ax, 0.)).xyz), u = normalize((U * vec4(ax, 0.)).xyz);
  float along = dot(position, ax), bend = 1. - dot(f, u), turn = 1. - dot(normalize((F * vec4(1., 0., 0., 0.)).xyz), normalize((H * vec4(1., 0., 0., 0.)).xyz)), el = exp(-pow((along - ${(LOWER).toFixed(3)}) / .085, 2.)), wr = 1. - smoothstep(.05, .20, along);
  vec3 w = (bindMatrix * vec4(position, 1.)).xyz; float inner = .5 + .5 * dot(normalize((F * vec4(normal, 0.)).xyz), normalize(u - f + vec3(1e-4)));
  vFold = clamp(.62 + el * (.12 + 1.0 * bend * (.35 + inner)) + wr * min(.35, 1.2 * turn) + .10 * sin(along * 47. + w.x * 60.), .45, 1.25); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFold;')
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * vFold;'))
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{ float d = clamp((vFold - .9) * .55, 0., .5) * (1. - texture2D(aoMap, vAoMapUv).r) * 2.2; reflectedLight.indirectDiffuse *= 1. - min(d, .5); reflectedLight.directDiffuse *= 1. - .5 * min(d, .5); }');
  }
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uSat; vec3 gFace;')
    .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))), diffuseColor.rgb, uSat);')
    .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
void RE_Direct_Arm(const in IncidentLight L, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial mt, inout ReflectedLight r) { IncidentLight l = L; l.color *= smoothstep(-0.04, 0.26, dot(gFace, L.direction)); RE_Direct_Physical(l, p, n, v, cn, mt, r); }
#undef RE_Direct
#define RE_Direct RE_Direct_Arm`)
    .replace('#include <lights_fragment_begin>', 'gFace = nonPerturbedNormal;\n#include <lights_fragment_begin>')
    // cloth has a nap: seen edge on, its fibres catch the light around and draw a soft bright line along the outline (not on the smooth leather)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{ float nv = dot(normal, normalize(vViewPosition)), e = 1. - saturate(nv), seen = smoothstep(-.12, .16, nv);      // seen: a fold whose smoothed normal looks away from the eye gets none of what follows (it went white between thumb and forefinger)
  vec3 around = irradiance;
#ifdef USE_ENVMAP
  around += iblIrradiance;
#endif
  // in the shade the hand still falls into three tones: what faces up is lifted, what faces down is let go (dark cloth and leather only, not the white suit)
  float up = clamp(normal.y * .85 + .25, 0., 1.) * mix(.45, 1., seen), dk = 1. - smoothstep(.10, .22, dot(diffuseColor.rgb, vec3(.333)));
  reflectedLight.indirectDiffuse += around * RECIPROCAL_PI * diffuseColor.rgb * mix(.35, 2.6, dk) * seen * e * e * e * smoothstep(.68, .80, roughnessFactor);      // in step with the cloth's own colour, so it can never go white
  reflectedLight.indirectDiffuse *= mix(mix(.42, .68, up), mix(1.0, 1.9, up * up) + .40 * saturate(normal.z), dk);      // (and what faces the eye gets a little from the face and the shirt; a white suit in the shade must not glow)
  // one glove, one look: however the hand is turned to the lamps, the light on it bends toward a ceiling that belongs to the place; the blue of the sky is held back; under a roof the lamps' warmth is mixed in and the side in the shade falls off
  { float rf = saturate((1. - uSat) / .34) * dk, lim = mix(1.15, .42, rf); reflectedLight.indirectDiffuse *= mix(1., mix(.58, 1.05, up), rf);
    vec3 E = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) / max(diffuseColor.rgb, vec3(.004)); float l = max(dot(E, vec3(.2126, .7152, .0722)), 1e-4), k = mix(1., lim * (1. - exp(-l / lim)) / l, dk); vec3 hue = E / l; float cold = saturate((hue.b - hue.r) * 1.6);
    vec3 t = k * mix(vec3(1.), vec3(1.) / max(hue, vec3(.3)), .60 * cold * dk) * mix(vec3(1.), vec3(1.08, .99, .88), rf); reflectedLight.directDiffuse *= t; reflectedLight.indirectDiffuse *= t; }
  // worn leather never flashes white: its shine stays under the light it sends back anyway
  { float s = max(reflectedLight.directDiffuse.r, max(reflectedLight.directDiffuse.g, reflectedLight.directDiffuse.b)); reflectedLight.directDiffuse *= 1. / (1. + 4.5 * dk * s); }      // a patch of sun between the fingers stays dark leather
  vec3 cap = reflectedLight.directDiffuse * .7; reflectedLight.directSpecular = mix(reflectedLight.directSpecular, min(reflectedLight.directSpecular, cap), dk);
  reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, min(reflectedLight.indirectSpecular, reflectedLight.indirectDiffuse * .9), dk); }`);
}
const BONE = { hand: 0, forearm: 1, upper: 2 };      // their places in the skeleton (checked when the first arm is built)
let MATS = null;
/** Glove and sleeve material of an outfit (textures: public/models/arms/<pre>glove_*.webp, <pre>sleeve_*.webp). */
export function armMats(pre = '') {
  const base = ((import.meta.env && import.meta.env.BASE_URL) || '/') + 'models/arms/' + pre, L = new THREE.ImageLoader();
  const tex = (f, srgb) => {
    const t = new THREE.Texture(); t.flipY = false; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    L.load(base + f + '.webp', (im) => {
      if (touchMode && im.width > 1024) { const c = document.createElement('canvas'); c.width = c.height = 1024; c.getContext('2d').drawImage(im, 0, 0, 1024, 1024); im = c; }      // phones: a quarter of the memory
      t.image = im; t.needsUpdate = true;
    });
    return t;
  };
  const mk = (n, o = {}) => {
    const orm = tex(n + '_orm');
    const m = new THREE.MeshStandardMaterial({ map: tex(n + '_color', true), normalMap: tex(n + '_normal'), aoMap: orm, roughnessMap: orm, roughness: 1, metalness: 0, ...o });
    m.name = n; m.onBeforeCompile = armShader; m.customProgramCacheKey = () => 'arm:' + n; return m;
  };
  return { glove: mk('glove'), sleeve: mk('sleeve', { side: THREE.DoubleSide }) };
}
/** 衣装（src/prestige.js）: 作業服の手袋と袖の色。 */
export function tintArms(color) { const M = armMaterials(); M.glove.color.set(color); M.sleeve.color.set(color); }
/** Work clothes, shared by all arms. Called once at start-up so the images are ready with the model. */
export const armMaterials = () => (MATS ||= armMats());
const ARMS = new Set(); let OUTFIT = null;
/** Dress every arm there is and will be: { glove, sleeve: geometries on the same skeleton, mats, fit(arm) → extra objects } (suit-arm.js), or null for the work clothes. */
export function wear(o) { OUTFIT = o; for (const a of ARMS) a.wear(o); }
export const armReady = () => !!getArmRig();

const v3 = (a) => (a.isVector3 ? a : new THREE.Vector3(a[0], a[1], a[2]));
/** Orthonormal frame (columns a, n, a×n) from an axis and an approximate normal. */
function frame(a, n) {
  const A = _a.copy(a).normalize(), N = _b.copy(n).addScaledVector(A, -n.dot(A)).normalize();
  return new THREE.Matrix4().makeBasis(A.clone(), N.clone(), _c.crossVectors(A, N).clone());
}

/**
 * Hold from a pose rule: { axis: object axis toward the index finger, palm: direction from that axis to the palm, r: radius
 * of the thing, tilt: how diagonally it crosses the palm, cant: its index end lies deeper in the palm than its heel end,
 * up / deep / lift: slide along the palm }. For a left hand the
 * rule is still written in object space; the hand is the mirror image.
 */
export function holdOf(P, left = false) {
  if (P.p && P.q) return P;
  const ax = v3(P.axis).clone(), pn = v3(P.palm).clone(), t = P.tilt ?? 0.42, c = P.cant ?? 0;
  if (left) { ax.x *= -1; pn.x *= -1; }
  const R = frame(ax, pn).multiply(frame(new THREE.Vector3(Math.sin(c), Math.cos(t) * Math.cos(c), -Math.sin(t) * Math.cos(c)), X).transpose());
  const g = new THREE.Vector3(PALM_X - (P.r ?? 0.015) - (P.lift ?? 0), P.up ?? 0, (P.deep ?? 0) + GRIP_Z);
  const p = g.applyMatrix4(R).negate(), q = new THREE.Quaternion().setFromRotationMatrix(R);
  if (left) { p.x *= -1; q.y *= -1; q.z *= -1; }      // conjugated by the x mirror
  return { p, q };
}
export const newHold = () => ({ p: new THREE.Vector3(), q: new THREE.Quaternion() });
/** Hold on an object that itself sits at pos / quat (both in the arm's parent space). */
export function onto(H, pos, quat, out = newHold()) {
  out.p.copy(H.p); out.q.copy(H.q);
  if (quat) { out.p.applyQuaternion(quat); out.q.premultiply(quat); }
  out.p.add(pos);
  return out;
}

const zero = () => ({ thumb: [0, 0, 0, 0, 0], index: [0, 0, 0, 0], middle: [0, 0, 0, 0], ring: [0, 0, 0, 0], pinky: [0, 0, 0, 0] });
export const fingerSet = (f) => (typeof f === 'string' ? FINGERS[f] || FINGERS.relaxed : f || FINGERS.relaxed);

const _hm = new THREE.Matrix4(), _hx = new THREE.Vector3(), _hy = new THREE.Vector3(), _hz = new THREE.Vector3();
/** Orientation of a free hand from the direction its fingers point and the way its palm faces. */
export function handQ(fx, fy, fz, px, py, pz, left, out = new THREE.Quaternion()) {
  _hz.set(-fx, -fy, -fz).normalize(); _hx.set(px, py, pz).multiplyScalar(left ? 1 : -1); _hx.addScaledVector(_hz, -_hx.dot(_hz)).normalize(); _hy.crossVectors(_hz, _hx);
  return out.setFromRotationMatrix(_hm.makeBasis(_hx, _hy, _hz));
}

export class Arm extends THREE.Group {
  /** side: 'r' | 'l'. Add it to the space its holds are given in (the gun, or the view-model root). */
  constructor(side = 'r') {
    super();
    this.side = side; this.left = side === 'l'; this.name = 'arm-' + side;
    const M = armMaterials();
    this.hand = cloneSkinned(getArmRig());                  // canonical hand space (bones + skinned meshes)
    this.hand.matrixAutoUpdate = false;
    this.add(this.hand);
    this.bone = {}; this.rest = {}; this.straight = {};
    this.hand.traverse((o) => {
      if (o.isBone) { this.bone[o.name] = o; this.rest[o.name] = o.quaternion.clone(); }
      if (o.isSkinnedMesh) { o.material = M[o.material?.name] || M.glove; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; this[o.name] = o; if (o.name === 'sleeve') for (const n in BONE) BONE[n] = Math.max(0, o.skeleton.bones.findIndex((b) => b.name === n)); }
    });
    // joints with their rest bend taken out: straight · Ry(spread) · Rx(-flex)
    for (const d of DIGITS) {
      const r = REST[d], th = d === 'thumb', f = th ? r.slice(2) : r.slice(1);
      for (let k = 0; k < 3; k++) {
        const q = this.rest[d + (k + 1)].clone().multiply(_q.setFromAxisAngle(X, f[k]));
        if (k === 0) q.multiply(_q.setFromAxisAngle(Y, -r[0]));
        this.straight[d + (k + 1)] = q;
      }
    }
    this.at = newHold();
    this.cur = zero(); this.tgt = zero(); this.fresh = true;
    this.live = { trigger: 0, squeeze: 0, t: Math.random() * 50 };
    this.shoulder = SHOULDER[side].clone(); this.pole = new THREE.Vector3(this.left ? -0.45 : 0.55, -1, 0.15).normalize();
    this.elbow = new THREE.Vector3(); this.wrist = new THREE.Vector3(); this.strain = 0; this.swivel = null;
    this._foreRest = this.bone.hand.quaternion.clone().multiply(this.rest.forearm);   // forearm axes at rest, canonical space
    this.own = { glove: this.glove.geometry, sleeve: this.sleeve?.geometry, mats: M }; ARMS.add(this); if (OUTFIT) this.wear(OUTFIT);
  }

  wear(o) {
    for (const x of this.extra || []) x.removeFromParent(); const w = o || this.own;
    for (const n of ['glove', 'sleeve']) if (this[n]) { this[n].geometry = w[n]; this[n].material = w.mats[n]; }
    this.extra = o?.fit ? o.fit(this) : [];
  }

  /** Rest placement for this frame: hold (or pose name) and finger set. */
  begin(hold, fingers) {
    const H = typeof hold === 'string' ? holdOf(POSES[hold], this.left) : hold;
    this.at.p.copy(H.p); this.at.q.copy(H.q);
    this._mixF(FINGERS.relaxed, 1); this._mixF(fingerSet(fingers), 1);
    return this;
  }
  /** Move the hand (k 0..1) toward another hold; fingers follow with kf (default k). */
  mix(hold, k, fingers = null, kf = k) {
    if (k > 0 && hold) {
      const H = typeof hold === 'string' ? holdOf(POSES[hold], this.left) : hold;
      this.at.p.lerp(H.p, k); this.at.q.slerp(H.q, k);      // (the wrist joint is the hand's origin)
    }
    if (fingers && kf > 0) this._mixF(fingerSet(fingers), kf);
    return this;
  }
  _mixF(F, k) {
    for (const d of DIGITS) { const S = F[d], t = this.tgt[d]; if (S) for (let i = 0; i < t.length; i++) t[i] += (S[i] - t[i]) * k; }
  }
  /** Shift / turn the placed hand in its parent's space. */
  nudge(x, y, z) { this.at.p.x += x; this.at.p.y += y; this.at.p.z += z; return this; }
  turn(q) { this.at.q.premultiply(q); return this; }

  _write(F) {
    for (const d of DIGITS) {
      const a = F[d], th = d === 'thumb';
      for (let k = 0; k < 3; k++) {
        const n = d + (k + 1), q = this.bone[n].quaternion.copy(this.straight[n]);
        if (k === 0) { q.multiply(_q.setFromAxisAngle(Y, a[0])); if (th) q.multiply(_q.setFromAxisAngle(Z, a[1])); }
        q.multiply(_q.setFromAxisAngle(X, -(th ? a[2 + k] : a[1 + k])));
      }
    }
  }

  /** Finish the hand. o: { trigger 0..1 (index squeezes), squeeze 0..1 (whole hand grips harder), rate (finger speed, 1/s), loose 0..1 (an empty hand: the fingers open and close a little with the breath),
   *  clench 0..1 (the fist shut hard for the moment of a blow),
   *  ripple 0..1 (the fingers go one after another, the little one last), drag (rad/s, how fast the hand itself turns about the knuckles: free fingers trail behind it) } */
  end(dt, o = {}) {
    const L = this.live; L.t += dt;
    L.trigger = damp(L.trigger, o.trigger || 0, (o.trigger || 0) > L.trigger ? 60 : 18, dt);
    L.squeeze = damp(L.squeeze, o.squeeze || 0, 16, dt);
    L.clench = damp(L.clench || 0, o.clench || 0, 60, dt); const r0 = o.rate ?? 24, rip = o.ripple || 0, fresh = this.fresh, F = this._out || (this._out = zero());
    this.fresh = false;
    let i = 0; const lo = L.loose = damp(L.loose || 0, o.loose || 0, 5, dt), D = L.drag ||= [0, 0, 0, 0, 0];
    for (const d of DIGITS) {
      const t = this.tgt[d], c = this.cur[d], f = F[d], r = fresh ? 1 : 1 - Math.exp(-r0 * (1 - rip * [0, 0, 0.18, 0.34, 0.48][i]) * dt);
      D[i] = damp(D[i], clamp((o.drag || 0) * 0.013, -0.20, 0.26) * [0, 0, 0.7, 1, 1.25][i], [30, 30, 34, 26, 20][i], dt);
      for (let k = 0; k < c.length; k++) { c[k] += (t[k] - c[k]) * r; f[k] = c[k]; }
      const w = 0.008 * Math.sin(L.t * 0.9 + i * 1.7) + 0.004 * Math.sin(L.t * 2.3 + i * 0.9), s = L.squeeze, cl = L.clench;      // hands are never perfectly still
      if (d === 'thumb') { f[2] += w * 0.4 + s * 0.03; f[4] += s * 0.05 + cl * 0.10; if (cl) f[3] += cl * 0.05; }
      else { f[1] += w * 0.3 + s * 0.02 + cl * 0.04; f[2] += w + s * 0.05 + cl * 0.08; f[3] += w * 0.5 + s * 0.05 + cl * 0.07; }
      if (Math.abs(D[i]) > 0.001) { f[1] += D[i] * 0.55; f[2] = Math.max(0, f[2] + D[i]); f[3] = Math.max(0, f[3] + D[i] * 0.5); }
      if (d === 'index') { f[2] += L.trigger * 0.26; f[3] += L.trigger * 0.14; }
      if (lo > 0.01) { const b = lo * (0.055 * Math.sin(L.t * 1.35 - i * 0.42) + 0.030 * Math.sin(L.t * 0.53 + i * 1.9)); if (d === 'thumb') { f[2] += b * 0.5; f[3] += b * 0.6; } else { f[1] += b * 0.8; f[2] += b * 1.3; f[3] += b * 0.7; } }
      i++;
    }
    this._write(F);
    this.hand.matrix.compose(this.at.p, this.at.q, this.left ? MIRROR : ONE); this.hand.matrixWorldNeedsUpdate = true;
    return this;
  }

  /**
   * Aim forearm and upper arm. `root` = the view-model root (camera space). Call once every transform of the frame is set.
   * o.shift   Vector3 added to the shoulder (the body leaning in)
   * o.pole    elbow direction (default: down and out)
   * o.free    0..1: the elbow may come up in front of the body (a forearm held out to look at)
   * o.swivel  let the elbow swing round to where the wrist is most comfortable (big arm movements)
   * o.give    Quaternion: receives the turn (about the wrist, hand space) that would bring the wrist inside its limits
   */
  solve(root, o = {}) {
    if (!this.visible) return;
    this.updateWorldMatrix(true, false);
    const H = _m.multiplyMatrices(this.matrixWorld, this.hand.matrix);             // canonical → world (= view scene)
    const toView = _m2.copy(root.matrixWorld).invert().multiply(H);                // canonical → view space
    const W = this.wrist.copy(WRIST).applyMatrix4(toView), S = _d.copy(this.shoulder);
    if (o.shift) S.add(o.shift);
    // two-bone IK: elbow on the circle between shoulder and wrist, toward the pole
    const dir = _a.copy(W).sub(S), full = dir.length(); dir.multiplyScalar(1 / Math.max(full, 1e-5));
    const dist = clamp(full, 0.08, UPPER + LOWER - 0.004), reach = Math.max(0, full - (UPPER + LOWER - 0.004));      // too far: the shoulder comes along
    const x = (UPPER * UPPER - LOWER * LOWER + dist * dist) / (2 * dist), hh = Math.sqrt(Math.max(0, UPPER * UPPER - x * x));
    const pole = _b.copy(o.pole || this.pole); pole.addScaledVector(dir, -pole.dot(dir)); if (pole.lengthSq() < 1e-6) pole.set(0, -1, 0); pole.normalize();
    S.addScaledVector(dir, reach);
    const inv = _m3.copy(toView).invert(), side = _e.crossVectors(dir, pole), E = this.elbow, v = _c;
    const aim = (f) => { E.copy(S).addScaledVector(dir, x).addScaledVector(pole, hh * Math.cos(f)).addScaledVector(side, hh * Math.sin(f)); return v.copy(E).sub(W).normalize().transformDirection(inv); };
    if (o.swivel) {
      // (slack: the elbow hangs and the wrist gives way instead)
      // comfort of the wrist, against how far the elbow swings out — and it must not come up in front of the eyes
      const cost = (f) => { this._strain(aim(f)); const up = Math.max(0, E.y + 0.24) * (1 - (o.free || 0)), near = Math.max(0, E.z + 0.46); return this.strain * this.strain * (1 - (o.slack || 0)) + (0.10 + 0.5 * (o.slack || 0)) * f * f + 0.6 * Math.max(0, this.strain - 0.8) + 60 * up * near + 10 * up * up; };
      let best = 1e9, bf = 0;
      for (let i = -7; i <= 7; i++) { const c = cost(i * 0.2); if (c < best) { best = c; bf = i * 0.2; } }
      // between the samples, then no faster than an arm can turn
      let st = 0.1; for (let k = 0; k < 4; k++, st *= 0.5) for (const f of [bf - st, bf + st]) { const c = cost(f); if (c < best) { best = c; bf = f; } }
      this.swivel = this.swivel == null || !o.dt ? bf : this.swivel + (bf - this.swivel) * (1 - Math.exp(-22 * o.dt));
      aim(this.swivel);
    } else { this.swivel = null; aim(0); }
    // the wrist only bends so far (soft stop)
    this._strain(v);
    const want = _f.copy(v);
    if (this.strain > 0.75) {
      const r = 0.75 + 0.25 * Math.tanh((this.strain - 0.75) / 0.25), k = r / this.strain, b0 = Math.asin(FORE.y), a = this.flex * k, b = this.dev * k + b0;
      v.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).normalize();
    }
    if (o.give) o.give.setFromUnitVectors(v, want);
    const Q = _q.setFromUnitVectors(FORE, v).multiply(this._foreRest);              // forearm axes, canonical
    this.bone.forearm.quaternion.copy(_q2.copy(this.bone.hand.quaternion).invert()).multiply(Q);
    // upper arm: from the elbow to the shoulder (as seen from the hand once it has given way)
    const s = S.applyMatrix4(inv).sub(WRIST); if (o.give) s.applyQuaternion(_q3.copy(o.give).invert());
    s.addScaledVector(v, -LOWER).normalize();
    this.bone.upper.quaternion.copy(Q).invert().multiply(_q2.setFromUnitVectors(v, s)).multiply(Q);
    this.bone.upper.scale.z = 1.12 + reach / UPPER;      // the sleeve always runs back to the real shoulder, behind the eye
  }
  /** Bend of the wrist for a forearm direction (canonical): flex (+ = back of the hand), dev (+ = toward the thumb), strain 1 = the limit. */
  _strain(v) {
    this.flex = Math.atan2(v.x, v.z); this.dev = Math.asin(clamp(v.y, -1, 1)) - Math.asin(FORE.y);
    this.strain = Math.hypot(this.flex / FLEX, this.dev / SIDE);
  }
}
