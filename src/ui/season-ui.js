// ============================================================
// GREYZONE — season UI: 記録 tab panels (season score / leaderboard /
// rewards / history, weapon mastery list), the end-of-season choice
// dialog (WIPE with backup + double confirmation, or CONTINUE) and the
// season line on the raid result screen.
// ============================================================
import { ranked, rankOf } from '../ranked.js';
import { ITEMS } from '../items.js';
import { fmt, esc, toast, uiConfirm } from './inventory-ui.js';
import { itemIcon } from './icons.js';
import { skinDef, skinSwatch } from '../skins.js';
import { mountOnlineRank } from './online-rank.js';
import { seasonNo,
  ensureSeason, rollSeason, seasonInfo, seasonNow, seasonFrac, scoreBreakdown, leaderboard, RANK_TIERS, rankTier, rankRewardOf, wipeRewardOf,
  starBonus, MAX_STARS, RIVAL_COUNT, resolveContinue, backupProfile, applyWipe, listBackups, readBackup, restoreBackup, downloadJSON,
} from '../seasons.js';
import { masteryList, masteryInfo, perkText, badgeTier, BADGE, MASTERY_SKINS, MASTERY_MAX, setMasteryToast, bindMasteryGame, ensureMastery } from '../mastery.js';

setMasteryToast((msg, kind) => toast(msg, kind));

const DAY = 86400000;
const left = (ms) => { ms = Math.max(0, ms); const d = Math.floor(ms / DAY), h = Math.floor((ms % DAY) / 3600000); return d ? `${d}日 ${h}時間` : `${h}時間 ${Math.floor((ms % 3600000) / 60000)}分`; };
const ymd = (t) => { const d = new Date(t); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`; };
const stars = (n) => `<span class="gz-ss-stars" title="古参の星 VETERAN STARS">${Array.from({ length: MAX_STARS }, (_, i) => `<i class="${i < n ? 'on' : ''}">★</i>`).join('')}</span>`;
const titleChip = (t) => (t ? `<span class="gz-ss-tchip gz-tier-${t.tier}">称号「${esc(t.jp)}」</span>` : '');
const skinChip = (id) => { const S = skinDef(id); return S ? `<span class="gz-ss-skchip"><i style="background-image:url(${skinSwatch(id)})"></i>スキン「${esc(S.name)}」</span>` : ''; };

// ------------------------------------------------------------ hideout hooks
let snoozed = false;   // "後で決める": don't re-prompt until the next raid ends
/** Hideout.show(): roll the season and prompt the end-of-season choice if one is pending. */
export function seasonOnShow(hideout) {
  const game = hideout?.game, p = game?.profile;
  if (!p) return;
  bindMasteryGame(game);
  ensureMastery(p);
  if (rollSeason(p)) { try { game.saveProfile?.(); } catch (e) { /* */ } }
  if (ensureSeason(p).pending && !snoozed && hideout.mode === 'menu') setTimeout(() => { if (hideout.mode === 'menu' && !document.querySelector('.gz-ss-modal')) openSeasonEnd(hideout); }, 400);
}

/** 記録 tab: season panel + mastery panel right under the record header. */
export function mountSeason(body, hideout) {
  const p = hideout.profile;
  bindMasteryGame(hideout.game);
  rollSeason(p);
  const host = body.querySelector('.gz-record') || body;
  const wrap = document.createElement('div');
  wrap.className = 'gz-ss-wrap';
  const head = host.querySelector('.gz-rec-head');
  if (head) head.after(wrap); else host.prepend(wrap);
  const render = () => {
    wrap.innerHTML = seasonPanelHTML(p) + masteryPanelHTML(p);
    mountOnlineRank(wrap, hideout);
    const me = wrap.querySelector('.gz-ss-row.you');
    const box = wrap.querySelector('.gz-ss-board');
    // the player's row is sticky → measure its slot from the previous row
    if (me && box) requestAnimationFrame(() => { const pr = me.previousElementSibling, top = pr ? pr.offsetTop + pr.offsetHeight : 0; box.scrollTop = Math.max(0, top - box.clientHeight / 2 + me.offsetHeight / 2); });
  };
  render();
  const s = ensureSeason(p), rank = leaderboard(p).find((r) => r.you).rank;
  if (s.lastRank !== rank) { s.lastRank = rank; try { hideout.game.saveProfile?.(); } catch (e) { /* */ } }
  wrap.addEventListener('click', async (e) => {
    if (e.target.closest('[data-ss-decide]')) { hideout.sfx('uiClick'); openSeasonEnd(hideout); return; }
    const dl = e.target.closest('[data-ss-dl]');
    if (dl) { const json = readBackup(dl.dataset.ssDl); if (json) downloadJSON(json, `${dl.dataset.ssDl}.json`); else toast('バックアップが見つからない', 'warn'); return; }
    const rs = e.target.closest('[data-ss-restore]');
    if (rs) {
      hideout.sfx('uiClick');
      const ok = await uiConfirm('このバックアップから復元しますか？', { title: 'バックアップから復元', titleEn: 'RESTORE BACKUP', ok: '復元 / RESTORE', danger: true, sub: '現在のデータは復元前に自動でバックアップされる。' });
      if (!ok) return;
      if (restoreBackup(hideout.game, rs.dataset.ssRestore)) { toast('バックアップから復元した', 'good'); hideout.show(); } else toast('復元に失敗した', 'warn');
    }
  });
}

// ------------------------------------------------------------ season panel
function seasonPanelHTML(p) {
  const s = ensureSeason(p), si = seasonInfo(s.n), now = seasonNow();
  const b = scoreBreakdown(p), board = leaderboard(p), me = board.find((r) => r.you);
  const delta = s.lastRank ? s.lastRank - me.rank : 0;
  const msLeft = si.end - now, soon = msLeft < 3 * DAY;
  const tier = rankTier(me.rank), rr = rankRewardOf(s.n, me.rank), wr = wipeRewardOf(s.n, s.stars), sb = starBonus(s.stars);
  const rows = b.rows.map((r) => `<div class="gz-ss-br"><span>${r.jp}<em>${r.en}</em></span><i>${r.v}</i><b>${fmt(r.pts)}</b></div>`).join('');
  const boardHTML = board.map((r) => `<div class="gz-ss-row${r.you ? ' you' : ''}${r.rank <= 3 ? ` top${r.rank}` : ''}">
      <b>${r.rank}</b><span>${esc(r.call)}<em>${esc(r.jp)}</em></span><small>${r.style ? r.style[0] : '—'}</small><i>${fmt(r.score)}</i></div>`).join('');
  const tiers = RANK_TIERS.map((t, i) => {
    const lo = i ? RANK_TIERS[i - 1].max + 1 : 1, hi = t.max === Infinity ? RIVAL_COUNT + 1 : t.max;
    return `<div class="gz-ss-tier${t === tier ? ' on' : ''}"><span>${lo === hi ? `${lo}位` : `${lo}–${hi}位`}</span><b class="gz-tier-${t.tier}">${t.tier ? `称号「第${seasonNo(s.n)}シーズン ${t.jp}」` : '—'}</b><i>₵ ${fmt(t.money)}</i></div>`;
  }).join('');
  const hist = s.history.length ? s.history.map((h) => `<div class="gz-ss-hist">
      <b>第${seasonNo(h.n)}シーズン</b><span>「${esc(h.jp)}」<em>${esc(h.en)}</em></span><i>#${h.rank}<small>/${h.of}</small></i><i>${fmt(h.score)} pt</i>
      <span class="gz-ss-choice ${h.choice}">${h.choice === 'wipe' ? 'ワイプ' : h.choice === 'auto' ? '継続（自動）' : '継続'}</span><small>${h.title ? esc(h.title) : ''}</small></div>`).join('')
    : '<div class="gz-ss-none">まだ終了したシーズンはない</div>';
  const bks = listBackups();
  const bkHTML = bks.length ? bks.map((k) => `<div class="gz-ss-bk"><span>${ymd(k.at)} · ${esc(k.label)}</span><small>${fmt(k.bytes / 1024)} KB</small>
      <button class="gz-btn" data-ss-dl="${esc(k.key)}">ダウンロード</button><button class="gz-btn" data-ss-restore="${esc(k.key)}">復元</button></div>`).join('') : '';
  const P = s.pending;
  return `<section class="gz-panel gz-ss-panel">
    <header class="gz-ph"><span class="gz-ph-jp">シーズン</span><span class="gz-ph-en">SEASON ${seasonNo(s.n)}</span>
      <span class="gz-ph-extra">${ymd(si.start)} – ${ymd(si.end - 1)} · 残り <b class="${soon ? 'gz-ss-soon' : ''}">${left(msLeft)}</b></span></header>
    <div class="gz-pb">
      ${P ? `<div class="gz-ss-pending"><b>第${seasonNo(P.n)}シーズン「${esc(P.jp)}」が終了した</b><span>最終順位 #${P.rank} / ${P.of} · ${fmt(P.score)} pt — ワイプするか継続するかを選んで報酬を受け取る</span><button class="gz-btn gz-btn-primary" data-ss-decide>選択する / DECIDE</button></div>` : ''}
      ${soon ? `<div class="gz-ss-warn">シーズン終了まで残り ${left(msLeft)} — 終了後にワイプ（初期化）か継続かを選択できる（自動でワイプされることはない）</div>` : ''}
      <div class="gz-ss-grid">
        <div class="gz-ss-left">
          <div class="gz-ss-hero">
            <div class="gz-ss-name"><small>第${seasonNo(s.n)}シーズン</small><b>「${esc(si.jp)}」</b><em>${esc(si.en)}</em>
              <div class="gz-meter"><i style="width:${(seasonFrac(s.n) * 100).toFixed(1)}%"></i></div></div>
            <div class="gz-ss-big"><span>シーズンスコア<em>SCORE</em></span><b>${fmt(b.total)}</b></div>
            <div class="gz-ss-big"><span>順位<em>RANK</em></span><b>#${me.rank}<small>/${board.length}</small></b>${delta ? `<i class="${delta > 0 ? 'up' : 'down'}">${delta > 0 ? '▲' : '▼'}${Math.abs(delta)}</i>` : ''}</div>
          </div>
          ${rankedHTML(p)}
          <h5 class="gz-ss-h">スコア内訳<em>SCORE BREAKDOWN</em></h5>
          <div class="gz-ss-brs">${rows}<div class="gz-ss-br total"><span>合計<em>TOTAL</em></span><i></i><b>${fmt(b.total)}</b></div></div>
          <h5 class="gz-ss-h">シーズン報酬<em>REWARDS</em><small>現在の順位: ${tier.jp}</small></h5>
          <div class="gz-ss-tiers">${tiers}</div>
          <div class="gz-ss-wipe"><b>ワイプ報酬<em>WIPE BONUS</em></b>
            <div>${titleChip(wr.title)}${skinChip(wr.skin)}<span class="gz-ss-skchip">古参の星 ${stars(wr.star)}</span></div>
            <small>シーズン終了時にワイプ（初期化）を選ぶと、順位報酬に加えて獲得。古参の星1つごとに 熟練度XP +5% · ワイプ後の初期資金 +₵25,000（最大${MAX_STARS}）。</small></div>
        </div>
        <div class="gz-ss-right">
          <h5 class="gz-ss-h">ランキング<em>LEADERBOARD</em><small>オフライン — 他のオペレーターは模擬</small></h5>
          <div class="gz-ss-board">${boardHTML}</div>
          <div class="gz-ss-me">古参の星 ${stars(s.stars)}<small>熟練度XP +${Math.round(sb.masteryXP * 100)}% · ワイプ ${s.wipes} 回</small></div>
        </div>
      </div>
      <h5 class="gz-ss-h">過去のシーズン<em>HISTORY</em></h5>
      <div class="gz-ss-hists">${hist}</div>
      ${bkHTML ? `<h5 class="gz-ss-h">バックアップ<em>BACKUPS</em><small>ワイプ前に自動保存（最新3件）</small></h5><div class="gz-ss-bks">${bkHTML}</div>` : ''}
    </div>
  </section>`;
}

// ------------------------------------------------------------ mastery panel
function masteryPanelHTML(p) {
  const list = masteryList(p);
  const have = new Set(list.map((m) => m.id));
  const all = [...list, ...Object.keys(ITEMS).filter((id) => ITEMS[id].type === 'weapon' && !ITEMS[id].retired && !have.has(id)).map((id) => ({ ...masteryInfo(p, id), name: ITEMS[id].name, short: ITEMS[id].short || ITEMS[id].name, tier: 0 }))];
  const cards = all.map((m) => `<div class="gz-ms-card${m.xp > 0 ? '' : ' zero'}">
      <div class="gz-ms-ic">${itemIcon(m.id)}</div>
      <div class="gz-ms-main"><div class="gz-ms-top"><b>${esc(m.short)}</b>${m.tier ? `<i class="gz-ms-badge gz-tier-${m.tier}" title="${BADGE[m.tier][0]} ${BADGE[m.tier][1]}">${BADGE[m.tier][0]}</i>` : ''}<span>Lv.${m.level}<small>/${MASTERY_MAX}</small></span></div>
        <div class="gz-meter"><i style="width:${(m.frac * 100).toFixed(1)}%"></i></div>
        <small>${m.need ? `${fmt(m.cur)} / ${fmt(m.need)} XP` : 'MAX'}</small><small class="gz-ms-perk">${m.level > 1 ? perkText(m.level) : '特典は Lv.2 から'}</small></div></div>`).join('');
  const owned = new Set(p.skins || []);
  const rewards = MASTERY_SKINS.map((u) => { const S = skinDef(u.skin); return `<div class="gz-ms-rw${owned.has(u.skin) ? ' on' : ''}"><i style="background-image:url(${skinSwatch(u.skin)})"></i><b>${esc(S?.name || u.skin)}<em>${S?.en || ''}</em></b><small>${owned.has(u.skin) ? '解放済み' : esc(u.label)}</small></div>`; }).join('');
  return `<section class="gz-panel gz-ms-panel">
    <header class="gz-ph"><span class="gz-ph-jp">武器熟練度</span><span class="gz-ph-en">WEAPON MASTERY</span><span class="gz-ph-extra">撃破・ヘッドショット・与ダメージ・リロードで上昇 · バッジ 銅Lv.5 / 銀Lv.8 / 金Lv.10</span></header>
    <div class="gz-pb"><div class="gz-ms-grid">${cards}</div>
      <h5 class="gz-ss-h">熟練度報酬スキン<em>MASTERY SKINS</em><small>解放したスキンはガンスミスで全武器に適用できる</small></h5>
      <div class="gz-ms-rws">${rewards}</div></div>
  </section>`;
}

// ------------------------------------------------------------ result screen line
/** ランクマッチの現在地. */
function rankedHTML(p) {
  const k = ranked(p), r = rankOf(k.rp), f = r.next ? (k.rp - r.from) / (r.next - r.from) : 1;
  return `<h5 class="gz-ss-h">ランクマッチ<em>RANKED</em><small>出撃画面でオン・オフを切り替える</small></h5>
    <div class="gz-rk" style="--c:${r.color}"><b>${r.name}</b><i>${fmt(k.rp)} RP</i><div><u style="width:${(f * 100).toFixed(1)}%"></u></div><small>${r.next ? `次まで ${fmt(r.next - k.rp)} RP` : '最上位'} · ${k.games} 戦 ${k.wins} 脱出 · 最高 ${fmt(k.best)} RP</small></div>`;
}
export function seasonResultUI(root, res) {
  snoozed = false;
  if (!root || !res) return;
  const card = root.querySelector('.gz-res-card .gz-res-stats') || root.querySelector('.gz-res-card');
  if (!card) return;
  const d = res.rank0 - res.rank;
  const el = document.createElement('div');
  el.className = 'gz-ss-res';
  el.innerHTML = `<span>第${seasonNo(res.n)}シーズン<em>SEASON</em></span><b>+${fmt(res.gain)} pt</b><i>スコア ${fmt(res.after)}</i>
    <i>順位 #${res.rank}${d ? ` <u class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'}${Math.abs(d)}</u>` : ''}</i>`;
  card.after(el);
  const k = res.ranked; if (!k) return;
  const r = document.createElement('div'); r.className = 'gz-ss-res gz-rk-res';
  r.innerHTML = `<span>ランクマッチ<em>RANKED</em></span><b class="${k.delta < 0 ? 'down' : ''}">${k.delta < 0 ? '−' : '+'}${fmt(Math.abs(k.delta))} RP</b><i style="color:${k.rank.color}">${k.rank.name}${k.move ? ` <u class="${k.move > 0 ? 'up' : 'down'}">${k.move > 0 ? '▲ 昇格' : '▼ 降格'}</u>` : ''}</i><i>${fmt(k.after)} RP</i><small>${k.rows.map(([n, v]) => `${n} ${v < 0 ? '−' : '+'}${Math.abs(v)}`).join(' · ')}</small>`;
  el.after(r);
}

// ------------------------------------------------------------ end-of-season dialog
export function openSeasonEnd(hideout) {
  const game = hideout.game, p = game.profile, s = ensureSeason(p), P = s.pending;
  if (!P || document.querySelector('.gz-ss-modal')) return;
  const rr = rankRewardOf(P.n, P.rank), wr = wipeRewardOf(P.n, s.stars);
  const wrap = document.createElement('div');
  wrap.className = 'gz-modal-wrap';
  wrap.innerHTML = '<div class="gz-modal gz-ss-modal"></div>';
  document.body.appendChild(wrap);
  const box = wrap.querySelector('.gz-ss-modal');
  let backup = null;
  const close = () => wrap.remove();
  const sfx = (n) => hideout.sfx?.(n);

  const views = {
    choose: () => `<div class="gz-modal-title">第${seasonNo(P.n)}シーズン「${esc(P.jp)}」終了<em>SEASON ${seasonNo(P.n)} COMPLETE</em></div>
      <div class="gz-ss-end-head"><div><span>最終順位<em>FINAL RANK</em></span><b>#${P.rank}<small>/${P.of}</small></b></div>
        <div><span>スコア<em>SCORE</em></span><b>${fmt(P.score)}</b></div>
        <div><span>順位報酬<em>RANK REWARD</em></span><b class="sm">₵ ${fmt(rr.money)}</b>${titleChip(rr.title)}</div></div>
      <div class="gz-ss-opts">
        <div class="gz-ss-opt wipe"><h4>ワイプ<em>WIPE — FRESH START</em></h4>
          <ul><li class="x">倉庫・資金・装備・レベル/スキル・拠点・商人・熟練度・記録を初期化</li>
            <li class="k">スキン・ナイフの仕上げ・実績・称号・シーズン履歴は保持</li>
            <li class="r">順位報酬 ₵ ${fmt(rr.money)} ${titleChip(rr.title)}</li>
            <li class="r">ワイプ報酬 ${titleChip(wr.title)} ${skinChip(wr.skin)}</li>
            <li class="r">古参の星 ${stars(wr.star)} <small>熟練度XP +${Math.round(starBonus(wr.star).masteryXP * 100)}% · 初期資金 +₵${fmt(starBonus(wr.star).money)}</small></li></ul>
          <button class="gz-btn gz-btn-danger" data-v="wipe1">ワイプを選ぶ / WIPE</button></div>
        <div class="gz-ss-opt cont"><h4>継続<em>CONTINUE</em></h4>
          <ul><li class="k">すべての進行状況をそのまま引き継ぐ</li><li class="r">順位報酬のみ: ₵ ${fmt(rr.money)} ${titleChip(rr.title)}</li><li class="x">ワイプ報酬（専用スキン・称号・古参の星）はなし</li></ul>
          <button class="gz-btn gz-btn-primary" data-v="continue">継続する / CONTINUE</button></div>
      </div>
      <div class="gz-modal-btns"><span class="gz-ss-note">自動でワイプされることはない。あとで「記録」タブから選ぶこともできる。</span><button class="gz-btn" data-v="later">後で決める / LATER</button></div>`,
    wipe1: () => `<div class="gz-modal-title">ワイプの確認 (1/2)<em>WIPE — CONFIRM 1 OF 2</em></div>
      <div class="gz-modal-msg">次の内容が<b>初期状態</b>に戻る：資金・倉庫・装備・レベルとスキル・拠点（隠れ家）・商人・武器熟練度・戦績。</div>
      <div class="gz-ss-bkbox">${backup ? `<b>バックアップ作成済み</b><span>${esc(backup.key)} · ${fmt(backup.json.length / 1024)} KB（ブラウザ内に保存）</span>
        <button class="gz-btn" data-v="download">バックアップをダウンロード / DOWNLOAD</button>` : '<b class="bad">バックアップを作成できなかった — ワイプは実行できない</b>'}</div>
      <label class="gz-ss-check"><input type="checkbox" data-ack> 上記が初期化されることを理解した（スキン・実績・称号は保持される）</label>
      <div class="gz-modal-btns"><button class="gz-btn" data-v="choose">戻る / BACK</button><button class="gz-btn gz-btn-primary" data-v="wipe2" data-next disabled>次へ / NEXT</button></div>`,
    wipe2: () => `<div class="gz-modal-title">最終確認 (2/2)<em>WIPE — FINAL CONFIRMATION</em></div>
      <div class="gz-modal-msg">本当にワイプしますか？ この操作でプロフィールは初期化される。<br><small>元に戻したい場合は「記録」タブのバックアップから復元できる。</small></div>
      <div class="gz-modal-btns"><button class="gz-btn" data-v="choose">やめる / CANCEL</button><button class="gz-btn gz-btn-primary gz-btn-danger" data-v="dowipe">ワイプを実行 / WIPE NOW</button></div>`,
  };
  const show = (v) => {
    box.classList.toggle('gz-danger', v !== 'choose');
    box.innerHTML = views[v]();
    box.dataset.view = v;
  };
  box.addEventListener('change', (e) => { if (e.target.matches('[data-ack]')) box.querySelector('[data-next]').disabled = !(e.target.checked && backup); });
  box.addEventListener('click', (e) => {
    const v = e.target.closest('[data-v]')?.dataset.v;
    if (!v) return;
    sfx('uiClick');
    if (v === 'later') { snoozed = true; close(); return; }
    if (v === 'choose') { show('choose'); return; }
    if (v === 'wipe1') {
      if (!backup) { try { backup = backupProfile(p, `S${P.n}`); } catch (err) { console.warn(err); backup = null; } }
      show('wipe1'); return;
    }
    if (v === 'download') { if (backup) downloadJSON(backup.json, `${backup.key}.json`); return; }
    if (v === 'wipe2') { if (backup && box.querySelector('[data-ack]')?.checked) show('wipe2'); return; }
    if (v === 'dowipe') {
      if (!backup) return;
      try { applyWipe(game, { backupKey: backup.key }); } catch (err) { console.error(err); toast('ワイプに失敗した（データは変更されていない）', 'warn'); return; }
      close();
      toast(`第${seasonNo(P.n)}シーズンの報酬を受け取り、ワイプした — 新たな出撃へ`, 'good');
      hideout.tab = 'loadout';
      hideout.show();
      return;
    }
    if (v === 'continue') {
      const got = resolveContinue(p);
      try { game.saveProfile?.(); } catch (err) { /* */ }
      close();
      if (got) toast(`第${seasonNo(P.n)}シーズンの順位報酬 ₵${fmt(got.money)}${got.title ? `・称号「${got.title.jp}」` : ''} を受け取った`, 'good');
      hideout.updateHeader?.();
      if (hideout.tab === 'record') hideout.setTab('record', true);
    }
  });
  show('choose');
}
