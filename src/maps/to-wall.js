// ============================================================
// GREYZONE — lockers, cabinets, shelves, vending machines … stand with their back against the wall.
// Runs once at the end of every map: whatever was put down a hand or an arm's length in front of a wall is pushed back to it,
// a whole row at a time, together with its collision, with what stands on it and with what can be searched there.
// Rows that really stand free (warehouse aisles, back to back) are further away from any wall than REACH and stay.
// ============================================================
import * as THREE from 'three';
import { placeLoot } from './loot-fix.js';

const WALLED = /^(locker|cabinet|shelf|fridge|vending(_b)?|bookshelf_[ab]|gunrack|kitchen|srvrack|powerpanel|fumehood|cigrack|copier|rack4|chalkboard|wboard|noticeboard|mapboard|keybox|timetable|firebox|dboard)$/;
const REACH = 0.95, SKIRT = 0.02, X = 0, Z = 2;

export function toWall(w) {
  const ph = w.phys, items = w.props?.items; if (!items?.length || w.ownLight) return 0;
  const box = (it) => { const g = it.q.lods[0]; if (!g.boundingBox) g.computeBoundingBox(); return new THREE.Box3().copy(g.boundingBox).applyMatrix4(it.m); };
  const L = [];
  for (const it of items) {
    if (!WALLED.test(it.model)) continue; const e = it.m.elements, bx = -e[8], bz = -e[10], l = Math.hypot(bx, bz); if (l < 1e-6 || Math.max(Math.abs(bx), Math.abs(bz)) / l < 0.999) continue;   // the front of every model is +z
    const ax = Math.abs(bx) > Math.abs(bz) ? X : Z, s = Math.sign(ax === X ? bx : bz), b = box(it); L.push({ it, b, ax, s, k: ax === X ? 'x' : 'z', o: ax === X ? 'z' : 'x' });
  }
  // how far it is to the wall: the shortest way over the whole back
  const own = (b, c) => b.x0 >= c.min.x - 0.15 && b.x1 <= c.max.x + 0.15 && b.z0 >= c.min.z - 0.15 && b.z1 <= c.max.z + 0.15;
  const gap = (row) => {
    const { k, o, s } = row[0], u = new THREE.Box3(); for (const r of row) u.union(r.b); const back = s > 0 ? u.max[k] : u.min[k], h = u.max.y - u.min.y; let best = 9, wall = false;
    for (const b of ph.near((u.min.x + u.max.x) / 2, (u.min.z + u.max.z) / 2, Math.max(u.max.x - u.min.x, u.max.z - u.min.z) / 2 + REACH + 0.5)) {
      if (b.y1 < u.min.y + 0.06 || b.y0 > u.max.y - 0.03 || own(b, u)) continue; if (b[o + '1'] < u.min[o] + 0.03 || b[o + '0'] > u.max[o] - 0.03) continue;
      const d = s > 0 ? b[k + '0'] - back : back - b[k + '1']; if (d < -0.12) { if ((s > 0 ? b[k + '1'] : -b[k + '0']) > (s > 0 ? back : -back) + 0.02) return [0, false]; continue; }
      if (d < best) best = d; if (d < REACH && b.y0 < u.min.y + h * 0.4 && b.y1 > u.min.y + h * (d < 0.35 ? 0.42 : 0.7) && Math.min(b[o + '1'], u.max[o]) - Math.max(b[o + '0'], u.min[o]) > (u.max[o] - u.min[o]) * 0.3) wall = true;
    }
    return [best, wall, u];
  };
  const seen = new Set(); let n = 0;
  for (const a of L) {
    if (seen.has(a)) continue; const row = [a]; seen.add(a);
    for (let i = 0; i < row.length; i++) for (const q of L) { const p = row[i]; if (seen.has(q) || q.ax !== p.ax || q.s !== p.s || Math.abs(q.b.min.y - p.b.min.y) > 0.3 || Math.abs((p.s > 0 ? p.b.max : p.b.min)[p.k] - (p.s > 0 ? q.b.max : q.b.min)[p.k]) > 0.08) continue; if (q.b.min[p.o] > p.b.max[p.o] + 0.15 || q.b.max[p.o] < p.b.min[p.o] - 0.15) continue; seen.add(q); row.push(q); }
    let [d, wall, u] = gap(row); if (!wall || d < 0.05 || d > REACH) { if (d >= 0.05 && d < 1.2) (w.wallSkip ||= []).push([a.it.model, +a.b.min.x.toFixed(1), +a.b.min.z.toFixed(1), +d.toFixed(2), 'no wall']); continue; }
    let dx = 0, dz = 0;
    // other furniture in the way behind it: the row stays
    const f = u.clone(); f.expandByVector(new THREE.Vector3(-0.03, -0.05, -0.03)); if (a.s > 0) { f.min[a.k] = u.max[a.k] + 0.01; f.max[a.k] = u.max[a.k] + d - 0.05; } else { f.max[a.k] = u.min[a.k] - 0.01; f.min[a.k] = u.min[a.k] - d + 0.05; }
    const mine = new Set(row.map((r) => r.it)), on = (x, y, z) => x > u.min.x - 0.02 && x < u.max.x + 0.02 && z > u.min.z - 0.02 && z < u.max.z + 0.02 && y > u.min.y - 0.02 && y < u.max.y + 0.9, c = new THREE.Vector3(), M = new THREE.Matrix4().makeTranslation(dx, 0, dz), go = [], out = []; let blocked = false;
    for (const it of items) { if (mine.has(it)) { go.push(it); continue; } const e = it.m.elements; if (Math.abs(e[12] - u.min.x) > 9 && Math.abs(e[12] - u.max.x) > 9) continue; const b = box(it); b.getCenter(c); if (on(c.x, c.y, c.z) && b.max.y - b.min.y < 1.2) go.push(it); else if (f.max[a.k] > f.min[a.k] && b.intersectsBox(f) && b.max.y - b.min.y > 0.25) {
      if (b.max[a.k] - b.min[a.k] < 0.26 && b.min.y > u.min.y + 0.4) { d = Math.min(d, a.s > 0 ? b.min[a.k] - u.max[a.k] : u.min[a.k] - b.max[a.k]); continue; }   // hooks, a blind: up to them
      if (/^(boxes_open|papers|litter|files|cardboard)/.test(it.model || '')) { out.push(it); continue; }                                                                 // rubbish behind it goes
      blocked = it.model || true; break; } }
    if (blocked) { (w.wallSkip ||= []).push([a.it.model, +a.b.min.x.toFixed(1), +a.b.min.z.toFixed(1), +d.toFixed(2), blocked]); continue; }
    if (d < 0.05) continue;
    { const q = (d - SKIRT) * a.s; if (a.ax === X) dx = q; else dz = q; M.makeTranslation(dx, 0, dz); } for (const it of out) items.splice(items.indexOf(it), 1);
    for (const it of go) it.m.premultiply(M);
    const small = (b) => b.x1 - b.x0 < u.max.x - u.min.x + 0.12 && b.z1 - b.z0 < u.max.z - u.min.z + 0.12 && on((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2), B = new Set();
    for (const b of ph.near((u.min.x + u.max.x) / 2, (u.min.z + u.max.z) / 2, Math.max(u.max.x - u.min.x, u.max.z - u.min.z) / 2)) if (small(b)) B.add(b);
    for (const r of w.recs) if (small(r)) { if (r.pb) B.add(r.pb); if (r.bt) for (let i = r.start; i < r.start + 72; i += 3) { r.bt.p[i] += dx; r.bt.p[i + 2] += dz; } r.x0 += dx; r.x1 += dx; r.z0 += dz; r.z1 += dz; }
    for (const [, F] of w.refit || []) for (const b of F) if (b[3] - b[0] < u.max.x - u.min.x + 0.12 && b[5] - b[2] < u.max.z - u.min.z + 0.12 && on((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2)) { b[0] += dx; b[3] += dx; b[2] += dz; b[5] += dz; }
    for (const s of w.shelves || []) if (s[3] - s[0] < u.max.x - u.min.x + 0.12 && s[5] - s[2] < u.max.z - u.min.z + 0.12 && on((s[0] + s[3]) / 2, (s[1] + s[4]) / 2, (s[2] + s[5]) / 2)) { s[0] += dx; s[3] += dx; s[2] += dz; s[5] += dz; }
    for (const b of B) ph.shift(b, dx, dz);
    for (let i = 0; i < w.loot.length; i++) { const l = w.loot[i]; if (!on(l.x, l.y ?? 0, l.z)) continue; const q = placeLoot(w.mapId, l); w.loot[i] = { ...q, x: q.x + dx, z: q.z + dz, fitted: true }; }
    (w.walled ||= []).push([a.it.model, row.length, +((u.min.x + u.max.x) / 2).toFixed(1), +u.min.y.toFixed(1), +((u.min.z + u.max.z) / 2).toFixed(1), +(d - SKIRT).toFixed(2)]); n += row.length;
  }
  return n;
}
