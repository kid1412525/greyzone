// ============================================================
// GREYZONE — thin cables (power lines, guy wires), one mesh per map. A 2 cm wire is thinner than a pixel from 20 m on and would break up into dashes, so the
// tube never gets thinner than about a pixel and fades by the part of it that it really covers. No shadows (they would crawl for the same reason).
// ============================================================
import * as THREE from 'three';

export class Wires {
  constructor(world) { this.w = world; this.list = []; }
  /** Cable from a to b ([x, y, z]) hanging `sag` metres low in the middle. */
  add(a, b, sag = 0.7, r = 0.02, color = '#141516') { this.list.push([a, b, sag, r, color]); }

  build(sides = 5) {
    if (!this.list.length) return null;
    const P = [], N = [], C = [], R = [], I = [], c = new THREE.Color(), up = new THREE.Vector3(), d = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
    for (const [a, b, sag, r, color] of this.list) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = sag ? Math.max(8, Math.min(22, Math.round(L / 1.4))) : 1, at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; c.set(color);
      for (let i = 0; i <= n; i++) {
        const p = at(i / n), q0 = at(Math.max(0, i - 1) / n), q1 = at(Math.min(n, i + 1) / n), s0 = P.length / 3;
        d.set(q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]).normalize(); up.set(0, 1, 0); if (Math.abs(d.y) > 0.95) up.set(1, 0, 0); u.crossVectors(d, up).normalize(); v.crossVectors(u, d);
        for (let k = 0; k < sides; k++) { const w = (k / sides) * Math.PI * 2, x = Math.cos(w), y = Math.sin(w); P.push(...p); N.push(u.x * x + v.x * y, u.y * x + v.y * y, u.z * x + v.z * y); C.push(c.r, c.g, c.b); R.push(r); }
        if (i) for (let k = 0; k < sides; k++) { const k1 = (k + 1) % sides, A = s0 - sides + k, B = s0 - sides + k1, D = s0 + k, E = s0 + k1; I.push(A, D, B, B, D, E); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('wireR', new THREE.Float32BufferAttribute(R, 1)); g.setIndex(I); g.computeBoundingSphere();
    const uH = { value: 720 }, m = new THREE.MeshBasicMaterial({ color: '#8c8c8c', vertexColors: true, transparent: true, depthWrite: false });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.wireH = uH;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float wireR; uniform float wireH; varying float vWire;')
        .replace('#include <begin_vertex>', 'float wirePx = 1.25 * length( ( modelViewMatrix * vec4( position, 1.0 ) ).xyz ) / ( projectionMatrix[ 1 ][ 1 ] * wireH ); vWire = clamp( wireR / wirePx, 0.16, 1.0 );\nvec3 transformed = position + normal * max( wireR, wirePx );');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWire;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vWire;');
    };
    const me = new THREE.Mesh(g, m); me.name = 'wires'; me.onBeforeRender = (r) => { const t = r.getRenderTarget(); uH.value = t ? t.height : r.domElement.height; }; this.w.objects.add(me); this.list.length = 0; return me;
  }
}
