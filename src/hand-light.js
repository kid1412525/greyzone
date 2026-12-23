// ============================================================
// GREYZONE — light on the hands and on whatever they hold (手元の光).
// The first-person scene is drawn on its own, so its lights cannot come from the world by themselves. Instead of a set fixed
// to the screen they are measured around the player:
//   sun    three rays from the hands toward the sun: crossing the edge of a shadow is seen on the glove
//   sky    twelve directions, one ray per frame: how open the place is and which side the daylight comes in from
//   lamp   the nearest ceiling light of the room (indoor-lights.js)
// The strongest of them is the KEY light and has a small shadow map of its own (fingers on the grip, the gun over the support
// hand); the open sky is a second, soft light. Reflections turn with the view. weather.js sets the level (setVMLight).
// Without a raid around (menus, hideout) everything stays at the neutral set-up the weapons were painted for.
// ============================================================
import * as THREE from 'three';
import { clamp, damp, lerp } from './utils.js';

const KEY0 = 2.6, HEMI0 = 2.4, ENV0 = 0.55;
const STUDIO = new THREE.Vector3(0.5, 1, 0.3).normalize(), CENTRE = new THREE.Vector3(0.03, -0.12, -0.42);
const C = (h) => new THREE.Color(h), SUN = C('#ffe4c4'), LAMP = C('#ffd2a0'), SKY = C('#c3d1df'), H_SKY = C('#c9d2d8'), H_GND = C('#4a4640');
const EYES = [[0.10, -0.12, -0.26], [-0.10, -0.14, -0.30], [0.02, -0.04, -0.34]];      // where the hands are, near enough
const RAYS = []; for (let i = 0; i < 12; i++) { const j = (i * 5) % 12, low = j < 8, a = low ? j * Math.PI / 4 + 0.2 : j * Math.PI / 2 + 0.6, e = low ? 0.14 : 0.85; RAYS.push([Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e), low ? 1 : 1.4]); }
const RSUM = RAYS.reduce((s, r) => s + r[3], 0), sm = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const _p = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color();

/** Shared by the arm materials (arm-rig.js): colour fades a little where there is hardly any light. */
export const HAND = { sat: { value: 1 } };

export class HandLight {
  constructor(scene, root) {
    this.scene = scene; this.root = root;
    this.hemi = new THREE.HemisphereLight(H_SKY, H_GND, HEMI0); scene.add(this.hemi);
    const key = this.key = new THREE.DirectionalLight(SUN, KEY0), fill = this.fill = new THREE.DirectionalLight(SKY, 0);
    for (const l of [key, fill]) { l.target.position.copy(CENTRE); scene.add(l, l.target); }
    const s = key.shadow, r = 0.56; Object.assign(s.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: 2.3 });
    s.mapSize.set(1024, 1024); s.bias = -0.0007; s.normalBias = 0.0012; s.radius = 2.2; s.intensity = 0.9;
    this.v = RAYS.map(() => 1); this.sv = [1, 1, 1]; this.i = 0; this.k = 1; this.env = ENV0;
    this.dirW = { sun: new THREE.Vector3(), sky: new THREE.Vector3(0, 1, 0), lamp: new THREE.Vector3(0, 1, 0) };
    this.neutral();
  }

  /** Menus, hideout: the fixed set-up. */
  neutral() {
    this.src = null; this.fade = 1; this.open = 1; this.k = 1; this.live = false; HAND.sat.value = 1;
    this.key.color.copy(SUN); this.key.intensity = KEY0; this.fill.intensity = 0; this.hemi.color.copy(H_SKY); this.hemi.groundColor.copy(H_GND); this.hemi.intensity = HEMI0;
    this.scene.environmentIntensity = this.env; this.scene.environmentRotation.set(0, 0, 0); this.aim(this.key, STUDIO);
  }

  aim(l, d) { l.position.copy(CENTRE).addScaledVector(d, 1.15); }

  /** Shadow size in texels (0 = none: low quality, phones). */
  quality(n) {
    this.key.castShadow = n > 0; const s = this.key.shadow;
    if (n && s.mapSize.x !== n) { s.mapSize.set(n, n); s.map?.dispose(); s.map = null; }
  }

  /** Level of the view model for the time of day (weather.js). */
  level(k) { this.k = k; }

  update(dt, g) {
    const W = g.world, P = g.phys, cam = g.camera, wx = W?.wx, wt = g.weather; if (!W?.sunDir || !P) return;
    this.live = true;
    const eye = cam.position, D = this.dirW, i = this.i = (this.i + 1) % 12, r = RAYS[i], j = i % 3;
    // --- what the place looks like
    _p.set(...EYES[j]).applyQuaternion(cam.quaternion).add(eye);
    this.sv[j] = P.raycast(_p.x, _p.y, _p.z, W.sunDir.x, W.sunDir.y, W.sunDir.z, 160) ? 0 : 1;
    const h = P.raycast(eye.x, eye.y, eye.z, r[0], r[1], r[2], 36);
    this.v[i] += ((!h ? 1 : h.box?.terrain ? 0.4 : clamp((h.t - 3) / 70, 0, 0.3)) - this.v[i]) * 0.8;
    let sum = 0; _d.set(0, 0, 0); for (let n = 0; n < 12; n++) { const q = RAYS[n], w = this.v[n] * q[3]; sum += w; _d.x += q[0] * w; _d.y += q[1] * w; _d.z += q[2] * w; }
    const side = sum > 0.01 ? _d.length() / sum : 0; if (side > 0.02) D.sky.lerp(_d.normalize(), 1 - Math.exp(-7 * dt)).normalize();
    this.open = damp(this.open, sum / RSUM, 9, dt); this.sunV = damp(this.sunV ?? 1, (this.sv[0] + this.sv[1] + this.sv[2]) / 3, 16, dt);
    D.sun.copy(W.sunDir);
    let lamp = 0; for (const s of W.indoorLights?.pool || []) { if (!(s.L.intensity > 0.01)) continue; const x = s.L.position.x - eye.x, y = s.L.position.y - eye.y + 0.15, z = s.L.position.z - eye.z, d2 = x * x + y * y + z * z, e = s.L.intensity / (d2 + 0.5); if (e > lamp) { lamp = e; _d.set(x, y, z); } }
    if (lamp > 0) D.lamp.lerp(_d.normalize(), 1 - Math.exp(-7 * dt)).normalize();
    // --- how strong each of them is
    const k = this.k, day = clamp((k - 0.16) / 0.5, 0, 1), dark = (wt?.blackK || 0), roof = wx ? 0 : (1 - sm(this.open / 0.5)) * day, sunW = wx ? 1 : clamp((wt?.cur?.sunW ?? 1), 0.4, 1.3);
    const inside = wx && W.rt?.inside, E = { sun: inside ? 0 : KEY0 * k * sunW * this.sunV, sky: wx ? 0 : 1.7 * Math.max(k, 0.2) * Math.min(1, side * 1.4) * sm(this.open / 0.3), lamp: inside ? KEY0 * 0.56 * k : Math.min(2.6, lamp * 0.8) };
    if (inside) D.lamp.set(0.25, 1, 0.12).normalize();
    let best = this.src && E[this.src] * 1.35 > 0.05 ? this.src : null; for (const n in E) if (!best || E[n] > E[best] * (n === best ? 1 : best === this.src ? 1.35 : 1)) best = n;
    if (!this.src) this.src = best;
    if (best !== this.src) { this.fade -= dt * 9; if (this.fade <= 0) { this.fade = 0; this.src = best; } } else this.fade = Math.min(1, this.fade + dt * 7);      // out, change sides, in: the light never swings round
    const src = this.src, f = this.fade; _q.copy(cam.quaternion).invert();
    const K = this.key; K.intensity = E[src] * f; K.color.copy(src === 'sun' ? _c.copy(W.sun.color).lerp(SUN, 0.35) : src === 'lamp' ? (inside ? H_SKY : LAMP) : SKY); K.shadow.intensity = src === 'sky' ? 0.7 : 0.92; K.shadow.radius = src === 'sun' ? 2 : 4;
    _d.copy(D[src]).applyQuaternion(_q); _d.y += 0.10; if (_d.z < -0.62) _d.z = -0.62; this.aim(K, _d.normalize());
    this.fill.intensity = E.sky * (src === 'sky' ? 1 - f : 0.75); this.aim(this.fill, _d.copy(D.sky).applyQuaternion(_q));
    // --- what is left everywhere
    const lee = 1 - this.sunV * (src === 'sun' ? f : 0);      // the sky alone: cooler
    this.hemi.intensity = HEMI0 * k * lerp(1, 0.34, roof) * (1 - 0.45 * dark * roof) * (wx && !inside ? 0.95 : 1);
    this.hemi.color.copy(H_SKY).lerp(SKY, 0.6 * lee); this.hemi.groundColor.copy(H_GND); if (wx && !inside) { this.hemi.color.setRGB(0.16, 0.18, 0.23); this.hemi.groundColor.setRGB(0.95, 0.91, 0.83); }
    this.scene.environmentIntensity = this.env * Math.min(1, k) * lerp(1, 0.34, roof) * (1 - 0.45 * dark * roof);
    HAND.sat.value = damp(HAND.sat.value, 1 - 0.34 * Math.max(roof * (1 - Math.min(1, K.intensity / 1.6)), 0.7 * (1 - day)), 6, dt);
    _e.setFromQuaternion(cam.quaternion, 'XYZ'); this.scene.environmentRotation.set(-_e.x, -_e.y, -_e.z, 'XYZ');
    if (K.castShadow) this.root.traverse(tag);
  }
}

/** Solid parts throw and take shadows; glass, glows and trails do not. */
function tag(o) {
  if (!o.isMesh || o._lit) return; o._lit = true;
  const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m || m.transparent || m.isMeshBasicMaterial || m.isShaderMaterial || m.blending !== THREE.NormalBlending) return;
  o.castShadow = o.receiveShadow = true;
}
