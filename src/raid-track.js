// ============================================================
// GREYZONE — 1回の出撃の戦闘記録（移動経路・与/被ダメージ・撃った弾・高額品を拾った場所）。画面なし。
// 記録していない区間は作らない: 位置が大きく飛んだ所は経路に null を入れ、線を引かない。
// ============================================================
/** 「高額品」: 1点の売値がこれ以上 */
export const BIG_LOOT = 100000;
const JUMP = 20, STEP = 1.5, KEEP_POINTS = 120;

export const newStats = () => ({ dealt: {}, taken: {}, shots: {}, loot: [], seen: new Set() });

/** 経路に1点足す（約1秒ごと）。止まっている間は足さない。 */
export function trailStep(trail, x, z) {
  const l = trail[trail.length - 1];
  if (l) {
    const d = Math.hypot(l[0] - x, l[1] - z);
    if (d <= STEP) return trail;
    if (d > JUMP) trail.push(null);
  }
  trail.push([x, z]);
  return trail;
}
export const gaps = (trail) => (trail || []).filter((p) => !p).length;

/** 保存用に間引く（区切りと各区間の両端は残す） */
export function thin(trail, max = KEEP_POINTS) {
  const n = trail.filter(Boolean).length, k = Math.max(1, Math.ceil(n / max)), out = [];
  let i = 0;
  trail.forEach((p, at) => {
    if (!p) { out.push(null); i = 0; return; }
    if (i % k === 0 || !trail[at + 1]) out.push([Math.round(p[0]), Math.round(p[1])]);
    i++;
  });
  return out;
}

export function tally(stats, side, part, dmg) {
  if (!stats || !(dmg > 0)) return;
  const e = (stats[side][part] ||= [0, 0]);
  e[0]++; e[1] += dmg;
}
export function tallyShot(stats, ammo) { if (stats && ammo) stats.shots[ammo] = (stats.shots[ammo] || 0) + 1; }
export const total = (side) => Object.values(side || {}).reduce((a, [n, d]) => ({ n: a.n + n, dmg: a.dmg + d }), { n: 0, dmg: 0 });

/** 持ち込みでない高額品を初めて手にした場所を覚える。value(it) = 中身を除いた1点の売値（弾の束などは 0 を返す）。 */
export function lootStep(stats, items, startUids, value, x, z) {
  if (!stats) return;
  for (const it of items) {
    if (!it || startUids.has(it.uid) || stats.seen.has(it.uid)) continue;
    stats.seen.add(it.uid);
    const v = value(it);
    if (v >= BIG_LOOT) stats.loot.push({ uid: it.uid, id: it.id, v, x, z });
  }
}

/** 記録タブに残す小さな形 */
export function pack(stats, { trail = [], kills = [], end = null } = {}) {
  const R = Math.round;
  return {
    trail: thin(trail), kills: kills.map((k) => [R(k.x), R(k.z), k.head ? 1 : 0]), end: end ? [R(end.x), R(end.z)] : null,
    loot: (stats?.loot || []).map((l) => [R(l.x), R(l.z), l.id, R(l.v)]),
    dealt: stats?.dealt || {}, taken: stats?.taken || {}, shots: stats?.shots || {},
  };
}
