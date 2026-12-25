// ============================================================
// GREYZONE — items dropped on the ground (地面に捨てる).
// Dropped items land in a small pile at the operator's feet; piles within 1.2 m merge.
// A pile is an ordinary loot target ({ kind:'ground', grid, pos }) so F / the inventory
// loot panel work on it like any container. Empty piles disappear; all piles end with the raid.
// ============================================================
import * as THREE from 'three';
import { Grid } from './inventory.js';
import { def } from './items.js';
import { tierColor } from './rarity.js';
import { buildWeaponModel, buildPartModel, disposeModel } from './weapons.js';
import { contactShadow, dropShadow, floorPlane, layDown } from './rest.js';

const MERGE_R = 1.2;
const MAX_SHOWN = 9;
const _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
const _mats = new Map();
const mat = (c, r = 0.85, m = 0) => { const k = `${c}|${r}|${m}`; if (!_mats.has(k)) _mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m })); return _mats.get(k); };
const box = (w, h, d, c, r, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, r, m));
const cyl = (rt, rb, h, c, seg = 10) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(c));
const hexOf = (d, fb) => { try { return new THREE.Color(d?.color || fb).getHex(); } catch (e) { return new THREE.Color(fb).getHex(); } };
const shade = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();

/** One dropped item as a small ground prop (real weapon model for guns). */
function itemProp(it) {
  const d = def(it) || {};
  const g = new THREE.Group();
  const t = d.type;
  if (t === 'weapon' || t === 'melee') {
    try { const m = buildWeaponModel(it).group; m.rotation.z = Math.PI / 2; g.add(m); return g; }   // lying on its side
    catch (e) { /* generic prop below */ }
  }
  if (t === 'mod') {
    try { const m = buildPartModel(it.id)?.group; if (m) { m.rotation.z = Math.PI / 2; g.add(m); return g; } }
    catch (e) { /* generic prop below */ }
  }
  if (t === 'backpack') {
    const c = hexOf(d, '#4b5240');
    const body = box(0.34, 0.42, 0.2, c, 0.95); body.position.y = 0.21; g.add(body);
    const flap = box(0.35, 0.12, 0.22, shade(c, 0.8), 0.95); flap.position.set(0, 0.39, 0.005); g.add(flap);
    const pocket = box(0.24, 0.16, 0.06, shade(c, 0.85), 0.95); pocket.position.set(0, 0.13, 0.12); g.add(pocket);
    for (const x of [-0.1, 0.1]) { const st = box(0.04, 0.4, 0.02, 0x1c1c1a, 0.9); st.position.set(x, 0.22, -0.11); g.add(st); }
    g.rotation.x = -Math.PI / 2 + 0.25;       // tipped over onto its back
    return g;
  }
  if (t === 'rig') {
    const c = hexOf(d, '#46503c');
    const base = box(0.4, 0.04, 0.3, c, 0.95); base.position.y = 0.02; g.add(base);
    for (let k = 0; k < 3; k++) { const pch = box(0.11, 0.07, 0.13, shade(c, 0.85), 0.95); pch.position.set(-0.13 + k * 0.13, 0.075, 0.04); g.add(pch); }
    return g;
  }
  if (t === 'armor') {
    const c = hexOf(d, '#3a4034');
    const pc = box(0.36, 0.06, 0.44, c, 0.9); pc.position.y = 0.03; g.add(pc);
    const pl = box(0.28, 0.02, 0.32, 0x2a2d28, 0.7); pl.position.y = 0.07; g.add(pl);
    return g;
  }
  if (t === 'helmet') {
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(hexOf(d, '#3d4436'), 0.7));
    h.rotation.x = Math.PI * 0.55; g.add(h);
    return g;
  }
  if (t === 'ammo') {
    const b = box(0.16, 0.07, 0.1, 0x6b6a3c, 0.9); b.position.y = 0.035; g.add(b);
    const band = box(0.162, 0.02, 0.102, hexOf({ color: tierColor(it) }, '#ecebe3'), 0.6); band.position.y = 0.05; g.add(band);   // level colour stripe
    return g;
  }
  if (t === 'med') {
    const b = box(0.15, 0.08, 0.1, 0xe8e6e0, 0.7); b.position.y = 0.04; g.add(b);
    const cx = box(0.06, 0.003, 0.018, 0xc0302c, 0.6); cx.position.y = 0.081; g.add(cx);
    const cz = box(0.018, 0.003, 0.06, 0xc0302c, 0.6); cz.position.y = 0.081; g.add(cz);
    return g;
  }
  if (t === 'throwable') { const n = cyl(0.035, 0.035, 0.1, 0x3d4a30); n.rotation.z = Math.PI / 2; g.add(n); return g; }
  if (t === 'cash') {
    for (let k = 0; k < 3; k++) { const b = box(0.15, 0.02, 0.07, 0x7fa060, 0.9); b.position.set(k * 0.02, 0.01 + k * 0.02, k * 0.01); b.rotation.y = k * 0.3; g.add(b); }
    return g;
  }
  // generic loot / key / mod: a small object sized by its grid footprint, in the item's colour
  const w = Math.min(3, d.w || 1), h = Math.min(3, d.h || 1);
  g.add(box(0.07 + w * 0.06, 0.05 + Math.min(w, h) * 0.02, 0.07 + h * 0.06, hexOf(d, '#777766'), 0.75, t === 'mod' || t === 'key' ? 0.5 : 0));
  return g;
}

const segDist = (px, pz, S) => { const t = Math.min(S.h, Math.max(-S.h, (px - S.x) * S.dx + (pz - S.z) * S.dz)); return Math.hypot(px - S.x - S.dx * t, pz - S.z - S.dz * t); };
/** Do two things lie on one another? Each covers a strip: centre, direction, half its length without the round ends, half its width. */
const overlap = (A, B) => { for (let k = -2; k <= 2; k++) if (segDist(A.x + A.dx * A.h * k / 2, A.z + A.dz * A.h * k / 2, B) < A.r + B.r || segDist(B.x + B.dx * B.h * k / 2, B.z + B.dz * B.h * k / 2, A) < A.r + B.r) return true; return false; };

/** The pile = the dropped items themselves, side by side around the drop point (biggest in the middle), clear of each other and of walls. */
function pileMesh(items, pos, g) {
  const root = new THREE.Group(), fx = g?.effects, ph = g?.phys, placed = [];
  const area = (o) => (def(o)?.w || 1) * (def(o)?.h || 1);
  const shown = [...items].sort((a, b) => area(b) - area(a)).slice(0, MAX_SHOWN);
  const free = (x, z, dx, dz, len) => { const L = Math.hypot(x, z); if (!ph) return true; if (fx && [-0.8, 0, 0.8].some((k) => Math.abs(fx.floorAt(pos.x + x + dx * len * k, pos.y + 0.9, pos.z + z + dz * len * k, 2) - pos.y) > 0.07 + 0.4 * Math.hypot(x + dx * len * k, z + dz * len * k))) return false; for (const up of [0.1, 0.3]) { const y = pos.y + up; if (L > 0.02 && ph.raycast(pos.x, y, pos.z, x / L, 0, z / L, L)) return false; if (ph.raycast(pos.x + x, y, pos.z + z, dx, 0, dz, len) || ph.raycast(pos.x + x, y, pos.z + z, -dx, 0, -dz, len)) return false; } return true; };
  shown.forEach((it, i) => {
    const holder = new THREE.Group(), p = itemProp(it);
    holder.add(p);
    const T = layDown(holder, p, ['weapon', 'melee', 'mod'].includes(def(it)?.type));      // on the three points that carry it (rest.js)
    holder.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const sh = contactShadow(T); if (sh) holder.add(sh);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < T.length; k += 3) { x0 = Math.min(x0, T[k]); x1 = Math.max(x1, T[k]); z0 = Math.min(z0, T[k + 2]); z1 = Math.max(z1, T[k + 2]); }
    if (!(x1 > x0)) { x0 = z0 = -0.05; x1 = z1 = 0.05; }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r = Math.min(x1 - x0, z1 - z0) / 2 + 0.012, half = Math.max(x1 - x0, z1 - z0) / 2, h = Math.max(0, half - r), long = half > 0.28, turn = z1 - z0 >= x1 - x0 ? 0 : Math.PI / 2;
    // guns lie roughly side by side, small things in the gaps around them: the nearest place that is free
    let best = null, spare = null; const wob = Math.sin(i * 12.9 + items.length) * 0.16;
    for (let n = 0; n < 150 && !best; n++) {
      const yaw = long ? 0.7 + wob + Math.floor(n / 25) * 0.52 : i * 2.399 + 0.7, dx = Math.sin(yaw), dz = Math.cos(yaw); let x, z;
      if (long) { const o = Math.ceil((n % 25) / 2) * (n % 2 ? 1 : -1) * 0.045, al = i ? Math.sin(i * 7.1) * 0.09 : 0; x = dz * o + dx * al; z = -dx * o + dz * al; } else { const q = 0.05 + 0.055 * Math.sqrt(n * 1.4), a = n * 2.399 + i; x = Math.cos(a) * q; z = Math.sin(a) * q; }
      const S = { x, z, dx, dz, h, r, yaw }; if (placed.some((q) => overlap(S, q))) continue; spare ||= S; if (free(x, z, dx, dz, half)) best = S;
    }
    best ||= spare || { x: 0, z: 0, dx: 0, dz: 1, h, r, yaw: 0.7 }; placed.push(best);
    const inner = new THREE.Group(); inner.position.set(-cx, 0, -cz); while (holder.children.length) inner.add(holder.children[0]); holder.add(inner);
    holder.rotation.y = best.yaw - turn; holder.position.set(best.x, 0, best.z);
    if (fx) { const F = floorPlane(fx, pos.x + best.x, pos.y + 0.9, pos.z + best.z, Math.min(0.42, Math.max(0.08, half * 0.75))); if (Math.abs(F.y - pos.y) < 0.75) holder.position.y = F.y - pos.y; holder.quaternion.premultiply(_q.setFromUnitVectors(_up, F.n)); }      // the floor as one sees it, slopes included
    root.add(holder);
  });
  return root;
}

const removeMesh = (q) => { const L = []; q.mesh?.traverse((o) => { if (o.userData.contact) L.push(o); }); for (const m of L) { m.removeFromParent(); dropShadow(m); } q.mesh?.removeFromParent(); disposeModel(q.mesh); };

export class Ground {
  constructor(game) { this.game = game; this.piles = []; }

  /** Drop `it` (already detached from the inventory) at the operator's feet. Returns the pile. */
  drop(it) {
    const g = this.game, P = g.player;
    const x = P.pos.x - Math.sin(P.yaw) * 0.55, z = P.pos.z - Math.cos(P.yaw) * 0.55, y = P.pos.y;
    let pile = this.piles.find((q) => Math.hypot(q.pos.x - x, q.pos.z - z) < MERGE_R && Math.abs(q.pos.y - y) < 1);
    if (!pile) {
      pile = { kind: 'ground', name: '地面', title: '地面', grid: new Grid(6, 4), pos: new THREE.Vector3(x, y, z), revealed: new Set(), ground: true };
      this.piles.push(pile);
    }
    while (!pile.grid.autoAdd(it)) { pile.grid.h += 2; if (pile.grid.h > 60) return null; }
    pile.revealed.add(it.uid);
    return pile;
  }

  /** Remove piles that were emptied (not the one open in the inventory). */
  update() {
    const open = this.game.inv?.isOpen ? this.game.inv.loot : null;
    for (let i = this.piles.length - 1; i >= 0; i--) {
      const q = this.piles[i];
      if (!q.grid.items.length && q !== open) { removeMesh(q); this.piles.splice(i, 1); continue; }
      const sig = q.grid.items.map((o) => o.uid).join(',');
      if (sig !== q.sig) {   // contents changed → rebuild the props
        q.sig = sig;
        removeMesh(q);
        q.mesh = pileMesh(q.grid.items, q.pos, this.game);
        q.mesh.position.copy(q.pos);
        this.game.scene.add(q.mesh);
      }
    }
  }

  clear() {
    for (const q of this.piles) removeMesh(q);
    this.piles = [];
  }
}
