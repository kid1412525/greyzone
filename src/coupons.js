// ============================================================
// GREYZONE — クーポンコード (settings → クーポンコード).
// Fixed codes baked into the game; each can be redeemed once per device (localStorage).
// Items go into the stash, or into the hideout mailbox when the stash is full.
// ============================================================
import { newItem } from './inventory.js';
import { mailPush, MAIL_SRC } from './base.js';
import { ITEMS } from './items.js';

const LS = 'greyzone_coupons';
MAIL_SRC.coupon ??= ['クーポン', 'COUPON'];

/** code → reward. money in ₵, items as [id, count] (count = stack size or number of copies). */
export const COUPONS = {
  GREYZONE: { money: 1000000 },
  WELCOME: { items: [['m_kit', 2], ['m_band', 3], ['m_pain', 1]] },
  HAIIKI: { items: [['a_556ap', 120], ['a_9ap', 60]] },
  ESCAPE: { items: [['bp_raid', 1]] },
};

const norm = (s) => String(s || '').toUpperCase().replace(/[\s\-_]/g, '');
const used = () => { try { return JSON.parse(localStorage.getItem(LS) || '[]'); } catch { return []; } };

/** Redeem a code. Returns { ok, msg }. */
export function redeemCoupon(profile, raw) {
  const code = norm(raw);
  if (!code) return { ok: false, msg: 'コードを入力してください' };
  const c = COUPONS[code];
  if (!c) return { ok: false, msg: 'そのコードは無効です' };
  const u = used();
  if (u.includes(code)) return { ok: false, msg: 'このコードはもう使用済みです' };
  const got = []; let mailed = 0;
  if (c.money) { profile.money += c.money; got.push(`₵${c.money.toLocaleString()}`); }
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
  u.push(code);
  try { localStorage.setItem(LS, JSON.stringify(u)); } catch { /* ignore */ }
  profile.save();
  return { ok: true, msg: `${got.join('・')} を受け取った${mailed ? '（倉庫に入りきらない分は郵便受けへ）' : ''}` };
}
