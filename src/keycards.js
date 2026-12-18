// ============================================================
// GREYZONE — カードキー一括 (key pouch): one of each keycard you own goes into the key pouch.
// Sources: the stash, stash boxes and any key case / bag stored in them. Cards already in the
// pouch are skipped; the copy with the most uses left is taken. Costliest cards first, so a
// small pouch gets the valuable ones.
// ============================================================
import { ITEMS } from './items.js';
import { stashGrids } from './stash-box.js';

const isCard = (it) => !!ITEMS[it?.id]?.card;

/** Move one of each owned keycard into profile.keys. → { moved: [names], full: bool } */
export function fillCards(p) {
  const res = { moved: [], full: false };
  if (!p?.keys) return res;
  const have = new Set(p.keys.items.filter(isCard).map((it) => it.id));
  const found = new Map();   // id → [{ it, g }]
  const walk = (g) => {
    if (!g) return;
    for (const it of g.items) {
      if (isCard(it) && !have.has(it.id)) { if (!found.has(it.id)) found.set(it.id, []); found.get(it.id).push({ it, g }); }
      if (it.grid) walk(it.grid);
    }
  };
  for (const g of stashGrids(p)) walk(g);
  const ids = [...found.keys()].sort((a, b) => (ITEMS[b].price || 0) - (ITEMS[a].price || 0));
  for (const id of ids) {
    const best = found.get(id).sort((a, b) => (b.it.uses ?? 0) - (a.it.uses ?? 0))[0];
    const { it, g } = best, sx = it.x, sy = it.y, srot = it.rot;
    g.remove(it);
    if (p.keys.autoAdd(it)) { res.moved.push(ITEMS[id].short || ITEMS[id].name); continue; }
    Object.assign(it, { x: sx, y: sy, rot: srot });
    if (!g.place(it, sx, sy, srot)) g.items.push(it);
    res.full = true;
  }
  return res;
}

/** Toast text for a fillCards result (null when nothing happened). */
export function fillCardsMsg(r, auto = false) {
  if (!r.moved.length) return r.full ? '鍵ポーチに空きがない' : null;
  return `${auto ? '出撃前に' : ''}カードキー ${r.moved.length}枚を鍵ポーチへ（${r.moved.join('・')}）${r.full ? ' ・ 空き不足で一部入らず' : ''}`;
}
