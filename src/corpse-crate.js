// A body the player has been through is packed into a small case, so searched and unsearched are told apart at a glance.
// The case holds the same loot (main.js looks into it like any box). No blue-green tape on it: the tape marks what has not been opened.
import * as THREE from 'three';

let parts = null;
function make() {
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.15, ...o });
  return { body: std('#4a4b42'), trim: std('#25261f', { roughness: 0.6, metalness: 0.4 }), inside: std('#0e0e0c', { roughness: 1 }), tag: std('#a9a596', { roughness: 0.9, metalness: 0 }),
    box: new THREE.BoxGeometry(1, 1, 1) };
}

export function corpseCrate() {
  const P = parts ??= make(), g = new THREE.Group();
  const add = (to, mat, w, h, d, x, y, z) => { const m = new THREE.Mesh(P.box, mat); m.scale.set(w, h, d); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  const W = 0.72, H = 0.26, D = 0.44;
  add(g, P.body, W, H, D, 0, H / 2 + 0.02, 0);
  add(g, P.trim, W + 0.02, 0.035, D + 0.02, 0, H + 0.005, 0); add(g, P.inside, W - 0.07, 0.01, D - 0.07, 0, H + 0.024, 0);
  for (const s of [-1, 1]) { add(g, P.trim, 0.05, H + 0.03, D + 0.025, s * (W / 2 - 0.09), H / 2 + 0.02, 0); add(g, P.trim, 0.1, 0.02, D - 0.06, s * (W / 2 - 0.09), 0.01, 0); }
  add(g, P.tag, 0.16, 0.09, 0.004, 0, H / 2 + 0.04, D / 2 + 0.002);
  const lid = new THREE.Group(); lid.position.set(0, H + 0.03, -D / 2); lid.rotation.x = -1.9; g.add(lid);   // left standing open
  add(lid, P.body, W, 0.05, D, 0, 0.025, D / 2); add(lid, P.trim, W - 0.08, 0.012, D - 0.08, 0, -0.004, D / 2);
  return g;
}
