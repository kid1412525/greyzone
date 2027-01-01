// ============================================================
// GREYZONE — water on the ground, what it mirrors, and the light in damp air, for the maps with a sky (物流区画・研究施設・旧市街・港).
//
// The parts are shared (src/fx/wet.js, src/fx/haze.js); this file only says where, from a short description a map gives:
//   world.damp = { areas: [[x0, z0, x1, z1, k, { y, edge, dark, shine, in: 1, yard: 1 }], …],     k as in wetSheets, for an overcast day
//                  rooms: [[x0, y0, z0, x1, y1, z1, (px, py, pz)], …],                             rooms whose floor mirrors something
//                  haze: 1,                                                                       how thick the air is (0 = none)
//                  near: 30 }                                                                     how close water has to be for the mirror pass (m)
//   pool: 1  one puddle that fills the rectangle (how frayed its shore is) · keep: 0 … 1  how much of it lasts under a clear sky
//   in: a leak indoors, the same in every weather · yard: uneven ground, the sheet follows the terrain on a 1 m grid
// Out of doors the areas dry up under a clear sky and run full in the rain. Off in 画質「低」 and on phones.
// ============================================================
import * as THREE from 'three';
import { addWet, Probes } from '../fx/wet.js';
import { terrainH } from '../terrain.js';
import { FX } from '../surface-fx.js';
import { EYE, LV } from '../light-volume.js';

const SKY = { clear: -0.34, overcast: 0, fog: 0.06, rain: 0.42 };
const AIR = { clear: 0.0016, overcast: 0.0026, rain: 0.0060, fog: 0.0090 };

export class Damp {
  constructor(w, d) {
    this.w = w; this.d = d; this.wx = null; this.t = 0; this.n = 0; this.asked = false;
    const top = (x, z) => { let y = terrainH(x, z); for (const s of w.slabs || []) if (s[4] < 1.6 && s[4] > y && x >= s[0] && x <= s[2] && z >= s[1] && z <= s[3]) y = s[4]; return y; };
    const list = this.list = (d.areas || []).map(([x0, z0, x1, z1, k, o = {}], i) => ({ x0, z0, x1, z1, k, seed: i * 0.173, edge: o.edge ?? (o.in ? 1.0 : 1.4), dark: o.dark ?? (o.in ? 0.9 : 0.75), shine: o.shine ?? 1, y: o.y ?? top((x0 + x1) / 2, (z0 + z1) / 2) + 0.007, in: !!o.in, keep: o.keep || 0, ...(o.pool ? { flow: [3, 0, 1, o.pool], edge: 0.01 } : o.flow ? { flow: o.flow } : {}), ...(o.yard ? { h: top, lift: 0.02 } : {}) }));
    this.mesh = addWet(w, list); FX.uPudK.value = this.mesh ? 0 : 1;      // these sheets take the place of the puddles that show nothing but sky
    if (this.mesh) { const a = this.mesh.geometry.attributes, K = a.aK, B = a.aB; this.of = new Uint16Array(K.count); for (let i = 0; i < K.count; i++) this.of[i] = list.findIndex((r) => Math.fround(r.x0) === B.getX(i) && Math.fround(r.z0) === B.getY(i) && Math.fround(r.x1) === B.getZ(i) && Math.fround(r.z1) === B.getW(i)); }
    // the mirror pass (src/fx/wet.js) only runs for water one can make out: near, and not out in the yard while one stands deep in a building
    if (this.mesh) { const all = this.mesh.userData.rects, near = []; Object.defineProperty(this.mesh.userData, 'rects', { get: () => { const e = globalThis.game?.camera?.position; if (!e) return all; const deep = EYE.in.value > 0.75; near.length = 0;
      for (let i = 0; i < all.length; i++) { const r = all[i]; if (Math.hypot(Math.max(r.x0 - e.x, 0, e.x - r.x1), Math.max(r.z0 - e.z, 0, e.z - r.z1)) < (list[i].in ? 16 : deep ? 10 : d.near ?? 30)) near.push(r); } return near; } }); }
    if (d.rooms?.length) w.probes = new Probes(d.rooms.map(([x0, y0, z0, x1, y1, z1, px, py, pz]) => ({ b0: [x0, y0, z0], b1: [x1, y1, z1], p: [px ?? (x0 + x1) / 2, py ?? y0 + 1.75, pz ?? (z0 + z1) / 2] })), { size: 128, face: 96, far: 90 });
    if (d.haze) w.haze = (e, out) => this.haze(e, out);
    if (w.props?.near < 1) w.props.near = Math.min(w.props.near, 0.34);      // 画質「中」: these maps are full of round things; the finest level only reaches a few metres
  }
  update(g, dt) {
    const wx = g.weather?.opts?.weather || 'overcast', now = wx + (g.weather?.opts?.time || '');
    if (now !== this.wx && this.mesh) { const K = this.mesh.geometry.attributes.aK; for (let i = 0; i < K.count; i++) { const r = this.list[this.of[i]]; K.setX(i, r.in ? r.k : r.k + (SKY[wx] ?? 0) * (wx === 'clear' ? 1 - r.keep : 1)); K.setZ(i, r.in || wx !== 'rain' ? r.dark : r.dark * 0.55); K.setW(i, r.in || wx !== 'clear' ? r.shine : r.shine * Math.max(0.3, r.keep)); } K.needsUpdate = true; }   // (rain darkens the whole ground already: surface-fx.js)
    if (now !== this.wx) { this.wx = now; this.asked = false; this.t = 0; }
    const P = this.w.probes; if (!P) return; this.t += dt; if (!this.asked && this.t > 1.5 && g.lightVol && !g.lightVol.job) { this.asked = true; P.refresh(); }
    if (!P.queue.length) return;
    // one side of a room costs about a frame: every second frame for the room we stand in, every fourth for the others
    const e = g.camera.position, here = P.queue.some((i) => { const q = P.list[i]; return !q.ok && e.x > q.b0[0] && e.x < q.b1[0] && e.z > q.b0[2] && e.z < q.b1[2] && e.y > q.b0[1] && e.y < q.b1[1]; }); if (++this.n % (here ? 2 : 4)) return;
    const hide = []; P.update(g.renderer, g.scene, e, () => { for (const b of g.bots?.bots || []) if (b.m?.root?.visible) { b.m.root.visible = false; hide.push(b.m.root); } }, () => { for (const o of hide) o.visible = true; });
  }
  haze(e, out) {
    if (EYE.in.value < 0.04 && (this.opts?.time || 'day') === 'day') return 0;      // in the open by day no lamp shows in the air
    const c = LV.uLVLamp.value; if (c.r < 0.01) return 0; const q = [c.r / 5.6, c.g / 5.6, c.b / 5.6];
    for (const l of this.w.lampSpots || []) if (!l[11] && !(l[this.opts?.time === 'day' ? 9 : 10]) && Math.abs(l[0] - e.x) + Math.abs(l[2] - e.z) < (this.w.quality?.lod < 1 ? 26 : 40)) out.push({ key: l, p: l, c: q, d: l[5] ? [0, -1, 0] : null, r: Math.min(9, l[4]), I: Math.min(6, l[3]) });
    const o = this.opts || {}; return (AIR[o.weather] ?? 0.0026) * this.d.haze;
  }
}
