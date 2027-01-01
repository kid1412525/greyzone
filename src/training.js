// ============================================================
// GREYZONE — 教官の訓練（射撃場を使う練習環境）。
// 射撃場と同じ仕組み（src/ui/range-ui.js）で、入る前のセーブを控えて出る時にそのまま戻す。
// 練習の装備・箱・脱出地点・売却はすべて仮のもので、本番の資産・チケット・成績は増減しない。
// 手順: 移動 → 視点 → 射撃 → リロード → 箱 → 拾う → リグとバッグ → 金庫ポーチ → 回復 → 地図 → 脱出 → 売却と収支
// ============================================================
import * as THREE from 'three';
import { Grid, newItem, sellValue } from './inventory.js';
import { loadKeys } from './key-pouch.js';
import { ITEMS } from './items.js';
import { enterRange, exitRange } from './ui/range-ui.js';
import { bindKey } from './settings.js';
import { touchMode } from './touch-mode.js';
import { RadioPanel, INSTRUCTOR, portraitHTML, key, npcHidden, setNpcHidden, trainingRecord, saveRecord, say, stopVoice, hasVoice } from './instructor.js';

const yen = (n) => `${n < 0 ? '−' : ''}₵${Math.abs(Math.round(n)).toLocaleString('ja-JP')}`;
const BOX = { x: 7.6, z: 3.2 }, EXIT = { x: -9.5, z: 10, r: 2.2 };
const LOOT = ['l_wire', 'l_bolts', 'l_tools'];
const carriesIn = (grids, pred) => grids.some((g) => g?.items.some(pred));

/** id, 短い名前, 台詞, 目標の文, 達成の条件 (s = 練習の状態) */
export const STEPS = [
  { id: 'move', name: '移動', line: () => 'まずは黄色の目印がある箱の近くまで移動してみよう。', goal: () => `${key('move')} で右手の箱まで歩く`, done: (s) => s.boxDist < 3 },
  { id: 'look', name: '視点', line: () => '次は周りを見てみよう。視点を左右に大きく動かして。', goal: () => `${key('look')} で視点を回す`, done: (s) => s.turned > 2.2 },
  { id: 'shoot', name: '射撃', line: () => '射撃線の先の標的を撃ってみよう。照準を覗くと当てやすい。', goal: (s) => `${key('ads')} で照準、${key('fire')} で射撃。標的に3発当てる（${Math.min(3, s.hits)}/3）`, done: (s) => s.hits >= 3 },
  { id: 'reload', name: 'リロード', line: () => '撃ったら弾を込め直そう。予備の弾はリグに入れてある。', goal: () => `${key('reload')} でリロードする`, done: (s) => s.reloaded },
  { id: 'loot', name: '箱を調べる', line: () => '箱に近づいて中を調べよう。中身は少しずつ見えてくる。', goal: () => `黄色の目印の箱を見て ${key('interact')}`, done: (s) => s.box.opened },
  { id: 'take', name: '拾う', line: () => '箱を調べたら、欲しい品にカーソルを合わせて拾おう。', goal: () => (touchMode ? '箱の品を、自分のバッグかポケットへなぞって移す' : `箱の品にカーソルを合わせて ${key('interact')}（閉じていたら箱をもう一度調べる）`), done: (s) => s.took },
  { id: 'rig', name: 'リグとバッグ', line: () => 'バッグは持ち帰り用だ。戦闘中に使えるのはリグとポケットの物だけ。', goal: () => `${key('inventory')} で持ち物を開き、バッグの応急キットをポケットかリグへ移す`, done: (s) => s.kitReady },
  { id: 'secure', name: '金庫ポーチ', line: () => '大事な物は金庫ポーチへ。倒れても持ち帰れるよ。', goal: () => '拾った品を1つ、金庫ポーチ（2×2の枠）へ移す', done: (s) => s.secured },
  { id: 'heal', name: '回復', line: () => '訓練で少しだけ傷を付けた。回復してみよう。', goal: () => `持ち物を閉じて ${key('med2')} で回復する`, done: (s) => s.healed },
  { id: 'map', name: '地図と脱出条件', line: () => '地図で脱出地点を確かめよう。実戦では条件が付く地点もある。必要な物も確認して。', goal: () => `${key('map')} で地図、または ${key('extracts')} で脱出地点の一覧`, done: (s) => s.sawMap },
  { id: 'exfil', name: '脱出', line: () => '緑の脱出地点を開けた。範囲の中で待てば脱出できる。', goal: (s) => `緑の光まで移動して、その場で待つ（残り ${Math.round(s.exitDist)}m）`, done: () => false },
  { id: 'sell', name: '売却と収支', line: () => '最後に、持ち帰った品の売値と収支を確かめよう。', goal: () => '訓練後の画面で「売ってみる」を押す', done: () => false },
];

export class Training {
  constructor(game) { this.game = game; this.s = null; this.panel = null; this.veil = null; }
  get running() { return !!this.s; }

  // ------------------------------------------------ 入口の画面
  openMenu() {
    if (this.running || this.game.state !== 'menu') return;
    const r = trainingRecord(), n = STEPS.filter((s) => r.steps[s.id]).length;
    const when = (t) => (t ? new Date(t).toLocaleDateString('ja-JP') : '—');
    const v = this.dialog(`<div class="npc-top">${portraitHTML()}<div><h3>${INSTRUCTOR.name}の訓練</h3><span>射撃場の練習環境・約3分・いつでも何度でも受けられる</span></div></div>
      <p>${r.clears ? `修了 ${r.clears}回（初回 ${when(r.firstClear)}・前回 ${when(r.lastClear)}・最短 ${Math.floor(r.bestSec / 60)}分${r.bestSec % 60}秒）` : 'まだ修了していない。'}　達成した手順 <b>${n} / ${STEPS.length}</b></p>
      <ol>${STEPS.map((s) => `<li class="${r.steps[s.id] ? 'ok' : ''}">${s.name}</li>`).join('')}</ol>
      <p>練習の装備と品は仮のもので、本番の資金・持ち物・チケット・成績は変わらない。手順は飛ばせる。${hasVoice() ? '' : '音声は未収録のため、字幕で案内する。'}</p>
      <div class="npc-row"><button class="left" data-a="npc">教官の表示: ${npcHidden() ? 'オフ' : 'オン'}</button><button data-a="close">あとで</button><button class="pri" data-a="go">${r.runs ? 'もう一度受ける' : '訓練を始める'}</button></div>`, (a, btn) => {
      if (a === 'go') { this.closeDialog(); this.start(); }
      else if (a === 'npc') { setNpcHidden(!npcHidden()); btn.textContent = `教官の表示: ${npcHidden() ? 'オフ' : 'オン'}`; }
      else this.closeDialog();
    });
    v.querySelector('.pri').focus();
  }

  dialog(html, on) {
    this.closeDialog();
    const v = this.veil = document.createElement('div');
    v.className = 'npc-veil';
    v.innerHTML = `<div class="npc-dlg" role="dialog" aria-modal="true">${html}</div>`;
    v.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) on(b.dataset.a, b); });
    this.onEsc = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); this.closeDialog(); } };
    window.addEventListener('keydown', this.onEsc, true);
    document.body.appendChild(v);
    return v;
  }
  closeDialog() { if (this.onEsc) window.removeEventListener('keydown', this.onEsc, true); this.onEsc = null; this.veil?.remove(); this.veil = null; }

  // ------------------------------------------------ 開始
  start() {
    const g = this.game;
    if (this.running || !enterRange(g, { quiet: true })) return false;
    this.equip(g.profile);
    const P = g.player, rt = g.world.rt;
    P.spawn(1.3, 3, 0);
    rt.inf = false; rt.shots = 0; rt.hits = 0;
    const box = this.makeBox(g);
    this.s = { i: -1, done: new Set(), skipped: new Set(), t: 0, turned: 0, yaw: P.yaw, boxDist: 99, exitDist: 99, hits: 0, reloaded: false, wasReload: null, took: false, kitReady: false, secured: false, healed: false, hurtAt: null, sawMap: false, box, loot: new Set(box.grid.items.map((it) => it.uid)), quit: 0, beam: this.makeBeam(g) };
    const rounds = () => this.rounds(g);
    this.s.startRounds = rounds();
    g.containers.list.push(box);
    g.extracts = [{ name: '訓練の脱出地点', x: EXIT.x, z: EXIT.z, r: EXIT.r, open: false, lockLabel: '手順が終わると開く' }];
    g.extracting = null;
    g.startUids = new Set(g.allCarried().map((it) => it.uid));
    g.startValue = g.profile.carriedValue();
    g.hud.weaponChanged(P.item);
    g.exitRange = () => this.leave();
    const ab = document.querySelector('#pause [data-abandon]'); if (ab) ab.textContent = '訓練を中断（拠点へ）';
    document.body.classList.add('gz-training');
    this.panel = new RadioPanel('train');
    this.onKey = (e) => this.key(e);
    window.addEventListener('keydown', this.onKey, true);
    this.panel.mount().addEventListener('click', (e) => { const a = e.target.closest('[data-npc]')?.dataset.npc; if (a === 'skip') this.skip(); else if (a === 'quit') this.leave(); });
    saveRecord((r) => { r.runs++; });
    this.advance();
    return true;
  }

  /** 練習の装備。控え（射撃場と同じ）から元に戻るので、自由に置き換えてよい。 */
  equip(P) {
    const gun = newItem('w_vk5', { loaded: 8, ammoType: 'a_9fmj' });
    const rig = newItem('rig_belt'), bag = newItem('bp_tac');
    rig.grid.autoAdd(newItem('a_9fmj', { count: 60 }));
    bag.grid.autoAdd(newItem('m_kit'));
    P.equip = { primary: gun, secondary: null, helmet: null, armor: null, rig, backpack: bag };
    P.pockets = new Grid(P.pockets.w, P.pockets.h);
    P.secure.items.length = 0;
    P.keys = loadKeys(null);
    this.game.player.slot = 'primary';
    this.game.player.equipCurrent();
  }

  rounds(g) {
    let n = g.profile.equip.primary?.loaded || 0;
    for (const gr of g.profile.carryGrids()) for (const it of gr.items) if (it.id === 'a_9fmj') n += it.count;
    return n;
  }

  makeBox(g) {
    const mesh = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: '#7a6140', roughness: 0.9 }), tape = new THREE.MeshStandardMaterial({ color: '#d8b030', roughness: 0.6, emissive: '#d8b030', emissiveIntensity: 0.35 });
    const add = (w, h, d, y, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.y = y; q.castShadow = q.receiveShadow = true; mesh.add(q); };
    add(0.9, 0.56, 0.62, 0.28, wood); add(0.94, 0.07, 0.66, 0.595, wood); add(0.16, 0.012, 0.68, 0.636, tape);
    const mark = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 4).rotateX(Math.PI), tape); mark.position.y = 1.55; mesh.add(mark);
    mesh.position.set(BOX.x, 0.06, BOX.z); g.world.objects.add(mesh);
    const grid = new Grid(4, 4); for (const id of LOOT) grid.autoAdd(newItem(id));
    return { kind: 'container', type: 'crate', table: 'crate', title: '訓練用の箱', pos: new THREE.Vector3(BOX.x, 0.42, BOX.z), grid, revealed: new Set(), searchTime: 0.5, model: mesh, training: true };
  }

  makeBeam(g) {
    const mat = (opacity) => new THREE.MeshBasicMaterial({ color: '#46e070', transparent: true, opacity, depthWrite: false });
    const beam = new THREE.Group();
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(EXIT.r, EXIT.r, 2.4, 28, 1, true), mat(0.2));   // 表の面だけ: 中に入ると画面が緑にならない
    wall.position.y = 1.2;
    const ring = new THREE.Mesh(new THREE.RingGeometry(EXIT.r - 0.18, EXIT.r, 40).rotateX(-Math.PI / 2), mat(0.75));
    ring.position.y = 0.09;
    beam.add(wall, ring); beam.position.set(EXIT.x, 0, EXIT.z); beam.visible = false; g.world.objects.add(beam);
    return beam;
  }

  // ------------------------------------------------ 進行
  current() { return STEPS.find((st) => !this.s.done.has(st.id) && !this.s.skipped.has(st.id)); }

  advance() {
    const s = this.s, st = this.current(), g = this.game;
    if (!st) return;
    const i = STEPS.indexOf(st);
    if (i === s.i) return;
    s.i = i;
    if (st.id === 'heal') this.hurt();
    if (st.id === 'exfil') { g.extracts[0].open = true; s.beam.visible = true; g.hud.showExtracts(12); }
    say(st.id);
    this.render();
  }

  hurt() {
    const H = this.game.player.health;
    H.damage('thorax', H.parts.thorax.max * 0.55, true);
    this.s.hurtAt = H.total;
  }

  skip() {
    const s = this.s, g = this.game, st = s && this.current();
    if (!st) return;
    // 飛ばした手順の結果は、後の手順で困らないように代わりに済ませる
    if (st.id === 'rig') {
      const bag = g.profile.equip.backpack?.grid, kit = bag?.items.find((it) => it.id === 'm_kit');
      if (kit) { bag.remove(kit); if (!g.profile.pockets.autoAdd(kit)) bag.autoAdd(kit); g.inv.isOpen && g.inv.close(); }
    }
    s.skipped.add(st.id);
    if (st.id === 'exfil') { this.leave('skipped'); return; }
    this.advance();
  }

  key(e) {
    if (!this.s || e.repeat || this.game.state !== 'raid' || document.getElementById('pause').classList.contains('show') || /INPUT|TEXTAREA/.test(e.target?.tagName)) return;
    if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); e.stopImmediatePropagation(); this.skip(); }
    else if (e.code === 'Backspace') {
      e.preventDefault(); e.stopImmediatePropagation();
      if (performance.now() < this.s.quit) this.leave();
      else { this.s.quit = performance.now() + 3000; this.render(); }
    }
  }

  tick(dt) {
    const s = this.s, g = this.game;
    if (!s || !g.rangeMode) return;
    const P = g.player, I = g.input, prof = g.profile, rt = g.world.rt;
    s.t += dt;
    let d = P.yaw - s.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); s.yaw = P.yaw;
    if (s.done.has('move') || s.skipped.has('move')) s.turned += Math.abs(d);
    s.boxDist = Math.hypot(P.pos.x - BOX.x, P.pos.z - BOX.z);
    s.exitDist = Math.max(0, Math.hypot(P.pos.x - EXIT.x, P.pos.z - EXIT.z) - EXIT.r);
    s.hits = rt.hits;
    if (P.reload) s.wasReload ??= prof.equip.primary?.loaded || 0;
    else if (s.wasReload != null) { if ((prof.equip.primary?.loaded || 0) > s.wasReload) s.reloaded = true; s.wasReload = null; }
    const own = prof.carryGrids(), mine = (it) => s.loot.has(it.uid);
    s.took ||= carriesIn(own, mine);
    s.secured ||= carriesIn([prof.secure], mine);
    s.kitReady ||= carriesIn([prof.equip.rig?.grid, prof.pockets], (it) => it.id === 'm_kit');
    if (s.hurtAt != null && P.health.total > s.hurtAt + 0.5) s.healed = true;
    s.sawMap ||= !!g.map?.open || I.pressed('extracts') || I.pressed('map');
    // 弾を撃ち切っても先へ進めるように、予備を切らさない
    if (!carriesIn(own, (it) => it.id === 'a_9fmj')) { const a = newItem('a_9fmj', { count: 30 }); if (prof.equip.rig?.grid.autoAdd(a) || prof.pockets.autoAdd(a)) s.startRounds += 30; }
    let got = false;
    for (const st of STEPS) {
      if (s.done.has(st.id) || s.skipped.has(st.id)) continue;
      if (st.done(s)) { s.done.add(st.id); got = true; saveRecord((r) => { r.steps[st.id] = true; }); }   // 先に済ませた手順もここで完了になる
    }
    if (got) g.audio?.sfx?.('uiClick', { pitch: 1.4, volume: 0.6 });
    this.advance();
    this.render();
  }

  render() {
    const s = this.s, st = s && this.current();
    if (!st || !this.panel) return;
    const quitting = performance.now() < s.quit;
    this.panel.show({
      line: st.line(s), goal: st.goal(s), n: STEPS.indexOf(st) + 1, total: STEPS.length,
      foot: touchMode ? '' : quitting ? 'もう一度 <kbd>BS</kbd> で訓練をやめる' : '<kbd>Enter</kbd> 飛ばす　<kbd>BS</kbd> やめる',
      buttons: [['skip', 'この手順を飛ばす'], ['quit', '訓練をやめる']],
    });
    const el = this.panel.el; el.classList.toggle('in-inv', !!this.game.inv?.isOpen);
    el.style.visibility = this.game.map?.open || (touchMode && this.game.extracting) ? 'hidden' : '';   // 狭い画面は脱出の秒読みを隠さない
  }

  // ------------------------------------------------ 終了
  /** 射撃場の出口・中断・脱出はすべてここを通る。 */
  leave(how) {
    const s = this.s, g = this.game;
    if (!s) return;
    const out = g.extracting && g.extracting.left <= 0;
    let result = null;
    if (out) {
      s.done.add('exfil');
      const items = [];
      for (const gr of g.profile.carryGrids()) for (const it of gr.items) if (s.loot.has(it.uid)) items.push({ name: ITEMS[it.id].name, value: sellValue(it), secure: gr === g.profile.secure });
      const used = Math.max(0, s.startRounds - this.rounds(g));
      result = { items, used, ammoCost: used * (ITEMS.a_9fmj.price || 0), sec: Math.round(s.t), skipped: s.skipped.size, done: s.done.size };
      saveRecord((r) => { r.steps.exfil = true; r.clears++; r.lastClear = Date.now(); r.firstClear ||= r.lastClear; r.bestSec = r.bestSec ? Math.min(r.bestSec, result.sec) : result.sec; });
    }
    this.s = null;
    window.removeEventListener('keydown', this.onKey, true);
    this.panel?.remove(); this.panel = null;
    stopVoice();
    document.body.classList.remove('gz-training');
    g.containers.list = g.containers.list.filter((c) => !c.training);
    for (const m of [s.box.model, s.beam]) { m.parent?.remove(m); m.traverse((o) => o.geometry?.dispose()); }
    g.world.rt.inf = true;
    g.ground.clear();
    g.extracts = []; g.extracting = null; g.startUids = new Set();
    exitRange(g, { quiet: true });
    if (result) this.debrief(result);
    else this.note(how === 'skipped' ? '訓練を終えた。「訓練」からいつでも受け直せる' : '訓練を中断した。装備と資金は元のまま');
  }

  note(msg) { import('./ui/inventory-ui.js').then((m) => m.toast(msg, 'info')); }

  /** 持ち帰った品の売値と収支。練習なので資金は増えない。 */
  debrief(r) {
    const total = r.items.reduce((a, x) => a + x.value, 0);
    const rows = r.items.map((x) => `<tr><td>${x.name}${x.secure ? '（金庫ポーチ）' : ''}</td><td>${yen(x.value)}</td></tr>`).join('') || '<tr><td>持ち帰った品はない</td><td>₵0</td></tr>';
    const head = (line) => `<div class="npc-top">${npcHidden() ? '' : portraitHTML()}<div><h3>脱出成功</h3><span>${line}</span></div></div>`;
    say('sell');
    const v = this.dialog(`${head('実戦では、持ち帰った品を商人に売ると資金になる。')}
      <table>${rows}<tr><td>使った弾 ${r.used}発</td><td>${yen(-r.ammoCost)}</td></tr></table>
      <div class="npc-row"><button class="left" data-a="close">閉じる</button><button class="pri" data-a="sell">売ってみる（練習）</button></div>`, (a) => {
      if (a !== 'sell') { this.closeDialog(); return; }
      saveRecord((q) => { q.steps.sell = true; });
      const net = total - r.ammoCost;
      const w = this.dialog(`${head('これで訓練は修了だ。お疲れさま。')}
        <table><tr><td>売却（練習）</td><td>${yen(total)}</td></tr><tr><td>使った弾</td><td>${yen(-r.ammoCost)}</td></tr><tr><td><b>今回の収支</b></td><td><b>${net > 0 ? '+' : ''}${yen(net)}</b></td></tr></table>
        <p>実戦では、参加費・治療・修理・失った装備も収支に入る。これは練習なので、実際の資金は変わらない。<br>時間 ${Math.floor(r.sec / 60)}分${r.sec % 60}秒${r.skipped ? `　飛ばした手順 ${r.skipped}` : ''}　<b>訓練修了を記録した</b></p>
        <div class="npc-row"><button data-a="again">もう一度受ける</button><button class="pri" data-a="close">拠点に戻る</button></div>`, (b) => { this.closeDialog(); if (b === 'again') this.start(); });
      w.querySelector('.pri').focus();
    });
    v.querySelector('.pri').focus();
  }
}
