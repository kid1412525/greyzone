// ============================================================
// GREYZONE — ストーリーモードの画面: 章選択 / ブリーフィング / 資料リーダー / 結果 / 灰域の記録.
// 暗いミリタリー調 (ui.css の変数を使用)。画面の文字はすべて日本語。
// ============================================================
import './story.css';
import { mapMeta } from '../maps/index.js';
import { STORY_MODE_NAME, STORY_MODE_EN, CHAPTERS, MISSIONS, MISSION_BY_ID, CHAPTER_BY_ID, ALL_DOCS, DOC_BY_ID, DOC_KIND, CHARACTERS, PROLOGUE, FINALE } from './story-data.js';
import { chapterUnlocked, missionUnlocked, chapterCleared, allCleared, resetStory } from './story-save.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtT = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const mapName = (c) => mapMeta(c.map)?.name || c.area;

// ------------------------------------------------------------ radio sounds (synthesised, no assets)
function noiseBurst(game, dur, { gain = 0.14, freq = 1900, q = 0.9, crackle = true } = {}) {
  try {
    const a = game.audio; if (!a?.ctx || !a.noiseBuf) return;
    const c = a.ctx, t = c.currentTime;
    const src = c.createBufferSource(); src.buffer = a.noiseBuf; src.loop = true; src.playbackRate.value = 1.3;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.05);
    if (crackle) for (let x = 0.1; x < dur; x += 0.07 + Math.random() * 0.12) g.gain.setValueAtTime(gain * (0.25 + Math.random() * 0.9), t + x);
    g.gain.linearRampToValueAtTime(0, t + dur);
    src.connect(bp); bp.connect(g); g.connect(a.ui || a.master || c.destination);
    src.start(t); src.stop(t + dur + 0.05);
  } catch (e) { /* audio optional */ }
}
/** 無線資料を開いたときの雑音 */
export function radioStatic(game, dur = 2.2) { noiseBurst(game, dur, { gain: 0.16, freq: 1700, q: 0.7 }); }
/** 無線字幕が出るときの短いノイズ + ピッ */
export function radioBlip(game) {
  noiseBurst(game, 0.28, { gain: 0.1, freq: 2300, q: 1.1 });
  try {
    const a = game.audio, c = a.ctx; if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + 0.3;
    o.type = 'square'; o.frequency.value = 1320; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.01); g.gain.linearRampToValueAtTime(0, t + 0.08);
    o.connect(g); g.connect(a.ui || a.master || c.destination); o.start(t); o.stop(t + 0.1);
  } catch (e) { /* */ }
}

function layer(cls) {
  const d = document.createElement('div');
  d.className = `gz-st-screen ${cls}`;
  document.body.appendChild(d);
  return d;
}

export class StoryUI {
  constructor(story) { this.story = story; this.game = story.game; this.el = null; this.doc = null; this.tab = 'chapters'; }

  get S() { return this.story.save; }
  close() { this.el?.remove(); this.el = null; this.docEl?.remove(); this.docEl = null; this._docKey && document.removeEventListener('keydown', this._docKey, true); this._docKey = null; }
  sfx(n = 'uiClick') { try { this.game.audio.init(); this.game.audio.sfx(n); } catch (e) { /* */ } }

  // ------------------------------------------------------------ chapter select
  openChapters(tab = this.tab) {
    this.close();
    this.tab = tab;
    const S = this.S;
    const el = this.el = layer('gz-st-main');
    const done = MISSIONS.filter((m) => S.clear[m.id]).length;
    el.innerHTML = `
      <div class="gz-st-head">
        <div class="gz-st-title"><b>${esc(STORY_MODE_NAME)}</b><em>${esc(STORY_MODE_EN)}</em></div>
        <div class="gz-st-tabs">
          <button data-tab="chapters" class="${tab === 'chapters' ? 'on' : ''}">章選択</button>
          <button data-tab="archive" class="${tab === 'archive' ? 'on' : ''}">灰域の記録<i>${this.story.docCount()} / ${ALL_DOCS.length}</i></button>
        </div>
        <div class="gz-st-sum"><span>ミッション <b>${done} / ${MISSIONS.length}</b></span><span>資料 <b>${this.story.docCount()} / ${ALL_DOCS.length}</b></span></div>
        <div class="gz-st-actions"><button data-reset class="gz-st-ghost">進行を消去</button><button data-back class="gz-st-back">メインメニューへ戻る</button></div>
      </div>
      <div class="gz-st-body">${tab === 'archive' ? this.archiveHTML() : this.chaptersHTML()}</div>
      <div class="gz-st-foot">このモードの進行・所持品は通常のゲーム（倉庫・資金・レベル・図鑑・実績）とは完全に別です。</div>`;
    el.querySelector('[data-back]').onclick = () => { this.sfx(); this.close(); this.game.titleMenu?.show('menu'); };   // back to the main menu (src/ui/title-menu.js)
    el.querySelector('[data-reset]').onclick = () => this.confirmReset();
    el.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { this.sfx(); this.openChapters(b.dataset.tab); }; });
    el.querySelectorAll('[data-brief]').forEach((b) => { b.onclick = () => { this.sfx(); this.openBriefing(b.dataset.brief, { fromCp: b.dataset.cp === '1' }); }; });
    el.querySelectorAll('[data-doc]').forEach((b) => { b.onclick = () => { this.sfx(); this.showDoc(DOC_BY_ID[b.dataset.doc], { archive: true }); }; });
    if (!S.seenIntro && tab === 'chapters') this.prologue();
  }

  confirmReset() {
    const wrap = document.createElement('div');
    wrap.className = 'gz-st-modal';
    wrap.innerHTML = `<div><h3>進行を消去する</h3><p>ストーリーの進行・クリア記録・読んだ資料をすべて消去します。通常のゲームのデータには影響しません。</p><div class="gz-st-btns"><button data-no>やめる</button><button data-yes class="danger">消去する</button></div></div>`;
    this.el.appendChild(wrap);
    wrap.querySelector('[data-no]').onclick = () => wrap.remove();
    wrap.querySelector('[data-yes]').onclick = () => { this.story.save = resetStory(); wrap.remove(); this.openChapters(this.tab); };
  }

  prologue() {
    const S = this.S, wrap = document.createElement('div');
    wrap.className = 'gz-st-prologue';
    wrap.innerHTML = `<div>${PROLOGUE.map((l, i) => `<p style="animation-delay:${0.6 + i * 1.5}s">${esc(l)}</p>`).join('')}<button style="animation-delay:${0.8 + PROLOGUE.length * 1.5}s">ミッションへ</button></div>`;
    this.el.appendChild(wrap);
    wrap.onclick = () => { S.seenIntro = true; this.story.commit(); wrap.remove(); };
  }

  chaptersHTML() {
    const S = this.S;
    return CHAPTERS.map((c) => {
      const unlocked = chapterUnlocked(S, c), cleared = chapterCleared(S, c);
      const head = `<div class="gz-st-chh"><span class="no">第${c.no}章</span><b>${esc(c.title)}</b><em>${esc(c.en)}</em><span class="map">${esc(c.wip ? c.area : mapName(c))}</span>${cleared ? '<span class="tag ok">章クリア</span>' : unlocked ? '<span class="tag go">解放</span>' : c.wip ? '<span class="tag wip">準備中</span>' : '<span class="tag lock">未解放</span>'}</div>`;
      if (c.wip || !c.missions.length) return `<section class="gz-st-ch wip">${head}<p class="intro">${esc(c.intro)}</p><div class="gz-st-wip">準備中 — COMING SOON</div></section>`;
      const rows = c.missions.map((m) => {
        const ok = missionUnlocked(S, c, m), rec = S.clear[m.id], cp = S.cp[m.id];
        const nDocs = m.objectives.filter((o) => o.type === 'read').flatMap((o) => o.docs);
        const got = nDocs.filter((d) => S.docs[d.id]).length;
        return `<div class="gz-st-ms ${ok ? '' : 'locked'} ${rec ? 'cleared' : ''}">
          <div class="mi"><b>${esc(m.title)}</b><small>${esc(m.sub)}</small></div>
          <div class="mr">${rec ? `<span>クリア <b>${fmtT(rec.time)}</b></span><span>撃破 <b>${rec.kills}</b></span><span>死亡 <b>${S.deaths[m.id] || 0}</b></span>` : ok ? '<span class="new">未クリア</span>' : '<span class="lk">前のミッションをクリアすると解放</span>'}<span>資料 <b>${got} / ${nDocs.length}</b></span></div>
          <div class="mb">${ok ? `${cp ? `<button data-brief="${m.id}" data-cp="1" class="alt">チェックポイントから</button>` : ''}<button data-brief="${m.id}">${rec ? '再挑戦' : '出撃'}</button>` : '<button disabled>ロック</button>'}</div>
        </div>`;
      }).join('');
      return `<section class="gz-st-ch ${unlocked ? '' : 'locked'}">${head}<p class="intro">${esc(c.intro)}</p>${rows}</section>`;
    }).join('') + (allCleared(S) ? `<section class="gz-st-ch fin"><div class="gz-st-chh"><b>これまでの物語</b></div>${FINALE.map((l) => `<p class="intro">${esc(l)}</p>`).join('')}</section>` : '');
  }

  // ------------------------------------------------------------ 灰域の記録 (archive)
  archiveHTML() {
    const S = this.S;
    return CHAPTERS.map((c) => {
      const docs = ALL_DOCS.filter((d) => d.chapter === c.id);
      if (c.wip || !docs.length) return `<section class="gz-st-ch wip"><div class="gz-st-chh"><span class="no">第${c.no}章</span><b>${esc(c.title)}</b><span class="tag wip">準備中</span></div></section>`;
      const got = docs.filter((d) => S.docs[d.id]).length;
      return `<section class="gz-st-ch"><div class="gz-st-chh"><span class="no">第${c.no}章</span><b>${esc(c.title)}</b><em>${esc(c.en)}</em><span class="map">資料 ${got} / ${docs.length}</span></div>
        <div class="gz-st-docs">${docs.map((d) => S.docs[d.id]
          ? `<button class="gz-st-dc k-${d.kind}" data-doc="${d.id}"><span class="kd">${DOC_KIND[d.kind][0]}</span><b>${esc(d.title)}</b><small>${esc(d.area || mapName(c))}</small></button>`
          : `<div class="gz-st-dc unk"><span class="kd">？？？</span><b>？？？</b><small>${esc(d.area || mapName(c))} — ${esc(MISSION_BY_ID[d.mission].title)}</small></div>`).join('')}</div></section>`;
    }).join('');
  }

  // ------------------------------------------------------------ briefing
  openBriefing(missionId, { fromCp = false } = {}) {
    const m = MISSION_BY_ID[missionId], c = CHAPTER_BY_ID[m.chapter];
    this.close();
    const el = this.el = layer('gz-st-brief');
    const nAll = m.briefing.length;
    el.innerHTML = `
      <div class="gz-st-bw">
        <div class="gz-st-bh"><span>第${c.no}章「${esc(c.title)}」</span><b>${esc(m.title)}</b><em>${esc(m.sub)}</em></div>
        <div class="gz-st-info"><span>作戦区域 <b>${esc(mapName(c))}</b></span><span>制限時間 <b>${fmtT(m.time)}</b></span><span>出撃地点 <b>${esc(m.start.name)}</b></span></div>
        <div class="gz-st-lines"></div>
        <div class="gz-st-obj-list"><h4>作戦目標</h4>${m.objectives.map((o, i) => `<div class="${fromCp && this.S.cp[m.id] && i < this.S.cp[m.id].idx ? 'done' : ''}"><i>${i + 1}</i>${esc(o.text)}</div>`).join('')}</div>
        <div class="gz-st-kit"><h4>支給装備</h4><div>${kitText(m.loadout)}</div></div>
        <div class="gz-st-btns"><button data-skip class="gz-st-ghost">通信を飛ばす</button><button data-cancel>戻る</button><button data-go class="go" disabled>${fromCp ? 'チェックポイントから出撃' : '出撃'}</button></div>
      </div>`;
    const box = el.querySelector('.gz-st-lines'), go = el.querySelector('[data-go]');
    let i = 0, timer = 0;
    const show = () => {
      if (!this.el || this.el !== el) return;
      if (i >= nAll) { go.disabled = false; return; }
      const [who, text] = m.briefing[i++];
      const ch = CHARACTERS[who] || CHARACTERS.sys;
      const d = document.createElement('div');
      d.className = 'gz-st-line';
      d.innerHTML = `<b style="color:${ch.color}">${esc(ch.name)}<small>${esc(ch.role)}</small></b><span></span>`;
      box.appendChild(d);
      radioBlip(this.game);
      const sp = d.querySelector('span'); let k = 0;
      const tick = () => { if (!this.el || this.el !== el) return; k += 2; sp.textContent = text.slice(0, k); if (k < text.length) timer = setTimeout(tick, 22); else timer = setTimeout(show, 450); };
      tick();
    };
    show();
    el.querySelector('[data-skip]').onclick = () => { clearTimeout(timer); box.innerHTML = m.briefing.map(([who, text]) => { const ch = CHARACTERS[who] || CHARACTERS.sys; return `<div class="gz-st-line"><b style="color:${ch.color}">${esc(ch.name)}<small>${esc(ch.role)}</small></b><span>${esc(text)}</span></div>`; }).join(''); i = nAll; go.disabled = false; };
    el.querySelector('[data-cancel]').onclick = () => { clearTimeout(timer); this.sfx(); this.openChapters('chapters'); };
    go.onclick = () => { clearTimeout(timer); this.sfx(); this.close(); this.story.start(missionId, { fromCp }); };
  }

  // ------------------------------------------------------------ document reader
  showDoc(d, { onClose, archive = false } = {}) {
    this.docEl?.remove();
    const el = this.docEl = document.createElement('div');
    el.className = `gz-st-doc k-${d.kind}${archive ? ' arch' : ''}`;
    const kind = DOC_KIND[d.kind] || ['資料', 'DOC'];
    const body = d.kind === 'radio'
      ? `<div class="rx">${radioLines(d.text).map((l, i) => `<p style="animation-delay:${0.3 + i * 0.55}s">${l}</p>`).join('')}</div>`
      : `<p class="tx">${esc(d.text)}</p>`;
    el.innerHTML = `<div class="gz-st-paper"><div class="ph"><span>${esc(kind[0])}</span><em>${esc(kind[1])}</em></div><h3>${esc(d.title)}</h3><div class="loc">${esc(d.area || '')}</div>${body}<div class="pf">${archive ? '[クリック / Esc] 閉じる' : '[F] 閉じる'}</div></div>`;
    document.body.appendChild(el);
    this._docClose = () => { el.remove(); this.docEl = null; document.removeEventListener('keydown', this._docKey, true); this._docKey = null; this._docClose = null; onClose?.(); };
    this._docKey = (e) => { if (['KeyF', 'Enter', 'Space', 'Escape'].includes(e.code)) { e.stopPropagation(); e.preventDefault(); if (!archive || true) this._docClose?.(); } };
    document.addEventListener('keydown', this._docKey, true);
    el.addEventListener('click', () => this._docClose?.());
  }
  closeDoc() { this._docClose?.(); }

  // ------------------------------------------------------------ result
  showResult(r) {
    this.close();
    const el = this.el = layer(`gz-st-result ${r.kind}`);
    const m = r.m, c = CHAPTER_BY_ID[m.chapter];
    const S = this.S;
    const nextM = (() => { const L = MISSIONS; const i = L.findIndex((x) => x.id === m.id); const n = L[i + 1]; return n && missionUnlocked(S, CHAPTER_BY_ID[n.chapter], n) ? n : null; })();
    const title = { clear: 'ミッション達成', dead: 'ミッション失敗', abandon: 'ミッション中断', timeout: 'ミッション失敗' }[r.kind];
    const sub = { clear: 'MISSION COMPLETE', dead: 'KILLED IN ACTION', abandon: 'ABORTED', timeout: 'TIME OVER' }[r.kind];
    const cause = r.kind === 'dead' ? `${r.cause || '戦死'}` : r.kind === 'timeout' ? '制限時間を過ぎた' : r.kind === 'abandon' ? 'ミッションを中断した' : '';
    const all = r.kind === 'clear' && allCleared(S) && !MISSIONS.some((x) => !S.clear[x.id]);
    const cp = S.cp[m.id];
    el.innerHTML = `<div class="gz-st-rw">
      <div class="rt"><span>第${c.no}章「${esc(c.title)}」 ${esc(m.title)}</span><b>${title}</b><em>${sub}</em></div>
      <div class="rs"><span>経過時間 <b>${fmtT(r.time)}</b></span><span>撃破数 <b>${r.kills}</b></span>${r.kind === 'clear' ? '<span>記録を保存した</span>' : ''}</div>
      ${cause ? `<p class="cause">${esc(cause)}</p>` : ''}
      ${r.kind === 'clear' ? `<div class="gz-st-epi">${m.epilogue.map((l, i) => `<p style="animation-delay:${0.5 + i * 1.3}s">${esc(l)}</p>`).join('')}${all ? FINALE.map((l, i) => `<p class="fin" style="animation-delay:${0.5 + (m.epilogue.length + i) * 1.3}s">${esc(l)}</p>`).join('') : ''}</div>` : ''}
      <div class="gz-st-btns">
        ${r.kind !== 'clear' ? `${cp ? '<button data-retry-cp class="go">チェックポイントから再開</button>' : ''}<button data-retry class="${cp ? '' : 'go'}">最初からやり直す</button>` : ''}
        ${r.kind === 'clear' && nextM ? `<button data-next class="go">次のミッション「${esc(nextM.title)}」</button>` : ''}
        <button data-list>章選択へ</button>
      </div></div>`;
    const q = (s) => el.querySelector(s);
    if (q('[data-retry-cp]')) q('[data-retry-cp]').onclick = () => { this.sfx(); this.close(); this.story.start(m.id, { fromCp: true }); };
    if (q('[data-retry]')) q('[data-retry]').onclick = () => { this.sfx(); delete this.S.cp[m.id]; this.story.commit(); this.close(); this.story.start(m.id); };
    if (q('[data-next]')) q('[data-next]').onclick = () => { this.sfx(); this.openBriefing(nextM.id); };
    q('[data-list]').onclick = () => { this.sfx(); this.openChapters('chapters'); };
  }
}

function kitText(k) {
  const names = { w_vk5: 'VK-5', w_px9: 'PX-9', w_kr556: 'KR-556', w_mr762: 'MR-762', w_s12: 'S12', ar_soft: 'ソフトアーマー', ar_plate: 'プレートキャリア', hm_bump: 'バンプヘルメット', hm_ball: '防弾ヘルメット' };
  const w = [k.primary, k.secondary].filter(Boolean).map((id) => names[id] || id).join(' / ');
  const a = [k.armor, k.helmet].filter(Boolean).map((id) => names[id] || id).join(' / ');
  const b = (k.bag || []).map(([id, n]) => ({ m_band: '包帯', m_pain: '鎮痛剤', m_kit: '応急キット', t_smoke: '発煙弾', t_frag: '破片手榴弾' }[id] || id) + ` ×${n}`).join('　');
  return `<span>武器 ${esc(w)}</span><span>防具 ${esc(a)}</span><span>${esc(b)}</span>`;
}

/** 無線記録の文字起こし風: （雑音）を [ノイズ] 表記に、文を行に分ける */
function radioLines(text) {
  const parts = text.replace(/（雑音）/g, '\n[ノイズ]\n').split('\n').flatMap((s) => (s.startsWith('[') ? [s] : s.split(/(?<=[。！？])/)));
  let t = 0;
  return parts.map((s) => s.trim()).filter(Boolean).map((s) => {
    if (s === '[ノイズ]') return `<span class="nz">[ ザザ…ザ…ッ ]</span>`;
    const stamp = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String((t += 4 + Math.floor(s.length / 6)) % 60).padStart(2, '0')}`;
    return `<span class="ts">${stamp}</span> ${esc(s)}`;
  });
}
