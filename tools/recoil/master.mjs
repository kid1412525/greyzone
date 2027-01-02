// MASTER CUSTOM の判定・一式ボーナス・反動10%（本物の mods.js と player.js）。test.mjs が呼ぶ。
import { existsSync } from 'node:fs';
import { ITEMS, run, seed, mods } from './rig.mjs';
const MC = await import('../../src/master-custom.js');
const { MASTER_PARTS, MASTER_FORGE } = await import('../../src/master-parts.js');
const { PART_FILES, TWO_PARTS } = await import('../../src/gun-files.js');
const { ECON_TABLE } = await import('../../src/econ-table.js');
const { FORGE, RELICS } = await import('../../src/boss-forge.js');
const { isSignature, modFits, wstats, signatureSet, masterState } = mods;


export default function (ok) {
  const ids = Object.keys(MC.MASTER);
  ok('MASTER: 公開している', MC.MASTER_LIVE === true && MC.isMasterLive());
  ok('MASTER: 専用部品19点（新3丁の15点と追加の4点）がゲームの品一覧に入っている', Object.keys(MASTER_PARTS).length === 19 && Object.keys(MASTER_PARTS).every((k) => ITEMS[k]?.mcPart && !ITEMS[k].retired));
  const P19 = Object.entries(MASTER_PARTS), P15 = P19.filter(([, m]) => !m.added);
  ok('MASTER: 追加の4点も専用の3Dを持つ（近景用と遠景用の両方）', P19.length - P15.length === 4 && P19.every(([, m]) => !m.added || (/^x_/.test(m.mesh) && ['', '_lo'].every((e) => existsSync(new URL(`../../public/models/mods/${m.mesh}${e}.glb`, import.meta.url))))));
  ok('MASTER: 新3丁の15点とも専用のモデル（手元用と軽い版）がある', P15.every(([, m]) => PART_FILES.includes(m.mesh) && TWO_PARTS.has(m.mesh)), P15.filter(([, m]) => !TWO_PARTS.has(m.mesh)).map(([k]) => k).join(' '));
  ok('MASTER: 19点とも値段の表に行があり、店に並ばない', P19.every(([k, m]) => m.noTrade && ECON_TABLE[k] && ECON_TABLE[k][1] === null && ECON_TABLE[k][2] === 41800 && ECON_TABLE[k][3] === 5));
  ok('MASTER: 19点は討伐工房に出る', P19.every(([k]) => FORGE.filter((r) => r.part === k).length === 1));
  const sum = (gun) => { const R = MASTER_FORGE.filter((r) => MASTER_PARTS[r.part].only[0] === gun && !MASTER_PARTS[r.part].added), N = {}; for (const r of R) for (const [k, n] of r.need) N[k] = (N[k] || 0) + n; return { n: R.length, cost: R.reduce((a, r) => a + r.cost, 0), N }; };
  const SRC = { w_rasetsu: ['w_kongo', 'l_kongo'], w_hakko: ['w_hisame', 'l_optic'], w_yoiyami: ['w_oboro', 'l_cmdkey'] };
  ok('MASTER: 製作は1丁分で討伐章6・90万・元の銃1・遺品5', Object.entries(SRC).every(([g, [w, l]]) => { const s = sum(g); return s.n === 5 && s.cost === 900000 && s.N.l_bossmedal === 6 && s.N[w] === 1 && s.N[l] === 3 && s.N.relic === 2 && RELICS.includes(l) && ITEMS[w]; }));
  const gun = (id, extra = {}, skip = 0) => ({ id, uid: 1, mods: { ...Object.fromEntries(Object.entries(MC.MASTER[id].need).slice(skip).map(([s, p]) => [s, { id: p }])), ...extra } });
  const all = ids.flatMap((id) => Object.entries(MC.MASTER[id].need).map(([slot, p]) => [id, slot, p]));
  ok('MASTER: 必須部品は全部その銃の専用品で、部位が合う', all.every(([id, slot, p]) => isSignature(ITEMS[p]) && ITEMS[p].slot === slot && ITEMS[p].only.includes(id) && modFits(id, p)));
  const slotsOf = (id) => mods.MOD_SLOTS.filter((slot) => slot !== 'sight' && slot !== 'tactical' && Object.keys(ITEMS).some((k) => ITEMS[k].type === 'mod' && ITEMS[k].slot === slot && modFits(id, k)));
  ok('MASTER: 必須は、その銃に付くサイト・タクティカル以外の全部位', ids.length === 6 && ids.every((id) => String(Object.keys(MC.MASTER[id].need).sort()) === String(slotsOf(id).sort())), ids.map((id) => `${id}:${Object.keys(MC.MASTER[id].need).length}`).join(' '));

  // 伏せた時: 公開前の遊びと同じ
  MC.setMasterLiveForTest(false);
  const m7 = wstats(gun('w_m7'));
  ok('伏せた時: M7 は完成扱いにならず、一式の威力はそのまま', !m7.master && signatureSet(gun('w_m7')).steps[1].dmgMul === 1.1 && m7.pierce > 0);
  ok('伏せた時: 新しい3丁に一式は出ず、専用15点の性能も出ない', ['w_rasetsu', 'w_hakko', 'w_yoiyami'].every((id) => {
    const a = wstats(gun(id)), b = wstats({ id, mods: {} });
    return signatureSet(gun(id)) === null && !a.master && ['recoilV', 'recoilH', 'dmgMul', 'pierce', 'rpm', 'reloadMul'].every((k) => a[k] === b[k]);
  }));

  // 公開で下がる性能がない: 既存の3丁は、専用品のどの組み合わせでも伏せた時より悪くならない
  const LOW = new Set(['recoilV', 'recoilH', 'spread', 'hip', 'noiseMul', 'reloadMul']);
  const KEYS = [...LOW, 'dmgMul', 'pierce', 'rpm', 'mag', 'ergo', 'stability', 'balance', 'falloff', 'vel', 'holdAdd'];
  for (const id of ['w_m7', 'w_mrad', 'w_kb']) {
    const parts = Object.keys(ITEMS).filter((k) => ITEMS[k].type === 'mod' && isSignature(ITEMS[k]) && ITEMS[k].only.includes(id));
    const worse = new Set();
    for (let bits = 0; bits < 1 << parts.length; bits++) {
      const w = { id, mods: Object.fromEntries(parts.filter((_, i) => bits & (1 << i)).map((k) => [ITEMS[k].slot, { id: k }])) };
      MC.setMasterLiveForTest(false); const a = wstats(w);
      MC.setMasterLiveForTest(true); const b = wstats(w);
      for (const k of KEYS) if (LOW.has(k) ? b[k] > a[k] + 1e-9 : b[k] < a[k] - 1e-9) worse.add(k);
    }
    ok(`MASTER ${id}: 専用品 ${parts.length} 点の全組み合わせで、公開で下がる性能がない`, !worse.size, [...worse].join(' '));
  }
  MC.setMasterLiveForTest(true);
  for (const id of ids) {
    const sights = [null, ...Object.keys(ITEMS).filter((k) => ITEMS[k].type === 'mod' && ITEMS[k].slot === 'sight' && modFits(id, k))];
    const tacs = [null, ...Object.keys(ITEMS).filter((k) => ITEMS[k].type === 'mod' && ITEMS[k].slot === 'tactical' && modFits(id, k))];
    const full = sights.flatMap((s) => tacs.map((t) => [s, t])).every(([s, t]) => { const w = gun(id, { ...(s && { sight: { id: s } }), ...(t && { tactical: { id: t } }) }), d = wstats(w); return masterState(w).done && d.master && Math.abs(d.recoilV / ITEMS[id].recoil - 0.1) < 1e-9 && d.recoilH === d.recoilV; });
    const short = wstats(gun(id, {}, 1));
    const zero = masterState({ id, mods: {} }), w = gun(id), slot = Object.keys(MC.MASTER[id].need)[0], part = w.mods[slot];
    w.mods[slot] = null; const off = wstats(w).master; w.mods[slot] = part;
    const back = wstats(JSON.parse(JSON.stringify(w))).master;
    ok(`MASTER ${id}: 照準器 ${sights.length}×タクティカル ${tacs.length} 通りで完成、欠けると解除、付け直すと戻る`, full && !short.master && !zero.done && zero.n === 0 && !off && back);
    const T = signatureSet(gun(id));
    // 完成そのものは威力を足さない: 専用品が5点に届く M7・MRAD だけ、公開前からある5点の威力が残る
    const own = Object.values(MC.MASTER[id].need).reduce((a, p) => a * (ITEMS[p].dmgMul || 1), 1), set5 = id === 'w_m7' || id === 'w_mrad' ? 1.1 : 1, floorK = id === 'w_yoiyami' ? 1.06 : 1;
    ok(`MASTER ${id}: 貫通の段が付き、完成の威力の追加はない（宵闇は通常フル並みの下限だけ）`, T.steps.every((s) => s.on) && Math.abs(wstats(gun(id)).dmgMul / wstats({ id, mods: {} }).dmgMul - own * set5 * floorK) < 1e-9 && wstats(gun(id)).pierce > (short.pierce || 0) - 1e-9 && wstats(gun(id)).pierce > wstats({ id, mods: {} }).pierce);
  }
  ok('MASTER: 違う銃の部品・表に無い銃では発動しない', !masterState({ id: 'w_mrad', mods: gun('w_m7').mods }).done && !masterState({ id: 'w_mk20', mods: {} }).has && !masterState({ id: 'w_mk20', mods: {} }).done);

  const yDmg = (mods) => wstats({ id: 'w_yoiyami', mods }).dmgMul, yNormal = yDmg({ barrel: { id: 'br_oboro_l' } });
  ok('MASTER w_yoiyami: 完成時の威力は通常フルカスタムと同じ、未完成は加点なし', Math.abs(wstats(gun('w_yoiyami')).dmgMul - yNormal) < 1e-9 && yNormal > yDmg({}) && yDmg(gun('w_yoiyami', {}, 1).mods) === yDmg({}));

  const sigKb = gun('w_kb', { sight: { id: 'md_kb_optic' }, tactical: { id: 'md_kb_tac' } }), dm = (w) => wstats(w).dmgMul / wstats({ id: 'w_kb', mods: {} }).dmgMul;
  ok('MASTER w_kb: 威力の段は、もとからある専用品が5点の時だけ（追加の銃身・グリップは数えない）', Math.abs(dm(sigKb) - 1.05 * 1.07 * 1.18) < 1e-9 && Math.abs(dm(gun('w_kb', { sight: { id: 'md_kb_optic' } })) - 1.05 * 1.07) < 1e-9);

  // 本物の player.js: 同じ乱数で、未カスタムの 10%（伏せ・しゃがみでも二脚を重ねない）
  for (const id of ids) {
    const shoot = (parts, o) => { seed(9); const a = run({ id, shots: 5, tail: 0.1, seed: 9, ...o, mods: parts }); return a.log; };
    let worst = 0;
    for (const o of [{}, { crouch: true }, { prone: true }, { hip: true }, { xp: 1e9 }]) {
      const a = shoot({}, o), b = shoot(gun(id).mods, o);
      b.forEach((s, i) => { for (const k of ['p', 'y']) if (Math.abs(a[i][k]) > 1e-12) worst = Math.max(worst, Math.abs(s[k] / a[i][k] - 0.1)); });
    }
    ok(`MASTER ${id}: 実際の跳ねが縦・横とも全発 10%`, worst < 0.001, `ずれ ${worst.toExponential(1)}`);
  }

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
}
