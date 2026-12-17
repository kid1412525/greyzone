// Lootable container props placed from world.loot entries.
import * as THREE from 'three';
import { LOOT_TABLES } from './items.js';
import { generateLoot } from './inventory.js';
import { canvasTexture } from './utils.js';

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
    c.fillStyle = '#b02a2a'; c.fillRect(w * 0.4, h * 0.2, w * 0.2, h * 0.6); c.fillRect(w * 0.2, h * 0.4, w * 0.6, h * 0.2);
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
  jacket: [0.7, 0.18, 0.5], safe: [0.7, 0.8, 0.65], computer: [0.22, 0.48, 0.5], filing: [0.55, 1.3, 0.6], military: [1.1, 0.55, 0.6],
};

function model(type) {
  const m = mats(), g = new THREE.Group();
  const [w, h, d] = SIZE[type];
  switch (type) {
    case 'crate': bx(g, m.wood, w, h, d); break;
    case 'toolbox': bx(g, m.red, w, h * 0.8, d); bx(g, m.steel, w * 0.5, 0.05, 0.04, 0, h * 0.8, 0); break;
    case 'medcase': bx(g, m.med, w, h, d); bx(g, m.grey, w * 0.3, 0.04, 0.05, 0, h, 0); break;
    case 'weaponbox': bx(g, m.olive, w, h, d); bx(g, m.steel, 0.08, 0.06, 0.04, -w * 0.3, h * 0.6, d / 2); bx(g, m.steel, 0.08, 0.06, 0.04, w * 0.3, h * 0.6, d / 2); break;
    case 'jacket': {
      const j = bx(g, m.cloth, w, h, d); j.rotation.y = 0.3;
      const s = bx(g, m.cloth, 0.6, 0.12, 0.18, 0.1, 0.05, 0.25); s.rotation.y = -0.6; break;
    }
    case 'safe': bx(g, m.steel, w, h, d); bx(g, m.gold, 0.12, 0.12, 0.04, 0.15, h * 0.5, d / 2); bx(g, m.grey, 0.04, 0.2, 0.04, -0.2, h * 0.4, d / 2); break;
    case 'computer': bx(g, m.pc, w, h, d); bx(g, m.led, 0.02, 0.02, 0.01, 0.05, h * 0.85, d / 2 + 0.001); break;
    case 'filing': bx(g, m.grey, w, h, d); for (let i = 0; i < 4; i++) bx(g, m.steel, 0.2, 0.03, 0.02, 0, 0.18 + i * 0.3, d / 2); break;
    case 'military': bx(g, m.mil, w, h, d); bx(g, m.olive, w + 0.04, 0.06, d + 0.04, 0, h - 0.06, 0); break;
  }
  return g;
}

export class LootContainers {
  constructor(scene, phys, world) {
    this.list = [];
    const group = this.group = new THREE.Group(); scene.add(group);
    for (const l of world.loot) {
      const g = model(l.type);
      g.position.set(l.x, l.y, l.z); g.rotation.y = l.rot;
      group.add(g);
      const [w, h, d] = SIZE[l.type];
      const c = Math.abs(Math.cos(l.rot)), s = Math.abs(Math.sin(l.rot));
      const hx = (w * c + d * s) / 2, hz = (w * s + d * c) / 2;
      if (h > 0.25) phys.addBox(l.x - hx, l.y, l.z - hz, l.x + hx, l.y + h, l.z + hz, l.type === 'crate' || l.type === 'jacket' ? 'wood' : 'metal', { noNav: h < 0.4 });
      this.list.push({
        kind: 'container', type: l.type, table: l.table, title: LOOT_TABLES[l.table || l.type].name, pos: new THREE.Vector3(l.x, l.y + h * 0.6, l.z),
        grid: null, revealed: null, searchTime: l.type === 'safe' ? 1.6 : 1,
      });
    }
  }

  reset() { for (const c of this.list) { c.grid = null; c.revealed = null; } }

  prepare(c) {
    if (!c.grid) { c.grid = generateLoot(c.table || c.type); c.revealed = new Set(); }
    return c;
  }
}
