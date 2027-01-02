import { earn } from './econ-funds.js';
import './wheel.js';   // ホイールの向きを反転: must stay the first import
import './ui/modal-guard.js';   // 窓を開いた直後の外側クリックを無視
import { kitShot, kitStop } from './boss-kit.js';
import { rankedStart, rankedEnd } from './ranked.js';   // ランクマッチ
import './light-loop.js';   // lamps that add nothing cost nothing: must run before anything reads the light shader
import { SKINS, MELEE_SKINS } from './skins.js';   // unlock-all (unlockAllMelee)
import { plannedWeatherOpts } from './ui/raid-briefing.js';
import { tabStatsHTML } from './ui/tab-stats.js';
import { showTips, hideTips } from './tips.js';   // 豆知識 on the loading screen
import { fillCards, fillCardsMsg } from './keycards.js';   // カードキー一括
import { drawAll } from './warm.js';
import { warmSight } from './vault-sight.js';
import { rayBot } from './bot-hit.js';   // enemy hits on the visible model
import { aimRange } from './optics.js';   // range finder of the signature optics
import { setHighRate, highRate, HIGH_RATE_CHANCE, HIGH_RATE_BOSS, setRaidTier, raidTier, raidTierDef, setRaidMap, setMeleeSeen } from './high-rate.js';
import { Tutorial } from './tutorial.js';
import { StoryMode } from './story/story-mode.js';   // ストーリーモード (別セーブ・別プロフィール: src/story/)
import { openRaidSettings, closeRaidSettings } from './ui/raid-settings.js';
import { weeklyRaidStart, weeklyWeather, weeklyRaidSettle, showWeeklyResult, weeklyRaidEnd } from './weekly-ops.js';   // 特殊ルール作戦 (週替わり)
import { Ground } from './ground.js';
import * as THREE from 'three';
import { buildComposer, Gfx } from './postfx.js';   // post chain, AO / DOF / grade, shadows, HDRI (src/postfx.js)
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import './style.css';
import { captureLoadout } from './loadouts.js';

import { Physics, NavGrid } from './physics.js';
import { World, HALF } from './world.js';
import { mapMeta } from './maps/index.js';
import { Effects, hitPower } from './effects.js';
import { ViewModel, fetchWeapon, warmGuns } from './weapons.js';
import { Tactical } from './tactical.js';
import { uploader, WEAPON_MODELS_EVENT, preloadWeaponModels, wholeReady } from './weapon-models.js';
import { quiet, within, cover, uncover, whenOpen, note } from './ready.js';
import { awaitMap } from './map-preload.js';
import { loadChars } from './chars/assets.js';
import { Input } from './input.js';
import { Player } from './player.js';
import { Bots } from './bots.js';
import { Throwables } from './throwables.js';
import { HUD } from './hud.js';
import { LootContainers } from './loot.js';
import { preloadProps, propGen, propsReady } from './prop-models.js';   // Blender props
import { LightVolume } from './light-volume.js';   // 光の体積 (sky visibility + lamp fill)
import { lootGrids } from './corpse-loot.js';
import { MapView } from './map.js';
import { Minimap } from './minimap.js';   // HUD minimap
import { Doors } from './doors.js';
import { AudioEngine } from './audio.js';
import { SEARCH_SOUND } from './audio-defs.js';
import { downTick, clearDown } from './player-down.js';
import { Profile, SLOTS, sellValue, meleeItem, newItem } from './inventory.js';
import { TEST_SAVE, saveKey, openRaid, closeRaid, recoverOpen } from './econ-save.js';
import { migrateEcon } from './econ-migrate.js';
import { applyKeyUses } from './economy.js';
import { drawDiamond, placeDiamond, endDiamond } from './diamond.js';
import { drawJackpot, placeJackpot } from './jackpot.js';
import { sinkStart, sinkSettle } from './sinks.js';
import { playExitShow } from './ui/exit-show.js';
import { units, carried as ledgerCarried, settle as ledgerSettle, addRecord, takeCosts, replaceCost } from './raid-ledger.js';
import { ledgerResultUI } from './ui/ledger-ui.js';
import { diamondResultUI } from './ui/diamond-fx.js';
import { settleTicket, ticketRecover, useTicket, refreshTickets } from './tickets.js';
import { specialStart, specialSettle } from './special-op.js';
import { outfitColor } from './prestige.js';
import { tintArms } from './arm-rig.js';
import { ITEMS, def } from './items.js';
import { rarityOf } from './rarity.js';
import { resolveHit, rayHumanoid, PART_LABEL } from './combat.js';
import { ballisticsOf, bulletSpeed, falloffMul } from './weapon-stats.js';   // bullet drop + damage falloff
// 赤の銃の弾は敵を抜ける: how many more enemies behind the first one a round reaches, and what each body takes off it
const RED_PIERCE = 2, PIERCE_KEEP = 0.75;
const BULLET_STEPS = [0, 12, 30, 60, 100, 150, 210, 280, 350, 420];
import { wstats } from './mods.js';
import { InventoryUI, uiConfirm } from './ui/inventory-ui.js';
import { Hideout } from './ui/hideout.js';
import { TitleMenu } from './ui/title-menu.js';   // title screen + main menu
import { roomFrame } from './hideout3d.js';   // 3D hideout room behind the hideout UI
import { fovBase, applyAudioPrefs, bindKey, prefs } from './settings.js';
import { afterRaid } from './insurance.js';
import { masterKill } from './master-fx.js';
import { cosmeKill, cosmeRaidStart } from './cosme.js';   // 外観: 撃破数カウンター・撃破演出・ネームプレート（依存なし）
import { currentTitle } from './achievements.js';
import { showAfterRaid } from './ui/base-ui.js';
import { raidStart as tasksRaidStart, raidKill as tasksRaidKill, raidTick as tasksRaidTick, raidEnd as tasksRaidEnd } from './tasks.js';
import { updateRaidTasks } from './ui/tasks-ui.js';
import { setGoalsGame } from './goals.js';
import { Weather } from './weather.js';
import { repairProfileGrids } from './grid-fix.js';
import { fixNesting } from './rig-supply.js';
import { giveStarterBox, retireKeyCases, retireArmoredRigs } from './stash-box-gift.js';
import { stashGrids, autoInstallBoxes } from './stash-box.js';
import { perfInit, perfTick } from './perf-guard.js';
import { installTabGuard, enterFullscreen } from './tab-guard.js';
import { installHoverTip } from './ui/hover-tip.js';
import { Glass } from './glass.js';   // breakable window glass   // item details on hover on every screen
import { collectRaid } from './collection.js';   // コレクション: item compendium / extraction records
import { newStats, trailStep, lootStep, pack as packRaid } from './raid-track.js';   // 戦闘記録
import { showRaidReport, ownSell, gearKey } from './ui/result-screen.js';
import { recordRaid } from './raid-log.js';   // 持ち帰り履歴   // Ctrl+W protection
import { VCursor } from './ui/vcursor.js';   // raid inventory cursor that starts at the screen centre   // GPU check + auto quality   // one-time free stash box (倉庫拡張ボックス)
import { ensureProgress, SKILLS, SKILL_MAX_PTS, MAX_LEVEL, xpStep } from './progress.js';
import { FACILITIES, ensureBase, applyStash } from './base.js';
import { BossDirector } from './bosses.js';
import { introCamera, introOn } from './boss-stage.js';
import { bossRaidState, bossMusic } from './boss-raid.js';   // more bosses (src/boss-roster.js) + ボスレイド mode, registered into BossDirector
import { SquadDirector } from './squad.js';   // hireable AI squadmates (src/squad.js)
import { spawnGuardPosts } from './guard-posts.js';
import { Airdrop } from './airdrop.js';
import { MapEvents } from './map-events.js';   // convoy / blackout / blizzard events (src/map-events.js)
import { ExtractRules } from './extract-rules.js';
import { scavRecover, scavSpawn, scavRaidStart, scavTick, scavKill, scavSettle, scavResultUI } from './scav.js';   // scavenger raid mode
import { killcamStart, killcamUpdate, killcamCamera, showDeathRecap } from './killcam.js';   // death recap + killcam
import { metaRaidStart, metaKill, metaHit, metaRaidEnd } from './seasons.js';   // season score + weapon mastery (src/seasons.js, src/mastery.js)
import { seasonResultUI } from './ui/season-ui.js';
import { afterRaid as rankAfterRaid } from './online/rank.js';
import { clamp, damp, lerp, rand, shuffle } from './utils.js';
import { touchMode, installTouchViewport, fullscreenBroken } from './touch-mode.js';   // スマホ対応 (タッチモード)
import { PhotoMode } from './photo-mode.js';   // フォトモード (F9 / pause menu)

const QUALITY = {
  low: { pr: touchMode ? 1.0 : 0.7, shadow: 1024, bloom: false, pbr: false },   // pbr: real texture sets (src/surfaces.js)
  medium: { pr: 1.0, shadow: 2048, bloom: true, pbr: true, lod: 0.5 },   // lod: how far the finest level of a model reaches (src/prop-models.js)
  high: { pr: Math.min(window.devicePixelRatio || 1, 1.5), shadow: 4096, bloom: true, pbr: true },
};
const RAID_TIME = 20 * 60;
const EXTRACT_TIME = 7;
const BASE_FOV = 72;

// colour grade shader: src/postfx.js (GradeShader)

applyKeyUses();   // 鍵の使用回数（値段の表）。全部の鍵が登録された後
function loadSettings() {
  const d = { sens: 1, vol: 0.8, quality: touchMode ? 'low' : 'medium', crosshair: true };   // タッチ端末は初期値を軽く (画質プリセット「低」+ postfx.js の自動は軽量設定)
  try { return { ...d, ...JSON.parse(localStorage.getItem('greyzone_settings') || '{}') }; } catch (e) { return d; }
}

class Game {
  constructor() {
    this.settings = loadSettings();
    if (!QUALITY[this.settings.quality]) this.settings.quality = 'medium';
    this.quality = QUALITY[this.settings.quality];
    this.time = 0;
    this.state = 'boot';
    this.maxDt = 0.05;
    this.forceControls = /[?&]test(?![a-z])/i.test(location.search);   // ?testsave はセーブを分けるだけ（操作はふだんと同じ）
    this.shake = 0;
    let warned = -1e9;   // storage full / blocked: say so instead of losing the progress in silence
    Profile.onSaveFail = () => { const t = performance.now(); if (t - warned < 60000) return; warned = t; import('./ui/inventory-ui.js').then((m) => m.toast('セーブできなかった — ブラウザの保存領域が一杯か、保存が禁止されている。設定の「セーブの引っ越し」で書き出しておくと安全', 'bad')); };
    this.profile = ticketRecover(scavRecover(Profile.load()));   // a reload mid scav run gives the real loadout back (src/scav.js)
    tintArms(outfitColor(this.profile));
    this.bootEconomy();
    try {   // item sizes can change between versions → re-place anything that no longer fits
      const moved = fixNesting(this.profile) + repairProfileGrids(this.profile);   // no bag-in-bag, then re-place resized items / rig pouches
      if (moved) { this.profile.save(); setTimeout(() => import('./ui/inventory-ui.js').then((m) => m.toast(`サイズが変わったアイテム ${moved} 点を整理した`, 'info')), 4200); }
    } catch (e) { console.error(e); }
    { const m = retireKeyCases(this.profile); if (m) setTimeout(() => import('./ui/inventory-ui.js').then((x) => x.toast(m, 'info')), 4400); }   // key cases removed: refund + keys to the pouch
    { const m = retireArmoredRigs(this.profile); if (m) setTimeout(() => import('./ui/inventory-ui.js').then((x) => x.toast(m, 'info')), 5200); }   // armored rigs removed: refund + contents to the stash
    { const m = giveStarterBox(this.profile); if (m) setTimeout(() => import('./ui/inventory-ui.js').then((x) => x.toast(m, 'good')), 3800); }   // one-time stash box gift (src/stash-box-gift.js)
    // dev-only cheats: gifts / max-out / unlock-all apply only on this PC's dev server (or with ?max).
    // The public build (GitHub Pages) starts every new player from a fresh default profile.
    const DEV_GIFTS = TEST_SAVE;   // 開発用の配布はテスト用セーブだけ（本番のセーブに混ぜない）
    if (DEV_GIFTS) {
    // one-time gift requested by the player: +₵5,000,000
    try {
      if (!localStorage.getItem(saveKey('greyzone_gift_5m'))) {
        earn(this.profile, 5000000, 'dev');
        this.profile.save();
        localStorage.setItem(saveKey('greyzone_gift_5m'), '1');
        setTimeout(() => import('./ui/inventory-ui.js').then((m) => m.toast('資金 ₵5,000,000 を受け取った', 'good')), 1500);
      }
    } catch (e) { /* storage unavailable */ }
    // one-time "max everything" requested by the player (re-apply any time with ?max)
    try {
      if (!localStorage.getItem(saveKey('greyzone_max_v1')) || /[?&]max\b/.test(location.search)) {
        this.maxOut();
        localStorage.setItem(saveKey('greyzone_max_v1'), '1');
        setTimeout(() => import('./ui/inventory-ui.js').then((m) => m.toast('レベル・スキル・隠れ家をMAX、資金 ₵10,000,000 に設定した', 'good')), 1800);
      }
    } catch (e) { /* storage unavailable */ }
    // one-time gift requested by the player: +₵200,000,000
    try {
      if (!localStorage.getItem(saveKey('greyzone_gift_200m'))) {
        earn(this.profile, 200000000, 'dev');
        this.profile.save();
        localStorage.setItem(saveKey('greyzone_gift_200m'), '1');
        setTimeout(() => import('./ui/inventory-ui.js').then((m) => m.toast('資金 ₵200,000,000 を受け取った', 'good')), 3400);
      }
    } catch (e) { /* storage unavailable */ }
    // one-time: unlock every melee weapon (requested by the player)
    // every load: all melee weapons + every gun / melee skin stay unlocked (new ones included)
    try {
      const n = this.unlockAllMelee();
      if (!localStorage.getItem(saveKey('greyzone_unlock_all_v2'))) {
        localStorage.setItem(saveKey('greyzone_unlock_all_v2'), '1');
        setTimeout(() => import('./ui/inventory-ui.js').then((m) => m.toast(`近接武器・スキンをすべて解放した（+${n}）`, 'good')), 2600);
      }
    } catch (e) { /* storage unavailable */ }
    }
    this.audio = new AudioEngine();
    this.audio.setVolume(this.settings.vol);
    applyAudioPrefs(this.audio);   // settings.js: SFX / music volume

    const canvas = document.getElementById('game');
    const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.debug.checkShaderErrors = !import.meta.env?.PROD;   // the published game does not stop to ask the card how each program went
    r.localClippingEnabled = true;      // a blade in a body ends at the skin (melee-motion.js SKIN)
    r.setPixelRatio(this.quality.pr);
    r.setSize(window.innerWidth, window.innerHeight);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    this.renderer = r;
    uploader.texture = (t) => r.initTexture(t); uploader.ready = (s) => this.warmGuns(false, s);      // weapon-models.js: full gun models
    addEventListener(WEAPON_MODELS_EVENT, (e) => { if (e.detail.length > 1) { this.fetchGear(); this.warmGuns(); } });
    perfInit(this);
    installTabGuard(this);
    installHoverTip();
    this.vcursor = new VCursor();
    if (touchMode) import('./ui/touch-controls.js').then((m) => m.installTouchControls(this)).catch((e) => console.error(e));   // 仮想スティック / ボタン / 長押し・ダブルタップ変換 (src/ui/touch-controls.js)

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(BASE_FOV, window.innerWidth / window.innerHeight, 0.05, 1200);
    this.camera.rotation.order = 'YXZ';
    this.viewScene = new THREE.Scene();
    this.viewCam = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.01, 10);

    // image-based lighting so metals don't render black
    const pm = new THREE.PMREMGenerator(r);
    const envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex; this.scene.environmentIntensity = 0.35;
    this.viewScene.environment = envTex; this.viewScene.environmentIntensity = 0.55;
    this.phys = new Physics();
    preloadProps(this.quality);   // public/models/props/*.glb (src/prop-models.js)
    this.world = new World(this.scene, this.phys, this.quality, 7);
    this.world.initSurfaces?.(r);   // PBR textures: anisotropy + pre-upload while the menu is up (src/surfaces.js)
    this.containers = new LootContainers(this.scene, this.phys, this.world);
    this.lightVol = new LightVolume(this);
    this.nav = new NavGrid(this.phys, HALF + 4, 1);
    this.effects = new Effects(this.scene, this.audio);
    this.glass = new Glass(this);
    this.vm = new ViewModel(this.viewScene); this.vm.lens = this.viewCam; this.vm.sfx = (n, o) => { try { this.audio.sfx(n, o); } catch (e) { /* no sound is no reason to stop */ } };
    this.input = new Input(canvas);
    this.hud = new HUD(document.getElementById('hud'), this);
    this.player = new Player(this);
    this.map = new MapView(this);
    this.bots = new Bots(this, this.nav);
    this.throwables = new Throwables(this);   // grenades / smoke / flash / knives (src/throwables.js)
    this.doors = new Doors(this);           // locked rooms (src/doors.js)
    this.bosses = new BossDirector(this);   // boss squads (src/bosses.js)
    this.ground = new Ground(this);         // items dropped on the ground (src/ground.js)
    this.airdrop = new Airdrop(this);       // airdrop event (src/airdrop.js)
    this.mapEvents = new MapEvents(this);   // 輸送車襲撃 / 停電 / 吹雪 (src/map-events.js)
    this.xrules = new ExtractRules(this);   // conditional extracts (src/extract-rules.js)
    this.squad = new SquadDirector(this);   // hired AI squadmates (src/squad.js)

    this.inv = new InventoryUI(document.getElementById('inv-root'), {
      audio: this.audio,
      onUse: (it, grid, anyGrid) => this.player.useMed(it, grid, anyGrid),
      onChange: () => this.onInvChange(),
      isRange: () => !!this.rangeMode,   // 射撃場: 改造 opens the free-parts sandbox (src/ui/range-armory.js)
      onRangeGear: () => { this.startValue = this.profile.carriedValue(); },   // free range parts are not "profit"
      getHealth: () => this.player.health.toUI(),
      onDrop: (it) => { const pile = this.state === 'raid' ? this.ground.drop(it) : null; if (pile && !this.inv.loot) this.inv.loot = pile; return !!pile; },   // 地面に捨てる
      getRaidProfit: () => (this.state === 'raid' ? this.profile.carriedValue() - this.startValue : null),
      tabStats: () => tabStatsHTML(this),   // 新しい画面の Tab の上の帯 (src/ui/tab-stats.js)
      getRaidFound: () => (this.state === 'raid' && this.startUids ? this.foundWorth() : 0),
      ownPiece: (from, part) => { if (this.state === 'raid' && this.startUids?.has(from.uid)) this.startUids.add(part.uid); },   // split off / unloaded from one's own thing
      onClose: () => this.onInvClosed(),
      onDragLoad: (w, ammo, grid) => this.dragLoad(w, ammo, grid),   // raid: ammo dragged onto a gun (any bag)
      getReload: () => { const P = this.player, R = P?.reload; return R?.src && P.item ? { uid: P.item.uid, k: R.shotgun ? 0.5 : R.t / R.dur } : null; },
    });
    setGoalsGame(this);   // achievements popup sfx / in-raid goal tracking (src/goals.js)
    this.hideout = new Hideout(document.getElementById('menu-root'), this);
    this.tutorial = new Tutorial(this);   // lobby tour + first-raid checklist (src/tutorial.js)
    this.story = new StoryMode(this);     // ストーリーモード: game.storyRun が真の間は通常の精算・保険・タスク・記録を走らせない

    this.setupPost();
    this.weather = new Weather(this);
    window.addEventListener('resize', () => this.onResize());
    this.input.onLockChange = (locked) => this.onLockChange(locked);
    this.bindPause();
    this.photo = new PhotoMode(this);   // src/photo-mode.js: loop returns early while photo.active
    // unlock audio on first gesture
    const unlock = () => { this.audio.init(); };
    this.titleMenu = new TitleMenu(this);
    window.addEventListener('pointerdown', unlock, { capture: true });
    window.addEventListener('keydown', unlock, { capture: true });

    this.timer = new THREE.Timer();
    this.timer.connect?.(document);
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
    this.toMenu();
    this.titleMenu.show('title');   // START → main menu → mode select
    { const end = performance.now() + 10000; within(Promise.all([preloadWeaponModels(), propsReady(), loadChars()]), end).then(() => quiet(end)).then(uncover); }   // the menu opens with its real surfaces (src/ready.js)
  }

  setupPost() {
    // world → [thermal] → GTAO → world DOF → viewmodel → bloom → output → grade → [NVG] → FXAA|SMAA (src/postfx.js)
    buildComposer(this);   // sets this.composer / bloom / grade / viewPass / post
    this.gfx = new Gfx(this);   // quality presets, shadow fit, HDRI environment, DOF state
  }

  onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.viewCam.aspect = w / h; this.viewCam.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.composer.setPixelRatio?.(this.renderer.getPixelRatio());
  }

  // ------------------------------------------------ settings / profile (used by Hideout)
  applySettings(s = this.settings) {
    this.settings = s;
    try { localStorage.setItem('greyzone_settings', JSON.stringify(s)); } catch (e) { /* */ }
    this.audio.setVolume(s.vol ?? 0.8);
    const q = QUALITY[s.quality] || QUALITY.medium;
    if (q !== this.quality) {
      this.quality = q;
      this.world.applyQuality?.(q);   // low = canvas textures, medium/high = PBR (src/surfaces.js)
      this.renderer.setPixelRatio(q.pr);
      this.bloom.enabled = q.bloom;
      this.onResize();
    }
    this.gfx?.apply();   // AO / shadows / DOF / grain / AA for the preset + overrides (src/postfx.js)
  }
  /** Own every melee weapon (profile.melee.owned). */
  unlockAllMelee() {
    const P = this.profile;
    const m = P.melee || (P.melee = { owned: ['w_knife'], sel: 'w_knife' });
    let n = 0;
    for (const id of Object.keys(ITEMS)) if (ITEMS[id].type === 'melee' && !m.owned.includes(id)) { m.owned.push(id); n++; }
    const sk = P.skins || (P.skins = []);
    for (const id of [...Object.keys(SKINS), ...Object.keys(MELEE_SKINS)]) if (!sk.includes(id) && !SKINS[id]?.forge) { sk.push(id); n++; }   // forge: made in the 討伐工房 only
    P.save();
    return n;
  }
  /** Player level, all skills and all hideout facilities to max; money = ₵10,000,000. */
  maxOut() {
    const P = this.profile;
    const pr = ensureProgress(P);
    let xp = 0;
    for (let L = 1; L < MAX_LEVEL; L++) xp += xpStep(L);
    pr.xp = Math.max(pr.xp, xp);
    for (const k of Object.keys(SKILLS)) pr.skills[k] = SKILL_MAX_PTS;
    const b = ensureBase(P);
    for (const f of FACILITIES) b.lv[f.id] = f.levels.length;
    b.build = null;
    if (!b.fundT) b.fundT = Date.now();
    applyStash(P);
    this.unlockAllMelee();
    P.money = 10000000;
    P.save();
  }
  /** 起動時: 旧セーブの移行と、途中で閉じた出撃の精算。テスト用セーブ・別タブの知らせ。 */
  bootEconomy() {
    // 無料チケットの支給（移行した日が起点）
    setTimeout(() => { if (this.profile.econ && refreshTickets(this.profile)) this.profile.save(); }, 0);
    const say = (m, kind = 'info', at = 2000) => setTimeout(() => import('./ui/inventory-ui.js').then((x) => x.toast(m, kind)), at);
    let stale = false;
    Profile.onStale = () => { if (stale) return; stale = true; say('別のタブで進んでいます — このタブの変更は保存されません。再読み込みしてください', 'bad', 0); };
    try {
      const moved = migrateEcon(this.profile), cut = recoverOpen(this.profile);
      if (moved === 'blocked') say('保存領域が足りず、セーブの控えを作れなかったので、値段の移行を止めた。空きを作って再読み込みしてください', 'bad');
      else if (moved) say(`値段の見直し: 持ち物の評価 ₵${moved.oldValue.toLocaleString()} → ₵${moved.newValue.toLocaleString()}（現金と持ち物はそのまま）`, 'info', 3000);
      if (cut) say(cut.streak > 1 ? '出撃の途中で閉じられた回が続いている（出撃数に数えた。参加費は戻らない）' : '前の出撃は途中で終了した扱いになった（装備はそのまま）', 'warn', 2600);
      if (moved || cut) this.profile.save();
    } catch (e) { console.error('[economy]', e); }
    if (TEST_SAVE) {
      const tag = document.createElement('div');
      tag.textContent = 'テスト用セーブ';
      tag.style.cssText = 'position:fixed;top:4px;left:50%;transform:translateX(-50%);z-index:99999;padding:2px 10px;background:#b03a2a;color:#fff;font:700 11px/1.6 sans-serif;pointer-events:none;border-radius:3px';
      document.body?.appendChild?.(tag);
    }
  }
  /** 画面からの保存。出撃中は全体を保存しない（拾った物を持ったままタブを閉じられないように）。 */
  saveProfile() { if (this.state !== 'raid' && this.state !== 'dying') this.profile.save(); }
  resetProfile() { this.profile = Profile.reset(); this.profile.save(); }

  // ------------------------------------------------ states
  toMenu() {
    this.state = 'menu';
    this.hud.show(false);
    document.getElementById('pause').classList.remove('show');
    this.hideout.show();
    if (this.titleMenu?.enteredHideout) this.tutorial?.maybeLobby();   // first-run tour: only after 脱出 was picked in the main menu
    this.audio.setWorld(null);
    this.audio.setAmbience('hideout');
    this.audio.setMusic(0);
    this.audio.setMuffle(0);
    this.audio.setHeartbeat(0);
    this.menuCam = 0;
    this.weather?.end();
  }

  /** Switch the playable map: new World (scene + physics boxes), loot spots and nav grid. */
  loadMap(mapId) {
    const old = this.world;
    old.dispose?.();
    this.phys.boxes.length = 0;
    for (const c of this.phys.cells) c.length = 0;
    this.world = new World(this.scene, this.phys, this.quality, 7, mapId, old.M);
    if (this.bloom) this.bloom.strength = this.world.bloom ?? 0.35;      // a map may ask for less glare (no air on the moon)
    if (this.containers.group) this.scene.remove(this.containers.group);
    this.containers = new LootContainers(this.scene, this.phys, this.world);
    this.nav = new NavGrid(this.phys, (this.world.half || HALF) + 4, 1);
    this.bots.nav = this.nav;
  }

  /** Full screen for the sortie: asked at the press of the button and once more when the raid begins (tab-guard.js keeps the wish when the browser refuses). */
  wantFullscreen() { if (prefs.autoFullscreen && !(touchMode && fullscreenBroken()) && !document.fullscreenElement && !new URLSearchParams(location.search).has('test')) enterFullscreen(); }
  needMap(mapId) { if ((this.world.mapId || 'outskirts') !== mapId || this.world.propGen !== propGen()) this.loadMap(mapId); }
  /** Before every sortie, behind the cover: fetch what the map, the guns and the people need, build the map, wait for its surfaces. 25 s at most (slow line: the rest changes over later, as before). Call uncover() once the raid runs.
   *  check: 出撃画面からの時。行き先の表示、読み込み失敗の再試行、操作の確認を出す (ui/load-screen.js)。 */
  async prepareRaid(mapId, { check = false, gear = true } = {}) {
    cover('区域データを構築中…'); showTips(mapId);
    const screen = check ? await import('./ui/load-screen.js').catch((e) => console.warn('[load-screen]', e)) : null;
    try { screen?.showInfo(this, mapId, { gear }); } catch (e) { console.warn('[load-screen]', e); }
    for (;;) {
      const end = performance.now() + 25000; let timely = false;
      try {
        preloadProps(this.quality); this.fetchGear(); note('素材を読み込み中…');
        await within(Promise.all([awaitMap(mapId, 25000), preloadWeaponModels(), propsReady(), loadChars()]), end);
        note('区域を組み立て中…'); await new Promise((r) => setTimeout(r, 30));
        this.needMap(mapId); await within(wholeReady(), end);
        if (!(timely = await quiet(end))) console.warn('[ready] started before every file had arrived');
      } catch (e) { console.error('[ready]', e); }
      const why = screen?.problem(timely);
      if (!why || !(await screen.askRetry(why))) break;
      cover('もう一度読み込み中…'); await within(screen.retry(), performance.now() + 25000);
    }
    await screen?.controlCheck(this);
  }
  async uncover() { this.lockCheck = false; if (this.state !== 'raid') this.input.exitLock(); if (this.state === 'raid') this.settling = { yaw: 0, gaps: [], n: 0, hold: true };      // nothing is drawn and no time passes until the card is ready
    await within(wholeReady(), performance.now() + 1500); try { await this.settle(); } catch (e) { console.error('[settle]', e); } finally { this.settling = null; } hideTips(); return uncover(); }
  /** Behind the cover, before the clock runs: everything the card has to do for the first time. The first look around used to build its programs and send its pictures one by one, a jolt for each. So: all programs of the map at once, one turn of the camera, then wait until the frames come evenly. 25 s at most. */
  async settle() {
    if (this.state !== 'raid' || !this.composer) return; const r = this.renderer, t0 = performance.now(), end = t0 + 25000, S = this.settling ||= { yaw: 0, gaps: [], n: 0, hold: true }; note('描画を準備中…');
    const frames = async (n) => { const to = S.n + n; while (S.n < to && performance.now() < end) await new Promise((q) => setTimeout(q, 4)); };
    this.updateRaid(0.001); this.weather?.update(0.001); this.world.update(0.001, this.time, this.camera.position); this.lightVol.update(0.001); this.gfx?.update(0.001);      // the light the programs are made for
    const rt = r.getRenderTarget(); let p; try { r.setRenderTarget(this.composer.renderTarget1); p = r.compileAsync(this.scene, this.camera); } finally { r.setRenderTarget(rt); } await within(p, end);
    S.hold = false; S.all = performance.now() - t0; await frames(2); await within(Promise.all([this.bots?.warm?.(), warmGuns(this), warmGuns(this, true)]), end);
    if (!touchMode) S.whole = await drawAll(r, this.scene, this.camera, this.composer.renderTarget1, () => performance.now() > end - 1500);      // (a phone has not the memory for all of it at once)
    for (let i = 0; i < 8; i++) { S.yaw = i / 8 * Math.PI * 2; await frames(2); } S.yaw = 0;
    do { await frames(1); } while (performance.now() < end && !(S.gaps.length >= 8 && Math.max(...S.gaps.slice(-8)) < Math.max(34, 1.8 * [...S.gaps.slice(-8)].sort((a, b) => a - b)[4])));
    console.info('[settle]', Math.round(S.all), Math.round(performance.now() - t0), 'ms', JSON.stringify(S.whole || null));
  }   // (guns handed out by the mission or the scav kit are only known now)
  startRaid(mapId = 'outskirts') {
    const P = this.profile; this.fetchGear();
    this.wantFullscreen();   // keyboard lock in fullscreen keeps Ctrl+数字 in the game (tab-guard.js)
    if (!this.rangeMode && !this.scavRun && !this.ticketRun) { try { P.lastLoadout = captureLoadout(P, '前回の装備'); P.lastLoadout.id = 'last'; P.lastLoadout.melee = null; } catch (e) { console.warn('[lastLoadout]', e); } }   // 前回の装備
    if (!P.equip.primary && !P.equip.secondary) {
      // allowed, but warn: no weapon
    }
    if (prefs.autoKeys && !this.rangeMode && !this.scavRun && !this.ticketRun) { try { const msg = fillCardsMsg(fillCards(P), true); if (msg) setTimeout(() => this.hud.toast?.(msg, 'info'), 1600); } catch (e) { console.error('[autoCards]', e); } }   // カードキー一括 (src/keycards.js)
    preloadProps(this.quality);
    this.needMap(mapId);   // map select (src/maps/) · props that arrived after the world was built
    this.titleMenu?.dismiss();
    this.hideout.hide();
    this.state = 'raid';
    this.raidT = 0;
    this.timeLeft = mapMeta(this.world.mapId).time || RAID_TIME;
    this.containers.reset();
    this.doors?.reset();
    try { this.glass.prepare(this.world); } catch (e) { console.error('[glass]', e); }   // window panes (src/glass.js)
    this.bots.clear();
    this.effects.clear?.();
    this.bullets = [];
    this.shot = null;
    this.throwables.clear();
    // spawn
    const sp = (this.storyRun && this.story.spawnPoint()) || (this.scavRun && scavSpawn(this)) || this.world.playerSpawns[Math.floor(Math.random() * this.world.playerSpawns.length)];
    this.spawnPoint = sp;
    const k = this.nav.nearestWalkable(sp.x, sp.z, 12);
    const c = k >= 0 ? this.nav.center(k) : sp;
    this.player.spawn(c.x, c.z, sp.yaw);
    try { warmSight(this); } catch (e) { console.warn('[vault]', e); }
    // extracts: 3 random of 4, never the one right next to spawn
    const ex = shuffle(this.world.extracts.filter((e) => Math.hypot(e.x - sp.x, e.z - sp.z) > 60).slice());
    this.extracts = ex.slice(0, 3).map((e) => ({ ...e, open: true }));
    if (this.world.rt) this.extracts = this.world.rt.start(this, sp);   // map-specific (conditional extracts)
    this.extracts = this.storyRun ? this.story.extractsInit() : this.xrules.start(this.extracts, sp);   // paid / no-backpack / power / late extracts (src/extract-rules.js)
    this.ground.clear();
    if (!this.storyRun) this.tutorial?.onRaidStart();
    this.extracting = null;
    setHighRate(!this.scavRun && !this.storyRun && !this.rangeMode && Math.random() < (this.bossRaidPending ? HIGH_RATE_BOSS : HIGH_RATE_CHANCE));   // ハイレートマッチ (high-rate.js): rolled before bots / containers roll their loot
    this.hud.setHighRate?.(highRate());
    // 作戦難度 (map select): 機密 / 極秘 need the gear value; scav / range runs are always ノーマル, a boss raid runs at its own 難度 (loot, enemies and events too, not only the bosses)
    { const want = this.scavRun || this.storyRun || this.rangeMode ? 'normal' : (this.bossRaidPending ? this.bossRaidTier : this.raidTierChoice) || 'normal';
      setRaidTier(this.ticketRun ? this.ticketRun.tier : P.entryValue() >= raidTierDef(want).min ? want : 'normal'); this.raidTierChoice = null; }
    setMeleeSeen(this.profile.melee?.owned);
    setRaidMap(this.world.mapId || 'outskirts');   // マップ別カードキー: other maps' keys drop at 1/3 (high-rate.js)
    this.hud.setRaidTier?.(raidTier());
    { const n = this.containers.addExtras(this.phys, raidTier() === 'zetsumitsu' ? 0.9 : raidTier() === 'gokuhi' ? 0.7 : raidTier() === 'kimitsu' ? 0.35 : 0); if (n) console.info('[raidTier] extra containers', n); }   // 機密 +35% / 極秘 +70% 漁り場所 (src/loot.js)
    if (raidTier() !== 'normal') setTimeout(() => this.hud.toast?.(raidTier() === 'zetsumitsu' ? '絶密作戦 — 敵は精鋭。ボス・護衛・傭兵は金の装備と弾' : raidTier() === 'gokuhi' ? '極秘作戦 — 高レア物資と重装備の敵が多い' : '機密作戦 — レア物資と上質な装備の敵が多い', 'warn'), 1200);
    if (!this.storyRun) weeklyRaidStart(this, this.world.mapId || 'outskirts');   // 特殊作戦: (before the bots spawn: enemy HP rule) activate the chosen weekly operation (src/weekly-ops.js)
    if (!this.storyRun) this.bots.populate(this.world, sp);   // story: enemies come from the mission objectives
    if (!this.storyRun) spawnGuardPosts(this);   // sentries on floors the ground nav can't reach (src/guard-posts.js)
    if (!this.storyRun) this.squad.onRaidStart();   // hired squadmates spawn next to the player (src/squad.js)
    if (!this.storyRun) this.bosses.onRaidStart(sp);   // roll boss squads + intel hint
    this.hud.setBossRaid?.(!this.storyRun && !!bossRaidState());
    if (!this.storyRun && !bossRaidState()) this.bots.populateBounty(this.world, sp);   // 賞金首: not in a boss raid; after the bosses (keeps away from them, src/bounty.js)
    if (!this.storyRun) this.mapEvents.start();   // roll the in-raid map events (src/map-events.js)
    if (!this.storyRun) this.airdrop.start();   // after the bosses: a boss raid gets its own two drops (src/airdrop.js)
    this.startUids = new Set();
    const own = (it) => { this.startUids.add(it.uid); for (const m of Object.values(it.mods || {})) if (m) own(m); };   // fitted parts too: taking one off does not make it loot
    this.allCarried().forEach(own);
    this.startValue = P.carriedValue();
    this.startUnits = units(ledgerCarried(P));   // 収支の記録 (src/raid-ledger.js)
    this.startEntry = P.entryValue();
    this.map.pins = []; this.raidTrail = []; this.raidKills = []; this._trailT = 0; this.raidStats = newStats(); this.startGear = gearKey(P);   // マップピン / リザルトの移動経路
    cancelAnimationFrame(this.inv._profitRaf); this.inv._profitShown = null; this.inv._profitTo = null;   // 今回の収支 counter starts fresh
    if (!this.storyRun) tasksRaidStart(this);   // tasks / XP / skills tracking
    if (!this.storyRun) metaRaidStart(this);   // season stats + weapon mastery
    cosmeRaidStart(this, this.storyRun ? null : currentTitle(this.profile));   // ネームプレート
    { const on = rankedStart(this, !!this.rankedChoice && !this.scavRun && !this.ticketRun && !this.storyRun && !this.rangeMode); this.rankedChoice = false; this.hud.setRanked?.(on);   // ランクマッチ (src/ranked.js)
      if (on) setTimeout(() => this.state === 'raid' && this.hud.toast('ランクマッチ — 脱出・撃破・持ち帰りでポイントが増える', 'info'), 3400); }
    if (this.scavRun) scavRaidStart(this, sp);   // scav run: mid-raid clock, neutral drifters nearby
    this.dyingT = 0; this.killedBy = null;
    this.deathRecap = null; this.killcam = null; this.slowMo = 1; this.player.hitLog = [];   // killcam.js
    this.minimap?.destroy(); this.minimap = new Minimap(this);   // HUD minimap (src/minimap.js)
    this.hud.show(true);
    this.hud.hintT = 14;
    this.hud.showExtracts(9);
    if (highRate()) setTimeout(() => this.state === 'raid' && this.hud.toast(bossRaidState() ? 'ハイレートのボスレイド — 高レアの物資が出やすく、報酬ケースも豪華になる' : 'ハイレートマッチ — このマッチはレアリティの高いアイテムが出やすい', 'good'), 1800);
    this.hud.weaponChanged(this.player.item);
    this.audio.init();
    this.audio.setWorld(this);   // surroundings for reverb / ambience / floor materials (audio-scene.js)
    this.audio.setAmbience('raid');
    this.audio.setMusic(-1);
    whenOpen(() => this.audio.sfx('raid_start'));
    const wx = this.weather?.begin(weeklyWeather(plannedWeatherOpts(this)));   // pre-rolled in the briefing (ui/raid-briefing.js)
    this.raidPlan = null;   // re-roll for the next deploy   // time of day & weather (src/weather.js)
    this.musicLevel = -1; this.musicHold = 0;
    this.warmGuns(); this.warmGuns(true); this.ground.warm();
    this.input.requestLock();
    if (this.storyRun) this.story.onRaidStart();   // ストーリーモード: 目標・資料・チェックポイント (src/story/story-mode.js)
    else this.hud.toast(`作戦開始${wx ? `【${wx}】` : ''} — 降下地点：${sp.name || '不明'}　脱出地点を目指せ [${bindKey('extracts')}]`, 'info');
    if (!this.storyRun && !this.rangeMode) { openRaid(P, { map: this.world.mapId || 'outskirts', tier: raidTier(), mode: this.scavRun ? 'scav' : bossRaidState() ? 'boss' : 'normal' }); if (this.ticketRun) useTicket(P, this.ticketRun.kind); drawDiamond(P); drawJackpot(P); { const marks = sinkStart(this, raidTier()); if (marks) setTimeout(() => this.state === 'raid' && this.hud.toast?.(`偵察情報: ${marks.length}か所を地図に黄色の印で表示した`, 'info'), 4200); if (this.huntTarget) setTimeout(() => this.state === 'raid' && this.hud.toast?.('指名討伐: 指名したボスがこの区域にいる — マップ[M]に赤で表示', 'warn'), 3600); } { const op = specialStart(this, this.world.mapId || 'outskirts'); if (op) setTimeout(() => this.state === 'raid' && this.hud.toast?.(`特別作戦「${op.name}」— 生還せよ`, 'warn'), 3200); } P.save(); }   // 出撃の印（参加費を引いた後）
    if (!P.equip.primary && !P.equip.secondary) setTimeout(() => this.state === 'raid' && this.hud.toast('ナイファー出撃：背後や不意打ちで大ダメージ', 'warn'), 2600);
  }

  allCarried() {
    const out = [];
    const walk = (it) => { if (!it) return; out.push(it); if (it.grid) for (const c of it.grid.items) walk(c); };
    for (const s of SLOTS) walk(this.profile.equip[s]);
    for (const g of [this.profile.pockets, this.profile.secure, this.profile.keys]) for (const it of g?.items || []) walk(it);   // key pouch too: a key found in the raid goes straight there and must still count as found (図鑑・持ち帰り品)
    return out;
  }

  /** What is carried that was not brought in (fitted parts included): only this rising is shown as earnings. */
  foundWorth() {
    const P = this.profile; let v = 0;
    const walk = (it) => {
      if (!it) return;
      if (!this.startUids.has(it.uid)) { v += sellValue(it); return; }
      for (const c of it.grid?.items || []) walk(c);
      for (const m of Object.values(it.mods || {})) walk(m);
    };
    for (const s of SLOTS) walk(P.equip[s]);
    for (const g of [P.pockets, P.secure, P.keys]) for (const it of g?.items || []) walk(it);
    return v;
  }

  endRaid(status, extra = {}) {
    this.bullets = [];
    if (this.state !== 'raid' && this.state !== 'dying') return;
    clearDown(this);
    this.minimap?.destroy(); this.minimap = null;
    if (this.world.mapId === 'space') this.world.rt?.hud?.(this, false, true);   // 酸素の表示を片付ける (src/maps/space-play.js)
    const tierWas = raidTier();
    let routeImg = null, trail = this.raidTrail || [];   // リザルトの移動経路 (map.js routeImage) — drawn before the world / bots are cleared
    if (!this.rangeMode) try { const p = this.player.pos; if (this.raidStats) lootStep(this.raidStats, this.allCarried(), this.startUids, ownSell, p.x, p.z); trail = trailStep([...trail], p.x, p.z); routeImg = this.map.routeImage({ trail, loot: this.raidStats?.loot || [], kills: this.raidKills || [], spawn: this.spawnPoint, end: { x: p.x, z: p.z }, status }); } catch (e) { console.warn(e); }
    setHighRate(false); this.hud.setHighRate?.(false); setRaidTier('normal'); this.hud.setRaidTier?.('normal'); setRaidMap(null);
    if (this.rangeMode) { weeklyRaidEnd(); this.exitRange?.(); return; }   // shooting range: never a raid (src/ui/range-ui.js)
    if (this.storyRun) { this.story.onRaidEnd(status, extra); return; }   // ストーリーモード: 精算・保険・タスク・記録・図鑑は一切走らせない (src/story/story-mode.js)
    const P = this.profile;
    const dia = (() => {   // ダイヤの取得・生還・死亡保護（装備を失う前に調べる）
      const carried = new Set(this.allCarried().map((it) => it.uid)), secured = new Set();
      const walk = (it) => { secured.add(it.uid); it.grid?.items.forEach(walk); };
      P.secure.items.forEach(walk); P.keys?.items.forEach(walk);
      return endDiamond(P, status, carried, secured);
    })();
    P.stats.playTime = (P.stats.playTime || 0) + (this.raidT || 0);
    closeRaid(P);
    this.inv.close();
    this.map.toggle(false);
    this.input.exitLock();
    const found = this.allCarried().filter((it) => !this.startUids.has(it.uid));
    const wasScav = !!this.scavRun, wasTicket = !!this.ticketRun, wasBoss = !!bossRaidState();   // scavSettle() clears scavRun
    let kept = found;
    if (status !== 'survived') {
      const secure = new Set();
      const walk = (it) => { secure.add(it.uid); if (it.grid) it.grid.items.forEach(walk); };
      P.secure.items.forEach(walk);
      P.keys?.items.forEach(walk);   // key pouch survives death too
      kept = found.filter((it) => secure.has(it.uid));
      P.loseGear();
    }
    const baseRes = afterRaid(P, status, this.allCarried());   // insurance claims + medbay supplies (src/insurance.js)
    const carried = status === 'survived' ? P.carriedValue() : 0;
    const gained = kept.filter((it) => !kept.some((o) => o.grid && o.grid.items.includes(it))).reduce((s, it) => s + sellValue(it), 0);   // 新しく持ち帰った品の売値
    P.stats.raids++;
    if (status === 'survived') P.stats.survived++; else P.stats.deaths++;
    P.stats.kills += this.player.kills;
    const endValue = P.carriedValue();          // after loss: survivors keep all, the dead keep the secure pouch
    const profit = endValue - this.startValue;
    P.stats.bestHaul = Math.max(P.stats.bestHaul || 0, profit);
    P.stats.totalProfit = (P.stats.totalProfit || 0) + profit;
    try { recordRaid(P, { status, map: this.world.mapId || 'outskirts', extractName: extra.extractName, killedBy: this.killedBy, kills: this.player.kills, time: this.raidT, profit, kept, scav: wasScav, tier: tierWas }); const row = P.raidLog?.[0]; if (row) { row.rs = packRaid(this.raidStats, { trail, kills: this.raidKills || [], end: this.player.pos }); if (P.raidLog[10]) delete P.raidLog[10].rs; } } catch (e) { console.error('[raidLog]', e); }   // 持ち帰り履歴 (src/raid-log.js) — before cash is banked / scav haul moved
    try { collectRaid(P, { status, map: this.world.mapId || 'outskirts', profit, kept, kills: this.player.kills }); } catch (e) { console.error('[collection]', e); }   // コレクション (src/collection.js)
    const progress = tasksRaidEnd(this, status, kept, extra);   // XP, FIR marking, extract objectives
    const seasonRes = metaRaidEnd(this, status, profit);   // season score (src/seasons.js)
    if (seasonRes) seasonRes.ranked = rankedEnd(this, status, status === 'survived' ? gained : 0, tierWas);
    rankAfterRaid(this);   // online ranking (src/online/rank.js; does nothing until a server is set up and the player joined)
    this.bosses.onRaidEnd(status);   // boss trophies carried out → melee unlocks; hide banner
    this.squad.onRaidEnd(status, extra);   // squadmates near the extract bring back a loot share (src/squad.js)
    { const op = specialSettle(this, status); if (op) setTimeout(() => import('./ui/inventory-ui.js').then((m) => m.toast(`特別作戦「${op.name}」達成。称号「${op.title}」を得た`, 'good')), 2400); }
    { const show = sinkSettle(this, status); if (show) setTimeout(() => playExitShow(show), 300); else if (this.exitShowShort) { const s = this.exitShowShort; setTimeout(() => import('./ui/inventory-ui.js').then((m) => m.toast(`脱出演出の料金が ₵${s.toLocaleString()} 足りないため、演出は行わなかった（料金は引いていない）`, 'warn')), 1500); } }   // 有料の脱出演出 (src/sinks.js)
    const issued = !!(this.scavRun || this.ticketRun);
    const ledgerNow = ledgerCarried(P), ledgerEnd = units(ledgerNow);
    const scavRes = this.scavRun ? scavSettle(this, status) : null;   // scav run: haul → stash, real loadout back
    if (this.ticketRun) { const r = settleTicket(this); setTimeout(() => import('./ui/inventory-ui.js').then((m) => m.toast(`貸し出し装備を返却した。拾った品 ${r.moved}点を倉庫へ${r.mailed ? `（${r.mailed}点は郵便受け）` : ''}`, 'info')), 900); }   // 無料チケット
    let wopsRes = null; try { wopsRes = weeklyRaidSettle(this, status, { foundValue: status === 'survived' ? gained : 0, kills: this.player.kills, xp: progress.xp }); } catch (e) { console.error('[weekly-ops]', e); }   // 特殊作戦ボーナス (src/weekly-ops.js)
    // cash brought home (carried, secure pouch, or moved to the stash by a scav run) goes straight into funds
    let cashIn = 0;
    {
      const walk = (g) => { for (const it of [...g.items]) { if (ITEMS[it.id]?.type === 'cash') { cashIn += it.count || 0; g.remove(it); } else if (it.grid) walk(it.grid); } };
      for (const g of [...P.carryGrids(), ...stashGrids(P)]) if (g) walk(g);
      if (cashIn > 0) { earn(P, cashIn, 'cash'); setTimeout(() => import('./ui/inventory-ui.js').then((m) => m.toast(`持ち帰った現金 ₵${cashIn.toLocaleString()} を資金に入金した`, 'good')), 1200); }
    }
    let ledgerSum = null;   // 下の整理(バッグの中身を倉庫へ出す)より前に数える
    try { ledgerSum = ledgerSettle({ start: this.startUnits || new Map(), end: ledgerEnd, startUids: this.startUids, endItems: ledgerNow, cashIn, lose: !issued, costs: takeCosts(P), late: replaceCost(baseRes?.ins?.late || []) }); } catch (e) { console.error('[ledger]', e); }
    try { fixNesting(this.profile); autoInstallBoxes(this.profile); } catch (e) { console.error(e); }   // bags / rigs / stash boxes packed during the raid → unpacked to the stash (boxes → free install slot)
    let ledgerRec = null;
    try {
      ledgerRec = ledgerSum && addRecord(P, { at: Date.now(), status, map: this.world.mapId || 'outskirts', tier: tierWas, mode: wasScav ? 'scav' : wasTicket ? 'ticket' : 'normal',
        worn: this.startEntry || 0, brought: this.startValue || 0, unsold: endValue,
        ...ledgerSum });
      if (ledgerRec && P.raidLog?.[0]) P.raidLog[0].net = ledgerRec.net;
    } catch (e) { console.error('[ledger]', e); }
    this.profile.save();
    if (dia?.first) setTimeout(() => import('./ui/inventory-ui.js').then((m) => m.toast('ダイヤモンド「紅涙」を初めて持ち帰った', 'good')), 2000);
    this.bots.clear();
    this.throwables.clear();
    this.mapEvents.end(); this.airdrop.end(); this.xrules.end(); this.ground.clear(); this.tutorial?.onRaidEnd(status);   // remove crate / markers / generator
    this.vm.setWeapon(null, null);
    this.state = 'menu'; closeRaidSettings();
    this.hud.show(false);
    this.showResumeHint(false);
    document.getElementById('pause').classList.remove('show');
    this.grade.uniforms.uDark.value = 0;
    this.weather?.end();
    this.audio.setWorld(null);
    this.audio.setAmbience('hideout');
    this.audio.setMusic(0);
    this.audio.setMuffle(0);
    this.audio.setHeartbeat(0);
    if (status === 'survived') this.audio.sfx('extract_done'); else this.audio.sfx('raid_end_fail');
    this.hideout.showResult({
      status, extractName: extra.extractName, killedBy: this.killedBy, foundItems: kept,
      startValue: this.startValue, endValue, net: ledgerRec?.net ?? null, foundValue: gained,
      kills: this.player.kills, time: this.raidT, routeImg, carriedValue: status === 'survived' ? gained : this.startValue, xp: progress.xp, progress,
    });
    showAfterRaid(this.hideout.root, baseRes);
    if (wopsRes) showWeeklyResult(this.hideout.root, wopsRes);
    if (scavRes) scavResultUI(this.hideout.root, scavRes);
    ledgerResultUI(this.hideout.root, ledgerRec);
    seasonResultUI(this.hideout.root, seasonRes);
    diamondResultUI(this.hideout.root, dia, P, this.audio);   // ダイヤを持ち帰った時だけ (src/ui/diamond-fx.js)
    this.slowMo = 1; if (this.killcam) this.killcam.on = false;
    if (status === 'killed') showDeathRecap(this.hideout.root, this.deathRecap);   // killcam.js
    try { showRaidReport(this.hideout, { status, killedBy: this.killedBy, kept, stats: this.raidStats, trail, hasRoute: !!routeImg, kills: this.player.kills, mapId: this.world.mapId || 'outskirts', tier: tierWas, mode: wasBoss ? 'boss' : wasScav ? 'scav' : wasTicket ? 'ticket' : 'normal', startGear: this.startGear }); } catch (e) { console.error('[result]', e); }
  }

  // ------------------------------------------------ pause / pointer lock
  bindPause() {
    const pause = document.getElementById('pause');
    pause.querySelector('[data-resume]').addEventListener('click', () => { pause.classList.remove('show'); this.resumeLock(); });
    pause.querySelector('[data-photo]')?.addEventListener('click', () => this.photo.enter());
    pause.querySelector('[data-settings]')?.addEventListener('click', () => openRaidSettings(this));   // settings mid-raid (src/ui/raid-settings.js)
    pause.querySelector('[data-abandon]').addEventListener('click', async () => {
      if (!this.rangeMode && !this.storyRun) {   // it sits right under 設定: one slip must not cost the whole kit
        const ok = await uiConfirm('作戦を放棄しますか？', { title: '作戦放棄', titleEn: 'ABANDON', ok: '放棄する', cancel: '戻る', danger: true, sub: 'レイド失敗の扱いになり、装備中の物と持ち物をすべて失います（セキュアポーチと鍵ポーチの中身は残り、保険をかけた物は確率で戻ります）。' });
        if (!ok || this.state !== 'raid') return;
      }
      pause.classList.remove('show'); this.killedBy = '作戦放棄'; this.endRaid('mia');
    });
    document.addEventListener('pointerlockerror', () => {
      if (this.state !== 'raid' || this.inv.isOpen || this.forceControls || this.photo?.active) return;
      if (this.input.locked) return;   // 取れた後に届いた、前の要求の失敗の知らせ（ポーズにしない）
      const now = performance.now();
      if (now < (this._lockRetry || 0)) {   // refused right after Esc (~1.25 s in Chrome): stay on the hint and ask again
        this.showResumeHint(true);
        clearTimeout(this._lockTimer);   // 1回の要求で失敗の知らせは2回届く。予約は1つだけ（重ねると要求が倍々に増える）
        this._lockTimer = setTimeout(() => { if (this.state === 'raid' && !this.input.locked && !this.inv.isOpen && !pause.classList.contains('show')) this.input.requestLock(); }, 200);
      } else if (now < (this.lockGraceUntil || 0)) this.showResumeHint(true);
      else pause.classList.add('show');
    });
    document.getElementById('game').addEventListener('click', () => {
      if (this.state === 'raid' && !this.input.locked && !this.inv.isOpen && !this.photo?.active) { pause.classList.remove('show'); this.showResumeHint(false); this.resumeLock(); }
    });
  }

  /** The player asked to get back in: take the mouse, retrying while the browser still refuses. */
  resumeLock() { this._lockRetry = performance.now() + 2500; this.input.requestLock(); }

  onLockChange(locked) {
    const pause = document.getElementById('pause');
    if (this.photo?.active) return;   // フォトモード: pointer lock released on purpose
    if (locked && this.state === 'menu' && !this.lockCheck && !document.body.classList.contains('h3d-walk')) { this.input.exitLock(); return; }   // a lock asked for just before the raid ended arrives late: the result screen needs the cursor
    if (locked) { pause.classList.remove('show'); this.showResumeHint(false); this.lockGraceUntil = 0; return; }
    if (this.state !== 'raid' || this.forceControls) return;
    if (this.inv.isOpen) {   // Chrome swallows the Esc that releases the mouse: pass it on, so one press closes the inventory (menu / selection first)
      if (document.hasFocus() && this._invLocked) this.inv.onKey({ key: 'Escape', code: 'Escape', preventDefault() {}, stopImmediatePropagation() {} });
      return;
    }
    if (this.map.open) { this.map.toggle(false); this.showResumeHint(true); this.resumeLock(); return; }   // Esc on the map closes the map
    if (this.storyRun && this.story.run?.reading) { this.story.ui.closeDoc(); this.showResumeHint(true); this.resumeLock(); return; }   // … and on a story document closes the document
    this.showResumeHint(false); pause.classList.add('show');
  }

  get controls() { return this.state === 'raid' && !introOn() && !this.inv.isOpen && (this.input.locked || this.forceControls) && !document.getElementById('pause').classList.contains('show'); }

  // ------------------------------------------------ inventory
  toggleInventory(loot = null) {
    if (this.inv.isOpen) { this.inv.close(); return; }
    this.input.clearMouseButtons();
    this._invLocked = this.vcursor.start();   // keep the lock: drawn cursor from the centre (src/ui/vcursor.js)
    if (!this._invLocked) this.input.exitLock();
    this.inv.open({ profile: this.profile, mode: 'raid', loot });
    this.audio.setMuffle(0.55);
  }

  openLoot(target) {
    if (target.kind === 'container') { this.containers.prepare(target); placeJackpot(this.profile, target, newItem); placeDiamond(this.profile, target); }
    if (!target.revealed) target.revealed = new Set();
    if (target.kind === 'corpse' && target.bot) this.searchedBody = target.bot;
    target.opened = true;   // the player has looked inside (HUD: the boss-body compass marker goes away)
    target.title = target.title || target.name;
    this.audio.sfx(target.type === 'safe' ? 'safe_open' : 'search', { kind: SEARCH_SOUND[target.type] || (target.kind === 'corpse' ? 'body' : 'bag') }); this.inv._rustleT = performance.now();
    this.toggleInventory(target);
  }

  onInvClosed() {
    this.searchedBody?.toCrate?.(); this.searchedBody = null;
    this.vcursor?.stop();
    this.audio.setMuffle(0);
    if (this.state === 'raid') {
      if (!this.forceControls) {
        // Closing with Esc gives no user activation, so the browser may refuse to re-lock.
        // In that case show a light "click to return" hint instead of the pause menu.
        this.lockGraceUntil = performance.now() + 1500;
        this.resumeLock();
        setTimeout(() => {
          if (this.state === 'raid' && !this.input.locked && !this.inv.isOpen && !document.getElementById('pause').classList.contains('show')) this.showResumeHint(true);
        }, 350);
      }
      this.onInvChange();
    }
  }

  /** Raid drag reload: the gun in hand reloads with its motion; any other gun waits the same reload time. */
  dragLoad(w, ammo, grid) {
    const P = this.player;
    if (!P || P.dead) return false;
    if (P.item === w) {
      if (P.reload || P.med) { this.hud.toast?.('リロード中・治療中は装填できない', 'warn'); return false; }
      if (!P.dragReload(ammo, grid)) this.hud.toast?.('装填済み', 'info');
      return false;
    }
    return this.inv.queueLoad(w, ammo, grid, P.reloadTimeFor(w, ammo.id));
  }

  showResumeHint(v) { document.getElementById('resume-hint')?.classList.toggle('show', v); }

  onInvChange() {
    if (this.state !== 'raid') return;
    const P = this.player;
    const cur = P.item;
    const sig = cur ? `${cur.uid}|${Object.entries(cur.mods || {}).map(([k, m]) => (m ? `${k}=${m.id}` : '')).join(',')}` : '';   // attachments changed → rebuild the gun in hand too
    if (!cur || sig !== this.vmUid) { this.vmUid = sig; P.equipCurrent(); }
    this.hud.weaponChanged(P.item);
  }
  onInventoryChanged() { this.inv.refresh(); }
  /** Have the card ready for guns in the hand (menus, change of quality, a new model) or on the ground (raid start). */
  warmGuns(ground = false, scene = null) { if (!scene) this.bots?.warm?.(); return warmGuns(this, ground, scene).then((r) => { if (r && !(this.warmLog ||= []).includes(r)) this.warmLog.push(r); }); }
  /** The full models of both carried guns, before they are drawn. */
  fetchGear() { const eq = this.profile?.equip; for (const k of ['primary', 'secondary']) fetchWeapon(eq?.[k]); if (this.profile?.melee) fetchWeapon(meleeItem(this.profile)); }

  // ------------------------------------------------ combat hooks
  camShake(a) { this.shake = Math.min(1, this.shake + a); }

  onNoise(pos, radius, src = this.player) { this.bots.onNoise(pos, radius * (this.weather ? this.weather.noiseFactor(radius, src) : 1), src); }

  onPlayerShot(eye, suppressed, noiseMul = 1) { this.bots.loud = true; this.bots.onNoise(this.player.pos, (suppressed ? 28 * noiseMul : 90) * (ITEMS[this.player.item?.ammoType]?.subsonic ? 0.6 : 1), this.player); }   // subsonic ammo: smaller alert radius

  onPlayerDeath(attacker, part, bled) {
    if (this.state !== 'raid') return;
    if (this.duel) { this.duel.died(attacker, part); return; }   // online duel (src/online/duel.js)
    if (this.rangeMode) { this.exitRange?.(); return; }   // shooting range (src/ui/range-ui.js)
    this.map.toggle(false);
    this.state = 'dying';
    this.dyingT = 0;
    document.getElementById('pause').classList.remove('show'); this.showResumeHint(false); closeRaidSettings();
    this.killedBy = attacker ? `${attacker.name} — ${PART_LABEL[part] || ''}` : `${PART_LABEL[part] || '負傷'}の負傷・出血`;
    try { killcamStart(this, attacker, part, bled); } catch (e) { console.warn(e); }   // death recap + killcam (src/killcam.js)
    this.inv.close();
    this.audio.sfx('death');
    this.audio.setMusic(3);
    this.audio.setHeartbeat(0);
    this.vm.setWeapon(null, null);
  }

  onBotKilled(bot, attacker, part) {
    if (this.scavRun) scavKill(this, bot, attacker);   // scav run: 略奪者評価
    if (this.storyRun) this.story.onKill(bot, attacker);
    else metaKill(this, bot, attacker, part);   // weapon mastery / season (src/seasons.js)
    if (attacker === this.player) {
      this.player.kills++;
      if (!this.storyRun) tasksRaidKill(this, bot, part);
      const dist = Math.hypot(bot.pos.x - this.player.pos.x, (bot.pos.y || 0) - (this.player.pos.y || 0), bot.pos.z - this.player.pos.z);
      this.hud.killFeed(`${bot.name} を倒した — ${PART_LABEL[part] || ''} · ${Math.round(dist)}m`);
      this.hud.killInfo?.(PART_LABEL[part] || '—', dist, part === 'head');   // 命中部位・距離 (hud.js)
      if (!cosmeKill(this, bot)) masterKill(this, bot);   // 選んだ撃破演出が無ければ MASTER CUSTOM の専用キルエフェクト
      (this.raidKills ||= []).push({ x: bot.pos.x, z: bot.pos.z, head: part === 'head' });   // route map on the result screen
    }
  }

  /** A round leaves the muzzle and flies (bulletSpeed, weapon-stats.js). shooter: player or bot. */
  fireBullet(origin, dir, ammoId, shooter, wdef, withFx = true) {
    const range = 420;
    const P = this.player; if (this.duel && shooter === P) this.duel.shot(origin, dir, ammoId, wdef);
    if (shooter.net && document.hidden) return;   // 裏に回した間の相手の弾はためない
    // gravity arc; sights are zeroed to the class default (bots hold over for their target's distance). Faster rounds = flatter arc.
    const BL = ballisticsOf(wdef);
    let zero = BL.zero;
    if (shooter !== P && shooter.target?.pos) zero = clamp(Math.hypot(shooter.target.pos.x - origin.x, shooter.target.pos.z - origin.z), 5, range);
    else if (shooter === P && wdef?.autoZero && P.adsK > 0.6) zero = clamp(aimRange(this, origin, dir, range) || range, 5, range);   // 弾道補正 of the signature optics: zeroed to whatever the reticle is on
    const speed = bulletSpeed(wdef, ammoId);
    const b = { origin: origin.clone(), dir: dir.clone(), ammoId, shooter, wdef, withFx, zero, kG: 4.905 / (speed * speed), speed, s: 0, range, whizzed: false,
      from: shooter.pos.clone(), held: shooter === P ? { item: P.item, slot: P.slot } : null, kit: false, heard: null };   // 撃った時の場所と手の武器
    b.pierce = shooter === P && typeof ammoId === 'string' && P.item && rarityOf(P.item) === 5 ? RED_PIERCE : 0; b.keep = 1; b.passed = null;
    if (withFx) {   // the streak flies at the round's own speed, as far as the world lets it
      const sa = new THREE.Vector3(), sd = new THREE.Vector3(), end = origin.clone();
      for (let i = 1; i < BULLET_STEPS.length; i++) {
        this.arcPoint(b, BULLET_STEPS[i - 1], sa); this.arcPoint(b, BULLET_STEPS[i], sd).sub(sa); const L = sd.length(); sd.divideScalar(L);
        const w = this.phys.raycast(sa.x, sa.y, sa.z, sd.x, sd.y, sd.z, L);
        let mT = w ? w.t : L, body = false;
        if (!b.pierce) for (const bt of this.bots.bots) { if (!bt.alive || bt === shooter || (bt.net && !bt.shown) || shooter.faction === bt.faction) continue; const h = rayBot(bt, sa.x, sa.y, sa.z, sd.x, sd.y, sd.z, mT); if (h && h.t < mT) { mT = h.t; body = true; } }   // the streak does not run on through a body
        end.copy(sa).addScaledVector(sd, mT); if (w || body) break;
      }
      this.effects.tracer(origin.clone().addScaledVector(dir, 1.5), end, ITEMS[ammoId]?.tracerRGB, b.speed);
    }
    if (!this.stepBullet(b, b.speed / 60)) (this.bullets ||= []).push(b);   // the first stretch at once: point blank stays instant
  }

  arcPoint(b, t, out) { out.copy(b.origin).addScaledVector(b.dir, t); out.y += b.kG * (b.zero * t - t * t); return out; }

  stepBullets(dt) {
    const list = this.bullets; if (!list?.length) return;
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const b = list[i]; let spent = true;   // a round whose landing throws is dropped, not landed again every frame
      try { spent = this.stepBullet(b, b.speed * dt); } catch (e) { console.error(e); }
      if (!spent) list[n++] = b;
    }   // in firing order
    list.length = n;
  }

  /** Fly one round `dist` further, against everything where it stands now. True when the round is spent. */
  stepBullet(b, dist) {
    const P = this.player, { shooter, dir } = b;
    const sa = new THREE.Vector3(), sb = new THREE.Vector3(), sd = new THREE.Vector3();
    const stop = Math.min(b.range, b.s + dist);
    while (b.s < stop) {
      const t1 = Math.min(stop, b.s + 12);
      this.arcPoint(b, b.s, sa); this.arcPoint(b, t1, sb);
      sd.subVectors(sb, sa); const L = sd.length();
      // 射程の端では丸め誤差で長さ0の区切りができる。向きが NaN になると当たりの比較が全部素通りし、どこにいても命中する（被弾 NaN の原因）
      if (!(L > 1e-6)) { b.s = t1; continue; }
      sd.divideScalar(L);
      const w = this.phys.raycast(sa.x, sa.y, sa.z, sd.x, sd.y, sd.z, L);
      let mT = w ? w.t : L, h0 = null;
      if (shooter !== P && !shooter.net && P.alive && this.state === 'raid' && shooter.faction !== P.faction) {   // (net: another player says himself what he hit) squadmates' rounds never hit the player
        const h = rayHumanoid(sa.x, sa.y, sa.z, sd.x, sd.y, sd.z, mT, P.hitPos || P.pos, P.facing, P.hitStance ?? P.crouchK);   // lean-shifted / prone hitbox (stance.js)
        if (h) { h0 = { ...h, ent: P }; mT = h.t; }
      }
      for (const bt of this.bots.bots) {
        if (!bt.alive || bt === shooter || (bt.net && !bt.shown) || b.passed?.has(bt)) continue;
        if (shooter !== P && shooter.faction === bt.faction) continue;   // allies don't shoot through each other: rough check only
        const h = rayBot(bt, sa.x, sa.y, sa.z, sd.x, sd.y, sd.z, mT);   // against the visible model (src/bot-hit.js)
        if (h && h.t < mT) { h0 = { ...h, ent: bt }; mT = h.t; }
      }
      if (this.glass?.panes.length) this.glass.hitSegment(sa, sd, mT);   // rounds shatter window panes on the way (src/glass.js)
      // near-miss on the player (suppression)
      if (!b.whizzed && shooter !== P && shooter.faction !== P.faction && P.alive && h0?.ent !== P) {
        let t = (P.eye.x - sa.x) * sd.x + (P.eye.y - sa.y) * sd.y + (P.eye.z - sa.z) * sd.z;
        if (w && t > mT) t = mT;   // stopped by cover just short of the player
        if (t >= 0 && t <= mT && b.s + t > 3) {
          const cp = sa.clone().addScaledVector(sd, t), d = cp.distanceTo(P.eye);
          if (d < 3) { b.whizzed = true; if (b.withFx) this.audio.sfx('whiz', { pos: cp, volume: clamp(1.4 - d / 3, 0.2, 1) }); this.camShake(0.08); }
        }
      }
      if (shooter === P) {
        if (!b.kit) b.kit = !!kitShot(sa, sd, mT, b.ammoId, P);   // lamps, drones and other gear of the bosses, where the round is now (src/boss-kit.js)
        if (kitStop(sa, sd, mT, b.ammoId, P)) return true;   // steel plates in the air (src/boss-rashin.js)
        for (const bt of this.bots.bots) {   // enemies it passes hear where it was fired from
          if (!bt.alive || h0?.ent === bt || b.heard?.has(bt)) continue;
          const t = clamp((bt.pos.x - sa.x) * sd.x + (bt.pos.y + 1.3 - sa.y) * sd.y + (bt.pos.z - sa.z) * sd.z, 0, mT);
          if (_tmp.copy(sa).addScaledVector(sd, t).distanceTo({ x: bt.pos.x, y: bt.pos.y + 1.3, z: bt.pos.z }) < 4) { (b.heard ||= new Set()).add(bt); bt.hear(b.from, Infinity, P); }
        }
        if (this.rangeStep?.(b, sa, sd, mT, w)) return true;
      }
      if (h0 || w) {
        const res = this.landBullet(b, h0, w, sa, sd, mT);
        if (!(h0 && b.pierce > 0 && res?.penetrated)) return true;   // armour that stops it stops it
        b.pierce--; b.keep *= PIERCE_KEEP; (b.passed ||= new Set()).add(h0.ent);
        continue;   // the same stretch again, without the one it has been through
      }
      b.s = t1;
    }
    if (b.s < b.range) return false;
    this.landBullet(b, null, null, sa, sd, sa.distanceTo(sb));
    return true;
  }

  landBullet(b, hit, wall, segO, segD, segT) {
    const P = this.player, { origin, dir, ammoId, shooter, wdef, withFx } = b;
    let out = null;
    const end = segO.clone().addScaledVector(segD, segT);
    const maxT = origin.distanceTo(end);   // straight-line distance (falloff, hearing)
    if (shooter === P) this.shot = b.held;   // kills and mastery go to the gun that fired (tasks.js, mastery.js)
    if (hit) {
      const e = hit.ent;
      const res = resolveHit(ammoId, hit.part, e.armor, e.helmet, falloffMul(wdef, maxT) * (b.keep ?? 1), wdef?.pierce || 0);   // damage falloff with distance
      if (typeof ammoId === 'string') res.ammo = ammoId;   // death recap (killcam.js)
      const own = e === P;      // the player's own body: sparks, lint and mist would burst right before the eye and white out the picture, shot after shot (the red edge, the arc and the sound tell it)
      if (res.protectedBy && res.blocked) {
        if (!own) this.effects.armorSpark(end);
        if (e !== P) this.audio.sfx(res.protectedBy === 'helmet' ? 'impact_helmet' : 'impact_armor', { pos: end });
        if (shooter === P && e !== P) this.audio.sfx('impact_block', { pos: end, volume: 0.55 });   // fully stopped: metallic clank
      } else {
        if (res.protectedBy && res.partial) { if (!own) this.effects.armorSpark(end); if (e !== P) this.audio.sfx('impact_armor', { pos: end, volume: 0.5 }); }   // same level: partly through
        if (!own) this.effects.blood(end, dir, hit.part === 'head' ? 1.5 : 1);
        if (e !== P) this.audio.sfx('impact_flesh', { pos: end, volume: shooter === P ? 1 : 0.6 });
      }
      e.hitAt = { t: this.time, p: end, dx: segD.x, dz: segD.z, k: typeof ammoId === 'string' && ITEMS[ammoId]?.pellets ? 2.2 : 1.7 };   // falls and bleeds from here (src/chars)
      e.hurt(hit.part, res, shooter.pos, shooter);
      out = res;
      if (shooter === P && e !== P) this.hud.hitMarker?.(res.penetrated, res.blocked ? 'block' : res.partial ? 'part' : null);
      if (shooter === P && !this.storyRun) metaHit(this, e, hit.part, res);   // weapon mastery XP (src/mastery.js)
    } else if (wall) {
      wall.box.shot?.(ammoId, shooter, end);   // what gives way to rounds: the snow of 「雪崩」 (src/boss-nadare.js)
      this.effects.impact(wall, segO.x, segO.y, segO.z, segD.x, segD.y, segD.z, wall.box.mat, withFx, hitPower(ITEMS[ammoId]?.caliber));
    }
    this.shot = null;
    return out;
  }

  // ------------------------------------------------ per-frame raid logic
  findInteract() {
    const P = this.player, eye = P.eye, f = P.forward;
    let best = null, bestS = Infinity; if (this.duel) return null;
    const consider = (o, pos) => {
      const dx = pos.x - eye.x, dy = pos.y - eye.y, dz = pos.z - eye.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > 2.4) return;
      const dot = (dx * f.x + dy * f.y + dz * f.z) / Math.max(d, 1e-3);
      if (dot < 0.72 && d > 0.9) return;
      const s = d * (2 - dot) + (dot < 0.72 ? 2 : 0);   // not looked at (only reachable at < 0.9 m) → loses to anything in view
      if (s >= bestS) return;
      if (!this.phys.los(eye.x, eye.y, eye.z, pos.x, pos.y + 0.05, pos.z)) {
        // container itself may be a collider: check that hit is close to target
        const hit = this.phys.raycast(eye.x, eye.y, eye.z, dx / d, dy / d, dz / d, d);
        if (hit && hit.t < d - 0.6) return;
      }
      best = o; bestS = s;
    };
    for (const c of this.containers.list) if (Math.abs(c.pos.x - eye.x) < 3 && Math.abs(c.pos.z - eye.z) < 3) consider(c, c.pos);
    for (const q of this.ground.piles) if (q.grid.items.length && Math.abs(q.pos.x - eye.x) < 3 && Math.abs(q.pos.z - eye.z) < 3) consider(q, _tmp.set(q.pos.x, q.pos.y + 0.15, q.pos.z).clone());   // dropped items
    // corpses: only the body under the crosshair — the body is a feet→head segment; take its point
    // nearest the view ray and require the ray to pass within ~0.4 m of it
    let tMax = -1;
    for (const b of this.bots.bots) if (!b.alive && b.loot) {
      if (b.crate) { if (Math.abs(b.pos.x - eye.x) < 3 && Math.abs(b.pos.z - eye.z) < 3) consider(b.loot, _tmp.set(b.pos.x, b.crate.position.y + 0.18, b.pos.z).clone()); continue; }
      if (Math.abs(b.pos.x - eye.x) > 3 || Math.abs(b.pos.z - eye.z) > 3) continue;
      const A = _ca.set(b.pos.x, b.pos.y + 0.15, b.pos.z);
      const B = b.m?.head ? b.m.head.getWorldPosition(_cb) : _cb.set(b.pos.x, b.pos.y + 1.6, b.pos.z);
      if (tMax < 0) { const h = this.phys.raycast(eye.x, eye.y, eye.z, f.x, f.y, f.z, 2.4); tMax = h ? h.t + 0.15 : 2.4; }   // the gaze stops at the floor / wall it hits
      for (const [i, j] of b.v?.rag ? BODY_SEGS : [[-1]]) {   // people of src/chars: trunk, thighs and shins where they really lie
        const p = rayNearSeg(eye, f, i < 0 ? A : b.v.world(i, _ca), i < 0 ? B : b.v.world(j, _cb), tMax);
        if (p && p.r <= 0.3) consider(b.loot, p.pt.clone());
      }
    }
    return best;
  }

  updateRaid(dt) {
    const P = this.player, I = this.input;
    this.raidT += dt;
    if (this.state === 'raid' && (this._trailT = (this._trailT || 0) + dt) >= 1) {   // リザルトの移動経路: one point a second (skip when standing still)
      this._trailT = 0; const p = this.player.pos;
      trailStep(this.raidTrail || (this.raidTrail = []), p.x, p.z);
      if (this.raidStats) lootStep(this.raidStats, this.allCarried(), this.startUids, ownSell, p.x, p.z);   // 高額品を手にした場所
    }
    { const before = this.timeLeft; this.timeLeft -= dt;   // 残り時間の警告: 5分 / 3分 / 1分 (hud.timeWarn)
      if (this.state === 'raid' && !this.rangeMode) for (const m of [5, 3, 1]) if (before > m * 60 && this.timeLeft <= m * 60 && this.raidT > 2) {
        this.hud.timeWarn?.(m); this.audio.sfx('keycard_deny'); setTimeout(() => this.audio.sfx('keycard_deny'), 260);
        if (m === 1) setTimeout(() => this.audio.sfx('keycard_deny'), 520);
      } }
    downTick(this, dt, this.controls);   // 瀕死の自分 (src/player-down.js)
    const controls = this.controls && !P.downed && !P.dead;
    if (this.state === 'raid') {
      const menu = document.getElementById('pause').classList.contains('show'); if (I.pressed('inventory') && !P.dead && !P.downed && !menu) this.toggleInventory();
      if (I.pressed('extracts')) this.hud.showExtracts(7);
      if (I.pressed('map') && !this.inv.isOpen && !menu) this.map.toggle();
      if (this.inv.isOpen && this.map.open) this.map.toggle(false);
    }
    P.update(dt, I, controls && this.state === 'raid'); if (this.duel) this.duel.tick(dt); if (this.state !== 'raid' && this.state !== 'dying') return;
    if (!this.storyRun) { tasksRaidTick(this, dt); updateRaidTasks(this); }
    this.ground.update();
    this.tutorial?.tick(dt);
    if (this.scavRun) scavTick(this, dt);
    // keep inside perimeter
    const lim = (this.world.half || HALF) + 2.6;
    P.pos.x = clamp(P.pos.x, -lim, lim); P.pos.z = clamp(P.pos.z, -lim, lim);
    this.bots.update(dt);
    this.stepBullets(dt);
    this.throwables.update(dt, controls && this.state === 'raid');
    this.doors?.update(dt);
    this.xrules.update(dt); this.airdrop.update(dt); this.mapEvents.update(dt);   // src/extract-rules.js, src/airdrop.js
    this.squad.update(dt, controls);   // squad orders / HUD (src/squad.js)
    this.bosses.update?.(dt);
    if (this.storyRun) this.story.update(dt);   // objectives / radio / doc props (src/story/story-mode.js)   // boss raid HUD / cache, boss music, laser warning (src/boss-raid.js)

    let prompt = '';
    if (this.state === 'raid' && !this.inv.isOpen && !P.downed) {
      const rvp = this.squad.revivePrompt(dt, controls);   // 瀕死の味方を長押しで蘇生 (src/squad.js)
      const t = rvp ? null : this.findInteract();
      const storyPrompt = rvp || (this.storyRun ? this.story.interact(controls && I.pressed('interact')) : '');   // 資料 (src/story/story-mode.js)
      const doorPrompt = storyPrompt || (t || this.duel ? '' : (this.doors?.interact(controls && I.pressed('interact')) || this.world.rt?.interact(this, controls && I.pressed('interact')) || this.airdrop.interact(controls && I.pressed('interact')) || this.xrules.interact(controls && I.pressed('interact')) || ''));
      if (doorPrompt) prompt = doorPrompt;
      else if (t) {
        const all = lootGrids(t).flatMap((x) => x.grid?.items || []);   // corpses: gear + rig / bag / pocket contents
        const searched = t.grid && t.revealed && all.every((i) => t.revealed.has(i.uid));
        const empty = t.grid && all.length === 0;
        prompt = `<kbd>F</kbd> ${t.title || t.name}を調べる${empty ? '<em>（空）</em>' : searched ? '<em>（調査済）</em>' : ''}`;
        if (controls && I.pressed('interact')) this.openLoot(t);
      } else if (P.vaultHint && !P.vault) {
        prompt = P.vaultHint.drop ? `<kbd>Space</kbd> 飛び降りる <small style="color:#e08a5a">（高所・落下ダメージ注意）</small>` : `<kbd>Space</kbd> ${{ hole: 'くぐり抜ける', over: '乗り越える', ledge: 'よじ登る' }[P.vaultHint.kind]}`;
      }
      if (!prompt) prompt = this.throwables.interactPrompt(controls) || '';   // pick thrown knives back up
      if (prompt) prompt = prompt.replace('<kbd>F</kbd>', `<kbd>${bindKey('interact')}</kbd>`).replace('<kbd>Space</kbd>', `<kbd>${bindKey('jump')}</kbd>`);   // rebinding (settings.js)
    }
    if (this.state === 'raid') {   // extraction + time-out run with the inventory open too
      // extraction
      let inZone = null;
      for (const e of this.extracts) if (e.open && !P.downed && Math.hypot(P.pos.x - e.x, P.pos.z - e.z) < e.r + 1.5 && (e.y == null || Math.abs(P.pos.y - e.y) < 2.5)) inZone = e;
      if (inZone) {
        if (!this.extracting || this.extracting.e !== inZone) { this.extracting = { e: inZone, name: inZone.name, left: EXTRACT_TIME, tick: EXTRACT_TIME }; this.audio.sfx('extract_start'); }
        this.extracting.left -= dt;
        if (this.extracting.left < this.extracting.tick - 1) { this.extracting.tick = Math.ceil(this.extracting.left); this.audio.sfx('extract_tick'); }
        if (this.extracting.left <= 0) { this.endRaid('survived', { extractName: inZone.name }); return; }
      } else this.extracting = null;
      { const top = this.inv.isOpen ? this.inv.root.querySelector('.gz-inv-top') : null;   // countdown stays visible over the open inventory
        let el = top?.querySelector('.gz-inv-xcd');
        if (top && this.extracting && this.extracting.left > 0) {
          if (!el) { el = document.createElement('div'); el.className = 'gz-inv-xcd'; top.appendChild(el); }
          el.innerHTML = `<small>${this.extracting.name}</small>脱出まで <b>${this.extracting.left.toFixed(1)}</b>`;
        } else el?.remove(); }
      if (this.timeLeft <= 0) { this.killedBy = null; this.endRaid('mia'); return; }
    }

    // dying sequence
    if (this.state === 'dying') {
      this.dyingT += dt;
      this.grade.uniforms.uDark.value = clamp((this.dyingT - 0.8) / 2.2, 0, 1);
      if (killcamUpdate(this, dt)) return;   // cinematic killcam (src/killcam.js), skippable
      if (this.dyingT > 3.6 && !this.killcam?.on) { this.endRaid('killed'); return; }
    }

    // music: combat if any hostile bot is engaging the player
    let lvl = 1;
    for (const b of this.bots.bots) {
      if (!b.alive || b.target !== P) continue;
      const d = b.pos.distanceTo(P.pos);
      if (b.state === 'combat' && d < 90) { lvl = 2; break; }
    }
    if (this.state === 'raid') {
      const bm = bossMusic();      // ボスレイド has its own piece while a boss stands (src/boss-raid.js)
      if (bm) lvl = 2; else if (this.audio.bossMusic) this.musicHold = 0;
      if (lvl === 2) this.musicHold = 12;
      this.musicHold -= dt;
      const want = this.musicHold > 0 ? 2 : 1;
      if (want !== this.musicLevel || !bm !== !this.audio.bossMusic) { this.musicLevel = want; this.audio.bossMusic = bm; this.audio.setMusic(want); } else this.audio.bossMusic = bm;
      const hk = P.health.total / P.health.max;
      this.audio.setHeartbeat(clamp((0.55 - hk) * 2.2, 0, 1));
    }

    // camera
    this.shake = Math.max(0, this.shake - dt * 2.5);
    const cam = this.camera;
    cam.position.copy(P.eye);
    let pitch = P.pitch, roll = P.camRoll || 0;
    if (this.state === 'dying') {
      const k = clamp(this.dyingT / 1.1, 0, 1), e = 1 - (1 - k) * (1 - k);
      cam.position.y = lerp(P.eye.y, P.pos.y + 0.25, e);
      roll += e * 1.2; pitch = lerp(pitch, -0.2, e);
    }
    if (P.downed) { const e = clamp(P.downed.age / 0.9, 0, 1); roll += 0.32 * e * (2 - e); }      // on the side
    const vc = this.vm.cam;   // melee swings turn the picture a little (never the aim)
    const it = P.item, d = it ? wstats(it) : null;
    // 画面揺れ（設定で調整、初期値は半分）。覗いている間は中心（＝弾の向き）をずらさず傾きだけにし、倍率が高いほど小さくする
    const sh = this.shake * this.shake * prefs.fxShake * 0.05, off = sh * (1 - P.adsK);
    cam.rotation.set(pitch + vc.x + (Math.random() - 0.5) * off, P.yaw + vc.y + (Math.random() - 0.5) * off, roll + vc.z + (Math.random() - 0.5) * sh * P.adsK / Math.max(1, d?.adsZoom || 1));
    const scoped = this.hud.update(dt, { timeLeft: this.timeLeft, extracts: this.extracts, prompt, extracting: this.extracting && this.extracting.left > 0 ? this.extracting : null });
    const zoom = d ? (scoped ? d.adsZoom * 1.6 : lerp(1, clamp(d.adsZoom, 1, d.glassZoom || 1.6), P.adsK)) : 1;   // variable optics (optics.js) may go below 1.6x
    const fov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fovBase() + P.sprintK * 4) / 2) / zoom) * 180 / Math.PI;   // fovBase: settings.js
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    this.vm.root.visible = !scoped && this.state === 'raid' && !P.downed;
    // grade
    const hk = P.health.total / P.health.max;
    this.grade.uniforms.uHurt.value = clamp((0.6 - hk) * 1.8, 0, 1) * 0.8 + (P.flinch || 0) * 0.3;
    if (this.state === 'dying') killcamCamera(this, cam);   // killcam.js camera override
    introCamera(this, cam, dt);   // ボスレイド: a boss makes his entrance (src/boss-stage.js)
    // audio listener
    const f = P.forward;
    this.audio.setListener(cam.position.x, cam.position.y, cam.position.z, f.x, f.y, f.z);
    (this.tac ||= new Tactical(this)).update(d, P, scoped, dt);   // weapon light and laser (tactical.js)
    this.inv.update(dt);
    this.map.update(dt);
    this.minimap?.update(dt);
  }

  updateMenu(dt) {
    // slow cinematic orbit over the map behind the menu
    this.menuCam += dt * 0.025;
    const a = this.menuCam;
    const cam = this.camera;
    cam.position.set(Math.cos(a) * 70, 26, Math.sin(a) * 70);
    cam.rotation.set(-0.25, Math.PI / 2 - a + Math.PI, 0);
    if (cam.fov !== BASE_FOV) { cam.fov = BASE_FOV; cam.updateProjectionMatrix(); }
    this.vm.root.visible = false;
    this.bots.update(0);
  }

  loop() {
    requestAnimationFrame(this.loop);
    this.timer.update();
    const rawDt = this.timer.getDelta();
    if (this.photo?.active) { this.photo.frame(rawDt); return; }   // フォトモード: whole game frozen
    // the menu (Esc) and the hint 「クリックでゲームに戻る」 do not stop the raid: only the player's own hands rest (get controls)
    perfTick(this, rawDt, this.state === 'raid');
    const dt = Math.min(rawDt, this.maxDt);
    this.time += dt;
    const S = this.settling;      // behind the cover: the raid stands still, the camera looks around (settle)
    if (S) { if (S.hold) { this.input.endFrame(); return; } S.n++; S.gaps.push(rawDt * 1000); this.camera.rotation.y = this.player.yaw + S.yaw; this.camera.updateMatrixWorld(); }
    else if (this.state === 'raid' || this.state === 'dying') this.updateRaid(dt * (this.slowMo || 1));   // slowMo: killcam.js
    else if (this.state === 'menu') {
      this.updateMenu(dt);
      // menu is mostly opaque: render at reduced rate
      // the hideout UI covers the whole screen: no world rendering — only the 3D hideout room (src/hideout3d.js, rate-limited)
      roomFrame(this, dt);
      this.input.endFrame(); return;
    }
    this.weather?.update(dt);
    this.world.update(dt, this.time, this.camera.position);
    if (this.state === 'raid') this.effects.barrelSmoke(dt, this);
    this.effects.update(dt * (this.slowMo || 1), this.phys);
    this.grade.uniforms.uTime.value = this.time % 100;
    this.lightVol.update(dt);   // src/light-volume.js
    this.gfx?.update(dt);   // sun shadow fit, AO / DOF toggles (src/postfx.js)
    this.composer.render();
    this.input.endFrame();
  }
}

const _tmp = new THREE.Vector3();
const _ca = new THREE.Vector3(), _cb = new THREE.Vector3(), _cp = new THREE.Vector3();
const BODY_SEGS = [[0, 5], [14, 15], [15, 16], [18, 19], [19, 20]];   // bones (src/chars/rig.js B): pelvis-head, thighs, shins
/** Closest approach of the ray (o + t·f, 0 ≤ t ≤ tMax) to segment AB → { pt (on AB), r (gap) } or null. */
function rayNearSeg(o, f, A, B, tMax = 2.4) {
  const ux = B.x - A.x, uy = B.y - A.y, uz = B.z - A.z, wx = A.x - o.x, wy = A.y - o.y, wz = A.z - o.z;
  const a = ux * ux + uy * uy + uz * uz, b = ux * f.x + uy * f.y + uz * f.z, c = f.x * f.x + f.y * f.y + f.z * f.z;
  const d = ux * wx + uy * wy + uz * wz, e = f.x * wx + f.y * wy + f.z * wz, den = a * c - b * b;
  let s = den > 1e-6 ? clamp((b * e - c * d) / den, 0, 1) : 0;
  let t = clamp((e + b * s) / c, 0, tMax);
  s = clamp((t * b - d) / a, 0, 1);   // re-project after clamping t
  const px = A.x + ux * s, py = A.y + uy * s, pz = A.z + uz * s;
  const r = Math.hypot(px - (o.x + f.x * t), py - (o.y + f.y * t), pz - (o.z + f.z * t));
  return { pt: _cp.set(px, py, pz), r };
}

function boot() {
  try {
    installTouchViewport();   // タッチモードの時だけ: 画面の縮小表示 + 縦向き警告 (src/touch-mode.js)
    window.game = new Game();
  } catch (e) {
    console.error(e);
    const l = document.getElementById('loading');
    if (l) {      // 原因の案内と、やり直し。文は textContent で入れる（エラーの中身をそのまま HTML にしない）
      l.innerHTML = '<div class="err">起動に失敗しました<br><small></small><p>回線を確認して、もう一度読み込んでください。直らない場合は、ブラウザが WebGL を使えるか確認してください。</p><button type="button">もう一度読み込む</button></div>';
      l.querySelector('small').textContent = String(e.message || e);
      l.querySelector('button').addEventListener('click', () => location.reload());
    }
  }
}
// let the loading screen paint first
requestAnimationFrame(() => setTimeout(boot, 30));
