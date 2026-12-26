// ============================================================
// GREYZONE — where the light of a lamp falls (灯りの落ちる所): the trapezoid a lit doorway throws on the ground, the pool under a lamp, its glow on the wall behind it.
//
// The light volume (src/light-volume.js) knows lamps by the 1.25 m, so what comes out of a door ends in a soft nothing. This multiplies what is already drawn there
// (dst × (1 + light)): stones, snow and ash keep their grain and shadows, black stays black. One draw call for the map, no lamp of three.js, no texture.
//   pool.door(x, z, nx, nz, w, L, k, col)   from the threshold outwards: w = half width of the opening, L = how far
//   pool.spot(x, z, r, k, col)              round, on the ground      pool.wall(axis, fixed, a, y, ra, ry, out, k, col)   on a wall face
//   pool.done()                             in w.settle, after snow and ash: it lies on them
// It fades with the grid power and under the open sun. Off in 画質「低」 and on phones.
// ============================================================
import * as THREE from 'three';
import { blanketH } from './blanket.js';

const NONE = { door() {}, spot() {}, wall() {}, done() {} };
let mat = null;
function material() {
  if (mat) return mat; mat = new THREE.ShaderMaterial({ name: 'pools', uniforms: { uOn: { value: 1 } }, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,      // (alpha says how wet a place is: src/fx/wet.js)
    vertexShader: 'attribute vec4 aP, aQ; attribute vec3 color; varying vec4 vP, vQ; varying vec3 vC; void main(){ vP = aP; vQ = aQ; vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `uniform float uOn; varying vec4 vP, vQ; varying vec3 vC;      // aP: across, out (m) · half width, length   aQ: strength, how it widens, kind (0 door, 1 round), –
      void main() { float m; if ( vQ.z < 0.5 ) { float v = max( vP.y, 0.0 ), soft = 0.06 + 0.17 * v, e = vP.z + vQ.y * v - abs( vP.x ); m = smoothstep( - soft, soft, e ) * pow( max( 0.0, 1.0 - v / vP.w ), 1.3 ) * smoothstep( -0.35, 0.05, vP.y ); }
        else { float r = length( vP.xy ); m = max( 0.0, 1.0 - r ); m = m * m * ( 1.0 + 0.9 * r ); }
        m *= vQ.x * uOn; if ( m < 0.004 ) discard; gl_FragColor = vec4( vC * m, 1.0 ); }` });
  mat.emissiveIntensity = 1; return mat;      // src/indoor-lights.js turns this down with the power
}

export function pools(w) {
  if (!w.props?.on) return NONE; if (w._pools) return w._pools;
  const L = [], C = (c) => new THREE.Color(c), P = {
    door(x, z, nx, nz, hw, len, k, col = '#ffd09a', spread = 0.30) { L.push({ t: 0, x, z, nx, nz, hw, len, k, c: C(col), spread }); },
    spot(x, z, r, k, col = '#ffd09a') { L.push({ t: 1, x, z, r, k, c: C(col) }); },
    wall(axis, fixed, a, y, ra, ry, out, k, col = '#ffd09a', y0 = 0.02) { L.push({ t: 2, axis, fixed, a, y, ra, ry, out, k, c: C(col), y0 }); },
    done() {
      if (!L.length || w._ghost) return; const A = { p: [], P: [], Q: [], c: [] }, I = [], put = (p, a, q, c) => { A.p.push(...p); A.P.push(...a); A.Q.push(...q); A.c.push(c.r, c.g, c.b); };
      const y = (x, z) => w.traces.ground(x, z) + blanketH(w.blankets || [], x, z) + 0.022;
      const grid = (nx, nz, f) => { const b = A.p.length / 3; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) f(i / nx, j / nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = b + j * (nx + 1) + i, c = a + nx + 1; I.push(a, c, a + 1, a + 1, c, c + 1); } };
      for (const l of L) {
        if (l.t === 0) { const W = l.hw + l.spread * l.len + 0.6, u = [-l.nz, l.nx]; grid(Math.ceil(W * 2 / 0.35), Math.ceil((l.len + 0.35) / 0.35), (s, t) => { const a = (s * 2 - 1) * W, v = -0.35 + t * (l.len + 0.35), x = l.x + u[0] * a + l.nx * v, z = l.z + u[1] * a + l.nz * v; put([x, y(x, z), z], [a, v, l.hw, l.len], [l.k, l.spread, 0, 0], l.c); }); }
        else if (l.t === 1) { const n = Math.ceil(l.r * 2 / 0.35); grid(n, n, (s, t) => { const a = s * 2 - 1, b = t * 2 - 1, x = l.x + a * l.r, z = l.z + b * l.r; put([x, y(x, z), z], [a, b, 0, 0], [l.k, 0, 1, 0], l.c); }); }
        else { const f = l.fixed + l.out * 0.02, y0 = Math.max(l.y0, l.y - l.ry), y1 = l.y + l.ry; grid(2, 2, (s, t) => { const a = s * 2 - 1, Y = y0 + (y1 - y0) * t; put(l.axis === 'x' ? [l.a + a * l.ra, Y, f] : [f, Y, l.a + a * l.ra], [a, (Y - l.y) / l.ry, 0, 0], [l.k, 0, 1, 0], l.c); }); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(A.P, 4)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(A.Q, 4)); g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3)); g.setIndex(I);
      const m = material().clone(); m.side = THREE.DoubleSide; m.emissiveIntensity = 1; (w.powerMats ||= []).push(m); const o = new THREE.Mesh(g, m); o.name = 'pools'; o.renderOrder = 2.6; o.castShadow = o.receiveShadow = false; o.userData.noStatic = true;
      o.onBeforeRender = () => { const s = globalThis.game?.weather?.opts || {}; m.uniforms.uOn.value = m.emissiveIntensity * (s.weather === 'clear' && s.time !== 'night' ? 0.55 : 1); m.uniformsNeedUpdate = true; }; w.objects.add(o); w._pools = null;
    } };
  return (w._pools = P);
}
