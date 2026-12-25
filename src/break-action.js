// The double barrel opens to be loaded: the barrels drop about the hinge pin, the spent hulls are thrown out, two shells go in by hand.
// The model has no faces where nothing shows while it is shut, so the chambers, the standing breech and the flats are made here.
import * as THREE from 'three';
import { clamp } from './utils.js';
import { sharedGeometry } from './weapon-models.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), sm = (t) => t * t * (3 - 2 * t);
export const BREAK = { open: -0.60, x: 0.0147, y: 0.0360, z: 0.0582, bore: 0.0104, wall: 0.0143 };      // chambers in the space of the barrels (origin: the hinge pin)
let KIT = null;
function kit() {
  if (KIT) return KIT;
  const M = (o) => new THREE.MeshStandardMaterial(o), B = BREAK, g = (x) => (sharedGeometry.add(x), x);
  const steel = M({ color: '#33363a', metalness: 0.85, roughness: 0.42 }), bright = M({ color: '#8f9396', metalness: 0.95, roughness: 0.34 }), dark = M({ color: '#0b0c0d', metalness: 0.4, roughness: 0.7, side: THREE.BackSide }), hull = M({ color: '#7d1f18', roughness: 0.55 }), brass = M({ color: '#b98f45', metalness: 0.9, roughness: 0.32 }), burnt = M({ color: '#241310', roughness: 0.9, side: THREE.DoubleSide });
  // end of the barrels: the outline of both tubes and the lump between them, two bores cut out
  const s = new THREE.Shape(); const c = Math.acos(clamp(B.x / B.wall, -1, 1) * 0.62); s.absarc(-B.x, 0, B.wall, c, Math.PI * 2 - c, false); s.absarc(B.x, 0, B.wall, Math.PI + c, Math.PI * 3 - c, false); s.closePath();
  for (const x of [-B.x, B.x]) { const h = new THREE.Path(); h.absarc(x, 0, B.bore, 0, Math.PI * 2, true); s.holes.push(h); }
  const lathe = (p, n = 28) => { const l = new THREE.LatheGeometry(p.map(([r, z]) => new THREE.Vector2(r, z)), n); l.rotateX(Math.PI / 2); return g(l); };      // [radius, z]
  const box = (w, h, d) => g(new THREE.BoxGeometry(w, h, d)), len = B.z + 0.0012;
  KIT = { flats: box(0.040, 0.016, len - 0.002), slot: box(0.0085, 0.0162, len * 0.62), disc: g(new THREE.CircleGeometry(B.wall - 0.0004, 28)), pit: M({ color: '#0b0c0d', metalness: 0.4, roughness: 0.7 }), steel, bright, dark, hull, brass, burnt, face: g(new THREE.ShapeGeometry(s, 28)), chamber: lathe([[0.0085, -0.085], [0.0085, -0.068], [0.0099, -0.062], [B.bore, 0]]), end: g(new THREE.CircleGeometry(0.0085, 20)),
    rim: lathe([[B.bore, 0], [0.0116, 0.0002]]), cap: lathe([[0, 0.0005], [0.0028, 0.0005], [0.0030, 0.0011], [0.0104, 0.0011], [0.0112, 0.0005], [0.0112, -0.0005]]),
    tube: lathe([[0.0098, -0.032], [0.0098, 0.013]]), base: lathe([[0.0100, 0.012], [0.0101, 0.0275], [0.0112, 0.0275], [0.0112, 0.0290], [0, 0.0290]]) };
  return KIT;
}
/** Everything that belongs to the barrels goes on one pivot at the hinge pin. */
export function breakSetup(G) {
  const K = kit(), B = BREAK, piv = new THREE.Group(), g = G.group, m = (geo, mat, x, y, z, to) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); to.add(o); return o; };
  piv.position.copy(G.barrel.position); g.add(piv); g.updateMatrixWorld(true);
  const keep = new Set([G.body, G.stock, G.mag, G.sight, G.sightDn, G.pgModel, piv].filter(Boolean)), at = V(0, 0, 0), bb = new THREE.Box3(), inv = g.matrixWorld.clone().invert();
  for (const o of g.children.slice()) { if (keep.has(o) || /^arm-/.test(o.name)) continue; bb.setFromObject(o); if (bb.isEmpty()) at.copy(o.position); else bb.getCenter(at).applyMatrix4(inv); if (o === G.barrel || o === G.barrelMod || o === G.muzzle || at.z < piv.position.z - 0.01) piv.attach(o); }
  // the bead stands on the rib, the rear sight on the tang: one mesh in the model, two here
  const bead = [];
  G.sight?.traverse((o) => { if (!o.isMesh) return; const a = o.geometry, p = a.attributes.position, ix = a.index, F = [], R = [], n = ix ? ix.count : p.count, q = V(0, 0, 0), sp = inv.clone().multiply(o.matrixWorld);
    for (let i = 0; i < n; i += 3) { const t = [0, 1, 2].map((k) => (ix ? ix.getX(i + k) : i + k)); (q.fromBufferAttribute(p, t[0]).applyMatrix4(sp).z < piv.position.z ? F : R).push(...t); }
    if (F.length) bead.push([o, F, R]); });
  for (const [o, F, R] of bead) { const cut = (L) => { const c = new THREE.BufferGeometry(); for (const k in o.geometry.attributes) c.setAttribute(k, o.geometry.attributes[k]); c.setIndex(L); return c; }, f = new THREE.Mesh(cut(F), o.material); f.castShadow = o.castShadow; f.receiveShadow = o.receiveShadow; f.name = o.name; f.position.copy(o.position); f.quaternion.copy(o.quaternion); f.scale.copy(o.scale); o.parent.add(f); f.updateMatrixWorld(true); piv.attach(f); f.visible = !!G.sight.visible; (piv.userData.bead ||= []).push(f); if (R.length) o.geometry = cut(R); else o.visible = false; }
  // what shows only while it is open
  const A = new THREE.Group(), C = new THREE.Group(); piv.add(A); g.add(C); A.visible = C.visible = false;
  m(K.face, K.steel, 0, B.y, B.z, A); const rims = [];
  for (const x of [-B.x, B.x]) { m(K.chamber, K.dark, x, B.y, B.z, A); m(K.end, K.dark, x, B.y, B.z - 0.085, A); m(K.rim, K.bright, x, B.y, B.z + 0.0003, A); const r = m(K.cap, K.brass, x, B.y, B.z + 0.0006, A); rims.push(r); }
  const h = piv.position, z0 = h.z + B.z + 0.0012, y0 = h.y + B.y - B.wall - 0.0012;
  m(K.flats, K.steel, 0, y0 - 0.008, (z0 + h.z) / 2 - 0.001, C); m(K.slot, K.pit, 0, y0 - 0.0079, (z0 + h.z) / 2 + 0.002, C);      // the flats the barrels lie on, the slot for the lumps
  for (const x of [-B.x, B.x]) { const f = m(K.disc, K.steel, x, h.y + B.y, z0, C); f.rotation.y = Math.PI; m(K.end, K.dark, x, h.y + B.y, z0 - 0.0002, C).scale.setScalar(0.17); }
  const spent = [-B.x, B.x].map((x) => { const o = new THREE.Group(); m(K.tube, K.hull, 0, 0, 0, o); m(K.tube, K.burnt, 0, 0, 0, o).scale.set(0.96, 0.96, 1); m(K.base, K.brass, 0, 0, 0, o); o.visible = false; o.userData.x = x; g.add(o); return o; });
  return { piv, A, C, rims, spent, k: 0, t: -1 };
}
/** Per frame: k 0..1 how far the gun is in its loading pose (weapons.js tubeK). */
export function breakPose(vm, k, dt) {
  const S = vm.gun.breech; if (!S) return; const o = sm(clamp((k - 0.10) / 0.80, 0, 1)), was = S.k, n = vm.item?.loaded || 0; S.k = o;
  S.piv.rotation.x = BREAK.open * o; S.A.visible = S.C.visible = o > 0.004; S.rims[0].visible = n > 0; S.rims[1].visible = n > 1;
  for (const b of S.piv.userData.bead || []) b.visible = !!vm.gun.sight?.visible;
  if (o > 0.72 && was <= 0.72 && S.t < 0) { S.t = 0; S.n = Math.max(0, 2 - n); }      // the ejectors: only what was fired
  if (S.t >= 0) { S.t += dt; for (let i = 0; i < 2; i++) { const e = S.spent[i], t = S.t, live = i >= 2 - S.n && t < 0.55; e.visible = live; if (!live) continue; e.position.set(e.userData.x + (i ? 0.10 : -0.16) * t, BREAK.y + 0.10 * t, 0.030 + 0.95 * t).applyQuaternion(S.piv.quaternion).add(S.piv.position); e.position.y += 0.55 * t - 4.6 * t * t; e.quaternion.setFromAxisAngle(V(1, 0, 0), -9 * t); e.quaternion.premultiply(S.piv.quaternion); } if (S.t > 0.55 && o < 0.1) S.t = -1; }
}
/** Mouth of chamber i, `back` metres behind it, in gun space. */
export function chamberAt(S, i, back, out) { return out.set(i ? BREAK.x : -BREAK.x, BREAK.y, BREAK.z + back).applyQuaternion(S.piv.quaternion).add(S.piv.position); }
