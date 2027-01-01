// ============================================================
// GREYZONE — building trim pass (建物の縁・内装の仕上げ).
//
// Runs once per World build, after the layout and the cover pass, on the walls / openings / rooms the map recorded
// (World.wall, World.shell, K.shell). Everything here is visual (collide: false, a few centimetres deep), merged into
// the normal World.B batches:
//   windows      aluminium sash (outer frame, two sliding panels, sill, drip cap)      doors   steel jambs + head
//   big openings roller-shutter housing, guide rails, a few slats left down            outside plinth, wall-top flashing, downpipes
//   roof slabs   metal coping                                                          inside  src/maps/interior.js (finish, ceilings, wall pieces)
//   fittings     (Blender pack "wallkit") air-conditioner units, lamps, meter boxes, vents, conduits, notices
// Nothing is random at runtime: choices come from World.hash (position), so layouts and World.rnd stay untouched.
// ============================================================
import * as THREE from 'three';
import { interior } from './interior.js';   // what a room looks like inside

const CFG = {
  outskirts: { inside: true }, harbor: { inside: true }, facility: { inside: true }, metro: { inside: true }, launch: { inside: true },
};
const SASH = ['#8d908e', '#3a342e', '#b9b8b0', '#6d7476'];
const DOOR = ['#71807a', '#7f8386', '#8a7663', '#6f7d8a'];

const TOWN = /^(mplaster|msiding|mbrick|mcorr|hb_wall|hb_corr)$/;   // town and port walls carry their own weather outside; inside they are finished like all others

export function addTrims(w) {
  const cfg = CFG[w.mapId];
  if (!cfg || !w.walls?.length || w.quality?.pbr === false || /[?&]notrim\b/.test(globalThis.location?.search || '')) return;
  const phys = w.phys, rooms = (w.rooms || []).filter((r) => !r.tent), pipes = [];
  const nc = { collide: false };
  /** Box on a wall face: along the wall a0…a1, height y0…y1, depth d0…d1 measured from the wall's centre plane towards `out`. */
  const on = (W, out, a0, a1, y0, y1, d0, d1, mat, o) => {
    if (a1 - a0 < 0.008 || y1 - y0 < 0.008) return;
    const p = W.fixed + out * d0, q = W.fixed + out * d1;
    if (W.axis === 'x') w.B(a0, y0, Math.min(p, q), a1, y1, Math.max(p, q), mat, o); else w.B(Math.min(p, q), y0, a0, Math.max(p, q), y1, a1, mat, o);
  };
  const P = (c, extra) => ({ color: c, ...nc, ...extra });
  const roomAt = (x, y, z) => rooms.find((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1 && y > r.y0 - 0.1 && y < r.y0 + r.h);
  const at = (W, out, a, d) => (W.axis === 'x' ? [a, W.fixed + out * d] : [W.fixed + out * d, a]);

  const I = interior(w, rooms.filter((r) => !r.shell), { on, at, P, nc, roomAt, pieces: (...a) => pieces(...a), exterior: (...a) => exterior(...a) });

  // ---------------------------------------------------------------- windows and doors
  const seen = new Set();
  for (const W of w.walls) {
    const key0 = `${W.axis}:${W.fixed.toFixed(2)}`;
    for (const q of W.ops) {
      if (q.y1 > W.y0 + W.h - 0.04) continue;                          // a gap in a wall, not a window or a door
      const wd = q.b - q.a, hh = q.y1 - q.y0, key = `${key0}:${q.a.toFixed(1)}:${q.y0.toFixed(1)}`; if (seen.has(key) || wd < 0.3 || hh < 0.3) continue; seen.add(key);
      const hs = w.hash(W.fixed, W.axis === 'x' ? 1.3 : 7.1), T = W.t / 2;
      if (q.y0 - W.y0 > 0.3 && !q.door) {                                         // window
        if (wd > 3.4 || hh > 2.9) { frame(W, q, 0.07, T + 0.02, '#7d8383'); continue; }
        const c = P(SASH[Math.floor(hs * SASH.length)]), f = 0.045, d = 0.05;
        for (const [a0, a1, y0, y1] of [[q.a, q.b, q.y0, q.y0 + f], [q.a, q.b, q.y1 - f, q.y1], [q.a, q.a + f, q.y0 + f, q.y1 - f], [q.b - f, q.b, q.y0 + f, q.y1 - f]]) on(W, 1, a0, a1, y0, y1, -d, d, 'paint', c);
        const panels = Math.max(1, Math.round(wd / 0.85));
        if (panels > 1) for (let i = 1; i < panels; i++) { const m = q.a + (wd * i) / panels, s = i % 2 ? 1 : -1; on(W, s, m - 0.028, m + 0.028, q.y0 + f, q.y1 - f, 0.0, 0.034, 'paint', c); }
        if (hh > 1.35) on(W, 1, q.a + f, q.b - f, q.y0 + hh * 0.5 - 0.016, q.y0 + hh * 0.5 + 0.016, -0.028, 0.028, 'paint', c);
        for (const s of [-1, 1]) { on(W, s, q.a - 0.07, q.b + 0.07, q.y0 - 0.05, q.y0, 0, T + 0.055, W.mat === 'metal' ? 'paint' : 'concreteDark', W.mat === 'metal' ? c : nc); on(W, s, q.a - 0.05, q.b + 0.05, q.y1, q.y1 + 0.028, 0, T + 0.035, 'paint', c); }
      } else if (hh >= 1.7) {
        const big = wd >= 2.6 && hh >= 2.4;
        if (!big) { if (wd <= 5) frame(W, q, 0.055, T + 0.016, DOOR[Math.floor(hs * DOOR.length)]); continue; }
        if (wd > 9) { frame(W, q, 0.12, T + 0.03, '#858a89'); continue; }
        // roller shutter on the outer face: guide rails, housing, bottom slats showing under the head
        const out = exterior(W, q) || 1, g = P('#5d6264'), s = P('#767b7b');
        for (const e of [q.a, q.b]) on(W, out, e - 0.07, e + 0.07, q.y0, q.y1 + 0.05, T, T + 0.085, 'paint', g);
        on(W, out, q.a - 0.16, q.b + 0.16, q.y1 + 0.02, q.y1 + 0.42, T, T + 0.36, 'paint', s); on(W, out, q.a - 0.18, q.b + 0.18, q.y1 + 0.40, q.y1 + 0.44, T, T + 0.39, 'paint', g);
        const drop = hh > 3 ? 0.18 + 0.35 * w.hash(q.a, W.fixed) : 0.09;
        for (let y = q.y1 - drop; y < q.y1 + 0.02; y += 0.075) on(W, out, q.a, q.b, y, y + 0.066, T + 0.022, T + 0.04, 'paint', s);
        on(W, out, q.a, q.b, q.y1 - drop - 0.05, q.y1 - drop, T + 0.012, T + 0.05, 'paint', P('#6d7270'));
        frame(W, q, 0.05, T + 0.012, '#7b8180');
      }
    }
  }
  function frame(W, q, t, d, col) {
    const c = P(col); if (Math.abs(q.y0 - W.y0) < 0.1) { on(W, 1, q.a, q.b, q.y0 + 0.02, q.y0 + 0.052, -W.t / 2 - 0.03, W.t / 2 + 0.03, 'metal', P('#8e918c')); for (const s of [-1, 1]) on(W, s, q.a, q.b, q.y0 + 0.052, q.y0 + 0.060, W.t * 0.18, W.t * 0.18 + 0.02, 'paint', P('#b0b3ac')); }   // sill: a worn steel plate with two rails
    on(W, 1, q.a, q.a + 0.03, q.y0, q.y1, -d, d, 'paint', c); on(W, 1, q.b - 0.03, q.b, q.y0, q.y1, -d, d, 'paint', c); on(W, 1, q.a, q.b, q.y1 - 0.03, q.y1, -d, d, 'paint', c);
    for (const s of [-1, 1]) { on(W, s, q.a - t, q.a, q.y0, q.y1 + t, W.t / 2, d, 'paint', c); on(W, s, q.b, q.b + t, q.y0, q.y1 + t, W.t / 2, d, 'paint', c); on(W, s, q.a, q.b, q.y1, q.y1 + t, W.t / 2, d, 'paint', c); }
  }
  /** Which side of an opening is outdoors: ±1, or 0 when both / neither are. */
  function exterior(W, q) {
    const f = (s) => { const [x, z] = at(W, s, (q.a + q.b) / 2, W.t / 2 + 0.7); return !roomAt(x, q.y0 + 0.8, z) && !phys.raycast(x, q.y0 + 0.8, z, 0, 1, 0, 30); };
    const a = f(1), b = f(-1); return a === b ? 0 : a ? 1 : -1;
  }

  // ---------------------------------------------------------------- wall faces
  for (const W of w.walls) {
    const L = W.a1 - W.a0; if (L < 0.8 || W.h < 1.8 || !(['concrete', 'concreteDark', 'brick', 'metal', 'container', 'paint', 'wallp'].includes(W.mat) || TOWN.test(W.mat))) continue;
    const T = W.t / 2, F = [];
    for (const out of [-1, 1]) {
      const c = W.fixed + out * (T + 0.3), X = W.axis === 'x', ins = rooms.filter((r) => !r.shell && c > (X ? r.z0 : r.x0) && c < (X ? r.z1 : r.x1) && Math.min(W.a1, X ? r.x1 : r.z1) - Math.max(W.a0, X ? r.x0 : r.z0) > 0.4 && W.y0 + 0.6 > r.y0 - 0.1 && W.y0 + 0.6 < r.y0 + r.h); let open = 0;
      if (!ins.length) for (const k of [0.15, 0.5, 0.85]) { const [x, z] = at(W, out, W.a0 + L * k, T + 0.45); if (!phys.raycast(x, W.y0 + 0.6, z, 0, 1, 0, 40)) open++; }
      F.push({ out, ins, open });
    }
    for (const [i, f] of F.entries()) { if (TOWN.test(W.mat)) { for (const r of f.ins) if (r.style || /corr$/.test(W.mat)) I.inside(W, f.out, r); continue; } if (f.ins.length && cfg.inside) for (const r of f.ins) I.inside(W, f.out, r); else if (!f.ins.length && f.open >= 2 && W.mat !== 'container' && W.mat !== 'paint' && W.mat !== 'wallp') outside(W, f.out, !!F[1 - i].ins.length); if (!f.ins.length && f.open >= 2 && F[1 - i].ins.length) weather(W, f.out); }
  }
  w.furnish = () => I.finish();                                          // after the cover pass and the story props: wall pieces keep clear of them (world.js)
  /** Rectangles of the wall that are really there: fn(a0, a1, y0, y1). */
  function pieces(W, a0, a1, fn) {
    let cur = a0;
    for (const q of W.ops) { if (q.b <= a0 || q.a >= a1) continue; fn(cur, Math.max(cur, q.a), W.y0, W.y0 + W.h); fn(Math.max(a0, q.a), Math.min(a1, q.b), W.y0, q.y0); fn(Math.max(a0, q.a), Math.min(a1, q.b), q.y1, W.y0 + W.h); cur = Math.max(cur, q.b); }
    fn(cur, a1, W.y0, W.y0 + W.h);
  }
  /** Rain streaks under the eaves, rust runs below sills, moss along the foot (src/maps/traces.js). */
  function weather(W, out) {
    const tr = w.traces; if (!tr?.on) return;
    const f = W.fixed + out * (W.t / 2 + 0.047), sheet = W.mat === 'container' || W.mat === 'metal';
    for (let a = W.a0 + 0.4; a < W.a1 - 1.4; a += 2.7) {
      const h = w.hash(a, W.fixed, 3), g = w.hash(W.fixed, a, 5), b = Math.min(W.a1 - 0.1, a + 2.2 + h), open = W.ops.some((q) => b > q.a - 0.05 && a < q.b + 0.05 && q.y0 < W.y0 + 0.5);
      if (W.y0 < 0.6 && !open && h < 0.72) tr.wall(h < 0.36 ? 'moss_a' : 'moss_b', W.axis, W.fixed + out * (W.t / 2 + (sheet ? 0.075 : 0.05)), a, b, W.y0 - 0.02, W.y0 + 0.55 + 0.7 * g, out, 0.62 + 0.3 * g, { flip: g < 0.5 });
      if (g < 0.42 && !W.ops.some((q) => b > q.a && a < q.b && q.y1 > W.y0 + W.h - 1.6)) tr.wall('leak_' + 'abcd'[Math.floor(h * 4)], W.axis, f, a, b, W.y0 + W.h - 0.9 - 1.3 * h, W.y0 + W.h - 0.1, out, 0.42 + 0.4 * h, { flip: g < 0.21 });
    }
    for (const q of W.ops) if (q.y0 - W.y0 > 0.6 && q.b - q.a < 3.5) { const lo = Math.max(W.y0 + 0.05, q.y0 - 1.7), hq = w.hash(q.a, W.fixed, 8);
      if (hq < 0.85) tr.wall('leak_' + 'abcd'[Math.floor(hq * 4.7)], W.axis, f, q.a - 0.10, q.b + 0.10, Math.max(lo, q.y0 - 0.7 - 1.1 * hq), q.y0 - 0.04, out, 0.55 + 0.3 * hq, { flip: hq * 9 % 1 < 0.5 });      // the sill sheds its dirt over its whole width …
      for (const e of [q.a - 0.02, q.b + 0.02]) { const h = w.hash(e, W.fixed, 7); if (h < 0.85) tr.wall(h < 0.3 ? 'rust' : h < 0.6 ? 'drip_a' : 'drip_b', W.axis, f, e - 0.13, e + 0.13, Math.max(lo, q.y0 - 1.35 + 0.6 * h), q.y0 - 0.04, out, 0.9); } }      // … and most at its two ends
  }
  function outside(W, out, building) {
    const T = W.t / 2;
    if (W.y0 < 1.6) pieces(W, W.a0 - 0.02, W.a1 + 0.02, (p, q, ya, yb) => { if (ya <= W.y0 + 0.01 && q - p > 0.05) on(W, out, p, q, ya - 0.3, Math.min(yb, ya + 0.32), T, T + 0.035, 'concreteDark', nc); });
    on(W, out, W.a0 - 0.04, W.a1 + 0.04, W.y0 + W.h - 0.10, W.y0 + W.h - 0.015, T, T + 0.045, 'paint', P(W.mat === 'metal' ? '#3d4245' : '#5b5f5d'));
    if (building && W.y0 < 5) fittings(W, out);
    // downpipes: near the ends of long walls and every ~14 m (buildings only, not free-standing walls)
    if (!building || W.a1 - W.a0 < 5 || W.y0 > 1.6) return;
    const n = Math.max(1, Math.round((W.a1 - W.a0) / 14));
    for (let i = 0; i <= n; i++) {
      const a = W.a0 + 0.45 + (W.a1 - W.a0 - 0.9) * (i / n); if (W.ops.some((q) => a > q.a - 0.35 && a < q.b + 0.35)) continue;
      const top = topOf(W, a), [x, z] = at(W, out, a, T + 0.075); if (phys.near(x, z, 0.03).some((b) => b.y0 < 1 && b.y1 > 0.5)) continue;
      pipes.push([x, 0.12, top, z]); for (let y = 1.0; y < top - 0.3; y += 1.9) on(W, out, a - 0.075, a + 0.075, y, y + 0.03, T, T + 0.13, 'paint', P('#4a4e4d'));
      on(W, out, a - 0.11, a + 0.11, top - 0.22, top - 0.02, T, T + 0.17, 'paint', P('#5b5f5d'));
    }
  }
  /** A lamp over a door that still works: its glass glows, the wall and the ground under it are lit (src/light-volume.js). Some are broken. */
  function doorLamp(W, out, a, y, T) {
    if (!w.M.doorLamp) { w.M.doorLamp = new THREE.MeshStandardMaterial({ color: '#f4e6c8', emissive: new THREE.Color('#ffc987'), emissiveIntensity: 2.6, roughness: 0.4 }); (w.powerMats ||= []).push(w.M.doorLamp); }
    on(W, out, a - 0.055, a + 0.055, y + 0.02, y + 0.15, T + 0.02, T + 0.115, 'doorLamp', { collide: false });
    const [x, z] = at(W, out, a, T + 0.32); (w.lampSpots ||= []).push([x, y - 0.05, z, 1.5, 6.2, true]);
  }
  /** Air conditioners, distribution boxes and lamps on outside walls (Blender pack "indoor"). */
  function fittings(W, out) {
    const T = W.t / 2, L = W.a1 - W.a0, yaw = W.axis === 'x' ? (out > 0 ? 0 : Math.PI) : (out > 0 ? Math.PI / 2 : -Math.PI / 2), clear = (a, hw, y0, y1) => a - hw > W.a0 + 0.2 && a + hw < W.a1 - 0.2 && !W.ops.some((q) => a + hw > q.a - 0.15 && a - hw < q.b + 0.15 && y1 > q.y0 - 0.1 && y0 < q.y1 + 0.35);
    const put = (n, a, y, d, o) => { const [x, z] = at(W, out, a, T + d); if (w.props.has(n) && !phys.near(x, z, 0.12).some((b) => b.y0 < y + 0.4 && b.y1 > y && !(W.axis === 'x' ? b.z0 < W.fixed && b.z1 > W.fixed : b.x0 < W.fixed && b.x1 > W.fixed))) { w.props.add(n, x, y, z, yaw, o); return true; } return false; };
    for (const q of W.ops) if (q.y0 - W.y0 < 0.3 && q.b - q.a < 2.7 && q.y1 - W.y0 < W.h - 0.6) { const m = (q.a + q.b) / 2, room = (w.lockedRooms || []).some((r) => r.axis === W.axis && Math.abs((W.axis === 'x' ? r.center.z : r.center.x) - W.fixed) < 0.4 && Math.abs((r.a0 + r.a1) / 2 - m) < 0.6), a = room ? (q.a - 0.42 > W.a0 + 0.15 ? q.a - 0.42 : q.b + 0.55) : m; if (a < W.a1 - 0.12) { const y = q.y1 + (room ? 0.02 : 0.16); if (put('walllamp', a, y, 0.07) && w.hash(a, W.fixed, 7) < 0.7) doorLamp(W, out, a, y, T); } }   // beside the name plate of a locked room
    if (W.h < 2.6 || L < 4) return;
    for (let a = W.a0 + 1.4 + 2 * w.hash(W.a0, W.fixed); a < W.a1 - 1; a += 4.5 + 4 * w.hash(a, W.fixed)) {
      const k = w.hash(W.fixed, a), y = W.y0 + 2.25;
      if (k < 0.42 && W.mat !== 'metal' && clear(a, 0.55, y, y + 0.7)) { if (put('aircon', a, y, 0.21)) { on(W, out, a - 0.42, a - 0.38, y - 0.04, y, T, T + 0.42, 'paint', P('#55595a')); on(W, out, a + 0.38, a + 0.42, y - 0.04, y, T, T + 0.42, 'paint', P('#55595a')); on(W, out, a + 0.52, a + 0.57, y - 1.6, y + 0.35, T, T + 0.05, 'paint', P('#a9a89c')); } }
      else if (k < 0.62 && clear(a, 0.3, W.y0 + 1.2, W.y0 + 1.75)) { if (put('pbox', a, W.y0 + 1.2, 0.08)) on(W, out, a - 0.02, a + 0.02, W.y0 + 1.68, W.y0 + W.h - 0.1, T, T + 0.035, 'paint', P('#7c807e')); }
      else if (k < 0.72 && clear(a, 0.2, W.y0 + W.h - 0.9, W.y0 + W.h - 0.3)) put('camera', a, W.y0 + W.h - 0.75, 0.16);
    }
  }
  /** Top of the wall stack above this wall (upper storeys on the same line). */
  function topOf(W, a) { let y = W.y0 + W.h; for (let k = 0; k < 4; k++) { const U = w.walls.find((q) => q.axis === W.axis && Math.abs(q.fixed - W.fixed) < 0.05 && a > q.a0 && a < q.a1 && q.y0 > y - 0.1 && q.y0 < y + 0.6); if (!U) break; y = U.y0 + U.h; } return y; }

  // ---------------------------------------------------------------- roof slabs: metal coping
  for (const r of rooms) {
    if (r.over == null || (r.x1 - r.x0) * (r.z1 - r.z0) < 5) continue;
    const y = r.y0 + r.h + r.roofT, e = r.over + 0.025, c = P('#4d5252'), x0 = r.x0 - e, x1 = r.x1 + e, z0 = r.z0 - e, z1 = r.z1 + e;
    for (const [a, b, d, f] of [[x0, z0, x1, z0 + 0.14], [x0, z1 - 0.14, x1, z1], [x0, z0 + 0.14, x0 + 0.14, z1 - 0.14], [x1 - 0.14, z0 + 0.14, x1, z1 - 0.14]]) w.B(a, y - 0.10, b, d, y + 0.035, f, 'paint', c);
  }

  if (pipes.length) {
    const geo = new THREE.CylinderGeometry(0.048, 0.048, 1, 8, 1, true); geo.translate(0, 0.5, 0);
    const mat = w.M._trimpipe ||= new THREE.MeshStandardMaterial({ color: '#6a6e6b', roughness: 0.62, metalness: 0.35 });
    const im = new THREE.InstancedMesh(geo, mat, pipes.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    pipes.forEach(([x, y0, y1, z], i) => { m.compose(p.set(x, y0, z), q, s.set(1, y1 - y0, 1)); im.setMatrixAt(i, m); });
    im.castShadow = im.receiveShadow = true; im.name = 'trim-pipes'; w.objects.add(im);
  }
}
