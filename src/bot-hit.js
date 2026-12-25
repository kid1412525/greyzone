// GREYZONE — enemy hit test against the visible model.
// Bots are built from primitive meshes (bots.js buildHumanoid + bosses.js decorate) that walk, crouch and
// aim. Instead of fixed spheres (combat.js rayHumanoid), a ray is tested against each mesh's own shape
// (capsule / sphere / box / cylinder) in the mesh's local space, so what you see is what you hit.
// The body part comes from where the mesh sits in the rig (head / torso / arms / thigh / shin).
import * as THREE from 'three';
import { rayHumanoid } from './combat.js';

const _inv = new THREE.Matrix4(), _o = new THREE.Vector3(), _e = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3();

/** Meshes that can be hit, with their body part. Built once per model (after bosses.js decorations). */
function hitList(m) {
  const root = m.px || m.root;   // the simple shapes; what is drawn is src/chars
  if (m._hit && m._hitN === countMeshes(root)) return m._hit;
  const out = [];
  const legOf = (o) => { for (let i = 0; i < m.legs.length; i++) { const L = m.legs[i]; for (let q = o; q; q = q.parent) if (q === L.thigh || q === L.shin) return i === 0 ? 'legL' : 'legR'; } return null; };
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry || o.userData.noHit) return;   // noHit: cloth / decoration (bot-faction-look.js)
    let part = o.userData.arm || null;
    if (!part) for (let q = o; q && q !== root; q = q.parent) {
      if (q === m.gun) { part = null; break; }
      if (q === m.head) { part = 'head'; break; }
      if (q === m.arms) { part = o.position.x >= 0 ? 'armL' : 'armR'; break; }
      const lg = legOf(q); if (lg) { part = lg; break; }
      if (q === m.torso) { part = 'torso'; break; }
    }
    if (part) out.push({ mesh: o, part });
  });
  m._hit = out; m._hitN = countMeshes(root);
  return out;
}
function countMeshes(root) { let n = 0; root.traverse((o) => { if (o.isMesh) n++; }); return n; }

// ---- ray vs unit shapes in local space (o + t d, d not normalised: t stays in world units) ----
function raySphere(o, d, r) {
  const a = d.dot(d), b = o.dot(d), c = o.dot(o) - r * r, D = b * b - a * c;
  if (D < 0) return null;
  const t = (-b - Math.sqrt(D)) / a;
  return t >= 0 ? t : (c <= 0 ? 0 : null);
}
function rayBox(o, d, hx, hy, hz) {
  let t0 = -Infinity, t1 = Infinity;
  for (const [oo, dd, h] of [[o.x, d.x, hx], [o.y, d.y, hy], [o.z, d.z, hz]]) {
    if (Math.abs(dd) < 1e-9) { if (oo < -h || oo > h) return null; continue; }
    let a = (-h - oo) / dd, b = (h - oo) / dd;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b);
    if (t0 > t1) return null;
  }
  if (t1 < 0) return null;
  return Math.max(0, t0);
}
/** Capsule along local Y: segment y ∈ [-h, h], radius r. */
function rayCapsule(o, d, r, h) {
  let best = null;
  // side (infinite cylinder around Y, clipped to the segment)
  const a = d.x * d.x + d.z * d.z;
  if (a > 1e-12) {
    const b = o.x * d.x + o.z * d.z, c = o.x * o.x + o.z * o.z - r * r, D = b * b - a * c;
    if (D >= 0) {
      const t = (-b - Math.sqrt(D)) / a;
      const y = o.y + t * d.y;
      if (t >= 0 && y >= -h && y <= h) best = t;
    }
  }
  for (const cy of [-h, h]) {   // end caps
    _e.set(o.x, o.y - cy, o.z);
    const t = raySphere(_e, d, r);
    if (t != null && (best == null || t < best)) best = t;
  }
  return best;
}
function rayCylinder(o, d, r, h) {
  let best = null;
  const a = d.x * d.x + d.z * d.z;
  if (a > 1e-12) {
    const b = o.x * d.x + o.z * d.z, c = o.x * o.x + o.z * o.z - r * r, D = b * b - a * c;
    if (D >= 0) { const t = (-b - Math.sqrt(D)) / a; const y = o.y + t * d.y; if (t >= 0 && y >= -h && y <= h) best = t; }
  }
  if (Math.abs(d.y) > 1e-9) for (const cy of [-h, h]) {
    const t = (cy - o.y) / d.y;
    if (t < 0) continue;
    const x = o.x + t * d.x, z = o.z + t * d.z;
    if (x * x + z * z <= r * r && (best == null || t < best)) best = t;
  }
  return best;
}
function rayGeometry(geo, o, d) {
  const P = geo.parameters || {};
  switch (geo.type) {
    case 'SphereGeometry': return raySphere(o, d, P.radius ?? 1);
    case 'CapsuleGeometry': return rayCapsule(o, d, P.radius ?? 0.5, (P.height ?? P.length ?? 1) / 2);
    case 'BoxGeometry': return rayBox(o, d, (P.width ?? 1) / 2, (P.height ?? 1) / 2, (P.depth ?? 1) / 2);
    case 'CylinderGeometry': return rayCylinder(o, d, Math.max(P.radiusTop ?? 0.5, P.radiusBottom ?? 0.5), (P.height ?? 1) / 2);
    default: {
      if (!geo.boundingBox) geo.computeBoundingBox();
      const bb = geo.boundingBox; const c = bb.getCenter(_p), s = bb.getSize(new THREE.Vector3());
      _e.copy(o).sub(c);
      return rayBox(_e, d, s.x / 2, s.y / 2, s.z / 2);
    }
  }
}

/**
 * Ray (o + t·dir, dir normalised) vs a bot's visible model. Returns { t, part } or null.
 * Falls back to the sphere hitboxes when the bot has no model.
 */
export function rayBot(b, ox, oy, oz, dx, dy, dz, maxT) {
  const m = b.m;
  if (!m?.root) return rayHumanoid(ox, oy, oz, dx, dy, dz, maxT, b.pos, b.yaw, b.crouch);
  // quick reject: ray must pass within 1.4 m of the body centre
  const cx = b.pos.x - ox, cy = b.pos.y + 0.9 - oy, cz = b.pos.z - oz;
  const tc = cx * dx + cy * dy + cz * dz;
  if (tc < -1.5 || tc > maxT + 1.5) return null;
  if (cx * cx + cy * cy + cz * cz - tc * tc > 1.4 * 1.4) return null;
  (m.px || m.root).updateWorldMatrix(true, true);
  let best = null;
  for (const { mesh, part } of hitList(m)) {
    if (!mesh.visible) continue;
    _inv.copy(mesh.matrixWorld).invert();
    _o.set(ox, oy, oz).applyMatrix4(_inv);
    _d.set(ox + dx, oy + dy, oz + dz).applyMatrix4(_inv).sub(_o);   // affine: t keeps world units
    const t = rayGeometry(mesh.geometry, _o, _d);
    if (t == null || t > maxT || (best && t >= best.t)) continue;
    best = { t, part, mesh };
  }
  if (!best) return null;
  // a hand or forearm held in front of the face does not save the head behind it
  if (best.part === 'armL' || best.part === 'armR') { let h = null; for (const { mesh, part } of hitList(m)) { if (part !== 'head' || !mesh.visible) continue; _inv.copy(mesh.matrixWorld).invert(); _o.set(ox, oy, oz).applyMatrix4(_inv); _d.set(ox + dx, oy + dy, oz + dz).applyMatrix4(_inv).sub(_o); const t = rayGeometry(mesh.geometry, _o, _d); if (t != null && t <= maxT && t - best.t < 0.8 && (!h || t < h.t)) h = { t, part, mesh }; } if (h) best = h; }
  let part = best.part;
  if (part === 'torso') {   // chest vs belly: where the hit lands along the torso (torso space, origin at the hips)
    _p.set(ox + dx * best.t, oy + dy * best.t, oz + dz * best.t);
    m.torso.worldToLocal(_p);
    part = _p.y < 0.2 ? 'stomach' : 'thorax';
  }
  return { t: best.t, part };
}
