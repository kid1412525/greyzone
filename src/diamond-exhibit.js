// 拠点の専用展示: 一度でもダイヤを持ち帰ると、戦利品棚の前に台座が立つ（品は使わない。記録から出す）。
import * as THREE from 'three';
import { brilliantGeometry } from './diamond-model.js';
import { diamondStats } from './diamond.js';

const AT = [5.5, -4.9];   // 床の上の位置 (x, z)。戦利品棚の近接の板とボスの箱のすき間（商人の立ち位置と重ねない）
export const diamondSignature = (p) => { const s = diamondStats(p); return s.brought ? `dia${s.out}:${s.saved}:${s.found}` : ''; };

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 建てたら歩く時の当たりの箱 [x0, z0, x1, z1] を返す。無ければ null。部屋の dynG に入れるので作り直しで一緒に消える。 */
export function addDiamondExhibit(room, p) {
  const s = diamondStats(p);
  if (!s.brought) return null;
  const keep = (m) => { room.dynMats.push(m); return m; };
  const tex = (t) => { room.dynTexs.push(t); return t; };
  const g = new THREE.Group(); g.position.set(AT[0], 0, AT[1]); g.name = 'diamond-exhibit';
  const add = (geo, mat, y, x = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  const stone = keep(new THREE.MeshStandardMaterial({ color: 0x15151a, roughness: 0.28, metalness: 0.35 }));
  const gold = keep(new THREE.MeshStandardMaterial({ color: 0xc89a3c, roughness: 0.3, metalness: 0.85 }));
  const velvet = keep(new THREE.MeshStandardMaterial({ color: 0x4a0a12, roughness: 1 }));
  add(new THREE.BoxGeometry(0.62, 0.08, 0.62), stone, 0.04);
  add(new THREE.BoxGeometry(0.46, 0.86, 0.46), stone, 0.51);
  add(new THREE.BoxGeometry(0.54, 0.04, 0.54), gold, 0.96);
  add(new THREE.BoxGeometry(0.44, 0.05, 0.44), velvet, 1.005);
  add(new THREE.CylinderGeometry(0.018, 0.05, 0.08, 8), gold, 1.07);
  // 自分の映り込みを持つ（部屋の環境光は弱いので、面がきらめかない）
  const env = tex(canvasTexture(256, 128, (c, w, h) => {
    c.fillStyle = '#1a0a0c'; c.fillRect(0, 0, w, h);
    for (const [x, y, rw, rh, a] of [[20, 12, 34, 40, 1], [92, 4, 60, 16, 0.9], [170, 30, 12, 60, 1], [212, 18, 30, 24, 0.7], [60, 76, 40, 10, 0.5], [134, 88, 26, 20, 0.6]]) { c.fillStyle = `rgba(255,238,225,${a})`; c.fillRect(x, y, rw, rh); }
  }));
  env.mapping = THREE.EquirectangularReflectionMapping;
  const ruby = keep(new THREE.MeshStandardMaterial({ color: 0xff2438, emissive: 0x4a0208, roughness: 0.04, metalness: 0.9, envMap: env, envMapIntensity: 2.6, flatShading: true }));
  const gem = add(brilliantGeometry(THREE, 0.14), ruby, 1.23);
  const glass = keep(new THREE.MeshStandardMaterial({ color: 0xd6ecf2, roughness: 0.03, transparent: true, opacity: 0.09, depthWrite: false }));
  add(new THREE.BoxGeometry(0.44, 0.44, 0.44), glass, 1.25);
  add(new THREE.BoxGeometry(0.46, 0.012, 0.46), gold, 1.475);
  const glow = tex(canvasTexture(64, 64, (c) => { const r = c.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,70,90,.75)'); r.addColorStop(1, 'rgba(255,40,60,0)'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); }));
  const halo = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: glow, blending: THREE.AdditiveBlending, depthWrite: false })));
  halo.position.set(0, 1.23, 0); halo.scale.set(0.62, 0.62, 1); g.add(halo);
  const first = p.econ?.dia?.first?.out;
  const plate = tex(canvasTexture(384, 192, (c, w, h) => {
    c.fillStyle = '#1a1410'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#c89a3c'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12);
    c.textAlign = 'center'; c.fillStyle = '#f0d890'; c.font = '700 40px "Hiragino Sans", sans-serif'; c.fillText('紅涙', w / 2, 64);
    c.font = '22px "Hiragino Sans", sans-serif'; c.fillStyle = '#e8dcc4';
    c.fillText(`持ち帰り ${Math.max(s.out, p.stats?.diamonds || 0)} 回 · 発見 ${s.found} 回`, w / 2, 108);
    c.fillText(first?.at ? `初持ち帰り ${new Date(first.at).toLocaleDateString('ja-JP')}` : 'RED TEAR', w / 2, 148);
  }));
  add(new THREE.PlaneGeometry(0.38, 0.19), keep(new THREE.MeshStandardMaterial({ map: plate, emissive: 0xffffff, emissiveMap: plate, emissiveIntensity: 0.35, roughness: 0.6 })), 0.72, 0, 0.232);
  room.dynG.add(g);
  room.anims.push((t) => { gem.rotation.y = t * 0.5; halo.material.opacity = 0.55 + 0.2 * Math.sin(t * 1.3); });
  return [AT[0] - 0.31, AT[1] - 0.31, AT[0] + 0.31, AT[1] + 0.31];
}
