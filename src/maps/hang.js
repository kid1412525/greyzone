// ============================================================
// GREYZONE — jackets hang on the walls (壁に掛かった上着).
// A jacket that can be searched used to lie on the floor or on a desk, where one took it for rubbish. Every entry of world.loot of that kind gets
// the nearest free piece of wall in the same room: flat, high enough, nothing standing or hanging there, room to stand in front of it.
// l.hang = height of the peg above l.y (the floor there); without a wall in reach (yards) it becomes a toolbox.
// ============================================================
import * as THREE from 'three';
import { placeLoot } from './loot-fix.js';

export const PEG = 1.76, HALF_W = 0.38, LOW = 0.95, DEEP = 0.27;      // m: height of the peg; half the width; how far it reaches down; how far it stands out
const DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]];                         // the ways a wall may look: +z, +x, −z, −x
// found by looking (tools: pictures of every one): walls whose visible face is not the solid one, or where something without a body hangs. [x, z, radius]
const NOT = { launch: [], outskirts: [], facility: [], metro: [[29.9, 9.8, 2.6], [-34.2, -61.9, 2.2]], harbor: [[23.6, 3.0, 1.5]], space: [[-22, -4.8, 4], [-40.7, -11, 5], [-46, -7.5, 8], [33, -10.5, 10], [-27.7, -2.3, 1.2], [-52.1, -2.3, 1.4]], dam: [[-98.1, -76.9, 1], [-80.1, -60.9, 1.1], [-86.1, -60.9, 1.1], [-80.1, -58.6, 0.9], [-86.1, -58.6, 0.9], [-92.1, -58.7, 1], [30.6, 0.9, 1.3], [-92.1, -76.9, 1.1], [-80.1, -76.9, 1.1], [-98.1, -60.9, 1.1], [-92.1, -60.9, 1.1], [-92.1, -59.6, 0.8], [-85.9, -54.9, 0.6], [-76.4, -78.9, 2]] };

/** What may not move or vanish behind a jacket: door leaves, glass. */
const solidWall = (b) => b && !b.terrain && !b.noBullet && b.mat !== 'glass' && b.mat !== 'fence' && b.y1 - b.y0 > 1.2;

/** The nearest free wall round (x, y, z) (y: where the jacket lay): { x, y (floor), z, rot } or null. solid: boxes of furniture; taken: [x, y, z] of other jackets. */
export function wallSpot(w, x, y, z, solid, taken, reach = 6.5) {
  const leaves = new Set((w.lockedRooms || []).map((r) => r.box)), firm = (b) => solidWall(b) && !leaves.has(b);
  const ph = w.phys, eye = y + (y % 4.4 > 0.35 && y % 4.4 < 1.3 ? 0.75 : 1.25), C = [], bad = NOT[w.mapId] || [], tmp = [];
  const see = (x0, z0, x1, z1, h) => { const dx = x1 - x0, dz = z1 - z0, d = Math.hypot(dx, dz); return d < 0.05 || !ph.raycast(x0, h, z0, dx / d, 0, dz / d, d, null, true); };
  // walls seen from where it lay, and from a few steps to the sides
  for (const [ox, oz] of [[0, 0], [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9], [2.2, 0], [-2.2, 0], [0, 2.2], [0, -2.2], [3.6, 0], [-3.6, 0], [0, 3.6], [0, -3.6]]) {
    if (!see(x, z, x + ox, z + oz, eye)) continue;
    for (const [nx, nz] of DIR) { const h = ph.raycast(x + ox, eye, z + oz, -nx, 0, -nz, reach, null, true); if (h && firm(h.box) && h.nx * nx + h.nz * nz > 0.99) for (let s = -2.4; s <= 2.4; s += 0.2) { const px = x + ox - nx * h.t + (nx ? 0 : s), pz = z + oz - nz * h.t + (nz ? 0 : s); C.push([Math.hypot(px - x, pz - z), px, pz, nx, nz]); } }
  }
  C.sort((a, b) => a[0] - b[0]);
  for (const [d, px, pz, nx, nz] of C) {
    if (d > reach) break; const fx = px + nx * 0.62, fz = pz + nz * 0.62; if (!see(x, z, fx, fz, eye) || bad.some((b) => Math.hypot(b[0] - px, b[1] - pz) < b[2])) continue;
    const g = ph.groundAt(fx, fz, 0.2, y + 0.3); if (g > y + 0.12 || g < y - 1.25 || !ph.free(fx, fz, 0.27, g + 0.08, g + 1.75)) continue;                     // one can stand in front of it
    if (taken.some((q) => Math.abs(q[1] - g) < 1.5 && Math.hypot(q[0] - px, q[2] - pz) < 0.85) || (w.doorways || []).some((q) => Math.abs(q.y0 - g) < 1.5 && Math.hypot((q.axis === 'x' ? px : pz) - Math.max(q.a, Math.min(q.b, q.axis === 'x' ? px : pz)), (q.axis === 'x' ? pz : px) - q.fixed) < 0.62)) continue;
    let ok = true, t0 = null; const mx = px + nx * 0.4, mz = pz + nz * 0.4;                                                          // flat and solid behind all of it, up to the peg and a hand further
    for (const v of [PEG + 0.12, PEG - 0.15, PEG - 0.5, PEG - LOW]) for (const u of [-HALF_W - 0.04, -0.13, 0.13, HALF_W + 0.04]) { const h = ok && ph.raycast(mx + nz * u, g + v, mz + nx * u, -nx, 0, -nz, 0.6, null, true); if (!h || !firm(h.box) || h.nx * nx + h.nz * nz < 0.99) { ok = false; continue; } t0 ??= h.t; if (Math.abs(h.t - t0) > 0.012) ok = false; }
    if (!ok) continue; const wx = mx - nx * t0, wz = mz - nz * t0;
    const X = [wx + nx * 0.01, wx + nx * DEEP], Z = [wz + nz * 0.01, wz + nz * DEEP], e = HALF_W, x0 = Math.min(...X) - (nx ? 0 : e), x1 = Math.max(...X) + (nx ? 0 : e), z0 = Math.min(...Z) - (nz ? 0 : e), z1 = Math.max(...Z) + (nz ? 0 : e), y0 = g + PEG - LOW, y1 = g + PEG + 0.06;
    if (ph.near((x0 + x1) / 2, (z0 + z1) / 2, 0.5, tmp).some((b) => b.x1 > x0 + 0.015 && b.x0 < x1 - 0.015 && b.z1 > z0 + 0.015 && b.z0 < z1 - 0.015 && b.y1 > y0 && b.y0 < y1)) continue;
    if (solid.some((b) => b.max.x > x0 - 0.02 && b.min.x < x1 + 0.02 && b.max.z > z0 - 0.02 && b.min.z < z1 + 0.02 && b.max.y > y0 - 0.03 && b.min.y < y1 + 0.03)) continue;
    if (!ph.raycast(wx + nx * 0.1, g + PEG, wz + nz * 0.1, 0, 1, 0, 12)) continue;                                                         // clothes hang under a roof
    return { x: wx, y: g, z: wz, rot: Math.atan2(nx, nz) };
  }
  return null;
}

export function hangJackets(w) {
  const items = w.props?.items || [], c = new THREE.Vector3(), solid = items.map((it) => { const g = it.q.lods[0]; if (!g.boundingBox) g.computeBoundingBox(); return new THREE.Box3().copy(g.boundingBox).applyMatrix4(it.m); }).filter((b) => { b.getSize(c); return Math.max(c.x, c.z) < 14; });
  const taken = w.hung = [], rest = w.hungNot = []; w.hangSolid = solid;
  for (let i = 0; i < w.loot.length; i++) {
    if (w.loot[i].type !== 'jacket') continue; const l = placeLoot(w.mapId, w.loot[i]), s = wallSpot(w, l.x, l.y || 0, l.z, solid, taken);
    if (s) { taken.push([s.x, s.y, s.z]); w.loot[i] = { ...l, ...s, hang: PEG, fitted: true }; } else { rest.push([l.x, l.y || 0, l.z]); w.loot[i] = { ...l, type: 'toolbox', table: l.table || 'toolbox' }; }
  }
}
