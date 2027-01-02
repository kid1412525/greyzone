// ============================================================
// GREYZONE — the tab ランキング of the hideout: the online table, the ranked match, the own numbers. Not there while src/online/config.js is empty.
// ============================================================
import { fmt, esc, toast, uiConfirm } from './inventory-ui.js';
import { ensureSeason, rollSeason, seasonInfo, seasonNo, seasonScore } from '../seasons.js';
import { netWorth } from '../stash-box.js';
import { ranked, rankOf } from '../ranked.js';
import { me, join, leave, submit, top, hunts, KINDS, NEW_KINDS } from '../online/rank.js';
import { MAPS } from '../maps/index.js';
import { RAID_TIERS, BOSS_RAID_TIERS } from '../high-rate.js';
import { BR_RULES } from '../boss-rules.js';

let hMap = 'outskirts', hTier = 'normal';
const time = (t) => `${Math.floor(t / 600)}:${String(Math.floor(t / 10) % 60).padStart(2, '0')}.${t % 10}`;
const huntBar = () => `<div class="gz-or-kinds">${Object.values(MAPS).filter((m) => m.id !== 'range').map((m) => `<button data-or-map="${m.id}" class="${m.id === hMap ? 'on' : ''}">${esc(m.name)}</button>`).join('')}</div><div class="gz-or-kinds">${BOSS_RAID_TIERS.map((t) => `<button data-or-tier="${t}" class="${t === hTier ? 'on' : ''}">${RAID_TIERS[t].jp}</button>`).join('')}</div><small class="gz-or-hn">ボスレイドで3体すべてを倒すまでの時間。+% は選んだ追加条件。${BR_RULES[hMap] ? 'この区域は、今のボスの編成になってからの記録だけを送る。' : ''}</small>`;
const ALL = ['asset', 'rank', 'cash'];   // shown side by side (まとめて)
let kind = 'all', old = false;   // old: the server does not know NEW_KINDS yet
const val = (k, v) => { const u = KINDS.find((x) => x[0] === k)[2]; if (k === 'rank') { const r = rankOf(v); return `<u style="color:${r.color}">${r.name}</u> ${fmt(v)}`; } return u === '₵' ? `₵ ${fmt(v)}` : `${fmt(v)} ${u}`; };

/** ランクマッチの現在地. */
function rankedHTML(p) {
  const k = ranked(p), r = rankOf(k.rp), f = r.next ? (k.rp - r.from) / (r.next - r.from) : 1;
  return `<h5 class="gz-ss-h">ランクマッチ<em>RANKED</em><small>出撃画面でオン・オフを切り替える</small></h5>
    <div class="gz-rk" style="--c:${r.color}"><b>${r.name}</b><i>${fmt(k.rp)} RP</i><div><u style="width:${(f * 100).toFixed(1)}%"></u></div><small>${r.next ? `次まで ${fmt(r.next - k.rp)} RP` : '最上位'} · ${k.games} 戦 ${k.wins} 脱出 · 最高 ${fmt(k.best)} RP</small></div>`;
}
/** The tab ランキング of the hideout: the online table on the left, where I stand on the right. */
export function mountRanking(body, hideout) {
  const p = hideout.profile; rollSeason(p); const s = ensureSeason(p), si = seasonInfo(s.n);
  const day = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; }, line = (jp, v) => `<div class="gz-ss-br"><span>${jp}</span><i></i><b>${v}</b></div>`;
  body.innerHTML = `<div class="gz-record gz-rkp"><div class="gz-rec-head"><b>ランキング</b><em>RANKING</em><span>第${seasonNo(s.n)}シーズン「${esc(si.jp)}」 ${day(si.start)} – ${day(si.end - 1)}</span></div>
    <div class="gz-rkp-g"><section class="gz-panel gz-or"></section><section class="gz-panel gz-rkp-me">${rankedHTML(p)}
      <h5 class="gz-ss-h">自分の成績<em>MY RECORD</em></h5><div class="gz-ss-brs">${line('総資産', `₵ ${fmt(netWorth(p))}`)}${line('現金', `₵ ${fmt(p.money)}`)}${line('シーズンスコア', `${fmt(seasonScore(p))} pt`)}${line('最高収益（1出撃）', `₵ ${fmt(s.stats.bestHaul)}`)}${line('撃破', `${fmt(s.stats.kills)} 人`)}${line('ボス', `${fmt(s.stats.boss)} 体`)}${line('脱出', `${fmt(s.stats.extracts)} 回`)}</div></section></div></div>`;
  const pane = body.querySelector('.gz-or');
  let turn = 0;
  const table = async () => {
    const my = ++turn, list = pane.querySelector('.gz-or-list'); if (!list) return;
    list.innerHTML = '<div class="gz-ss-none">読み込み中…</div>';
    try {
      list.classList.toggle('gz-or-all', kind === 'all');
      if (kind === 'all') {
        const L = await Promise.all(ALL.map((k) => top(ensureSeason(p).n, k))); if (my !== turn || !list.isConnected) return;
        list.innerHTML = ALL.map((k, i) => `<div><h6>${KINDS.find((x) => x[0] === k)[1]}</h6>${L[i].length ? L[i].map((r) => `<div class="gz-ss-row${r.you ? ' you' : ''}${r.rank <= 3 ? ` top${r.rank}` : ''}" title="${esc(r.name)}"><b>${+r.rank}</b><span>${esc(r.name)}</span><i>${val(k, r.value)}</i></div>`).join('') : '<div class="gz-ss-none">まだ誰もいない</div>'}</div>`).join('');
        return;
      }
      const rows = await (kind === 'hunt' ? hunts(ensureSeason(p).n, hMap, hTier) : top(ensureSeason(p).n, kind)); if (my !== turn || !list.isConnected) return;
      list.innerHTML = rows.length ? rows.map((r) => `<div class="gz-ss-row${r.you ? ' you' : ''}${r.rank <= 3 ? ` top${r.rank}` : ''}"><b>${+r.rank}</b><span>${esc(r.name)}</span><small>${r.you ? 'あなた' : ''}</small><i>${kind === 'hunt' ? `${+r.pay ? `<u>+${+r.pay}%</u> ` : ''}${time(+r.value)}` : val(kind, +r.value)}</i></div>`).join('') : '<div class="gz-ss-none">まだ誰も載っていない。最初の一人になれる。</div>';
    } catch (e) { if (e.old && !old && kind !== 'hunt') { old = true; kind = 'score'; draw(); return; } if (my === turn) list.innerHTML = `<div class="gz-ss-none">${esc(e.message)}<br><button class="gz-btn" data-or-again>もう一度</button></div>`; }
  };
  const draw = () => {
    const who = me();
    pane.innerHTML = `<div class="gz-or-kinds">${[...(old ? [] : [['all', 'まとめて']]), ...KINDS.filter(([k]) => !old || !NEW_KINDS.includes(k))].map(([k, jp]) => `<button data-or-kind="${k}" class="${k === kind ? 'on' : ''}">${jp}</button>`).join('')}</div><div class="gz-or-hunt">${kind === 'hunt' ? huntBar() : ''}</div>
      <div class="gz-ss-board gz-or-list"></div>
      <form class="gz-or-me"><label>${who ? '表示名' : '名前を決めると参加できる'}<input name="n" maxlength="12" autocomplete="off" spellcheck="false" placeholder="2〜12文字" value="${esc(who?.name || '')}"></label>
        <button class="gz-btn${who ? '' : ' gz-btn-primary'}">${who ? '名前を変える' : '参加する'}</button>${who ? '<button type="button" class="gz-btn" data-or-leave>参加をやめる</button>' : ''}
        <small>送るのは名前・今シーズンの成績・総資産・現金・討伐タイムだけ。本名は使わない。</small></form>`;
    table();
  };
  pane.addEventListener('keydown', (e) => e.stopPropagation());      // typing a name must not trigger the keys of the hideout
  pane.addEventListener('click', async (e) => {
    const k = e.target.closest('[data-or-kind]'); if (k) { hideout.sfx('uiClick'); kind = k.dataset.orKind; for (const b of pane.querySelectorAll('[data-or-kind]')) b.classList.toggle('on', b === k); pane.querySelector('.gz-or-hunt').innerHTML = kind === 'hunt' ? huntBar() : ''; table(); return; }
    const h = e.target.closest('[data-or-map],[data-or-tier]'); if (h) { hideout.sfx('uiClick'); hMap = h.dataset.orMap || hMap; hTier = h.dataset.orTier || hTier; pane.querySelector('.gz-or-hunt').innerHTML = huntBar(); table(); return; }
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
  if (me()) submit(p).then(table).catch(() => { /* the table itself says when the server is away */ });
}
