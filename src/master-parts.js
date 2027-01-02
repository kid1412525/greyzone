// MASTER CUSTOM の専用パーツのデータ（羅刹・白虹・宵闇の15点と、追加の4点。討伐工房だけで作る。非売・抽選に出ない）。
// items.js が常に ITEMS に入れる（MASTER_LIVE が false の時は retired にし、効果は mods.js が止める）。モデル: public/models/mods/x_*.glb（tools/guns/parts_mc.py）、値段の行: docs/economy/prices.csv。
const SET = { w_m7: ['rifle', '6.8', '#2a2c26'], w_kb: ['smg', '4.7', '#3a2226'], w_rasetsu: ['shotgun', '12g', '#5a1f1c'], w_hakko: ['dmr', '8.4', '#3a4450'], w_yoiyami: ['smg', '9x19', '#241f33'] };
const MESH = { barrel: 'barrel', grip: 'grip', pgrip: 'pg', stock: 'stock', tactical: 'tac', muzzle: 'supp', mag: 'mag' };      // 部位 → ファイル名 x_<銃>_<これ>.glb
const P = (gun, slot, model, short, name, stats, desc) => {
  const [cls, , color] = SET[gun];
  return { name, short, type: 'mod', slot, only: [gun], fits: [cls], model, mesh: `x_${gun.slice(2)}_${MESH[slot]}`, added: false, w: slot === 'barrel' || slot === 'stock' || slot === 'muzzle' ? 2 : 1, h: 1,
    price: 7000000, rarity: 'legendary', noTrade: true, mcPart: true, color, desc: `${desc}【至宝】`, ...stats };
};
const cal = (gun) => ({ caliber: SET[gun][1] });
// 専用の銃身の共通部分: 同じ銃に付く普通の銃身のどれにも、どの項目でも負けない（専用品の決まり）
// 例外は「薄月」の威力だけ: 2027-01-02 のユーザー決定で威力の加点なし（普通の延長バレルは +6%）。射程+35%・貫通+5%・弾速+10% は検証中の候補値
const BAR = { velMul: 1.1, spread: 0.85, ergo: 9, stability: 8, balance: 5, keepSize: true };

export const MASTER_PARTS = {
  br_rasetsu_x: P('w_rasetsu', 'barrel', 'barrel', '咆哮', '羅刹専用 重銃身「咆哮」', { ...BAR, dmgMul: 1.07, rangeMul: 1.35, pierce: 0.1, recoil: 0.8 }, '威力と射程が伸び、反動も抑える羅刹専用の銃身。'),
  md_rasetsu_grip: P('w_rasetsu', 'grip', 'vgrip', '剛腕', '羅刹専用 フォアグリップ「剛腕」', { recoilV: 0.55, recoilH: 0.62, spread: 0.9, hip: 0.7, stability: 12, ergo: 14, balance: 18 }, '跳ね上がりを力で押さえ込む羅刹専用のグリップ。'),
  md_rasetsu_pg: P('w_rasetsu', 'pgrip', 'pg_thumb', '鬼掌', '羅刹専用 グリップ「鬼掌」', { reloadMul: 0.86, stability: 16, recoilV: 0.82, recoilH: 0.72, hip: 0.68, ergo: 18, balance: 8 }, '装填が速くなる羅刹専用の握り。'),
  md_rasetsu_stock: P('w_rasetsu', 'stock', 'stk_adj', '仁王', '羅刹専用 ストック「仁王」', { recoil: 0.58, stability: 24, holdAdd: 3, hip: 0.62, ergo: 24, balance: 10 }, '仁王立ちのまま撃ち続けられる羅刹専用のストック。'),
  md_rasetsu_tac: P('w_rasetsu', 'tactical', 'combo', '邪眼', '羅刹専用 レーザー＆ライト「邪眼」', { hip: 0.4, laser: true, light: true, stability: 10, ergo: 10, balance: 5 }, '腰だめの散らばりを大きく絞る。光で見つかりやすい。'),

  md_hakko_supp: P('w_hakko', 'muzzle', 'supp', '霜息', '白虹専用 消音器「霜息」', { ...cal('w_hakko'), suppressed: true, noiseMul: 0.4, recoil: 0.58, spread: 0.86, dmgMul: 1.04, velMul: 1.05, ergo: 4, balance: 8 }, '発砲音を消し、反動を大きく減らす白虹専用の消音器。'),
  br_hakko_x: P('w_hakko', 'barrel', 'barrel', '垂氷', '白虹専用 銃身「垂氷」', { ...BAR, dmgMul: 1.05, rangeMul: 1.5, velMul: 1.2, pierce: 0.1, recoil: 0.9 }, '遠くを撃ち抜く白虹専用の銃身。'),
  md_hakko_grip: P('w_hakko', 'grip', 'vgrip', '霜柱', '白虹専用 二脚グリップ「霜柱」', { bipod: true, recoilV: 0.56, recoilH: 0.66, spread: 0.9, stability: 16, hip: 0.7, ergo: 12, balance: 18 }, '二脚を内蔵した白虹専用のグリップ。'),
  md_hakko_pg: P('w_hakko', 'pgrip', 'pg_thumb', '六花', '白虹専用 グリップ「六花」', { reloadMul: 0.9, stability: 16, recoilV: 0.82, recoilH: 0.74, hip: 0.68, ergo: 18, balance: 8 }, '構えと装填が速くなる白虹専用の握り。'),
  md_hakko_stock: P('w_hakko', 'stock', 'stk_heavy', '根雪', '白虹専用 ストック「根雪」', { recoil: 0.58, spread: 0.92, stability: 26, holdAdd: 4, hip: 0.62, ergo: 22, balance: 10 }, '息を長く止められる白虹専用のストック。'),

  md_yoiyami_supp: P('w_yoiyami', 'muzzle', 'supp', '衣擦れ', '宵闇専用 消音器「衣擦れ」', { ...cal('w_yoiyami'), suppressed: true, noiseMul: 0.3, recoil: 0.68, spread: 0.86, ergo: 5, balance: 8 }, '衣擦れほどの音しか残さない宵闇専用の消音器。'),
  br_yoiyami_x: P('w_yoiyami', 'barrel', 'barrel', '薄月', '宵闇専用 銃身「薄月」', { ...BAR, rangeMul: 1.35, pierce: 0.05, recoil: 0.9 }, '射程・貫通・弾速を伸ばす宵闇専用の銃身。'),
  md_yoiyami_grip: P('w_yoiyami', 'grip', 'vgrip', '影踏み', '宵闇専用 フォアグリップ「影踏み」', { recoilV: 0.64, recoilH: 0.7, hip: 0.7, spread: 0.9, stability: 12, ergo: 16, balance: 18 }, '構えが速くなる宵闇専用のグリップ。'),
  md_yoiyami_mag: P('w_yoiyami', 'mag', 'extmag', '夜長', '宵闇専用 60連マガジン「夜長」', { ...cal('w_yoiyami'), magAdd: 20, reloadMul: 0.9, w: 1, h: 2 }, '60発を収める宵闇専用の弾倉。'),
  md_yoiyami_stock: P('w_yoiyami', 'stock', 'stk_fixed', '宵待', '宵闇専用 ストック「宵待」', { recoil: 0.68, stability: 22, holdAdd: 2, hip: 0.64, ergo: 24, balance: 8 }, '反動を受け流す宵闇専用のストック。'),
};

// 完成条件が「サイトとタクティカル以外の全部位」になって足りなくなった4点（2027-01-02）。値段と入手方法は案（確認用/MASTER/追加パーツ仕様.md）。
// 3D は未制作で、mesh を持たず汎用の形を仮に使う。added: 一式の威力の段には数えない。威力の加点はなし
// （紅蜂の銃身だけは、普通の銃身に負けないよう、紅蜂に付く普通の銃身の最大 +7% と同じ値）。
const A = (...a) => { const p = P(...a); delete p.mesh; p.added = true; return p; };
export const ADDED_PARTS = {
  md_m7_mag: A('w_m7', 'mag', 'extmag', '湧泉', 'M7専用 50連マガジン「湧泉」', { ...cal('w_m7'), magAdd: 25, reloadMul: 0.9, ergo: 4, balance: 4, w: 1, h: 2 }, '尽きない泉のように弾を送る、M7専用の大容量弾倉。'),
  br_kb_x: A('w_kb', 'barrel', 'barrel_match', '毒腺', '紅蜂専用 銃身「毒腺」', { ...BAR, dmgMul: 1.07, rangeMul: 1.3, recoil: 0.9 }, '針に毒を送るように弾を加速させる、紅蜂専用の銃身。'),
  md_kb_grip: A('w_kb', 'grip', 'vgrip', '大顎', '紅蜂専用 フォアグリップ「大顎」', { recoilV: 0.62, recoilH: 0.7, hip: 0.7, spread: 0.9, stability: 12, ergo: 14, balance: 18 }, '獲物をくわえて離さない顎のような、紅蜂専用のグリップ。'),
  md_yoiyami_pg: A('w_yoiyami', 'pgrip', 'pg_thumb', '忍び手', '宵闇専用 グリップ「忍び手」', { reloadMul: 0.9, stability: 16, recoilV: 0.82, recoilH: 0.76, hip: 0.68, ergo: 18, balance: 8 }, '音を立てずに握れる、宵闇専用の握り。'),
};
Object.assign(MASTER_PARTS, ADDED_PARTS);

// 討伐工房の製作。1丁分で討伐章6・製作費90万・元のボス銃1・遺品5（自分の3と、どれでもよい2）。銃身がいちばん重い。
const SRC = { w_rasetsu: ['w_kongo', 'l_kongo'], w_hakko: ['w_hisame', 'l_optic'], w_yoiyami: ['w_oboro', 'l_cmdkey'] };
const OWN_RELIC = new Set(['md_rasetsu_grip', 'md_rasetsu_stock', 'md_hakko_supp', 'md_hakko_stock', 'md_yoiyami_supp', 'md_yoiyami_mag']);      // 看板の2点はその銃の遺品、ほかの2点はどの遺品でもよい
export const MASTER_FORGE = Object.entries(MASTER_PARTS).filter(([, m]) => !m.added).map(([part, m]) => {
  const [gun, relic] = SRC[m.only[0]], id = 'f_' + part.replace(/^(md|br)_/, '');
  return m.slot === 'barrel' ? { id, part, cost: 300000, need: [[gun, 1], [relic, 1], ['l_bossmedal', 2]] }
    : { id, part, cost: 150000, need: [[OWN_RELIC.has(part) ? relic : 'relic', 1], ['l_bossmedal', 1]] };
});
// 追加の4点（案）: 銃身は30万・遺品（どれでも）1・討伐章2、ほかは15万・遺品1・討伐章1
for (const [part, m] of Object.entries(ADDED_PARTS)) {
  const big = m.slot === 'barrel';
  MASTER_FORGE.push({ id: 'f_' + part.replace(/^(md|br)_/, ''), part, cost: big ? 300000 : 150000, need: [['relic', 1], ['l_bossmedal', big ? 2 : 1]] });
}
/** 非売の専用品の製作費（完成品の保険の基準額にも使う） */
export const CRAFT_COST = { md_kb_mag: 150000, ...Object.fromEntries(MASTER_FORGE.map((r) => [r.part, r.cost])) };
