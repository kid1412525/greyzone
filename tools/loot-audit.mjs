#!/usr/bin/env node
// Loot placement audit (漁り場所の点検): opens a map in headless Chromium and checks every container —
// front facing a wall, stuck into a physics box or a visible prop, hidden inside something, no floor under it,
// nowhere to stand in front. For each problem it also searches the nearest good position / facing.
//   node tools/loot-audit.mjs <mapId>[,<mapId>…] [--url http://localhost:5174]
// Prints ready-made entries for src/maps/loot-fix.js (new maps: fix the builder's own coordinates instead).
import { takeSlot } from './slot.mjs';
import { chromium } from 'playwright';
const maps = (process.argv[2] || 'outskirts').split(',');
const ui = process.argv.indexOf('--url'), url = ui > 0 ? process.argv[ui + 1] : 'http://localhost:5174';
const PAGE = String.raw`(async () => {
  const g = window.game, sl = (t) => new Promise((r) => setTimeout(r, t));
  const map = new URLSearchParams(location.search).get('m');
  try { await Promise.race([(await import('/src/prop-models.js')).propsReady(), sl(30000)]); } catch (e) { await sl(8000); }      // without the models the map is built in its plain look, and shelves are not what the player sees
  g.startRaid(map); await sl(6000);
  const SIZE = { crate: [0.9, 0.62, 0.62], toolbox: [0.55, 0.3, 0.28], medcase: [0.6, 0.38, 0.4], weaponbox: [1.3, 0.32, 0.5], jacket: [0.7, 0.18, 0.5], safe: [0.7, 0.8, 0.65], computer: [0.22, 0.48, 0.5], filing: [0.55, 1.3, 0.6], military: [1.1, 0.55, 0.6] };
  const list = g.containers.list.filter((c) => !c.extra && c.model), phys = g.phys;
  const V = g.camera.position.constructor, M4 = g.camera.matrixWorld.constructor;
  const skip = new Set(); g.containers.group.traverse((o) => skip.add(o));
  for (const b of g.bots.bots) b.m.root.traverse((o) => skip.add(o));
  // triangles near each container (2.2 m)
  const R = 2.2, CS = 4, cell = new Map(), key = (i, j) => (i + 1000) * 4096 + j + 1000;
  const near = list.map(() => []);
  list.forEach((c, i) => { const p = c.model.position; for (let a = Math.floor((p.x - R) / CS); a <= Math.floor((p.x + R) / CS); a++) for (let e = Math.floor((p.z - R) / CS); e <= Math.floor((p.z + R) / CS); e++) { const k = key(a, e); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(i); } });
  const va = new V(), vb = new V(), vc = new V(), im = new M4(), mw = new M4();
  const visit = (o, mat) => {
    const pos = o.geometry.attributes.position, idx = o.geometry.index, n = idx ? idx.count : pos ? pos.count : 0;
    for (let i = 0; i < n; i += 3) {
      const i0 = idx ? idx.getX(i) : i, i1 = idx ? idx.getX(i + 1) : i + 1, i2 = idx ? idx.getX(i + 2) : i + 2;
      va.fromBufferAttribute(pos, i0).applyMatrix4(mat); vb.fromBufferAttribute(pos, i1).applyMatrix4(mat); vc.fromBufferAttribute(pos, i2).applyMatrix4(mat);
      const x0 = Math.min(va.x, vb.x, vc.x), x1 = Math.max(va.x, vb.x, vc.x), y0 = Math.min(va.y, vb.y, vc.y), y1 = Math.max(va.y, vb.y, vc.y), z0 = Math.min(va.z, vb.z, vc.z), z1 = Math.max(va.z, vb.z, vc.z);
      if (x1 - x0 > 400) continue;
      let seen = null;
      for (let a = Math.floor(x0 / CS); a <= Math.floor(x1 / CS); a++) for (let e = Math.floor(z0 / CS); e <= Math.floor(z1 / CS); e++) for (const k of cell.get(key(a, e)) || []) {
        const p = list[k].model.position; if (x1 < p.x - R || x0 > p.x + R || z1 < p.z - R || z0 > p.z + R || y1 < p.y + 0.03 || y0 > p.y + 2.1) continue;
        seen ||= new Set(); if (seen.has(k)) continue; seen.add(k);
        near[k].push([va.x, va.y, va.z, vb.x, vb.y, vb.z, vc.x, vc.y, vc.z, x0, y0, z0, x1, y1, z1]);
      }
    }
  };
  g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => {
    if (!o.isMesh || skip.has(o) || !o.visible || o === g.world.sky || /grime|decal|stain|puddle/i.test(o.material?.name || '')) return;
    const mt = Array.isArray(o.material) ? o.material[0] : o.material; if (mt?.polygonOffset) return;
    if (o.isBatchedMesh) { const P = o.userData.props; if (!P) return; for (const it of P.items) { const g = it.q.lods[Math.min(1, it.q.lods.length - 1)]; mw.multiplyMatrices(o.matrixWorld, it.m); visit({ geometry: g }, mw.clone()); } return; }
    if (o.geometry.index && !o.isInstancedMesh) { o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox; if (bb.max.x - bb.min.x > 150) return; }   // the ground itself
    if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, im); mw.multiplyMatrices(o.matrixWorld, im); const e = mw.elements; if (Math.abs(e[0]) + Math.abs(e[5]) + Math.abs(e[10]) < 1e-6) continue; visit(o, mw); } } else visit(o, o.matrixWorld);
  });
  const triBox = (T, px, py, pz, r, hx, hy, hz) => {
    const cs = Math.cos(-r), sn = Math.sin(-r), v = [];
    for (let i = 0; i < 9; i += 3) { const dx = T[i] - px, dz = T[i + 2] - pz; v.push([dx * cs + dz * sn, T[i + 1] - py, -dx * sn + dz * cs]); }
    const [a, b, c] = v;
    for (const [k, h] of [[0, hx], [1, hy], [2, hz]]) if (Math.min(a[k], b[k], c[k]) > h || Math.max(a[k], b[k], c[k]) < -h) return false;
    const e = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - b[0], c[1] - b[1], c[2] - b[2]], [a[0] - c[0], a[1] - c[1], a[2] - c[2]]];
    const n = [e[0][1] * e[1][2] - e[0][2] * e[1][1], e[0][2] * e[1][0] - e[0][0] * e[1][2], e[0][0] * e[1][1] - e[0][1] * e[1][0]], ax = [n];
    for (const q of e) ax.push([0, -q[2], q[1]], [q[2], 0, -q[0]], [-q[1], q[0], 0]);
    for (const x of ax) { const rr = hx * Math.abs(x[0]) + hy * Math.abs(x[1]) + hz * Math.abs(x[2]), p = v.map((q) => q[0] * x[0] + q[1] * x[1] + q[2] * x[2]); if (Math.min(...p) > rr || Math.max(...p) < -rr) return false; }
    return true;
  };
  const rayTri = (O, D, T) => {   // Moller-Trumbore, two-sided, D not normalised (t in 0..1 = eye..point)
    const e1x = T[3] - T[0], e1y = T[4] - T[1], e1z = T[5] - T[2], e2x = T[6] - T[0], e2y = T[7] - T[1], e2z = T[8] - T[2];
    const px = D[1] * e2z - D[2] * e2y, py = D[2] * e2x - D[0] * e2z, pz = D[0] * e2y - D[1] * e2x, det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-9) return null; const inv = 1 / det, tx = O[0] - T[0], ty = O[1] - T[1], tz = O[2] - T[2];
    const u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) return null;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (D[0] * qx + D[1] * qy + D[2] * qz) * inv; if (v < 0 || u + v > 1) return null;
    return (e2x * qx + e2y * qy + e2z * qz) * inv;
  };
  // evaluate a pose; own boxes of every container are parked while testing the one being solved
  const evalPose = (c, k, x, y, z, r) => {
    const [w, h, d] = SIZE[c.type], own = c.model.userData.box;
    const cs = Math.abs(Math.cos(r)), sn = Math.abs(Math.sin(r));
    let pen = 0;
    const hx = (w * cs + d * sn) / 2 - 0.03, hz = (w * sn + d * cs) / 2 - 0.03;
    for (const b of phys.near(x, z, Math.max(hx, hz))) { if (b === own || b.y1 <= y + 0.05 || b.y0 >= y + h - 0.03) continue; const ox = Math.min(b.x1, x + hx) - Math.max(b.x0, x - hx), oz = Math.min(b.z1, z + hz) - Math.max(b.z0, z - hz); if (ox > 0 && oz > 0) pen = Math.max(pen, Math.min(ox, oz)); }
    let vis = 0; const m = 0.03;
    for (const T of near[k]) { const rr = Math.hypot(w, d) / 2; if (T[12] < x - rr || T[9] > x + rr || T[14] < z - rr || T[11] > z + rr || T[13] < y + 0.05 || T[10] > y + h) continue; if (triBox(T, x, y + h / 2 + 0.01, z, r, w / 2 - m, h / 2 - 0.045, d / 2 - m)) vis++; }
    const ray = (dx, dz, ex, off, yy) => { const hit = phys.raycast(x + dx * (ex - 0.02) - dz * off, yy, z + dz * (ex - 0.02) + dx * off, dx, 0, dz, 3, own); return hit ? hit.t : 3; };
    const clear = (dx, dz, ex, hw) => Math.min(...[-0.7, 0, 0.7].map((q) => ray(dx, dz, ex, q * hw, y + h * 0.55)));
    const fx = Math.sin(r), fz = Math.cos(r);
    const F = clear(fx, fz, d / 2, w / 2), B = clear(-fx, -fz, d / 2, w / 2);
    let sup = 0;   // worst support error over centre + corners
    const y0 = own?.y0, y1 = own?.y1; if (own) own.y0 = own.y1 = -99;
    for (const [a, b] of [[0, 0], [0.42, 0.42], [-0.42, 0.42], [0.42, -0.42], [-0.42, -0.42]]) { const lx = a * w, lz = b * d, qx = x + lx * Math.cos(r) + lz * Math.sin(r), qz = z - lx * Math.sin(r) + lz * Math.cos(r); const gy = phys.groundAt(qx, qz, 0.02, y + 0.1, 0.05); sup = Math.max(sup, Math.abs(gy - y)); }
    // somewhere to stand in front (floor below the container)
    let stand = false; const fl = phys.groundAt(x + fx * (d / 2 + 0.55), z + fz * (d / 2 + 0.55), 0.1, y + 0.2, 0.3);
    for (const dist of [0.45, 0.6, 0.8]) for (const s of [0, 0.35, -0.35]) { const qx = x + fx * (d / 2 + dist) + fz * s, qz = z + fz * (d / 2 + dist) - fx * s; if (phys.free(qx, qz, 0.28, fl + 0.6, fl + 1.7)) stand = true; }
    if (own) { own.y0 = y0; own.y1 = y1; }
    // can someone standing in front actually see it? (hidden inside a box / behind a shelf post)
    let vf = 0;
    const cr = Math.cos(r), sr = Math.sin(r), W = (lx, ly, lz) => [x + lx * cr + lz * sr, y + ly, z - lx * sr + lz * cr];
    const pts = [[0, h * 0.5, d / 2 + 0.012], [-w * 0.35, h * 0.6, d / 2 + 0.012], [w * 0.35, h * 0.6, d / 2 + 0.012], [0, h + 0.012, 0.05], [-w * 0.3, h + 0.012, d * 0.2], [w * 0.3, h + 0.012, d * 0.2]].map((q) => W(...q));
    const cand = near[k].filter((T) => T[13] > y + 0.02);
    for (const [ex, ez] of [[0, 1.0], [0.45, 0.95], [-0.45, 0.95]]) {
      const ey = Math.max(fl + 1.55, y + h + 0.25) - y, E = W(ex, ey, d / 2 + ez); let n = 0;
      for (const P of pts) { const D = [P[0] - E[0], P[1] - E[1], P[2] - E[2]]; let ok = true; for (const T of cand) { const t = rayTri(E, D, T); if (t !== null && t > 0.02 && t < 0.985) { ok = false; break; } } if (ok) n++; }
      vf = Math.max(vf, n / pts.length);
    }
    return { pen, vis, F, B, sup, stand, vf };
  };
  const bad = (c, e, e0) => { const need = c.type === 'jacket' ? 0 : 0.75; return (e.pen > 0.02) || e.vis > 0 || e.F < need || !e.stand || e.vf < 0.5 || (e.sup > Math.max(0.06, (e0 ? e0.sup : 0) + 0.001)); };
  const out = [], left = [];
  const only = window.__only;
  for (let k = 0; k < list.length; k++) {
    const c = list[k]; if (only && !only.includes(k)) continue;
    const p = c.model.position, r0 = c.model.rotation.y, e0 = evalPose(c, k, p.x, p.y, p.z, r0);
    const wallType = ['safe', 'filing', 'computer', 'military', 'weaponbox', 'toolbox', 'crate', 'medcase'].includes(c.type);
    if (!bad(c, e0, { sup: 0.8 }) ) continue;
    let best = null, bs = Infinity;
    const rots = [[r0, 0], [r0 + Math.PI, 0.12], [r0 + Math.PI / 2, 0.3], [r0 - Math.PI / 2, 0.3]];
    for (const [lo, hi] of [[0, 14], [15, 30]]) { if (best) break; for (const [r, rc] of rots) for (let q = lo; q <= hi; q++) {
      const rad = q * 0.08, na = q === 0 ? 1 : Math.max(8, q * 5);
      for (let i = 0; i < na; i++) {
        const a = (i / na) * Math.PI * 2, x = p.x + Math.cos(a) * rad, z = p.z + Math.sin(a) * rad;
        const cost = rad + rc; if (cost >= bs) continue;
        const e = evalPose(c, k, x, p.y, z, r);
        if (bad(c, e, e0)) continue;
        const s = cost + (wallType ? Math.min(0.5, Math.max(0, e.B - 0.35)) * 0.25 : 0) + Math.max(0, 1.1 - e.F) * 0.3 + (1 - e.vf) * 0.25;
        if (s < bs) { bs = s; best = { x, z, r, e }; }
      }
    } }
    const why = [e0.pen > 0.02 ? 'pen' + e0.pen.toFixed(2) : '', e0.vis ? 'vis' + e0.vis : '', e0.F < 0.75 && c.type !== 'jacket' ? 'face' + e0.F.toFixed(2) : '', !e0.stand ? 'stand' : '', e0.vf < 0.5 ? 'hidden' + e0.vf.toFixed(2) : '', e0.sup > 0.8 ? 'sup' + e0.sup.toFixed(2) : ''].filter(Boolean).join(' ');
    if (best) {
      const rr = ((best.r % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
      out.push({ k, t: c.type, x: p.x, y: p.y, z: p.z, r: r0, nx: +best.x.toFixed(2), nz: +best.z.toFixed(2), nr: +rr.toFixed(3), why, F: +best.e.F.toFixed(2), mv: +Math.hypot(best.x - p.x, best.z - p.z).toFixed(2) });
      // apply so later containers see the new place
      c.model.position.x = best.x; c.model.position.z = best.z; c.model.rotation.y = best.r;
      const b = c.model.userData.box; if (b) { const [w, , d] = SIZE[c.type], cs = Math.abs(Math.cos(best.r)), sn = Math.abs(Math.sin(best.r)), hx = (w * cs + d * sn) / 2, hz = (w * sn + d * cs) / 2; b.x0 = best.x - hx; b.x1 = best.x + hx; b.z0 = best.z - hz; b.z1 = best.z + hz; for (let cz = phys.ci(b.z0); cz <= phys.ci(b.z1); cz++) for (let cx = phys.ci(b.x0); cx <= phys.ci(b.x1); cx++) { const L = phys.cells[cz * 56 + cx]; if (!L.includes(b)) L.push(b); } }
    } else left.push({ k, t: c.type, x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), r: +r0.toFixed(2), why, e: { vf: +e0.vf.toFixed(2), pen: +e0.pen.toFixed(2), vis: e0.vis, F: +e0.F.toFixed(2), sup: +e0.sup.toFixed(2), stand: e0.stand } });
  }
  return JSON.stringify({ map, n: list.length, fixed: out, left });
})()`;
await takeSlot();   // at most GZ_SLOTS (2) test browsers at a time on this machine
const browser = await chromium.launch({ args: ['--use-angle=metal', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-webgl', '--enable-gpu'] });
for (const m of maps) {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  await page.goto(`${url}/?test&boss=none&bounty=0&m=${m}`);
  await page.waitForFunction(() => window.game?.state === 'menu', null, { timeout: 60000 });
  const d = JSON.parse(await page.evaluate(PAGE));
  const f = (v) => { const s = String(+v.toFixed(2)); return s === '-0' ? '0' : s; };
  console.log(`===== ${m}: ${d.n} containers, ${d.fixed.length} to fix, ${d.left.length} without a solution`);
  for (const c of d.fixed) console.log(`    '${c.t}|${f(c.x)}|${f(c.y)}|${f(c.z)}': [${f(c.nx)}, ${f(c.nz)}, ${f(c.nr)}],   // ${c.why}`);
  for (const c of d.left) console.log('  ?', JSON.stringify(c));
  await page.close();
}
await browser.close();
