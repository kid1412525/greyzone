// Weapon light and laser of the player's gun: both start at the lens of the part that is fitted, and follow the gun when it is not levelled.
import * as THREE from 'three';
import { aimRange } from './optics.js';
import { clamp, damp, haloTexture, lerp, smoothstep } from './utils.js';

const V = () => new THREE.Vector3(), _a = V(), _b = V(), _l = V(), _d = V(), _p = V(), _q = new THREE.Quaternion();
const LIT = 340, FAR = 70, WIDE = 0.82;
{ // A torch is a hot middle, a soft ring round it and a thin light to the sides: one wide cone (cosine under 0.8) carries all three, so no second lamp is needed. Narrower cones (the hideout) stay as they were.
  const C = THREE.ShaderChunk, k = 'return smoothstep( coneCosine, penumbraCosine, angleCosine );';
  if (C.lights_pars_begin.includes(k)) C.lights_pars_begin = C.lights_pars_begin.replace(k, `if ( coneCosine < 0.8 ) { float c_ = smoothstep( 0.86, 0.998, angleCosine ), s_ = smoothstep( coneCosine, 0.93, angleCosine ); return 0.86 * c_ * c_ + 0.14 * s_; }
	${k}`); else console.warn('[lights] three.js spot light changed: the torch has a plain cone');
  // what stands close beside the thing one aims at is bright, but never a white hole: the light of the wide cone levels off
  const d = 'light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );', at = C.lights_pars_begin.indexOf(d, C.lights_pars_begin.indexOf('void getSpotLightInfo('));
  if (at > 0) C.lights_pars_begin = C.lights_pars_begin.slice(0, at + d.length) + '\n\t\t\tif ( spotLight.coneCos < 0.8 ) light.color /= 1.0 + light.color.r / 9.0;' + C.lights_pars_begin.slice(at + d.length);
}
const DOT = new THREE.Color(1, 0.05, 0.04);      // the point of the laser: small and clear, what it stands on stays readable

/** Turns the lens of the light on a gun on or off (both materials are shared by all guns). */
export function lensOf(G, on) { if (!G?.lamps || G.lampOn === on) return; G.lampOn = on; for (const m of G.lamps) m.material = on ? G.lampM[1] : G.lampM[0]; }

export class Tactical {
  constructor(g) {
    this.g = g; this.light = null; this.near = 6; this.dir = V();
    this.spot = new THREE.SpotLight('#fff1d6', 0, FAR, WIDE, 1, 1.5); this.spot.castShadow = false;
    this.dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: DOT.clone(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
    this.dot.visible = false; g.scene.add(this.spot, this.spot.target, this.dot);
  }

  /** A point of the gun as the place in the world that covers the same spot of the picture (the gun has its own camera). */
  world(p, out) {
    const c = this.g.camera, v = this.g.viewCam, k = Math.tan(c.fov * Math.PI / 360) / Math.tan(v.fov * Math.PI / 360);
    out.copy(p); this.g.vm.gun.group.localToWorld(out); v.worldToLocal(out); out.x *= k; out.y *= k; return c.localToWorld(out);
  }

  /** Where the lens `at` is and where it shines: along the view while the gun is levelled, along the barrel while it is reloaded, lowered or turned over. Returns 0 (levelled) … 1. */
  ray(at, from, dir) {
    const g = this.g, c = g.camera, G = g.vm?.gun; c.getWorldDirection(dir);
    if (!G || !at) { from.copy(c.position); return 0; }
    this.world(at, from); _a.copy(at); _a.z -= 1; this.world(_a, _b); _b.sub(from).normalize();
    const w = smoothstep(0.14, 0.3, _b.angleTo(dir)); dir.lerp(_b, w).normalize(); return w;
  }

  update(d, P, scoped, dt) {
    const g = this.g, c = g.camera, G = g.vm?.gun, alive = g.state === 'raid' && !P.dead, on = alive && !!d?.light && !!P.lightOn;
    lensOf(G, on);
    if (this.light !== on) { this.light = on; g.hud.weaponChanged(P.item); }
    this.dot.visible = false; this.spot.intensity = 0;
    if (on) {
      const w = this.ray(G?.lampAt, _l, _d);
      // the gun may reach into a wall one stands against: the light stays on this side of it
      _a.subVectors(_l, c.position); const far = _a.length(); if (far > 1e-3) { _a.divideScalar(far); const h = g.phys.raycast(c.position.x, c.position.y, c.position.z, _a.x, _a.y, _a.z, far + 0.12); if (h) _l.copy(c.position).addScaledVector(_a, Math.max(0, h.t - 0.12)); }
      this.spot.position.copy(_l);
      const T = this.spot.target.position.copy(w < 1 ? c.position : _l).lerp(_l, w).addScaledVector(_d, 12);
      _d.subVectors(T, _l).normalize();
      // the eye settles on what is lit: something close is bright, but never a white hole
      const t = aimRange(g, _l, _d, FAR) ?? FAR; this.near = damp(this.near, clamp(t, 0.15, 14), 9, dt || 0.016);
      this.spot.intensity = Math.min(LIT, 13 * this.near ** 1.25);
    }
    if (alive && d?.laser && !scoped) {
      const w = this.ray(G?.laserAt, _l, _d); _p.copy(c.position).lerp(_l, w);
      const t = aimRange(g, _p, _d, 120);
      if (t != null) {
        const p = this.dot.position.copy(_p).addScaledVector(_d, t), r = p.distanceTo(c.position), zoom = Math.tan(c.fov * Math.PI / 360) / 0.767;
        const ads = clamp(P.adsK || 0, 0, 1), s = (0.010 + r * 0.030) * lerp(zoom, 1, 0.3) * (1 - 0.3 * ads); this.dot.scale.set(s, s, 1);
        // as bright on the picture at noon, in a dark room (the eye is open wider there) and at night (weaker): a point, not a lamp. Dimmer behind a sight, where it lies on the reticle
        this.dot.material.color.copy(DOT).multiplyScalar((g.weather?.isNight ? 8 : 20) * (1 - 0.5 * ads) / Math.max(0.4, g.renderer.toneMappingExposure || 1));
        p.lerp(c.position, Math.min(0.5, (0.02 + s * 0.5) / Math.max(r, 0.01)));       // towards the eye, so a slanting wall does not cut it
        this.dot.visible = true;
      }
    }
  }
}
