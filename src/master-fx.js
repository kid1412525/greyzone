// MASTER CUSTOM の専用キルエフェクト: 初回完成した銃で倒すと、赤金の火の粉と王冠（見た目だけ）。
import * as THREE from 'three';
import { isMasterLive } from './master-custom.js';
import { weaponId } from './weapon-stats.js';
import { crownSVG } from './ui/master-ui.js';

export const masterUnlocked = (p, it) => isMasterLive() && !!it && !!p?.master?.first?.[weaponId(it)];

export function masterKill(game, bot) {
  if (game.killSrc === 'throw') return false;   // 投げ物で倒した分は銃の撃破ではない
  const P = game.shot || game.player;            // 撃った時の銃（弾が届く前に持ち替えても、その銃で数える）
  if (P.slot === 'melee' || !masterUnlocked(game.profile, P.item)) return false;
  const fx = game.effects, at = new THREE.Vector3(bot.pos.x, (bot.pos.y || 0) + 1.15, bot.pos.z), d = new THREE.Vector3();
  if (fx?.spark) for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2, up = 0.25 + (i % 6) * 0.16;
    d.set(Math.cos(a), up, Math.sin(a)).normalize();
    fx.spark(at, d, i % 3 ? 2.6 : 4.2, i % 3 ? { g: 5, b: 1.2, k: 1.3, life: 0.55, s: 0.016 } : { g: 0.9, b: 0.7, k: 1.4, life: 0.7, s: 0.02 });
  }
  const el = document.createElement('div');
  el.className = 'gz-mc-kill'; el.innerHTML = crownSVG;
  el.addEventListener('animationend', () => el.remove());
  document.body.appendChild(el);
  return true;
}
