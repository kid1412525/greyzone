// ============================================================
// GREYZONE — different rounds in one magazine (上から別の弾を足す).
// weapon.loaded = all rounds · weapon.ammoType = the round on top, fired next · weapon.under = [{ id, n }] what lies below it, bottom first (absent
// when everything is of one kind). `loaded` rules: code that only lowers it takes rounds from the top, loaded = 0 empties the magazine.
// Pure data, no imports.
// ============================================================

/** What is in the magazine, bottom first: [{ id, n }]. */
export function roundsOf(w) {
  let left = Math.max(0, w?.loaded | 0); const out = [];
  if (!left || !w.ammoType) return out;
  for (const u of w.under || []) { const n = Math.min(left, u.n); if (n > 0) { out.push({ id: u.id, n }); left -= n; } }
  if (left > 0) { const t = out[out.length - 1]; if (t && t.id === w.ammoType) t.n += left; else out.push({ id: w.ammoType, n: left }); }
  return out;
}
function put(w, L) {
  w.loaded = L.reduce((s, r) => s + r.n, 0); if (!L.length) { delete w.under; return; }
  w.ammoType = L[L.length - 1].id; if (L.length > 1) w.under = L.slice(0, -1); else delete w.under;
}
/** After rounds were fired: the kind below comes up. True when the next round is of another kind than before. */
export function settle(w) { if (!w.under) return false; const t = w.ammoType; put(w, roundsOf(w)); return w.ammoType !== t; }
/** n rounds of `id` on top. */
export function addRounds(w, id, n) {
  if (!(n > 0)) return; const L = roundsOf(w), t = L[L.length - 1];
  if (t?.id === id) t.n += n; else L.push({ id, n }); put(w, L);
}
/** Take the n topmost rounds out → [{ id, n }], bottom first (so that addRounds in this order puts them back). */
export function takeTop(w, n) {
  const L = roundsOf(w), out = [];
  while (n > 0 && L.length) { const t = L[L.length - 1], k = Math.min(n, t.n); out.unshift({ id: t.id, n: k }); t.n -= k; n -= k; if (!t.n) L.pop(); }
  put(w, L); return out;
}
export const isMixed = (w) => roundsOf(w).length > 1;
/** Would loading `id` do anything? Room for it on top, or a full magazine that is not all of that kind (it is emptied first). */
export const canLoad = (w, id, mag) => (w.loaded || 0) < mag || w.ammoType !== id || isMixed(w);
/** A full magazine with other rounds in it has to be emptied before `id` goes in. */
export const mustEmpty = (w, id, mag) => (w.loaded || 0) >= mag && (w.ammoType !== id || isMixed(w));
