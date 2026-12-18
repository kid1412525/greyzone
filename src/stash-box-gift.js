// ============================================================
// GREYZONE — one-time starter stash box (倉庫拡張ボックスの贈呈).
// Also grows the stash to the current storage-level height on load (applyStash).
// The player's existing save gets one free 弾薬保管箱「鉛蔵」: straight into the stash when
// there is room, otherwise into the hideout mailbox (base.js). Guarded by a localStorage flag.
// ============================================================
import { newItem } from './inventory.js';
import { mailPush, MAIL_SRC, applyStash } from './base.js';
import { ITEMS } from './items.js';
import { autoInstallBoxes, installBox } from './stash-box.js';

const FLAG = 'greyzone_gift_sbox1';
const GIFT = 'sbox_ammo';
MAIL_SRC.gift ??= ['贈り物', 'GIFT'];

/** Returns a toast message when the gift was delivered now, else null. */
export function giveStarterBox(profile) {
  try {   // the stash rows per storage level were raised → grow old saves now (never shrinks / moves items)
    const h0 = profile?.stash?.h;
    applyStash(profile);
    if (profile && profile.stash.h !== h0) profile.save();
  } catch (e) { /* ignore */ }
  try {   // boxes moved from the stash grid to install slots: install the ones lying in the stash once
    if (profile && !localStorage.getItem('greyzone_boxslot1')) { if (autoInstallBoxes(profile)) profile.save(); localStorage.setItem('greyzone_boxslot1', '1'); }
  } catch (e) { /* ignore */ }
  try {
    if (!profile || localStorage.getItem(FLAG) || !ITEMS[GIFT]) return null;
    const box = newItem(GIFT);
    const name = ITEMS[GIFT].name;
    let msg;
    if (installBox(profile, box)) msg = `${name} を受け取った（設置スロットに設置）`;
    else if (profile.stash.autoAdd(box)) msg = `${name} を受け取った（倉庫に配置）`;
    else { mailPush(profile, box, 'gift'); msg = `${name} を受け取った（倉庫に空きがないため郵便受けへ）`; }
    profile.save();
    localStorage.setItem(FLAG, '1');
    return msg;
  } catch (e) { return null; }   // storage unavailable
}

/** One-time starter key holder (カードホルダー 2×2 = 4 keys) for every profile. Toast message or null. */
export function giveStarterHolder(profile) {
  const F = 'greyzone_gift_holder1', id = 'kcase_holder';
  try {
    if (!profile || localStorage.getItem(F) || !ITEMS[id]) return null;
    const it = newItem(id);
    let msg;
    if (profile.stash.autoAdd(it)) msg = `${ITEMS[id].name}（鍵4枚）を受け取った（倉庫に配置）`;
    else { mailPush(profile, it, 'gift'); msg = `${ITEMS[id].name} を受け取った（郵便受けへ）`; }
    profile.save();
    localStorage.setItem(F, '1');
    return msg;
  } catch (e) { return null; }
}
