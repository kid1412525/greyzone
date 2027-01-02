// GREYZONE — 外観の買い物（撃破数カウンター・撃破演出・ネームプレート）の品ぞろえと出撃中の表示。見た目だけで、性能は変わらない。
// このファイルは何も import しない（main.js / hud.js から読んでもアイテムの登録順が変わらないように）。支払いは cosme-shop.js。
// 状態: profile.econ.cosme = { own: [ID], fx: ID|null, plate: ID|null, kills: { 武器ID: 数 } }
export const COUNTER_PRICE = 1500000;   // 1丁ぶん（同じ型の銃すべてに付く）
export const counterId = (weaponId) => `kc_${weaponId}`;
export const FX = [
  { id: 'fx_ash', name: '灰の花', price: 3000000, color: '#e8e4da', desc: '倒れた相手から白い灰が花びらのように舞う。' },
  { id: 'fx_blue', name: '蒼炎の輪', price: 5000000, color: '#4aa8ff', desc: '青い火の輪が水平に広がる。' },
  { id: 'fx_gold', name: '金の雨', price: 7000000, color: '#ffc844', desc: '金の火の粉が頭上から降る。' },
  { id: 'fx_wing', name: '緋の翼', price: 10000000, color: '#ff3a2c', desc: '緋色の火が翼のように開き、画面に紋章が灯る。' },
];
export const PLATES = [
  { id: 'np_iron', name: '鉄の銘', price: 1000000, bg: 'linear-gradient(100deg,#2a2d31,#4a4f56 55%,#23262a)', edge: '#9aa0a8' },
  { id: 'np_indigo', name: '藍染の銘', price: 2000000, bg: 'linear-gradient(100deg,#0d1a3a,#234a86 55%,#0c1530)', edge: '#8fb4e8' },
  { id: 'np_crimson', name: '緋縅の銘', price: 3500000, bg: 'repeating-linear-gradient(135deg,rgba(0,0,0,.28) 0 5px,transparent 5px 11px),linear-gradient(100deg,#4a0c10,#a01c22 55%,#380a0e)', edge: '#f0a080' },
  { id: 'np_gold', name: '黄金の銘', price: 5000000, bg: 'linear-gradient(100deg,#3a2a08,#b88a24 45%,#f0d684 55%,#6a4a10)', edge: '#ffe9a8' },
];
export const ownedCosme = (p) => p?.econ?.cosme?.own || [];
export const killCount = (p, weaponId) => p?.econ?.cosme?.kills?.[weaponId] || 0;
export const equippedFx = (p) => FX.find((x) => x.id === p?.econ?.cosme?.fx && ownedCosme(p).includes(x.id)) || null;
export const equippedPlate = (p) => PLATES.find((x) => x.id === p?.econ?.cosme?.plate && ownedCosme(p).includes(x.id)) || null;
/** 着ける・外す（null）。持っていない物は着けられない */
export function useCosme(p, key, id) {
  if (!p?.econ || (id && !ownedCosme(p).includes(id))) return false;
  (p.econ.cosme ||= { own: [] })[key] = id || null;
  return true;
}
/** カウンターを持つ銃で倒したら1増やす。増えたら true */
export function countKill(p, weaponId) {
  if (!ownedCosme(p).includes(counterId(weaponId))) return false;
  const c = p.econ.cosme;
  (c.kills ||= {})[weaponId] = (c.kills[weaponId] || 0) + 1;
  return true;
}

// ---- 出撃中の表示
export function showCounter(root, profile, item) {
  const el = root?.querySelector('.h-kc');
  if (!el) return;
  const on = !!item && ownedCosme(profile).includes(counterId(item.id));
  el.className = `h-kc${on ? ' on' : ''}`;
  el.innerHTML = on ? `<em>撃破</em><b>${String(killCount(profile, item.id)).padStart(5, '0')}</b>` : '';
}
export const plateHTML = (plate, title) => `<div class="gz-plate" style="background:${plate.bg};border-color:${plate.edge}"><b>${title || '灰域の生存者'}</b><em>${plate.name}</em></div>`;
export function cosmeRaidStart(game, title) {
  const el = game.hud?.root?.querySelector('.h-plate'), plate = equippedPlate(game.profile);
  if (el) el.innerHTML = plate && !game.storyRun && !game.rangeMode ? plateHTML(plate, title?.jp) : '';
}

// ---- 撃破（音は足さない）
const WING_SVG = '<svg viewBox="0 0 64 40" fill="currentColor"><path d="M32 12l5 9-5 13-5-13zM27 20C18 20 8 14 2 4c3 14 11 24 24 24zM37 20c9 0 19-6 25-16-3 14-11 24-24 24z"/></svg>';
function burst(fx, id, x, y, z) {
  const d = { x: 0, y: 0, z: 0 }, at = { x, y, z };
  const go = (dx, dy, dz, v, o, from = at) => { const l = Math.hypot(dx, dy, dz) || 1; d.x = dx / l; d.y = dy / l; d.z = dz / l; fx.spark(from, d, v, o); };
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), r = Math.random();
    if (id === 'fx_ash') go(c, r * 1.6 - 0.2, s, 0.6 + r, { r: 7, g: 6.6, b: 6, k: 1, life: 1 + r * 0.6, s: 0.09, s1: 0.045, grav: 0.7, stretch: 0.08 });
    else if (id === 'fx_blue') go(c, 0.04, s, 3.2, { r: 0.6, g: 4, b: 12, k: 1.2, life: 0.6, s: 0.05, s1: 0.02, grav: 0 });
    else if (id === 'fx_gold') go(c * 0.4, -0.3, s * 0.4, 0.5 + r, { r: 16, g: 9, b: 0.8, k: 1.3, life: 0.8 + r * 0.5, s: 0.065, s1: 0.03, grav: 3.5 }, { x: x + c * r * 0.7, y: y + 0.9 + r * 0.4, z: z + s * r * 0.7 });
    else { const side = i % 2 ? 1 : -1, t = Math.floor(i / 2) / 35; go(side * (0.4 + t), 1.1 - t * 1.2 + t * t * 0.6, 0, 1.4 + t * 2.2, { r: 13, g: 1.1, b: 0.7, k: 1.3, life: 0.6 + t * 0.3, s: 0.055, s1: 0.02, grav: 1.2 }); go(c * 0.3, 1, s * 0.3, 1 + r * 2, { r: 9, g: 0.8, b: 0.5, k: 1, life: 0.5, s: 0.028 }); }
  }
}
/** main.js onBotKilled（プレイヤーが倒した時）。撃破演出を出したら true */
export function cosmeKill(game, bot) {
  if (game.storyRun || game.rangeMode || game.duel) return false;
  const p = game.profile, P = game.shot || game.player, it = P?.item;
  if (it && game.killSrc !== 'throw' && P.slot !== 'melee' && countKill(p, it.id)) showCounter(game.hud?.root, p, game.player.item);
  const look = equippedFx(p);
  if (!look) return false;
  if (game.effects?.spark) burst(game.effects, look.id, bot.pos.x, (bot.pos.y || 0) + 1.15, bot.pos.z);
  if (look.id === 'fx_wing' && typeof document !== 'undefined') {
    const el = document.createElement('div');
    el.className = 'gz-mc-kill'; el.style.color = look.color; el.innerHTML = WING_SVG;
    el.addEventListener('animationend', () => el.remove());
    document.body.appendChild(el);
  }
  return true;
}
