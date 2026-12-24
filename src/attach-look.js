// ============================================================
// GREYZONE — attachments made with the tools of the guns (tools/guns/parts.py → public/models/mods/*.glb).
// Their origin is the mount point weapons.js already uses, so a part only has to be put there; what still has to be worked out per gun is here.
// ============================================================
import * as THREE from 'three';
import { paintedGun } from './gun-look.js';

const _b = new THREE.Box3(), FLAT = new Map(), LIGHT = new WeakMap();
/** The same for the light models: their picture is laid aside, relief and gloss stay. */
const plain = (m, col) => { let by = LIGHT.get(m); if (!by) LIGHT.set(m, by = {}); if (!by[col]) { const c = by[col] = m.clone(); c.map = null; c.color.set(col); const bare = c.color.g > 0.15; c.roughness = bare ? 0.42 : 0.6; c.metalness = bare ? 0.9 : 0.25; } return by[col]; };
/** A plain colour laid under the baked wear of a part (suppCol in items.js). */
function dye(node, col) {
  if (!FLAT.has(col)) { const c = new THREE.Color(col), t = new THREE.DataTexture(new Uint8Array([...c.toArray().map((x) => Math.round(255 * x)), 255]), 1, 1); t.needsUpdate = true; FLAT.set(col, new THREE.MeshStandardMaterial({ map: t, roughness: 0.52, metalness: 0.12 })); }
  node.traverse((o) => { if (o.isMesh) o.material = paintedGun(o.material, 'dye' + col, FLAT.get(col)) || plain(o.material, col); });
}
/** Suppressor out of three pieces: the back swallows the gun's own muzzle device, the front stands where the plain tube used to end, the middle is drawn out in between.
 *  G: gun, p: muzzle point, len: how far the muzzle moves forward, r: outer radius, def: items.js entry (suppFins, suppCol) */
export function fitSuppressor(c, G, p, len, r, def, pistol = false) {
  const [rear, tube, front, fin] = ['rear', 'tube', 'front', 'fin'].map((n) => c.getObjectByName(n)), k = r / 0.021; let back = pistol ? 0.002 : 0.02; if (!tube) return c;
  if (G.mdev?.visible) { G.group.updateMatrixWorld(true); _b.setFromObject(G.mdev).applyMatrix4(G.group.matrixWorld.clone().invert()); if (isFinite(_b.max.z)) back = THREE.MathUtils.clamp(_b.max.z - p.z + 0.002, 0.01, 0.075); }
  const z1 = 0.01 - len, a = back - 0.046, b = z1 + 0.038; rear.position.z = back; front.position.z = z1; tube.position.z = a; tube.scale.z = Math.max(0.02, (a - b) / 0.1);
  for (const n of [rear, tube, front, fin]) { n.scale.x = k; n.scale.y = k; }
  for (let i = 0; i < (def.suppFins || 0); i++) { const f = fin.clone(); f.position.z = 0.01 - len * (i + 1) / (def.suppFins + 1); c.add(f); } c.remove(fin);
  if (def.suppCol) dye(c, def.suppCol); return c;
}
