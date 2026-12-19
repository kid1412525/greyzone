// ============================================================
// GREYZONE — 鍵・カード一括 (key pouch): one of each key / keycard you own goes into the key pouch.
// Sources: the stash, stash boxes and any key case / bag stored in them. Costliest cards first,
// so a small pouch gets the valuable ones.
// Duplicates: worn copies are used up first — the pouch keeps the copy with the FEWEST uses left (耐久).
// A fresher card in the pouch is swapped for a more worn copy from the stash, and extra copies of the
// same card in the pouch are moved back to the stash.
// ============================================================
import { ITEMS } from './items.js';
import { stashGrids } from './stash-box.js';

const isCard = (it) => ITEMS[it?.id]?.type === 'key';   // keys and keycards (cases are type 'case')
const usesOf = (it) => it.uses ?? ITEMS[it.id]?.uses ?? 0;

/** Put `it` back where it was in grid g (or anywhere in g). */
const putBack = (g, it, x, y, rot) => { if (!g.place(it, x, y, rot) && !g.autoAdd(it)) g.items.push(it); };

/** Move one of each owned key / keycard into profile.keys. → { moved: [names], swapped: [names], kicked: n, full: bool } */
export function fillCards(p) {
  const res = { moved: [], swapped: [], kicked: 0, full: false };
  if (!p?.keys) return res;
  const K = p.keys, grids = stashGrids(p);
  const name = (id) => ITEMS[id].short || ITEMS[id].name;

  // 1) pouch duplicates: keep the most worn card (fewest uses left), the rest go back to the stash
  const inPouch = new Map();   // id → kept card in the pouch
  for (const it of [...K.items].filter(isCard).sort((a, b) => usesOf(a) - usesOf(b))) {
    if (!inPouch.has(it.id)) { inPouch.set(it.id, it); continue; }
    K.remove(it);
    if (grids.some((g) => g.autoAdd(it))) res.kicked++;
    else { putBack(K, it, it.x, it.y, it.rot); res.full = true; }
  }

  // 2) every copy in the stash / boxes / cases
  const found = new Map();   // id → [{ it, g }]
  const walk = (g) => {
    if (!g) return;
    for (const it of g.items) {
      if (isCard(it)) { if (!found.has(it.id)) found.set(it.id, []); found.get(it.id).push({ it, g }); }
      if (it.grid) walk(it.grid);
    }
  };
  for (const g of grids) walk(g);

  const ids = [...found.keys()].sort((a, b) => (ITEMS[b].price || 0) - (ITEMS[a].price || 0));
  for (const id of ids) {
    const best = found.get(id).sort((a, b) => usesOf(a.it) - usesOf(b.it))[0];   // most worn copy first
    const { it, g } = best, sx = it.x, sy = it.y, srot = it.rot;
    const cur = inPouch.get(id);
    if (cur) {
      // 3) swap: the more worn stash copy takes the fresher pouch card's place, the fresher one goes where it was
      if (usesOf(it) >= usesOf(cur)) continue;
      const px = cur.x, py = cur.y, prot = cur.rot;
      K.remove(cur); g.remove(it);
      if (!K.place(it, px, py, prot) && !K.autoAdd(it)) { putBack(K, cur, px, py, prot); putBack(g, it, sx, sy, srot); res.full = true; continue; }
      putBack(g, cur, sx, sy, srot);
      res.swapped.push(name(id));
      continue;
    }
    g.remove(it);
    if (K.autoAdd(it)) { res.moved.push(name(id)); continue; }
    putBack(g, it, sx, sy, srot);
    res.full = true;
  }
  return res;
}

/** Toast text for a fillCards result (null when nothing happened). */
export function fillCardsMsg(r, auto = false) {
  const parts = [];
  if (r.moved.length) parts.push(`鍵・カード ${r.moved.length}個を鍵ポーチへ（${r.moved.join('・')}）`);
  if (r.swapped.length) parts.push(`耐久の減ったものに入れ替え（${r.swapped.join('・')}）`);
  if (r.kicked) parts.push(`重複 ${r.kicked}個を倉庫へ`);
  if (!parts.length) return r.full ? '鍵ポーチに空きがない' : null;
  return `${auto ? '出撃前に' : ''}${parts.join(' ・ ')}${r.full ? ' ・ 空き不足で一部入らず' : ''}`;
}
