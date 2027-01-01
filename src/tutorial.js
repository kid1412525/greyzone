// ============================================================
// GREYZONE — tutorial (チュートリアル).
//  * Lobby tour: first time the hideout shows, a spotlight walks through the main screens.
//  * First-raid goals: the instructor's radio card shows the current goal only; each completes when you do it.
// Flags in localStorage (gz_tut_lobby / gz_tut_raid); settings can restart both.
// 教官の通信枠は src/instructor.js、射撃場を使う訓練は src/training.js。
// Hooks: main.js (construct, tick in updateRaid, onRaidStart / onRaidEnd), settings-ui.js (restart / training), shell.js (訓練).
// ============================================================
import { bindKey } from './settings.js';
import { RadioPanel, INSTRUCTOR, portraitHTML, key, npcHidden, setNpcHidden, trainingRecord } from './instructor.js';
import { TRAIN_STEP_IDS } from './instructor.js';
import './ui/tutorial.css';

const LS_LOBBY = 'gz_tut_lobby', LS_RAID = 'gz_tut_raid';
const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const set = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
const K = (a) => key(a);

// ------------------------------------------------------------ lobby tour
const LOBBY_STEPS = [
  { sel: null, title: 'ようこそ、灰域へ', body: () => `GREYZONE は<b>脱出型シューター</b>。装備を整えて出撃し、物資を集め、<b>脱出地点から生きて帰る</b>と持ち物が自分の物になる。<br>死ぬと持ち込んだ装備は失われる（<b>金庫ポーチ・鍵ポーチ</b>の中身は残る）。` },
  { sel: '[data-tab="loadout"]', title: '装備・倉庫', body: () => '出撃前の準備をする画面。武器・アーマー・ヘルメット・リグ・バッグを装備し、弾と医薬品をリグに入れておく。' },
  { sel: '[data-grid="stash"]', tab: 'loadout', title: '倉庫の操作', body: () => `<b>ドラッグ</b>で移動、<b>F</b> / Shift+クリックで素早く移動、<b>R</b> で回転。<br><b>右クリック</b>でメニュー（売却・装填・開く）、<b>Ctrl+クリック／ドラッグ</b>で複数選択。<br>上の「整理」で倉庫を自動で並べ替えられる。` },
  { sel: '[data-tab="trader"]', title: '商人', body: () => '武器・弾・装備を<b>買う</b>、拾った物を<b>売る</b>場所。取引するほど信頼度が上がり、品揃えと値段が良くなる。' },
  { sel: '[data-tab="tasks"]', title: '依頼', body: () => '商人からの依頼。達成すると<b>お金・経験値・アイテム</b>がもらえる。納品は買った物でもOK。' },
  { sel: '[data-tab="base"]', title: '拠点', body: () => '拠点の施設を強化すると、倉庫が広がったりお金を生産したりできる。' },
  { sel: '[data-deploy]', title: '出撃', body: () => '準備ができたらここから出撃。最初のレイドでは<b>今の目標</b>が画面左に1件ずつ出る。先に射撃場で練習したい時は「訓練を受ける」。' },
];

class LobbyTour {
  constructor(game) { this.game = game; this.i = 0; this.el = null; this.raf = 0; }

  start() {
    if (this.el) return;
    this.i = 0;
    this.el = document.createElement('div');
    this.el.className = 'tut-layer';
    this.el.innerHTML = '<div class="tut-hole"></div><div class="tut-card"></div>';
    document.body.appendChild(this.el);
    this.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-tut]');
      if (!b) return;
      const a = b.dataset.tut;
      if (a === 'next') this.go(this.i + 1);
      else if (a === 'prev') this.go(this.i - 1);
      else if (a === 'train') { this.finish(); this.game.tutorial.openTraining(); }
      else this.finish();
    });
    this.onKey = (e) => {
      if (!this.el) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); this.finish(); }
      else if (e.key === 'Enter' || e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); e.stopImmediatePropagation(); this.go(this.i + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopImmediatePropagation(); this.go(this.i - 1); }
    };
    window.addEventListener('keydown', this.onKey, true);
    this.go(0);
    const loop = () => { if (!this.el) return; this.place(); this.raf = requestAnimationFrame(loop); };
    this.raf = requestAnimationFrame(loop);
  }

  go(i) {
    if (i >= LOBBY_STEPS.length) { this.finish(); return; }
    this.i = Math.max(0, i);
    const s = LOBBY_STEPS[this.i];
    if (s.tab) { try { this.game.hideout?.setTab(s.tab); } catch (e) { /* hideout busy */ } }
    const card = this.el.querySelector('.tut-card');
    const last = this.i === LOBBY_STEPS.length - 1;
    card.innerHTML = `<div class="tut-who">${npcHidden() ? '' : `${portraitHTML()}<b>${INSTRUCTOR.name}</b>`}<span class="tut-step">案内 ${this.i + 1} / ${LOBBY_STEPS.length}</span></div>
      <h3>${s.title}</h3><p>${s.body()}</p>
      <div class="tut-btns"><button data-tut="skip" class="tut-skip">スキップ</button>
      ${this.i ? '<button data-tut="prev">戻る</button>' : ''}<button data-tut="next" class="tut-next">${last ? 'はじめる' : '次へ ▶'}</button>${last ? '<button data-tut="train">訓練を受ける</button>' : ''}</div>`;
    this.place();
  }

  place() {
    const s = LOBBY_STEPS[this.i], hole = this.el.querySelector('.tut-hole'), card = this.el.querySelector('.tut-card');
    const t = s.sel && document.querySelector(s.sel);
    const W = window.innerWidth, H = window.innerHeight;
    if (!t) {
      Object.assign(hole.style, { left: `${W / 2}px`, top: `${H / 2}px`, width: '0px', height: '0px' });
      Object.assign(card.style, { left: `${(W - card.offsetWidth) / 2}px`, top: `${(H - card.offsetHeight) / 2}px` });
      return;
    }
    const r0 = t.getBoundingClientRect(), pad = 6;
    const top = Math.max(r0.top, 10), bottom = Math.min(r0.bottom, H - 10), left = Math.max(r0.left, 10), right = Math.min(r0.right, W - 10);   // clip tall / scrolled targets to the screen
    const r = { left, top, right, bottom, width: right - left, height: bottom - top };
    Object.assign(hole.style, { left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
    const cw = card.offsetWidth, ch = card.offsetHeight;
    let x = r.left + r.width / 2 - cw / 2, y = r.bottom + 16;
    if (y + ch > H - 10) y = r.top - ch - 16;                       // no room below → above
    if (y < 10) { y = Math.min(H - ch - 10, Math.max(10, r.top)); x = r.right + 16 > W - cw ? r.left - cw - 16 : r.right + 16; }   // tall target → beside
    Object.assign(card.style, { left: `${Math.max(10, Math.min(W - cw - 10, x))}px`, top: `${Math.max(10, Math.min(H - ch - 10, y))}px` });
  }

  finish() {
    set(LS_LOBBY, '1');
    cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.onKey, true);
    this.el?.remove(); this.el = null;
  }
}

// ------------------------------------------------------------ first-raid checklist
const RAID_STEPS = [
  { id: 'move', text: () => `${K('moveF')}${K('moveL')}${K('moveB')}${K('moveR')} で移動・マウスで視点`, done: (s) => s.moved > 4 },
  { id: 'sprint', text: () => `${K('sprint')} を押しながら移動でダッシュ`, done: (s, g, I) => I.down('sprint') && s.speed > 3 },
  { id: 'crouch', text: () => `${K('crouch')} でしゃがむ（足音が小さくなる）`, done: (s, g, I) => I.pressed('crouch') },
  { id: 'ads', text: () => `右クリックで照準（ADS）・左クリックで射撃`, done: (s, g, I) => I.down('ads') },
  { id: 'reload', text: () => `${K('reload')} でリロード（長押しで弾の種類を選ぶ）`, done: (s, g, I) => I.pressed('reload') },
  { id: 'inv', text: () => `${K('inventory')} でインベントリを開く`, done: (s, g) => g.inv?.isOpen },
  { id: 'loot', text: () => `箱や死体に近づいて ${K('interact')} で調べる`, done: (s, g) => g.inv?.isOpen && g.inv.loot?.grid && !g.inv.loot.ground },
  { id: 'take', text: () => `見つけた物にカーソルを合わせて ${K('interact')} で拾う`, done: (s) => s.carried > s.carried0 },
  { id: 'med', text: () => `${K('med2')} で自動回復（長押しで医薬品を選ぶ）`, done: (s, g, I) => I.pressed('med2') },
  { id: 'map', text: () => `${K('map')} でマップ・${K('extracts')} で脱出地点を表示`, done: (s, g, I) => I.pressed('map') || I.pressed('extracts') },
  { id: 'exfil', text: () => '脱出地点へ行き、範囲内で待って脱出する', done: () => false },
];

class RaidGuide {
  constructor(game) { this.game = game; this.panel = new RadioPanel('raid'); this.s = null; }

  start() {
    this.s = { done: new Set(), moved: 0, speed: 0, last: null, carried: 0, carried0: null };
    this.render();
  }

  stop() { this.panel.remove(); this.s = null; }

  tick(dt) {
    const g = this.game, s = this.s, P = g.player, I = g.input;
    if (!s || !P || !I) return;
    if (s.last) {
      const d = Math.hypot(P.pos.x - s.last.x, P.pos.z - s.last.z);
      if (d < 2) { s.moved += d; s.speed = dt > 0 ? d / dt : 0; }
    }
    s.last = { x: P.pos.x, z: P.pos.z };
    const n = g.profile.carryGrids().reduce((a, x) => a + x.items.length, 0);
    if (s.carried0 == null) s.carried0 = n;
    if (g.inv?.isOpen && g.inv.loot?.grid) s.carried = n; else s.carried0 = n, s.carried = n;   // only count picks made from a container
    let changed = false;
    for (const st of RAID_STEPS) {
      if (s.done.has(st.id)) continue;
      let ok = false;
      try { ok = !!st.done(s, g, I); } catch (e) { ok = false; }
      if (ok) { s.done.add(st.id); changed = true; try { g.audio?.sfx?.('uiClick', { pitch: 1.4 }); } catch (e) { /* audio optional */ } }
    }
    this.again = (this.again || 0) - dt;
    if (changed || this.again <= 0) { this.again = 0.5; this.render(); }   // キーの変更にも追従する
    const el = this.panel.el;   // the tactical map has its own list on this side; not over the killcam either
    if (el) el.style.visibility = g.map?.open || g.state !== 'raid' || g.inv?.isOpen ? 'hidden' : '';
  }

  /** 今の目標を1件だけ出す。 */
  render() {
    if (!this.s) return;
    const cur = RAID_STEPS.find((st) => !this.s.done.has(st.id));
    if (!cur) { this.panel.remove(); return; }
    this.panel.show({ goal: cur.text(), n: this.s.done.size, total: RAID_STEPS.length, foot: '設定で非表示にできる' });
  }
}

// ------------------------------------------------------------ facade
export class Tutorial {
  constructor(game) {
    this.game = game;
    this.lobby = new LobbyTour(game);
    this.raid = new RaidGuide(game);
    this.training = null;
  }
  /** 訓練は使う時に読み込む（起動時の読み込み順を変えない: 品の登録順が抽選の結果に関わる）。 */
  async openTraining() {
    if (this.lobby.el) this.lobby.finish();
    const { Training } = await import('./training.js');
    (this.training ||= new Training(this.game)).openMenu();
  }
  /** 設定の「チュートリアル」の行に、訓練と教官の表示を足す。 */
  mountSettings(row) {
    const r = trainingRecord(), n = TRAIN_STEP_IDS.filter((id) => r.steps[id]).length, box = row?.lastElementChild;
    if (!box) return;
    box.style.flexWrap = 'wrap';
    const btn = (label, on) => { const b = document.createElement('button'); b.className = 'gz-btn'; b.textContent = label; b.addEventListener('click', (e) => { e.stopPropagation(); on(b); }); box.appendChild(b); };
    btn('教官の訓練', () => { if (this.game.state === 'menu') this.openTraining(); else import('./ui/inventory-ui.js').then((m) => m.toast('訓練は拠点から受けられる', 'info')); });
    const label = () => `教官の表示: ${npcHidden() ? 'オフ' : 'オン'}`;
    btn(label(), (b) => { setNpcHidden(!npcHidden()); b.textContent = label(); this.raid.render(); });
    const note = document.createElement('small'); note.className = 'npc-set-note';
    note.textContent = `訓練: ${r.clears ? `修了 ${r.clears}回` : '未修了'}・達成 ${n}/${TRAIN_STEP_IDS.length}`;
    row.firstElementChild?.appendChild(note);
  }
  /** Call when the hideout is on screen: runs the lobby tour once. */
  maybeLobby() {
    if (get(LS_LOBBY) || this.lobby.el) return;
    if (/[?&]test\b/.test(location.search) && !/[?&]tut\b/.test(location.search)) return;   // automated test runs (add &tut to try it)
    setTimeout(() => { if (this.game.state === 'menu' && document.querySelector('[data-tab]')) this.lobby.start(); }, 600);
  }
  onRaidStart() {
    this.training?.closeDialog();
    if (this.lobby.el) this.lobby.finish();   // never let the lobby tour linger into a raid (it would swallow Esc)
    if (/[?&]test\b/.test(location.search) && !/[?&]tut\b/.test(location.search)) return;
    if (!get(LS_RAID) && !this.game.scavRun) this.raid.start();
  }
  onRaidEnd(status) {
    if (!this.raid.s) return;
    if (status === 'survived' || this.raid.s.done.size >= RAID_STEPS.length - 1) set(LS_RAID, '1');   // done once you extract (or did every basic step)
    this.raid.stop();
  }
  tick(dt) { if (this.training?.running) this.training.tick(dt); else if (this.raid.s) this.raid.tick(dt); }
  /** Settings: show both parts again. */
  restart() {
    set(LS_LOBBY, null); set(LS_RAID, null);
    if (this.game.state === 'menu') this.lobby.start();
    else if (!this.raid.s) this.raid.start();   // from the in-raid settings: show the checklist now
  }
  /** Settings: hide the raid checklist for good. */
  dismissRaid() { set(LS_RAID, '1'); this.raid.stop(); }
}
