// ============================================================
// GREYZONE — breakable window glass.
// Every window opening a map records (World.wall → world.windows: openings whose sill is above 0.3 m)
// gets a thin pane. Intact panes block movement (and vaulting) and bots' eyes (they can't spot anyone
// through glass, see Bot.perceive) but not bullets: rounds pass
// through and shatter the pane (shards + sound + noise), as do melee swings and grenade blasts.
// Panes are restored at the start of every raid.
// ============================================================
import * as THREE from 'three';
import { rand } from './utils.js';
import { lightVolumeShader } from './light-volume.js';
import { PROP_UNIFORMS, propNoise } from './prop-models.js';

// Dust on the panes (maps with the Blender props): blind towards the edges and the sill, rain has washed streaks into it. Seen from inside
// (from one of World.rooms) the dust is lit by the sky behind it.
function dusty(mat, game) {
  const U = { uEyeIn: { value: 0 }, uSkyC: { value: new THREE.Color() }, uPropNoise: PROP_UNIFORMS.uPropNoise }; propNoise();
  mat.onBeforeCompile = (sh) => {
    lightVolumeShader(sh); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGl, vGs;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vGl = position; vGs = vec3( length( instanceMatrix[ 0 ].xyz ), length( instanceMatrix[ 1 ].xyz ), length( instanceMatrix[ 2 ].xyz ) );`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGl, vGs; uniform float uEyeIn; uniform vec3 uSkyC; uniform sampler2D uPropNoise; float gDust = 0.0;').replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 wP = cameraPosition + ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).xyz; vec3 e = ( 0.5 - abs( vGl ) ) * vGs; float a = vGs.x > vGs.z ? wP.x : wP.z, edge = min( vGs.x > vGs.z ? e.x : e.z, e.y ), low = ( vGl.y + 0.5 ) * vGs.y;
        float n1 = texture2D( uPropNoise, vec2( a, wP.y ) * 0.31 ).r, n2 = texture2D( uPropNoise, vec2( a * 1.9, wP.y * 0.12 ) ).g, n3 = texture2D( uPropNoise, vec2( a, wP.y ) * 2.3 ).r;
        gDust = clamp( 0.20 + ( n1 - 0.5 ) * 0.9 + 0.55 * exp( - edge * 13.0 ) + 0.35 * exp( - low * 4.0 ) - 0.55 * smoothstep( 0.52, 0.66, n2 ) + ( n3 - 0.5 ) * 0.25, 0.04, 0.92 );
        diffuseColor.rgb = mix( diffuseColor.rgb * mix( vec3( 0.030, 0.024, 0.018 ), vec3( 1.0 ), uEyeIn ), mix( vec3( 0.030, 0.024, 0.017 ), vec3( 0.33, 0.32, 0.29 ), uEyeIn ), gDust ); diffuseColor.a = mix( mix( 0.36, 0.10, uEyeIn ), mix( 0.86, 0.86, uEyeIn ), gDust * gDust * 0.55 + gDust * 0.30 ); }      /* from outside the room behind it stays what it is: dim, warm where a lamp burns, the dirt a film on the glass */`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix( roughnessFactor, 0.85, smoothstep( 0.15, 0.6, gDust ) );')
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      #if defined( RE_IndirectSpecular )
        radiance *= mix( 0.10, 1.0, uEyeIn );      // the walls across the street stand in most of the sky it would mirror
      #endif`)
      .replace('#include <opaque_fragment>', 'outgoingLight *= mix( 0.22, 1.0, uEyeIn );\n#include <opaque_fragment>')      // (and the film itself is in the shade of the lane)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uSkyC * ( gDust * 0.62 * uEyeIn );');
  };
  mat.customProgramCacheKey = () => 'gz-dustyglass';
  mat.onBeforeRender = (r, s, cam) => { const p = cam.position; U.uEyeIn.value = (game.world?.rooms || []).some((q) => p.x > q.x0 && p.x < q.x1 && p.z > q.z0 && p.z < q.z1 && p.y > q.y0 && p.y < q.y0 + q.h + 0.3) ? 1 : 0;      // (which side of the pane one stands on. EYE.in would do for a yard, but it opens in a narrow lane as well: the panes there stood full of daylight)
    const c = game.weather?.cur; if (c?.hor) U.uSkyC.value.copy(c.hor).lerp(c.sky, 0.35); };
}

const THICK = 0.025;   // pane thickness (sits at the centre of the wall)
const GONE = -999;     // broken pane's physics box is parked below the world

export class Glass {
  constructor(game) {
    this.game = game;
    this.world = null;
    this.panes = [];
    this.mesh = null;
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
  }

  /** New raid: build panes for the current world (first time) or restore every broken one. */
  prepare(world) {
    if (world !== this.world) this.build(world);
    else this.reset();
  }

  clear() {
    if (this.mesh) { this.game.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
    this.mesh = null;
    this.panes = [];
  }

  build(world) {
    this.clear();
    this.world = world;
    const phys = this.game.phys;
    const seen = new Set();
    for (const w of world.windows || []) {
      const a0 = w.a + 0.01, a1 = w.b - 0.01, y0 = w.y0 + 0.01, y1 = w.y1 - 0.01;
      if (a1 - a0 < 0.25 || y1 - y0 < 0.25) continue;
      if (a1 - a0 > 3.2 || y1 - y0 > 2.8 || y0 < -0.2) continue;   // only real windows: not big structural gaps or underground openings
      const key = `${w.axis}:${w.fixed.toFixed(2)}:${a0.toFixed(2)}:${y0.toFixed(2)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const c = w.axis === 'x'
        ? [a0, y0, w.fixed - THICK / 2, a1, y1, w.fixed + THICK / 2]
        : [w.fixed - THICK / 2, y0, a0, w.fixed + THICK / 2, y1, a1];
      const pb = phys.addBox(c[0], c[1], c[2], c[3], c[4], c[5], 'glass', { noBullet: true, noNav: true });
      this.panes.push({ c, pb, alive: true });
    }
    if (!this.panes.length) return;
    const own = world.paneMaterial?.(), mat = own || new THREE.MeshStandardMaterial({ color: 0xa9c4cc, metalness: 0.2, roughness: 0.04, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });
    if (!own && world.props?.on) { mat.side = THREE.FrontSide; dusty(mat, this.game); }      // (a box: both ways one sees one face of it, not two layers of dirt)
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, this.panes.length);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.panes.forEach((p, i) => this.place(i, true));
    this.game.scene.add(this.mesh);
  }

  place(i, on) {
    const p = this.panes[i], c = p.c;
    this._p.set((c[0] + c[3]) / 2, (c[1] + c[4]) / 2, (c[2] + c[5]) / 2);
    if (on) this._s.set(c[3] - c[0], c[4] - c[1], c[5] - c[2]); else this._s.set(0, 0, 0);
    this._m.compose(this._p, this._q, this._s);
    this.mesh.setMatrixAt(i, this._m);
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  reset() {
    this.panes.forEach((p, i) => {
      if (p.alive) return;
      p.alive = true;
      const b = p.pb, c = p.c;
      b.x0 = c[0]; b.y0 = c[1]; b.z0 = c[2]; b.x1 = c[3]; b.y1 = c[4]; b.z1 = c[5];
      if (this.mesh) this.place(i, true);
    });
  }

  /** Shatter every intact pane the segment o → o + d·len crosses. Returns how many broke. */
  hitSegment(o, d, len, noise = false) {
    if (!this.panes.length || !(len > 0)) return 0;
    const ex = o.x + d.x * len, ey = o.y + d.y * len, ez = o.z + d.z * len;
    const bx0 = Math.min(o.x, ex), bx1 = Math.max(o.x, ex), by0 = Math.min(o.y, ey), by1 = Math.max(o.y, ey), bz0 = Math.min(o.z, ez), bz1 = Math.max(o.z, ez);
    let n = 0;
    for (let i = 0; i < this.panes.length; i++) {
      const p = this.panes[i];
      if (!p.alive) continue;
      const c = p.c;
      if (c[3] < bx0 || c[0] > bx1 || c[4] < by0 || c[1] > by1 || c[5] < bz0 || c[2] > bz1) continue;
      const t = slab(o, d, c, len);
      if (t === null) continue;
      this.shatter(i, o.x + d.x * t, o.y + d.y * t, o.z + d.z * t, d, false, noise);
      n++;
    }
    return n;
  }

  /** Vault planning: hide intact panes within r of (x,z) from physics. Returns a token for unhide(). */
  hideNear(x, z, r) {
    const out = [];
    for (let i = 0; i < this.panes.length; i++) {
      const P = this.panes[i];
      if (!P.alive) continue;
      const c = P.c;
      const qx = Math.max(c[0], Math.min(x, c[3])), qz = Math.max(c[2], Math.min(z, c[5]));
      if ((qx - x) ** 2 + (qz - z) ** 2 > r * r) continue;
      P.pb.y0 = P.pb.y1 = GONE;
      out.push(i);
    }
    return out;
  }
  unhide(list) { for (const i of list) { const P = this.panes[i], c = P.c; if (P.alive) { P.pb.y0 = c[1]; P.pb.y1 = c[4]; } } }

  /** Indices (from `list`) of intact panes crossed by the polyline pts, with a body of radius r around it. */
  crossed(list, pts, r = 0.3) {
    const hit = [];
    for (const i of list) {
      const P = this.panes[i];
      if (!P.alive) continue;
      const c = P.c;
      for (let k = 1; k < pts.length && !hit.includes(i); k++) {
        const a = pts[k - 1], b = pts[k];
        for (const hy of [0.3, 0.9]) {   // body: feet → chest while going through
          const o = { x: a.x, y: a.y + hy, z: a.z }, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, len = Math.hypot(dx, dy, dz);
          if (len < 1e-4) continue;
          const g = [c[0] - r, c[1], c[2] - r, c[3] + r, c[4], c[5] + r];
          if (slab(o, { x: dx / len, y: dy / len, z: dz / len }, g, len) !== null) { hit.push(i); break; }
        }
      }
    }
    return hit;
  }

  /** Climbing through a window: smash the panes in the way (with noise). */
  smash(list, dir) {
    for (const i of list) {
      const P = this.panes[i];
      if (!P.alive) continue;
      const c = P.c;
      this.shatter(i, (c[0] + c[3]) / 2, (c[1] + c[4]) / 2, (c[2] + c[5]) / 2, dir, false, true);
    }
  }

  /** Does an intact pane stand between a and b? (bots can't spot anyone through glass) */
  blocks(ax, ay, az, bx, by, bz) {
    if (!this.panes.length) return false;
    const dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.hypot(dx, dy, dz);
    if (!(len > 1e-4)) return false;
    const o = { x: ax, y: ay, z: az }, d = { x: dx / len, y: dy / len, z: dz / len };
    const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), y0 = Math.min(ay, by), y1 = Math.max(ay, by), z0 = Math.min(az, bz), z1 = Math.max(az, bz);
    for (const p of this.panes) {
      if (!p.alive) continue;
      const c = p.c;
      if (c[3] < x0 || c[0] > x1 || c[4] < y0 || c[1] > y1 || c[5] < z0 || c[2] > z1) continue;
      if (slab(o, d, c, len) !== null) return true;
    }
    return false;
  }

  /** Grenade blast: panes within r metres of p. */
  blast(p, r) {
    for (let i = 0; i < this.panes.length; i++) {
      const P = this.panes[i];
      if (!P.alive) continue;
      const c = P.c;
      const qx = Math.max(c[0], Math.min(p.x, c[3])), qy = Math.max(c[1], Math.min(p.y, c[4])), qz = Math.max(c[2], Math.min(p.z, c[5]));
      if ((qx - p.x) ** 2 + (qy - p.y) ** 2 + (qz - p.z) ** 2 > r * r) continue;
      this.shatter(i, qx, qy, qz, { x: qx - p.x, y: 0, z: qz - p.z }, true);
    }
  }

  shatter(i, x, y, z, dir, quiet = false, noise = false) {
    const p = this.panes[i], g = this.game, c = p.c;
    p.alive = false;
    const b = p.pb;
    b.y0 = b.y1 = GONE;   // no longer blocks anything
    if (this.mesh) this.place(i, false);
    g.effects?.glassBreak?.(c, { x, y, z }, dir);   // pieces along the cracks, remains in the frame (src/fx/shards.js)
    if (!quiet || Math.random() < 0.5) g.audio?.sfx('glass_break', { pos: { x, y, z }, size: (c[3] - c[0] + c[5] - c[2]) * (c[4] - c[1]), pitch: rand(0.9, 1.1) });
    if (noise && g.state === 'raid' && g.player) g.onNoise?.(new THREE.Vector3(x, y, z), 14, g.player);   // a silent swing through a window still rings out
  }
}

/** Ray (origin o, unit dir d) vs box c=[x0,y0,z0,x1,y1,z1] within [0, len] → entry t or null. */
function slab(o, d, c, len) {
  let t0 = 0, t1 = len;
  for (let a = 0; a < 3; a++) {
    const oo = a === 0 ? o.x : a === 1 ? o.y : o.z, dd = a === 0 ? d.x : a === 1 ? d.y : d.z;
    const lo = c[a], hi = c[a + 3];
    if (Math.abs(dd) < 1e-9) { if (oo < lo || oo > hi) return null; continue; }
    let ta = (lo - oo) / dd, tb = (hi - oo) / dd;
    if (ta > tb) { const s = ta; ta = tb; tb = s; }
    if (ta > t0) t0 = ta;
    if (tb < t1) t1 = tb;
    if (t0 > t1) return null;
  }
  return t0;
}
