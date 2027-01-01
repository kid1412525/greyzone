// MASTER CUSTOM の判定・一式ボーナス・反動10%（本物の mods.js と player.js）。test.mjs が呼ぶ。
import { ITEMS, run, seed, mods } from './rig.mjs';
const MC = await import('../../src/master-custom.js');
const { MASTER_PARTS, MASTER_FORGE } = await import('../../src/master-parts.js');
const { PART_FILES, TWO_PARTS } = await import('../../src/gun-files.js');
const { heldModel } = await import('../../src/master-flag.js');
const { ECON_TABLE } = await import('../../src/econ-table.js');
const { FORGE, RELICS } = await import('../../src/boss-forge.js');
const { isSignature, modFits, wstats, signatureSet, masterState } = mods;

export default function (ok) {
  const ids = Object.keys(MC.MASTER);
  ok('MASTER: 公開前は伏せている', MC.MASTER_LIVE === false && !MC.isMasterLive());
  ok('MASTER: 新しい部品はゲームの品一覧に入っていない', Object.keys(MASTER_PARTS).length === 15 && Object.keys(MASTER_PARTS).every((k) => !ITEMS[k]));
  const P15 = Object.entries(MASTER_PARTS);
  ok('MASTER: 15点とも専用のモデル（手元用と軽い版）があり、公開前は先読みしない', P15.every(([, m]) => PART_FILES.includes(m.mesh) && TWO_PARTS.has(m.mesh) && heldModel(m.mesh)) && !heldModel('x_m7_grip'), P15.filter(([, m]) => !TWO_PARTS.has(m.mesh)).map(([k]) => k).join(' '));
  ok('MASTER: 15点とも値段の表に行があり、店に並ばない', P15.every(([k]) => ECON_TABLE[k] && ECON_TABLE[k][1] === null && ECON_TABLE[k][2] === 41800 && ECON_TABLE[k][3] === 5));
  ok('MASTER: 公開前は討伐工房に出ない', !FORGE.some((r) => MASTER_PARTS[r.part]));
  const sum = (gun) => { const R = MASTER_FORGE.filter((r) => MASTER_PARTS[r.part].only[0] === gun), N = {}; for (const r of R) for (const [k, n] of r.need) N[k] = (N[k] || 0) + n; return { n: R.length, cost: R.reduce((a, r) => a + r.cost, 0), N }; };
  const SRC = { w_rasetsu: ['w_kongo', 'l_kongo'], w_hakko: ['w_hisame', 'l_optic'], w_yoiyami: ['w_oboro', 'l_cmdkey'] };
  ok('MASTER: 製作は1丁分で討伐章6・90万・元の銃1・遺品5', Object.entries(SRC).every(([g, [w, l]]) => { const s = sum(g); return s.n === 5 && s.cost === 900000 && s.N.l_bossmedal === 6 && s.N[w] === 1 && s.N[l] === 3 && s.N.relic === 2 && RELICS.includes(l) && ITEMS[w]; }));
  Object.assign(ITEMS, MASTER_PARTS);   // ここから先の試験だけで使う
  const gun = (id, extra = {}, skip = 0) => ({ id, uid: 1, mods: { ...Object.fromEntries(Object.entries(MC.MASTER[id].need).slice(skip).map(([s, p]) => [s, { id: p }])), ...extra } });
  const all = ids.flatMap((id) => Object.entries(MC.MASTER[id].need).map(([slot, p]) => [id, slot, p]));
  ok('MASTER: 必須部品は全部その銃の専用品で、部位が合う', all.every(([id, slot, p]) => isSignature(ITEMS[p]) && ITEMS[p].slot === slot && ITEMS[p].only.includes(id) && modFits(id, p)));
  ok('MASTER: 必須は5点（紅蜂は4点）、照準器は含まない', ids.length === 6 && ids.every((id) => { const s = Object.keys(MC.MASTER[id].need); return s.length === (id === 'w_kb' ? 4 : 5) && !s.includes('sight'); }));

  // 公開前: 今の遊びと同じ
  const m7 = wstats(gun('w_m7'));
  ok('公開前: M7 の一式は威力の加点が残り、完成扱いにならない', !m7.master && signatureSet(gun('w_m7')).steps[1].dmgMul === 1.1 && m7.pierce > 0);
  ok('公開前: 新しい3丁に一式は出ない', ['w_rasetsu', 'w_hakko', 'w_yoiyami'].every((id) => signatureSet(gun(id)) === null));

  MC.setMasterLiveForTest(true);
  for (const id of ids) {
    const sights = [null, ...Object.keys(ITEMS).filter((k) => ITEMS[k].type === 'mod' && ITEMS[k].slot === 'sight' && modFits(id, k))];
    const full = sights.every((s) => { const w = gun(id, s ? { sight: { id: s } } : {}), d = wstats(w); return masterState(w).done && d.master && Math.abs(d.recoilV / ITEMS[id].recoil - 0.1) < 1e-9 && d.recoilH === d.recoilV; });
    const short = wstats(gun(id, {}, 1));
    const zero = masterState({ id, mods: {} }), w = gun(id), slot = Object.keys(MC.MASTER[id].need)[0], part = w.mods[slot];
    w.mods[slot] = null; const off = wstats(w).master; w.mods[slot] = part;
    const back = wstats(JSON.parse(JSON.stringify(w))).master;
    ok(`MASTER ${id}: 照準器 ${sights.length} 通りで完成、欠けると解除、付け直すと戻る`, full && !short.master && !zero.done && zero.n === 0 && !off && back);
    const T = signatureSet(gun(id));
    ok(`MASTER ${id}: 貫通の段が付き、一式に威力が無い`, T.steps.every((s) => s.on && !s.dmgMul) && wstats(gun(id)).pierce > (short.pierce || 0) - 1e-9);
  }
  ok('MASTER: 違う銃の部品・表に無い銃では発動しない', !masterState({ id: 'w_mrad', mods: gun('w_m7').mods }).done && !masterState({ id: 'w_mk20', mods: {} }).has && !masterState({ id: 'w_mk20', mods: {} }).done);

  // 本物の player.js: 同じ乱数で、未カスタムの 10%（伏せ・しゃがみでも二脚を重ねない）
  for (const id of ids) {
    const shoot = (parts, o) => { seed(9); const a = run({ id, shots: 5, tail: 0.1, seed: 9, ...o, mods: parts }); return a.log; };
    let worst = 0;
    for (const o of [{}, { crouch: true }, { prone: true }]) {
      const a = shoot({}, o), b = shoot(gun(id).mods, o);
      b.forEach((s, i) => { for (const k of ['p', 'y']) if (Math.abs(a[i][k]) > 1e-12) worst = Math.max(worst, Math.abs(s[k] / a[i][k] - 0.1)); });
    }
    ok(`MASTER ${id}: 実際の跳ねが縦・横とも全発 10%`, worst < 0.001, `ずれ ${worst.toExponential(1)}`);
  }
  MC.setMasterLiveForTest(false);

  // 専用品は、同じ部位の普通の部品にどの項目でも負けない（tools/signature-check.mjs と同じ比べ方）
  const v = (m) => [-(m.recoil || 1) * (m.recoilV || 1), -(m.recoil || 1) * (m.recoilH || 1), -(m.spread || 1), (m.stability || 0) + (1 - (m.spread || 1)) * 80, m.ergo || 0, -(m.hip || 1), m.balance || 0,
    m.suppressed ? -(m.noiseMul || 1) : -9, m.magAdd || 0, m.holdAdd || 0, m.dmgMul || 1, m.rangeMul || 1, m.velMul || 1];
  const lose = [];
  for (const [pid, p] of Object.entries(MASTER_PARTS)) for (const [oid, o] of Object.entries(ITEMS)) {
    if (o.type !== 'mod' || o.slot !== p.slot || isSignature(o) || !modFits(p.only[0], oid)) continue;
    const a = v(p), b = v(o), k = a.findIndex((x, i) => b[i] > x + 1e-9 && !(pid === 'br_yoiyami_x' && i === 10));   // 薄月の威力だけは例外（ユーザー決定）
    if (k >= 0) lose.push(`${pid}<${oid}#${k}`);
  }
  const U = MASTER_PARTS.br_yoiyami_x;
  ok('MASTER: 薄月は威力の加点なし、射程+35%・貫通+5%・弾速+10%', U.dmgMul === undefined && U.rangeMul === 1.35 && U.pierce === 0.05 && U.velMul === 1.1);
  ok('MASTER: 新しい部品は普通の部品に負けない', !lose.length, lose.join(' '));
  for (const k of Object.keys(MASTER_PARTS)) delete ITEMS[k];
}
