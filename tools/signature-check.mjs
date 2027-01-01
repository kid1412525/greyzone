// node tools/signature-check.mjs — 至宝の専用パーツが、同じスロットの汎用パーツにどの項目でも負けていないかを確かめる。
// Every signature part (mods.js isSignature) is compared, field by field, with every ordinary part that fits the same slot of its gun.
import { ITEMS } from '../src/items.js';
import { modFits, isSignature, wstats, signatureSet, specialText } from '../src/mods.js';
import { partRecoil } from '../src/recoil-data.js';
import { stats5, swayMulOf, adsTimeOf, reloadMulOf, hipCone } from '../src/weapon-stats.js';

const v = (m, id) => ({
  縦反動: -partRecoil(id, m)[0], 横反動: -partRecoil(id, m)[1], 集弾: -(m.spread || 1), 安定性: (m.stability || 0) + (1 - (m.spread || 1)) * 80,
  操作速度: m.ergo || 0, 腰撃ち: -(m.hip || 1), 重心: m.balance || 0, 消音: m.suppressed ? -(m.noiseMul || 1) : -9, 装弾数: m.magAdd || 0, 息止め: m.holdAdd || 0,
  威力: m.dmgMul || 1, 射程: m.rangeMul || 1, 弾速: m.velMul || 1, 最大倍率: m.zoomRange ? m.zoomRange[1] : 0,
});
const sig = Object.entries(ITEMS).filter(([, m]) => m.type === 'mod' && isSignature(m));
let bad = 0;      // 薄月の威力だけは例外（2027-01-02 のユーザー決定）
for (const [id, m] of sig) {
  const gun = m.only[0], S = v(m, id), lose = [];
  for (const [o, g] of Object.entries(ITEMS)) {
    if (g.type !== 'mod' || g.slot !== m.slot || isSignature(g) || !modFits(gun, g)) continue;
    const G = v(g, o);
    for (const k in S) if (G[k] > S[k] + 1e-9 && !(k === '最大倍率') && !(id === 'br_yoiyami_x' && k === '威力')) lose.push(`${k}: ${g.short}`);
  }
  bad += lose.length;
  console.log(`${lose.length ? '×' : '○'} ${m.name}${lose.length ? ' — 負け: ' + lose.join(' / ') : ''}`);
}
for (const gun of [...new Set(sig.map(([, m]) => m.only[0]))]) {
  const w = { id: gun, mods: {} };
  for (const [id, m] of sig) if (m.only[0] === gun) w.mods[m.slot] = { id };
  const a = wstats({ id: gun, mods: {} }), b = wstats(w), A = stats5(a), B = stats5(b), T = signatureSet(w);
  console.log(`\n${ITEMS[gun].name}（専用パーツを全部）`);
  console.log('  ' + Object.keys(A).map((k) => `${k} ${A[k]}→${B[k]}`).join('  '));
  console.log(`  縦反動 ${a.recoilV.toFixed(2)}→${b.recoilV.toFixed(2)}  揺れ ×${swayMulOf(a).toFixed(2)}→×${swayMulOf(b).toFixed(2)}  構え ${Math.round(adsTimeOf(a) * 1000)}→${Math.round(adsTimeOf(b) * 1000)}ms  装填 ×${reloadMulOf(b).toFixed(2)}  腰撃ち ${(hipCone(a) * 1000).toFixed(1)}→${(hipCone(b) * 1000).toFixed(1)}  威力 ×${b.dmgMul.toFixed(2)}  射程 ${Math.round(a.falloff)}→${Math.round(b.falloff)}m  連射 ${a.rpm}→${b.rpm}`);
  if (T) console.log(`  一式「${T.name}」 ${T.n}/${T.max}: ${T.steps.map((s) => `${s.n}点 ${specialText(s, ITEMS[gun].modes.includes('bolt')).join('・')}${s.on ? '（有効）' : ''}`).join(' ／ ')}`);
}
process.exit(bad ? 1 : 0);
