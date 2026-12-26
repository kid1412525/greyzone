// ============================================================
// GREYZONE — soft marks laid over surfaces (軒下と開口の沈み・足跡・埃の膜・輪染み・油染み).
//
// The light volume has cells of 1.25 m: the dark strip under an eave, the shade inside a gateway, the foot of a wall are finer than that.
// One mesh for the shades (they only take light away) and one for the films (dust, oil: lit like everything else). Looks only, nothing random.
//   const m = new Marks(w); m.wall(…) m.floor(…) m.blob(…) …; m.done();
// Off in 画質「低」 and on phones.
// ============================================================
import * as THREE from 'three';
import { lightVolumeShader, fewLights } from '../light-volume.js';
import { PROP_UNIFORMS, propNoise } from '../prop-models.js';

let shadeM = null, filmM = null;
const patch = (lit) => (sh) => {
  if (lit) { lightVolumeShader(sh); fewLights(sh); } propNoise(); sh.uniforms.uPropNoise = PROP_UNIFORMS.uPropNoise;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aM; varying vec4 vM; varying vec3 vMp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vM = aM; vMp = position;');
  // aM: x, y across the mark (-1 … 1; 0, 0 all over: a plain quad whose strength is given at its corners) · z how ragged its edge is (+2 the sole of a shoe, +4 dried salt with a rim, +6 standing damp that shines) · w strength
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vM; varying vec3 vMp; uniform sampler2D uPropNoise; float vPool = 0.0;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix( roughnessFactor, 0.52, smoothstep( 0.06, 0.55, vPool ) );').replace('#include <color_fragment>', `#include <color_fragment>
    if ( vM.w < 0.012 || dot( vM.xy, vM.xy ) > 1.75 && vM.z < 3.5 ) discard;
    { vec2 mq = vMp.xz + vMp.y * vec2( 0.7, 0.4 ); vec3 mA = texture2D( uPropNoise, mq * 0.9 ).rgb, mB = texture2D( uPropNoise, mq * 5.1 + 0.3 ).rgb;
      vec2 bq = vM.xy; float crust = step( 3.5, vM.z ) * step( vM.z, 5.5 ), pool = step( 5.5, vM.z ), shoe = step( 1.5, vM.z ) * step( vM.z, 3.5 ), sole = min( length( vec2( bq.x / 0.86, ( bq.y - 0.34 ) / 0.62 ) ), length( vec2( bq.x / 0.66, ( bq.y + 0.70 ) / 0.28 ) ) ), ragK = vM.z - 2.0 * shoe - 4.0 * crust - 6.0 * pool; float mr = mix( length( vM.xy ), sole * 0.86, shoe ) + ( ( mA.r - 0.5 ) * 0.9 + ( mB.g - 0.5 ) * 0.5 ) * ragK, ma = vM.w * ( 1.0 - smoothstep( 0.35, 1.0, mr ) ); ma *= ( 1.0 - ragK * 0.55 * mB.r ) * ( 1.0 - smoothstep( 0.72, 1.0, max( abs( vM.x ), abs( vM.y ) ) ) );      // (never cut off by the edge of its own square)
      if ( vM.z > 3.5 ) { vec3 mC = texture2D( uPropNoise, mq * 0.31 + 0.6 ).rgb;
      float cr = length( vM.xy ) + ( mA.g - 0.5 ) * 0.55 + ( mC.r - 0.5 ) * 0.7 + ( mB.g - 0.5 ) * 0.16, edge = 1.0 - smoothstep( 0.80, 0.98, max( abs( vM.x ), abs( vM.y ) ) );
      ma = mix( ma, vM.w * edge * ( 1.0 - smoothstep( 0.66, 0.70, cr ) ) * ( 0.08 + 0.22 * smoothstep( 0.46, 0.66, cr ) * ( 0.4 + 1.1 * mC.g ) + 0.50 * smoothstep( 0.46, 0.66, mA.r * 0.6 + mB.b * 0.45 ) ) * ( 0.25 + 1.0 * mB.r ), crust );      /* dried salt: a rim where the water stood, grains and tongues inside */
      ma = mix( ma, vM.w * edge * ( 1.0 - smoothstep( 0.46, 0.72, cr ) ), pool ); vPool = pool * ma; }
      diffuseColor.a *= clamp( ma, 0.0, 1.0 ); if ( diffuseColor.a < 0.010 ) discard; }`);
};
function materials() {
  if (shadeM) return; const o = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexColors: true };
  shadeM = new THREE.MeshBasicMaterial({ ...o, fog: false }); shadeM.name = 'shades'; shadeM.onBeforeCompile = patch(false); shadeM.customProgramCacheKey = () => 'marks-shade';
  filmM = new THREE.MeshStandardMaterial({ ...o, roughness: 0.96 }); filmM.name = 'films'; filmM.onBeforeCompile = patch(true); filmM.customProgramCacheKey = () => 'marks-film';
}

export class Marks {
  constructor(w) { this.w = w; this.on = !!w.props?.on; this.S = [[], [], [], []]; this.W = [[], [], [], []]; this.F = [[], [], [], []]; }
  quad(L, p, m, c, n = [0, 1, 0]) { for (const i of [0, 1, 2, 0, 2, 3]) { L[0].push(...p[i]); L[1].push(...m[i]); L[2].push(...c); L[3].push(...n); } }
  /** Shade on a wall face: along a0…a1, y0…y1, out = ±1 the side it looks to; k0 strength at y0, k1 at y1. */
  wall(axis, fixed, a0, a1, y0, y1, out, k0, k1, c = [0.004, 0.005, 0.006]) {
    if (!this.on) return; const f = fixed + out * 0.012, X = axis === 'x', q = (a, y) => (X ? [a, y, f] : [f, y, a]), ccw = X ? out > 0 : out < 0, n = X ? [0, 0, out] : [out, 0, 0], [a, b] = ccw ? [a0, a1] : [a1, a0];
    this.quad(this.W, [q(a, y0), q(b, y0), q(b, y1), q(a, y1)], [[0, 0, 0, k0], [0, 0, 0, k0], [0, 0, 0, k1], [0, 0, 0, k1]], c, n);
  }
  /** Shade on a floor (up = 1) or a ceiling (up = -1): strength at the four corners x0z0, x1z0, x1z1, x0z1. */
  floor(x0, z0, x1, z1, y, k, up = 1, c = [0.004, 0.005, 0.006]) {
    if (!this.on) return; const p = [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], o = up > 0 ? [3, 2, 1, 0] : [0, 1, 2, 3];
    this.quad(this.S, o.map((i) => p[i]), o.map((i) => [0, 0, 0, k[i]]), c, [0, up, 0]);
  }
  /** Round or long soft spot lying on something: half sizes hx, hz, turned by yaw. film: [r, g, b] = a film that is lit (dust, oil), else a shade. rag 0…1: how torn its edge is. */
  blob(x, y, z, hx, hz, yaw = 0, k = 0.5, { film = null, rag = 0, up = 1 } = {}) {
    if (!this.on) return; const c = Math.cos(yaw), s = Math.sin(yaw), P = [[-1, 1], [1, 1], [1, -1], [-1, -1]]; if (up < 0) P.reverse();
    this.quad(film ? this.F : this.S, P.map(([a, b]) => { const X = x + a * hx * c + b * hz * s, Z = z - a * hx * s + b * hz * c; return [X, typeof y === 'function' ? y(X, Z) : y, Z]; }), P.map(([a, b]) => [a, b, rag, k]), film || [0.004, 0.005, 0.006], [0, up, 0]);
  }
  /** Spot on a wall face. */
  spot(axis, fixed, a, y, ha, hy, out, k, { film = null, rag = 0.6 } = {}) {
    if (!this.on) return; const f = fixed + out * 0.012, X = axis === 'x', ccw = X ? out > 0 : out < 0, P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [ccw ? u : -u, v]);
    this.quad(film ? this.F : this.W, P.map(([u, v]) => (X ? [a + u * ha, y + v * hy, f] : [f, y + v * hy, a + u * ha])), P.map(([u, v]) => [u, v, rag, k]), film || [0.004, 0.005, 0.006], X ? [0, 0, out] : [out, 0, 0]);
  }
  done() {
    if (!this.on) return; materials();
    for (const [L, m, o] of [[this.W, shadeM, 0.45], [this.F, filmM, 0.7], [this.S, shadeM, 0.8]]) {
      if (!L[0].length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L[0], 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(L[1], 4)); g.setAttribute('color', new THREE.Float32BufferAttribute(L[2], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(L[3], 3));
      const q = new THREE.Mesh(g, m); /* what is on a wall comes before the ash that lies in front of it (blanket.js: 0.5), what is on the floor after */ q.name = m.name; q.renderOrder = o; q.receiveShadow = m === filmM; q.castShadow = false; this.w.objects.add(q);
    }
  }
}
