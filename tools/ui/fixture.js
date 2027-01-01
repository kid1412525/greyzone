// 撮影用の専用セーブ（ページの中で動く）。中級者くらいの持ち物をいつも同じに作る。本番のセーブとは別のブラウザ領域だけを書き換える。
export async function seed() {
  const g = window.game, M = await import('/src/inventory.js'), PR = await import('/src/progress.js'), P = g.profile, N = M.newItem;
  try { localStorage.setItem('greyzone_tutorial_v1', JSON.stringify({ lobby: true, raid: true, done: true })); } catch (e) { /* */ }
  g.tutorial?.endLobby?.(); g.tutorial?.dismissRaid?.();
  P.money = 2486300;
  let xp = 0; for (let L = 1; L < 24; L++) xp += PR.xpStep(L);
  PR.ensureProgress(P).xp = xp + Math.round(PR.xpStep(24) * 0.62);
  P.stash.items.length = 0; P.stash.cells?.fill?.(null); P.pockets.items.length = 0; P.secure.items.length = 0;
  const gun = (id, mods, ammo) => { const w = N(id); w.mods ||= {}; for (const k in mods) w.mods[k] = N(mods[k]); if (ammo) w.ammoType = ammo; w.loaded = 30; return w; };
  const ammo = Object.entries((await import('/src/items.js')).ITEMS).filter(([, d]) => d.type === 'ammo' && !d.retired), cal = (c, n) => ammo.filter(([, d]) => d.caliber === c).map(([k]) => k)[n];
  P.equip.primary = gun('w_kr556', { sight: 'md_reddot' }, cal('5.56', 1)); P.equip.secondary = gun('w_px9', {}, cal('9x19', 1)); P.equip.secondary.loaded = 15;
  P.equip.helmet = N('hm_fast'); P.equip.armor = N('ar_assault'); P.equip.armor.dur = Math.round(P.equip.armor.dur * 0.72); P.equip.rig = N('rig_assault'); P.equip.backpack = N('bp_raid');
  for (const [id, n] of [[cal('5.56', 1), 60], [cal('5.56', 1), 60], [cal('9x19', 1), 50], ['m_band', 2], ['m_kit', 1], ['t_frag', 2]]) P.equip.rig.grid.autoAdd(N(id, { count: n }));
  P.pockets.autoAdd(N('m_pain', { count: 1 }));
  for (const [id, n] of [['w_vk5'], ['w_s12'], ['w_hk416'], ['w_ssg08'], ['ar_plate'], ['hm_ball'], ['rig_tac'], ['bp_tac'], [cal('5.56', 2), 60], [cal('5.56', 1), 60], [cal('9x19', 0), 50], [cal('7.62', 1), 40], ['m_kit', 1], ['m_kit', 1], ['m_surg', 1], ['m_band', 3], ['m_stim', 1], ['t_frag', 2], ['t_smoke', 2], ['t_flash', 2], ['l_gpu', 1], ['l_gpu', 1], ['l_watch', 1], ['l_gold', 1], ['l_wire', 2], ['l_tape', 2], ['l_bolts', 3], ['md_holo', 1], ['md_4x', 1]]) { try { const it = N(id, n ? { count: n } : {}); if (M.default !== 0 && it) P.stash.autoAdd(it); } catch (e) { /* この版に無い品は飛ばす */ } }
  P.stats.raids = 46; P.stats.survived = 22; P.stats.deaths = 24; P.stats.kills = 138;
  localStorage.setItem('greyzone_map', 'harbor'); localStorage.setItem('greyzone_raid_tier', 'normal');
  P.save(); return { money: P.money, lv: PR.playerLevel(P), stash: P.stash.items.length, gear: P.gearValue(), entry: P.entryValue() };
}
/** 文字切れ・はみ出し・重なりの検査。sel: 調べる範囲。 */
export function audit(sel = 'body', over = '') {
  const W = innerWidth, H = innerHeight, bad = [], vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && +s.opacity > 0.05 && r.bottom > 0 && r.top < H && r.right > 0 && r.left < W; };
  const name = (e) => `${e.tagName.toLowerCase()}.${String(e.className?.baseVal ?? e.className).split(' ').slice(0, 2).join('.')}「${(e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24)}」`;
  for (const root of document.querySelectorAll(sel)) for (const e of root.querySelectorAll('*')) {
    if (!vis(e)) continue; const s = getComputedStyle(e), own = [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()), r = e.getBoundingClientRect();
    if (own && /hidden|clip/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 1) bad.push(`切れ ${name(e)} ${e.scrollWidth}>${e.clientWidth}`);
    if (own && parseFloat(s.fontSize) * (e.currentCSSZoom || 1) < 11) bad.push(`小さい ${name(e)} ${(parseFloat(s.fontSize) * (e.currentCSSZoom || 1)).toFixed(1)}px`);
    if (own || e.tagName === 'BUTTON') { let p = e.parentElement, scroll = false; while (p && p !== document.body) { if (/auto|scroll/.test(getComputedStyle(p).overflowY + getComputedStyle(p).overflowX)) { scroll = true; break; } p = p.parentElement; } if (!scroll && (r.right > W + 1 || r.left < -1 || r.bottom > H + 1 || r.top < -1)) bad.push(`画面外 ${name(e)} ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`); }
  }
  if (over) { const B = [...document.querySelectorAll(over)].filter(vis).map((e) => [e, e.getBoundingClientRect()]); for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const [a, p] = B[i], [b, q] = B[j]; if (a.contains(b) || b.contains(a)) continue; const w = Math.min(p.right, q.right) - Math.max(p.left, q.left), h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top); if (w > 2 && h > 2) bad.push(`重なり ${name(a)} × ${name(b)} ${Math.round(w)}x${Math.round(h)}`); } }
  return [...new Set(bad)].slice(0, 40);
}
