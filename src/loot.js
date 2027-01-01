import { ITEMS } from './items.js';
// Lootable container props placed from world.loot entries.
import * as THREE from 'three';
import { LOOT_TABLES } from './items.js';
import { pocketKey, generateLoot, roomBonus, claimPreview } from './inventory.js';
import { ROOM, DOWNGRADE, roomKeyOf, roomKOf, roomBonusOf } from './supply.js';
import { raidTier, RAID_TIER_ORDER, keepMeleeSeen } from './high-rate.js';
import { canvasTexture } from './utils.js';
import { placeLoot, seatOf } from './maps/loot-fix.js';
import { wallSpot, PEG } from './maps/hang.js';
import { PropBatch, propParts, propMaterial } from './prop-models.js';   // Blender containers (public/models/props/loot.glb)

const M = {};
function mats() {
  if (M.wood) return M;
  const plank = canvasTexture(128, (c, w, h) => {
    c.fillStyle = '#8a6a44'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) { c.fillStyle = `rgba(0,0,0,${0.08 + Math.random() * 0.1})`; c.fillRect(0, i * h / 4, w, h / 4 - 3); c.fillStyle = 'rgba(30,20,10,0.6)'; c.fillRect(0, (i + 1) * h / 4 - 3, w, 3); }
    c.strokeStyle = 'rgba(40,25,10,0.8)'; c.lineWidth = 8; c.strokeRect(4, 4, w - 8, h - 8);
    c.beginPath(); c.moveTo(4, 4); c.lineTo(w - 4, h - 4); c.stroke();
  });
  const mil = canvasTexture(128, (c, w, h) => {
    c.fillStyle = '#4a5636'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, h * 0.45, w, h * 0.1);
    c.fillStyle = '#d8d0a0'; c.font = 'bold 18px monospace'; c.fillText('7.62 AP', 14, 34); c.font = '12px monospace'; c.fillText('LOT 44-17', 14, 100);
  });
  const med = canvasTexture(64, (c, w, h) => {
    c.fillStyle = '#d8d8d2'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1f7a4d'; c.fillRect(w * 0.4, h * 0.2, w * 0.2, h * 0.6); c.fillRect(w * 0.2, h * 0.4, w * 0.6, h * 0.2);
  });
  M.wood = new THREE.MeshStandardMaterial({ map: plank, roughness: 0.9 });
  M.mil = new THREE.MeshStandardMaterial({ map: mil, roughness: 0.8 });
  M.med = new THREE.MeshStandardMaterial({ map: med, roughness: 0.5 });
  M.red = new THREE.MeshStandardMaterial({ color: '#8c2622', roughness: 0.5, metalness: 0.4 });
  M.olive = new THREE.MeshStandardMaterial({ color: '#3d4430', roughness: 0.6, metalness: 0.3 });
  M.steel = new THREE.MeshStandardMaterial({ color: '#3a3d40', roughness: 0.45, metalness: 0.7 });
  M.grey = new THREE.MeshStandardMaterial({ color: '#7d8084', roughness: 0.55, metalness: 0.5 });
  M.pc = new THREE.MeshStandardMaterial({ color: '#2a2b2e', roughness: 0.5, metalness: 0.2 });
  M.cloth = new THREE.MeshStandardMaterial({ color: '#4c4a3c', roughness: 1 });
  M.gold = new THREE.MeshStandardMaterial({ color: '#b08a3a', roughness: 0.3, metalness: 0.9 });
  M.led = new THREE.MeshBasicMaterial({ color: '#40ff80' });
  return M;
}

const BOX = new THREE.BoxGeometry(1, 1, 1);
function bx(g, m, w, h, d, x = 0, y = 0, z = 0) {
  const me = new THREE.Mesh(BOX, m); me.scale.set(w, h, d); me.position.set(x, y + h / 2, z);
  me.castShadow = true; me.receiveShadow = true; g.add(me); return me;
}

// size [w,h,d] for collision & interaction
const SIZE = {
  crate: [0.9, 0.62, 0.62], toolbox: [0.55, 0.3, 0.28], medcase: [0.6, 0.38, 0.4], weaponbox: [1.3, 0.32, 0.5],
  jacket: [0.7, 0.18, 0.5], safe: [0.7, 0.8, 0.65], computer: [0.22, 0.48, 0.5], filing: [0.55, 1.3, 0.6], server: [0.58, 1.62, 0.64], military: [1.1, 0.55, 0.6],
};

// A hinged part: pivot group at (x,y,z); the mesh hangs off it. open() animates pivot.rotation / position.
function hinge(g, x, y, z) { const p = new THREE.Group(); p.position.set(x, y, z); g.add(p); return p; }
const INSIDE = new THREE.MeshStandardMaterial({ color: '#141412', roughness: 1 });

// Blender container: empty pivots (body, lid, door, drawers…) carry instances of the shared batch; same hinges and motion as the boxes below.
const LOOT_LOOK = { space: '_sp' };   // maps with a container set of their own (public/models/props/loot_sp.glb); missing models fall back to the normal ones
const PART_OPEN = { lid: { rx: -1.95 }, door: { ry: -1.7 }, side: { dx: 0.175, rz: 0.335 }, d0: { dz: 0.28 }, d2: { dz: 0.34 } };
/** The closed and the searched pose of a jacket as one shape with a morph target. */
function morphOf(parts) {
    const a = parts.get('body').lods[0], b = parts.get('open').lods[0];
    if (!a.morphAttributes.position && a.attributes.position.count === b.attributes.position.count) {
      a.morphTargetsRelative = true;
      for (const k of ['position', 'normal']) { const A = a.attributes[k], B = b.attributes[k], D = new Float32Array(A.count * 3); for (let i = 0; i < A.count; i++) { D[i * 3] = B.getX(i) - A.getX(i); D[i * 3 + 1] = B.getY(i) - A.getY(i); D[i * 3 + 2] = B.getZ(i) - A.getZ(i); } a.morphAttributes[k] = [new THREE.BufferAttribute(D, 3)]; }
    }
    return a;
}
function glbModel(type, name = type) {   // name: the look ("crate", or "crate_sp" on the space base)
  const g = new THREE.Group(), opens = [], [w, h, d] = SIZE[type], parts = propParts(name);
  if (parts.has('open')) {   // jacket: two poses of one cloth, blended by a morph target
    const me = new THREE.Mesh(morphOf(parts), propMaterial(name)); me.castShadow = me.receiveShadow = true; g.add(me); g.userData.cloth = me;
    if (me.geometry.morphAttributes.position) opens.push({ o: me, morph: 1 });
  } else for (const [name, q] of parts) {
    const o = hinge(g, q.pivot.x, q.pivot.y, q.pivot.z);
    o.userData.part = name; o.userData.bb = q.lods[0].boundingBox;
    if (PART_OPEN[name]) opens.push({ o, ...PART_OPEN[name] });
  }
  if (type === 'safe') {   // status lamp, see below
    g.userData.led = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff3020').multiplyScalar(1.3), toneMapped: false });
    bx(g, g.userData.led, 0.12, 0.014, 0.05, w * 0.28, h, d * 0.3);
  }
  if (type === 'computer') bx(g, mats().led, 0.007, 0.007, 0.004, 0.045, 0.2415, d / 2 + 0.002);
  g.userData.opens = opens; g.userData.type = name;
  return g;
}

/** What a container looks like: a searchable server cabinet is no filing cabinet (props_server.py), though the maps place both as 'filing'. */
const lookOf = (l) => (l.type === 'filing' && (l.table || '').endsWith('server') ? 'server' : l.type);
// the small computers on the server table are not racks: they get their own name
const titleOf = (l) => (l.type === 'computer' && (l.table || '').endsWith('server') ? '高性能PC' : LOOT_TABLES[l.table || l.type].name);

/** A jacket on its hanger at the wall (tools/blender/props_coat.py): zipped up, or one front turned back once it was searched. Origin: the wall behind the peg. */
function hungModel(batch) {
  const name = 'jacket_w' + (batch?.suffix || ''), parts = batch?.has(name) && propParts(name), g = new THREE.Group();
  if (parts) {
    const me = new THREE.Mesh(morphOf(parts), propMaterial(name)); me.castShadow = me.receiveShadow = true; g.add(me); const o = hinge(g, 0, 0, 0); o.userData.part = 'hook'; g.userData.type = name; g.userData.opens = [{ o: me, morph: 1 }]; return g;
  }
  const m = mats(); bx(g, m.steel, 0.05, 0.08, 0.09, 0, -0.03, 0.045); bx(g, m.cloth, 0.50, 0.68, 0.13, 0, -0.80, 0.09); for (const s of [-1, 1]) bx(g, m.cloth, 0.12, 0.62, 0.11, s * 0.31, -0.80, 0.09);
  const flap = hinge(g, -0.24, 0, 0.158); bx(flap, m.cloth, 0.24, 0.6, 0.012, 0.12, -0.78, 0); g.userData.opens = [{ o: flap, ry: -1.9 }]; return g;
}

function model(type, batch = null) {
  const alt = type + (batch?.suffix || ''); if (batch?.has(alt)) return glbModel(type, alt);
  if (batch?.has(type)) return glbModel(type);
  const m = mats(), g = new THREE.Group();
  const [w, h, d] = SIZE[type];
  const opens = [];   // { o: Object3D, rx?, ry?, dz?, dy? } applied when the container is opened
  const lidBox = (mat, lt, rim = 0) => {   // body + lid hinged on the back top edge
    bx(g, mat, w, h - lt, d);
    bx(g, INSIDE, w * 0.9, 0.01, d * 0.86, 0, h - lt - 0.004, 0);   // dark interior, seen once the lid is up
    const p = hinge(g, 0, h - lt, -d / 2);
    const lid = bx(p, rim ? m.olive : mat, w + rim, lt, d + rim, 0, 0, d / 2);
    opens.push({ o: p, rx: -1.95 });
    return p;
  };
  switch (type) {
    case 'crate': lidBox(m.wood, 0.06); break;
    case 'toolbox': { const p = lidBox(m.red, h * 0.25); bx(p, m.steel, w * 0.5, 0.05, 0.04, 0, h * 0.25, d / 2); break; }
    case 'medcase': { const p = lidBox(m.med, h * 0.3); bx(p, m.grey, w * 0.3, 0.04, 0.05, 0, h * 0.3, d / 2); break; }
    case 'weaponbox': { lidBox(m.olive, h * 0.35); bx(g, m.steel, 0.08, 0.06, 0.04, -w * 0.3, h * 0.45, d / 2); bx(g, m.steel, 0.08, 0.06, 0.04, w * 0.3, h * 0.45, d / 2); break; }
    case 'military': lidBox(m.mil, 0.08, 0.04); break;
    case 'jacket': {
      const j = bx(g, m.cloth, w, h, d); j.rotation.y = 0.3;
      const s2 = bx(g, m.cloth, 0.6, 0.12, 0.18, 0.1, 0.05, 0.25); s2.rotation.y = -0.6;
      const flap = hinge(g, 0.05, h, 0.05); bx(flap, m.cloth, w * 0.55, 0.03, d * 0.5, 0, 0, 0); flap.rotation.y = 0.3;
      opens.push({ o: flap, rx: -2.6 });              // jacket thrown open: front flap flipped over, pockets out
      opens.push({ o: j, sy: 0.6 });
      break;
    }
    case 'safe': {
      bx(g, m.steel, w, h, d * 0.9, 0, 0, -d * 0.05);
      bx(g, INSIDE, w * 0.84, h * 0.8, 0.01, 0, h * 0.1, d * 0.4);
      const p = hinge(g, -w / 2, 0, d / 2);           // door hinged on the left edge
      bx(p, m.steel, w, h, d * 0.1, w / 2, 0, -d * 0.05);
      bx(p, m.gold, 0.12, 0.12, 0.04, w / 2 + 0.15, h * 0.5, 0.02); bx(p, m.grey, 0.04, 0.2, 0.04, w / 2 - 0.2, h * 0.4, 0.02);
      opens.push({ o: p, ry: -1.7 });
      // status lamp on the top front edge (own material per safe): red = unopened, green = already opened (setOpened)
      g.userData.led = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff3020').multiplyScalar(1.3), toneMapped: false });
      bx(g, g.userData.led, 0.12, 0.014, 0.05, w * 0.28, h, d * 0.3);
      break;
    }
    case 'computer': {
      bx(g, m.pc, w * 0.85, h, d, -w * 0.075, 0, 0);
      bx(g, INSIDE, 0.01, h * 0.9, d * 0.9, w * 0.35, h * 0.05, 0);
      const side = hinge(g, w / 2, 0, 0); bx(side, m.pc, w * 0.15, h, d, -w * 0.075, 0, 0);   // side panel pops off
      opens.push({ o: side, dx: 0.175, rz: 0.335 });   // leaning against the case
      bx(g, m.led, 0.02, 0.02, 0.01, 0.05, h * 0.85, d / 2 + 0.001);
      break;
    }
    case 'server': {
      bx(g, INSIDE, w, h, d * 0.94, 0, 0, -d * 0.03); for (let i = 0; i < 9; i++) { bx(g, m.steel, w * 0.8, 0.1, 0.01, 0, 0.14 + i * 0.155, d * 0.445); for (let k = 0; k < 5; k++) bx(g, m.led, 0.012, 0.012, 0.006, -0.18 + k * 0.05, 0.19 + i * 0.155, d * 0.455); }
      const p = hinge(g, -w / 2, 0, d / 2 - 0.02); for (const x of [0.02, w - 0.02]) bx(p, INSIDE, 0.04, h - 0.08, 0.02, x, 0.06, 0); for (const y of [0.07, h * 0.52, h - 0.06]) bx(p, INSIDE, w - 0.02, 0.04, 0.02, w / 2, y, 0); opens.push({ o: p, ry: -1.7 }); break;
    }
    case 'filing': {
      bx(g, m.grey, w, h, d);
      for (let i = 0; i < 4; i++) {
        const dr = hinge(g, 0, 0.1 + i * 0.3, 0);
        bx(dr, m.grey, w * 0.92, 0.26, 0.04, 0, 0, d / 2 + 0.005); bx(dr, m.steel, 0.2, 0.03, 0.02, 0, 0.08, d / 2 + 0.03);
        bx(dr, INSIDE, w * 0.86, 0.2, d * 0.6, 0, 0.01, d / 2 - d * 0.3);
        if (i % 2 === 0) opens.push({ o: dr, dz: 0.28 + i * 0.03 });   // drawers pulled out
      }
      break;
    }
  }
  g.userData.opens = opens;
  return g;
}

const _pt = new THREE.Vector3(), _near = [];
function pose(e, k) {
  const o = e.o, b = o.userData.base;
  o.rotation.set(b.r.x + (e.rx || 0) * k, b.r.y + (e.ry || 0) * k, b.r.z + (e.rz || 0) * k);
  o.position.set(b.p.x + (e.dx || 0) * k, b.p.y + (e.dy || 0) * k, b.p.z + (e.dz || 0) * k);
  o.scale.set(b.s.x, b.s.y * (e.sy ? 1 + (e.sy - 1) * k : 1), b.s.z);
  if (e.morph) o.morphTargetInfluences[0] = k;
  const it = o.userData.item; if (it?.mesh) { o.updateWorldMatrix(true, false); it.m.copy(o.matrixWorld); it.mesh.setMatrixAt(it.id, it.m); }   // batched part
}
/** Hand the parts of a placed Blender container to the batch. */
function batchParts(batch, g) {
  if (!batch || !g.userData.type) return;
  g.updateMatrixWorld(true);
  g.traverse((o) => { if (o.userData.part) o.userData.item = batch.put(g.userData.type, o.userData.part, o.matrixWorld); });
}
/** Is there a wall between the container and this point of its lid? */
function past(phys, a, p, skip) {
  let x = a.x, y = Math.max(a.y, Math.min(p.y, a.y + 0.5)), z = a.z, dx = p.x - x, dy = p.y - y, dz = p.z - z, d = Math.hypot(dx, dy, dz); if (d < 0.02) return false; dx /= d; dy /= d; dz /= d;
  for (let i = 0; i < 6 && d > 0.01; i++) { const h = phys.raycast(x, y, z, dx, dy, dz, d, null, true); if (!h) return false; if (!skip.has(h.box)) return true; const s = h.t + 0.02; x += dx * s; y += dy * s; z += dz * s; d -= s; }      // what the closed box already touches does not count
  return false;
}
/** Does any (slightly shrunk) box mesh under `o` poke into a wall / prop? Ignores the container's own collider and the floor. */
function blocked(o, phys, skip, floorY, collect = null, from = null) {
  let hit = false;
  o.updateMatrixWorld(true);
  o.traverse((me) => {
    const bb = me.userData.bb;   // Blender part: its own bounds instead of the unit box
    if (hit || !(me.isMesh || bb) || me.userData.deco) return;   // deco: a map's own look for the box (src/maps/dam-boxes.js)
    for (let i = 0; i < 8 && !hit; i++) {
      _pt.set(i & 1 ? 0.42 : -0.42, i & 2 ? 0.42 : -0.42, i & 4 ? 0.42 : -0.42);
      if (bb) _pt.set((bb.min.x + bb.max.x) / 2 + _pt.x * (bb.max.x - bb.min.x), (bb.min.y + bb.max.y) / 2 + _pt.y * (bb.max.y - bb.min.y), (bb.min.z + bb.max.z) / 2 + _pt.z * (bb.max.z - bb.min.z));
      _pt.applyMatrix4(me.matrixWorld);
      if (from && past(phys, from, _pt, skip)) { hit = true; break; }      // through a thin wall and out on the other side
      for (const b of phys.near(_pt.x, _pt.z, 0.001, _near)) {
        if (skip.has(b) || b.y1 <= floorY + 0.06) continue;
        if (Math.min(_pt.y - b.y0, b.y1 - _pt.y, _pt.x - b.x0, b.x1 - _pt.x, _pt.z - b.z0, b.z1 - _pt.z) > 0.03) { if (collect) collect.add(b); else { hit = true; break; } }   // >3cm inside (a hinge grazing the wall is fine)
      }
    }
  });
  return hit;
}
/** How far each moving part may open before it would go through a wall (1 = fully). */
function fitOpen(g, list, phys) {
  g.updateMatrixWorld(true); const bx = g.userData.box, mid = bx ? { x: (bx.x0 + bx.x1) / 2, y: (bx.y0 + bx.y1) / 2, z: (bx.z0 + bx.z1) / 2 } : { x: g.position.x, y: g.position.y + 0.15, z: g.position.z };
  for (const e of list) {
    e.kMax = 0;
    if (e.morph) { e.kMax = 1; continue; }
    const skip = new Set([g.userData.box]);
    pose(e, 0); blocked(e.o, phys, skip, g.position.y, skip);   // props it already overlaps while closed don't count
    for (const k of [1, 0.85, 0.7, 0.55, 0.4, 0.25]) { pose(e, k); if (!blocked(e.o, phys, skip, g.position.y, null, mid)) { e.kMax = k; break; } }
    pose(e, 0);
  }
  g.userData.fitted = true;
}

/** Animate a container model to its searched (opened) look, or back (open=false). */
export function setOpened(g, open, instant = false, phys = null) {
  g?.userData.led?.color.set(open ? '#30ff60' : '#ff3020').multiplyScalar(1.3);   // safe status lamp
  const list = g?.userData.opens; if (!list?.length) return;
  for (const e of list) { const o = e.o; o.userData.base ??= { p: o.position.clone(), r: o.rotation.clone(), s: o.scale.clone() }; }
  if (open && phys && !g.userData.fitted) { try { fitOpen(g, list, phys); } catch (err) { console.warn(err); } }
  const t0 = performance.now(), dur = instant ? 0 : 380;
  const step = () => {
    const k0 = dur ? Math.min(1, (performance.now() - t0) / dur) : 1, k = open ? 1 - (1 - k0) ** 3 : 0;
    for (const e of list) pose(e, k * (e.kMax ?? 1));
    if (k0 < 1) requestAnimationFrame(step);
  };
  step();
}

/** Of eight directions (starting at `r0`) the one with the most free space in front: lids and doors never open into a wall. */
function openSide(phys, x, y, z, r0) {
  let best = r0, bd = -1;
  for (let i = 0; i < 8; i++) {
    const r = r0 + (i / 8) * Math.PI * 2, h = phys.raycast(x, y + 0.35, z, Math.sin(r), 0, Math.cos(r), 2.5), d = h ? h.t : 2.5;
    if (d > bd + 0.05) { bd = d; best = r; }
  }
  return best;
}

/** Stand the look of a container on the floor one sees (seatOf in src/maps/loot-fix.js). */
function seat(world, g, y, type, fitted) {
  const [x, z, lift] = seatOf(world, type, g.position.x, y, g.position.z, g.rotation.y, fitted);
  g.position.set(x, y + lift, z); g.userData.lift = lift;
}

// The one mark of everything that can be searched: a strip of blue-green inspection tape round it (cases) or a seal on its front (cupboards, safes, computers).
// Nothing else on these maps has that colour. A jacket needs none: it is the only cloth of its kind.
const TAPED = /^(outskirts|facility|metro|harbor|dam|space|launch)$/, TAPE = { crate: [0.37, 0.085], toolbox: [0.10, 0.045], medcase: [0.15, 0.055], weaponbox: [0.08, 0.052], military: [0.30, 0.085], safe: [0.57, 0.065, 0.5], filing: [1.16, 0.055, 0.62], computer: [0.34, 0.045, 0.7] };   // height, width, how much of the front (doors and drawers: a strip across the opening)
const NOTAG = 'computer';
let tapeM = null; const tapeFit = new Map();
function tapeMat() {
  if (tapeM) return tapeM; const t = canvasTexture(0, (c, W, H) => { c.fillStyle = '#1f8a7b'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(8,40,38,0.55)'; c.fillRect(0, 0, W, 5); c.fillRect(0, H - 5, W, 5); c.fillStyle = 'rgba(190,214,204,0.6)'; c.fillRect(0, 10, W, 3); c.fillRect(0, H - 13, W, 3); for (let i = 0; i < 26; i++) { const x = (i * 61.8) % W; c.fillStyle = `rgba(20,30,26,${0.10 + (i % 5) * 0.05})`; c.fillRect(x, 0, 1 + i % 3, H); } }, { w: 256, h: 48 });
  return (tapeM = glint(new THREE.MeshStandardMaterial({ map: t, roughness: 0.38, emissive: '#1f8a7b', emissiveIntensity: 0.03 })));
}
/** Road-sign foil: throws the light of a torch back to where it came from, whichever way the surface looks. */
function glint(m) {
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
	#if NUM_SPOT_LIGHTS > 0
	{ IncidentLight foil; getSpotLightInfo( spotLights[ 0 ], geometryPosition, foil ); reflectedLight.directDiffuse += min( foil.color, vec3( 9.0 ) ) * diffuseColor.rgb * 0.30 * max( 0.0, dot( geometryNormal, geometryViewDir ) ); }
	#endif`); }; m.customProgramCacheKey = () => 'loot-foil'; return m;
}
let tagM = null;
/** The white card of the inspection, tied to the tape. */
function tagMat() {
  if (tagM) return tagM; const t = canvasTexture(0, (c, W, H) => { c.fillStyle = '#d9d6c8'; c.fillRect(0, 0, W, H); c.fillStyle = '#1f6f63'; c.fillRect(0, 0, W, 26); c.fillStyle = '#f0eee4'; c.font = 'bold 19px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('検 査 札', W / 2, 14); c.fillStyle = '#33383a'; for (const y of [42, 58, 74]) c.fillRect(12, y, 74, 2); c.font = '11px sans-serif'; c.textAlign = 'left'; c.fillText('品目', 12, 35); c.fillText('日付', 12, 51); c.fillText('係', 12, 67); c.strokeStyle = 'rgba(176,44,34,0.85)'; c.lineWidth = 3; c.beginPath(); c.arc(W - 27, 58, 17, 0, 7); c.stroke(); c.fillStyle = 'rgba(176,44,34,0.85)'; c.font = 'bold 15px sans-serif'; c.textAlign = 'center'; c.fillText('済', W - 27, 59); c.fillStyle = 'rgba(90,70,40,0.18)'; c.fillRect(0, H - 9, W, 9); }, { w: 128, h: 88 });
  return (tagM = glint(new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 })));
}
/** Where the strip lies on a look: [x0, x1, z0, z1] of the faces at its height (measured: handles and catches stand further out). */
function tapeFaces(g, type) {
  const key = (g.userData.type || type) + (g.userData.opens ? '' : '#'); if (tapeFit.has(key)) return tapeFit.get(key); const [w, h, d] = SIZE[type], y = TAPE[type][0]; let F = [-w / 2, w / 2, -d / 2, d / 2];
  const q = propParts(g.userData.type)?.get('body');
  if (q) { const m = new THREE.Mesh(q.lods[0], new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), R = new THREE.Raycaster(), hit = (o, v) => { R.set(new THREE.Vector3(...o).sub(q.pivot), new THREE.Vector3(...v)); R.far = 1; return R.intersectObject(m, false)[0]?.distance; }, mid = (L) => { L = L.filter((v) => v != null).sort((a, b) => a - b); return L.length ? L[L.length >> 1] : null; }, K = [-0.4, -0.3, -0.2, -0.1, 0.02, 0.1, 0.2, 0.3, 0.4];
    const zf = mid(K.map((k) => hit([k * w, y, 1], [0, 0, -1]))), zb = mid(K.map((k) => hit([k * w, y, -1], [0, 0, 1]))), xf = mid(K.map((k) => hit([1.2, y, k * d], [-1, 0, 0]))), xb = mid(K.map((k) => hit([-1.2, y, k * d], [1, 0, 0]))); F = [xb == null ? F[0] : xb - 1.2, xf == null ? F[1] : 1.2 - xf, zb == null ? F[2] : zb - 1, zf == null ? F[3] : 1 - zf]; }
  // how high the closed top lies in the middle of it (lid included)
  { let top = h; if (q) { const M = [...propParts(g.userData.type).values()].map((p) => { const m = new THREE.Mesh(p.lods[0], new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.position.copy(p.pivot); m.updateMatrixWorld(); return m; }), R = new THREE.Raycaster(), Y = [];
    for (const [a, b] of [[0, 0.3], [0, -0.3], [0.3, 0.02], [-0.3, 0.02], [0.15, 0.02], [-0.15, 0.02], [0, 0.15], [0, -0.15]]) { R.set(new THREE.Vector3(a * w, 3, b * d), new THREE.Vector3(0, -1, 0)); const k = R.intersectObjects(M, false)[0]; if (k) Y.push(k.point.y); } if (Y.length) { Y.sort((a, b) => a - b); top = Y[Y.length * 3 >> 2]; } } F.push(top); }
  tapeFit.set(key, F); return F;
}

/** Where a hung jacket is searched: the middle of its chest. */
const hungPos = (l) => new THREE.Vector3(l.x + Math.sin(l.rot) * 0.16, l.y + l.hang - 0.42, l.z + Math.cos(l.rot) * 0.16);

export class LootContainers {
  constructor(scene, phys, world) {
    this.list = []; this.phys = phys; this.world = world;
    const group = this.group = new THREE.Group(); scene.add(group);
    const batch = this.batch = new PropBatch(world.quality); batch.suffix = LOOT_LOOK[world.mapId] || '';
    for (const l0 of world.loot) {
      const l = placeLoot(world.mapId, l0);   // facing / clipping corrections (src/maps/loot-fix.js)
      const g = l.hang ? hungModel(batch) : model(lookOf(l), batch);
      g.position.set(l.x, l.y, l.z); g.rotation.y = l.rot; if (l.hang) { g.position.y += l.hang; g.userData.lift = l.hang; } else seat(world, g, l.y, l.type, l.fitted);
      group.add(g); batchParts(batch, g);
      const [w, h, d] = SIZE[lookOf(l)];
      const c = Math.abs(Math.cos(l.rot)), s = Math.abs(Math.sin(l.rot));
      const hx = (w * c + d * s) / 2, hz = (w * s + d * c) / 2;
      if (h > 0.25) g.userData.box = phys.addBox(l.x - hx, l.y, l.z - hz, l.x + hx, l.y + h, l.z + hz, l.type === 'crate' || l.type === 'jacket' ? 'wood' : 'metal', { noNav: h < 0.4 });
      this.list.push({
        kind: 'container', type: l.type, table: l.table, title: titleOf(l), pos: l.hang ? hungPos(l) : new THREE.Vector3(l.x, l.y + h * 0.6, l.z), hang: l.hang || 0,
        grid: null, revealed: null, searchTime: l.type === 'safe' ? 1.6 : 1, model: g,
      });
    }
    batch.build(group, Math.ceil(world.loot.length * 1.5));   // spare instances for addExtras()
    // coats are single meshes of 7,800 triangles without coarser levels: far ones cast no shadow (a dozen of them were a third of everything drawn into the shadow map)
    batch.each = (cam) => { /* crates of an event (airdrop, convoy, boss case) have no model of their own */ for (const c of this.list) { const o = c.model?.userData.cloth; if (o) { const p = c.model.position; o.castShadow = (p.x - cam.x) ** 2 + (p.y - cam.y) ** 2 + (p.z - cam.z) ** 2 < 324; } } };
    world.propBatches?.push(batch); this.tapes();
  }

  reset() { for (const c of this.list) { c.grid = null; c.revealed = null; c.preview = null; c.opened = false; setOpened(c.model, false, true); this.seal(c, true); } }

  /** 機密 / 極秘: extra low containers on clear floor next to the map's own spots (buildings untouched, no collision). */
  addExtras(phys, share, rnd = Math.random) {
    this.clearExtras();
    const base = this.list.filter((c) => !c.extra);
    const want = Math.round(base.length * share);
    const TYPES = [['jacket', 3], ['toolbox', 2], ['medcase', 1.5], ['weaponbox', 1]];
    const tot = TYPES.reduce((s, t) => s + t[1], 0);
    const pickType = () => { let r = rnd() * tot; for (const t of TYPES) if ((r -= t[1]) < 0) return t[0]; return 'jacket'; };
    const taken = this.list.map((c) => c.pos);
    let tries = 0;
    while (this.list.length - base.length < want && tries++ < want * 25) {
      const src = base[Math.floor(rnd() * base.length)];
      const y = src.model.position.y - (src.model.userData.lift || 0);
      const a = rnd() * Math.PI * 2, d = 0.9 + rnd() * 1.6;
      const x = src.model.position.x + Math.cos(a) * d, z = src.model.position.z + Math.sin(a) * d;
      if (!phys.free(x, z, 0.5, y + 0.05, y + 1.7)) continue;   // nothing in the way (walls, shelves, props)
      if (Math.abs(phys.groundAt(x, z, 0.3, y + 0.3) - y) > 0.12) continue;   // same floor under it (no ledges / holes)
      if (taken.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 1.1 * 1.1 && Math.abs(p.y - y) < 1.5)) continue;
      let type = pickType(), s = null; if (type === 'jacket') { s = wallSpot(this.world, x, y, z, this.world.hangSolid || [], taken.map((p) => [p.x, y, p.z]), 4); if (!s) type = 'toolbox'; }
      const rot = s ? s.rot : openSide(phys, x, y, z, rnd() * Math.PI * 2), g = s ? hungModel(this.batch) : model(type, this.batch);
      if (s) { g.position.set(s.x, s.y + PEG, s.z); g.userData.lift = PEG; } else g.position.set(x, y, z); g.rotation.y = rot; if (!s) seat(this.world, g, y, type);
      this.group.add(g); batchParts(this.batch, g);
      const h = SIZE[type][1];
      const c = { kind: 'container', type, table: type, title: LOOT_TABLES[type].name, pos: s ? hungPos({ ...s, hang: PEG }) : new THREE.Vector3(x, y + h * 0.6, z), hang: s ? PEG : 0,
        grid: null, revealed: null, searchTime: 1, model: g, extra: true };
      this.list.push(c); taken.push(c.pos);
    }
    this.tapes(); return this.list.length - base.length;
  }

  /** The inspection tape and card on every container (two instanced meshes, made anew when containers are added or cleared). What crosses a lid, a door or a drawer is cut when it is opened. */
  tapes() {
    for (const m of [this.tape, this.tags]) if (m) { this.group.remove(m); m.dispose(); } this.tape = this.tags = null; if (!TAPED.test(this.world.mapId)) return;
    const L = [], C = [], o = new THREE.Object3D(), E = 0.004;
    for (const c of this.list) {
      const T = TAPE[c.type]; c.cut = null; if (!T) continue; c.model.updateMatrixWorld(true); const [x0, x1, z0, z1, top] = tapeFaces(c.model, c.type), [y, h, part] = T, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const put = (l, x, yy, z, sx, sy, sz, ry = 0, rz = 0) => { o.position.set(x, yy, z); o.rotation.set(0, ry, rz); o.scale.set(sx, sy, sz); o.updateMatrix(); l.push(new THREE.Matrix4().multiplyMatrices(c.model.matrixWorld, o.matrix)); };
      const from = L.length;
      if (part) put(L, cx, y, z1, w * part, h, E * 2);
      else {
        put(L, cx, top + 0.002 - 0.5 * E, cz, w * 0.96, E, h); put(L, cx, top + 0.003 - 0.5 * E, cz, d * 0.96, E, h, Math.PI / 2);      // crosswise over the lid
        c.cut = [from, L.length];
        put(L, cx, y, z1, w + E * 2, h, E * 2); put(L, cx, y, z0, w + E * 2, h, E * 2); put(L, x0, y, cz, d, h, E * 2, Math.PI / 2); put(L, x1, y, cz, d, h, E * 2, Math.PI / 2);
      }
      if (part) c.cut = [from, L.length];
      if (c.type !== NOTAG) { const s = Math.min(0.15, h * 2.1), k = this.world.hash?.(c.pos.x, c.pos.z, 3) ?? 0.5; put(C, cx + w * (0.12 + 0.12 * k), y - s * 0.22, z1 + E * 1.6, s, s * 0.69, 0.002, 0, (k - 0.5) * 0.24); }
    }
    if (!L.length) return; const make = (l, m, n) => { const im = new THREE.InstancedMesh(BOX, m, l.length); l.forEach((q, i) => im.setMatrixAt(i, q)); im.receiveShadow = true; im.frustumCulled = false; im.name = n; this.group.add(im); return im; };
    this.tape = make(L, tapeMat(), 'loot-tape'); if (C.length) this.tags = make(C, tagMat(), 'loot-tag'); this.tapeAt = L; for (const c of this.list) if (c.opened) this.seal(c, false);
  }

  /** Cuts the tape over a lid or a door that is opened (on = false), or puts it back. */
  seal(c, on) { if (!this.tape || !c.cut) return; const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = c.cut[0]; i < c.cut[1]; i++) this.tape.setMatrixAt(i, on ? this.tapeAt[i] : z); this.tape.instanceMatrix.needsUpdate = true; }

  clearExtras() {
    for (const c of this.list) if (c.extra) { c.model.traverse((o) => { if (o.userData.item) this.batch.remove(o.userData.item); }); this.group.remove(c.model); }   // geometry / materials are shared (BOX, mats())
    this.list = this.list.filter((c) => !c.extra); this.tapes();
  }

  /** 中身を決める（蓋は開けない）。 */
  roll(c) {
    if (!c.grid) {
      const name = c.table || c.type, key = roomKeyOf(this.world.lockedRooms, c.pos), tier = Math.max(0, RAID_TIER_ORDER.indexOf(raidTier())), room = ROOM[key] && roomKOf(key, tier);   // 鍵の部屋は鍵と難度ごとに中身を合わせる
      c.grid = generateLoot((room?.[0] && DOWNGRADE[name]) || name, Math.random, 0, room?.[1] ?? 1);
      if (c.type === 'jacket') pocketKey(c.grid); roomBonus(c.grid, roomBonusOf(key, tier)); c.revealed = new Set();
    }
    return c;
  }

  /**
   * 偵察情報（src/sinks.js）の下読み: 中身は先に決まるが、隠し刃の「出た」は開けるまで記録しない。
   * 下読みの間は Math.random を rnd に差し替える（品の番号にも使うので、引数では足りない）。ゲーム側の乱数の並びは動かない。鍵の部屋の箱は渡さない。
   */
  preview(c, rnd) {
    if (c.grid) return c;
    const game = Math.random; Math.random = rnd;
    try { keepMeleeSeen(() => this.roll(c)); c.preview = c.table || c.type; } finally { Math.random = game; }
    return c;
  }

  prepare(c) {
    this.roll(c);
    if (c.preview) { claimPreview(c.grid, c.preview); c.preview = null; }
    if (!c.opened) { c.opened = true; this.seal(c, false); setOpened(c.model, true, false, this.phys); }   // lid up / door open / drawers out once searched
    return c;
  }
}
