// ============================================================
// GREYZONE — ボスレイド (BOSS RAID): a special deploy from the map-select dialog.
//  • Lv.20+, entry fee per map. Shorter raid (15:00). The map's boss roster spawns at once:
//    旧第七物流区画: 金剛 + 2 of 轟鉄/鶚/鬼熊 · every other map: its own boss + two guests
//    that make a different three on each map (EXTRA). Escorts +1 and tougher,
//    most drifters / mercenaries removed, no drifter waves.
//  • HUD: remaining bosses with health bars, elapsed time, reward-cache state, personal best.
//  • A locked reward cache stands at a fixed spot; it unlocks when every boss is dead.
//  • Clear time (raid start → last boss down) is saved per map in profile.bossRaid (best / clears / runs).
//  • Two sure airdrops (≈1:30–2:30 and 5:00–6:30), rolled at the boss raid's 難度 — 機密/極秘 add the tier prize to one (src/airdrop.js).
//  • Everything else is a normal raid: extract to keep the loot, gear is lost on death, insurance applies.
// Hooks: BossDirector.ext (src/bosses.js) for start / update / end / boss down / map overlay,
//        bossRaidDeployHTML + bindBossRaidBox for src/ui/map-select.js.
// Debug: game.bossRaidPending = mapId before startRaid(mapId) skips the dialog (fee still charged).
// ============================================================
import * as THREE from 'three';
import { BossDirector, BOSSES } from './bosses.js';
import { KINDS } from './bots.js';
import { rosterUpdate, rosterReset } from './boss-roster.js';
import { blasterUpdate, blasterReset } from './boss-yamanari.js';   // 灰沢ダム: 発破師「山鳴」
import { kitUpdate, kitReset } from './boss-kit.js';   // clouds, marks and gear of the map bosses
import './boss-suzuran.js';   // 北方研究施設: 調合師「鈴蘭」
import './boss-mogura.js';    // 霧ヶ崎旧市街: 保線班長「土竜」
import './boss-fuka.js';      // 灰浦港: 潜水夫「鱶」
import './boss-sekimori.js';  // 灰沢ダム: 水門番「堰守」
import './boss-orihime.js';   // 宇宙基地: 整備主任「織女」
import { ITEMS } from './items.js';
import { Grid, newItem, newStacks, generateLoot } from './inventory.js';
import { playerLevel } from './progress.js';
import { MAPS, mapMeta } from './maps/index.js';
import { clamp, rand, pick, shuffle } from './utils.js';
import { RAID_TIERS, RAID_TIER_ORDER, highRate, HIGH_RATE_BOSS } from './high-rate.js';
import { COLLECT_IDS } from './collectibles.js';

export const BR_LEVEL = 20;
/** A boss raid lasts as long as any other sortie on that map. */
export const brTime = (mapId) => mapMeta(mapId).time || 20 * 60;
export const BR_FEE = { outskirts: 375000, facility: 450000, metro: 500000, harbor: 550000, dam: 600000, space: 650000 };   // ノーマル (was 150k / 180k / 200k)
export const BR_TIER_FEE = { normal: 1.5, kimitsu: 2.5, gokuhi: 5 };            // 難度ごとの参加費倍率
export const BR_TIER_ESC = { normal: 0, kimitsu: 1, gokuhi: 2 };               // 護衛の追加人数
export const BR_TIER_HP = { normal: [1, 1], kimitsu: [1.5, 1.2], gokuhi: [2, 1.4] };   // [ボス, 護衛] 体力倍率 (= bosses.js TIER_HP)
export const brFee = (mapId, tier = 'normal') => Math.round((BR_FEE[mapId] || BR_FEE.outskirts) * (BR_TIER_FEE[tier] || 1) / 1000) * 1000;
const RED_WEAPONS = ['w_m7', 'w_mrad', 'w_kb'];   // rarityOf === 5 (至宝 / 赤) weapons
export const BR_CASH_MULT = { normal: [0.29, 0.37], kimitsu: [1.04, 1.3], gokuhi: [1.76, 2.2] };   // 報酬ケースの現金 = 参加費 × この範囲（難度別）
export const BR_COLLECT_CHANCE = { normal: 0, kimitsu: 0.4, gokuhi: 1 };   // 報酬ケースのコレクション品 (src/collectibles.js)
const RED_MOD_W = 0.25;                   // 専用赤改造パーツ (md_m7_* / md_mrad_* / md_kb_*) の抽選重み（他の赤アイテム = 1）
const RED_EXTRA = ['l_egg', 'l_scroll', 'sbox_valu', 'md_m7_grip', 'md_m7_pg', 'md_m7_stock', 'md_m7_optic', 'md_m7_supp', 'md_mrad_grip', 'md_mrad_pg', 'md_mrad_stock', 'md_mrad_optic', 'md_mrad_supp', 'md_kb_supp', 'md_kb_optic', 'md_kb_tac', 'md_kb_stock', 'md_kb_mag', 'br_m7_x', 'br_mrad_x', 'br_mk20_x', 'l_paint', 'ar_crimson', 'hm_crimson', 'rig_crimson'];   // + 紅蓮 armor / helmet / rig
const TIER_NOTE = {
  normal: '通常 · 現金と物資',
  kimitsu: 'マップ全体が機密 · 体力×1.5 · 護衛+1 · 赤1点（武器20%）＋コレクション品40%',
  gokuhi: 'マップ全体が極秘 · 体力×2.0 · 護衛+2 · 赤武器＋赤2点＋コレクション品確定',
};
const CASE_GUNS = ['w_hk416', 'w_mpx', 'w_usas', 'w_mk20', 'w_ssg08', 'w_raitei', 'w_mrad', 'w_kb'];
let selTier = 'normal';
const HOME = { outskirts: ['kng'], facility: ['hsm'], metro: ['obr'], harbor: ['kur'], dam: ['ymn'], space: ['gsk'] };
const EXTRA = { outskirts: ['cmd', 'brt', 'snp'], facility: ['szr', 'obr'], metro: ['mgr', 'kur'], harbor: ['fka', 'ymn'], dam: ['skm', 'kur'], space: ['ori', 'cmd'] };   // no two maps have the same three; exactly two = always these
const GUEST_SPOTS = {   // ground spots for squads brought onto a map that isn't theirs
  facility: [{ x: -80, z: 12 }, { x: 62, z: 24 }, { x: -78, z: -39 }, { x: 78, z: 80 }, { x: 56, z: -96 }],
  metro: [{ x: -29, z: 32 }, { x: 41, z: 29 }, { x: 73, z: 31 }, { x: -36, z: -20 }, { x: 74, z: -24 }],
  harbor: [{ x: 88, z: -58 }, { x: -50, z: 6 }, { x: -84, z: -62 }, { x: 108, z: 62 }, { x: 0, z: 95 }, { x: 60, z: -20 }],   // quay level (maps/harbor.js)
  dam: [{ x: -92, z: 40 }, { x: 80, z: 40 }, { x: 14, z: -60 }, { x: 46, z: -100 }, { x: -70, z: -66 }, { x: -40, z: -40 }, { x: 108, z: -30 }],   // open ground at every level (maps/dam.js)
  space: [{ x: 0, z: 97 }, { x: -60, z: 30 }, { x: 96, z: -48 }, { x: 88, z: 52 }, { x: -84, z: 12 }],   // outdoors (maps/space.js)
};
const CACHE_AT = { outskirts: { x: 16, z: -26 }, facility: { x: 9, z: -8 }, metro: { x: 6, z: -42 }, harbor: { x: 60, z: 3 }, dam: { x: 0, z: 40 }, space: { x: 0, z: -78 } };   // dam: middle of the crest road
const CULL = 0.65;          // share of drifters / mercenaries removed

const mmss = (t) => { t = Math.max(0, Math.floor(t)); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
const fmt = (n) => Math.round(n).toLocaleString('ja-JP');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
async function uiToast(msg, kind = 'info') { try { (await import('./ui/inventory-ui.js')).toast(msg, kind); } catch (e) { /* */ } }
const shortName = (id) => (KINDS[BOSSES[id]?.kind]?.name || id).replace(/^.*「(.+)」$/, '$1');

/** profile.bossRaid normalised: { best: {map: s}, clears, runs, cleared: {map: n} } */
export function ensureBossRaid(P) {
  if (!P) return { best: {}, clears: 0, runs: 0, cleared: {} };
  const o = P.bossRaid && typeof P.bossRaid === 'object' ? P.bossRaid : {};
  o.best = o.best && typeof o.best === 'object' ? o.best : {};
  o.cleared = o.cleared && typeof o.cleared === 'object' ? o.cleared : {};
  o.clears = o.clears | 0; o.runs = o.runs | 0;
  o.bestBy = o.bestBy && typeof o.bestBy === 'object' ? o.bestBy : {};        // { kimitsu: {map: s}, gokuhi: {...} }
  o.clearedBy = o.clearedBy && typeof o.clearedBy === 'object' ? o.clearedBy : {};  // { kimitsu: {map: n}, ... }
  P.bossRaid = o;
  return o;
}

/** Text of a map's roster for the deploy dialog. */
function rosterText(mapId) {
  const home = (HOME[mapId] || []).map(shortName).join('・');
  const more = (EXTRA[mapId] || []).map(shortName).join('・');
  return (EXTRA[mapId] || []).length <= 2 ? `${home}・${more}` : `${home} ＋ 2体（${more}から）`;
}

// ------------------------------------------------------------ deploy dialog (src/ui/map-select.js)
export function bossRaidDeployHTML(game, mapId) {
  const P = game?.profile;
  if (!P) return '';
  let lv = 0;
  try { lv = playerLevel(P); } catch (e) { lv = 0; }
  if (brGearMin(selTier) > gearOf(P)) selTier = 'normal';
  const rec = ensureBossRaid(P), fee = brFee(mapId, selTier), m = MAPS[mapId];
  const locked = lv < BR_LEVEL, gv = gearOf(P), gLock = brGearMin(selTier) > gv, poor = P.money < fee;
  const best = selTier === 'normal' ? rec.best[mapId] : rec.bestBy[selTier]?.[mapId];
  const cl = selTier === 'normal' ? rec.cleared[mapId] || 0 : rec.clearedBy[selTier]?.[mapId] || 0;
  const tabs = RAID_TIER_ORDER.map((id) => { const min = brGearMin(id), lk = min > gv;
    return `<button class="gz-ms-tbtn gz-ms-t-${id}${id === selTier ? ' sel' : ''}${lk ? ' lock' : ''}" data-btier="${id}" ${lk ? 'disabled' : ''}><b>${RAID_TIERS[id].jp}</b><em>${RAID_TIERS[id].en}</em><small>₵${fmt(brFee(mapId, id))}${lk ? `<br>装備価値 ₵${fmt(min)} 以上（あと ₵${fmt(min - gv)}）` : ''}</small></button>`; }).join('');
  return `<div class="gz-braid-box${locked ? ' locked' : ''}" data-braid-box>
    <div class="gz-braid-info"><b>ボスレイド<em>BOSS RAID</em><small>${esc(m?.name || '')}</small></b>
      <span title="区域の首領 3 体が同時出現 · 護衛強化・一般兵は減少 · 全ボス撃破で報酬ケース解放\n出現：${esc(rosterText(mapId))}">出現 <b>${esc(rosterText(mapId))}</b> · 制限 ${mmss(brTime(mapId))} · 全撃破で報酬</span>
      <div class="gz-ms-tiers gz-braid-tiers">${tabs}</div>
      <span class="gz-braid-note gz-braid-n-${selTier}" title="通常の出撃と同じく、死亡すると装備を失う（保険適用）">${TIER_NOTE[selTier]} · ベスト <i>${best ? mmss(best) : '--:--'}</i> · 達成 ${cl} 回 · <i title="ハイレートになると高レアの物資が出やすく、報酬ケースに赤などの品が1点増え、現金は1.5倍">ハイレート ${Math.round(HIGH_RATE_BOSS * 100)}%</i></span></div>
    ${locked
      ? `<div class="gz-braid-lock"><span>Lv.${BR_LEVEL} で解放</span><b>現在 Lv.${lv}</b></div>`
      : `<button class="gz-btn gz-braid-go" data-a="bossraid" ${poor || gLock ? 'disabled' : ''}>${RAID_TIERS[selTier].jp} ₵${fmt(fee)} で挑む / BOSS RAID</button>`}
  </div>`;
}

/** Click + map-change handling inside the map-select dialog. */
export function bindBossRaidBox(wrap, game) {
  if (game) { game.bossRaidPending = null; game.bossRaidTier = null; }   // every deploy starts as a normal raid unless chosen here
  wrap.addEventListener('click', (e) => {
    const b = e.target.closest('[data-btier]');
    if (!b) return;
    selTier = RAID_TIERS[b.dataset.btier] ? b.dataset.btier : 'normal';
    const cur = wrap.querySelector('.gz-ms-card.sel')?.dataset.map;
    if (cur) api.refresh(cur);
  });
  const api = {
    refresh(mapId) {
      const box = wrap.querySelector('[data-braid-box]');
      if (!box) return;
      const t = document.createElement('div'); t.innerHTML = bossRaidDeployHTML(game, mapId);
      if (t.firstElementChild) box.replaceWith(t.firstElementChild);
    },
    /** data-a="bossraid" → true when the boss raid was chosen (dialog should deploy). */
    action(mapId) {
      const P = game?.profile;
      if (!P) return false;
      let lv = 0; try { lv = playerLevel(P); } catch (e) { lv = 0; }
      if (lv < BR_LEVEL) { uiToast(`ボスレイドは Lv.${BR_LEVEL} から挑戦できる`, 'warn'); return false; }
      const fee = brFee(mapId, selTier), gmin = brGearMin(selTier);
      if (gearOf(P) < gmin) { uiToast(`${RAID_TIERS[selTier].jp}は装備価値 ₵${fmt(gmin)} 以上が必要（現在 ₵${fmt(gearOf(P))}）`, 'warn'); return false; }
      if (P.money < fee) { uiToast(`参加費 ₵${fmt(fee)} が足りない`, 'warn'); return false; }
      game.bossRaidPending = mapId;
      game.bossRaidTier = selTier;
      return true;
    },
  };
  return api;
}

// ------------------------------------------------------------ raid
let R = null;   // active boss raid
export const bossRaidState = () => R;

function surfaceY(g, x, z) {
  const hit = g.phys.raycast(x, 40, z, 0, -1, 0, 80);
  return hit ? 40 - hit.t : 0;
}

function buildCache(g, x, z) {
  const y = surfaceY(g, x, z);
  const grp = new THREE.Group();
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.5, ...o });
  const box = (w, h, d, mat, px, py, pz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(px, py, pz); m.castShadow = true; m.receiveShadow = true; grp.add(m); return m; };
  box(1.5, 0.62, 0.95, M('#26292a'), 0, 0.31, 0);
  const lid = box(1.54, 0.2, 0.99, M('#1d1f20'), 0, 0.72, 0);
  for (const s of [-0.62, 0.62]) box(0.08, 0.84, 1.0, M('#d9a441', { metalness: 0.3 }), s, 0.42, 0);   // amber bands
  const lamp = box(0.22, 0.1, 0.06, M('#300', { emissive: new THREE.Color('#e0402a'), emissiveIntensity: 1.6 }), 0, 0.55, 0.5);
  box(0.42, 0.06, 0.02, M('#e8e2d4', { metalness: 0 }), 0, 0.38, 0.48);
  const light = new THREE.PointLight('#e0402a', 1.2, 5, 2); light.position.set(0, 0.9, 0.8); grp.add(light);
  grp.position.set(x, y, z);
  grp.rotation.y = rand(-0.3, 0.3);
  g.scene.add(grp);
  const col = g.phys.addBox(x - 0.8, y, z - 0.8, x + 0.8, y + 0.85, z + 0.8, 'metal', { noNav: true });
  return { grp, lid, lamp, light, col, pos: new THREE.Vector3(x, y + 0.85, z), open: false, container: null };
}

/** Gear-value gate (same thresholds as the normal raid tiers). */
export const brGearMin = (tier) => RAID_TIERS[tier]?.min || 0;
const gearOf = (P) => { try { return P.gearValue(); } catch (e) { return 0; } };

/** Weighted pick from RED_EXTRA: the dedicated mods (md_m7_* / md_mrad_* / md_kb_*) weigh RED_MOD_W, everything else 1. */
export const RED_EXTRA_WEIGHTS = RED_EXTRA.map((id) => [id, /^md_(m7|mrad|kb)_|^br_\w+_x$/.test(id) ? RED_MOD_W : 1]);   // br_*_x: 赤の究極バレル (src/barrels.js)
function pickRedExtra(rnd) {
  let r = rnd() * RED_EXTRA_WEIGHTS.reduce((a, e) => a + e[1], 0);
  for (const [id, w] of RED_EXTRA_WEIGHTS) { r -= w; if (r < 0) return id; }
  return RED_EXTRA[RED_EXTRA.length - 1];
}

/** Red (至宝) rewards by difficulty: 機密 = 1 red item (+20% red weapon), 極秘 = red weapon + 2 red items. Exported for tests. */
export function redRewards(tier, rnd = Math.random) {
  const pk = (a) => a[Math.floor(rnd() * a.length)];
  if (tier === 'gokuhi') return [pk(RED_WEAPONS), pickRedExtra(rnd), pickRedExtra(rnd)];
  if (tier === 'kimitsu') return rnd() < 0.2 ? [pk(RED_WEAPONS), pickRedExtra(rnd)] : [pickRedExtra(rnd)];
  return [];
}

/** hr: high-rate boss raid — one red item more (ノーマル: every other time, else a gold or red weapon) and half as much cash again. */
function fillCache(mapId, tier = 'normal', hr = false) {
  const grid = new Grid(8, 8);
  const add = (id, o) => { if (ITEMS[id]) grid.autoAdd(newItem(id, o)); };
  for (const id of redRewards(tier)) add(id);
  if (hr) add(tier !== 'normal' || Math.random() < 0.5 ? pickRedExtra(Math.random) : pick(CASE_GUNS));
  if (Math.random() < (BR_COLLECT_CHANCE[tier] || 0)) add(pick(COLLECT_IDS));   // コレクション品: 機密 40% / 極秘 確定
  add('l_bossmedal');
  add(pick(['l_cmdkey', 'l_optic', 'l_kongo', 'l_kuroshio']));
  for (const pc of newStacks('cash', Math.round((brFee(mapId, tier) * rand(...(BR_CASH_MULT[tier] || BR_CASH_MULT.normal)) * (hr ? 1.5 : 1)) / 1000) * 1000)) grid.autoAdd(pc);   // in stacks, whatever a stack holds
  try { const t = generateLoot('airdrop'); let n = 0; for (const it of shuffle(t.items.slice())) { if (n >= 4) break; if (grid.autoAdd(it)) n++; } } catch (e) { /* table missing */ }
  if (tier === 'normal' && Math.random() < 0.12) add(pick(CASE_GUNS));   // boss cache: rare legendary weapon
  add(pick(['a_84tr', 'a_762m', 'a_556m', 'a_47ap']), { count: 30 });
  add(pick(['m_surg3', 'm_surg2', 'm_stim2', 'm_clear2', 'm_kit3', 'm_pain3', 'm_band3']));
  return grid;
}

function placeCache(g, mapId) {
  const at = CACHE_AT[mapId] || { x: 0, z: 0 };
  const k = g.nav.nearestWalkable(at.x, at.z, 8);
  const c = k >= 0 ? g.nav.center(k) : at;
  return buildCache(g, c.x, c.z);
}

function unlockCache(g) {
  const C = R.cache;
  if (!C || C.open) return;
  C.open = true;
  C.lid.position.set(0, 0.95, -0.42); C.lid.rotation.x = -1.0;
  C.lamp.material.emissive.set('#6ad04a'); C.light.color.set('#6ad04a');
  C.container = {
    kind: 'container', type: 'bosscache', table: 'airdrop', title: 'ボスレイド報酬ケース', name: 'ボスレイド報酬ケース',
    pos: C.pos.clone(), grid: fillCache(R.map, R.tier, R.hr), revealed: null, searchTime: 1.4,
  };
  g.containers.list.push(C.container);
  g.audio.sfx('door_unlock', { pos: C.pos.clone() });
  g.audio.sfx('achievement');
}

function removeCache(g) {
  const C = R?.cache;
  if (!C) return;
  g.scene.remove(C.grp);
  C.grp.traverse((o) => { o.geometry?.dispose?.(); });
  if (C.col) { C.col.y0 = C.col.y1 = -99; }
  if (C.container) { const L = g.containers?.list; const i = L ? L.indexOf(C.container) : -1; if (i >= 0) L.splice(i, 1); }
  R.cache = null;
}

function cullBots(g, keep) {
  const mgr = g.bots;
  let n = 0;
  for (const b of [...mgr.bots]) {
    if (keep.has(b) || !b.alive || b.faction === 'player') continue;
    const generic = b.kind === 'boss';   // map camp leaders (隊長「鉄壁」) make way for the raid roster
    if (!generic && b.kind !== 'drifter' && b.kind !== 'mercenary') continue;
    if (!generic && Math.random() > CULL) continue;
    b.dispose();
    mgr.bots.splice(mgr.bots.indexOf(b), 1);
    n++;
  }
  mgr.waveT = -1e9;   // no drifter waves during a boss raid
  return n;
}

function start(dir, spawn) {
  const g = dir.game;
  rosterReset(g); blasterReset(); kitReset(g);
  if (R) { removeCache(g); hud(false); }
  R = null;
  const mapId = g.world?.mapId || 'outskirts';
  const pend = g.bossRaidPending;
  g.bossRaidPending = null;
  if (!pend || pend !== mapId || g.scavRun || g.rangeMode) return false;
  const tier = RAID_TIERS[g.bossRaidTier] ? g.bossRaidTier : 'normal';
  g.bossRaidTier = null;
  const P = g.profile, fee = brFee(mapId, tier);
  if (P.money < fee) { g.hud.toast('参加費が足りないため通常の出撃になった', 'warn'); return false; }
  P.money -= fee;
  const rec = ensureBossRaid(P);
  rec.runs++;
  // roster: home boss(es) + 2 from the extra pool
  const ids = [...(HOME[mapId] || []), ...shuffle((EXTRA[mapId] || []).slice()).slice(0, 2)];
  const spots = shuffle((GUEST_SPOTS[mapId] || []).filter((s) => !spawn || Math.hypot(s.x - spawn.x, s.z - spawn.z) > 45));
  for (const id of ids) {
    const d = BOSSES[id];
    if (!d) continue;
    const guest = (d.map || 'outskirts') !== mapId;
    const at = guest ? spots.shift() || null : null;
    if (guest && !at) continue;
    dir.spawnSquad(id, spawn, at, { escortAdd: 1 + (BR_TIER_ESC[tier] || 0), hpMul: 1.25, tier });
  }
  const keep = new Set(dir.squads.flatMap((S) => S.members));
  const culled = cullBots(g, keep);
  R = { map: mapId, tier, hr: highRate(), t0: g.raidT || 0, squads: dir.squads.slice(), cleared: false, clearT: null, fee, culled, hudT: 0, best: (tier === 'normal' ? rec.best[mapId] : rec.bestBy[tier]?.[mapId]) || null, newBest: false };
  R.cache = placeCache(g, mapId);
  hud(true);
  const names = R.squads.map((S) => S.boss.name).join('、');
  setTimeout(() => { if (R && g.state === 'raid') g.hud.toast(`ボスレイド開始 — 討伐目標：${names}`, 'warn'); }, 1400);
  setTimeout(() => { if (R && g.state === 'raid') g.hud.toast('全ボスを撃破すると報酬ケースが解放される [M]', 'info'); }, 4200);
  return true;
}

function update(dir, dt) {
  rosterUpdate(dir, dt); blasterUpdate(dir, dt); kitUpdate(dir, dt);
  if (!R) return;
  const g = dir.game;
  if (g.state !== 'raid' && g.state !== 'dying') return;
  if (!R.cleared && R.squads.length && R.squads.every((S) => !S.boss.alive)) {
    R.cleared = true;
    R.clearT = (g.raidT || 0) - R.t0;
    const rec = ensureBossRaid(g.profile);
    const pb = R.tier === 'normal' ? rec.best[R.map] : rec.bestBy[R.tier]?.[R.map];
    R.newBest = !pb || R.clearT < pb;
    unlockCache(g);
    g.hud.toast(`全ボス撃破 — 討伐タイム ${mmss(R.clearT)}${R.newBest ? '（自己ベスト更新）' : ''}　報酬ケースが解放された`, 'good');
  }
  R.hudT -= dt;
  if (R.hudT <= 0) { R.hudT = 0.2; renderHud(g); }
}

function onBossDown(dir, S) {
  if (!R || !R.squads.includes(S)) return;
  const left = R.squads.filter((Q) => Q.boss.alive).length;
  if (left > 0) setTimeout(() => { if (R && dir.game.state === 'raid') dir.game.hud.toast(`ボスレイド：残り ${left} 体`, 'info'); }, 2600);
  R.hudT = 0;
}

function end(dir, status) {
  const g = dir.game;
  rosterReset(g); blasterReset(); kitReset(g);
  if (!R) return;
  const P = g.profile, rec = ensureBossRaid(P);
  const res = { map: R.map, tier: R.tier, hr: R.hr, cleared: R.cleared, clearT: R.clearT, newBest: false, status, killed: R.squads.filter((S) => !S.boss.alive).length, total: R.squads.length };
  if (R.cleared) {
    rec.clears++;
    const bt = R.tier === 'normal' ? rec.best : (rec.bestBy[R.tier] ??= {});
    const ct = R.tier === 'normal' ? rec.cleared : (rec.clearedBy[R.tier] ??= {});
    ct[R.map] = (ct[R.map] || 0) + 1;
    if (!bt[R.map] || R.clearT < bt[R.map]) { bt[R.map] = Math.round(R.clearT * 10) / 10; res.newBest = true; }
  }
  removeCache(g);
  hud(false);
  R = null;
  setTimeout(() => resultUI(g, res), 60);
}

/** Small block on the raid result screen. */
function resultUI(g, res) {
  const root = g.hideout?.root;
  const banner = root?.querySelector('.gz-res-banner');
  const m = MAPS[res.map];
  const html = `<b>ボスレイド<em>BOSS RAID</em></b>
    <span>${esc(m?.name || '')} · ${RAID_TIERS[res.tier || 'normal'].jp}${res.hr ? ' · ハイレート' : ''} · 撃破 ${res.killed} / ${res.total}</span>
    <span>${res.cleared ? `討伐タイム <i>${mmss(res.clearT)}</i>${res.newBest ? ' <small class="up">自己ベスト更新</small>' : ''}` : '<small class="down">未達成 — ボスが残っている</small>'}</span>`;
  if (banner) {
    const tag = document.createElement('div');
    tag.className = 'gz-braid-res' + (res.cleared ? ' ok' : '');
    tag.innerHTML = html;
    banner.prepend(tag);
  } else uiToast(res.cleared ? `ボスレイド達成 — 討伐タイム ${mmss(res.clearT)}` : 'ボスレイド未達成', res.cleared ? 'good' : 'warn');
}

// ------------------------------------------------------------ HUD
let el = null;
function hud(on) {
  if (!on) { el?.remove(); el = null; return; }
  if (!el) {
    el = document.createElement('div');
    el.className = 'h-braid';
    (document.getElementById('hud') || document.body).appendChild(el);
  }
}
function renderHud(g) {
  if (!el || !R) return;
  const t = R.cleared ? R.clearT : (g.raidT || 0) - R.t0;
  const left = R.squads.filter((S) => S.boss.alive).length;
  const rows = R.squads.map((S) => {
    const B = S.boss, k = B.alive ? clamp(B.health.total / B.health.max, 0, 1) : 0;
    return `<div class="h-braid-row${B.alive ? '' : ' dead'}"><span>${esc(B.name)}</span><i><b style="width:${(k * 100).toFixed(0)}%"></b></i></div>`;
  }).join('');
  const C = R.cache;
  const dist = C && g.player ? Math.round(Math.hypot(C.pos.x - g.player.pos.x, C.pos.z - g.player.pos.z)) : 0;
  el.innerHTML = `<div class="h-braid-head"><b>ボスレイド<em>BOSS RAID</em> <small class="h-braid-t h-braid-t-${R.tier}">${RAID_TIERS[R.tier].jp}</small></b><span>${R.cleared ? '討伐完了' : '経過'} ${mmss(t)}</span></div>
    ${rows}
    <div class="h-braid-foot ${R.cleared ? 'ok' : ''}">${R.cleared ? `報酬ケース 解放 — ${dist}m` : `報酬ケース 施錠中（残り ${left} 体）`}<small>自己ベスト ${R.best ? mmss(R.best) : '--:--'}</small></div>`;
}

function drawMap(dir, c, mv) {
  if (!R?.cache) return;
  const C = R.cache, x = mv.wx(C.pos.x), y = mv.wz(C.pos.z), ok = C.open;
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.7)'; c.beginPath(); c.arc(x, y, 9, 0, Math.PI * 2); c.fill();
  c.strokeStyle = ok ? '#8fd36a' : '#d9a441'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 9, 0, Math.PI * 2); c.stroke();
  c.fillStyle = ok ? '#8fd36a' : '#d9a441'; c.fillRect(x - 4.5, y - 3, 9, 6);
  c.font = '600 12px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
  mv.label(c, `ボスレイド報酬ケース（${ok ? '解放' : '施錠中'}）`, x + 13, y - 8, ok ? '#b8e890' : '#f0c870');
  c.restore();
}

BossDirector.ext = { start, update, end, onBossDown, drawMap };
