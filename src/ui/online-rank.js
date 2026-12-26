// ============================================================
// GREYZONE — the online table in 記録 → シーズン. It takes the place of the simulated one; a switch brings that back.
// Hidden completely while src/online/config.js is empty.
// ============================================================
import { fmt, esc, toast, uiConfirm } from './inventory-ui.js';
import { ensureSeason } from '../seasons.js';
import { rankOf } from '../ranked.js';
import { onlineReady, me, join, leave, submit, top, KINDS, NEW_KINDS } from '../online/rank.js';

let view = 'online', kind = 'asset', old = false;   // old: the server does not know NEW_KINDS yet
const val = (k, v) => { const u = KINDS.find((x) => x[0] === k)[2]; if (k === 'rank') { const r = rankOf(v); return `<u style="color:${r.color}">${r.name}</u> ${fmt(v)}`; } return u === '₵' ? `₵ ${fmt(v)}` : `${fmt(v)} ${u}`; };

/** wrap: the season panel. Called after every drawing of it. */
export function mountOnlineRank(wrap, hideout) {
  if (!onlineReady()) return;
  const box = wrap.querySelector('.gz-ss-board'), head = box?.previousElementSibling; if (!box || !head) return;
  const p = hideout.profile, bots = head.querySelector('small');
  const bar = document.createElement('div'); bar.className = 'gz-or-bar'; head.after(bar);
  const pane = document.createElement('div'); pane.className = 'gz-or'; box.after(pane);
  let turn = 0;
  const table = async () => {
    const my = ++turn, list = pane.querySelector('.gz-or-list'); if (!list) return;
    list.innerHTML = '<div class="gz-ss-none">読み込み中…</div>';
    try {
      const rows = await top(ensureSeason(p).n, kind); if (my !== turn || !list.isConnected) return;
      list.innerHTML = rows.length ? rows.map((r) => `<div class="gz-ss-row${r.you ? ' you' : ''}${r.rank <= 3 ? ` top${r.rank}` : ''}"><b>${+r.rank}</b><span>${esc(r.name)}</span><small>${r.you ? 'あなた' : ''}</small><i>${val(kind, +r.value)}</i></div>`).join('') : '<div class="gz-ss-none">まだ誰も載っていない。最初の一人になれる。</div>';
    } catch (e) { if (e.old && !old) { old = true; kind = 'score'; draw(); return; } if (my === turn) list.innerHTML = `<div class="gz-ss-none">${esc(e.message)}<br><button class="gz-btn" data-or-again>もう一度</button></div>`; }
  };
  const draw = () => {
    const on = view === 'online', who = me();
    box.hidden = on; pane.hidden = !on; if (bots) bots.hidden = on;
    bar.innerHTML = `<div><button data-or-view="online" class="${on ? 'on' : ''}">オンライン</button><button data-or-view="bots" class="${on ? '' : 'on'}">模擬（報酬用）</button></div>`;
    if (!on) return;
    pane.innerHTML = `<div class="gz-or-kinds">${KINDS.filter(([k]) => !old || !NEW_KINDS.includes(k)).map(([k, jp]) => `<button data-or-kind="${k}" class="${k === kind ? 'on' : ''}">${jp}</button>`).join('')}</div>
      <div class="gz-ss-board gz-or-list"></div>
      <form class="gz-or-me"><label>${who ? '表示名' : '名前を決めると参加できる'}<input name="n" maxlength="12" autocomplete="off" spellcheck="false" placeholder="2〜12文字" value="${esc(who?.name || '')}"></label>
        <button class="gz-btn${who ? '' : ' gz-btn-primary'}">${who ? '名前を変える' : '参加する'}</button>${who ? '<button type="button" class="gz-btn" data-or-leave>参加をやめる</button>' : ''}
        <small>送るのは名前・今シーズンの成績・総資産・現金だけ。本名は使わない。</small></form>`;
    table();
  };
  bar.addEventListener('click', (e) => { const b = e.target.closest('[data-or-view]'); if (!b) return; hideout.sfx('uiClick'); view = b.dataset.orView; draw(); });
  pane.addEventListener('keydown', (e) => e.stopPropagation());      // typing a name must not trigger the keys of the hideout
  pane.addEventListener('click', async (e) => {
    const k = e.target.closest('[data-or-kind]'); if (k) { hideout.sfx('uiClick'); kind = k.dataset.orKind; for (const b of pane.querySelectorAll('[data-or-kind]')) b.classList.toggle('on', b === k); table(); return; }
    if (e.target.closest('[data-or-again]')) { table(); return; }
    if (!e.target.closest('[data-or-leave]')) return;
    if (!await uiConfirm('オンラインのランキングから外れますか？', { title: '参加をやめる', titleEn: 'LEAVE RANKING', ok: '外れる', danger: true, sub: 'サーバーにある名前と成績を消す。手元のセーブはそのまま残る。' })) return;
    try { await leave(); toast('ランキングから外れた', 'good'); draw(); } catch (err) { toast(err.message, 'bad'); }
  });
  pane.addEventListener('submit', async (e) => {
    e.preventDefault(); const b = e.target.querySelector('button'), first = !me(); if (b.disabled) return; b.disabled = true;
    try { const w = await join(p, e.target.n.value); toast(first ? `「${w.name}」で参加した` : `表示名を「${w.name}」に変えた`, 'good'); draw(); } catch (err) { toast(err.message, 'bad'); b.disabled = false; }
  });
  draw();
  if (view === 'online' && me()) submit(p).then(table).catch(() => { /* the table itself says when the server is away */ });
}
