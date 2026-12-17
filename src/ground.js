// ============================================================
// GREYZONE — items dropped on the ground (地面に捨てる).
// Dropped items land in a small pile at the operator's feet; piles within 1.2 m merge.
// A pile is an ordinary loot target ({ kind:'ground', grid, pos }) so F / the inventory
// loot panel work on it like any container. Empty piles disappear; all piles end with the raid.
// ============================================================
import * as THREE from 'three';
import { Grid } from './inventory.js';

const MERGE_R = 1.2;
let _geo = null, _mat = null, _mat2 = null;

function pileMesh() {
  _geo ||= new THREE.BoxGeometry(0.42, 0.16, 0.3);
  _mat ||= new THREE.MeshStandardMaterial({ color: 0x4a4a3c, roughness: 0.95 });
  _mat2 ||= new THREE.MeshStandardMaterial({ color: 0x2f3430, roughness: 0.9 });
  const g = new THREE.Group();
  const a = new THREE.Mesh(_geo, _mat); a.position.y = 0.08; a.rotation.y = Math.random() * Math.PI;
  const b = new THREE.Mesh(_geo, _mat2); b.scale.set(0.6, 0.8, 0.7); b.position.set(0.12, 0.2, 0.04); b.rotation.y = Math.random() * Math.PI;
  for (const m of [a, b]) { m.castShadow = true; m.receiveShadow = true; }
  g.add(a, b);
  return g;
}

export class Ground {
  constructor(game) { this.game = game; this.piles = []; }

  /** Drop `it` (already detached from the inventory) at the operator's feet. Returns the pile. */
  drop(it) {
    const g = this.game, P = g.player;
    const x = P.pos.x - Math.sin(P.yaw) * 0.55, z = P.pos.z - Math.cos(P.yaw) * 0.55, y = P.pos.y;
    let pile = this.piles.find((q) => Math.hypot(q.pos.x - x, q.pos.z - z) < MERGE_R && Math.abs(q.pos.y - y) < 1);
    if (!pile) {
      pile = { kind: 'ground', name: '地面', title: '地面', grid: new Grid(6, 4), pos: new THREE.Vector3(x, y, z), revealed: new Set(), ground: true };
      pile.mesh = pileMesh(); pile.mesh.position.copy(pile.pos);
      g.scene.add(pile.mesh);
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
      if (!q.grid.items.length && q !== open) { q.mesh?.removeFromParent(); this.piles.splice(i, 1); }
    }
  }

  clear() {
    for (const q of this.piles) q.mesh?.removeFromParent();
    this.piles = [];
  }
}
