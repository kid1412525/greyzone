// ============================================================
// GREYZONE — hideout shooting range entry / exit (射撃場).
// mountRangeButton(hideout): 「射撃場 RANGE」 button next to DEPLOY (hideout header).
// enterRange(game) / exitRange(game): run the 'range' map (src/range.js) on the raid engine with
// game.rangeMode = true. The profile is snapshotted on entry and restored on exit, so ammo, meds,
// durability, XP / skills and stats are exactly as before (endRaid / onPlayerDeath divert here).
// A snapshot left behind by a closed tab is restored on the next boot (before Profile.load).
// ============================================================
import { Profile } from '../inventory.js';
import { toast } from './inventory-ui.js';
import { openRangeArmory } from './range-armory.js';   // 武器庫: all weapons / all parts
import { saveKey } from '../econ-save.js';   // テスト用セーブの控えは本番と別の名前にする

const SAVE_KEY = saveKey('greyzone_profile_v1');      // inventory.js save slot (?testsave は別の名前)
const SNAP_KEY = saveKey('greyzone_range_snapshot');

// boot recovery: the tab was closed inside the range → put the pre-range profile back
// 控えた後に別のタブが保存を進めていたら、古い控えでは戻さない。
const SNAP_REV_KEY = `${SNAP_KEY}_rev`;
try {
  const s = localStorage.getItem(SNAP_KEY), r = localStorage.getItem(SNAP_REV_KEY);
  if (s) {
    if (r == null || +r === Profile.rev()) localStorage.setItem(SAVE_KEY, s);
    localStorage.removeItem(SNAP_KEY); localStorage.removeItem(SNAP_REV_KEY);
  }
} catch (e) { /* */ }

let snapshot = null, savedScav = false, abandonText = null;

/** Put the profile aside (also on the disk, for a tab that is closed inside) … and take it back exactly as it was. The online duel uses the same (src/online/duel.js). */
export function holdProfile(game) {
  if (Profile.isStale()) { Profile.onStale?.(); return false; }   // 古いタブの内容を控えると、後で本番が巻き戻る
  const P = game.profile; try { P.save(); } catch (e) { /* */ }
  snapshot = JSON.stringify(P.toJSON());
  try { localStorage.setItem(SNAP_KEY, snapshot); localStorage.setItem(SNAP_REV_KEY, String(Profile.rev())); } catch (e) { /* */ }
  Profile.hold(true);
  return true;
}
export function giveBackProfile(game) {
  Profile.hold(false);
  if (snapshot) { try { game.profile = Profile.fromJSON(JSON.parse(snapshot)); game.profile.save(); } catch (e) { console.error(e); } }
  snapshot = null; try { localStorage.removeItem(SNAP_KEY); localStorage.removeItem(SNAP_REV_KEY); } catch (e) { /* */ }
}

export function enterRange(game, { quiet = false } = {}) {
  if (!game || game.state !== 'menu' || game.rangeMode) return false;
  const P = game.profile;
  if (!holdProfile(game)) return false;
  game.rangeMode = true;
  game.exitRange = () => exitRange(game);
  game.openRangeArmory = () => openRangeArmory(game);
  savedScav = !!game.scavRun; game.scavRun = false;
  if ((game.world.mapId || 'outskirts') !== 'range') game.loadMap('range');
  game.hideout.hide();
  game.state = 'raid';
  game.raidT = 0; game.timeLeft = 5999;
  game.containers.reset();
  game.doors?.reset();
  game.bots.clear();
  game.effects.clear?.();
  game.throwables.clear(); game.bullets = [];
  const sp = game.world.playerSpawns[0];
  game.spawnPoint = null;
  game.player.spawn(sp.x, sp.z, sp.yaw);
  game.extracts = game.world.rt.start(game, sp);
  game.extracting = null;
  game.startUids = new Set(game.allCarried().map((it) => it.uid));
  game.startValue = P.carriedValue();
  game.dyingT = 0; game.killedBy = null; game.deathRecap = null; game.killcam = null; game.slowMo = 1; game.player.hitLog = [];
  game.hud.show(true);
  game.hud.root?.classList.add('gz-range-mode');
  game.hud.hintT = 0;
  game.hud.weaponChanged(game.player.item);
  game.audio.init();
  game.audio.setWorld(game);
  game.audio.setAmbience('raid');
  game.audio.setMusic(0);
  game.weather?.begin({ time: 'day', weather: 'clear' });
  game.musicLevel = 0; game.musicHold = 0;
  const ab = document.querySelector('#pause [data-abandon]');
  if (ab) { abandonText = ab.innerHTML; ab.textContent = '射撃場を出る（拠点へ）'; }
  game.input.requestLock();
  if (!quiet) game.hud.toast('射撃場 — 弾薬・装備は消費されない。前方の端末 [F] で無限弾薬・弾種・ドリル、左端の「武器庫」で全武器・全パーツを試せる。後方の出口 [F] で拠点へ', 'info');
  return true;
}

export function exitRange(game, { quiet = false } = {}) {
  if (!game?.rangeMode) return;
  game.inv.close();
  game.map.toggle(false);
  game.input.exitLock();
  game.world.rt?.stop?.();
  game.bots.clear();
  game.throwables.clear(); game.bullets = [];
  game.effects.clear?.();
  game.vm.setWeapon(null, null);
  game.grade.uniforms.uDark.value = 0;
  game.slowMo = 1; if (game.killcam) game.killcam.on = false;
  game.hud.root?.classList.remove('gz-range-mode');
  const ab = document.querySelector('#pause [data-abandon]');
  if (ab && abandonText != null) ab.innerHTML = abandonText;
  abandonText = null;
  // the profile exactly as it was before entering (ammo, meds, durability, XP, stats …)
  giveBackProfile(game);
  game.rangeMode = false;
  game.openRangeArmory = null;
  game.scavRun = savedScav;
  game.showResumeHint?.(false);
  game.toMenu();
  if (!quiet) toast('射撃場から戻った — 装備・弾薬は入場前の状態', 'info');
}

/** Add the RANGE button left of DEPLOY in the hideout header. */
export function mountRangeButton(hideout) {
  const game = hideout.game;
  const deploy = hideout.root.querySelector('[data-deploy]');
  if (!game || !deploy || hideout.root.querySelector('[data-range]')) return;
  const b = document.createElement('button');
  b.className = 'gz-range-btn';
  b.dataset.range = '1';
  b.title = '射撃場：装備中の武器を消費なしで試射する（スコープ・弾種の確認に）';
  b.innerHTML = '<b>射撃場</b><em>RANGE</em>';
  deploy.parentElement.insertBefore(b, deploy);
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    if (hideout.busy || hideout.mode !== 'menu') return;
    hideout.sfx?.('uiClick');
    enterRange(game);
  }, { signal: hideout.ac?.signal });
}
