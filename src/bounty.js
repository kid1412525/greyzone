// ============================================================
// GREYZONE — 傭兵の賞金首 (named mercenary bounty targets).
// In some raids one mercenary becomes a 賞金首: a generated name, HP ×1.6–2.0, better aim, gear one step up
// (best-of-N picks + higher ammo level), 1–2 mercenary bodyguards, a distinct look (skull mask, red-gold
// bandolier, gold armbands, red crest). He camps at a far-away spot; an intel toast + banner announces him.
// Item price ≈ bounty ÷ 0.79 (the fence 「鴉」 pays ~79% of an item's value at base loyalty → ≈ the posted 懸賞金).
// Killing him drops a 認識票 (bt_tag1/2/3 by raid tier) on his corpse that a fence buys at the bounty value.
// Never in scav runs, the shooting range or boss raids; placed after the boss squads (main.js → bots.populateBounty) and
// camps ≥ BOSS_CLEAR m away from every boss. Hooks: bots.js (populateBounty / refreshLook / aim), doors.js (import).
// Debug: ?bounty=1 (always) / ?bounty=0 (never) / window.gzBounty.force = true.
// ============================================================
import * as THREE from 'three';
import { ITEMS } from './items.js';
import { raidTier } from './high-rate.js';
import { rarityOf } from './rarity.js';
import { foeHealth } from './combat.js';
import { newItem } from './inventory.js';
import { corpseStow } from './corpse-loot.js';
import { rateWeight } from './high-rate.js';

// ---- item defs (registered on import — before any profile loads) ----
const TAG_TXT = '傭兵の賞金首が首から下げていた認識票。故買屋が懸賞金で引き取る。';
export const BOUNTY_TAGS = {
  normal: { id: 'bt_tag1', name: '賞金首の認識票', short: '認識票', price: 1520000, bounty: 1200000, jp: 'ノーマル', color: '#d8a820' },
  kimitsu: { id: 'bt_tag2', name: '賞金首の認識票【機密】', short: '認識票・機密', price: 3160000, bounty: 2500000, jp: '機密', color: '#e0b830' },
  gokuhi: { id: 'bt_tag3', name: '賞金首の認識票【極秘】', short: '認識票・極秘', price: 6330000, bounty: 5000000, jp: '極秘', color: '#e8443c' },
};
for (const t of Object.values(BOUNTY_TAGS)) {
  if (!ITEMS[t.id]) ITEMS[t.id] = { name: t.name, short: t.short, type: 'loot', w: 1, h: 1, price: t.price, rarity: 5, color: t.color, bounty: true, desc: `${TAG_TXT}【${t.jp}の賞金首】` };
}
export const BOUNTY_TAG_IDS = Object.values(BOUNTY_TAGS).map((t) => t.id);

// ---- names ----
const NICK = ['黒狗', '灰鴉', '赤蛇', '鉄面', '片目', '夜叉', '白狼', '毒蜘蛛', '屠犬', '蠍', '鬼火', '錆刃', '無貌', '焼跡', '隻腕', '狂鷹'];
const SURN = ['三上', '久世', '堂島', '鳴海', '霧島', '矢吹', '榊原', '日向', '氷室', '黒川', '朽木', '鷲尾', '志波', '狭山', '兜', '十河'];
const genName = () => `“${NICK[Math.floor(Math.random() * NICK.length)]}” ${SURN[Math.floor(Math.random() * SURN.length)]}`;

export const BOUNTY_CHANCE = { normal: 0.25, kimitsu: 0.4, gokuhi: 0.55, zetsumitsu: 0.65 };
const HP_MUL = { normal: [1.6, 1.75], kimitsu: [1.7, 1.9], gokuhi: [1.85, 2.0], zetsumitsu: [2.1, 2.3] };
const BOSS_CLEAR = 60;   // m between the bounty's camp and any boss
const AMMO_UP = { normal: 1, kimitsu: 2, gokuhi: 3, zetsumitsu: 4 };
const BEST_OF = { normal: 3, kimitsu: 4, gokuhi: 5, zetsumitsu: 6 };
const forced = () => { const q = new URLSearchParams(location.search).get('bounty'); return q === '1' ? true : q === '0' ? false : window.gzBounty?.force ?? null; };
export const bountyRoll = (tier = raidTier()) => { const f = forced(); return f != null ? f : Math.random() < (BOUNTY_CHANCE[tier] ?? BOUNTY_CHANCE.normal); };
window.gzBounty ||= { force: null };

const fmt = (n) => n.toLocaleString('en-US');
const rnd = (a, b) => a + Math.random() * (b - a);

// ---- look ----
const GM = new Map();
const mat = (c, rough = 0.7, glow = 0) => { const k = `${c}:${rough}:${glow}`; if (!GM.has(k)) GM.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: rough, emissive: glow ? c : 0, emissiveIntensity: glow })); return GM.get(k); };
const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
function put(parent, geo, m, s, p, r = [0, 0, 0]) {
  const o = new THREE.Mesh(geo, m);
  o.scale.set(...s); o.position.set(...p); o.rotation.set(...r);
  o.userData.noHit = true; parent.add(o); return o;
}
/** Extra meshes on top of the PMC uniform (called again by Bot.refreshLook). */
export function dressBounty(bot) {
  const { head, torso, arms } = bot.m;
  if (!head || !torso) return;
  const bone = mat(0xece6d2, 0.8, 0.12), ink = mat(0x08080a, 0.9), red = mat(0xc0141c, 0.5, 0.35), gold = mat(0xf0c030, 0.35, 0.5);
  // skull emblem (white on dark) on the face — covered by full-face helmets, so also on the chest and a crimson cape on the back
  const skull = (parent, sz, x, y, z, k) => {
    const f = sz;   // +1 faces +Z (front), -1 faces -Z (back)
    put(parent, BOX, bone, [0.1 * k, 0.085 * k, 0.012], [x, y + 0.02 * k, z * f]);
    put(parent, BOX, bone, [0.07 * k, 0.05 * k, 0.012], [x, y - 0.035 * k, z * f]);
    for (const e of [1, -1]) put(parent, BOX, ink, [0.03 * k, 0.03 * k, 0.014], [x + 0.025 * k * e, y + 0.02 * k, (z + 0.001) * f]);
    put(parent, BOX, ink, [0.012 * k, 0.02 * k, 0.014], [x, y - 0.012 * k, (z + 0.001) * f]);
    for (const t of [-0.02, 0, 0.02]) put(parent, BOX, ink, [0.006 * k, 0.03 * k, 0.014], [x + t * k, y - 0.04 * k, (z + 0.001) * f]);
  };
  skull(head, 1, 0, -0.01, 0.115, 1.0);
  skull(torso, 1, 0, 0.44, 0.162, 1.3);
  put(torso, BOX, mat(0x6a0c14, 0.85, 0.15), [0.4, 0.66, 0.03], [0, 0.17, -0.2], [0.12, 0, 0]);   // crimson half cape
  skull(torso, -1, 0, 0.02, 0.22, 3.0);
  // tall red plume on the helmet (readable from behind / above) — no orange ring: orange is the PMC faction mark
  put(head, BOX, red, [0.05, 0.16, 0.3], [0, 0.26, -0.01]);
  // red-and-gold bandolier across the chest + buckle
  put(torso, BOX, red, [0.085, 0.62, 0.3], [0, 0.34, 0], [0, 0, 0.62]);
  // gold armbands on both upper arms
  if (arms) {
    put(arms, CYL, gold, [0.14, 0.07, 0.14], [-0.22, -0.02, 0.06], [1.25, 0, 0]);
    put(arms, CYL, gold, [0.14, 0.07, 0.14], [0.12, 0.0, 0.22], [1.35, 0, -0.6]);
  }
}

// ---- gear one step up ----
function bestOf(list, n, tier) {
  const W = (e) => rateWeight(e[0], e[1]);
  const pool = list.filter((e) => e[0]);
  const draw = () => { const tot = pool.reduce((s, e) => s + W(e), 0); let r = Math.random() * tot; for (const e of pool) { r -= W(e); if (r <= 0) return e[0]; } return pool[0][0]; };
  let best = draw();
  for (let i = 1; i < n; i++) { const c = draw(); if (rarityOf(c) > rarityOf(best)) best = c; }
  return best;
}
function upgradeGear(bot, tier, upgradeBotAmmo) {
  const K = bot.K, n = BEST_OF[tier] || 3;
  const wid = bestOf(K.weapons, n, tier), wd = ITEMS[wid];
  bot.weapon = newItem(wid, { loaded: wd.mag });
  bot.wdef = wd;
  bot._ammoUp = false;
  for (let i = 0; i < (AMMO_UP[tier] || 1); i++) { bot._ammoUp = false; upgradeBotAmmo(bot, 'kimitsu'); }
  const aid = bestOf(K.armor, n, tier), hid = bestOf(K.helmet, n, tier);
  bot.armor = newItem(aid, { dur: Math.round(ITEMS[aid].maxDur * rnd(0.8, 1)) });
  bot.helmet = newItem(hid, { dur: Math.round(ITEMS[hid].maxDur * rnd(0.8, 1)) });
  if (bot.rig?.grid) for (const it of bot.rig.grid.items) if (ITEMS[it.id]?.type === 'ammo') { it.id = bot.weapon.ammoType; it.count = Math.min(ITEMS[it.id].stack, Math.round(ITEMS[it.id].stack * rnd(0.5, 0.9))); }
}

// ---- HUD (own element, same look as the boss banner) ----
let banEl = null, banTO = 0;
function banner(g, tag, name, sub, down) {
  if (!banEl) {
    if (!document.getElementById('gz-bounty-css')) { const s = document.createElement('style'); s.id = 'gz-bounty-css'; s.textContent = '.h-bounty .h-boss-tag{color:#f0bf5c}.h-bounty .h-boss-name{color:#f6e2a8;text-shadow:0 0 14px rgba(240,191,92,.45)}.h-bounty.down .h-boss-name{text-decoration:none}'; document.head.appendChild(s); }
    banEl = document.createElement('div');
    banEl.className = 'h-boss h-bounty';
    banEl.innerHTML = '<div class="h-boss-tag"></div><div class="h-boss-name"></div><div class="h-boss-sub"></div>';
    (document.getElementById('hud') || document.body).appendChild(banEl);
  }
  banEl.classList.remove('show', 'down'); void banEl.offsetWidth;
  banEl.querySelector('.h-boss-tag').innerHTML = tag;
  banEl.querySelector('.h-boss-name').textContent = name;
  banEl.querySelector('.h-boss-sub').innerHTML = sub;
  banEl.classList.add('show'); if (down) banEl.classList.add('down');
  clearTimeout(banTO); banTO = setTimeout(() => banEl.classList.remove('show'), down ? 5600 : 6200);
}

// ---- controller (bot.ctl): death hook only ----
class BountyCtl {
  constructor(info) { this.info = info; }
  update() { return undefined; }
  onDeath(bot, attacker) {
    const I = this.info, g = bot.game;
    if (bot.loot) { const tag = newItem(I.tag.id); tag.bountyName = I.name; corpseStow(bot.loot, tag); }
    if (attacker === g.player) {
      const st = g.profile.stats; st.bounties = (st.bounties || 0) + 1;
      banner(g, '賞金首 撃破<em>BOUNTY DOWN</em>', I.name, `懸賞金 ₵${fmt(I.tag.bounty)}<em>認識票を回収して売却せよ</em>`, true);
      g.hud.toast(`賞金首 撃破 — ${I.name}`, 'good');
      g.audio.sfx('boss_down');
    }
    if (I.state) I.state.alive = false;
  }
}

export const bountyState = { current: null };

/** bots.js populate hook: roll and place the bounty + bodyguards. Returns the bounty bot or null. */
export function bountyOnPopulate(mgr, world, playerSpawn, upgradeBotAmmo) {
  const g = mgr.game;
  bountyState.current = null;
  if (g.scavRun || g.rangeMode || g.bossRaidPending) return null;
  const tier = raidTier();
  if (!bountyRoll(tier)) return null;
  const far = (p, d) => Math.hypot(p.x - playerSpawn.x, p.z - playerSpawn.z) > d;
  // keep away from the bosses (rolled squads + map camp bosses): never camp next to one
  const bosses = mgr.bots.filter((b) => b.alive && (b.boss || b.kind === 'boss')).map((b) => b.pos)
    .concat((world.botSpawns || []).filter((s) => s.kind === 'boss'));
  const bossD = (p) => bosses.reduce((m, q) => Math.min(m, Math.hypot(p.x - q.x, p.z - q.z)), Infinity);
  const awayFromBosses = (list) => { for (const d of [BOSS_CLEAR, BOSS_CLEAR * 0.6]) { const l = list.filter((p) => bossD(p) > d); if (l.length) return l; } return []; };
  let cand = awayFromBosses(world.pois.filter((p) => far(p, 130)));
  if (!cand.length) cand = awayFromBosses(world.playerSpawns.filter((p) => far(p, 110)));
  if (!cand.length) cand = awayFromBosses(world.pois.filter((p) => far(p, 80)));
  if (!cand.length) cand = world.pois.filter((p) => far(p, 80));
  if (!cand.length) return null;
  const at = cand[Math.floor(Math.random() * cand.length)];
  const home = { x: at.x, z: at.z, camp: true };
  const b = mgr.spawn('mercenary', at.x, at.z, home);
  if (!b) return null;
  const tag = BOUNTY_TAGS[tier === 'zetsumitsu' ? 'gokuhi' : tier] || BOUNTY_TAGS.normal, name = genName();
  const [h0, h1] = HP_MUL[tier] || HP_MUL.normal;
  b.name = name; b.bounty = true;
  b.health = foeHealth(b.K.hp * rnd(h0, h1), b.K.boss);
  b.aimMul = 0.6;
  upgradeGear(b, tier, upgradeBotAmmo);
  b.bountyDress = dressBounty;
  b.refreshLook();
  const info = { name, tag, tier, state: { alive: true } };
  b.ctl = new BountyCtl(info);
  const nG = Math.random() < 0.5 ? 1 : 2;
  for (let i = 0; i < nG; i++) {
    const a = (i / nG) * Math.PI + rnd(0, 1.2);
    const e = mgr.spawn('mercenary', b.pos.x + Math.cos(a) * 3.2, b.pos.z + Math.sin(a) * 3.2, home);
    if (e) { e.guardOf = name; e.aimMul = 0.85; e.health = foeHealth(e.K.hp * 1.2); }
  }
  const ang = Math.atan2(b.pos.x, -b.pos.z);   // 0 = north (−z), clockwise
  const dir = ['北', '北東', '東', '南東', '南', '南西', '西', '北西'][Math.round(((ang + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8];
  info.dir = dir;
  bountyState.current = { bot: b, info };
  setTimeout(() => {
    if (g.state !== 'raid' || !b.alive) return;
    g.hud.toast(`賞金首情報：${name}が区域に潜伏 — 懸賞金 ₵${fmt(tag.bounty)}`, 'warn');
    banner(g, '賞金首情報<em>BOUNTY TARGET</em>', name, `${tag.jp}の賞金首 · 区域の${dir}寄りに潜伏<em>懸賞金 ₵${fmt(tag.bounty)}</em>`, false);
  }, 3600);
  return b;
}
