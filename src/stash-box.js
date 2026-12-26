// ============================================================
// GREYZONE — stash storage boxes (倉庫拡張ボックス, item type 'box').
//  * A box is a stash-only container: small outside footprint, a bigger grid inside, and it
//    only accepts one category of items (`accept`). Contents keep their normal sizes (unlike
//    the key case, whose grid is `unit`).
//  * Placement: ONLY the stash grid. Never in rig / pockets / backpack / secure / loot grids,
//    never inside another box or a key case → boxes can never enter a raid.
//  * Boxes are unsellable (`noSell`, checked by unsellable() in keycase.js) so contents can't
//    be sold by accident with them.
//  * The box grid is tagged kind = 'box:<accept>' (inventory.js containerGrid) so the nesting
//    rule in container-rules.js / rig-supply.js gridKind() can see what the box accepts.
// Pure data + small helpers — imported (for registration) by container-rules.js, so it is
// evaluated before any profile is loaded. Must not import inventory.js.
// ============================================================
import { ITEMS, TYPE_LABEL } from './items.js';

// accept key → [label shown in UI, predicate on the item def]
export const BOX_ACCEPT = {
  ammo: ['弾薬', (d) => d.type === 'ammo'],
  med: ['医薬品・刺激剤', (d) => d.type === 'med'],
  mod: ['アタッチメント', (d) => d.type === 'mod'],
  loot: ['貴重品・素材・現金', (d) => d.type === 'loot' || d.type === 'cash'],
  throw: ['投擲物', (d) => d.type === 'throwable'],
  any: ['バッグ・リグ・ボックス以外のすべて', (d) => !['backpack', 'rig', 'box', 'melee', 'meleehit'].includes(d.type)],
};

// vendor = trader id (traders.js) that stocks the box.
export const BOX_ITEMS = {
  sbox_throw: {
    name: '投擲物ケース「礫箱」', short: '礫箱', en: 'THROWABLE CRATE', type: 'box', accept: 'throw', vendor: 'haisagi',
    w: 1, h: 2, gw: 4, gh: 10, price: 220000, minLv: 6, rarity: 1, keepSize: true, noSell: true,
    color: '#8a5a2a', look: 'throw',
    desc: '仕切り付きの樹脂ケース。手榴弾・発煙弾・投げナイフを40マス分（4×10）、信管を守ったまま整理できる。倉庫専用。',
  },
  sbox_ammo: {
    name: '弾薬保管箱「鉛蔵」', short: '鉛蔵', en: 'AMMO STORE', type: 'box', accept: 'ammo', vendor: 'haisagi',
    w: 2, h: 2, gw: 5, gh: 15, price: 320000, minLv: 8, rarity: 2, keepSize: true, noSell: true,
    color: '#4c5a34', look: 'ammo',
    desc: 'ゴムパッキン付きの防湿スチール弾薬箱。2×2の場所に弾薬75スタック分（5×15マス）を収められる。倉庫専用。',
  },
  sbox_med: {
    name: '医療保管箱「薬匣」', short: '薬匣', en: 'MED LOCKER', type: 'box', accept: 'med', vendor: 'shirakaba',
    w: 2, h: 2, gw: 5, gh: 13, price: 450000, minLv: 12, rarity: 2, keepSize: true, noSell: true,
    color: '#c9ccc4', look: 'med',
    desc: '保冷層を備えた白い医療用ハードケース。医薬品・刺激剤を5×13マス分、湿気と熱から守って保管する。倉庫専用。',
  },
  sbox_parts: {
    name: '部品ラック箱「鉄棚」', short: '鉄棚', en: 'PARTS RACK', type: 'box', accept: 'mod', vendor: 'haisagi',
    w: 2, h: 3, gw: 6, gh: 18, price: 600000, minLv: 14, rarity: 2, keepSize: true, noSell: true,
    color: '#3c4248', look: 'parts',
    desc: '引き出し式の工具キャビネット。スコープ・マズル・ストックなどのアタッチメントを6×18マス分しまえる。倉庫専用。',
  },
  sbox_valu: {
    name: '貴重品金庫「黒鉄」', short: '黒鉄', en: 'VALUABLES SAFE', type: 'box', accept: 'loot', vendor: 'karasu',
    w: 2, h: 2, gw: 5, gh: 13, price: 1200000, minLv: 18, rarity: 3, keepSize: true, noSell: true,
    color: '#2c2f33', look: 'safe',
    desc: 'ダイヤル錠付きの耐火金庫。貴重品・素材・現金を5×13マス分（3×3の大物も入る）収納できる。弾薬も置ける。倉庫専用。',
  },
  sbox_bulk: {
    name: '汎用大型コンテナ「大蔵」', short: '大蔵', en: 'BULK CONTAINER', type: 'box', accept: 'any', vendor: 'iwatsubame',
    w: 4, h: 3, gw: 10, gh: 23, price: 4200000, minLv: 25, rarity: 4, keepSize: true, noSell: true,
    color: '#5a4a2a', look: 'bulk',
    desc: '輸送用の大型コンテナを倉庫向けに改造したもの。4×3の場所に10×23マス。武器・防具・弾薬など何でも入るが、バッグ・リグ・他のボックスは入らない。倉庫専用。',
  },
};

// ---- registration (idempotent) ----
for (const [id, d] of Object.entries(BOX_ITEMS)) if (!ITEMS[id]) ITEMS[id] = d;
if (!TYPE_LABEL.box) TYPE_LABEL.box = '倉庫拡張ボックス';

const defOf = (x) => (typeof x === 'string' ? ITEMS[x] : x && !x.type && x.id ? ITEMS[x.id] : x);

/** Is this item (def / instance / id) a stash box? */
export const isBox = (x) => defOf(x)?.type === 'box';

/** Grid kind string of a box def ('box:ammo' …), see inventory.js containerGrid. */
export const boxKind = (d) => `box:${d.accept || 'any'}`;
/** Accept key from a grid kind ('box:ammo' → 'ammo'), else null. */
export const boxAcceptOf = (kind) => (typeof kind === 'string' && kind.startsWith('box:') ? kind.slice(4) : null);

/** May item `x` go into a box that accepts `accept`? (never boxes / key cases-in-specialised boxes etc.) */
export function boxAccepts(accept, x) {
  const d = defOf(x);
  if (!d || d.type === 'box') return false;
  const rule = BOX_ACCEPT[accept] || BOX_ACCEPT.any;
  return rule[1](d);
}

/** Player-facing reason why `x` can't go into a box accepting `accept`. */
export function boxRefuse(accept, x) {
  const d = defOf(x);
  if (d?.type === 'box') return '倉庫拡張ボックスの中にボックスは入れられない';
  return `このボックスには${(BOX_ACCEPT[accept] || BOX_ACCEPT.any)[0]}しか入らない`;
}
export const BOX_PLACE = '倉庫拡張ボックスは倉庫にしか置けない（レイドには持ち込めない）';

/** Cells used inside a box grid (contents keep their normal sizes). */
export function usedCells(g) {
  let n = 0;
  for (const it of g?.items || []) { const d = ITEMS[it.id]; if (d) n += d.w * d.h; }
  return n;
}

// ------------------------------------------------------------ install slots (設置スロット)
// Boxes are no longer kept in the stash grid: they are installed in slots on the left rail
// of the stash panel (profile.boxes). The slot count grows with the storage level (base.js stash).
export const BOX_SLOTS = [2, 3, 4, 6];
export const boxSlots = (p) => BOX_SLOTS[p?.base?.lv?.stash || 0] ?? BOX_SLOTS[0];
export const slotsAt = (lv) => BOX_SLOTS[lv] ?? BOX_SLOTS[0];
/** Installed boxes (profile.boxes), in slot order. */
export const installedBoxes = (p) => (p?.boxes || []).filter((o) => o && o.grid);
/** Install a box item (not in any grid) into a free slot. */
export function installBox(p, it) {
  if (!p || !isBox(it) || !it.grid) return false;
  p.boxes ??= [];
  if (installedBoxes(p).length >= boxSlots(p)) return false;
  p.boxes.push(it);
  return true;
}
/** Boxes lying loose in the stash → free slots (load / purchase / gift). Returns the number installed. */
export function autoInstallBoxes(p) {
  let n = 0;
  for (const it of [...(p?.stash?.items || [])]) {
    if (!isBox(it) || installedBoxes(p).length >= boxSlots(p)) continue;
    p.stash.remove(it);
    if (installBox(p, it)) n++; else p.stash.items.push(it);
  }
  return n;
}
/** Take an installed box out of its slot back into the stash (with its contents). */
export function uninstallBox(p, box) {
  const i = (p?.boxes || []).indexOf(box);
  if (i < 0 || !p.stash.autoAdd(box)) return false;
  p.boxes.splice(i, 1);
  return true;
}

/** Grids of the installed boxes. */
export const boxGridsIn = (p) => installedBoxes(p).map((it) => it.grid);
/** The stash followed by every installed box grid (stock lookups: loadout prep, quick load …). */
export const stashGrids = (p) => (p?.stash ? [p.stash, ...boxGridsIn(p)] : []);
/** 総資産: cash + stash (with its boxes) + everything carried. */
export const netWorth = (p) => Math.round((p.money || 0) + stashGrids(p).reduce((a, g) => a + g.value(), 0) + p.carriedValue());

/** Tooltip rows [jp, en, valueHTML, cls] for a box instance. */
export function boxTipRows(it) {
  const d = defOf(it), g = it?.grid, inner = g?.items || [];
  const nm = (c) => ITEMS[c.id]?.short || ITEMS[c.id]?.name || c.id;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  return [
    ['収納対象', 'ACCEPTS', esc((BOX_ACCEPT[d.accept] || BOX_ACCEPT.any)[0]), 'gz-hi'],
    ['内部容量', 'INSIDE', `${d.gw}×${d.gh} <small>(${d.gw * d.gh}マス・中身は通常サイズ)</small>`, ''],
    ['使用中', 'USED', `${usedCells(g)} / ${d.gw * d.gh}マス`, ''],
    ['内容物', 'CONTENTS', inner.length ? esc(inner.slice(0, 5).map(nm).join('・') + (inner.length > 5 ? ` ほか${inner.length - 5}` : '')) : '空', inner.length ? 'gz-hi' : ''],
    ['設置', 'PLACE', '倉庫の左の設置スロット専用・レイド持ち込み不可（レイドで拾った空箱は持ち帰れる）', 'gz-bad'],
    ['設置する', 'INSTALL', 'ダブルクリック／右クリック／左のスロットへドラッグ', ''],
  ];
}

/** Trader catalogue one-liner (hideout.js keyStats). */
export function boxKeyStats(d) {
  const s = (k, v) => `<i>${k}</i>${v}`;
  return [s('INSIDE', `${d.gw}×${d.gh}`), s('SIZE', `${d.w}×${d.h}`), (BOX_ACCEPT[d.accept] || BOX_ACCEPT.any)[0], '倉庫専用'].join(' · ');
}

// ------------------------------------------------------------ UI helper (InventoryUI)
/**
 * Ctrl+click in the stash: an item lying loose in the stash goes into the first stash box
 * that accepts it and has room; an item inside a box goes back out to the stash.
 * Returns true when the click was handled (moved, or refused with a toast).
 */
export function boxQuickMove(ui, it, toast) {
  if (!ui || ui.mode !== 'stash' || !it || isBox(it)) return false;
  const p = ui.profile, from = ui.locate(it);
  if (!from?.grid) return false;
  const boxes = installedBoxes(p);
  const inBox = boxes.find((o) => o.grid === from.grid);
  if (inBox) {
    if (ui.moveTo(it, from, () => ui.atomicAdd(p.stash, it))) { ui.sfx?.('itemDrop'); ui.changed(); }
    else toast?.('倉庫に空きがない', 'warn');
    return true;
  }
  if (from.grid !== p.stash) return false;
  const fits = boxes.filter((o) => boxAccepts(ITEMS[o.id].accept, it));
  if (!fits.length) return false;   // no matching box → let the normal click happen
  // specialised boxes first, the general container last
  fits.sort((a, b) => (ITEMS[a.id].accept === 'any') - (ITEMS[b.id].accept === 'any'));
  for (const o of fits) {
    if (ui.moveTo(it, from, () => ui.atomicAdd(o.grid, it))) {
      ui.sfx?.('zip');
      toast?.(`${ITEMS[it.id].short || ITEMS[it.id].name} → ${ITEMS[o.id].short}`, 'good');
      ui.changed();
      return true;
    }
  }
  toast?.('対応するボックスに空きがない', 'warn');
  return true;
}

/** Context-menu entry for boxQuickMove: [label, en, value] or null when it wouldn't apply. */
export function boxMenuLabel(ui, it) {
  if (!ui || ui.mode !== 'stash' || !it || isBox(it)) return null;
  const p = ui.profile, from = ui.locate(it);
  if (!from?.grid) return null;
  const boxes = installedBoxes(p);
  const inBox = boxes.find((o) => o.grid === from.grid);
  if (inBox) return ['倉庫へ取り出す', 'TO STASH', 'Alt+クリック'];
  if (from.grid !== p.stash) return null;
  const fit = boxes.filter((o) => boxAccepts(ITEMS[o.id].accept, it) && o.grid.findSpot(it))
    .sort((a, b) => (ITEMS[a.id].accept === 'any') - (ITEMS[b.id].accept === 'any'))[0];
  return fit ? ['ボックスへ収納', 'TO BOX', ITEMS[fit.id].short] : null;
}

// ------------------------------------------------------------ icons
/** SVG icon (viewBox matches the outside footprint) for a stash box. */
export function boxIconSVG(d) {
  const col = d.color || '#5a4a2a';
  const W = 50 * (d.w || 1), H = 50 * (d.h || 1);
  const hl = 'rgba(255,255,255,0.2)', sh = 'rgba(0,0,0,0.42)';
  let body = '';
  switch (d.look) {
    case 'ammo': {   // olive steel can: lid seam, side latch, carry handle, cartridge stencil
      body = `<path d="M${W / 2 - 18} 13 v-6 h36 v6" fill="none" stroke="#2a3020" stroke-width="5" stroke-linejoin="round"/>
        <rect x="7" y="13" width="${W - 14}" height="${H - 20}" rx="3" fill="${col}"/>
        <rect x="7" y="13" width="${W - 14}" height="14" rx="3" fill="rgba(255,255,255,0.08)"/>
        <path d="M7 27 h${W - 14}" stroke="${sh}" stroke-width="2"/>
        <rect x="${W - 22}" y="20" width="9" height="16" rx="1.5" fill="#2a3020"/><rect x="${W - 20}" y="22" width="5" height="5" fill="#8a9468"/>
        <g fill="#d8c070" opacity="0.92">
          <rect x="22" y="45" width="8" height="26" rx="1"/><path d="M22 45 q4 -10 8 0 z"/>
          <rect x="35" y="45" width="8" height="26" rx="1"/><path d="M35 45 q4 -10 8 0 z"/>
          <rect x="48" y="45" width="8" height="26" rx="1"/><path d="M48 45 q4 -10 8 0 z"/>
        </g>
        <path d="M20 77 h40" stroke="#d8c070" stroke-width="2" opacity="0.7"/>
        <path d="M66 ${H - 16} h18 M66 ${H - 11} h12" stroke="${hl}" stroke-width="2"/>`;
      break;
    }
    case 'med': {   // pale hard case, green cross, two latches
      body = `<rect x="6" y="11" width="${W - 12}" height="${H - 18}" rx="7" fill="${col}"/>
        <rect x="6" y="11" width="${W - 12}" height="${H - 18}" rx="7" fill="none" stroke="rgba(0,0,0,0.25)" stroke-width="2"/>
        <path d="M${W / 2 - 14} 11 v-5 h28 v5" fill="none" stroke="#8a8e86" stroke-width="4"/>
        <path d="M8 34 h${W - 16}" stroke="rgba(0,0,0,0.22)" stroke-width="2"/>
        <rect x="16" y="29" width="10" height="10" rx="1.5" fill="#6d726a"/><rect x="${W - 26}" y="29" width="10" height="10" rx="1.5" fill="#6d726a"/>
        <circle cx="${W / 2}" cy="${H / 2 + 10}" r="22" fill="#2f7a55"/>
        <path d="M${W / 2 - 5} ${H / 2 - 4} h10 v9 h9 v10 h-9 v9 h-10 v-9 h-9 v-10 h9 z" fill="#eef2ea"/>`;
      break;
    }
    case 'parts': {   // gunmetal tool cabinet with drawers + a gear mark
      const rows = 5, top = 24, rh = (H - top - 12) / rows;
      let dr = '';
      for (let i = 0; i < rows; i++) {
        const y = top + i * rh;
        dr += `<rect x="12" y="${y + 2}" width="${W - 24}" height="${rh - 4}" rx="2" fill="rgba(255,255,255,0.06)" stroke="${sh}" stroke-width="1.5"/>
          <rect x="${W / 2 - 10}" y="${y + rh / 2 - 2}" width="20" height="4" rx="2" fill="#a8acaa"/>`;
      }
      body = `<rect x="6" y="10" width="${W - 12}" height="${H - 16}" rx="3" fill="${col}"/>
        <rect x="6" y="10" width="${W - 12}" height="12" rx="3" fill="#565e66"/>
        <path d="M${W / 2 - 16} 10 v-5 h32 v5" fill="none" stroke="#565e66" stroke-width="4"/>
        ${dr}
        <g transform="translate(${W - 24} 16)"><circle r="7" fill="none" stroke="#e0a040" stroke-width="3" stroke-dasharray="3 2.2"/><circle r="2.5" fill="#e0a040"/></g>`;
      break;
    }
    case 'safe': {   // heavy safe door: hinges, dial, handle, gold band
      body = `<rect x="6" y="6" width="${W - 12}" height="${H - 12}" rx="4" fill="${col}"/>
        <rect x="13" y="13" width="${W - 26}" height="${H - 26}" rx="3" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="2"/>
        <rect x="3" y="20" width="6" height="12" rx="1.5" fill="#55585c"/><rect x="3" y="${H - 32}" width="6" height="12" rx="1.5" fill="#55585c"/>
        <circle cx="${W / 2 - 4}" cy="${H / 2}" r="17" fill="#3a3e44" stroke="#c8a64a" stroke-width="3"/>
        <circle cx="${W / 2 - 4}" cy="${H / 2}" r="8" fill="#55595f"/>
        <path d="M${W / 2 - 4} ${H / 2 - 17} v6 M${W / 2 + 13} ${H / 2} h-6 M${W / 2 - 4} ${H / 2 + 17} v-6 M${W / 2 - 21} ${H / 2} h6" stroke="#c8a64a" stroke-width="2"/>
        <path d="M${W - 26} ${H / 2 - 12} v24" stroke="#a8acb0" stroke-width="5" stroke-linecap="round"/>
        <rect x="18" y="${H - 22}" width="${W - 36}" height="5" fill="#c8a64a" opacity="0.8"/>`;
      break;
    }
    case 'throw': {   // orange crate, three round cradles with grenade tops
      body = `<rect x="6" y="8" width="${W - 12}" height="${H - 16}" rx="5" fill="${col}"/>
        <rect x="6" y="8" width="${W - 12}" height="${H - 16}" rx="5" fill="none" stroke="${sh}" stroke-width="2"/>
        <path d="M10 22 h${W - 20}" stroke="rgba(0,0,0,0.35)" stroke-width="2"/>
        ${[0, 1, 2].map((i) => { const cy = 38 + i * ((H - 56) / 2); return `<circle cx="${W / 2}" cy="${cy}" r="10" fill="#2e2a22"/><circle cx="${W / 2}" cy="${cy}" r="7" fill="#556036"/><rect x="${W / 2 - 2}" y="${cy - 12}" width="4" height="5" fill="#b0a890"/>`; }).join('')}
        <rect x="14" y="12" width="${W - 28}" height="6" rx="1" fill="#e8b048" opacity="0.85"/>`;
      break;
    }
    default: {   // bulk: corrugated shipping container with corner castings + door bars
      let ribs = '';
      for (let x = 16; x < W - 12; x += 9) ribs += `<path d="M${x} 16 v${H - 32}" stroke="rgba(0,0,0,0.3)" stroke-width="3"/><path d="M${x + 3} 16 v${H - 32}" stroke="rgba(255,255,255,0.07)" stroke-width="2"/>`;
      body = `<rect x="5" y="10" width="${W - 10}" height="${H - 20}" rx="2" fill="${col}"/>
        ${ribs}
        <rect x="5" y="10" width="${W - 10}" height="6" fill="#3e3320"/><rect x="5" y="${H - 16}" width="${W - 10}" height="6" fill="#3e3320"/>
        ${[[5, 10], [W - 15, 10], [5, H - 20], [W - 15, H - 20]].map(([x, y]) => `<rect x="${x}" y="${y}" width="10" height="10" fill="#2a2216"/><rect x="${x + 3}" y="${y + 3}" width="4" height="4" fill="#5a4a2a"/>`).join('')}
        <path d="M${W - 52} 20 v${H - 40} M${W - 36} 20 v${H - 40}" stroke="#c9b27a" stroke-width="3"/>
        <rect x="${W - 56}" y="${H / 2 - 4}" width="8" height="8" fill="#c9b27a"/><rect x="${W - 40}" y="${H / 2 + 6}" width="8" height="8" fill="#c9b27a"/>
        <rect x="22" y="${H / 2 - 22}" width="64" height="44" rx="2" fill="rgba(0,0,0,0.35)"/>
        <text x="54" y="${H / 2 + 14}" text-anchor="middle" font-size="40" font-weight="900" fill="#e0a040" font-family="sans-serif">大</text>`;
    }
  }
  return `<svg class="gz-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
}

/** Cells used / available inside all boxes stored in `stash` ({used, cap}). */
export function boxCellsIn(p) {
  let used = 0, cap = 0;
  for (const g of boxGridsIn(p)) { used += usedCells(g); cap += g.w * g.h; }
  return { used, cap };
}

/**
 * 整理: loose stash items go into the matching specialised stash boxes (ammo box, med box …)
 * before the stash is re-packed. General-purpose boxes are left alone. Returns the number moved.
 */
export function stowIntoBoxes(ui) {
  if (!ui || ui.mode !== 'stash') return 0;
  const p = ui.profile;
  const boxes = installedBoxes(p).filter((o) => (ITEMS[o.id].accept || 'any') !== 'any');
  if (!boxes.length) return 0;
  let n = 0;
  for (const it of [...p.stash.items]) {
    if (isBox(it) || (it.grid && it.grid.items.length)) continue;
    for (const o of boxes) {
      if (!boxAccepts(ITEMS[o.id].accept, it)) continue;
      p.stash.remove(it);
      if (ui.atomicAdd(o.grid, it)) { n++; break; }
      p.stash.items.push(it);
    }
  }
  return n;
}
