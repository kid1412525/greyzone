// ============================================================
// GREYZONE — light on the hands and on whatever they hold (手元の光).
// The first-person scene is drawn on its own, so its lights cannot come from the world by themselves. Instead of a set fixed
// to the screen they are measured around the player:
//   sun    three rays from the hands toward the sun: crossing the edge of a shadow is seen on the glove
//   sky    twelve directions, one ray per frame: how open the place is and which side the daylight comes in from
//   lamp   the nearest ceiling light of the room (indoor-lights.js)
// The strongest of them is the KEY light and has a small shadow map of its own (fingers on the grip, the gun over the support
// hand); the open sky is a second, soft light with a soft shadow (dark where a hand meets what it holds). A third, thin one comes from
// behind the hands on the side away from the key: the brightness of the place beyond them running along their outline.
// Reflections turn with the view. weather.js sets the level (setVMLight).
// Without a raid around (menus, hideout) everything stays at the neutral set-up the weapons were painted for.
// ============================================================
import * as THREE from 'three';
import { clamp, damp, lerp } from './utils.js';
import { PLACE, placeNeutral } from './gun-look.js';

const KEY0 = 2.6, HEMI0 = 2.4, ENV0 = 0.55, SUN0 = 2.3;      // SUN0: what the sun gives out of doors (the sky's share is cut to match)
const STUDIO = new THREE.Vector3(0.5, 1, 0.3).normalize(), CENTRE = new THREE.Vector3(0.03, -0.12, -0.42);
const C = (h) => new THREE.Color(h), SUN = C('#ffe4c4'), LAMP = C('#ffd2a0'), SKY = C('#c3d1df'), H_SKY = C('#c9d2d8'), H_GND = C('#4a4640'), H_SUNLIT = C('#787063'), FLAME = C('#ffa658'), FRONT = new THREE.Vector3(-0.12, 0.52, -0.80).normalize();
const EYES = [[0.10, -0.12, -0.26], [-0.10, -0.14, -0.30], [0.02, -0.04, -0.34]];      // where the hands are, near enough
const RAYS = []; for (let i = 0; i < 12; i++) { const j = (i * 5) % 12, low = j < 8, a = low ? j * Math.PI / 4 + 0.2 : j * Math.PI / 2 + 0.6, e = low ? 0.14 : 0.85; RAYS.push([Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e), low ? 1 : 1.4]); }
const RSUM = RAYS.reduce((s, r) => s + r[3], 0), sm = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const _p = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _c = new THREE.Color(), _air = new THREE.Color(), _m = new THREE.Matrix4();

/** Shared by the arm materials (arm-rig.js): colour fades a little where there is hardly any light. */
export const HAND = { sat: { value: 1 }, dent: { value: new THREE.Vector4(0, 0, 0, 0) } };      // dent: where something is pushed into the left sleeve (its own space) and how deep

export class HandLight {
  constructor(scene, root) {
    this.scene = scene; this.root = root;
    this.hemi = new THREE.HemisphereLight(H_SKY, H_GND, HEMI0); scene.add(this.hemi);
    const key = this.key = new THREE.DirectionalLight(SUN, KEY0), fill = this.fill = new THREE.DirectionalLight(SKY, 0);
    const rim = this.rim = new THREE.DirectionalLight(SKY, 0);
    for (const l of [key, fill, rim]) { l.target.position.copy(CENTRE); scene.add(l, l.target); }
    { const f = fill.shadow, e = 0.50; Object.assign(f.camera, { left: -e, right: e, top: e, bottom: -e, near: 0.1, far: 2.3 }); f.mapSize.set(512, 512); f.bias = -0.0012; f.normalBias = 0.0022; f.radius = 7; f.intensity = 0.85; }
    const s = key.shadow, r = 0.58, b = 0.34; Object.assign(s.camera, { left: -b, right: b, top: r, bottom: -r, near: 0.1, far: 2.3 }); s.camera.up.set(0, 0, -1);      // a gun is long and narrow, and so is its map: the long side lies along the barrel
    s.mapSize.set(1024, 1024); s.bias = -0.0005; s.normalBias = 0.0009; s.radius = 2.2; s.intensity = 0.9;
    this.v = RAYS.map(() => 1); this.sv = [1, 1, 1]; this.i = 0; this.k = 1; this.env = ENV0;
    this.air = C('#c9d2d8'); this.dirW = { sun: new THREE.Vector3(), sky: new THREE.Vector3(0, 1, 0), lamp: new THREE.Vector3(0, 1, 0) }; this.lampC = C('#ffd2a0'); this.rimX = -1; this.shot = 0; this.base = { i: 0.7, c: C('#c3d1df'), d: new THREE.Vector3(-0.80, 0.34, -0.56).normalize() };
    this.neutral();
  }

  /** Menus, hideout: the fixed set-up. */
  neutral() {
    this.src = null; this.fade = 1; this.open = 1; this.k = 1; this.live = false; HAND.sat.value = 1;
    this.key.color.copy(SUN); this.key.intensity = KEY0; this.fill.intensity = 0; this.rim.intensity = 0.7; this.rim.color.copy(SKY); this.aim(this.rim, _d.set(-0.80, 0.34, -0.56)); this.hemi.color.copy(H_SKY); this.hemi.groundColor.copy(H_GND); this.hemi.position.set(0, 1, 0); this.hemi.intensity = HEMI0;
    this.scene.environmentIntensity = this.env; this.scene.environmentRotation.set(0, 0, 0); this.aim(this.key, STUDIO); placeNeutral();
  }

  aim(l, d) { l.position.copy(CENTRE).addScaledVector(d, 1.15); }

  /** Shadow size in texels (0 = none: low quality, phones). */
  quality(n) {
    this.key.castShadow = n > 0; this.fill.castShadow = n >= 1024; const s = this.key.shadow;
    if (n && s.mapSize.x !== n) { s.mapSize.set(n, n); s.map?.dispose(); s.map = null; }
  }

  /** A shot (weapons.js): the powder burning ahead of the muzzle lights hands, sleeves and gun from the front while it lasts. In the dark it is all there is, in the sun hardly anything. */
  burst(i) { if (i === this.shot) return; this.shot = i; this.edge(); }
  edge() {
    const R = this.rim, B = this.base, a = this.shot * (4 + 16 * (1 - clamp(this.key.intensity * Math.max(this.key.color.r, this.key.color.g, this.key.color.b) / 2.2, 0, 1))), t = a / (B.i + a + 1e-4);
    R.intensity = B.i + a; R.color.copy(B.c).lerp(FLAME, t); this.aim(R, _d.copy(B.d).lerp(FRONT, t).normalize());
  }

  /** Level of the view model for the time of day (weather.js). */
  level(k) { this.k = k; }

  update(dt, g) {
    const W = g.world, P = g.phys, cam = g.camera, wx = W?.wx, wt = g.weather; if (!W?.sunDir || !P) return;
    this.live = true;
    const eye = cam.position, D = this.dirW, i = this.i = (this.i + 1) % 12, r = RAYS[i], j = i % 3;
    // --- what the place looks like
    const h = P.raycast(eye.x, eye.y, eye.z, r[0], r[1], r[2], 36);
    this.v[i] += ((!h ? 1 : h.box?.terrain ? 0.4 : clamp((h.t - 3) / 70, 0, 0.3)) - this.v[i]) * 0.8;
    { const O = PLACE.open.value, e = 1 - Math.exp(-5 * dt); let up = 0; for (let n = 0; n < 12; n++) { const q = (n * 5) % 12; if (q < 8) O[q] += (Math.min(1, this.v[n] * (this.v[n] < 0.31 ? 1.6 : 1)) - O[q]) * e; else up += this.v[n] / 4; } PLACE.roof.value = damp(PLACE.roof.value, up > 0.5 ? 0 : 1, 4, dt); }
    PLACE.m.value.setFromMatrix4(_m.makeRotationFromQuaternion(cam.quaternion));
    if (wx?.gun?.on) return this.measured(wx.gun, cam, dt);      // that map knows its own lamps
    _p.set(...EYES[j]).applyQuaternion(cam.quaternion).add(eye);
    this.sv[j] = P.raycast(_p.x, _p.y, _p.z, W.sunDir.x, W.sunDir.y, W.sunDir.z, 160) ? 0 : 1;
    let sum = 0; _d.set(0, 0, 0); for (let n = 0; n < 12; n++) { const q = RAYS[n], w = this.v[n] * q[3]; sum += w; _d.x += q[0] * w; _d.y += q[1] * w; _d.z += q[2] * w; }
    const side = sum > 0.01 ? _d.length() / sum : 0; if (side > 0.02) D.sky.lerp(_d.normalize(), 1 - Math.exp(-7 * dt)).normalize();
    this.open = damp(this.open, sum / RSUM, 9, dt); this.sunV = damp(this.sunV ?? 1, (this.sv[0] + this.sv[1] + this.sv[2]) / 3, 16, dt);
    D.sun.copy(W.sunDir);
    let lamp = 0; for (const s of W.indoorLights?.pool || []) { if (!(s.L.intensity > 0.01)) continue; const x = s.L.position.x - eye.x, y = s.L.position.y - eye.y + 0.15, z = s.L.position.z - eye.z, d2 = x * x + y * y + z * z, e = s.L.intensity / (d2 + 0.5); if (e > lamp) { lamp = e; _d.set(x, y, z); _c.copy(s.L.color); } }
    for (const s of W.handLamps?.() || []) { const x = s.x - eye.x, y = s.y - eye.y, z = s.z - eye.z, d2 = x * x + y * y + z * z, e = (s.now || 0) / (d2 + 0.5); if (e > lamp) { const d = Math.sqrt(d2), h = P.raycast(eye.x, eye.y, eye.z, x / d, y / d, z / d, Math.max(0.1, d - 0.5)); if (!h) { lamp = e; _d.set(x, y, z); _c.copy(s.c); } } }      // lamps a map works out itself (dam: far more than there are real lights)
    for (const s of wt?.lamps || []) { if (!s.light || !(s.light.intensity > 0.01)) continue; const q = s.light, x = q.position.x - eye.x, y = q.position.y - eye.y, z = q.position.z - eye.z, d2 = x * x + y * y + z * z; if (d2 > q.distance * q.distance) continue; const d = Math.sqrt(d2), e = q.intensity * 0.30 / (Math.pow(d, q.decay) + 0.5) * (1 - (d / q.distance) ** 4); if (e > lamp) { lamp = e; _d.set(x, y, z); _c.copy(q.color); } }      // street lamps and floodlights
    if (lamp > 0) this.lampC.lerp(_c, 1 - Math.exp(-7 * dt));      // the lamp's own colour
    if (lamp > 0) D.lamp.lerp(_d.normalize(), 1 - Math.exp(-7 * dt)).normalize();
    // --- how strong each of them is
    const k = this.k, day = clamp((k - 0.16) / 0.5, 0, 1), dark = (wt?.blackK || 0), roof = wx ? 0 : (1 - sm(this.open / 0.5)) * day, sunW = wx ? 1 : clamp((wt?.cur?.sunW ?? 1), 0.4, 1.3);
    const inside = wx && W.rt?.inside, E = { sun: inside ? 0 : (wx ? KEY0 : SUN0) * k * sunW * this.sunV, sky: wx ? 0 : 1.7 * Math.max(k, 0.2) * Math.min(1, side * 1.4) * sm(this.open / 0.3), lamp: inside ? KEY0 * 0.56 * k : Math.min(3.0, lamp * 0.95) };
    if (inside) D.lamp.set(0.25, 1, 0.12).normalize();
    let best = this.src && E[this.src] * 1.35 > 0.05 ? this.src : null; for (const n in E) if (!best || E[n] > E[best] * (n === best ? 1 : best === this.src ? 1.35 : 1)) best = n;
    if (!this.src) this.src = best;
    if (best !== this.src) { this.fade -= dt * 9; if (this.fade <= 0) { this.fade = 0; this.src = best; } } else this.fade = Math.min(1, this.fade + dt * 7);      // out, change sides, in: the light never swings round
    const src = this.src, f = this.fade; _q.copy(cam.quaternion).invert();
    const K = this.key; K.intensity = E[src] * f; K.color.copy(src === 'sun' ? _c.copy(W.sun.color).lerp(SUN, 0.35) : src === 'lamp' ? (inside ? H_SKY : _c.copy(this.lampC).lerp(LAMP, 0.35)) : SKY); K.shadow.intensity = src === 'sky' ? 0.7 : 0.92; K.shadow.radius = src === 'sun' ? 2 : 4;
    _d.copy(D[src]).applyQuaternion(_q); _d.y += 0.10; if (_d.z < -0.62) _d.z = -0.62; this.aim(K, _d.normalize());
    this.fill.intensity = E.sky * (src === 'sky' ? 1 - f : 0.75); this.aim(this.fill, _d.copy(D.sky).applyQuaternion(_q));
    { const L = PLACE.l0.value, a = 1 - Math.exp(-7 * dt); L.set(D.lamp.x, D.lamp.y, D.lamp.z, L.w + (Math.min(3, lamp * 0.95) - L.w) * a); PLACE.c0.value.copy(this.lampC); const s = PLACE.sun.value; s.set(D.sun.x, D.sun.y, D.sun.z, s.w + (clamp(sunW * 1.6 - 0.75, 0, 1) * day * (wx ? 0 : 1) - s.w) * a); }
    // --- what is left everywhere
    const lit = this.sunV * (src === 'sun' ? f : 0), lee = 1 - lit;      // the sky alone: cooler
    // the outline: from behind the hands, on the side away from the key
    { const x = this.key.position.x - CENTRE.x; if (Math.abs(x) > 0.12) this.rimX = damp(this.rimX, x > 0 ? -1 : 1, 5, dt); const B = this.base, room = roof * (1 - Math.min(1, lamp)), sky = wx && !inside ? 0.45 : lerp(0.95 + 0.55 * lit, 0.5, roof) * k;
      B.i = Math.max(0.14 + 0.10 * room, sky) + (inside || wx ? 0 : Math.min(0.5, lamp * 0.25)); B.c.copy(SKY); if (lamp > 0.3 && !wx) B.c.lerp(this.lampC, 0.45 * roof); if (lit) B.c.lerp(SUN, 0.35 * lit); B.d.set(0.80 * this.rimX, 0.36, -0.55).normalize(); this.edge(); }
    this.hemi.intensity = HEMI0 * k * lerp(1, 0.30, roof) * (1 - 0.45 * dark * roof) * (wx ? (inside ? 1 : 0.95) : lerp(0.76, 0.78, lit));
    this.hemi.position.set(0, 1, 0).applyQuaternion(_q);      // up is up in the world, wherever the head looks
    this.hemi.color.copy(H_SKY).lerp(SKY, 0.6 * lee); this.hemi.groundColor.copy(H_GND).lerp(H_SUNLIT, wx ? 0 : lit);      // a floor in the sun throws light back up
    // the colour of the air: under a red evening sky the skylight on hands and gun is red as well
    { const F = !wx && g.scene?.fog?.color, m = F ? Math.max(F.r, F.g, F.b) : 0; if (m > 0.004) { this.air.lerp(_air.copy(F).multiplyScalar(0.72 / m), 1 - Math.exp(-3 * dt)); const a = 0.5 * clamp((k - 0.10) / 0.3, 0, 1); this.hemi.color.lerp(this.air, a); this.hemi.groundColor.lerp(_air.copy(this.air).multiplyScalar(0.10), 0.7 * a); this.fill.color.copy(SKY).lerp(this.air, a); if (src === 'sky') K.color.lerp(this.air, a); this.base.c.lerp(this.air, 0.7 * a); } else this.fill.color.copy(SKY); } if (wx && !inside) { this.hemi.color.setRGB(0.16, 0.18, 0.23); this.hemi.groundColor.setRGB(0.95, 0.91, 0.83); }
    this.scene.environmentIntensity = this.env * Math.min(1, k) * lerp(1, 0.34, roof) * (1 - 0.45 * dark * roof);
    HAND.sat.value = damp(HAND.sat.value, 1 - 0.34 * Math.max(roof * (1 - Math.min(1, K.intensity / 1.6)), 0.7 * (1 - day)), 6, dt);
    this.scene.environmentRotation.setFromQuaternion(_q.copy(cam.quaternion).invert(), 'XYZ');      // the surroundings seen in the metal and the cloth stay where they are, whichever way the head turns (three.js takes the transpose of this)
    if (K.castShadow) this.root.traverse(tag);
  }

  /** Light measured by the map itself (fx/gun-light.js: d towards the light, c its colour, a the even rest): the same three lamps, no guessing by rays. */
  measured(A, cam, dt) {
    const { d, c, a } = A.cur, L = PLACE.l0.value; L.w = A.k * Math.max(c.r, c.g, c.b) * 1.4; { const n = Math.hypot(d.x, d.y, d.z) || 1; L.x = d.x / n; L.y = d.y / n; L.z = d.z / n; } PLACE.c0.value.copy(c).multiplyScalar(1 / Math.max(1e-4, c.r, c.g, c.b)); PLACE.sun.value.w = 0; const K = this.key, B = this.base, even = A.even * A.k; _q.copy(cam.quaternion).invert(); this.src = null;
    _d.copy(d); if (_d.lengthSq() < 1e-5) _d.set(0, 1, 0); _d.normalize().applyQuaternion(_q); if (_d.z < -0.62) _d.z = -0.62; this.aim(K, _d.normalize());
    K.color.copy(c); K.intensity = Math.PI * A.k; K.shadow.intensity = 0.92; K.shadow.radius = 2.5; this.fill.intensity = 0;
    const x = K.position.x - CENTRE.x; if (Math.abs(x) > 0.12) this.rimX = damp(this.rimX, x > 0 ? -1 : 1, 5, dt);
    const l = Math.max(c.r, c.g, c.b) * 0.10 + Math.max(a.r, a.g, a.b) * 0.6; B.i = Math.PI * A.k * l; B.c.copy(a).multiplyScalar(1 / Math.max(1e-4, a.r, a.g, a.b)); B.d.set(0.80 * this.rimX, 0.36, -0.55).normalize(); this.edge();
    this.hemi.position.set(0, 1, 0).applyQuaternion(_q); this.hemi.color.copy(a); this.hemi.groundColor.copy(a).multiplyScalar(0.55); this.hemi.intensity = Math.PI * even;
    this.scene.environmentIntensity = A.env * A.k; this.scene.environmentRotation.setFromQuaternion(_q, 'XYZ'); HAND.sat.value = damp(HAND.sat.value, 1, 6, dt);
    if (K.castShadow) this.root.traverse(tag);
  }
}

/** Solid parts throw and take shadows; glass, glows and trails do not. */
function tag(o) {
  if (!o.isMesh || o._lit) return; o._lit = true;
  const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m || m.transparent || m.isMeshBasicMaterial || m.isShaderMaterial || m.blending !== THREE.NormalBlending) return;
  o.castShadow = o.receiveShadow = true;
}
