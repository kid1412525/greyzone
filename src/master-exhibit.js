// MASTER CUSTOM の専用台座: 初回完成した銃を、赤金の段に飾る（品は使わない。記録から作る見本）。
import * as THREE from 'three';
import { isMasterLive, MASTER } from './master-custom.js';
import { makeMaster } from './master-loot.js';
import { MASTER_REWARDS } from './master-record.js';

const AT = [4.6, 5.45];   // 南の壁ぎわ（北の壁は戦利品棚と商人で埋まっている）   // 床の上の位置 (x, z)
export const masterSignature = (p) => (isMasterLive() ? Object.keys(MASTER).filter((id) => p.master?.first?.[id]).join(',') : '');

/** 建てたら歩く時の当たりの箱 [x0, z0, x1, z1] を返す。無ければ null。部屋の dynG に入れるので作り直しで一緒に消える。 */
export function addMasterExhibit(room, p) {
  const ids = masterSignature(p).split(',').filter(Boolean);
  if (!ids.length) return null;
  const keep = (m) => { room.dynMats.push(m); return m; };
  const g = new THREE.Group(); g.position.set(AT[0], 0, AT[1]); g.rotation.y = Math.PI; g.name = 'master-exhibit';
  const add = (w, h, d, mat, y, x = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; };
  const stone = keep(new THREE.MeshStandardMaterial({ color: 0x15100f, roughness: 0.3, metalness: 0.35 }));
  const gold = keep(new THREE.MeshStandardMaterial({ color: 0xc89a3c, roughness: 0.3, metalness: 0.85 }));
  const velvet = keep(new THREE.MeshStandardMaterial({ color: 0x4a0a12, roughness: 1 }));
  const W = 1.5, rows = Math.ceil(ids.length / 2), top = 0.62 + rows * 0.34;
  add(W + 0.12, 0.1, 0.5, stone, 0.05); add(W, 0.42, 0.4, stone, 0.31); add(W + 0.04, 0.035, 0.44, gold, 0.535);
  add(W, top - 0.4, 0.05, velvet, 0.55 + (top - 0.4) / 2, 0, -0.17);
  for (const x of [-W / 2, W / 2]) add(0.04, top - 0.38, 0.08, gold, 0.55 + (top - 0.38) / 2, x, -0.16);
  add(W + 0.08, 0.04, 0.09, gold, top + 0.17, 0, -0.16);
  ids.forEach((id, i) => {
    const row = Math.floor(i / 2), alone = i === ids.length - 1 && !(i % 2), x = alone ? 0 : (i % 2 ? 0.36 : -0.36), y = 0.74 + row * 0.34;
    add(0.5, 0.012, 0.1, gold, y - 0.11, x, -0.1);
    const it = makeMaster(id) || { id, mods: {} };   // 部品がまだ無い銃は素の形
    it.skin = MASTER_REWARDS[id].skin;
    room.showWeapon(g, it, x, y, -0.07, 0.62);
  });
  const lamp = new THREE.PointLight(0xffc46a, 1.6, 2.6, 2); lamp.position.set(0, top + 0.1, 0.45); g.add(lamp);
  room.dynG.add(g);
  return [AT[0] - W / 2 - 0.06, AT[1] - 0.25, AT[0] + W / 2 + 0.06, AT[1] + 0.25];
}
