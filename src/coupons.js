// ============================================================
// GREYZONE — クーポンコード (settings → クーポンコード).
// Fixed codes baked into the game; each can be redeemed once per device (localStorage).
// Items go into the stash, or into the hideout mailbox when the stash is full.
// ============================================================
import { earn } from './econ-funds.js';
import { newItem } from './inventory.js';
import { saveKey, TEST_SAVE } from './econ-save.js';
import { mailPush, MAIL_SRC, ensureBase, FACILITIES, fundPending, applyStash } from './base.js';
import { ITEMS } from './items.js';
import { ensureProgress, xpStep, MAX_LEVEL, SKILLS, SKILL_MAX_PTS } from './progress.js';
import { ensureTraders, TRADERS, MAX_LL } from './traders.js';
import { ensureMastery, masteryStep, MASTERY_MAX, isMasteryWeapon, checkMasterySkins } from './mastery.js';
import { completeAllTasks } from './tasks.js';
import { autoInstallBoxes } from './stash-box.js';

const LS = saveKey('greyzone_coupons');
MAIL_SRC.coupon ??= ['クーポン', 'COUPON'];

/** code → reward. money in ₵, items as [id, count] (count = stack size or number of copies). */
export const COUPONS = {
  GREYZONE: { money: 1000000, test: true },   // test: テスト用セーブ（?testsave）でだけ使える
  WELCOME: { items: [['m_kit', 2], ['m_band', 3], ['m_pain', 1]] },
  HAIIKI: { items: [['a_556ap', 120], ['a_9ap', 60]] },
  ESCAPE: { items: [['bp_raid', 1]] },
  ZENKAI: { money: 1000000000, maxAll: true, maxBase: true, test: true },   // 全レベルMAX + 拠点MAX + ₵10億 + 近接武器すべて
  KYOTEN: { maxBase: true, test: true },   // 拠点の全施設MAX
  KANSUI: { allTasks: true, repeat: true, test: true },   // 依頼をすべて完了（報酬も受け取る）。依頼は後から増えるので何度でも使える
  KUROGANE: { items: [['sbox_valu', 1]] },   // 貴重品金庫「黒鉄」（ボスレイド報酬ケースの金庫が持ち帰れなかった不具合のお詫び）
};

const norm = (s) => String(s || '').toUpperCase().replace(/[\s\-_]/g, '');
const used = () => { try { return JSON.parse(localStorage.getItem(LS) || '[]'); } catch { return []; } };

/** Player level, skills, every weapon's mastery and every trader's loyalty to max; unlock all melee weapons. */
function maxAll(profile) {
  const p = ensureProgress(profile);
  let xp = 0; for (let L = 1; L < MAX_LEVEL; L++) xp += xpStep(L);
  p.xp = Math.max(p.xp, xp);
  for (const k of Object.keys(SKILLS)) p.skills[k] = SKILL_MAX_PTS;
  const m = ensureMastery(profile);
  let mx = 0; for (let L = 1; L < MASTERY_MAX; L++) mx += masteryStep(L);
  for (const id of Object.keys(ITEMS)) if (isMasteryWeapon(id)) m.w[id] = Math.max(m.w[id] || 0, mx);
  checkMasterySkins(profile);
  const t = ensureTraders(profile);
  for (const tr of TRADERS) t.floor[tr.id] = MAX_LL;
  const owned = new Set(profile.melee.owned);
  for (const [id, d] of Object.entries(ITEMS)) if (d.type === 'melee') owned.add(id);
  profile.melee.owned = [...owned];
  return [`Lv.${MAX_LEVEL}`, 'スキル・熟練度・商人信頼度MAX', '近接武器すべて'];
}

/** Every hideout facility to its top level (finishes any build in progress). */
function maxBase(profile) {
  const b = ensureBase(profile);
  const t = Date.now();
  b.fundBank = fundPending(profile); b.fundT = t;   // bank what the terminal made at its old level
  b.build = null;
  for (const f of FACILITIES) b.lv[f.id] = f.levels.length;
  applyStash(profile);
  return '拠点の全施設MAX';
}

/** Redeem a code. Returns { ok, msg }. */
export function redeemCoupon(profile, raw) {
  const code = norm(raw);
  if (!code) return { ok: false, msg: 'コードを入力してください' };
  const c = COUPONS[code];
  if (!c) return { ok: false, msg: 'そのコードは無効です' };
  if (c.test && !TEST_SAVE) return { ok: false, msg: 'このコードはテスト用セーブ専用（アドレスの末尾に ?testsave を付けて開く）' };
  const u = used();
  if (u.includes(code) && !c.repeat) return { ok: false, msg: 'このコードはもう使用済みです' };
  const got = []; let mailed = 0;
  if (c.money) { earn(profile, c.money, 'coupon'); got.push(`₵${c.money.toLocaleString()}`); }
  if (c.maxAll) got.push(...maxAll(profile));
  if (c.maxBase) got.push(maxBase(profile));
  if (c.allTasks) {
    const r = completeAllTasks(profile, (it) => { mailPush(profile, it, 'coupon'); mailed++; });
    if (!r.n) return { ok: false, msg: '未完了の依頼はありません' };
    got.push(`依頼 ${r.n}件を完了（報酬 ₵${r.money.toLocaleString()}・経験値 ${r.xp.toLocaleString()}）`);
  }
  for (const [id, n] of c.items || []) {
    const d = ITEMS[id]; if (!d) continue;
    let left = n;
    while (left > 0) {
      const cnt = d.stack ? Math.min(d.stack, left) : 1;
      const it = newItem(id, { count: cnt });
      if (!profile.stash.autoAdd(it)) { mailPush(profile, it, 'coupon'); mailed++; }
      left -= cnt;
    }
    got.push(`${d.name}${n > 1 ? ` ×${n}` : ''}`);
  }
  const inst = autoInstallBoxes(profile);   // stash boxes go straight into a free install slot
  if (!u.includes(code)) u.push(code);
  try { localStorage.setItem(LS, JSON.stringify(u)); } catch { /* ignore */ }
  profile.save();
  return { ok: true, msg: `${got.join('・')} を受け取った${inst ? '（設置スロットに設置）' : ''}${mailed ? '（倉庫に入りきらない分は郵便受けへ）' : ''}` };
}
