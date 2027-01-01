// ============================================================
// GREYZONE — locked rooms & doors.
//  • addLockedRoom(world, def): build-time API (call from a map's layout
//    builder, before world.flush()). Builds the room shell, a physical
//    door collider, door/sign/reader meshes and the room's loot spots.
//  • Doors: runtime (per game). F-interaction, key consumption, open
//    animation, collider + nav-grid updates, map icons. Doors re-lock
//    at the start of every raid.
// ============================================================
import * as THREE from 'three';
import { canvasTexture } from './utils.js';
import { ITEMS } from './items.js';
import { raidTier } from './high-rate.js';
import { ensureVaultTable } from './keys.js';
import './bounty.js';   // 賞金首の認識票 (bt_tag1-3) — register before any profile
import { pickInteract, pickUpdate, pickCancel } from './lockpick.js';   // ピッキング
import './jackpot.js';
import './collectibles.js';   // コレクション品 (red trophies) — must load before any profile

const UNLOCK_SPEED = 1.5;   // key / card unlock + door swing 1.5× faster (player request)

ensureVaultTable();   // lk_vault (最高機密金庫 of the 赤カード rooms) — derived from lk_safe once the collectibles are in it

const SIDES = {
  n: { axis: 'x', inward: [0, 1] }, s: { axis: 'x', inward: [0, -1] },
  w: { axis: 'z', inward: [1, 0] }, e: { axis: 'z', inward: [-1, 0] },
};
const OPEN_ANGLE = 1.72;

function signTexture(name, card, open = false) {
  return canvasTexture(128, (c, w, h) => {
    c.fillStyle = card ? '#2a2d31' : '#d9d4c4'; c.fillRect(0, 0, w, h);
    c.fillStyle = open ? '#2f9a4a' : card ? '#c8a020' : '#a8322a'; c.fillRect(0, 0, w, 14); c.fillRect(0, h - 14, w, 14);
    if (open) {   // unlocked: green bands + 解錠済 (the sign tells you from afar that this room is already open)
      c.fillStyle = card ? '#e8e2cc' : '#1e1e1e'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = 'bold 40px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
      c.fillText(name, w / 2, h * 0.43, w - 30);
      c.font = 'bold 24px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
      c.fillStyle = '#2f9a4a'; c.fillText('解錠済 — UNLOCKED', w / 2, h * 0.74, w - 30);
      return;
    }
    if (card) { c.fillStyle = '#1a1a1a'; for (let x = -20; x < w; x += 28) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 14, 0); c.lineTo(x + 4, 14); c.lineTo(x - 10, 14); c.fill(); c.beginPath(); c.moveTo(x, h - 14); c.lineTo(x + 14, h - 14); c.lineTo(x + 4, h); c.lineTo(x - 10, h); c.fill(); } }
    c.fillStyle = card ? '#e8e2cc' : '#1e1e1e'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'bold 40px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
    c.fillText(name, w / 2, h * 0.43, w - 30);
    c.font = '22px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
    c.fillStyle = card ? '#c8a020' : '#a8322a';
    c.fillText(card ? '認証カード必須 — AUTHORIZED ONLY' : '関係者以外立入禁止 — NO ENTRY', w / 2, h * 0.74, w - 30);
  }, { w: 512, h: 128 });
}

let _shutterTex = null;
function shutterTexture() {
  if (_shutterTex) return _shutterTex;
  _shutterTex = canvasTexture(128, (c, w, h) => {
    c.fillStyle = '#9aa09a'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) { c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(0, y + 6, w, 2); c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(0, y, w, 1); }
    for (let i = 0; i < 16; i++) { c.fillStyle = `rgba(110,60,30,${Math.random() * 0.3})`; c.fillRect(Math.random() * w, Math.random() * h, 3 + Math.random() * 14, 3 + Math.random() * 24); }
  }, { repeat: 1 });
  return _shutterTex;
}

/**
 * Add a locked room to a world (build time).
 * def: {
 *   id, name, key,                       // key = item id that opens it (see keys.js)
 *   x0, z0, x1, z1, y0 = 0, h = 3.2,     // footprint (wall centre lines) & height
 *   walls = 'nsew',                      // which walls to build (omit sides that reuse an existing wall)
 *   t = 0.25, mat = 'concrete', roofMat, roof = true, floor = true,
 *   door: { side: 'n'|'s'|'e'|'w', at, w = 1.2, h = 2.2, kind: 'hinged'|'shutter', color },
 *   loot: [{ type, table?, x, y, z, rot }], props(world, room)?
 * }
 */
/** 1回の解錠で減る使用回数: ノーマル 1 / 機密 2 / 極秘 4 */
const UNLOCK_COST = { normal: 1, kimitsu: 2, gokuhi: 4, zetsumitsu: 6 };
const unlockCost = () => UNLOCK_COST[raidTier()] ?? 1;

export function addLockedRoom(world, def) {
  const y0 = def.y0 ?? 0, h = def.h ?? 3.2, t = def.t ?? 0.25, mat = def.mat || 'concrete';
  const door = { w: 1.2, h: 2.2, kind: 'hinged', color: '#5a6068', ...def.door };
  const side = SIDES[door.side];
  const walls = def.walls ?? 'nsew';   // '' = the map builds its own
  const keyDef = ITEMS[def.key] || {};
  const card = !!keyDef.card;
  const op = { at: door.at, w: door.w, y0: 0, y1: door.h };
  const ops = (s) => (s === door.side ? [op] : []);
  if (walls.includes('n')) world.wall('x', def.z0, def.x0 - t / 2, def.x1 + t / 2, y0, h, t, mat, ops('n'));
  if (walls.includes('s')) world.wall('x', def.z1, def.x0 - t / 2, def.x1 + t / 2, y0, h, t, mat, ops('s'));
  if (walls.includes('w')) world.wall('z', def.x0, def.z0 + t / 2, def.z1 - t / 2, y0, h, t, mat, ops('w'));
  if (walls.includes('e')) world.wall('z', def.x1, def.z0 + t / 2, def.z1 - t / 2, y0, h, t, mat, ops('e'));
  if (def.roof !== false) world.B(def.x0 - t / 2, y0 + h, def.z0 - t / 2, def.x1 + t / 2, y0 + h + 0.25, def.z1 + t / 2, def.roofMat || mat);
  if (def.floor !== false) world.B(def.x0, y0 - 0.02, def.z0, def.x1, y0 + 0.04, def.z1, 'floor', { collide: y0 > 0.1 });

  // door frame position
  const fixed = { n: def.z0, s: def.z1, w: def.x0, e: def.x1 }[door.side];
  const [ix, iz] = side.inward, ox = -ix, oz = -iz;
  const a0 = door.at - door.w / 2, a1 = door.at + door.w / 2;
  const P = (along, y, off = 0) => (side.axis === 'x' ? new THREE.Vector3(along, y, fixed + oz * off) : new THREE.Vector3(fixed + ox * off, y, along));
  const box = side.axis === 'x' ? [a0, y0, fixed - t / 2, a1, y0 + door.h, fixed + t / 2] : [fixed - t / 2, y0, a0, fixed + t / 2, y0 + door.h, a1];

  const room = {
    id: def.id, name: def.name, key: def.key, card, kind: door.kind,
    rect: { x0: def.x0, z0: def.z0, x1: def.x1, z1: def.z1 }, y0,
    boxDims: box, phys: world.phys, box: null,
    center: P(door.at, y0 + 1.1), outward: [ox, oz], axis: side.axis, a0, a1,
    state: 'locked', k: 0, t: 0, rattle: 0,
  };
  room.box = world.phys.addBox(...box, 'metal');

  // ---- meshes ----
  const g = new THREE.Group();
  const outYaw = Math.atan2(ox, oz);                    // +Z of a plane → outward
  const steel = new THREE.MeshStandardMaterial({ color: new THREE.Color(door.color).multiplyScalar(1.5), roughness: 0.6, metalness: 0.25, map: world.M.metal.map });
  const dark = new THREE.MeshStandardMaterial({ color: '#202225', roughness: 0.5, metalness: 0.6 });
  const brass = new THREE.MeshStandardMaterial({ color: '#b08a3a', roughness: 0.35, metalness: 0.9 });
  const mk = (geo, m, x, y, z, parent = g) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = me.receiveShadow = true; parent.add(me); return me; };
  if (door.kind === 'shutter') {
    const sm = new THREE.MeshStandardMaterial({ color: door.color, roughness: 0.6, metalness: 0.5, map: shutterTexture() });
    const holder = new THREE.Group(); holder.position.copy(P(door.at, 0)); holder.rotation.y = outYaw; g.add(holder);
    room.leaf = mk(new THREE.BoxGeometry(door.w - 0.02, door.h, 0.06), sm, 0, y0 + door.h / 2, 0, holder);
    mk(new THREE.BoxGeometry(door.w + 0.2, 0.32, 0.32), dark, 0, y0 + door.h + 0.16, t / 2 + 0.12, holder);   // roll housing
    mk(new THREE.BoxGeometry(0.18, 0.06, 0.05), dark, 0, y0 + 0.25, 0.05, holder);                              // handle
    room.lockMesh = mk(new THREE.BoxGeometry(0.08, 0.1, 0.04), brass, door.w * 0.3, y0 + 0.22, 0.05, holder);
    room.pose = (k) => { const s = 1 - 0.9 * k; room.leaf.scale.y = s; room.leaf.position.y = y0 + door.h - (door.h * s) / 2; };
  } else {
    // hinge at the a0 end; local +X runs along the wall
    const pivot = new THREE.Group();
    pivot.position.copy(P(a0, y0));
    const base = side.axis === 'x' ? 0 : -Math.PI / 2;
    const sgn = [1, -1].find((s) => { const y = base + s * Math.PI / 2; return Math.cos(y) * ix - Math.sin(y) * iz > 0.5; });
    pivot.rotation.y = base;
    g.add(pivot);
    const lw = door.w - 0.04;
    room.leaf = mk(new THREE.BoxGeometry(lw, door.h - 0.03, 0.07), steel, lw / 2 + 0.02, (door.h - 0.03) / 2, 0, pivot);
    for (const s of [-1, 1]) {
      mk(new THREE.BoxGeometry(0.14, 0.03, 0.05), dark, lw - 0.14, 1.0, s * 0.06, pivot);
      mk(new THREE.BoxGeometry(0.05, card ? 0.05 : 0.12, 0.02), card ? dark : brass, lw - 0.1, 1.18, s * 0.045, pivot);
      mk(new THREE.BoxGeometry(lw * 0.8, 0.03, 0.01), dark, lw / 2 + 0.02, 0.35, s * 0.04, pivot);          // kick plate line
    }
    room.pivot = pivot;
    // Blender steel door (src/prop-models.js) in place of the plain leaf; it turns with the pivot
    let look = null; const fitM = new THREE.Matrix4().makeTranslation(0.02, 0, 0).scale(new THREE.Vector3(lw, (door.h - 0.03) / 2.1, 1)), M = new THREE.Matrix4();
    const swing = (a) => { pivot.rotation.y = a; if (look) { M.compose(pivot.position, pivot.quaternion, pivot.scale).multiply(fitM); if (look.mesh) world.props.move(look, M); else look.m.copy(M); } };
    if (world.props?.has('door')) { look = world.props.add('door', 0, 0, 0, 0, { tint: new THREE.Color(door.color).multiplyScalar(1.8).toArray() }); for (const c of pivot.children) c.visible = false; }
    room.pose = (k, w = 0) => swing(base + sgn * OPEN_ANGLE * k + w);   // w: rattle of a locked door
  }
  // sign above the door (outside face)
  room.signMat = new THREE.MeshStandardMaterial({ map: signTexture(def.name, card), roughness: 0.7 });
  room.signTex = [room.signMat.map, null];   // [locked, unlocked (made on first unlock)]
  room.signArgs = [def.name, card];
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(1.5, Math.max(1.0, door.w * 0.6)), Math.min(1.5, Math.max(1.0, door.w * 0.6)) / 4), room.signMat);
  if (door.kind === 'shutter') sign.position.copy(P(door.at, y0 + door.h + 0.16, t / 2 + 0.285));   // on the roll housing
  else sign.position.copy(P(door.at, y0 + door.h + 0.32, t / 2 + 0.012));
  sign.rotation.y = outYaw; g.add(sign);
  // keycard reader (outside, next to the handle side) with a status LED
  if (card) {
    const rd = new THREE.Group();
    rd.position.copy(P(a1 + 0.28, y0 + 1.25, t / 2 + 0.03)); rd.rotation.y = outYaw; g.add(rd);
    mk(new THREE.BoxGeometry(0.14, 0.22, 0.05), dark, 0, 0, 0, rd);
    mk(new THREE.BoxGeometry(0.1, 0.012, 0.01), new THREE.MeshBasicMaterial({ color: '#111' }), 0, -0.03, 0.027, rd);
    room.led = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2a1a').multiplyScalar(3), toneMapped: false });
    mk(new THREE.BoxGeometry(0.03, 0.03, 0.01), room.led, 0, 0.07, 0.028, rd);
  } else {
    // key doors: a status lamp over the frame on the handle side (red = locked, green = unlocked), like the card readers
    const lp = new THREE.Group();
    lp.position.copy(door.kind === 'shutter' ? P(door.at + door.w * 0.5 + 0.18, y0 + 1.4, t / 2 + 0.03) : P(a1 - 0.12, y0 + door.h + 0.06, t / 2 + 0.03)); lp.rotation.y = outYaw; g.add(lp);
    mk(new THREE.BoxGeometry(0.12, 0.08, 0.04), dark, 0, 0, 0, lp);
    room.ledK = 1.3;   // dimmer than the card readers' LEDs so red / green read as colours, not white bloom
    room.led = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2a1a').multiplyScalar(room.ledK), toneMapped: false });
    mk(new THREE.BoxGeometry(0.07, 0.04, 0.01), room.led, 0, 0, 0.022, lp);
  }
  world.objects.add(g);
  room.group = g;
  room.pose(0);

  for (const l of def.loot || []) world.loot.push({ type: l.type, table: l.table, x: l.x, y: l.y ?? y0, z: l.z, rot: l.rot || 0 });
  if (def.props) def.props(world, room);
  (world.lockedRooms || (world.lockedRooms = [])).push(room);
  return room;
}

// ------------------------------------------------------------
// physics / nav helpers
function removeBox(phys, b) {
  const i = phys.boxes.indexOf(b);
  if (i >= 0) phys.boxes.splice(i, 1);
  const gn = Math.round(Math.sqrt(phys.cells.length));
  for (let cz = phys.ci(b.z0); cz <= phys.ci(b.z1); cz++) for (let cx = phys.ci(b.x0); cx <= phys.ci(b.x1); cx++) {
    const L = phys.cells[cz * gn + cx], k = L ? L.indexOf(b) : -1;
    if (k >= 0) L.splice(k, 1);
  }
}

/** Recompute nav cells inside a rect with the same rule NavGrid uses; cells inside `block` are forced closed. */
function navRecalc(nav, phys, x0, z0, x1, z1, block = null) {
  if (!nav?.walk) return;
  const { res, half, n } = nav, infl = 0.45;
  const i0 = Math.max(0, Math.floor((x0 + half) / res)), i1 = Math.min(n - 1, Math.floor((x1 + half) / res));
  const j0 = Math.max(0, Math.floor((z0 + half) / res)), j1 = Math.min(n - 1, Math.floor((z1 + half) / res));
  const tmp = [];
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = -half + (i + 0.5) * res, z = -half + (j + 0.5) * res;
    let ok = 1;
    if (block && x >= block.x0 && x <= block.x1 && z >= block.z0 && z <= block.z1) ok = 0;
    else for (const b of phys.near(x, z, res * 0.5 + infl, tmp)) { if (b.noNav) continue; if (b.y1 > 0.32 && b.y0 < 1.7) { ok = 0; break; } }
    nav.walk[j * n + i] = ok;
  }
}

const ease = (k) => 1 - (1 - k) ** 3;
/** The nav grid is one ground-level layer (y ≈ 0): only rooms standing on it may close / reopen its cells. */
const onNavLayer = (r) => Math.abs(r.y0 || 0) < 1;

// ------------------------------------------------------------
export class Doors {
  constructor(game) {
    this.game = game;
    this.world = null; this.navRef = null;
    this.list = [];
    this.msgT = 0;
    this.sync();
  }

  /** Re-bind when the game switched to another world / nav grid (multi-map). */
  sync() {
    const w = this.game.world;
    if (w === this.world && this.game.nav === this.navRef) return;
    this.world = w; this.navRef = this.game.nav;
    this.list = w?.lockedRooms || [];
    for (const r of this.list) this.lock(r);
  }

  /** Called at raid start: every door is locked again. */
  reset() { pickCancel(this.game); this.sync(); for (const r of this.list) this.lock(r); }

  lock(r) {
    if (!r.box) r.box = r.phys.addBox(...r.boxDims, 'metal');
    r.state = 'locked'; r.k = 0; r.t = 0; r.rattle = 0;
    r.pose(0);
    r.led?.color.set('#ff2a1a').multiplyScalar(r.ledK ?? 3);
    if (r.signMat && r.signMat.map !== r.signTex[0]) { r.signMat.map = r.signTex[0]; r.signMat.needsUpdate = true; }
    const R = r.rect;
    if (!onNavLayer(r)) return;   // upper-floor / basement rooms: the ground nav grid under / over them is not theirs to close
    navRecalc(this.game.nav, r.phys, R.x0 - 1.5, R.z0 - 1.5, R.x1 + 1.5, R.z1 + 1.5, { x0: R.x0 - 0.2, z0: R.z0 - 0.2, x1: R.x1 + 0.2, z1: R.z1 + 0.2 });
  }

  /** Remove the collider and let bots path through. */
  release(r) {
    if (r.box) { removeBox(r.phys, r.box); r.box = null; }
    const R = r.rect;
    if (!onNavLayer(r)) return;
    navRecalc(this.game.nav, r.phys, R.x0 - 1.5, R.z0 - 1.5, R.x1 + 1.5, R.z1 + 1.5);
  }

  /** The locked room a place lies in, while its door is still shut (null: nothing keeps one out). */
  shutIn(p) { return this.list.find((r) => !this.isOpen(r) && p.x > r.rect.x0 && p.x < r.rect.x1 && p.z > r.rect.z0 && p.z < r.rect.z1 && Math.abs(p.y - r.y0) < 2.4) || null; }
  isOpen(r) { return r.state === 'open' || r.state === 'opening'; }

  /** Carried key instance for a room (fewest uses left first). */
  findKey(id) {
    const P = this.game.profile;
    let best = null;
    const walk = (g) => {
      for (const it of g.items) {
        if (it.id === id && (!best || (it.uses ?? ITEMS[id].uses) < (best.it.uses ?? ITEMS[id].uses))) best = { it, grid: g };
        if (it.grid) walk(it.grid);
      }
    };
    for (const g of P.carryGrids()) if (g) walk(g);
    return best;
  }

  target() {
    const P = this.game.player, eye = P.eye, f = P.forward;
    let best = null, bs = Infinity;
    for (const r of this.list) {
      if (this.isOpen(r)) continue;
      const c = r.center;
      if (Math.abs(c.x - eye.x) > 5 || Math.abs(c.z - eye.z) > 5) continue;
      // nearest point on the door opening (wide shutters can be used from either end)
      const m = Math.min(0.3, (r.a1 - r.a0) / 2);
      const px = r.axis === 'x' ? Math.max(r.a0 + m, Math.min(r.a1 - m, eye.x)) : c.x;
      const pz = r.axis === 'z' ? Math.max(r.a0 + m, Math.min(r.a1 - m, eye.z)) : c.z;
      const dx = px - eye.x, dy = c.y - eye.y, dz = pz - eye.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > 2.4) continue;
      const dot = (dx * f.x + dy * f.y + dz * f.z) / Math.max(d, 1e-3);
      if (dot < 0.5 && d > 1.0) continue;
      const s = d * (2 - dot);
      if (s < bs) { bs = s; best = r; }
    }
    return best;
  }

  /** Per-frame interaction. Returns the prompt HTML ('' when no door is targeted). */
  interact(press) {
    this.sync();
    const r = this.target();
    if (!r) return '';
    const kd = ITEMS[r.key] || { name: '専用の鍵' };
    if (r.state === 'unlocking') return `<span class="dr-busy">${r.card ? 'カード認証中' : '解錠中'}…</span>`;
    if (this.shutIn(this.game.player.pos) === r) {   // from the inside every lock turns by hand: nobody is ever shut in
      if (press) { r.state = 'unlocking'; r.t = 0; this.sfx('door_unlock', r); }
      return `<kbd>F</kbd> ${r.name}の扉を中から開ける`;
    }
    const k = this.findKey(r.key);
    const lp = pickInteract(this.game, r, !!k);   // lockpick.js
    if (lp.busy) return lp.html;
    if (press) {
      if (!k) {
        r.rattle = 0.35;
        this.sfx(r.card ? 'keycard_deny' : 'door_locked', r);
        if (this.game.time - this.msgT > 0.6) { this.msgT = this.game.time; this.game.hud.toast(`施錠されている — 必要：${kd.name}`, 'warn'); }
      } else this.unlock(r, k);
    }
    if (k) {
      const left = k.it.uses ?? kd.uses;
      return `<kbd>F</kbd> ${r.name}を${r.card ? 'カードで' : ''}開ける<em>（${kd.short || kd.name} 残り${left}回${unlockCost() > 1 ? `・今回${unlockCost()}回分` : ''}）</em>`;
    }
    return `<kbd>F</kbd> ${r.name}<em>（施錠 — ${kd.name}が必要）</em>${lp.html}`;
  }

  unlock(r, k) {
    const d = ITEMS[k.it.id];
    k.it.uses = (k.it.uses ?? d.uses) - unlockCost();
    if (k.it.uses <= 0) {
      k.grid.remove(k.it);
      this.game.hud.toast(`${d.name}を使用 — 摩耗して使えなくなった`, 'warn');
      this.game.inv?.refresh?.();
    } else this.game.hud.toast(`${d.name}を使用 — 残り${k.it.uses}回`, 'info');
    r.state = 'unlocking'; r.t = 0;
    this.sfx(r.card ? 'keycard_ok' : 'door_unlock', r);
    if (r.led) r.led.color.set('#ffb020').multiplyScalar(r.ledK ?? 3);
    this.game.onInvChange?.();
  }

  sfx(name, r, o = {}) { this.game.audio?.sfx(name, { pos: r.center, ...o }); }

  update(dt) {
    pickUpdate(this.game, dt);   // lockpick.js
    for (const r of this.list) {
      if (r.state === 'unlocking') {
        r.t += dt;
        if (r.t > (r.card ? 0.55 : 0.8) / UNLOCK_SPEED) {
          r.state = 'opening'; r.k = 0;
          this.release(r);
          if (r.led) r.led.color.set('#30ff60').multiplyScalar(r.ledK ?? 3);
          if (r.signMat) { r.signTex[1] ||= signTexture(...r.signArgs, true); r.signMat.map = r.signTex[1]; r.signMat.needsUpdate = true; }
          this.game.hud?.toast?.(`${r.name || '扉'} を解錠した — 扉が開いた`, 'good');
          this.sfx(r.kind === 'shutter' ? 'shutter' : 'door', r, r.card ? { pitch: 0.75 } : {});
          this.game.onNoise?.(r.center, r.kind === 'shutter' ? 30 : 16, this.game.player);
        }
      } else if (r.state === 'opening') {
        r.k = Math.min(1, r.k + dt * UNLOCK_SPEED / (r.kind === 'shutter' ? 1.6 : 1.1));
        r.pose(ease(r.k));
        if (r.k >= 1) r.state = 'open';
      } else if (r.rattle > 0) {
        r.rattle = Math.max(0, r.rattle - dt);
        const w = Math.sin(r.rattle * 70) * r.rattle * 0.06;
        if (r.pivot) r.pose(0, w); else if (r.leaf) r.leaf.position.x = w;
      }
    }
  }

  /** Lock icons on the tactical map (MapView passes itself for coordinate transforms). */
  drawMap(c, mv) {
    this.sync();
    for (const r of this.list) {
      const x = mv.wx(r.center.x), y = mv.wz(r.center.z);
      const open = this.isOpen(r);
      const kd = ITEMS[r.key] || {};
      const has = !open && !!this.findKey(r.key);
      const col = open ? '#8fbf5f' : r.card ? (kd.color || '#d8b830') : '#e0b050';
      c.save();
      c.fillStyle = 'rgba(0,0,0,0.7)'; c.beginPath(); c.arc(x, y, 9, 0, Math.PI * 2); c.fill();
      c.strokeStyle = col; c.lineWidth = 1.6;
      c.beginPath(); c.arc(x, y, 9, 0, Math.PI * 2); c.stroke();
      // padlock glyph
      c.lineWidth = 1.8;
      c.beginPath();
      if (open) c.arc(x + 2.5, y - 2.2, 2.8, Math.PI, Math.PI * 2);
      else c.arc(x, y - 1.6, 2.8, Math.PI, Math.PI * 2);
      c.stroke();
      if (!open) { c.beginPath(); c.moveTo(x - 2.8, y - 1.6); c.lineTo(x - 2.8, y); c.moveTo(x + 2.8, y - 1.6); c.lineTo(x + 2.8, y); c.stroke(); }
      c.fillStyle = col; c.fillRect(x - 4.2, y - 0.4, 8.4, 6.2);
      c.fillStyle = 'rgba(0,0,0,0.75)'; c.fillRect(x - 0.7, y + 1.1, 1.4, 2.6);
      if (has) { c.strokeStyle = '#f0bf5c'; c.lineWidth = 1.2; c.setLineDash([2, 2]); c.beginPath(); c.arc(x, y, 12.5, 0, Math.PI * 2); c.stroke(); c.setLineDash([]); }
      c.restore();
      c.font = '600 10px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
      const label = `${r.name}${open ? '（開放）' : has ? '（鍵所持）' : ''}`;
      const s = mv.size, w = c.measureText(label).width;
      c.textAlign = 'center';
      mv.label(c, label, Math.max(w / 2 + 4, Math.min(s - w / 2 - 4, x)), y + 22, open ? '#b8e08a' : has ? '#f0bf5c' : '#d8cfb0');
      c.textAlign = 'left';
    }
  }
}

// ------------------------------------------------------------
// Locked rooms of 旧第七物流区画 (LOGISTICS ZONE 7). Consumed by World.buildLayout.
const PI = Math.PI;
export const ZONE7_LOCKED_ROOMS = [
  {
    // SW corner of the central warehouse (reuses the warehouse's west & south walls)
    id: 'whs_office', name: '倉庫管理室', key: 'key_whs',
    x0: -33, z0: 14, x1: -25, z1: 22, h: 3.2, t: 0.2, walls: 'ne', floor: false, mat: 'concrete', roofMat: 'concreteDark',
    door: { side: 'e', at: 19.5, w: 1.2, h: 2.2, color: '#5a6470' },
    loot: [
      { type: 'safe', x: -32.3, z: 21.25, rot: PI / 2 },
      { type: 'filing', x: -32.4, z: 15.0, rot: PI / 2 },
      { type: 'computer', x: -29.0, y: 0.75, z: 21.25, rot: PI },
      { type: 'weaponbox', x: -29.5, z: 14.55 },
      { type: 'crate', table: 'lk_cache', x: -32.3, z: 18.0, rot: PI / 2 },
      { type: 'jacket', x: -26.4, z: 15.1, rot: 0.4 },
    ],
    props: (w) => { w.C(-28.6, 0, 21.25, 1.8, 0.75, 0.8, 'wood'); w.C(-27.2, 0, 14.6, 1.2, 1.9, 0.45, 'paint', { color: '#4a5560' }); },
  },
  {
    // 5th garage at the east end of the garage row (roll-up shutter)
    id: 'gar5', name: '第5ガレージ', key: 'key_gar',
    x0: 121.4, z0: 18, x1: 127.7, z1: 26.5, h: 3.4, t: 0.3, mat: 'brick', roofMat: 'concreteDark',
    door: { side: 's', at: 124.55, w: 5.0, h: 2.9, kind: 'shutter', color: '#7a8478' },
    loot: [
      { type: 'toolbox', x: 122.4, y: 0.9, z: 18.9 },
      { type: 'weaponbox', table: 'lk_weapons', x: 125.4, z: 18.6 },
      { type: 'military', table: 'lk_military', x: 122.1, z: 22.2, rot: PI / 2 },
      { type: 'crate', x: 126.9, z: 23.6, rot: PI / 2 },
      { type: 'jacket', x: 127.0, y: 1.8, z: 21.0, rot: 1.2 },
    ],
    props: (w) => { w.C(122.4, 0, 18.9, 1.6, 0.9, 0.6, 'wood'); w.C(127.1, 0, 21.0, 0.6, 1.8, 2.6, 'paint', { color: '#5a5a55' }); },
  },
  {
    // back storeroom on the west side of the gas station shop (reuses the shop's west wall)
    id: 'gas_store', name: '給油所 裏倉庫', key: 'key_gas',
    x0: 91.5, z0: 115, x1: 97, z1: 122, h: 3.0, t: 0.25, walls: 'nsw', mat: 'concrete',
    door: { side: 's', at: 93.2, w: 1.1, h: 2.2, color: '#6a6252' },
    loot: [
      { type: 'crate', table: 'lk_cache', x: 92.3, z: 115.9 },
      { type: 'medcase', x: 93.7, z: 115.6 },
      { type: 'safe', x: 92.1, z: 119.0, rot: PI / 2 },
      { type: 'jacket', x: 96.4, y: 1.6, z: 117.4, rot: 0.3 },
      { type: 'toolbox', x: 96.4, y: 1.6, z: 119.6, rot: PI / 2 },
    ],
    props: (w) => { w.C(96.4, 0, 118.5, 0.8, 1.6, 4.0, 'paint', { color: '#5a5a55' }); },
  },
  {
    // armory on the east side of the military camp
    id: 'armory', name: '駐屯地 武器庫', key: 'key_arm',
    x0: -97.5, z0: -125, x1: -92.5, z1: -115, h: 2.8, t: 0.4, mat: 'concreteDark', roofMat: 'concreteDark',
    door: { side: 's', at: -95.6, w: 1.3, h: 2.2, color: '#4a5236' },
    loot: [
      { type: 'weaponbox', table: 'lk_weapons', x: -96.9, z: -123.6, rot: PI / 2 },
      { type: 'weaponbox', table: 'lk_weapons', x: -96.9, z: -121.6, rot: PI / 2 },
      { type: 'military', table: 'lk_military', x: -93.3, z: -123.9, rot: -PI / 2 },
      { type: 'weaponbox', x: -93.3, z: -121.2, rot: -PI / 2 },
      { type: 'military', x: -93.4, z: -118.6, rot: -PI / 2 },
      { type: 'medcase', x: -96.8, z: -118.6 },
    ],
    props: (w) => { w.B(-97.3, 1.35, -124.6, -96.5, 1.42, -120.6, 'paint', { color: '#3e4a34', collide: false }); },
  },
  {
    // low-tier keycard room: control hut of the substation in the east field (the hut itself — no windows)
    id: 'sub_ctrl', name: '変電所 制御室', key: 'kc_white',
    x0: 113, z0: -18.5, x1: 118.5, z1: -13.5, h: 2.8, t: 0.22, mat: 'concrete', roofMat: 'concreteDark',
    door: { side: 'w', at: -15.5, w: 1.2, h: 2.15, color: '#5f6f66' },
    loot: [
      { type: 'safe', table: 'lk_safe', x: 117.8, z: -17.7, rot: -PI / 2 },
      { type: 'computer', table: 'lk_server', x: 117.5, y: 0.75, z: -14.3, rot: PI },
      { type: 'filing', x: 113.75, z: -14.1 },
      { type: 'toolbox', x: 116.2, y: 0.75, z: -14.3, rot: PI },
      { type: 'crate', table: 'lk_cache', x: 113.9, z: -17.6, rot: PI / 2 },
    ],
    props: (w) => {
      w.C(116.9, 0, -14.3, 2.4, 0.75, 0.8, 'wood');                                   // desk
      w.C(115.6, 0, -18.1, 2.2, 1.8, 0.4, 'paint', { color: '#5a6068' });             // relay panel
      for (const y of [0.7, 1.2]) w.C(115.6, y, -17.89, 1.8, 0.05, 0.02, 'paint', { color: '#30c060', collide: false });
    },
  },
  {
    // keycard vault: annex north of the office block
    id: 'office_vault', name: '機密保管庫', key: 'kc_yellow',
    x0: 82, z0: -105, x1: 90, z1: -99, h: 3.0, t: 0.35, mat: 'concrete', roofMat: 'concreteDark',
    door: { side: 'e', at: -102, w: 1.2, h: 2.2, color: '#7a7f86' },
    loot: [
      { type: 'safe', table: 'lk_safe', x: 82.7, z: -104.4 },
      { type: 'safe', x: 83.6, z: -104.4 },
      { type: 'filing', x: 84.7, z: -104.45 },
      { type: 'filing', x: 85.4, z: -104.45 },
      { type: 'computer', table: 'lk_server', x: 82.6, y: 0.75, z: -99.9, rot: PI },
      { type: 'crate', table: 'lk_cache', x: 88.9, z: -104.3 },
      { type: 'medcase', x: 88.9, z: -99.7 },
    ],
    props: (w) => { w.C(83.0, 0, -99.9, 1.6, 0.75, 0.8, 'wood'); },
  },
  {
    // the top-tier keycard room: comms server room east of the radio tower
    id: 'server', name: 'サーバー室', key: 'kc_red',
    x0: 133, z0: 131, x1: 142, z1: 139, h: 3.2, t: 0.4, mat: 'concreteDark', roofMat: 'concreteDark',
    door: { side: 'w', at: 135, w: 1.3, h: 2.2, color: '#3b3f44' },
    loot: [
      ...[136.0, 137.2, 138.4, 139.6].map((x) => ({ type: 'filing', table: 'lk_server', x, z: 131.55 })),
      { type: 'safe', table: 'lk_safe', x: 141.35, z: 138.4, rot: PI },
      { type: 'safe', table: 'lk_vault', x: 141.35, z: 136.9, rot: -PI / 2 },   // 最高機密金庫 (top tier of this map's card ladder)
      { type: 'military', table: 'lk_military', x: 141.4, z: 134.0, rot: -PI / 2 },
      { type: 'weaponbox', table: 'lk_weapons', x: 138.0, z: 138.5, rot: PI },
      { type: 'computer', table: 'lk_server', x: 134.6, y: 0.75, z: 138.4, rot: PI },
    ],
    props: (w) => {
      w.C(135.0, 0, 138.4, 1.6, 0.75, 0.8, 'wood');
      // blinking status panels on the racks
      const led = new THREE.MeshBasicMaterial({ map: canvasTexture(64, (c, W, H) => { c.fillStyle = '#0c0e10'; c.fillRect(0, 0, W, H); for (let y = 4; y < H; y += 6) for (let x = 4; x < W; x += 8) { c.fillStyle = Math.random() < 0.6 ? '#30ff70' : Math.random() < 0.5 ? '#ffb020' : '#1a3020'; c.fillRect(x, y, 3, 2); } }), toneMapped: false });
      for (const x of [136.0, 137.2, 138.4, 139.6]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.9), led); m.position.set(x, 0.75, 131.86); w.objects.add(m); }
    },
  },
];
